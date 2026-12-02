"use client";

import { useState } from "react";
import type { OnboardingFormKind } from "@/lib/scholar-form-approval";
import { useScholarFormApproverSession } from "./scholar-form-approve-controls";

export function ScholarFormRemindButton({
  applicationId,
  scholarName,
  kind,
  viewId,
  formLabel,
  formPath,
  onError,
  onSuccess,
  compact = false,
}: {
  applicationId: string;
  scholarName?: string;
  kind?: OnboardingFormKind;
  viewId?: string;
  formLabel?: string;
  formPath?: string;
  onError?: (message: string) => void;
  onSuccess?: (message: string) => void;
  compact?: boolean;
}) {
  const { canApproveRole } = useScholarFormApproverSession();
  const [sending, setSending] = useState(false);

  if (!canApproveRole) return null;

  const sendReminder = async () => {
    const label = formLabel || kind || "form";
    const who = scholarName?.trim() || "this scholar";
    if (
      !window.confirm(
        `Send a reminder email to ${who} to complete “${label}”?`
      )
    ) {
      return;
    }
    setSending(true);
    try {
      const res = await fetch(
        `/api/scholars/${encodeURIComponent(applicationId)}/forms/remind`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind,
            viewId,
            formLabel,
            formPath,
          }),
        }
      );
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        onError?.(data.error ?? "Could not send reminder.");
        return;
      }
      onSuccess?.(data.message ?? "Reminder sent.");
    } catch {
      onError?.("Could not send reminder.");
    } finally {
      setSending(false);
    }
  };

  return (
    <button
      type="button"
      disabled={sending}
      onClick={() => void sendReminder()}
      title="Send reminder email"
      aria-label={`Send reminder for ${formLabel || kind || "form"}`}
      className={
        compact
          ? "inline-flex rounded-lg border-2 border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-950 transition hover:bg-amber-50 disabled:opacity-50"
          : "rounded-lg border-2 border-amber-300 px-4 py-2 text-sm font-semibold text-amber-950 transition hover:bg-amber-50 disabled:opacity-50"
      }
    >
      {sending ? "Sending…" : "Reminder"}
    </button>
  );
}
