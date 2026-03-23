import { NextRequest, NextResponse } from "next/server.js";
import { invalidInput, withRouteErrorHandling } from "../../../lib/api/responses.ts";
import {
  parseEnumParam,
  parseJsonBody,
  parseOptionalObjectField,
  parseOptionalStringField,
  parseOptionalStringParam,
  parseRequiredStringField,
} from "../../../lib/api/validation.ts";

type InspectionStatus = "DRAFT" | "IN_PROGRESS" | "PAUSED" | "SUBMITTED" | "REVIEWED" | "CLOSED";

type InspectionWhereInput = {
  site: { organizationId: string };
  status?: InspectionStatus;
  siteId?: string;
  inspectorId?: string;
};

const INSPECTION_STATUSES = ["DRAFT", "IN_PROGRESS", "PAUSED", "SUBMITTED", "REVIEWED", "CLOSED"] as const satisfies readonly InspectionStatus[];

type AuthResult = { ok: true; context: { organizationId: string; userId: string } } | { ok: false; response: NextResponse };

export type InspectionsDeps = {
  prisma: {
    inspection: {
      findMany: (args: { where: InspectionWhereInput; include: unknown; orderBy: unknown; take: number }) => Promise<unknown[]>;
      create: (args: { data: Record<string, unknown> }) => Promise<unknown>;
    };
  };
  requireInternalAuth: (request: NextRequest) => Promise<AuthResult>;
  authorize: (context: AuthResult extends { ok: true; context: infer C } ? C : never, permission: string) => { ok: true } | { ok: false; response: NextResponse };
};

export function createInspectionsHandlers(deps: InspectionsDeps) {
  const GET = withRouteErrorHandling(async function GET(request: NextRequest) {
    const auth = await deps.requireInternalAuth(request);
    if (!auth.ok) return auth.response;

    const access = deps.authorize(auth.context, "readInspections");
    if (!access.ok) return access.response;

    const searchParams = request.nextUrl.searchParams;

    const statusResult = parseEnumParam(searchParams.get("status"), "status", INSPECTION_STATUSES);
    if (!statusResult.ok) return statusResult.response;

    const siteIdResult = parseOptionalStringParam(searchParams.get("siteId"), "siteId");
    if (!siteIdResult.ok) return siteIdResult.response;

    const inspectorIdResult = parseOptionalStringParam(searchParams.get("inspectorId"), "inspectorId");
    if (!inspectorIdResult.ok) return inspectorIdResult.response;

    const where: InspectionWhereInput = {
      site: { organizationId: auth.context.organizationId },
      ...(statusResult.data ? { status: statusResult.data } : {}),
      ...(siteIdResult.data ? { siteId: siteIdResult.data } : {}),
      ...(inspectorIdResult.data ? { inspectorId: inspectorIdResult.data } : {}),
    };

    const inspections = await deps.prisma.inspection.findMany({
      where,
      include: {
        template: { select: { name: true } },
        inspector: { select: { name: true } },
        site: { select: { name: true, code: true } },
        asset: { select: { name: true, assetTag: true } },
        _count: { select: { findings: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json(inspections);
  });

  const POST = withRouteErrorHandling(async function POST(request: NextRequest) {
    const auth = await deps.requireInternalAuth(request);
    if (!auth.ok) return auth.response;

    const access = deps.authorize(auth.context, "writeInspections");
    if (!access.ok) return access.response;

    const bodyResult = await parseJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;
    const body = bodyResult.data as Record<string, unknown>;

    const titleResult = parseOptionalStringField(body, "title");
    if (!titleResult.ok) return titleResult.response;

    const templateIdResult = parseRequiredStringField(body, "templateId");
    if (!templateIdResult.ok) return templateIdResult.response;

    const templateVersion = body.templateVersion;
    if (typeof templateVersion !== "number" || !Number.isInteger(templateVersion) || templateVersion < 1) {
      return invalidInput("Invalid templateVersion", {
        field: "templateVersion",
        expected: "positive integer",
      });
    }

    const siteIdResult = parseRequiredStringField(body, "siteId");
    if (!siteIdResult.ok) return siteIdResult.response;

    const productionLineIdResult = parseOptionalStringField(body, "productionLineId");
    if (!productionLineIdResult.ok) return productionLineIdResult.response;

    const assetIdResult = parseOptionalStringField(body, "assetId");
    if (!assetIdResult.ok) return assetIdResult.response;

    const responsesResult = parseOptionalObjectField(body, "responses");
    if (!responsesResult.ok) return responsesResult.response;

    const inspection = await deps.prisma.inspection.create({
      data: {
        title: titleResult.data,
        templateId: templateIdResult.data,
        templateVersion,
        inspectorId: auth.context.userId,
        siteId: siteIdResult.data,
        productionLineId: productionLineIdResult.data,
        assetId: assetIdResult.data,
        responses: responsesResult.data || {},
        status: "DRAFT",
      },
    });

    return NextResponse.json(inspection, { status: 201 });
  });

  return { GET, POST };
}
