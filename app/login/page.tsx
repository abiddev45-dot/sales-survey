"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch, setToken, setUser } from "@/lib/api-client";
import { ROLE_HOME, type AuthUser } from "@/lib/auth-client";
import { Loader2, Mountain, ArrowRight, ShieldCheck } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: AuthUser }>(
        "/api/auth/login",
        {
          method: "POST",
          body: { email, password },
        },
      );
      setToken(data.token);
      setUser(data.user);
      router.replace(ROLE_HOME[data.user.role]);
    } catch (err) {
      const apiErr = err as { data?: { error?: string } };
      setError(apiErr.data?.error || "Login failed");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.1fr_1fr]">
      {/* Brand panel — desktop only */}
      <div className="hidden lg:flex hero-gradient flex-col justify-between p-12 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded bg-white/15">
            <Mountain className="h-5 w-5" />
          </div>
          {/* <span className="text-lg font-semibold tracking-tight">
            Lucky Cement
          </span> */}
        </div>
        <div className="max-w-md space-y-4">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">
            Field sales surveys, verified end to end.
          </h1>
          <p className="text-white/70 leading-relaxed">
            Capture shop visits with audio and location evidence, deduct
            distributor stock in real time, and give every role the visibility
            they need.
          </p>
          <div className="flex items-center gap-2 pt-4 text-sm text-white/70">
            <ShieldCheck className="h-4 w-4" />
            Role-scoped access across company, region, distributor and field
            teams
          </div>
        </div>
        <p className="text-xs text-white/50">
          Demo environment · one company seeded
        </p>
      </div>

      {/* Form panel */}
      <div className="min-h-screen lg:min-h-0 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="flex h-9 w-9 items-center justify-center rounded hero-gradient text-white">
              <Mountain className="h-5 w-5" />
            </div>
            <span className="text-lg font-semibold tracking-tight text-foreground">
              Lucky Cement
            </span>
          </div>

          <h2 className="text-2xl font-semibold tracking-tight">Sign in</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Use your work email to continue.
          </p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@lucky.com"
                className="h-11 rounded bg-card"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 rounded bg-card"
              />
            </div>
            {error && (
              <p
                className="text-sm text-destructive bg-destructive/10 border border-destructive/25 rounded px-3 py-2"
                role="alert"
              >
                {error}
              </p>
            )}
            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded gap-2"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              {loading ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <details className="mt-6 group">
            <summary className="cursor-pointer select-none text-sm font-medium text-primary">
              Demo accounts
            </summary>
            <div className="mt-2 rounded border border-border bg-card card-shadow p-3 text-xs text-muted-foreground space-y-1.5">
              <p className="font-medium text-foreground">
                Password for all: demo123
              </p>
              <p>admin@lucky.com — company admin</p>
              <p>dist1@lucky.com — distributor</p>
              <p>1m1@lucky.com — manager</p>
              <p>111f1@lucky.com — field user</p>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
