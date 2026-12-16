import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthUser, unauthorized, forbidden, badRequest } from "@/lib/auth";

const bodySchema = z.object({
  clientKey: z.string().min(8).max(80),
  shopName: z.string().min(1).max(200),
  ownerName: z.string().min(1).max(200),
  ownerPhone: z.string().regex(/^\+?[0-9]{7,15}$/, "Invalid phone"),
  address: z.string().min(1).max(300),
  area: z.string().min(1).max(200),
  shopType: z.enum(["retail", "wholesale"]),
  notes: z.string().max(1000).optional().nullable(),
  startLat: z.number(),
  startLng: z.number(),
  startAccuracy: z.number(),
  endLat: z.number().optional().nullable(),
  endLng: z.number().optional().nullable(),
  endAccuracy: z.number().optional().nullable(),
  audioUrl: z
    .string()
    .min(1)
    .url()
    .or(z.string().startsWith("blob:"))
    .optional()
    .nullable(),
  audioDurationSec: z.number().int().min(0).default(0),
  startedAt: z.string(),
  items: z
    .array(z.object({ skuId: z.string(), qty: z.number().int().min(0) }))
    .min(1),
});

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return unauthorized();
  if (user.role !== "FIELD") return forbidden();

  const body = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const data = parsed.data;

  // Resolve the field user's distributor: field.parent(manager).parentId(distributor)
  const field = await prisma.user.findUnique({ where: { id: user.id } });
  if (!field || !field.parentId) return badRequest("No manager assigned");
  const manager = await prisma.user.findUnique({
    where: { id: field.parentId },
  });
  if (!manager || !manager.parentId)
    return badRequest("No distributor assigned");
  const distributorId = manager.parentId;

  // Idempotency: if clientKey already exists, return the existing survey
  const existing = await prisma.survey.findUnique({
    where: { clientKey: data.clientKey },
  });
  if (existing) {
    return NextResponse.json({ surveyId: existing.id, deduplicated: true });
  }

  // What distributor does each sku belong to (must be in caller's company)
  const skuIds = data.items.map((i) => i.skuId);
  const skus = await prisma.sku.findMany({
    where: { id: { in: skuIds }, companyId: user.companyId, active: true },
  });
  if (skus.length !== new Set(skuIds).size) {
    return badRequest("Invalid SKU in items");
  }

  const itemsToDeduct = data.items.filter((i) => i.qty > 0);

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        // Atomic deduction per SKU with sufficient-stock guard
        for (const item of itemsToDeduct) {
          const updated = await tx.stock.updateMany({
            where: {
              distributorId,
              skuId: item.skuId,
              quantity: { gte: item.qty },
            },
            data: { quantity: { decrement: item.qty } },
          });
          if (updated.count === 0) {
            const current = await tx.stock.findUnique({
              where: {
                distributorId_skuId: { distributorId, skuId: item.skuId },
              },
            });
            throw new InsufficientStockError(
              item.skuId,
              current?.quantity ?? 0,
            );
          }
        }

        const survey = await tx.survey.create({
          data: {
            clientKey: data.clientKey,
            companyId: user.companyId,
            fieldUserId: user.id,
            distributorId,
            shopName: data.shopName,
            ownerName: data.ownerName,
            ownerPhone: data.ownerPhone,
            address: data.address,
            area: data.area,
            shopType: data.shopType,
            notes: data.notes || null,
            startLat: data.startLat,
            startLng: data.startLng,
            startAccuracy: data.startAccuracy,
            endLat: data.endLat ?? null,
            endLng: data.endLng ?? null,
            endAccuracy: data.endAccuracy ?? null,
            audioUrl: data.audioUrl ?? "",
            audioDurationSec: data.audioDurationSec,
            startedAt: new Date(data.startedAt),
          },
        });

        for (const item of data.items.filter((i) => i.qty > 0)) {
          await tx.surveyItem.create({
            data: { surveyId: survey.id, skuId: item.skuId, qty: item.qty },
          });
        }

        for (const item of itemsToDeduct) {
          const stock = await tx.stock.findUnique({
            where: {
              distributorId_skuId: { distributorId, skuId: item.skuId },
            },
          });
          await tx.stockMovement.create({
            data: {
              distributorId,
              skuId: item.skuId,
              companyId: user.companyId,
              qty: item.qty,
              type: "SURVEY_DEDUCTION",
              surveyId: survey.id,
              userId: user.id,
              balanceAfter: stock?.quantity ?? 0,
            },
          });
        }

        return survey;
      },
      { timeout: 15000 },
    );

    return NextResponse.json({ surveyId: result.id, deduplicated: false });
  } catch (err) {
    if (err instanceof InsufficientStockError) {
      return NextResponse.json(
        {
          error: "Insufficient stock",
          skuId: err.skuId,
          available: err.available,
        },
        { status: 409 },
      );
    }
    throw err;
  }
}

class InsufficientStockError extends Error {
  skuId: string;
  available: number;
  constructor(skuId: string, available: number) {
    super(`Insufficient stock for sku ${skuId}`);
    this.skuId = skuId;
    this.available = available;
  }
}

export async function GET(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return unauthorized();

  const url = new URL(req.url);
  const page = parseInt(url.searchParams.get("page") || "1", 10) || 1;
  const pageSize = 20;

  let fieldUserIds: string[] | undefined;
  let distributorId: string | undefined;
  let managerIdFilter = url.searchParams.get("managerId");
  const filterFrom = url.searchParams.get("from");
  const filterTo = url.searchParams.get("to");
  const filterSkuId = url.searchParams.get("skuId");

  if (user.role === "FIELD") {
    fieldUserIds = [user.id];
  } else if (user.role === "MANAGER") {
    const ids = await prisma.user.findMany({
      where: { parentId: user.id, role: "FIELD", deletedAt: null },
      select: { id: true },
    });
    fieldUserIds = ids.map((u) => u.id);
  } else if (user.role === "DISTRIBUTOR") {
    distributorId = user.id;
  } else if (user.role === "COMPANY_ADMIN") {
    const reqDist = url.searchParams.get("distributorId");
    if (reqDist) {
      const d = await prisma.user.findFirst({
        where: {
          id: reqDist,
          role: "DISTRIBUTOR",
          companyId: user.companyId,
          deletedAt: null,
        },
        select: { id: true },
      });
      distributorId = d?.id || "__none__";
    }
    if (managerIdFilter) {
      const fieldIds = await prisma.user.findMany({
        where: { parentId: managerIdFilter, role: "FIELD", deletedAt: null },
        select: { id: true },
      });
      fieldUserIds = fieldIds.map((u) => u.id);
      if (fieldUserIds.length === 0) {
        return NextResponse.json({ surveys: [], total: 0 });
      }
    }
  }

  if (managerIdFilter && user.role === "DISTRIBUTOR") {
    const managers = await prisma.user.findMany({
      where: { parentId: user.id, role: "MANAGER", deletedAt: null },
      select: { id: true },
    });
    if (!managers.some((m) => m.id === managerIdFilter)) {
      managerIdFilter = null;
    } else {
      const fieldIds = await prisma.user.findMany({
        where: { parentId: managerIdFilter, role: "FIELD", deletedAt: null },
        select: { id: true },
      });
      fieldUserIds = fieldIds.map((u) => u.id);
    }
  }

  const where: Record<string, unknown> = { companyId: user.companyId };
  if (fieldUserIds) where.fieldUserId = { in: fieldUserIds };
  if (distributorId) where.distributorId = distributorId;
  if (filterSkuId) where.items = { some: { skuId: filterSkuId } };
  if (filterFrom || filterTo) {
    where.submittedAt = {};
    if (filterFrom)
      (where.submittedAt as Record<string, Date>).gte = new Date(filterFrom);
    if (filterTo) {
      const to = new Date(filterTo);
      to.setHours(23, 59, 59, 999);
      (where.submittedAt as Record<string, Date>).lte = to;
    }
  }

  const [surveys, total] = await Promise.all([
    prisma.survey.findMany({
      where,
      orderBy: { submittedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        fieldUser: { select: { id: true, name: true } },
        distributor: { select: { id: true, name: true } },
        items: { include: { sku: { select: { name: true, unit: true } } } },
      },
    }),
    prisma.survey.count({ where }),
  ]);

  return NextResponse.json({ surveys, total, page, pageSize });
}
