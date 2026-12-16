"use client";

import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLogout } from "@/lib/auth-client";

export function LogoutButton() {
  const logout = useLogout();
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => void logout()}
      className="gap-2 rounded bg-card"
    >
      <LogOut className="h-4 w-4" />
      <span className="hidden sm:inline">Logout</span>
    </Button>
  );
}

export function DashHeader({
  title,
  subtitle,
  icon,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {icon && (
            <div className="hidden sm:flex h-9 w-9 items-center justify-center rounded hero-gradient text-white shrink-0">
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-semibold tracking-tight text-foreground truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs text-muted-foreground truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        <LogoutButton />
      </div>
    </header>
  );
}

export function DashMain({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-6xl w-full px-4 sm:px-6 py-5 sm:py-8 animate-fade-up">
      {children}
    </main>
  );
}

export function StatTile({
  label,
  value,
  icon,
}: {
  label: string;
  value?: number;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded border border-border bg-card card-shadow p-4 flex items-center gap-3">
      {icon && (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-secondary text-primary">
          {icon}
        </div>
      )}
      <div className="min-w-0">
        <p className="text-lg sm:text-xl font-semibold tabular-nums tracking-tight">
          {value === undefined ? "—" : value.toLocaleString()}
        </p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
      {children}
    </h2>
  );
}
