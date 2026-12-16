import { NextRequest } from "next/server";
import jwt from "jsonwebtoken";
import { prisma } from "./prisma";

const JWT_SECRET = process.env.JWT_SECRET || "demo-secret-change-me";

export type Role = "COMPANY_ADMIN" | "DISTRIBUTOR" | "MANAGER" | "FIELD";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  companyId: string;
  parentId: string | null;
  regionId: string | null;
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    { sub: user.id, role: user.role, companyId: user.companyId },
    JWT_SECRET,
    { expiresIn: "7d" },
  );
}

export async function getAuthUser(req: NextRequest): Promise<AuthUser | null> {
  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return null;

  let payload: { sub?: string };
  try {
    payload = jwt.verify(token, JWT_SECRET) as { sub?: string };
  } catch {
    return null;
  }
  if (!payload.sub) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      companyId: true,
      parentId: true,
      regionId: true,
      deletedAt: true,
    },
  });
  if (!user || user.deletedAt) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as Role,
    companyId: user.companyId,
    parentId: user.parentId,
    regionId: user.regionId,
  };
}

// IDs of all field users under a manager (direct children)
export async function fieldUserIdsUnderManager(
  managerId: string,
): Promise<string[]> {
  const users = await prisma.user.findMany({
    where: { parentId: managerId, role: "FIELD", deletedAt: null },
    select: { id: true },
  });
  return users.map((u) => u.id);
}

// IDs of all managers under a distributor
export async function managerIdsUnderDistributor(
  distributorId: string,
): Promise<string[]> {
  const users = await prisma.user.findMany({
    where: { parentId: distributorId, role: "MANAGER", deletedAt: null },
    select: { id: true },
  });
  return users.map((u) => u.id);
}

// A field user's distributor id: field.parent(manager).parentId(distributor)
export async function distributorOfFieldUser(
  fieldUserId: string,
): Promise<string | null> {
  const field = await prisma.user.findUnique({ where: { id: fieldUserId } });
  if (!field || !field.parentId) return null;
  const manager = await prisma.user.findUnique({
    where: { id: field.parentId },
  });
  if (!manager || !manager.parentId) return null;
  return manager.parentId;
}

// Which distributor does this auth user own/scope to?
// DISTRIBUTOR: itself. MANAGER: its parent distributor. FIELD: parent chain. COMPANY_ADMIN: null (all).
export async function scopedDistributorId(
  user: AuthUser,
): Promise<string | null> {
  if (user.role === "DISTRIBUTOR") return user.id;
  if (user.role === "MANAGER") return user.parentId;
  if (user.role === "FIELD") return distributorOfFieldUser(user.id);
  return null;
}

export function unauthorized() {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

export function forbidden() {
  return Response.json({ error: "Forbidden" }, { status: 403 });
}

export function badRequest(message: string, extra?: Record<string, unknown>) {
  return Response.json({ error: message, ...extra }, { status: 400 });
}
