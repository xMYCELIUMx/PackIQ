import { NextResponse } from "next/server.js";

export type ApiErrorPayload = {
  error: {
    code: "INVALID_INPUT" | "INTERNAL_ERROR";
    message: string;
    details?: unknown;
  };
};

export function invalidInput(message: string, details?: unknown) {
  return NextResponse.json(
    {
      error: {
        code: "INVALID_INPUT",
        message,
        ...(details !== undefined ? { details } : {}),
      },
    } satisfies ApiErrorPayload,
    { status: 400 }
  );
}

export function internalError() {
  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred",
      },
    } satisfies ApiErrorPayload,
    { status: 500 }
  );
}

export function withRouteErrorHandling<TArgs extends unknown[]>(
  handler: (...args: TArgs) => Promise<NextResponse>
) {
  return async (...args: TArgs) => {
    try {
      return await handler(...args);
    } catch {
      return internalError();
    }
  };
}
