"use client";

import { useRouter } from "next/navigation";
import { ClipboardList, FileText } from "lucide-react";

export function FieldNav({ active }: { active: "survey" | "submitted" }) {
  const router = useRouter();
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-md grid grid-cols-2">
        <button
          onClick={() => router.push("/field")}
          className={`flex flex-col items-center justify-center gap-1 py-3 text-xs transition-colors ${
            active === "survey"
              ? "text-primary font-medium"
              : "text-muted-foreground"
          }`}
        >
          <ClipboardList
            className={`h-5 w-5 ${active === "survey" ? "scale-110" : ""} transition-transform`}
          />
          Survey
        </button>
        <button
          onClick={() => router.push("/field/submitted")}
          className={`flex flex-col items-center justify-center gap-1 py-3 text-xs transition-colors ${
            active === "submitted"
              ? "text-primary font-medium"
              : "text-muted-foreground"
          }`}
        >
          <FileText
            className={`h-5 w-5 ${active === "submitted" ? "scale-110" : ""} transition-transform`}
          />
          Submitted
        </button>
      </div>
    </nav>
  );
}
