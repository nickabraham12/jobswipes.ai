import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getUserOrNull } from "@/lib/auth/session";
import type { User } from "@/lib/auth/user";

export function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function error(status: number, message: string) {
  return NextResponse.json({ error: message }, { status });
}

/**
 * Wraps an authenticated route handler. Resolves the current user (401 if
 * none), and turns zod validation errors into 400s.
 */
export function withUser(
  handler: (user: User, req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response> | Response,
) {
  return async (req: Request, ctx: { params: Promise<Record<string, string>> }) => {
    const user = await getUserOrNull();
    if (!user) return error(401, "Not authenticated");
    try {
      return await handler(user, req, ctx);
    } catch (err) {
      if (err instanceof ZodError) {
        return NextResponse.json({ error: "Invalid request", issues: err.issues }, { status: 400 });
      }
      // Log the detail server-side, but never leak internal/DB errors to clients.
      console.error(err);
      return error(500, "Internal server error");
    }
  };
}
