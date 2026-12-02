import { prisma } from "./prisma";
import {
  parseMobilityDetailsFormData,
  validateMobilityDetailsFormData,
  type MobilityDetailsFormData,
} from "./mobility-details-shared";
import { upsertScholarFromApplicant } from "./scholars-service";

function applicantWhereByRef(ref: string) {
  return {
    OR: [{ publicId: ref }, { id: ref }],
  };
}

export async function getMobilityDetailsForApplicant(
  applicationRef: string
): Promise<MobilityDetailsFormData | null> {
  const row = await prisma.applicant.findFirst({
    where: applicantWhereByRef(applicationRef),
    select: { mobilityDetailsData: true },
  });
  if (!row) return null;
  return parseMobilityDetailsFormData(row.mobilityDetailsData);
}

export async function submitMobilityDetails(options: {
  applicationRef: string;
  form: unknown;
}): Promise<MobilityDetailsFormData> {
  const existing = await prisma.applicant.findFirst({
    where: applicantWhereByRef(options.applicationRef),
  });
  if (!existing) throw new Error("Application not found");

  if (
    existing.status !== "offered" &&
    existing.status !== "approved" &&
    existing.status !== "pre_departure" &&
    existing.status !== "reserved"
  ) {
    throw new Error(
      "Mobility details confirmation can only be submitted by nominated scholars"
    );
  }

  if (existing.mobilityDetailsSubmittedAt) {
    throw new Error("Mobility details confirmation has already been submitted");
  }

  const form = validateMobilityDetailsFormData(options.form);
  const submittedAt = new Date();

  const updated = await prisma.applicant.update({
    where: { id: existing.id },
    data: {
      mobilityDetailsData: form,
      mobilityDetailsSubmittedAt: submittedAt,
    },
  });

  await upsertScholarFromApplicant(updated);

  return form;
}

export async function approveMobilityDetails(options: {
  applicationRef: string;
  approverName: string;
  asFocalPerson: boolean;
  asCoordinator: boolean;
}): Promise<MobilityDetailsFormData> {
  if (!options.asFocalPerson && !options.asCoordinator) {
    throw new Error(
      "Only coordinators or institution focal persons can approve this form."
    );
  }

  const existing = await prisma.applicant.findFirst({
    where: applicantWhereByRef(options.applicationRef),
  });
  if (!existing) throw new Error("Application not found");
  if (!existing.mobilityDetailsSubmittedAt || !existing.mobilityDetailsData) {
    throw new Error("Mobility details confirmation has not been submitted yet");
  }

  const current = parseMobilityDetailsFormData(existing.mobilityDetailsData);
  if (!current) {
    throw new Error("Mobility details confirmation form is incomplete");
  }

  const approvedAt = new Date().toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const next: MobilityDetailsFormData = { ...current };
  let changed = false;

  if (options.asFocalPerson && !current.focalPersonApprovedAt) {
    next.focalPersonApprovedAt = approvedAt;
    next.focalPersonApprovedBy =
      options.approverName.trim() || "Host focal person";
    changed = true;
  }

  if (options.asCoordinator && !current.coordinatorApprovedAt) {
    next.coordinatorApprovedAt = approvedAt;
    next.coordinatorApprovedBy =
      options.approverName.trim() || "SMECC2E coordinator";
    changed = true;
  }

  if (!changed) {
    throw new Error("This form has already been approved for your role");
  }

  const updated = await prisma.applicant.update({
    where: { id: existing.id },
    data: { mobilityDetailsData: next },
  });

  await upsertScholarFromApplicant(updated);

  return next;
}
