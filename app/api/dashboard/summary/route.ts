import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, unauthorized } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return unauthorized();

  const url = new URL(req.url);
  const filterRegionId = url.searchParams.get("regionId");
  const filterDistributorId = url.searchParams.get("distributorId");

  const regions = await prisma.region.findMany({
    where: { companyId: user.companyId },
    select: { id: true, name: true },
  });

  let distributors = await prisma.user.findMany({
    where: { role: "DISTRIBUTOR", companyId: user.companyId, deletedAt: null },
    select: { id: true, name: true, regionId: true },
  });
  if (filterRegionId) {
    distributors = distributors.filter((d) => d.regionId === filterRegionId);
  }

  let distIds: string[] | undefined = undefined;
  if (filterDistributorId) distIds = [filterDistributorId];
  else if (filterRegionId) distIds = distributors.map((d) => d.id);

  const where: Record<string, unknown> = { companyId: user.companyId };
  if (distIds) where.distributorId = { in: distIds };

  const [totalSurveys, surveysForQty, movements, stocks, fieldUsers, managers] =
    await Promise.all([
      prisma.survey.count({ where }),
      prisma.survey.findMany({
        where,
        select: { id: true, items: { select: { qty: true } } },
      }),
      prisma.stockMovement.findMany({
        where: { ...where, type: "SURVEY_DEDUCTION" },
        select: { qty: true },
      }),
      prisma.stock.findMany({
        where: distIds
          ? { distributorId: { in: distIds } }
          : { companyId: user.companyId },
        select: { quantity: true },
      }),
      prisma.user.count({
        where: {
          role: "FIELD",
          companyId: user.companyId,
          deletedAt: null,
          ...(distIds
            ? {
                parent: {
                  parentId: { in: distIds },
                },
              }
            : {}),
        },
      }),
      prisma.user.count({
        where: {
          role: "MANAGER",
          companyId: user.companyId,
          deletedAt: null,
          ...(distIds ? { parentId: { in: distIds } } : {}),
        },
      }),
    ]);

  const totalQty = surveysForQty.reduce(
    (sum, s) => sum + s.items.reduce((a, i) => a + i.qty, 0),
    0,
  );
  const totalDeducted = movements.reduce((sum, m) => sum + m.qty, 0);
  const totalStock = stocks.reduce((sum, s) => sum + s.quantity, 0);

  return NextResponse.json({
    totals: {
      surveys: totalSurveys,
      totalQty,
      totalDeducted,
      totalStock,
      fieldUsers,
      managers,
      distributors: distributors.length,
      regions: regions.length,
    },
  });
}
