import test from "node:test";
import assert from "node:assert/strict";
import { createInspectionsHandlers } from "../inspections/handlers.ts";
import { createIssuesHandlers } from "../issues/handlers.ts";
import { createTemplatesHandlers } from "../templates/handlers.ts";

type InternalAuthContext = {
  kind: "internal";
  userId: string;
  role: "ENGINEER";
  organizationId: string;
};

const AUTH_CONTEXT: InternalAuthContext = {
  kind: "internal",
  userId: "user-1",
  role: "ENGINEER",
  organizationId: "org-1",
};

function makeRequest(url: string, body?: unknown) {
  return {
    nextUrl: new URL(url),
    async json() {
      return body;
    },
  } as never;
}

function okAuth() {
  return Promise.resolve({ ok: true as const, context: AUTH_CONTEXT });
}

test("inspections POST returns 400 for invalid payload", async () => {
  const handlers = createInspectionsHandlers({
    prisma: {
      inspection: {
        findMany: async () => [],
        create: async () => ({ id: "insp-1" }),
      },
    } as never,
    requireInternalAuth: okAuth as never,
    authorize: (() => ({ ok: true as const })) as never,
  });

  const response = await handlers.POST(
    makeRequest("http://localhost/api/inspections", {
      templateId: "tpl-1",
      templateVersion: "bad",
      siteId: "site-1",
    })
  );

  assert.equal(response.status, 400);
  const json = await response.json();
  assert.equal(json.error.code, "INVALID_INPUT");
});

test("issues GET returns 401 when unauthenticated", async () => {
  const handlers = createIssuesHandlers({
    prisma: {
      issue: {
        findMany: async () => [],
        create: async () => ({ id: "iss-1" }),
      },
    } as never,
    requireInternalAuth: (async () => ({
      ok: false as const,
      response: new Response(JSON.stringify({ error: "Authentication required" }), { status: 401, headers: { "content-type": "application/json" } }),
    })) as never,
    authorize: (() => ({ ok: true as const })) as never,
  });

  const response = await handlers.GET(makeRequest("http://localhost/api/issues"));
  assert.equal(response.status, 401);
});

test("templates POST returns 403 when forbidden", async () => {
  const handlers = createTemplatesHandlers({
    prisma: {
      template: {
        findMany: async () => [],
        create: async () => ({ id: "tpl-1" }),
      },
    } as never,
    requireInternalAuth: okAuth as never,
    authorize: (() => ({
      ok: false as const,
      response: new Response(JSON.stringify({ error: "Missing permission: writeTemplates" }), { status: 403, headers: { "content-type": "application/json" } }),
    })) as never,
  });

  const response = await handlers.POST(
    makeRequest("http://localhost/api/templates", {
      name: "Template A",
    })
  );

  assert.equal(response.status, 403);
});

test("issues GET enforces tenant-bound filter alongside requested siteId", async () => {
  let capturedWhere: unknown;

  const handlers = createIssuesHandlers({
    prisma: {
      issue: {
        findMany: async (args: { where: unknown }) => {
          capturedWhere = args.where;
          return [];
        },
        create: async () => ({ id: "iss-1" }),
      },
    } as never,
    requireInternalAuth: okAuth as never,
    authorize: (() => ({ ok: true as const })) as never,
  });

  const response = await handlers.GET(
    makeRequest("http://localhost/api/issues?siteId=site-foreign")
  );

  assert.equal(response.status, 200);
  assert.deepEqual(capturedWhere, {
    site: { organizationId: "org-1" },
    siteId: "site-foreign",
  });
});

test("templates POST returns 201 on valid request", async () => {
  const handlers = createTemplatesHandlers({
    prisma: {
      template: {
        findMany: async () => [],
        create: async (args: { data: Record<string, unknown> }) => ({ id: "tpl-1", ...args.data }),
      },
    } as never,
    requireInternalAuth: okAuth as never,
    authorize: (() => ({ ok: true as const })) as never,
  });

  const response = await handlers.POST(
    makeRequest("http://localhost/api/templates", {
      name: "Line Start Template",
      sections: [],
    })
  );

  assert.equal(response.status, 201);
  const json = await response.json();
  assert.equal(json.name, "Line Start Template");
  assert.equal(json.organizationId, "org-1");
});

test("issues GET returns safe 500 response for unexpected errors", async () => {
  const handlers = createIssuesHandlers({
    prisma: {
      issue: {
        findMany: async () => {
          throw new Error("db unavailable");
        },
        create: async () => ({ id: "iss-1" }),
      },
    } as never,
    requireInternalAuth: okAuth as never,
    authorize: (() => ({ ok: true as const })) as never,
  });

  const response = await handlers.GET(makeRequest("http://localhost/api/issues"));
  assert.equal(response.status, 500);
  const json = await response.json();
  assert.equal(json.error.code, "INTERNAL_ERROR");
});
