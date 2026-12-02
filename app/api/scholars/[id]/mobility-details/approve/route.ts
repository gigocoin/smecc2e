import { NextResponse } from "next/server";
import { AuthError, requireDashboardSessionUser } from "@/lib/auth-service";
import { approveMobilityDetails } from "@/lib/mobility-details-service";
import {
  canApproveAsCoordinator,
  canApproveScholarManagementForm,
} from "@/lib/scholar-form-approval";
import { toUserFacingDatabaseError } from "@/lib/prisma-errors";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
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
            "Only coordinators or institution focal persons can approve mobility details.",
        },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const form = await approveMobilityDetails({
      applicationRef: id,
      approverName: user.name,
      asFocalPerson,
      asCoordinator,
    });

    return NextResponse.json({
      form,
      message: "Mobility details confirmation approved.",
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
        message.includes("already approved") ||
        message.includes("not been submitted") ||
        message.includes("incomplete") ||
        message.includes("not found") ||
        message.includes("Only coordinators")
      ) {
        return NextResponse.json({ error: message }, { status: 400 });
      }
    }
    console.error("POST /api/scholars/[id]/mobility-details/approve", err);
    const connectionError = toUserFacingDatabaseError(err);
    return NextResponse.json(
      { error: connectionError ?? "Failed to approve mobility details" },
      { status: connectionError ? 503 : 500 }
    );
  }
}
