import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json({ data, error: null }, { status });
}

export function apiError(code: string, message: string, status: number) {
  return NextResponse.json(
    {
      data: null,
      error: { code, message },
    },
    { status }
  );
}

interface PgLikeError {
  code?: string;
  message?: string;
  constraint?: string;
}

export function handleRouteError(err: unknown) {
  if (err instanceof AppError) {
    return apiError(err.code, err.message, err.status);
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    const message = firstIssue
      ? `${firstIssue.path.join(".")}: ${firstIssue.message}`.replace(/^: /, "")
      : "Invalid request payload.";
    return apiError("VALIDATION_ERROR", message, 400);
  }

  const pgErr = err as PgLikeError;
  if (pgErr && typeof pgErr.code === "string") {
    const rawMsg = pgErr.message ?? "Database error.";

    // Exclusion constraint violation (overlapping approved/completed booking)
    if (pgErr.code === "23P01") {
      return apiError(
        "BOOKING_CONFLICT",
        "This room has already been reserved for the selected time. Please choose another available slot.",
        409
      );
    }

    // Unique violation
    if (pgErr.code === "23505") {
      return apiError(
        "DUPLICATE_ENTRY",
        "A record with the same unique value already exists.",
        409
      );
    }

    // Foreign key violation
    if (pgErr.code === "23503") {
      return apiError(
        "FOREIGN_KEY_VIOLATION",
        "This record is referenced by other data or references an invalid item.",
        409
      );
    }

    // Check constraint violation
    if (pgErr.code === "23514") {
      return apiError(
        "CONSTRAINT_VIOLATION",
        "Input violates a database integrity constraint.",
        422
      );
    }

    // Insufficient privilege raised by DB function
    if (pgErr.code === "42501") {
      const clean = rawMsg.replace(/^FORBIDDEN:\s*/i, "");
      return apiError("FORBIDDEN", clean || "Access denied.", 403);
    }

    // Not found raised by DB function
    if (pgErr.code === "P0002") {
      const match = rawMsg.match(/^([A-Z0-9_]+):\s*(.*)$/);
      return apiError(
        match?.[1] ?? "NOT_FOUND",
        match?.[2] ?? "Requested resource was not found.",
        404
      );
    }

    // Business rule violation raised by DB function
    if (pgErr.code === "P0001") {
      const match = rawMsg.match(/^([A-Z0-9_]+):\s*(.*)$/);
      return apiError(
        match?.[1] ?? "BUSINESS_RULE_VIOLATION",
        match?.[2] ?? rawMsg,
        422
      );
    }
  }

  console.error("[SpaceSync API Error]", err);
  return apiError(
    "INTERNAL_SERVER_ERROR",
    "An unexpected server error occurred. Please try again.",
    500
  );
}
