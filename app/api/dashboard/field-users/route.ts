import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, unauthorized, forbidden } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return unauthorized();
  if (user.role !== "MANAGER") return forbidden();

  const fieldUsers = await prisma.user.findMany({
    where: { parentId: user.id, role: "FIELD", deletedAt: null },
    select: {
      id: true,
      name: true,
      email: true,
      surveys: { select: { id: true } },
    },
  });

  return NextResponse.json({
    users: fieldUsers.map((f) => ({
      id: f.id,
      name: f.name,
      email: f.email,
      surveyCount: f.surveys.length,
    })),
  });
}
