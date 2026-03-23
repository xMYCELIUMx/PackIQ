import { prisma } from "../../../lib/prisma";
import { authorize, requireInternalAuth } from "../../../lib/auth";
import { createInspectionsHandlers } from "./handlers";

const handlers = createInspectionsHandlers({
  prisma,
  requireInternalAuth,
  authorize,
});

export const GET = handlers.GET;
export const POST = handlers.POST;
