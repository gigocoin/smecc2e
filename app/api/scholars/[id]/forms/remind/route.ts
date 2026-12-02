import { NextResponse } from "next/server";
import { AuthError, requireDashboardSessionUser } from "@/lib/auth-service";
import { toUserFacingDatabaseError } from "@/lib/prisma-errors";
import { canApproveScholarManagementForm } from "@/lib/scholar-form-approval";
import {
  ONBOARDING_FORM_LABELS,
  onboardingFormPath,
  sendScholarFormReminderEmail,
  scholarFormPathFromViewId,
} from "@/lib/scholar-form-reminder-email";
import { isOnboardingFormKind } from "@/lib/scholar-form-approval";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function resolveBaseUrl(request: Request): string {
  const configured =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.VERIFICATION_APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return new URL(request.url).origin.replace(/\/$/, "");
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await requireDashboardSessionUser();
    if (
      !canApproveScholarManagementForm({
        role: user.role,
        isFocalPerson: user.isFocalPerson,
      })
    ) {
      return NextResponse.json(
        {
          error:
            "Only coordinators or institution focal persons can send form reminders.",
        },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      kind?: string;
      viewId?: string;
      formLabel?: string;
      formPath?: string;
    };

    let formLabel = body.formLabel?.trim() || "";
    let formPath = body.formPath?.trim() || "";

    if (body.kind && isOnboardingFormKind(body.kind)) {
      formLabel = formLabel || ONBOARDING_FORM_LABELS[body.kind];
      formPath = formPath || onboardingFormPath(body.kind);
    } else if (body.viewId?.trim()) {
      formPath = formPath || scholarFormPathFromViewId(body.viewId.trim());
      formLabel = formLabel || body.viewId.trim().replace(/_/g, " ");
    }

    if (!formLabel || !formPath) {
      return NextResponse.json(
        { error: "Form label and path are required." },
        { status: 400 }
      );
    }

    const result = await sendScholarFormReminderEmail({
      applicationRef: id,
      formLabel,
      formPath,
      baseUrl: resolveBaseUrl(request),
      senderName: user.name,
    });

    if (!result.sent) {
      return NextResponse.json(
        { error: result.error ?? "Could not send the reminder email." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      email: result.email,
      subject: result.subject,
      devMode: result.devMode,
      message: result.devMode
        ? `Reminder prepared for ${result.email} (email provider not configured).`
        : `Reminder sent to ${result.email}.`,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: err.status === 403 ? "Forbidden" : "Unauthorized" },
        { status: err.status }
      );
    }
    if (err instanceof Error) {
      const message = err.message;
      if (
        message.includes("not found") ||
        message.includes("valid email")
      ) {
        return NextResponse.json({ error: message }, { status: 400 });
      }
    }
    console.error("POST /api/scholars/[id]/forms/remind", err);
    const connectionError = toUserFacingDatabaseError(err);
    return NextResponse.json(
      { error: connectionError ?? "Failed to send reminder" },
      { status: connectionError ? 503 : 500 }
    );
  }
}
