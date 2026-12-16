"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageLoader } from "@/components/page-loader";
import { useRequireRole } from "@/lib/auth-client";
import { apiFetch } from "@/lib/api-client";
import { SectionTitle } from "@/components/dashboard-chrome";
import {
  ArrowLeft,
  AudioLines,
  MapPin,
  Boxes,
  ExternalLink,
} from "lucide-react";

interface SurveyDetail {
  id: string;
  shopName: string;
  ownerName: string;
  ownerPhone: string;
  address: string;
  area: string;
  shopType: string;
  notes: string | null;
  startLat: number;
  startLng: number;
  startAccuracy?: number;
  audioUrl: string;
  audioDurationSec: number;
  startedAt: string;
  submittedAt: string;
  items: { id: string; qty: number; sku: { name: string; unit: string } }[];
}

export default function SurveyDetailPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <SurveyDetailContent />
    </Suspense>
  );
}

function SurveyDetailContent() {
  const { user, loading } = useRequireRole("FIELD");
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [survey, setSurvey] = useState<SurveyDetail | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!user || !params?.id) return;
    apiFetch<{ survey: SurveyDetail }>(`/api/surveys/${params.id}`)
      .then((d) => setSurvey(d.survey))
      .catch(() => setError(true));
  }, [user, params?.id]);

  if (loading || !user) return <PageLoader />;
  if (error)
    return (
      <div className="p-4 pt-10 text-center text-sm text-destructive">
        Survey not found.
      </div>
    );
  if (!survey) return <PageLoader />;

  const fmt = (iso: string) =>
    new Date(iso).toLocaleString("en-PK", {
      timeZone: "Asia/Karachi",
      dateStyle: "medium",
      timeStyle: "short",
    });

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 py-3 flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="rounded shrink-0"
            onClick={() => router.push("/field/submitted")}
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0">
            <h1 className="font-semibold tracking-tight truncate">
              {survey.shopName}
            </h1>
            <p className="text-xs text-muted-foreground">
              Submitted {fmt(survey.submittedAt)}
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 sm:px-6 py-6 space-y-6 animate-fade-up">
        <section className="space-y-3">
          <SectionTitle>Shop information</SectionTitle>
          <Card className="rounded card-shadow">
            <CardContent className="p-5 space-y-2.5 text-sm">
              <Row label="Owner" value={survey.ownerName} />
              <Row label="Phone" value={survey.ownerPhone} />
              <Row label="Address" value={survey.address} />
              <Row label="Area / city" value={survey.area} />
              <Row label="Shop type" value={survey.shopType} />
              {survey.notes && <Row label="Notes" value={survey.notes} />}
            </CardContent>
          </Card>
        </section>

        <section className="space-y-3">
          <SectionTitle>Quantities</SectionTitle>
          <Card className="rounded card-shadow">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                <Boxes className="h-4 w-4" /> Deducted stock
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {survey.items.map((i) => (
                <div
                  key={i.id}
                  className="flex justify-between items-center py-2 border-b border-border/60 last:border-0 text-sm"
                >
                  <span>{i.sku.name}</span>
                  <span className="font-semibold tabular-nums">
                    {i.qty}{" "}
                    <span className="text-muted-foreground font-normal">
                      {i.sku.unit}
                    </span>
                  </span>
                </div>
              ))}
              {survey.items.length === 0 && (
                <p className="text-sm text-muted-foreground py-2">
                  No quantities recorded.
                </p>
              )}
            </CardContent>
          </Card>
        </section>

        <section className="space-y-3">
          <SectionTitle>Verification</SectionTitle>
          <Card className="rounded card-shadow">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                <AudioLines className="h-4 w-4" /> Audio recording
              </CardTitle>
            </CardHeader>
            <CardContent>
              {survey.audioUrl ? (
                <audio controls src={survey.audioUrl} className="w-full" />
              ) : (
                <p className="text-sm text-muted-foreground">
                  No audio available.
                </p>
              )}
            </CardContent>
          </Card>
          <Card className="rounded card-shadow">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                <MapPin className="h-4 w-4" /> Start location
              </CardTitle>
            </CardHeader>
            <CardContent>
              <StartLocationMap
                lat={survey.startLat}
                lng={survey.startLng}
                accuracy={survey.startAccuracy}
                title={`Location of ${survey.shopName}`}
              />
            </CardContent>
          </Card>
        </section>
      </main>
    </div>
  );
}

function StartLocationMap({
  lat,
  lng,
  accuracy,
  title,
}: {
  lat: number;
  lng: number;
  accuracy?: number;
  title: string;
}) {
  // Small bounding box around the point (about 500 m each way)
  const d = 0.005;
  const bbox = [lng - d, lat - d, lng + d, lat + d].join(",");
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`;
  const mapsLink = `https://www.google.com/maps?q=${lat},${lng}`;

  return (
    <div className="space-y-2">
      <div className="h-56 w-full overflow-hidden rounded border border-border bg-muted">
        <iframe
          title={title}
          src={src}
          className="h-full w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      </div>
      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span className="tabular-nums">
          {lat.toFixed(5)}, {lng.toFixed(5)}
          {typeof accuracy === "number" && ` (±${Math.round(accuracy)} m)`}
        </span>
        <a
          href={mapsLink}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          Open in Google Maps <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="font-medium text-right break-words min-w-0">
        {value}
      </span>
    </div>
  );
}
