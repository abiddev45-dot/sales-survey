"use client";

import { useRef, useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { PageLoader } from "@/components/page-loader";
import { DashHeader, DashMain } from "@/components/dashboard-chrome";
import { apiFetch } from "@/lib/api-client";
import { AudioRecorder } from "@/lib/audio-recorder";
import {
  Loader2,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Store,
  Boxes,
} from "lucide-react";
import { useRouter } from "next/navigation";

interface SkuWithStock {
  skuId: string;
  name: string;
  unit: string;
  quantity: number;
  stockError: string | null;
}

interface SurveyFormProps {
  recorderRef: React.RefObject<AudioRecorder | null>;
  startLoc: { lat: number; lng: number; accuracy: number };
  startedAt: string;
  onBlocked: () => void;
}

export function SurveyForm({
  recorderRef,
  startLoc,
  startedAt,
  onBlocked,
}: SurveyFormProps) {
  const router = useRouter();
  const [page, setPage] = useState<1 | 2>(1);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [address, setAddress] = useState("");
  const [area, setArea] = useState("");
  const [shopType, setShopType] = useState<"retail" | "wholesale">("retail");
  const [notes, setNotes] = useState("");
  const [page1Error, setPage1Error] = useState<string | null>(null);

  const [skus, setSkus] = useState<SkuWithStock[]>([]);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [skusLoading, setSkusLoading] = useState(true);

  useEffect(() => {
    apiFetch<{
      skus: { skuId: string; name: string; unit: string; quantity: number }[];
    }>("/api/stock")
      .then((data) => {
        setSkus(data.skus.map((s) => ({ ...s, stockError: null })));
        setSkusLoading(false);
      })
      .catch(() => setSkusLoading(false));
  }, []);

  const clientKeyRef = useRef<string>(
    `ck_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`,
  );

  function validatePage1(): boolean {
    if (!shopName.trim()) {
      setPage1Error("Shop name is required");
      return false;
    }
    if (!ownerName.trim()) {
      setPage1Error("Owner name is required");
      return false;
    }
    if (!/^\+?[0-9]{7,15}$/.test(ownerPhone.replace(/[\s-]/g, ""))) {
      setPage1Error("Enter a valid phone number (7–15 digits)");
      return false;
    }
    if (!address.trim()) {
      setPage1Error("Address is required");
      return false;
    }
    if (!area.trim()) {
      setPage1Error("Area / city is required");
      return false;
    }
    setPage1Error(null);
    return true;
  }

  async function checkStock(skuId: string, qtyVal: number) {
    try {
      const data = await apiFetch<{ available: number; sufficient: boolean }>(
        "/api/stock/check",
        { method: "POST", body: { skuId, qty: qtyVal } },
      );
      setSkus((prev) =>
        prev.map((s) =>
          s.skuId === skuId
            ? {
                ...s,
                stockError: data.sufficient
                  ? null
                  : `Only ${data.available} in stock`,
              }
            : s,
        ),
      );
    } catch {
      // hint only
    }
  }

  async function uploadAudio(blob: Blob): Promise<string> {
    const sign = await apiFetch<{
      cloudName: string;
      apiKey: string;
      timestamp: number;
      publicId: string;
      signature: string;
      resourceType: string;
    }>("/api/uploads/sign", { method: "POST", body: {} });

    const form = new FormData();
    form.append("file", blob);
    form.append("api_key", sign.apiKey);
    form.append("timestamp", String(sign.timestamp));
    form.append("public_id", sign.publicId);
    form.append("signature", sign.signature);
    // form.append("resource_type", sign.resourceType);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${sign.cloudName}/video/upload`,
      {
        method: "POST",
        body: form,
      },
    );
    if (!res.ok) throw new Error("Audio upload failed");
    const data = (await res.json()) as { secure_url: string };
    return data.secure_url;
  }

  async function onSubmit() {
    setSubmitError(null);
    const rec = recorderRef.current;
    if (!rec) {
      setSubmitError("Recording is not active. Please start a new survey.");
      onBlocked();
      return;
    }

    setSubmitting(true);
    try {
      const stopped = await rec.stop();
      if (!stopped) {
        setSubmitError("Recording was lost. Please start a new survey.");
        onBlocked();
        return;
      }
      const endLoc = await new Promise<GeolocationPosition | null>(
        (resolve) => {
          navigator.geolocation.getCurrentPosition(
            resolve,
            () => resolve(null),
            {
              enableHighAccuracy: true,
              timeout: 15000,
            },
          );
        },
      );

      let audioUrl = "";
      try {
        audioUrl = await uploadAudio(stopped.blob);
      } catch {
        setSubmitError(
          "Audio upload failed. Tap retry to try uploading again.",
        );
        setSubmitting(false);
        return;
      }

      const items = skus.map((s) => ({
        skuId: s.skuId,
        qty: parseInt(qty[s.skuId] || "0", 10) || 0,
      }));

      const result = await apiFetch<{ surveyId: string }>("/api/surveys", {
        method: "POST",
        body: {
          clientKey: clientKeyRef.current,
          shopName,
          ownerName,
          ownerPhone,
          address,
          area,
          shopType,
          notes: notes || null,
          startLat: startLoc.lat,
          startLng: startLoc.lng,
          startAccuracy: startLoc.accuracy,
          endLat: endLoc?.coords.latitude ?? null,
          endLng: endLoc?.coords.longitude ?? null,
          endAccuracy: endLoc?.coords.accuracy ?? null,
          audioUrl,
          audioDurationSec: stopped.durationSec,
          startedAt,
          items,
        },
      });

      setSuccess(true);
      setTimeout(() => router.push("/field/submitted"), 2200);
    } catch (err) {
      const apiErr = err as {
        status?: number;
        data?: { error?: string; skuId?: string; available?: number };
      };
      if (apiErr.status === 409 && apiErr.data?.skuId) {
        setSubmitError(
          `Stock changed while you were working: only ${apiErr.data.available} left for one of the SKUs. Adjust quantities and retry.`,
        );
      } else if (apiErr.status === 409) {
        setSubmitError("This survey was already submitted (duplicate).");
      } else {
        setSubmitError(apiErr.data?.error || "Submit failed. Please retry.");
      }
      setSubmitting(false);
    }
  }

  if (success) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-4 text-center animate-fade-up">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-secondary">
          <CheckCircle2 className="h-10 w-10 text-primary" />
        </div>
        <h2 className="text-2xl font-semibold tracking-tight">
          Survey submitted
        </h2>
        <p className="text-sm text-muted-foreground">
          Redirecting to Submitted Surveys…
        </p>
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
      </div>
    );
  }

  const totalQty = Object.values(qty).reduce(
    (a, v) => a + (parseInt(v || "0", 10) || 0),
    0,
  );

  return (
    <div className="min-h-screen">
      {submitting && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="rounded card-shadow-lg max-w-sm w-full">
            <CardContent className="py-8 flex flex-col items-center gap-3 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm font-medium">Submitting survey…</p>
              <p className="text-xs text-muted-foreground">
                Uploading audio and updating stock
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      <DashHeader
        title={page === 1 ? "Shop details" : "Quantities"}
        subtitle={
          page === 1
            ? "Page 1 of 2 · shop information"
            : "Page 2 of 2 · stock deduction"
        }
      />

      {/* Progress bar */}
      <div className="h-1 bg-muted">
        <div
          className="h-full bg-primary transition-all duration-300"
          style={{ width: page === 1 ? "50%" : "100%" }}
        />
      </div>

      <DashMain>
        {page === 1 && (
          <Card className="rounded card-shadow max-w-xl mx-auto">
            <CardContent className="p-5 sm:p-6 space-y-5">
              <FormHeading
                icon={<Store className="h-4 w-4" />}
                title="Shop information"
              />
              <div className="space-y-1.5">
                <Label htmlFor="shopName">Shop name *</Label>
                <Input
                  id="shopName"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="h-11 rounded bg-card"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ownerName">Owner name *</Label>
                <Input
                  id="ownerName"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="h-11 rounded bg-card"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ownerPhone">Owner phone *</Label>
                <Input
                  id="ownerPhone"
                  type="tel"
                  inputMode="tel"
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                  placeholder="03001234567"
                  className="h-11 rounded bg-card"
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="address">Address *</Label>
                  <Input
                    id="address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="h-11 rounded bg-card"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="area">Area / city *</Label>
                  <Input
                    id="area"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="h-11 rounded bg-card"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Shop type *</Label>
                <RadioGroup
                  value={shopType}
                  onValueChange={(v) =>
                    setShopType(v as "retail" | "wholesale")
                  }
                  className="flex gap-6 pt-1"
                >
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="retail" id="rt" />
                    <Label htmlFor="rt" className="font-normal cursor-pointer">
                      Retail
                    </Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="wholesale" id="ws" />
                    <Label htmlFor="ws" className="font-normal cursor-pointer">
                      Wholesale
                    </Label>
                  </div>
                </RadioGroup>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="rounded bg-card"
                  rows={3}
                />
              </div>

              {page1Error && (
                <p
                  className="text-sm text-destructive bg-destructive/10 border border-destructive/25 rounded px-3 py-2 flex items-center gap-2"
                  role="alert"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0" /> {page1Error}
                </p>
              )}

              <Button
                className="w-full h-12 rounded gap-2"
                onClick={() => {
                  if (validatePage1()) setPage(2);
                }}
              >
                Next <ArrowRight className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        )}

        {page === 2 && (
          <Card className="rounded card-shadow max-w-xl mx-auto">
            <CardContent className="p-5 sm:p-6 space-y-5">
              <FormHeading
                icon={<Boxes className="h-4 w-4" />}
                title="Quantity to deduct"
                subtitle="Enter how many of each SKU this shop took. Blank = 0."
              />
              {skusLoading && (
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              )}
              {skus.map((s) => (
                <div key={s.skuId} className="space-y-1">
                  <div className="flex items-center justify-between gap-4">
                    <Label
                      htmlFor={`q-${s.skuId}`}
                      className="font-normal flex-1 text-sm"
                    >
                      {s.name}{" "}
                      <span className="text-muted-foreground">({s.unit})</span>
                    </Label>
                    <Input
                      id={`q-${s.skuId}`}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      value={qty[s.skuId] || ""}
                      onChange={(e) => {
                        const v = e.target.value.replace(/[^0-9]/g, "");
                        setQty((prev) => ({ ...prev, [s.skuId]: v }));
                      }}
                      onBlur={() => {
                        const v = parseInt(qty[s.skuId] || "0", 10) || 0;
                        if (v > 0) void checkStock(s.skuId, v);
                      }}
                      className="rounded w-24 text-right h-11 bg-card"
                    />
                  </div>
                  {s.stockError && (
                    <p className="text-xs text-destructive">{s.stockError}</p>
                  )}
                </div>
              ))}

              {submitError && (
                <div className="rounded border border-destructive/40 bg-destructive/5 p-3 space-y-3">
                  <p className="text-sm text-destructive flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />{" "}
                    {submitError}
                  </p>
                  {submitError.includes("Audio upload failed") && (
                    <Button
                      onClick={() => void onSubmit()}
                      className="w-full rounded gap-2"
                      size="sm"
                    >
                      <RefreshCw className="h-4 w-4" /> Retry upload & submit
                    </Button>
                  )}
                </div>
              )}

              <div className="flex gap-3 pt-1">
                <Button
                  variant="outline"
                  className="flex-1 h-12 rounded gap-2 bg-card"
                  onClick={() => setPage(1)}
                  disabled={submitting}
                >
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button
                  className="flex-1 h-12 rounded gap-2"
                  onClick={() => void onSubmit()}
                  disabled={submitting}
                >
                  Submit <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground text-center">
                Total to deduct:{" "}
                <span className="font-medium text-foreground tabular-nums">
                  {totalQty}
                </span>
              </p>
            </CardContent>
          </Card>
        )}
      </DashMain>
    </div>
  );
}

function FormHeading({
  icon,
  title,
  subtitle,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="flex items-start gap-3 pb-1">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-secondary text-primary">
        {icon}
      </div>
      <div>
        <h2 className="font-semibold tracking-tight">{title}</h2>
        {subtitle && (
          <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>
        )}
      </div>
    </div>
  );
}
