"use client";

import { useEffect, useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  StatTile,
  SectionTitle,
} from "@/components/dashboard-chrome";
import { useRequireRole } from "@/lib/auth-client";
import { apiFetch } from "@/lib/api-client";
import {
  useMovements,
  MovementFilters,
  MovementsFeed,
} from "@/components/dashboard-shared";
import {
  Loader2,
  Factory,
  ClipboardList,
  PackageSearch,
  Boxes,
  FileText,
} from "lucide-react";

interface Region {
  id: string;
  name: string;
}
interface Distributor {
  id: string;
  name: string;
  regionId: string | null;
}

export default function AdminPage() {
  const { user, loading } = useRequireRole("COMPANY_ADMIN");
  const [regions, setRegions] = useState<Region[]>([]);
  const [distributors, setDistributors] = useState<Distributor[]>([]);
  const [skus, setSkus] = useState<{ skuId: string; name: string }[]>([]);
  const [managers, setManagers] = useState<{ id: string; name: string }[]>([]);
  const [regionId, setRegionId] = useState("all");
  const [distributorId, setDistributorId] = useState("all");
  const [filters, setFilters] = useState({
    managerId: "all",
    fieldUserId: "all",
    skuId: "all",
    from: "",
    to: "",
  });

  useEffect(() => {
    if (!user) return;
    apiFetch<{
      regions: Region[];
      distributors: Distributor[];
      skus: { skuId: string; name: string }[];
      managers: { id: string; name: string }[];
    }>("/api/stock")
      .then((d) => {
        setRegions(d.regions || []);
        setDistributors(d.distributors || []);
        setSkus(d.skus);
        setManagers(d.managers || []);
      })
      .catch(() => null);
  }, [user]);

  const scopeQuery = useMemo(() => {
    const p = new URLSearchParams();
    if (regionId !== "all") p.set("regionId", regionId);
    if (distributorId !== "all") p.set("distributorId", distributorId);
    return p.toString();
  }, [regionId, distributorId]);

  const [summary, setSummary] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    if (!user) return;
    apiFetch<{ totals: Record<string, number> }>(
      `/api/dashboard/summary?${scopeQuery}`,
    )
      .then((d) => setSummary(d.totals))
      .catch(() => setSummary({}));
  }, [user, scopeQuery]);

  const movQuery = useMemo(() => {
    const p = new URLSearchParams(scopeQuery);
    if (filters.managerId !== "all") p.set("managerId", filters.managerId);
    if (filters.fieldUserId !== "all")
      p.set("fieldUserId", filters.fieldUserId);
    if (filters.skuId !== "all") p.set("skuId", filters.skuId);
    if (filters.from) p.set("from", filters.from);
    if (filters.to) p.set("to", filters.to);
    return p.toString();
  }, [scopeQuery, filters]);

  const { movements, loading: movLoading } = useMovements(movQuery);

  if (loading || !user) return <PageLoader />;

  const filteredDistributors =
    regionId === "all"
      ? distributors
      : distributors.filter((d) => d.regionId === regionId);

  return (
    <div className="min-h-screen">
      <DashHeader
        title="Company Dashboard"
        subtitle={`${user.name} · read-only overview`}
        icon={<Factory className="h-5 w-5" />}
      />
      <DashMain>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatTile
            label="Surveys"
            value={summary?.surveys}
            icon={<ClipboardList className="h-4 w-4" />}
          />
          <StatTile
            label="Total qty"
            value={summary?.totalQty}
            icon={<Boxes className="h-4 w-4" />}
          />
          <StatTile
            label="Deducted"
            value={summary?.totalDeducted}
            icon={<PackageSearch className="h-4 w-4" />}
          />
          <StatTile
            label="Stock on hand"
            value={summary?.totalStock}
            icon={<FileText className="h-4 w-4" />}
          />
        </div>

        <Card className="rounded card-shadow">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Scope</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Region</Label>
              <Select
                value={regionId}
                onValueChange={(v) => {
                  setRegionId(v ?? "all");
                  setDistributorId("all");
                }}
              >
                <SelectTrigger className="rounded bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All regions</SelectItem>
                  {regions.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Distributor</Label>
              <Select value={distributorId} onValueChange={(v) => setDistributorId(v ?? "all")}>
                <SelectTrigger className="rounded bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All distributors</SelectItem>
                  {filteredDistributors.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <section className="space-y-3">
          <SectionTitle>Ledger</SectionTitle>
          <Card className="rounded card-shadow">
            <CardContent className="p-4 space-y-4">
              <MovementFilters
                managers={managers}
                skus={skus}
                values={filters}
                onChange={(v) => setFilters((f) => ({ ...f, ...v }))}
              />
              <MovementsFeed movements={movements} loading={movLoading} />
            </CardContent>
          </Card>
        </section>
      </DashMain>
    </div>
  );
}
