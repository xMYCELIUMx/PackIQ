import { NextRequest, NextResponse } from "next/server.js";
import { invalidInput, withRouteErrorHandling } from "../../../lib/api/responses.ts";
import {
  parseEnumParam,
  parseJsonBody,
  parseOptionalBooleanField,
  parseOptionalNumberField,
  parseOptionalStringField,
  parseRequiredStringField,
} from "../../../lib/api/validation.ts";

type TemplateStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
type AssetCategory =
  | "STRAPPING_MACHINE"
  | "STRETCH_WRAPPER"
  | "CASE_ERECTOR"
  | "CASE_SEALER"
  | "PALLETIZER"
  | "LABELER"
  | "SHRINK_WRAPPER"
  | "CONVEYOR"
  | "OTHER";

type TemplateWhereInput = {
  organizationId: string;
  status?: TemplateStatus;
  assetCategory?: AssetCategory;
};

const TEMPLATE_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const satisfies readonly TemplateStatus[];
const ASSET_CATEGORIES = [
  "STRAPPING_MACHINE",
  "STRETCH_WRAPPER",
  "CASE_ERECTOR",
  "CASE_SEALER",
  "PALLETIZER",
  "LABELER",
  "SHRINK_WRAPPER",
  "CONVEYOR",
  "OTHER",
] as const satisfies readonly AssetCategory[];

type AuthResult = { ok: true; context: { organizationId: string } } | { ok: false; response: NextResponse };

export type TemplatesDeps = {
  prisma: {
    template: {
      findMany: (args: { where: TemplateWhereInput; include: unknown; orderBy: unknown }) => Promise<unknown[]>;
      create: (args: { data: Record<string, unknown> }) => Promise<unknown>;
    };
  };
  requireInternalAuth: (request: NextRequest) => Promise<AuthResult>;
  authorize: (context: AuthResult extends { ok: true; context: infer C } ? C : never, permission: string) => { ok: true } | { ok: false; response: NextResponse };
};

export function createTemplatesHandlers(deps: TemplatesDeps) {
  const GET = withRouteErrorHandling(async function GET(request: NextRequest) {
    const auth = await deps.requireInternalAuth(request);
    if (!auth.ok) return auth.response;

    const access = deps.authorize(auth.context, "readTemplates");
    if (!access.ok) return access.response;

    const searchParams = request.nextUrl.searchParams;

    const statusResult = parseEnumParam(searchParams.get("status"), "status", TEMPLATE_STATUSES);
    if (!statusResult.ok) return statusResult.response;

    const categoryResult = parseEnumParam(searchParams.get("category"), "category", ASSET_CATEGORIES);
    if (!categoryResult.ok) return categoryResult.response;

    const where: TemplateWhereInput = {
      organizationId: auth.context.organizationId,
      ...(statusResult.data ? { status: statusResult.data } : {}),
      ...(categoryResult.data ? { assetCategory: categoryResult.data } : {}),
    };

    const templates = await deps.prisma.template.findMany({
      where,
      include: {
        _count: { select: { inspections: true } },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json(templates);
  });

  const POST = withRouteErrorHandling(async function POST(request: NextRequest) {
    const auth = await deps.requireInternalAuth(request);
    if (!auth.ok) return auth.response;

    const access = deps.authorize(auth.context, "writeTemplates");
    if (!access.ok) return access.response;

    const bodyResult = await parseJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;
    const body = bodyResult.data as Record<string, unknown>;

    const nameResult = parseRequiredStringField(body, "name");
    if (!nameResult.ok) return nameResult.response;

    const descriptionResult = parseOptionalStringField(body, "description");
    if (!descriptionResult.ok) return descriptionResult.response;

    const categoryResult = parseEnumParam(
      typeof body.assetCategory === "string" ? body.assetCategory : body.assetCategory == null ? null : "",
      "assetCategory",
      ASSET_CATEGORIES
    );
    if (!categoryResult.ok) return categoryResult.response;

    const sections = body.sections;
    if (sections !== undefined && !Array.isArray(sections)) {
      return invalidInput("Invalid sections", { field: "sections", expected: "array" });
    }

    const scoringEnabledResult = parseOptionalBooleanField(body, "scoringEnabled");
    if (!scoringEnabledResult.ok) return scoringEnabledResult.response;

    const maxScoreResult = parseOptionalNumberField(body, "maxScore");
    if (!maxScoreResult.ok) return maxScoreResult.response;

    const template = await deps.prisma.template.create({
      data: {
        name: nameResult.data,
        description: descriptionResult.data,
        organizationId: auth.context.organizationId,
        assetCategory: categoryResult.data,
        sections: Array.isArray(sections) ? sections : [],
        scoringEnabled: scoringEnabledResult.data || false,
        maxScore: maxScoreResult.data,
        status: "DRAFT",
      },
    });

    return NextResponse.json(template, { status: 201 });
  });

  return { GET, POST };
}
