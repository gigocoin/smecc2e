import { NextResponse } from "next/server";
import {
  AuthError,
  requireDashboardSessionUser,
} from "@/lib/auth-service";
import { prisma } from "@/lib/prisma";
import {
  readPreFinancingReportAttachment,
  type PreFinancingReportAttachmentKind,
} from "@/lib/pre-financing-report-storage";
import {
  resolveApiError,
  toUserFacingDatabaseError,
} from "@/lib/prisma-errors";

type RouteContext = {
  params: Promise<{ id: string; kind: string }>;
};

function parseKind(value: string): PreFinancingReportAttachmentKind | null {
  if (
    value === "financial-report" ||
    value === "ledger" ||
    value === "supporting-document"
  ) {
    return value;
  }
  return null;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    await requireDashboardSessionUser();
    const { id, kind: kindParam } = await context.params;
    const kind = parseKind(kindParam);
    if (!kind) {
      return NextResponse.json({ error: "Invalid attachment kind" }, { status: 400 });
    }

    const report = await prisma.preFinancingReport.findUnique({
      where: { id },
      select: {
        financialReportFileName: true,
        ledgerFileName: true,
        supportingDocumentFileName: true,
      },
    });
    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    const fileName =
      kind === "financial-report"
        ? report.financialReportFileName
        : kind === "ledger"
          ? report.ledgerFileName
          : report.supportingDocumentFileName;

    let document = await readPreFinancingReportAttachment({
      reportId: id,
      kind,
      fileName,
      storedRef: "",
    });

    // Legacy rows may still keep the file body as a data URL in the database.
    if (!document) {
      const legacy = await prisma.preFinancingReport.findUnique({
        where: { id },
        select: {
          financialReportFileDataUrl: true,
          ledgerFileDataUrl: true,
          supportingDocumentFileDataUrl: true,
        },
      });
      const storedRef =
        kind === "financial-report"
          ? legacy?.financialReportFileDataUrl
          : kind === "ledger"
            ? legacy?.ledgerFileDataUrl
            : legacy?.supportingDocumentFileDataUrl;
      if (storedRef?.startsWith("data:")) {
        document = await readPreFinancingReportAttachment({
          reportId: id,
          kind,
          fileName,
          storedRef,
        });
      }
    }

    if (!document) {
      return NextResponse.json(
        { error: "Attachment file not found in storage." },
        { status: 404 }
      );
    }

    return new NextResponse(new Uint8Array(document.buffer), {
      headers: {
        "Content-Type": document.contentType,
        "Content-Disposition": `inline; filename="${document.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: err.status === 403 ? "Forbidden" : "Unauthorized" },
        { status: err.status }
      );
    }
    console.error("GET /api/pre-financing-reports/[id]/files/[kind]", err);
    const connectionError = toUserFacingDatabaseError(err);
    return NextResponse.json(
      {
        error: resolveApiError(err, "Failed to load attachment"),
      },
      { status: connectionError ? 503 : 500 }
    );
  }
}
