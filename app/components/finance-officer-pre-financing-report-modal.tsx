"use client";

import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import type { FinanceRecordsView } from "@/lib/finance-coordinator-nav";

const inputClass =
  "mt-1 w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-[#062763] focus:ring-2 focus:ring-[#062763]/15 disabled:opacity-50";

const MONTHS = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
] as const;

export type PreFinancingReportDraft = {
  id: string;
  tranche: FinanceRecordsView;
  institutionName: string;
  financeOfficerName: string;
  year: string;
  month: string;
  financialReportFileName: string;
  financialReportFileDataUrl: string;
  financialReportFile?: File | null;
  ledgerFileName: string;
  ledgerFileDataUrl: string;
  ledgerFile?: File | null;
  supportingDocumentFileName: string;
  supportingDocumentFileDataUrl: string;
  supportingDocumentFile?: File | null;
  contributionToScholarship: string;
  contributionToInstitution: string;
  specialNeeds: string;
  createdAt: string;
};

type ReportFormState = {
  institutionName: string;
  financeOfficerName: string;
  year: string;
  month: string;
  financialReportFileName: string;
  financialReportFileDataUrl: string;
  financialReportFile: File | null;
  ledgerFileName: string;
  ledgerFileDataUrl: string;
  ledgerFile: File | null;
  supportingDocumentFileName: string;
  supportingDocumentFileDataUrl: string;
  supportingDocumentFile: File | null;
  contributionToScholarship: string;
  contributionToInstitution: string;
  specialNeeds: string;
};

type SessionProfile = {
  name: string;
  institution: string;
};

type Props = {
  open: boolean;
  tranche: FinanceRecordsView;
  trancheLabel: string;
  sessionProfile: SessionProfile | null;
  initialReport?: PreFinancingReportDraft | null;
  saving: boolean;
  onClose: () => void;
  onSave: (report: PreFinancingReportDraft) => void | Promise<void>;
};

function isPdfFile(file: File | undefined | null): boolean {
  if (!file) return false;
  const byType = file.type === "application/pdf";
  const byName = file.name.toLowerCase().endsWith(".pdf");
  return byType || byName;
}

const EXCEL_MIME_TYPES = new Set([
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel.sheet.macroenabled.12",
]);

function isExcelFile(file: File | undefined | null): boolean {
  if (!file) return false;
  const name = file.name.toLowerCase();
  const byName =
    name.endsWith(".xls") ||
    name.endsWith(".xlsx") ||
    name.endsWith(".xlsm");
  const byType = EXCEL_MIME_TYPES.has(file.type.toLowerCase());
  return byName || byType;
}

function isExcelFileName(fileName: string): boolean {
  const name = fileName.trim().toLowerCase();
  return (
    name.endsWith(".xls") ||
    name.endsWith(".xlsx") ||
    name.endsWith(".xlsm")
  );
}

function yearOptions(): string[] {
  return Array.from({ length: 6 }, (_, index) => String(2026 + index));
}

function emptyForm(profile: SessionProfile | null): ReportFormState {
  const now = new Date();
  return {
    institutionName: profile?.institution ?? "",
    financeOfficerName: profile?.name ?? "",
    year: String(now.getFullYear()),
    month: String(now.getMonth() + 1).padStart(2, "0"),
    financialReportFileName: "",
    financialReportFileDataUrl: "",
    financialReportFile: null,
    ledgerFileName: "",
    ledgerFileDataUrl: "",
    ledgerFile: null,
    supportingDocumentFileName: "",
    supportingDocumentFileDataUrl: "",
    supportingDocumentFile: null,
    contributionToScholarship: "",
    contributionToInstitution: "",
    specialNeeds: "",
  };
}

function formFromReport(report: PreFinancingReportDraft): ReportFormState {
  return {
    institutionName: report.institutionName,
    financeOfficerName: report.financeOfficerName,
    year: report.year,
    month: report.month,
    financialReportFileName: report.financialReportFileName,
    financialReportFileDataUrl: report.financialReportFileDataUrl,
    financialReportFile: null,
    ledgerFileName: report.ledgerFileName,
    ledgerFileDataUrl: report.ledgerFileDataUrl,
    ledgerFile: null,
    supportingDocumentFileName: report.supportingDocumentFileName,
    supportingDocumentFileDataUrl: report.supportingDocumentFileDataUrl,
    supportingDocumentFile: null,
    contributionToScholarship: report.contributionToScholarship,
    contributionToInstitution: report.contributionToInstitution,
    specialNeeds: report.specialNeeds,
  };
}

function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <h3 className="border-b border-slate-200 pb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#062763]">
      {children}
    </h3>
  );
}

function EuroAmountField({
  id,
  label,
  value,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-bold text-slate-800">
        {label}
      </label>
      <div className="relative mt-1">
        <span
          className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-sm font-bold text-[#062763]"
          aria-hidden
        >
          €
        </span>
        <input
          id={id}
          type="number"
          min="0"
          step="0.01"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          className={`${inputClass} mt-0 pl-8`}
          placeholder="0.00"
        />
      </div>
    </div>
  );
}

function FileUploadField({
  id,
  label,
  fileName,
  disabled,
  accept,
  hint,
  validate,
  invalidMessage,
  onSelect,
}: {
  id: string;
  label: string;
  fileName: string;
  disabled: boolean;
  accept: string;
  hint: string;
  validate: (file: File) => boolean;
  invalidMessage: string;
  onSelect: (file: File | null, error: string | null) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-bold text-slate-800">
        {label}
      </label>
      <input
        id={id}
        type="file"
        accept={accept}
        disabled={disabled}
        className={`${inputClass} file:mr-3 file:rounded-md file:border-0 file:bg-[#062763] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white`}
        onChange={(event) => {
          const input = event.target;
          const file = input.files?.[0] ?? null;
          if (!file) {
            onSelect(null, null);
            return;
          }
          if (!validate(file)) {
            input.value = "";
            onSelect(null, invalidMessage);
            return;
          }
          onSelect(file, null);
        }}
      />
      {fileName ? (
        <p className="mt-1 text-xs font-semibold text-[#062763]">{fileName}</p>
      ) : (
        <p className="mt-1 text-xs font-medium text-slate-600">{hint}</p>
      )}
    </div>
  );
}

export function FinanceOfficerPreFinancingReportModal({
  open,
  tranche,
  trancheLabel,
  sessionProfile,
  initialReport = null,
  saving,
  onClose,
  onSave,
}: Props) {
  const [form, setForm] = useState<ReportFormState>(() =>
    emptyForm(sessionProfile)
  );
  const [formError, setFormError] = useState<string | null>(null);
  const years = useMemo(() => yearOptions(), []);
  const isEditing = initialReport != null;
  const openReportKey = initialReport?.id ?? "";
  const profileKey = sessionProfile
    ? `${sessionProfile.name}\0${sessionProfile.institution}`
    : "";

  useEffect(() => {
    if (!open) return;
    setForm(
      initialReport ? formFromReport(initialReport) : emptyForm(sessionProfile)
    );
    setFormError(null);
    // Reset only when the dialog opens or the edited report changes.
    // Parent re-renders during save must not wipe the form or the error.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, openReportKey, profileKey]);

  if (!open) return null;

  const update = (patch: Partial<ReportFormState>) => {
    setForm((current) => ({ ...current, ...patch }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const institutionName = form.institutionName.trim();
    const financeOfficerName = form.financeOfficerName.trim();
    const year = form.year.trim();
    const month = form.month.trim();
    const scholarship = form.contributionToScholarship.trim();
    const institution = form.contributionToInstitution.trim();
    const specialNeeds = form.specialNeeds.trim();

    if (!institutionName) {
      setFormError("Name of institution is required.");
      return;
    }
    if (!financeOfficerName) {
      setFormError("Name of finance officer is required.");
      return;
    }
    if (!year) {
      setFormError("Select a report year.");
      return;
    }
    if (!month) {
      setFormError("Select a report month.");
      return;
    }
    if (
      !form.financialReportFile &&
      !form.financialReportFileDataUrl.trim()
    ) {
      setFormError("Upload a financial report Excel file.");
      return;
    }
    if (!isExcelFileName(form.financialReportFileName)) {
      setFormError("Financial report must be an Excel file (.xls, .xlsx).");
      return;
    }
    if (!form.ledgerFile && !form.ledgerFileDataUrl.trim()) {
      setFormError("Upload a ledger Excel file.");
      return;
    }
    if (!isExcelFileName(form.ledgerFileName)) {
      setFormError("Ledger must be an Excel file (.xls, .xlsx).");
      return;
    }
    if (
      !form.supportingDocumentFile &&
      !form.supportingDocumentFileDataUrl.trim()
    ) {
      setFormError("Upload a supporting document PDF.");
      return;
    }

    for (const [label, value] of [
      ["Contribution to Scholarship", scholarship],
      ["Contribution to Institution", institution],
      ["Special Needs", specialNeeds],
    ] as const) {
      if (value === "") {
        setFormError(`${label} amount is required.`);
        return;
      }
      const amount = Number(value);
      if (!Number.isFinite(amount) || amount < 0) {
        setFormError(`${label} must be a valid euro amount.`);
        return;
      }
    }

    try {
      await onSave({
        id: initialReport?.id ?? `PFR-${Date.now()}`,
        tranche,
        institutionName,
        financeOfficerName,
        year,
        month,
        financialReportFileName: form.financialReportFileName,
        financialReportFileDataUrl: form.financialReportFile
          ? ""
          : form.financialReportFileDataUrl,
        financialReportFile: form.financialReportFile,
        ledgerFileName: form.ledgerFileName,
        ledgerFileDataUrl: form.ledgerFile ? "" : form.ledgerFileDataUrl,
        ledgerFile: form.ledgerFile,
        supportingDocumentFileName: form.supportingDocumentFileName,
        supportingDocumentFileDataUrl: form.supportingDocumentFile
          ? ""
          : form.supportingDocumentFileDataUrl,
        supportingDocumentFile: form.supportingDocumentFile,
        contributionToScholarship: scholarship,
        contributionToInstitution: institution,
        specialNeeds,
        createdAt: initialReport?.createdAt ?? new Date().toISOString(),
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not save pre-financing report."
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pre-financing-report-title"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="shrink-0 border-b border-slate-200 px-5 py-4">
          <h2
            id="pre-financing-report-title"
            className="text-base font-bold text-[#062763]"
          >
            {isEditing ? "Edit Financial Report" : "Financial Report"}
          </h2>
          <p className="mt-1 text-xs font-semibold text-slate-600">
            {isEditing
              ? `Update the report for ${trancheLabel}.`
              : `Submit a report for ${trancheLabel}.`}
          </p>
        </div>

        <form
          id="pre-financing-report-form"
          onSubmit={handleSubmit}
          className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5"
        >
          <section className="space-y-4">
            <SectionHeading>Finance Officer Info</SectionHeading>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="report-institution"
                  className="block text-xs font-bold text-slate-800"
                >
                  Name of Institution
                </label>
                <input
                  id="report-institution"
                  value={form.institutionName}
                  onChange={(event) =>
                    update({ institutionName: event.target.value })
                  }
                  disabled={saving}
                  className={inputClass}
                  placeholder="Institution name"
                />
              </div>
              <div>
                <label
                  htmlFor="report-officer-name"
                  className="block text-xs font-bold text-slate-800"
                >
                  Name of Finance Officer
                </label>
                <input
                  id="report-officer-name"
                  value={form.financeOfficerName}
                  onChange={(event) =>
                    update({ financeOfficerName: event.target.value })
                  }
                  disabled={saving}
                  className={inputClass}
                  placeholder="Finance officer name"
                />
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <SectionHeading>Report Period</SectionHeading>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="report-year"
                  className="block text-xs font-bold text-slate-800"
                >
                  Select Year
                </label>
                <select
                  id="report-year"
                  value={form.year}
                  onChange={(event) => update({ year: event.target.value })}
                  disabled={saving}
                  className={inputClass}
                >
                  <option value="">Select year</option>
                  {years.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="report-month"
                  className="block text-xs font-bold text-slate-800"
                >
                  Select Month
                </label>
                <select
                  id="report-month"
                  value={form.month}
                  onChange={(event) => update({ month: event.target.value })}
                  disabled={saving}
                  className={inputClass}
                >
                  <option value="">Select month</option>
                  {MONTHS.map((month) => (
                    <option key={month.value} value={month.value}>
                      {month.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <SectionHeading>Attachments</SectionHeading>
            <div className="space-y-4">
              <FileUploadField
                id="report-financial-excel"
                label="Financial Report Upload"
                fileName={form.financialReportFileName}
                disabled={saving}
                accept=".xls,.xlsx,.xlsm,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                hint="Excel only (.xls, .xlsx). Any file size."
                validate={isExcelFile}
                invalidMessage="Only Excel files (.xls, .xlsx) are allowed."
                onSelect={(file, error) => {
                  if (!file) {
                    if (error) setFormError(error);
                    return;
                  }
                  setFormError(null);
                  update({
                    financialReportFile: file,
                    financialReportFileName: file.name,
                    financialReportFileDataUrl: "",
                  });
                }}
              />
              <FileUploadField
                id="report-ledger-excel"
                label="Ledger Upload"
                fileName={form.ledgerFileName}
                disabled={saving}
                accept=".xls,.xlsx,.xlsm,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                hint="Excel only (.xls, .xlsx). Any file size."
                validate={isExcelFile}
                invalidMessage="Only Excel files (.xls, .xlsx) are allowed."
                onSelect={(file, error) => {
                  if (!file) {
                    if (error) setFormError(error);
                    return;
                  }
                  setFormError(null);
                  update({
                    ledgerFile: file,
                    ledgerFileName: file.name,
                    ledgerFileDataUrl: "",
                  });
                }}
              />
              <FileUploadField
                id="report-supporting-pdf"
                label="Supporting Document Upload"
                fileName={form.supportingDocumentFileName}
                disabled={saving}
                accept="application/pdf,.pdf"
                hint="PDF only. Any file size."
                validate={isPdfFile}
                invalidMessage="Only PDF files are allowed."
                onSelect={(file, error) => {
                  if (!file) {
                    if (error) setFormError(error);
                    return;
                  }
                  setFormError(null);
                  update({
                    supportingDocumentFile: file,
                    supportingDocumentFileName: file.name,
                    supportingDocumentFileDataUrl: "",
                  });
                }}
              />
            </div>
          </section>

          <section className="space-y-4">
            <SectionHeading>Expenditure in Euro</SectionHeading>
            <div className="grid gap-4 sm:grid-cols-3">
              <EuroAmountField
                id="report-scholarship"
                label="Contribution to Scholarship"
                value={form.contributionToScholarship}
                disabled={saving}
                onChange={(value) =>
                  update({ contributionToScholarship: value })
                }
              />
              <EuroAmountField
                id="report-institution-contrib"
                label="Contribution to Institution"
                value={form.contributionToInstitution}
                disabled={saving}
                onChange={(value) =>
                  update({ contributionToInstitution: value })
                }
              />
              <EuroAmountField
                id="report-special-needs"
                label="Special Needs"
                value={form.specialNeeds}
                disabled={saving}
                onChange={(value) => update({ specialNeeds: value })}
              />
            </div>
          </section>

        </form>
        <div className="shrink-0 space-y-3 border-t border-slate-200 px-5 py-4">
          {formError ? (
            <p
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800"
              role="alert"
            >
              {formError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border-2 border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="pre-financing-report-form"
              disabled={saving}
              className="rounded-lg bg-[#062763] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#062763]/90 disabled:opacity-50"
            >
              {saving
                ? "Uploading…"
                : isEditing
                  ? "Save changes"
                  : "Submit report"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
