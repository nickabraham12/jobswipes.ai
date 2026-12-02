import OpenAI from "openai";
import { USE_MOCKS } from "@/lib/env";

let client: OpenAI | null = null;

/** Lazily construct the OpenAI client. Returns null in mock mode. */
export function openaiClient(): OpenAI | null {
  if (USE_MOCKS) return null;
  if (!client) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY not set.");
    client = new OpenAI({ apiKey });
  }
  return client;
}

export const OPENAI_MODEL = process.env.OPENAI_MODEL ?? "gpt-4o-mini";
