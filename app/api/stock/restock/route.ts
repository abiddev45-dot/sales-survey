import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthUser, unauthorized, forbidden, badRequest } from "@/lib/auth";

const bodySchema = z.object({
  skuId: z.string().min(1),
  qty: z.number().int().min(1),
});

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return unauthorized();
  if (user.role !== "DISTRIBUTOR") return forbidden();

  const body = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return badRequest("Invalid body");

  const { skuId, qty } = parsed.data;

  const sku = await prisma.sku.findFirst({
    where: { id: skuId, companyId: user.companyId, active: true },
  });
  if (!sku) return badRequest("SKU not found");

  const stock = await prisma.stock.findUnique({
    where: { distributorId_skuId: { distributorId: user.id, skuId } },
  });

  const newBalance = (stock?.quantity ?? 0) + qty;

  await prisma.$transaction(async (tx) => {
    if (stock) {
      await tx.stock.update({
        where: { id: stock.id },
        data: { quantity: newBalance },
      });
    } else {
      await tx.stock.create({
        data: {
          distributorId: user.id,
          skuId,
          companyId: user.companyId,
          quantity: qty,
        },
      });
    }
    await tx.stockMovement.create({
      data: {
        distributorId: user.id,
        skuId,
        companyId: user.companyId,
        qty,
        type: "RESTOCK",
        userId: user.id,
        balanceAfter: newBalance,
      },
    });
  });

  return NextResponse.json({ ok: true, balanceAfter: newBalance });
}
