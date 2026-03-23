import { NextRequest, NextResponse } from "next/server.js";
import { invalidInput } from "./responses.ts";

type ParseSuccess<T> = { ok: true; data: T };
type ParseFailure = { ok: false; response: NextResponse };

export type ParseResult<T> = ParseSuccess<T> | ParseFailure;

export function parseEnumParam<T extends string>(
  value: string | null,
  field: string,
  allowed: readonly T[]
): ParseResult<T | undefined> {
  if (value === null) {
    return { ok: true, data: undefined };
  }

  if (!allowed.includes(value as T)) {
    return {
      ok: false,
      response: invalidInput(`Invalid ${field}`, { field, allowed }),
    };
  }

  return { ok: true, data: value as T };
}

export function parseOptionalStringParam(
  value: string | null,
  field: string
): ParseResult<string | undefined> {
  if (value === null) return { ok: true, data: undefined };
  const trimmed = value.trim();
  if (!trimmed) {
    return {
      ok: false,
      response: invalidInput(`Invalid ${field}`, { field, reason: "must not be empty" }),
    };
  }
  return { ok: true, data: trimmed };
}

export async function parseJsonBody(request: NextRequest): Promise<ParseResult<unknown>> {
  try {
    const body = await request.json();
    if (body === null || typeof body !== "object" || Array.isArray(body)) {
      return {
        ok: false,
        response: invalidInput("Invalid request body", { reason: "expected JSON object" }),
      };
    }
    return { ok: true, data: body };
  } catch {
    return {
      ok: false,
      response: invalidInput("Invalid JSON body"),
    };
  }
}

export function parseRequiredStringField(
  body: Record<string, unknown>,
  field: string
): ParseResult<string> {
  const value = body[field];
  if (typeof value !== "string" || !value.trim()) {
    return {
      ok: false,
      response: invalidInput(`Invalid ${field}`, { field, expected: "non-empty string" }),
    };
  }
  return { ok: true, data: value.trim() };
}

export function parseOptionalStringField(
  body: Record<string, unknown>,
  field: string
): ParseResult<string | undefined> {
  const value = body[field];
  if (value === undefined || value === null) {
    return { ok: true, data: undefined };
  }
  if (typeof value !== "string") {
    return {
      ok: false,
      response: invalidInput(`Invalid ${field}`, { field, expected: "string" }),
    };
  }
  const trimmed = value.trim();
  return { ok: true, data: trimmed || undefined };
}

export function parseOptionalNumberField(
  body: Record<string, unknown>,
  field: string
): ParseResult<number | undefined> {
  const value = body[field];
  if (value === undefined || value === null) {
    return { ok: true, data: undefined };
  }
  if (typeof value !== "number" || Number.isNaN(value)) {
    return {
      ok: false,
      response: invalidInput(`Invalid ${field}`, { field, expected: "number" }),
    };
  }
  return { ok: true, data: value };
}

export function parseOptionalBooleanField(
  body: Record<string, unknown>,
  field: string
): ParseResult<boolean | undefined> {
  const value = body[field];
  if (value === undefined || value === null) {
    return { ok: true, data: undefined };
  }
  if (typeof value !== "boolean") {
    return {
      ok: false,
      response: invalidInput(`Invalid ${field}`, { field, expected: "boolean" }),
    };
  }
  return { ok: true, data: value };
}

export function parseOptionalStringArrayField(
  body: Record<string, unknown>,
  field: string
): ParseResult<string[] | undefined> {
  const value = body[field];
  if (value === undefined || value === null) {
    return { ok: true, data: undefined };
  }
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    return {
      ok: false,
      response: invalidInput(`Invalid ${field}`, { field, expected: "string[]" }),
    };
  }
  return { ok: true, data: value };
}

export function parseOptionalDateField(
  body: Record<string, unknown>,
  field: string
): ParseResult<Date | undefined> {
  const value = body[field];
  if (value === undefined || value === null) {
    return { ok: true, data: undefined };
  }
  if (typeof value !== "string") {
    return {
      ok: false,
      response: invalidInput(`Invalid ${field}`, { field, expected: "ISO date string" }),
    };
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf())) {
    return {
      ok: false,
      response: invalidInput(`Invalid ${field}`, { field, expected: "valid date string" }),
    };
  }

  return { ok: true, data: parsed };
}

export function parseOptionalObjectField(
  body: Record<string, unknown>,
  field: string
): ParseResult<Record<string, unknown> | undefined> {
  const value = body[field];
  if (value === undefined || value === null) {
    return { ok: true, data: undefined };
  }
  if (typeof value !== "object" || Array.isArray(value)) {
    return {
      ok: false,
      response: invalidInput(`Invalid ${field}`, { field, expected: "object" }),
    };
  }
  return { ok: true, data: value as Record<string, unknown> };
}
