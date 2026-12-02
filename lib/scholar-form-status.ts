import type { ApplicationRecord } from "@/lib/application-types";
import type {
  ScholarsNestedViewId,
  ScholarsOnboardingView,
} from "@/lib/coordinator-scholars-nav";

/** Lifecycle of a scholar form shown in coordinator tables. */
export type ScholarFormStatus = "pending" | "submitted" | "approved";

export const SCHOLAR_FORM_STATUS_LABELS: Record<ScholarFormStatus, string> = {
  pending: "Pending",
  submitted: "Submitted",
  approved: "Approved (by the focal person)",
};

/** localStorage key prefixes used by scholar form components (without application id). */
const FORM_STORAGE_PREFIX_BY_VIEW: Partial<Record<ScholarsNestedViewId, string>> =
  {
    acceptance: "smecc2e.acceptance",
    agreement: "smecc2e.agreement",
    contact: "smecc2e.contact",
    mobility: "smecc2e.mobility",
    consent: "smecc2e.consent",
    readiness: "smecc2e.readiness",
    visa: "smecc2e.visa-residence",
    travel: "smecc2e.travel-logistics",
    evidence: "smecc2e.travel-evidence",
    insurance: "smecc2e.insurance",
    arrival: "smecc2e.arrival-confirmation",
    bank_account: "smecc2e.bank-account",
    bank_contact_change: "smecc2e.bank-contact-change",
    repayment: "smecc2e.repayment-recovery",
    installment_record: "smecc2e.installment-payment",
    payment_confirmation: "smecc2e.payment-confirmation",
    payment_suspension: "smecc2e.payment-suspension",
    research_cost: "smecc2e.research-cost",
    research_expenditure: "smecc2e.research-expenditure",
    additional_funding: "smecc2e.additional-funding",
    special_needs: "smecc2e.special-needs",
    dual_supervision: "smecc2e.dual-supervision",
    learning_agreement_degree: "smecc2e.learning-agreement-degree",
    learning_agreement_credit: "smecc2e.learning-agreement-credit",
    mobility_agreement_staff: "smecc2e.mobility-agreement-staff",
    learning_agreement_amendment_degree:
      "smecc2e.learning-agreement-amendment-degree",
    learning_agreement_amendment_credit:
      "smecc2e.learning-agreement-amendment-credit",
    research_thesis_plan: "smecc2e.research-thesis-plan",
    progress_report_mid_term: "smecc2e.progress-report-mid-term",
    progress_report_final: "smecc2e.progress-report-final",
    supervisor_evaluation_mid_term: "smecc2e.supervisor-evaluation-mid-term",
    supervisor_evaluation_final: "smecc2e.supervisor-evaluation-final",
    home_mentor_review: "smecc2e.home-academic-mentor-review",
    academic_invention_corrective: "smecc2e.academic-intervention-corrective",
    continuous_mobility_performance:
      "smecc2e.continuous-mobility-performance-mid-term",
    continuous_mobility_performance_final:
      "smecc2e.continuous-mobility-performance-final",
    scholar_feedback_survey: "smecc2e.scholar-feedback-survey-mid-term",
    scholar_feedback_survey_final: "smecc2e.scholar-feedback-survey-final",
    signed_agreement_plan_upload:
      "smecc2e.signed-internship-agreement-plan-upload",
    placement: "smecc2e.internship-placement",
    weekly_attendance: "smecc2e.internship-weekly-attendance",
    host_evaluation: "smecc2e.host-organisation-internship-evaluation",
    completion_report: "smecc2e.internship-completion-report",
    certification: "smecc2e.internship-certification",
    publication_research_output: "smecc2e.publication-research-output",
    thesis_dissertation_progress: "smecc2e.thesis-dissertation-progress",
    alumni_tracer_survey: "smecc2e.scholar-alumni-tracer-survey",
    complaint_grievance_system: "smecc2e.complaint-grievance-management",
    incident_welfare_safety_report: "smecc2e.incident-welfare-safety-report",
    change_dates_duration: "smecc2e.change-of-mobility-dates-duration",
    temporary_interruption_suspension:
      "smecc2e.mobility-interruption-suspension",
    resumption_of_mobility: "smecc2e.resumption-of-mobility",
    mobility_extension: "smecc2e.mobility-extension-request",
    early_withdrawal_termination: "smecc2e.early-withdrawal-termination",
    scholarship_termination_decision:
      "smecc2e.scholarship-termination-decision",
    confirmation_of_participation: "smecc2e.confirmation-of-participation",
    confirmation_of_departure: "smecc2e.confirmation-of-departure",
    arrival_departure_certification: "smecc2e.arrival-departure-certification",
    transcript_of_records_submission:
      "smecc2e.transcript-of-records-submission",
    teaching_traineeship_certificate_upload:
      "smecc2e.teaching-traineeship-certificate",
    degree_certificate_award_upload: "smecc2e.degree-certificate-award",
    credit_recognition_acts_transfer: "smecc2e.credit-recognition-acts-transfer",
    credit_recognition_dispute_review:
      "smecc2e.credit-recognition-dispute-review",
    final_mobility_report_supervisor_approval:
      "smecc2e.final-mobility-academic-report",
    host_institution_final_clearance: "smecc2e.host-institution-final-clearance",
    end_of_mobility_evaluation_exit_survey:
      "smecc2e.end-of-mobility-evaluation-exit-survey",
    mobility_completion_checklist: "smecc2e.mobility-completion-checklist",
    organization_identification:
      "smecc2e.organisation-identification-nomination",
    organization_host_eligibility_screening:
      "smecc2e.organisation-host-eligibility-screening",
    organization_host_technical_assessment:
      "smecc2e.organisation-host-technical-assessment",
    facilities_assessment_due_diligence:
      "smecc2e.facilities-assessment-due-diligence",
    consortium_host_approval_registration:
      "smecc2e.consortium-host-approval-registration",
    signed_mous: "smecc2e.signed-mous",
  };

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object") return null;
  return value as Record<string, unknown>;
}

function hasNonEmptyString(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

/** Derive workflow status from a stored form payload (API JSON or localStorage). */
export function scholarFormStatusFromPayload(
  payload: unknown
): ScholarFormStatus {
  const record = asRecord(payload);
  if (!record) return "pending";

  if (
    record.approvedByFocalPerson === true ||
    record.workflowStatus === "approved" ||
    record.status === "approved" ||
    hasNonEmptyString(record.focalPersonApprovedAt) ||
    hasNonEmptyString(record.approvedAt) ||
    hasNonEmptyString(record.focalPersonSignedAt) ||
    hasNonEmptyString(record.hostFocalPersonSignedAt)
  ) {
    return "approved";
  }

  if (
    hasNonEmptyString(record.signedAt) ||
    hasNonEmptyString(record.submittedAt) ||
    record.submitted === true
  ) {
    return "submitted";
  }

  return "pending";
}

function submittedOrApproved(
  submitted: boolean | undefined,
  payload: unknown
): ScholarFormStatus {
  if (!submitted) return "pending";
  const fromPayload = scholarFormStatusFromPayload(payload);
  return fromPayload === "pending" ? "submitted" : fromPayload;
}

export function onboardingFormStatus(
  app: ApplicationRecord,
  view: ScholarsOnboardingView
): ScholarFormStatus {
  switch (view) {
    case "acceptance":
      return submittedOrApproved(
        app.scholarshipAcceptanceSubmitted,
        app.scholarshipAcceptanceData
      );
    case "agreement":
      return submittedOrApproved(
        app.scholarshipAgreementSubmitted,
        app.scholarshipAgreementData
      );
    case "contact":
      return submittedOrApproved(
        app.personalContactSubmitted,
        app.personalContactData
      );
    case "mobility":
      return submittedOrApproved(
        app.mobilityDetailsSubmitted,
        app.mobilityDetailsData
      );
    case "consent":
      return submittedOrApproved(
        app.photoPublicationConsentSubmitted,
        app.photoPublicationConsentData
      );
    default:
      return "pending";
  }
}

export function onboardingFormSubmittedAt(
  app: ApplicationRecord,
  view: ScholarsOnboardingView
): string | null | undefined {
  switch (view) {
    case "acceptance":
      return (
        app.scholarshipAcceptanceData?.signedAt ||
        app.scholarshipAcceptanceSubmittedAt
      );
    case "agreement":
      return (
        app.scholarshipAgreementData?.signedAt ||
        app.scholarshipAgreementSubmittedAt
      );
    case "contact":
      return app.personalContactSubmittedAt;
    case "mobility":
      return app.mobilityDetailsSubmittedAt;
    case "consent":
      return app.photoPublicationConsentSubmittedAt;
    default:
      return null;
  }
}

export function scholarFormStorageKey(
  viewId: ScholarsNestedViewId,
  applicationId: string
): string | null {
  const prefix = FORM_STORAGE_PREFIX_BY_VIEW[viewId];
  if (!prefix) return null;
  return `${prefix}.${applicationId}`;
}

export function readScholarFormStatusFromStorage(
  viewId: ScholarsNestedViewId,
  applicationId: string
): { status: ScholarFormStatus; submittedAt: string | null } {
  if (typeof window === "undefined") {
    return { status: "pending", submittedAt: null };
  }
  const key = scholarFormStorageKey(viewId, applicationId);
  if (!key) return { status: "pending", submittedAt: null };
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { status: "pending", submittedAt: null };
    const parsed = JSON.parse(raw) as unknown;
    const status = scholarFormStatusFromPayload(parsed);
    const record = asRecord(parsed);
    const submittedAt =
      (hasNonEmptyString(record?.signedAt) && String(record?.signedAt)) ||
      (hasNonEmptyString(record?.submittedAt) && String(record?.submittedAt)) ||
      (hasNonEmptyString(record?.focalPersonApprovedAt) &&
        String(record?.focalPersonApprovedAt)) ||
      null;
    return { status, submittedAt };
  } catch {
    return { status: "pending", submittedAt: null };
  }
}

/** Record focal-person / coordinator approval on a localStorage-backed form. */
export function approveScholarFormInStorage(options: {
  viewId: ScholarsNestedViewId;
  applicationId: string;
  approverName: string;
  asFocalPerson: boolean;
  asCoordinator: boolean;
}): { status: ScholarFormStatus; submittedAt: string | null } {
  if (typeof window === "undefined") {
    throw new Error("Form approval is only available in the browser.");
  }
  const key = scholarFormStorageKey(options.viewId, options.applicationId);
  if (!key) {
    throw new Error("This form does not support approval yet.");
  }

  let current: Record<string, unknown> = {};
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      const record = asRecord(parsed);
      if (record) current = record;
    }
  } catch {
    current = {};
  }

  if (!options.asFocalPerson && !options.asCoordinator) {
    throw new Error(
      "Only coordinators or institution focal persons can approve this form."
    );
  }

  const approvedAt = new Date().toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const name = options.approverName.trim() || "Approver";
  const next = { ...current };
  let changed = false;

  if (options.asFocalPerson && !hasNonEmptyString(current.focalPersonApprovedAt)) {
    next.focalPersonApprovedAt = approvedAt;
    next.focalPersonApprovedBy = name;
    next.approvedByFocalPerson = true;
    changed = true;
  }
  if (
    options.asCoordinator &&
    !hasNonEmptyString(current.coordinatorApprovedAt)
  ) {
    next.coordinatorApprovedAt = approvedAt;
    next.coordinatorApprovedBy = name;
    changed = true;
  }
  if (!changed) {
    throw new Error("This form has already been approved for your role");
  }

  window.localStorage.setItem(key, JSON.stringify(next));
  return readScholarFormStatusFromStorage(options.viewId, options.applicationId);
}
