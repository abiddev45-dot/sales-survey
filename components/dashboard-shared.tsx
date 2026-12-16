"use client";

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api-client";
import {
  Loader2,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  Package,
  Store,
  UserRound,
} from "lucide-react";

export interface Movement {
  id: string;
  qty: number;
  type: string;
  balanceAfter: number;
  createdAt: string;
  user: { id: string; name: string; role: string } | null;
  sku: { id: string; name: string; unit: string } | null;
  survey: { id: string; shopName: string } | null;
}

export interface FilterState {
  managerId: string;
  fieldUserId: string;
  skuId: string;
  from: string;
  to: string;
}

export function MovementFilters({
  managers,
  fieldUsers,
  skus,
  values,
  onChange,
  showFieldUserFilter,
}: {
  managers: { id: string; name: string }[];
  fieldUsers?: { id: string; name: string }[];
  skus: { skuId: string; name: string }[];
  values: FilterState;
  onChange: (v: Partial<FilterState>) => void;
  showFieldUserFilter?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
      {managers.length > 0 && (
        <div className="space-y-1.5">
          <Label className="text-xs">Manager</Label>
          <Select
            value={values.managerId}
            onValueChange={(v) => onChange({ managerId: v ?? "all" })}
          >
            <SelectTrigger className="rounded bg-card">
              <SelectValue placeholder="All" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              {managers.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {showFieldUserFilter && fieldUsers && fieldUsers.length > 0 && (
        <div className="space-y-1.5">
          <Label className="text-xs">Field user</Label>
          <Select
            value={values.fieldUserId}
            onValueChange={(v) => onChange({ fieldUserId: v ?? "all" })}
          >
            <SelectTrigger className="rounded bg-card">
              <SelectValue placeholder="All" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              {fieldUsers.map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  {f.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div className="space-y-1.5">
        <Label className="text-xs">SKU</Label>
        <Select
          value={values.skuId}
          onValueChange={(v) => onChange({ skuId: v ?? "all" })}
        >
          <SelectTrigger className="rounded bg-card">
            <SelectValue placeholder="All" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            {skus.map((s) => (
              <SelectItem key={s.skuId} value={s.skuId}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">From</Label>
        <Input
          type="date"
          className="rounded bg-card"
          value={values.from}
          onChange={(e) => onChange({ from: e.target.value })}
        />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">To</Label>
        <Input
          type="date"
          className="rounded bg-card"
          value={values.to}
          onChange={(e) => onChange({ to: e.target.value })}
        />
      </div>
    </div>
  );
}

export function useMovements(query: string) {
  const [movements, setMovements] = useState<Movement[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiFetch<{ movements: Movement[] }>(
      `/api/movements${query ? `?${query}` : ""}`,
    )
      .then((d) => {
        if (!cancelled) {
          setMovements(d.movements);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMovements([]);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  return { movements, loading };
}

export interface SurveySummary {
  id: string;
  shopName: string;
  area: string;
  shopType: string;
  submittedAt: string;
  fieldUser: { id: string; name: string } | null;
  distributor: { id: string; name: string } | null;
  items: {
    id: string;
    qty: number;
    sku: { name: string; unit: string };
  }[];
}

export function useSurveys(query: string) {
  const [surveys, setSurveys] = useState<SurveySummary[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiFetch<{ surveys: SurveySummary[] }>(
      `/api/surveys${query ? `?${query}` : ""}`,
    )
      .then((data) => {
        if (!cancelled) {
          setSurveys(data.surveys);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSurveys([]);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  return { surveys, loading };
}

export function SurveysFeed({
  surveys,
  loading,
  emptyText = "No surveys found.",
}: {
  surveys: SurveySummary[] | null;
  loading: boolean;
  emptyText?: string;
}) {
  const [openSurveyId, setOpenSurveyId] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!surveys || surveys.length === 0) {
    return (
      <div className="rounded border border-dashed border-border bg-card py-10 text-center">
        <Store className="mx-auto h-7 w-7 text-muted-foreground/60" />
        <p className="mt-2 text-sm text-muted-foreground">{emptyText}</p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {surveys.map((survey) => {
        const isOpen = openSurveyId === survey.id;
        const totalQty = survey.items.reduce((sum, item) => sum + item.qty, 0);
        const date = new Date(survey.submittedAt).toLocaleString("en-PK", {
          timeZone: "Asia/Karachi",
          dateStyle: "medium",
          timeStyle: "short",
        });

        return (
          <div
            key={survey.id}
            className="rounded border border-border bg-card card-shadow overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setOpenSurveyId(isOpen ? null : survey.id)}
              className="w-full text-left p-4 flex items-center gap-3 transition-colors hover:bg-muted/40 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ring"
              aria-expanded={isOpen}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-secondary text-primary">
                <Store className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium truncate">{survey.shopName}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                  <span>{date}</span>
                  <span className="hidden sm:inline">·</span>
                  <span>{survey.fieldUser?.name || "Field user"}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right">
                  <p className="font-semibold text-primary tabular-nums">
                    {totalQty}
                  </p>
                  <p className="text-[11px] text-muted-foreground">total qty</p>
                </div>
                <ChevronDown
                  className={`h-5 w-5 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`}
                />
              </div>
            </button>

            {isOpen && (
              <div className="border-t border-border bg-muted/20 px-4 pb-4 pt-3 animate-fade-up">
                <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <UserRound className="h-3.5 w-3.5" />{" "}
                    {survey.fieldUser?.name || "Unknown field user"}
                  </span>
                  <span>{survey.area}</span>
                  <span className="capitalize">{survey.shopType}</span>
                </div>
                <div className="rounded border border-border bg-card overflow-hidden">
                  <div className="grid grid-cols-[1fr_auto] gap-3 border-b border-border px-3 py-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    <span>Items in this survey</span>
                    <span>Quantity</span>
                  </div>
                  {survey.items.length === 0 ? (
                    <p className="px-3 py-4 text-sm text-muted-foreground">
                      No items placed in this survey.
                    </p>
                  ) : (
                    survey.items.map((item) => (
                      <div
                        key={item.id}
                        className="grid grid-cols-[1fr_auto] gap-3 px-3 py-2.5 text-sm border-b border-border/60 last:border-0"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <Package className="h-3.5 w-3.5 shrink-0 text-primary" />
                          <span className="truncate">{item.sku.name}</span>
                        </span>
                        <span className="font-semibold tabular-nums">
                          {item.qty} {item.sku.unit}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function MovementsFeed({
  movements,
  loading,
  emptyText = "No movements yet.",
}: {
  movements: Movement[] | null;
  loading: boolean;
  emptyText?: string;
}) {
  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }
  if (!movements || movements.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-8 text-center">
        {emptyText}
      </p>
    );
  }
  return (
    <div className="space-y-2">
      {movements.map((m) => {
        const timeStr = new Date(m.createdAt).toLocaleString("en-PK", {
          timeZone: "Asia/Karachi",
          dateStyle: "short",
          timeStyle: "short",
        });
        const isRestock = m.type === "RESTOCK";
        return (
          <div
            key={m.id}
            className="rounded border border-border bg-card p-3.5 flex items-start gap-3 text-sm card-shadow-sm"
          >
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded ${
                isRestock
                  ? "bg-success/10 text-success"
                  : "bg-secondary text-primary"
              }`}
            >
              {isRestock ? (
                <ArrowDownLeft className="h-4 w-4" />
              ) : (
                <ArrowUpRight className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-2">
                <p className="font-medium truncate">
                  {isRestock ? "Restock" : "Survey deduction"}
                  {m.survey?.shopName ? ` — ${m.survey.shopName}` : ""}
                </p>
                <span
                  className={`font-semibold tabular-nums shrink-0 ${
                    isRestock ? "text-success" : "text-primary"
                  }`}
                >
                  {isRestock ? "+" : "−"}
                  {m.qty} {m.sku?.unit || ""}
                </span>
              </div>
              <div className="text-xs text-muted-foreground flex justify-between gap-2 mt-0.5">
                <span className="truncate">
                  {m.user?.name || "—"} · {m.sku?.name || "—"}
                </span>
                <span className="shrink-0 tabular-nums">
                  bal. {m.balanceAfter}
                </span>
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {timeStr}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function StockList({
  skus,
}: {
  skus: { skuId: string; name: string; unit: string; quantity: number }[];
}) {
  return (
    <Card className="rounded card-shadow">
      <CardContent className="p-5 space-y-1">
        {skus.length === 0 && (
          <p className="text-sm text-muted-foreground">No SKUs.</p>
        )}
        {skus.map((s) => (
          <div
            key={s.skuId}
            className="flex justify-between items-center py-2 border-b border-border/60 last:border-0 text-sm"
          >
            <span>{s.name}</span>
            <span className="font-semibold tabular-nums">
              {s.quantity.toLocaleString()}{" "}
              <span className="text-muted-foreground font-normal">
                {s.unit}
              </span>
            </span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
