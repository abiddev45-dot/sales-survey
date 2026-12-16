"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageLoader } from "@/components/page-loader";
import {
  DashHeader,
  DashMain,
  SectionTitle,
} from "@/components/dashboard-chrome";
import { useRequireRole } from "@/lib/auth-client";
import { AudioRecorder, useRecorderOnEnded } from "@/lib/audio-recorder";
import { SurveyForm } from "@/components/survey-form";
import { FieldNav } from "@/components/field-nav";
import {
  Mic,
  MicOff,
  MapPin,
  MapPinOff,
  RefreshCw,
  ShieldAlert,
  CheckCircle2,
} from "lucide-react";

type PermissionPhase =
  | "checking"
  | "granting"
  | "need-both"
  | "need-mic"
  | "need-geo"
  | "ready"
  | "started"
  | "blocked-mic-revoked";

export default function SurveyPage() {
  const { user, loading } = useRequireRole("FIELD");

  const [phase, setPhase] = useState<PermissionPhase>("checking");
  const [geoError, setGeoError] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);

  const recorderRef = useRef<AudioRecorder | null>(null);
  const startLocRef = useRef<{
    lat: number;
    lng: number;
    accuracy: number;
  } | null>(null);
  const startedAtRef = useRef<string>("");

  const checkMic = useCallback(async (): Promise<boolean> => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
      return true;
    } catch (err) {
      const e = err as { name?: string };
      setMicError(
        e.name === "NotAllowedError"
          ? "Microphone access was denied. Enable it in your browser site settings, then retry."
          : "Microphone is not available on this device.",
      );
      return false;
    }
  }, []);

  const checkGeo = useCallback(async (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        setGeoError("Geolocation is not supported on this device.");
        resolve(false);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        () => resolve(true),
        (err) => {
          setGeoError(
            err.code === err.PERMISSION_DENIED
              ? "Location access was denied. Enable it in your browser site settings, then retry."
              : "Could not read your location. Make sure GPS is on, then retry.",
          );
          resolve(false);
        },
        { enableHighAccuracy: true, timeout: 15000 },
      );
    });
  }, []);

  useEffect(() => {
    if (loading || !user) return;
    if (phase !== "checking") return;
    (async () => {
      setPhase("granting");
      const mic = await checkMic();
      const geo = await checkGeo();
      if (mic && geo) setPhase("ready");
      else if (!mic && !geo) setPhase("need-both");
      else if (!mic) setPhase("need-mic");
      else setPhase("need-geo");
    })();
  }, [loading, user, phase, checkMic, checkGeo]);

  async function startSurvey() {
    const mic = await checkMic();
    // const geo = await checkGeo();
    // if (!mic || !geo) {
    //   setPhase(!mic && !geo ? "need-both" : !mic ? "need-mic" : "need-geo");
    //   return;
    // }

    const loc = await new Promise<GeolocationPosition | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), {
        enableHighAccuracy: true,
        timeout: 15000,
      });
    });
    if (!loc) {
      setGeoError(
        "Could not read your location. Make sure GPS is on, then retry.",
      );
      setPhase("need-geo");
      return;
    }
    startLocRef.current = {
      lat: loc.coords.latitude,
      lng: loc.coords.longitude,
      accuracy: loc.coords.accuracy,
    };
    startedAtRef.current = new Date().toISOString();

    try {
      const rec = new AudioRecorder();
      await rec.start();
      recorderRef.current = rec;
      setPhase("started");
    } catch {
      setMicError("Could not start recording. Retry.");
      setPhase("need-mic");
    }
  }

  const onRecorderDied = useCallback(() => {
    setPhase("blocked-mic-revoked");
  }, []);
  useRecorderOnEnded(recorderRef, onRecorderDied, phase === "started");

  function stopAndBlock() {
    recorderRef.current?.dispose();
    recorderRef.current = null;
  }

  if (loading || !user || phase === "checking" || phase === "granting") {
    return <PageLoader />;
  }

  if (phase === "started") {
    return (
      <SurveyForm
        recorderRef={recorderRef}
        startLoc={startLocRef.current!}
        startedAt={startedAtRef.current}
        onBlocked={() => setPhase("blocked-mic-revoked")}
      />
    );
  }

  const needMic =
    phase === "need-mic" ||
    phase === "need-both" ||
    phase === "blocked-mic-revoked";
  const needGeo = phase === "need-geo" || phase === "need-both";
  const blocked = phase === "blocked-mic-revoked";

  return (
    <div className="min-h-screen pb-24">
      <DashHeader title="Survey" subtitle={user.name} />
      <DashMain>
        {blocked ? (
          <Card className="rounded card-shadow border-destructive/30">
            <CardContent className="p-6 flex flex-col items-center text-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
                <ShieldAlert className="h-6 w-6 text-destructive" />
              </div>
              <h2 className="font-semibold text-lg">Recording stopped</h2>
              <p className="text-sm text-muted-foreground max-w-sm">
                Microphone access was interrupted, so this survey cannot
                continue. Re-allow the microphone and start a new survey — this
                attempt was not submitted.
              </p>
              <Button
                className="rounded gap-2 mt-2 w-full sm:w-auto"
                onClick={() => {
                  stopAndBlock();
                  setPhase("checking");
                }}
              >
                <RefreshCw className="h-4 w-4" /> Retry permissions
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="rounded card-shadow hero-gradient text-white p-6 sm:p-8 mb-5">
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">
                New shop survey
              </h2>
              <p className="mt-1.5 text-sm text-white/75 max-w-md">
                Each survey quietly records audio and captures your location for
                verification. Both permissions are required before the form
                opens.
              </p>
            </div>

            <SectionTitle>Permissions</SectionTitle>
            <div className="mt-3 grid sm:grid-cols-2 gap-3 mb-5">
              <PermCard
                ok={!needMic}
                icon={<Mic className="h-5 w-5" />}
                badIcon={<MicOff className="h-5 w-5" />}
                title={needMic ? "Microphone blocked" : "Microphone ready"}
                error={needMic ? micError : null}
              />
              <PermCard
                ok={!needGeo}
                icon={<MapPin className="h-5 w-5" />}
                badIcon={<MapPinOff className="h-5 w-5" />}
                title={needGeo ? "Location blocked" : "Location ready"}
                error={needGeo ? geoError : null}
              />
            </div>

            <Button
              onClick={() => void startSurvey()}
              className="w-full sm:w-auto h-12 rounded gap-2 px-6"
            >
              {needMic || needGeo ? (
                <RefreshCw className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {needMic || needGeo ? "Retry & start survey" : "Start survey"}
            </Button>
          </>
        )}
      </DashMain>
      <FieldNav active="survey" />
    </div>
  );
}

function PermCard({
  ok,
  icon,
  badIcon,
  title,
  error,
}: {
  ok: boolean;
  icon: React.ReactNode;
  badIcon: React.ReactNode;
  title: string;
  error: string | null;
}) {
  return (
    <div
      className={`flex items-start gap-3 rounded border p-4 card-shadow bg-card transition-smooth ${
        ok ? "border-border" : "border-destructive/40 bg-destructive/[0.04]"
      }`}
    >
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded ${
          ok
            ? "bg-secondary text-primary"
            : "bg-destructive/10 text-destructive"
        }`}
      >
        {ok ? icon : badIcon}
      </div>
      <div className="text-sm min-w-0">
        <p className="font-medium">{title}</p>
        {error && <p className="text-muted-foreground mt-0.5">{error}</p>}
      </div>
    </div>
  );
}
