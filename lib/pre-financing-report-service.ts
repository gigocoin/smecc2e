import {
  Prisma,
  type PreFinancingReportStatus as PrismaReportStatus,
  type PreFinancingTranche,
} from "@prisma/client";
import type { FinanceRecordsView } from "./finance-coordinator-nav";
import { prisma } from "./prisma";
import type {
  PreFinancingReportRecord,
  PreFinancingReportStatus,
} from "./pre-financing-reports";
import {
  createPreFinancingReportId,
  isStoredAttachmentRef,
  preFinancingReportFileApiPath,
  storePreFinancingReportAttachment,
} from "./pre-financing-report-storage";

export type ReportAttachmentBytes = {
  buffer: Buffer;
  mime: string;
};

export type CreatePreFinancingReportInput = {
  tranche: FinanceRecordsView;
  institutionName: string;
  financeOfficerName: string;
  year: string;
  month: string;
  financialReportFileName: string;
  financialReportFileDataUrl: string;
  ledgerFileName: string;
  ledgerFileDataUrl: string;
  supportingDocumentFileName: string;
  supportingDocumentFileDataUrl: string;
  contributionToScholarship: string;
  contributionToInstitution: string;
  specialNeeds: string;
  financialReportFileBytes?: ReportAttachmentBytes;
  ledgerFileBytes?: ReportAttachmentBytes;
  supportingDocumentFileBytes?: ReportAttachmentBytes;
  /** Set when files were uploaded directly before the report row is created. */
  id?: string;
  /** Dashboard publicId (USR-…) of the submitting officer */
  financeOfficerPublicId: string;
};

export type UpdatePreFinancingReportInput = Omit<
  CreatePreFinancingReportInput,
  "tranche" | "financeOfficerPublicId"
>;

const VIEW_TO_TRANCHE: Record<FinanceRecordsView, PreFinancingTranche> = {
  first_pre_financing: "FIRST",
  second_pre_financing: "SECOND",
  third_pre_financing: "THIRD",
};

const TRANCHE_TO_VIEW: Record<PreFinancingTranche, FinanceRecordsView> = {
  FIRST: "first_pre_financing",
  SECOND: "second_pre_financing",
  THIRD: "third_pre_financing",
};

function isFinanceRecordsView(value: string): value is FinanceRecordsView {
  return (
    value === "first_pre_financing" ||
    value === "second_pre_financing" ||
    value === "third_pre_financing"
  );
}

export function parseFinanceRecordsViewParam(
  value: string | null | undefined
): FinanceRecordsView | null {
  if (!value) return null;
  return isFinanceRecordsView(value) ? value : null;
}

function parseEuroAmount(value: string, label: string): Prisma.Decimal {
  const trimmed = value.trim();
  const amount = Number(trimmed);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error(`${label} must be a valid euro amount.`);
  }
  return new Prisma.Decimal(trimmed);
}

function parseYear(value: string): string {
  const year = value.trim();
  if (!/^\d{4}$/.test(year)) {
    throw new Error("Select a valid report year.");
  }
  return year;
}

function parseMonth(value: string): string {
  const month = value.trim().padStart(2, "0");
  if (!/^(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error("Select a valid report month.");
  }
  return month;
}

function isExcelFileName(fileName: string): boolean {
  const name = fileName.trim().toLowerCase();
  return (
    name.endsWith(".xls") ||
    name.endsWith(".xlsx") ||
    name.endsWith(".xlsm")
  );
}

function isPdfFileName(fileName: string): boolean {
  return fileName.trim().toLowerCase().endsWith(".pdf");
}

function requireAttachment(
  fileName: string,
  dataUrl: string,
  label: string,
  kind: "excel" | "pdf",
  bytes?: ReportAttachmentBytes
): { fileName: string; dataUrl: string; bytes?: ReportAttachmentBytes } {
  const name = fileName.trim();
  const data = dataUrl.trim();
  const kindLabel = kind === "excel" ? "Excel file" : "PDF";
  const hasBytes = Boolean(bytes && bytes.buffer.length > 0);
  if (!name || (!data && !hasBytes)) {
    throw new Error(`Upload a ${label} ${kindLabel}.`);
  }
  if (
    !hasBytes &&
    !data.startsWith("data:") &&
    !isStoredAttachmentRef(data)
  ) {
    throw new Error(`${label} file data is invalid.`);
  }
  if (kind === "excel" && !isExcelFileName(name)) {
    throw new Error(`${label} must be an Excel file (.xls, .xlsx).`);
  }
  if (kind === "pdf" && !isPdfFileName(name)) {
    throw new Error(`${label} must be a PDF file.`);
  }
  return { fileName: name, dataUrl: data, bytes: hasBytes ? bytes : undefined };
}

type ReportRow = {
  id: string;
  tranche: PreFinancingTranche;
  financeOfficer: { publicId: string };
  institutionName: string;
  financeOfficerName: string;
  year: string;
  month: string;
  financialReportFileName: string;
  ledgerFileName: string;
  supportingDocumentFileName: string;
  contributionToScholarship: Prisma.Decimal;
  contributionToInstitution: Prisma.Decimal;
  specialNeeds: Prisma.Decimal;
  status: PrismaReportStatus;
  createdAt: Date;
};

function mapReport(row: ReportRow): PreFinancingReportRecord {
  return {
    id: row.id,
    tranche: TRANCHE_TO_VIEW[row.tranche],
    financeOfficerId: row.financeOfficer.publicId,
    institutionName: row.institutionName,
    financeOfficerName: row.financeOfficerName,
    year: row.year,
    month: row.month,
    financialReportFileName: row.financialReportFileName,
    financialReportFileDataUrl: preFinancingReportFileApiPath(
      row.id,
      "financial-report"
    ),
    ledgerFileName: row.ledgerFileName,
    ledgerFileDataUrl: preFinancingReportFileApiPath(row.id, "ledger"),
    supportingDocumentFileName: row.supportingDocumentFileName,
    supportingDocumentFileDataUrl: preFinancingReportFileApiPath(
      row.id,
      "supporting-document"
    ),
    contributionToScholarship: row.contributionToScholarship.toString(),
    contributionToInstitution: row.contributionToInstitution.toString(),
    specialNeeds: row.specialNeeds.toString(),
    status:
      row.status === "APPROVED" || row.status === "REJECTED"
        ? row.status
        : "PENDING",
    createdAt: row.createdAt.toISOString(),
  };
}

function parseReportStatus(value: string): PreFinancingReportStatus {
  if (value === "APPROVED" || value === "REJECTED" || value === "PENDING") {
    return value;
  }
  throw new Error("Select Approve or Reject.");
}

const includeOfficer = {
  financeOfficer: { select: { publicId: true } },
} as const;

async function resolveFinanceOfficerInternalId(
  publicId: string
): Promise<string> {
  const trimmed = publicId.trim();
  if (!trimmed) throw new Error("Finance officer session is required.");
  const officer = await prisma.user.findUnique({
    where: { publicId: trimmed },
    select: { id: true, role: true, status: true },
  });
  if (
    !officer ||
    (officer.role !== "FINANCE_OFFICER" && officer.role !== "SUPER_ADMIN")
  ) {
    throw new Error("Only finance officers can submit reports.");
  }
  if (officer.status !== "ACTIVE") {
    throw new Error("Finance officer account is not active.");
  }
  return officer.id;
}

function buildReportData(input: {
  institutionName: string;
  financeOfficerName: string;
  year: string;
  month: string;
  financialReportFileName: string;
  financialReportFileDataUrl: string;
  ledgerFileName: string;
  ledgerFileDataUrl: string;
  supportingDocumentFileName: string;
  supportingDocumentFileDataUrl: string;
  contributionToScholarship: string;
  contributionToInstitution: string;
  specialNeeds: string;
  financialReportFileBytes?: ReportAttachmentBytes;
  ledgerFileBytes?: ReportAttachmentBytes;
  supportingDocumentFileBytes?: ReportAttachmentBytes;
}) {
  const financial = requireAttachment(
    input.financialReportFileName,
    input.financialReportFileDataUrl,
    "Financial report",
    "excel",
    input.financialReportFileBytes
  );
  const ledger = requireAttachment(
    input.ledgerFileName,
    input.ledgerFileDataUrl,
    "Ledger",
    "excel",
    input.ledgerFileBytes
  );
  const supporting = requireAttachment(
    input.supportingDocumentFileName,
    input.supportingDocumentFileDataUrl,
    "Supporting document",
    "pdf",
    input.supportingDocumentFileBytes
  );
  const institutionName = input.institutionName.trim();
  const financeOfficerName = input.financeOfficerName.trim();
  if (!institutionName) throw new Error("Name of institution is required.");
  if (!financeOfficerName) {
    throw new Error("Name of finance officer is required.");
  }

  return {
    institutionName,
    financeOfficerName,
    year: parseYear(input.year),
    month: parseMonth(input.month),
    financialReportFileName: financial.fileName,
    financialReportFileDataUrl: financial.dataUrl,
    ledgerFileName: ledger.fileName,
    ledgerFileDataUrl: ledger.dataUrl,
    supportingDocumentFileName: supporting.fileName,
    supportingDocumentFileDataUrl: supporting.dataUrl,
    contributionToScholarship: parseEuroAmount(
      input.contributionToScholarship,
      "Contribution to Scholarship"
    ),
    contributionToInstitution: parseEuroAmount(
      input.contributionToInstitution,
      "Contribution to Institution"
    ),
    specialNeeds: parseEuroAmount(input.specialNeeds, "Special Needs"),
  };
}

export async function listPreFinancingReports(options?: {
  tranche?: FinanceRecordsView | null;
  financeOfficerPublicId?: string | null;
}): Promise<PreFinancingReportRecord[]> {
  const tranche = options?.tranche
    ? VIEW_TO_TRANCHE[options.tranche]
    : undefined;
  let financeOfficerId: string | undefined;
  if (options?.financeOfficerPublicId) {
    const officer = await prisma.user.findUnique({
      where: { publicId: options.financeOfficerPublicId.trim() },
      select: { id: true },
    });
    if (!officer) return [];
    financeOfficerId = officer.id;
  }

  const rows = await prisma.preFinancingReport.findMany({
    where: {
      ...(tranche ? { tranche } : {}),
      ...(financeOfficerId ? { financeOfficerId } : {}),
    },
    select: {
      id: true,
      tranche: true,
      financeOfficer: { select: { publicId: true } },
      institutionName: true,
      financeOfficerName: true,
      year: true,
      month: true,
      financialReportFileName: true,
      ledgerFileName: true,
      supportingDocumentFileName: true,
      contributionToScholarship: true,
      contributionToInstitution: true,
      specialNeeds: true,
      status: true,
      createdAt: true,
    },
    orderBy: [{ year: "desc" }, { month: "desc" }, { createdAt: "desc" }],
  });
  return rows.map(mapReport);
}

export type PreFinancingReportWriteBody = Omit<
  CreatePreFinancingReportInput,
  "financeOfficerPublicId"
>;

function formText(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

function uploadedFile(form: FormData, key: string): File | null {
  const value = form.get(key);
  if (!value || typeof value === "string") return null;
  if (typeof value.arrayBuffer !== "function" || value.size < 1) return null;
  return value;
}

async function fileToBytes(
  file: File | null
): Promise<ReportAttachmentBytes | undefined> {
  if (!file) return undefined;
  return {
    buffer: Buffer.from(await file.arrayBuffer()),
    mime: file.type || "application/octet-stream",
  };
}

/** JSON for small payloads, or multipart so attachments are not size-capped. */
export async function readPreFinancingReportBody(
  request: Request
): Promise<PreFinancingReportWriteBody> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    return (await request.json()) as PreFinancingReportWriteBody;
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    throw new Error(
      "Could not read the uploaded files. Please try again."
    );
  }
  const financialFile = uploadedFile(form, "financialReportFile");
  const ledgerFile = uploadedFile(form, "ledgerFile");
  const supportingFile = uploadedFile(form, "supportingDocumentFile");
  const financialReportFileBytes = await fileToBytes(financialFile);
  const ledgerFileBytes = await fileToBytes(ledgerFile);
  const supportingDocumentFileBytes = await fileToBytes(supportingFile);

  return {
    tranche: formText(form, "tranche") as FinanceRecordsView,
    institutionName: formText(form, "institutionName"),
    financeOfficerName: formText(form, "financeOfficerName"),
    year: formText(form, "year"),
    month: formText(form, "month"),
    financialReportFileName:
      formText(form, "financialReportFileName") || financialFile?.name || "",
    financialReportFileDataUrl: formText(form, "financialReportFileDataUrl"),
    ledgerFileName: formText(form, "ledgerFileName") || ledgerFile?.name || "",
    ledgerFileDataUrl: formText(form, "ledgerFileDataUrl"),
    supportingDocumentFileName:
      formText(form, "supportingDocumentFileName") ||
      supportingFile?.name ||
      "",
    supportingDocumentFileDataUrl: formText(
      form,
      "supportingDocumentFileDataUrl"
    ),
    contributionToScholarship: formText(form, "contributionToScholarship"),
    contributionToInstitution: formText(form, "contributionToInstitution"),
    specialNeeds: formText(form, "specialNeeds"),
    financialReportFileBytes,
    ledgerFileBytes,
    supportingDocumentFileBytes,
  };
}

function reportIdFromInput(id: string | undefined): string {
  const value = id?.trim() ?? "";
  if (!value) return createPreFinancingReportId();
  if (!/^c[a-f0-9]{24}$/.test(value)) {
    throw new Error("Invalid report id.");
  }
  return value;
}

export async function createPreFinancingReport(
  input: CreatePreFinancingReportInput
): Promise<PreFinancingReportRecord> {
  if (!isFinanceRecordsView(input.tranche)) {
    throw new Error("Invalid pre-financing tranche.");
  }
  const financeOfficerId = await resolveFinanceOfficerInternalId(
    input.financeOfficerPublicId
  );
  const data = buildReportData(input);
  const reportId = reportIdFromInput(input.id);
  const [financialReportFileDataUrl, ledgerFileDataUrl, supportingDocumentFileDataUrl] =
    await Promise.all([
      storePreFinancingReportAttachment({
        reportId,
        kind: "financial-report",
        fileName: data.financialReportFileName,
        dataUrl: data.financialReportFileDataUrl,
        body: input.financialReportFileBytes?.buffer,
        contentType: input.financialReportFileBytes?.mime,
      }),
      storePreFinancingReportAttachment({
        reportId,
        kind: "ledger",
        fileName: data.ledgerFileName,
        dataUrl: data.ledgerFileDataUrl,
        body: input.ledgerFileBytes?.buffer,
        contentType: input.ledgerFileBytes?.mime,
      }),
      storePreFinancingReportAttachment({
        reportId,
        kind: "supporting-document",
        fileName: data.supportingDocumentFileName,
        dataUrl: data.supportingDocumentFileDataUrl,
        body: input.supportingDocumentFileBytes?.buffer,
        contentType: input.supportingDocumentFileBytes?.mime,
      }),
    ]);

  const row = await prisma.preFinancingReport.create({
    data: {
      id: reportId,
      tranche: VIEW_TO_TRANCHE[input.tranche],
      financeOfficerId,
      ...data,
      financialReportFileDataUrl,
      ledgerFileDataUrl,
      supportingDocumentFileDataUrl,
    },
    include: includeOfficer,
  });
  return mapReport(row);
}

export async function updatePreFinancingReport(
  id: string,
  input: UpdatePreFinancingReportInput,
  options: { actorPublicId: string; actorIsCoordinator: boolean }
): Promise<PreFinancingReportRecord> {
  const existing = await prisma.preFinancingReport.findUnique({
    where: { id },
    include: includeOfficer,
  });
  if (!existing) throw new Error("Pre-financing report not found.");

  if (
    !options.actorIsCoordinator &&
    existing.financeOfficer.publicId !== options.actorPublicId
  ) {
    throw new Error("You can only edit your own reports.");
  }

  const data = buildReportData(input);
  const [financialReportFileDataUrl, ledgerFileDataUrl, supportingDocumentFileDataUrl] =
    await Promise.all([
      storePreFinancingReportAttachment({
        reportId: id,
        kind: "financial-report",
        fileName: data.financialReportFileName,
        dataUrl: data.financialReportFileDataUrl,
        body: input.financialReportFileBytes?.buffer,
        contentType: input.financialReportFileBytes?.mime,
      }),
      storePreFinancingReportAttachment({
        reportId: id,
        kind: "ledger",
        fileName: data.ledgerFileName,
        dataUrl: data.ledgerFileDataUrl,
        body: input.ledgerFileBytes?.buffer,
        contentType: input.ledgerFileBytes?.mime,
      }),
      storePreFinancingReportAttachment({
        reportId: id,
        kind: "supporting-document",
        fileName: data.supportingDocumentFileName,
        dataUrl: data.supportingDocumentFileDataUrl,
        body: input.supportingDocumentFileBytes?.buffer,
        contentType: input.supportingDocumentFileBytes?.mime,
      }),
    ]);

  const row = await prisma.preFinancingReport.update({
    where: { id },
    data: {
      ...data,
      financialReportFileDataUrl,
      ledgerFileDataUrl,
      supportingDocumentFileDataUrl,
    },
    include: includeOfficer,
  });
  return mapReport(row);
}

export async function updatePreFinancingReportStatus(
  id: string,
  statusInput: string
): Promise<PreFinancingReportRecord> {
  const existing = await prisma.preFinancingReport.findUnique({
    where: { id },
  });
  if (!existing) throw new Error("Pre-financing report not found.");

  const status = parseReportStatus(statusInput);
  const row = await prisma.preFinancingReport.update({
    where: { id },
    data: { status },
    include: includeOfficer,
  });
  return mapReport(row);
}

export async function deletePreFinancingReport(
  id: string,
  options: { actorPublicId: string; actorIsCoordinator: boolean }
): Promise<void> {
  const existing = await prisma.preFinancingReport.findUnique({
    where: { id },
    include: includeOfficer,
  });
  if (!existing) throw new Error("Pre-financing report not found.");

  if (
    !options.actorIsCoordinator &&
    existing.financeOfficer.publicId !== options.actorPublicId
  ) {
    throw new Error("You can only delete your own reports.");
  }

  await prisma.preFinancingReport.delete({ where: { id } });
}
