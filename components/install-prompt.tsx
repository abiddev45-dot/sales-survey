"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, X, Share } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [isIos, setIsIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone || sessionStorage.getItem("install-dismissed")) return;

    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    setIsIos(ios);
    if (ios) setHidden(false);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setHidden(false);
    };
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", () => setHidden(true));
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  function dismiss() {
    sessionStorage.setItem("install-dismissed", "1");
    setHidden(true);
  }

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
    setHidden(true);
  }

  if (hidden || (!deferred && !isIos)) return null;

  return (
    <div className="fixed inset-x-3 bottom-20 z-50 rounded border border-border bg-card p-3 card-shadow-lg">
      <div className="flex items-start gap-3">
        <div className="flex-1 text-sm">
          <p className="font-medium">Install Sales Survey</p>
          {isIos ? (
            <p className="text-muted-foreground">
              Tap <Share className="inline h-3.5 w-3.5" /> Share, then{" "}
              <b>Add to Home Screen</b>.
            </p>
          ) : (
            <p className="text-muted-foreground">
              Use it like a normal app, without the browser bar.
            </p>
          )}
        </div>
        {!isIos && (
          <Button size="sm" className="gap-1.5 rounded" onClick={() => void install()}>
            <Download className="h-4 w-4" /> Install
          </Button>
        )}
        <button
          onClick={dismiss}
          aria-label="Dismiss"
          className="text-muted-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}