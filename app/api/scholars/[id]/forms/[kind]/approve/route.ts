import { NextResponse } from "next/server";
import { AuthError, requireDashboardSessionUser } from "@/lib/auth-service";
import {
  approveOnboardingScholarForm,
  canApproveAsCoordinator,
  canApproveScholarManagementForm,
  isOnboardingFormKind,
} from "@/lib/scholar-form-approval";
import { toUserFacingDatabaseError } from "@/lib/prisma-errors";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string; kind: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
  try {
    const user = await requireDashboardSessionUser();
    const asCoordinator = canApproveAsCoordinator(user.role);
    const asFocalPerson = Boolean(user.isFocalPerson);

    if (
      !canApproveScholarManagementForm({
        role: user.role,
        isFocalPerson: asFocalPerson,
      })
    ) {
      return NextResponse.json(
        {
          error:
            "Only coordinators or institution focal persons can approve scholar forms.",
        },
        { status: 403 }
      );
    }

    const { id, kind: kindParam } = await context.params;
    if (!isOnboardingFormKind(kindParam)) {
      return NextResponse.json({ error: "Invalid form kind" }, { status: 400 });
    }

    const form = await approveOnboardingScholarForm({
      applicationRef: id,
      kind: kindParam,
      approverName: user.name,
      asFocalPerson,
      asCoordinator,
    });

    return NextResponse.json({
      form,
      message: "Form approved.",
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
        message.includes("already been approved") ||
        message.includes("not been submitted") ||
        message.includes("incomplete") ||
        message.includes("not found") ||
        message.includes("Only coordinators")
      ) {
        return NextResponse.json({ error: message }, { status: 400 });
      }
    }
    console.error("POST /api/scholars/[id]/forms/[kind]/approve", err);
    const connectionError = toUserFacingDatabaseError(err);
    return NextResponse.json(
      { error: connectionError ?? "Failed to approve form" },
      { status: connectionError ? 503 : 500 }
    );
  }
}
