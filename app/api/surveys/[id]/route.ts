import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, unauthorized } from "@/lib/auth";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getAuthUser(req);
  if (!user) return unauthorized();

  const { id } = await params;

  const survey = await prisma.survey.findUnique({
    where: { id },
    include: {
      fieldUser: { select: { id: true, name: true } },
      distributor: { select: { id: true, name: true } },
      items: { include: { sku: { select: { name: true, unit: true } } } },
    },
  });

  if (!survey || survey.companyId !== user.companyId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Scope check by role chain
  if (user.role === "FIELD" && survey.fieldUserId !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (user.role === "MANAGER") {
    const fields = await prisma.user.findMany({
      where: { parentId: user.id, role: "FIELD", deletedAt: null },
      select: { id: true },
    });
    if (!fields.some((f) => f.id === survey.fieldUserId)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
  }
  if (user.role === "DISTRIBUTOR" && survey.distributorId !== user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ survey });
}
