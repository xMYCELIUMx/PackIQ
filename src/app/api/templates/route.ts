import { prisma } from "../../../lib/prisma";
import { authorize, requireInternalAuth } from "../../../lib/auth";
import { createTemplatesHandlers } from "./handlers";

const handlers = createTemplatesHandlers({
  prisma,
  requireInternalAuth,
  authorize,
});

export const GET = handlers.GET;
export const POST = handlers.POST;
