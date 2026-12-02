import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { upsertScholarFromApplicant } from "./scholars-service";

export type ScholarFormApprovalFields = {
  focalPersonApprovedAt?: string;
  focalPersonApprovedBy?: string;
  coordinatorApprovedAt?: string;
  coordinatorApprovedBy?: string;
};

/**
 * Coordinators (and Super Admin on the coordinator portal) may approve as
 * coordinator. Institution focal persons may approve independently.
 */
export function canApproveAsCoordinator(role: string | null | undefined): boolean {
  return role === "Coordinator" || role === "Super Admin";
}

export function canApproveScholarManagementForm(options: {
  role: string | null | undefined;
  isFocalPerson: boolean | null | undefined;
}): boolean {
  return (
    canApproveAsCoordinator(options.role) || Boolean(options.isFocalPerson)
  );
}

export type OnboardingFormKind =
  | "acceptance"
  | "agreement"
  | "contact"
  | "mobility"
  | "consent";

const KIND_FIELD: Record<
  OnboardingFormKind,
  {
    data: "scholarshipAcceptanceData" | "scholarshipAgreementData" | "personalContactData" | "mobilityDetailsData" | "photoPublicationConsentData";
    submittedAt:
      | "scholarshipAcceptanceSubmittedAt"
      | "scholarshipAgreementSubmittedAt"
      | "personalContactSubmittedAt"
      | "mobilityDetailsSubmittedAt"
      | "photoPublicationConsentSubmittedAt";
  }
> = {
  acceptance: {
    data: "scholarshipAcceptanceData",
    submittedAt: "scholarshipAcceptanceSubmittedAt",
  },
  agreement: {
    data: "scholarshipAgreementData",
    submittedAt: "scholarshipAgreementSubmittedAt",
  },
  contact: {
    data: "personalContactData",
    submittedAt: "personalContactSubmittedAt",
  },
  mobility: {
    data: "mobilityDetailsData",
    submittedAt: "mobilityDetailsSubmittedAt",
  },
  consent: {
    data: "photoPublicationConsentData",
    submittedAt: "photoPublicationConsentSubmittedAt",
  },
};

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

/** Preserve optional approval metadata when parsing form JSON. */
export function readApprovalFields(
  record: Record<string, unknown>
): ScholarFormApprovalFields {
  const focalPersonApprovedAt = asString(record.focalPersonApprovedAt);
  const focalPersonApprovedBy = asString(record.focalPersonApprovedBy);
  const coordinatorApprovedAt = asString(record.coordinatorApprovedAt);
  const coordinatorApprovedBy = asString(record.coordinatorApprovedBy);
  return {
    ...(focalPersonApprovedAt
      ? { focalPersonApprovedAt, focalPersonApprovedBy }
      : {}),
    ...(coordinatorApprovedAt
      ? { coordinatorApprovedAt, coordinatorApprovedBy }
      : {}),
  };
}

export function formatApprovalTimestamp(date = new Date()): string {
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function applyFormApprovals(
  current: Record<string, unknown>,
  options: {
    approverName: string;
    asFocalPerson: boolean;
    asCoordinator: boolean;
  }
): { next: Record<string, unknown>; changed: boolean } {
  if (!options.asFocalPerson && !options.asCoordinator) {
    throw new Error(
      "Only coordinators or institution focal persons can approve this form."
    );
  }

  const approvedAt = formatApprovalTimestamp();
  const name = options.approverName.trim() || "Approver";
  const next = { ...current };
  let changed = false;

  if (options.asFocalPerson && !asString(current.focalPersonApprovedAt)) {
    next.focalPersonApprovedAt = approvedAt;
    next.focalPersonApprovedBy = name;
    next.approvedByFocalPerson = true;
    changed = true;
  }

  if (options.asCoordinator && !asString(current.coordinatorApprovedAt)) {
    next.coordinatorApprovedAt = approvedAt;
    next.coordinatorApprovedBy = name;
    changed = true;
  }

  if (!changed) {
    throw new Error("This form has already been approved for your role");
  }

  return { next, changed };
}

function applicantWhereByRef(ref: string) {
  return {
    OR: [{ publicId: ref }, { id: ref }],
  };
}

export function isOnboardingFormKind(
  value: string
): value is OnboardingFormKind {
  return value in KIND_FIELD;
}

export async function approveOnboardingScholarForm(options: {
  applicationRef: string;
  kind: OnboardingFormKind;
  approverName: string;
  asFocalPerson: boolean;
  asCoordinator: boolean;
}): Promise<Record<string, unknown>> {
  const fields = KIND_FIELD[options.kind];
  const existing = await prisma.applicant.findFirst({
    where: applicantWhereByRef(options.applicationRef),
    select: {
      id: true,
      [fields.data]: true,
      [fields.submittedAt]: true,
    },
  });
  if (!existing) throw new Error("Application not found");

  const submittedAt = existing[fields.submittedAt] as Date | null;
  const rawData = existing[fields.data] as Prisma.JsonValue | null;
  if (!submittedAt || !rawData) {
    throw new Error("This form has not been submitted yet");
  }

  const current = asRecord(rawData);
  if (!current) throw new Error("This form is incomplete");

  const { next } = applyFormApprovals(current, options);

  const updated = await prisma.applicant.update({
    where: { id: existing.id },
    data: {
      [fields.data]: next as Prisma.InputJsonValue,
    },
  });

  await upsertScholarFromApplicant(updated);
  return next;
}
