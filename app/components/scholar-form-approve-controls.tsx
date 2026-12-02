"use client";

import { useEffect, useMemo, useState } from "react";
import {
  canApproveAsCoordinator,
  canApproveScholarManagementForm,
  type OnboardingFormKind,
  type ScholarFormApprovalFields,
} from "@/lib/scholar-form-approval";

type SessionApprover = {
  name: string;
  role: string;
  isFocalPerson: boolean;
};

export function useScholarFormApproverSession() {
  const [sessionUser, setSessionUser] = useState<SessionApprover | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          user?: {
            name?: string;
            role?: string;
            isFocalPerson?: boolean;
          };
        };
        if (cancelled || !data.user) return;
        setSessionUser({
          name: data.user.name ?? "",
          role: data.user.role ?? "",
          isFocalPerson: Boolean(data.user.isFocalPerson),
        });
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const canApproveRole = useMemo(() => {
    if (!sessionUser) return false;
    return canApproveScholarManagementForm(sessionUser);
  }, [sessionUser]);

  return { sessionUser, canApproveRole };
}

export function canApproveScholarForm(
  sessionUser: SessionApprover | null,
  form: ScholarFormApprovalFields | null | undefined
): boolean {
  if (!sessionUser) return false;
  if (!canApproveScholarManagementForm(sessionUser)) return false;
  // Submitted form payload is required for onboarding API approval.
  if (!form) return false;
  const asCoordinator = canApproveAsCoordinator(sessionUser.role);
  const needsFocal =
    Boolean(sessionUser.isFocalPerson) && !form.focalPersonApprovedAt;
  const needsCoordinator = asCoordinator && !form.coordinatorApprovedAt;
  return needsFocal || needsCoordinator;
}

export function ScholarFormApproveButton({
  applicationId,
  kind,
  form,
  disabled,
  onApproved,
  onError,
}: {
  applicationId: string;
  kind: OnboardingFormKind;
  form: ScholarFormApprovalFields | null | undefined;
  disabled?: boolean;
  onApproved: (form: Record<string, unknown>) => void;
  onError: (message: string) => void;
}) {
  const { sessionUser, canApproveRole } = useScholarFormApproverSession();
  const [approving, setApproving] = useState(false);
  const showApprove = canApproveScholarForm(sessionUser, form);
  const roleFullyApproved =
    Boolean(sessionUser) &&
    canApproveRole &&
    Boolean(form) &&
    !showApprove &&
    ((canApproveAsCoordinator(sessionUser?.role) &&
      Boolean(form?.coordinatorApprovedAt)) ||
      (Boolean(sessionUser?.isFocalPerson) &&
        Boolean(form?.focalPersonApprovedAt)));

  const approve = async () => {
    if (!showApprove) return;
    if (
      !window.confirm(
        "Approve this form? This records your focal person / coordinator sign-off."
      )
    ) {
      return;
    }
    setApproving(true);
    try {
      const res = await fetch(
        `/api/scholars/${encodeURIComponent(applicationId)}/forms/${encodeURIComponent(kind)}/approve`,
        { method: "POST" }
      );
      const data = (await res.json()) as {
        error?: string;
        form?: Record<string, unknown>;
      };
      if (!res.ok || !data.form) {
        onError(data.error ?? "Could not approve this form.");
        return;
      }
      onApproved(data.form);
    } catch {
      onError("Could not approve this form.");
    } finally {
      setApproving(false);
    }
  };

  if (showApprove) {
    return (
      <button
        type="button"
        disabled={disabled || approving}
        onClick={() => void approve()}
        className="rounded-lg bg-[#062763] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0a3580] disabled:opacity-50"
      >
        {approving ? "Approving…" : "Approve"}
      </button>
    );
  }

  if (roleFullyApproved) {
    return (
      <span className="inline-flex items-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
        Approved
      </span>
    );
  }

  return null;
}
