"use client";

import { useEffect, useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageLoader } from "@/components/page-loader";
import {
  DashHeader,
  DashMain,
  SectionTitle,
} from "@/components/dashboard-chrome";
import { useRequireRole } from "@/lib/auth-client";
import { apiFetch } from "@/lib/api-client";
import {
  useSurveys,
  MovementFilters,
  SurveysFeed,
} from "@/components/dashboard-shared";
import { Loader2, PackagePlus, CheckCircle2, Truck } from "lucide-react";

interface Sku {
  skuId: string;
  name: string;
  unit: string;
  quantity: number;
}

export default function DistributorPage() {
  const { user, loading } = useRequireRole("DISTRIBUTOR");
  const [skus, setSkus] = useState<Sku[] | null>(null);
  const [managers, setManagers] = useState<{ id: string; name: string }[]>([]);
  const [filters, setFilters] = useState({
    managerId: "all",
    fieldUserId: "all",
    skuId: "all",
    from: "",
    to: "",
  });

  async function refresh() {
    try {
      const d = await apiFetch<{
        skus: Sku[];
        managers: { id: string; name: string }[];
      }>("/api/stock");
      setSkus(d.skus);
      setManagers(d.managers);
    } catch {
      setSkus([]);
    }
  }

  useEffect(() => {
    if (!user) return;
    void refresh();
  }, [user]);

  const query = useMemo(() => {
    const p = new URLSearchParams();
    if (filters.managerId !== "all") p.set("managerId", filters.managerId);
    if (filters.fieldUserId !== "all")
      p.set("fieldUserId", filters.fieldUserId);
    if (filters.skuId !== "all") p.set("skuId", filters.skuId);
    if (filters.from) p.set("from", filters.from);
    if (filters.to) p.set("to", filters.to);
    return p.toString();
  }, [filters]);

  const { surveys, loading: surveysLoading } = useSurveys(query);

  if (loading || !user) return <PageLoader />;

  return (
    <div className="min-h-screen">
      <DashHeader
        title="Distributor Dashboard"
        subtitle={user.name}
        icon={<Truck className="h-5 w-5" />}
      />
      <DashMain>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="rounded card-shadow">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Current stock</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {!skus && (
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              )}
              {skus?.map((s) => (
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

          <RestockForm skus={skus || []} onDone={() => void refresh()} />
        </div>

        <section className="space-y-3">
          <SectionTitle>Surveys conducted</SectionTitle>
          <Card className="rounded card-shadow">
            <CardContent className="p-4 space-y-4">
              <MovementFilters
                managers={managers}
                skus={(skus || []).map((s) => ({
                  skuId: s.skuId,
                  name: s.name,
                }))}
                values={filters}
                onChange={(v) => setFilters((f) => ({ ...f, ...v }))}
              />
              <SurveysFeed surveys={surveys} loading={surveysLoading} />
            </CardContent>
          </Card>
        </section>
      </DashMain>
    </div>
  );
}

function RestockForm({ skus, onDone }: { skus: Sku[]; onDone: () => void }) {
  const [skuId, setSkuId] = useState<string>("");
  const [qty, setQty] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    if (!skuId) {
      setError("Pick a SKU");
      return;
    }
    const n = parseInt(qty, 10);
    if (!Number.isInteger(n) || n < 1) {
      setError("Enter a whole quantity of 1 or more");
      return;
    }
    setBusy(true);
    try {
      await apiFetch("/api/stock/restock", {
        method: "POST",
        body: { skuId, qty: n },
      });
      setDone(true);
      setQty("");
      setTimeout(() => setDone(false), 2500);
      onDone();
    } catch (err) {
      const apiErr = err as { data?: { error?: string } };
      setError(apiErr.data?.error || "Restock failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="rounded card-shadow">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <PackagePlus className="h-4 w-4 text-primary" /> Add stock
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <Label>SKU</Label>
          <Select value={skuId} onValueChange={(v) => setSkuId(v ?? "")}>
            <SelectTrigger className="rounded bg-card">
              <SelectValue placeholder="Pick a SKU" />
            </SelectTrigger>
            <SelectContent>
              {skus.map((s) => (
                <SelectItem key={s.skuId} value={s.skuId}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="restock-qty">Quantity</Label>
          <Input
            id="restock-qty"
            type="number"
            inputMode="numeric"
            min={1}
            value={qty}
            onChange={(e) => setQty(e.target.value.replace(/[^0-9]/g, ""))}
            className="rounded h-11 bg-card"
          />
        </div>
        {error && (
          <p className="text-sm text-destructive bg-destructive/10 border border-destructive/25 rounded px-3 py-2">
            {error}
          </p>
        )}
        {done && (
          <p className="text-sm text-primary flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" /> Stock added
          </p>
        )}
        <Button
          onClick={() => void submit()}
          disabled={busy}
          className="w-full h-11 rounded gap-2"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          Add stock
        </Button>
      </CardContent>
    </Card>
  );
}
