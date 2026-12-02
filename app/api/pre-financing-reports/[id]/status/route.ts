import { NextResponse } from "next/server";
import {
  AuthError,
  requireFinanceCoordinatorSessionUser,
} from "@/lib/auth-service";
import { toUserFacingDatabaseError } from "@/lib/prisma-errors";
import { updatePreFinancingReportStatus } from "@/lib/pre-financing-report-service";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await requireFinanceCoordinatorSessionUser();
    const { id } = await context.params;
    const body = (await request.json()) as { status?: string };
    const report = await updatePreFinancingReportStatus(
      id,
      body.status ?? ""
    );
    return NextResponse.json({ report });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: err.status === 403 ? "Forbidden" : "Unauthorized" },
        { status: err.status }
      );
    }
    console.error("PATCH /api/pre-financing-reports/[id]/status", err);
    const connectionError = toUserFacingDatabaseError(err);
    if (connectionError) {
      return NextResponse.json({ error: connectionError }, { status: 503 });
    }
    const message =
      err instanceof Error
        ? err.message
        : "Failed to update pre-financing report status";
    const status = message.includes("not found") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
