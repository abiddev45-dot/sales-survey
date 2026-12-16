import { redirect } from "next/navigation";

const BASE_HEADERS = {
  "Content-Type": "application/json",
};

export class ApiError extends Error {
  status: number;
  data: unknown;
  constructor(status: number, data: unknown) {
    super(`API error ${status}`);
    this.status = status;
    this.data = data;
  }
}

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem("auth_token");
}

export function setToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) window.sessionStorage.setItem("auth_token", token);
  else window.sessionStorage.removeItem("auth_token");
}

export function getUser() {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem("auth_user");
  return raw ? JSON.parse(raw) : null;
}

export function setUser(user: unknown) {
  if (typeof window === "undefined") return;
  if (user) window.sessionStorage.setItem("auth_user", JSON.stringify(user));
  else window.sessionStorage.removeItem("auth_user");
}

export async function apiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const token = getToken();
  const res = await fetch(path, {
    method: options.method || "GET",
    headers: {
      ...BASE_HEADERS,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 401) {
    setToken(null);
    setUser(null);
    if (
      typeof window !== "undefined" &&
      !window.location.pathname.startsWith("/login")
    ) {
      redirect("/login");
    }
    throw new ApiError(401, { error: "Unauthorized" });
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}
