import { NextRequest, NextResponse } from "next/server.js";
import { SLA_HOURS } from "../../../lib/constants.ts";
import { invalidInput, withRouteErrorHandling } from "../../../lib/api/responses.ts";
import {
  parseEnumParam,
  parseJsonBody,
  parseOptionalStringArrayField,
  parseOptionalStringField,
  parseOptionalStringParam,
  parseRequiredStringField,
} from "../../../lib/api/validation.ts";

type IssueStatus = "OPEN" | "ACKNOWLEDGED" | "IN_PROGRESS" | "ON_HOLD" | "RESOLVED" | "VERIFIED" | "CLOSED";
type Severity = "P1_CRITICAL" | "P2_HIGH" | "P3_MEDIUM" | "P4_LOW";

type IssueWhereInput = {
  site: { organizationId: string };
  status?: IssueStatus;
  severity?: Severity;
  siteId?: string;
};

const ISSUE_STATUSES = ["OPEN", "ACKNOWLEDGED", "IN_PROGRESS", "ON_HOLD", "RESOLVED", "VERIFIED", "CLOSED"] as const satisfies readonly IssueStatus[];
const SEVERITIES = ["P1_CRITICAL", "P2_HIGH", "P3_MEDIUM", "P4_LOW"] as const satisfies readonly Severity[];

type AuthResult = { ok: true; context: { organizationId: string; userId: string } } | { ok: false; response: NextResponse };

export type IssuesDeps = {
  prisma: {
    issue: {
      findMany: (args: { where: IssueWhereInput; include: unknown; orderBy: unknown; take: number }) => Promise<unknown[]>;
      create: (args: { data: Record<string, unknown> }) => Promise<unknown>;
    };
  };
  requireInternalAuth: (request: NextRequest) => Promise<AuthResult>;
  authorize: (context: AuthResult extends { ok: true; context: infer C } ? C : never, permission: string) => { ok: true } | { ok: false; response: NextResponse };
};

export function createIssuesHandlers(deps: IssuesDeps) {
  const GET = withRouteErrorHandling(async function GET(request: NextRequest) {
    const auth = await deps.requireInternalAuth(request);
    if (!auth.ok) return auth.response;

    const access = deps.authorize(auth.context, "readIssues");
    if (!access.ok) return access.response;

    const searchParams = request.nextUrl.searchParams;

    const statusResult = parseEnumParam(searchParams.get("status"), "status", ISSUE_STATUSES);
    if (!statusResult.ok) return statusResult.response;

    const severityResult = parseEnumParam(searchParams.get("severity"), "severity", SEVERITIES);
    if (!severityResult.ok) return severityResult.response;

    const siteIdResult = parseOptionalStringParam(searchParams.get("siteId"), "siteId");
    if (!siteIdResult.ok) return siteIdResult.response;

    const where: IssueWhereInput = {
      site: { organizationId: auth.context.organizationId },
      ...(statusResult.data ? { status: statusResult.data } : {}),
      ...(severityResult.data ? { severity: severityResult.data } : {}),
      ...(siteIdResult.data ? { siteId: siteIdResult.data } : {}),
    };

    const issues = await deps.prisma.issue.findMany({
      where,
      include: {
        reporter: { select: { name: true, role: true } },
        assignee: { select: { name: true, role: true } },
        site: { select: { name: true, code: true } },
        asset: { select: { name: true, assetTag: true } },
        car: { select: { id: true, number: true, status: true } },
        _count: { select: { actions: true, comments: true } },
      },
      orderBy: [{ severity: "asc" }, { createdAt: "desc" }],
      take: 50,
    });

    return NextResponse.json(issues);
  });

  const POST = withRouteErrorHandling(async function POST(request: NextRequest) {
    const auth = await deps.requireInternalAuth(request);
    if (!auth.ok) return auth.response;

    const access = deps.authorize(auth.context, "writeIssues");
    if (!access.ok) return access.response;

    const bodyResult = await parseJsonBody(request);
    if (!bodyResult.ok) return bodyResult.response;
    const body = bodyResult.data as Record<string, unknown>;

    const titleResult = parseRequiredStringField(body, "title");
    if (!titleResult.ok) return titleResult.response;

    const descriptionResult = parseRequiredStringField(body, "description");
    if (!descriptionResult.ok) return descriptionResult.response;

    const severityResult = parseEnumParam(
      typeof body.severity === "string" ? body.severity : null,
      "severity",
      SEVERITIES
    );
    if (!severityResult.ok || !severityResult.data) {
      return invalidInput("Invalid severity", { field: "severity", allowed: SEVERITIES });
    }

    const siteIdResult = parseRequiredStringField(body, "siteId");
    if (!siteIdResult.ok) return siteIdResult.response;

    const assetIdResult = parseOptionalStringField(body, "assetId");
    if (!assetIdResult.ok) return assetIdResult.response;

    const assigneeIdResult = parseOptionalStringField(body, "assigneeId");
    if (!assigneeIdResult.ok) return assigneeIdResult.response;

    const findingIdResult = parseOptionalStringField(body, "findingId");
    if (!findingIdResult.ok) return findingIdResult.response;

    const photosResult = parseOptionalStringArrayField(body, "photos");
    if (!photosResult.ok) return photosResult.response;

    const slaHours = SLA_HOURS[severityResult.data] || 24;
    const slaDeadline = new Date(Date.now() + slaHours * 60 * 60 * 1000);

    const issue = await deps.prisma.issue.create({
      data: {
        title: titleResult.data,
        description: descriptionResult.data,
        severity: severityResult.data,
        siteId: siteIdResult.data,
        assetId: assetIdResult.data,
        reporterId: auth.context.userId,
        assigneeId: assigneeIdResult.data,
        findingId: findingIdResult.data,
        photos: photosResult.data || [],
        slaDeadline,
        status: "OPEN",
      },
    });

    return NextResponse.json(issue, { status: 201 });
  });

  return { GET, POST };
}
