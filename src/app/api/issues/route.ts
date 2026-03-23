import { prisma } from "../../../lib/prisma";
import { authorize, requireInternalAuth } from "../../../lib/auth";
import { createIssuesHandlers } from "./handlers";

const handlers = createIssuesHandlers({
  prisma,
  requireInternalAuth,
  authorize,
});

export const GET = handlers.GET;
export const POST = handlers.POST;
