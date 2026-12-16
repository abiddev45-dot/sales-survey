import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getAuthUser,
  unauthorized,
  managerIdsUnderDistributor,
  fieldUserIdsUnderManager,
  scopedDistributorId,
} from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return unauthorized();

  const url = new URL(req.url);
  const filterManagerId = url.searchParams.get("managerId");
  const filterFieldUserId = url.searchParams.get("fieldUserId");
  const filterSkuId = url.searchParams.get("skuId");
  const filterFrom = url.searchParams.get("from");
  const filterTo = url.searchParams.get("to");

  let distributorId: string | null = null;
  let fieldUserIds: string[] | null = null;

  if (user.role === "COMPANY_ADMIN") {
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
      distributorId = d?.id || null;
    }
  } else {
    distributorId = await scopedDistributorId(user);
  }

  if (user.role === "MANAGER") {
    fieldUserIds = await fieldUserIdsUnderManager(user.id);
    if (fieldUserIds.length === 0) return NextResponse.json({ movements: [] });
  }

  if (user.role === "FIELD") {
    fieldUserIds = [user.id];
  }

  // If filterFieldUserId is given, validate that it belongs to caller's scope
  if (filterFieldUserId) {
    if (user.role === "MANAGER") {
      const mine = await fieldUserIdsUnderManager(user.id);
      if (!mine.includes(filterFieldUserId)) {
        return NextResponse.json({ movements: [] });
      }
      fieldUserIds = [filterFieldUserId];
    } else if (user.role === "DISTRIBUTOR" || user.role === "COMPANY_ADMIN") {
      fieldUserIds = [filterFieldUserId];
    } else if (user.role === "FIELD") {
      if (filterFieldUserId !== user.id)
        return NextResponse.json({ movements: [] });
    }
  } else if (
    filterManagerId &&
    (user.role === "DISTRIBUTOR" || user.role === "COMPANY_ADMIN")
  ) {
    const ids = await fieldUserIdsUnderManager(filterManagerId);
    fieldUserIds = ids.length ? ids : ["__none__"];
  }

  const where: Record<string, unknown> = {};
  if (distributorId) where.distributorId = distributorId;
  if (fieldUserIds) where.userId = { in: fieldUserIds };
  if (filterSkuId) where.skuId = filterSkuId;
  if (filterFrom || filterTo) {
    where.createdAt = {};
    if (filterFrom)
      (where.createdAt as Record<string, Date>).gte = new Date(filterFrom);
    if (filterTo) {
      const to = new Date(filterTo);
      to.setHours(23, 59, 59, 999);
      (where.createdAt as Record<string, Date>).lte = to;
    }
  }

  const movements = await prisma.stockMovement.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 200,
    include: {
      user: { select: { id: true, name: true, role: true } },
      sku: { select: { id: true, name: true, unit: true } },
      survey: {
        select: { id: true, shopName: true },
      },
    },
  });

  return NextResponse.json({ movements });
}
