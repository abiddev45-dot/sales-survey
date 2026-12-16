import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getAuthUser,
  unauthorized,
  scopedDistributorId,
  managerIdsUnderDistributor,
} from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return unauthorized();

  const skus = await prisma.sku.findMany({
    where: { companyId: user.companyId, active: true },
    orderBy: { name: "asc" },
  });

  const url = new URL(req.url);
  const requestedDistributorId = url.searchParams.get("distributorId");

  // Which distributor(s) may the caller see?
  let distributorIds: string[];
  if (user.role === "COMPANY_ADMIN") {
    if (requestedDistributorId) {
      // Verify the requested distributor belongs to admin's company
      const d = await prisma.user.findFirst({
        where: {
          id: requestedDistributorId,
          role: "DISTRIBUTOR",
          companyId: user.companyId,
          deletedAt: null,
        },
        select: { id: true },
      });
      distributorIds = d ? [d.id] : [];
    } else {
      const distributors = await prisma.user.findMany({
        where: {
          role: "DISTRIBUTOR",
          companyId: user.companyId,
          deletedAt: null,
        },
        select: { id: true },
      });
      distributorIds = distributors.map((d) => d.id);
    }
  } else {
    const scoped = await scopedDistributorId(user);
    if (!scoped) distributorIds = [];
    else distributorIds = [scoped];
  }

  const stocks = await prisma.stock.findMany({
    where: { distributorId: { in: distributorIds } },
  });

  // Aggregate per sku for admin (across distributors); per distributor otherwise
  const perSku = skus.map((sku) => {
    if (user.role === "COMPANY_ADMIN") {
      const total = stocks
        .filter((s) => s.skuId === sku.id)
        .reduce((sum, s) => sum + s.quantity, 0);
      return { skuId: sku.id, name: sku.name, unit: sku.unit, quantity: total };
    }
    const found = stocks.find((s) => s.skuId === sku.id);
    return {
      skuId: sku.id,
      name: sku.name,
      unit: sku.unit,
      quantity: found?.quantity ?? 0,
    };
  });

  // For distributor: expose manager ids for filters
  let managers: { id: string; name: string }[] = [];
  if (user.role === "DISTRIBUTOR" || user.role === "COMPANY_ADMIN") {
    const scoped = await scopedDistributorId(user);
    const distId =
      user.role === "COMPANY_ADMIN" ? requestedDistributorId || null : scoped;
    if (distId) {
      managers = await managerIdsUnderDistributor(distId).then((ids) =>
        prisma.user.findMany({
          where: { id: { in: ids } },
          select: { id: true, name: true },
        }),
      );
    }
  }

  return NextResponse.json({ skus: perSku, managers });
}
