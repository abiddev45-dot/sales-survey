'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageLoader } from '@/components/page-loader';
import { DashHeader, DashMain, SectionTitle } from '@/components/dashboard-chrome';
import { useRequireRole } from '@/lib/auth-client';
import { apiFetch } from '@/lib/api-client';
import { SurveysFeed, useSurveys } from '@/components/dashboard-shared';
import { Loader2, Users, ClipboardList } from 'lucide-react';

interface FieldUserRow {
  id: string;
  name: string;
  email: string;
  surveyCount: number;
}

export default function ManagerPage() {
  const { user, loading } = useRequireRole('MANAGER');
  const [fieldUsers, setFieldUsers] = useState<FieldUserRow[] | null>(null);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ users: FieldUserRow[] }>('/api/dashboard/field-users')
      .then((d) => setFieldUsers(d.users))
      .catch(() => setFieldUsers([]));
  }, [user]);

  const { surveys, loading: surveysLoading } = useSurveys('');

  if (loading || !user) return <PageLoader />;

  return (
    <div className="min-h-screen">
      <DashHeader title="Manager Dashboard" subtitle={user.name} icon={<ClipboardList className="h-5 w-5" />} />
      <DashMain>
        <div className="grid gap-4 lg:grid-cols-2">
          <ManagerStock />

          <Card className="rounded card-shadow">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" /> Field users
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {!fieldUsers && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
              {fieldUsers?.length === 0 && (
                <p className="text-sm text-muted-foreground py-2">No field users under you.</p>
              )}
              {fieldUsers?.map((f) => (
                <div
                  key={f.id}
                  className="flex justify-between items-center py-2 border-b border-border/60 last:border-0 text-sm"
                >
                  <div>
                    <p className="font-medium">{f.name}</p>
                    <p className="text-xs text-muted-foreground">{f.email}</p>
                  </div>
                  <span className="rounded bg-secondary text-secondary-foreground text-xs font-medium px-2 py-1 tabular-nums">
                    {f.surveyCount} surveys
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <section className="space-y-3">
          <SectionTitle>Surveys conducted</SectionTitle>
          <SurveysFeed surveys={surveys} loading={surveysLoading} />
        </section>
      </DashMain>
    </div>
  );
}

function ManagerStock() {
  const [skus, setSkus] = useState<
    { skuId: string; name: string; unit: string; quantity: number }[] | null
  >(null);

  useEffect(() => {
    apiFetch<{ skus: { skuId: string; name: string; unit: string; quantity: number }[] }>('/api/stock')
      .then((d) => setSkus(d.skus))
      .catch(() => setSkus([]));
  }, []);

  return (
    <Card className="rounded card-shadow">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Current stock</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        {!skus && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
        {skus?.map((s) => (
          <div
            key={s.skuId}
            className="flex justify-between items-center py-2 border-b border-border/60 last:border-0 text-sm"
          >
            <span>{s.name}</span>
            <span className="font-semibold tabular-nums">
              {s.quantity.toLocaleString()}{' '}
              <span className="text-muted-foreground font-normal">{s.unit}</span>
            </span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
