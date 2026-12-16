import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  getAuthUser,
  unauthorized,
  forbidden,
  scopedDistributorId,
  badRequest,
} from "@/lib/auth";

const bodySchema = z.object({
  skuId: z.string().min(1),
  qty: z.number().int().min(0),
});

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return unauthorized();
  if (user.role !== "FIELD") return forbidden();

  const body = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return badRequest("Invalid body");

  const distributorId = await scopedDistributorId(user);
  if (!distributorId) return badRequest("No distributor found for user");

  const stock = await prisma.stock.findUnique({
    where: { distributorId_skuId: { distributorId, skuId: parsed.data.skuId } },
  });
  const available = stock?.quantity ?? 0;

  return NextResponse.json({
    available,
    sufficient: available >= parsed.data.qty,
  });
}
