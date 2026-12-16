"use client";

import { useEffect, useState } from "react";
import { PageLoader } from "@/components/page-loader";
import {
  DashHeader,
  DashMain,
  SectionTitle,
} from "@/components/dashboard-chrome";
import { useRequireRole } from "@/lib/auth-client";
import { apiFetch } from "@/lib/api-client";
import { FieldNav } from "@/components/field-nav";
import { FileText, Loader2, ChevronRight, Inbox } from "lucide-react";
import { useRouter } from "next/navigation";

interface SurveyListItem {
  id: string;
  shopName: string;
  submittedAt: string;
  items: { qty: number }[];
}

export default function SubmittedSurveysPage() {
  const { user, loading } = useRequireRole("FIELD");
  const router = useRouter();
  const [surveys, setSurveys] = useState<SurveyListItem[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ surveys: SurveyListItem[] }>("/api/surveys")
      .then((d) => setSurveys(d.surveys))
      .catch(() => setError(true));
  }, [user]);

  if (loading || !user) return <PageLoader />;

  return (
    <div className="min-h-screen pb-24">
      <DashHeader title="Submitted Surveys" subtitle={user.name} />
      <DashMain>
        {surveys === null && !error && (
          <div className="flex justify-center pt-16">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}
        {error && (
          <p className="text-sm text-destructive text-center pt-16">
            Could not load surveys. Try again later.
          </p>
        )}
        {surveys?.length === 0 && (
          <div className="flex flex-col items-center pt-20 gap-3 text-muted-foreground">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
              <Inbox className="h-6 w-6" />
            </div>
            <p className="text-sm">No surveys submitted yet.</p>
          </div>
        )}
        {surveys && surveys.length > 0 && (
          <section className="space-y-3">
            <SectionTitle>{surveys.length} submitted</SectionTitle>
            <div className="space-y-2.5">
              {surveys.map((s) => {
                const total = s.items.reduce((a, i) => a + i.qty, 0);
                const dateStr = new Date(s.submittedAt).toLocaleString(
                  "en-PK",
                  {
                    timeZone: "Asia/Karachi",
                    dateStyle: "medium",
                    timeStyle: "short",
                  },
                );
                return (
                  <button
                    key={s.id}
                    onClick={() => router.push(`/field/submitted/${s.id}`)}
                    className="w-full text-left rounded border border-border bg-card card-shadow p-4 flex items-center justify-between gap-3 transition-smooth hover:border-primary/40 hover:card-shadow-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded bg-secondary text-primary">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium truncate">{s.shopName}</p>
                        <p className="text-sm text-muted-foreground">
                          {dateStr}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <p className="font-semibold text-primary tabular-nums">
                          {total}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          total qty
                        </p>
                      </div>
                      <ChevronRight className="h-5 w-5 text-muted-foreground" />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </DashMain>
      <FieldNav active="submitted" />
    </div>
  );
}
