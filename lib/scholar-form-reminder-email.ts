import {
  applicantDisplayName,
  applicantPrimaryEmail,
} from "./application-types";
import { getApplication } from "./applications-service";
import { emailButton, emailLayout, escapeHtml } from "./email-layout";
import {
  getEmailFrom,
  getResendClient,
} from "./resend-client";
import type { OnboardingFormKind } from "./scholar-form-approval";
import {
  scholarArrivalHref,
  scholarOnboardingHref,
  scholarFinanceHref,
  scholarAcademicPlanHref,
  scholarSupervisionHref,
  scholarInternshipHref,
  scholarResearchAlumniHref,
  scholarGrievanceHref,
  scholarMobilityChangeHref,
  scholarCompletionHref,
  scholarCollaborationHref,
} from "./scholar-nav";

export const ONBOARDING_FORM_LABELS: Record<OnboardingFormKind, string> = {
  acceptance: "Scholarship acceptance & funding declaration",
  agreement: "Scholarship Agreement / E-Signature",
  contact: "Personal & Contact Information Update",
  mobility: "Mobility Details Confirmation",
  consent: "Photo & Publication Consent",
};

export function onboardingFormPath(kind: OnboardingFormKind): string {
  return scholarOnboardingHref(kind);
}

export function scholarFormPathFromViewId(viewId: string): string {
  const onboarding = ["acceptance", "agreement", "contact", "mobility", "consent"] as const;
  if ((onboarding as readonly string[]).includes(viewId)) {
    return scholarOnboardingHref(viewId as (typeof onboarding)[number]);
  }
  const arrival = ["readiness", "visa", "travel", "evidence", "insurance", "arrival"] as const;
  if ((arrival as readonly string[]).includes(viewId)) {
    return scholarArrivalHref(viewId as (typeof arrival)[number]);
  }
  const finance = [
    "bank_account",
    "bank_contact_change",
    "repayment",
    "installment_record",
    "payment_confirmation",
    "payment_suspension",
    "research_cost",
    "research_expenditure",
    "additional_funding",
    "special_needs",
  ] as const;
  if ((finance as readonly string[]).includes(viewId)) {
    return scholarFinanceHref(viewId as (typeof finance)[number]);
  }
  const plan = [
    "dual_supervision",
    "learning_agreement_degree",
    "learning_agreement_credit",
    "mobility_agreement_staff",
    "learning_agreement_amendment_degree",
    "learning_agreement_amendment_credit",
    "research_thesis_plan",
  ] as const;
  if ((plan as readonly string[]).includes(viewId)) {
    return scholarAcademicPlanHref(viewId as (typeof plan)[number]);
  }
  const progress = [
    "progress_report_mid_term",
    "progress_report_final",
    "supervisor_evaluation_mid_term",
    "supervisor_evaluation_final",
    "home_mentor_review",
    "academic_invention_corrective",
    "continuous_mobility_performance",
    "continuous_mobility_performance_final",
    "scholar_feedback_survey",
    "scholar_feedback_survey_final",
  ] as const;
  if ((progress as readonly string[]).includes(viewId)) {
    return scholarSupervisionHref(viewId as (typeof progress)[number]);
  }
  const internship = [
    "signed_agreement_plan_upload",
    "placement",
    "weekly_attendance",
    "host_evaluation",
    "completion_report",
    "certification",
  ] as const;
  if ((internship as readonly string[]).includes(viewId)) {
    return scholarInternshipHref(viewId as (typeof internship)[number]);
  }
  const research = [
    "publication_research_output",
    "thesis_dissertation_progress",
    "alumni_tracer_survey",
  ] as const;
  if ((research as readonly string[]).includes(viewId)) {
    return scholarResearchAlumniHref(viewId as (typeof research)[number]);
  }
  const grievance = ["complaint_grievance_system", "incident_welfare_safety_report"] as const;
  if ((grievance as readonly string[]).includes(viewId)) {
    return scholarGrievanceHref(viewId as (typeof grievance)[number]);
  }
  const change = [
    "change_dates_duration",
    "temporary_interruption_suspension",
    "resumption_of_mobility",
    "mobility_extension",
    "early_withdrawal_termination",
    "scholarship_termination_decision",
  ] as const;
  if ((change as readonly string[]).includes(viewId)) {
    return scholarMobilityChangeHref(viewId as (typeof change)[number]);
  }
  const completion = [
    "confirmation_of_participation",
    "confirmation_of_departure",
    "arrival_departure_certification",
    "transcript_of_records_submission",
    "internship_certificate_upload",
    "teaching_traineeship_certificate_upload",
    "degree_certificate_award_upload",
    "credit_recognition_acts_transfer",
    "credit_recognition_dispute_review",
    "final_mobility_report_supervisor_approval",
    "host_institution_final_clearance",
    "end_of_mobility_evaluation_exit_survey",
    "mobility_completion_checklist",
  ] as const;
  if ((completion as readonly string[]).includes(viewId)) {
    return scholarCompletionHref(viewId as (typeof completion)[number]);
  }
  const collab = [
    "organization_identification",
    "organization_host_eligibility_screening",
    "organization_host_technical_assessment",
    "facilities_assessment_due_diligence",
    "consortium_host_approval_registration",
    "signed_mous",
    "industrial_projects",
  ] as const;
  if ((collab as readonly string[]).includes(viewId)) {
    return scholarCollaborationHref(viewId as (typeof collab)[number]);
  }
  return "/scholar";
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim().toLowerCase());
}

export type ScholarFormReminderResult = {
  sent: boolean;
  devMode: boolean;
  email: string;
  subject: string;
  error?: string;
};

export async function sendScholarFormReminderEmail(options: {
  applicationRef: string;
  formLabel: string;
  formPath: string;
  baseUrl: string;
  senderName?: string;
}): Promise<ScholarFormReminderResult> {
  const application = await getApplication(options.applicationRef);
  if (!application) throw new Error("Scholar not found");

  const email = applicantPrimaryEmail(application).trim();
  if (!email || !isValidEmail(email)) {
    throw new Error("This scholar does not have a valid email address");
  }

  const name = applicantDisplayName(application).trim() || "Scholar";
  const formLabel = options.formLabel.trim() || "required form";
  const formUrl = `${options.baseUrl.replace(/\/$/, "")}${
    options.formPath.startsWith("/") ? options.formPath : `/${options.formPath}`
  }`;
  const sender = options.senderName?.trim() || "SMECC2E coordination team";
  const subject = `Reminder: complete your ${formLabel}`;

  const text = [
    `Dear ${name},`,
    "",
    `This is a reminder to complete the following SMECC2E scholar form: ${formLabel}.`,
    "",
    `Please sign in to the scholar portal and complete the form:`,
    formUrl,
    "",
    "If you have already submitted this form, you can ignore this message.",
    "",
    `Kind regards,`,
    sender,
  ].join("\n");

  const html = emailLayout({
    title: subject,
    preheader: `Please complete your ${formLabel}`,
    bodyHtml: `
      <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#334155;">
        Dear ${escapeHtml(name)},
      </p>
      <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#334155;">
        This is a reminder to complete the following SMECC2E scholar form:
        <strong>${escapeHtml(formLabel)}</strong>.
      </p>
      <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#334155;">
        Please sign in to the scholar portal and complete the form as soon as possible.
      </p>
      ${emailButton(formUrl, "Open form")}
      <p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#64748b;">
        If the button does not work, copy and paste this link into your browser:<br />
        <a href="${escapeHtml(formUrl)}" style="color:#062763;word-break:break-all;">${escapeHtml(formUrl)}</a>
      </p>
      <p style="margin:0;font-size:14px;line-height:1.6;color:#334155;">
        Kind regards,<br />
        ${escapeHtml(sender)}
      </p>
    `,
  });

  const resend = getResendClient();
  if (!resend) {
    console.log("[SMECC2E] Scholar form reminder (Resend not configured):", {
      to: email,
      subject,
      formLabel,
      formUrl,
    });
    return { sent: true, devMode: true, email, subject };
  }

  const { error } = await resend.emails.send({
    from: getEmailFrom(),
    to: [email],
    subject,
    text,
    html,
  });
  if (error) {
    return {
      sent: false,
      devMode: false,
      email,
      subject,
      error: error.message ?? "Could not send the reminder email.",
    };
  }

  return { sent: true, devMode: false, email, subject };
}
