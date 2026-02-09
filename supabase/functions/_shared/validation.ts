import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

export { z };

export class HttpError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.details = details;
  }
}

export type Infer<T extends z.ZodTypeAny> = z.infer<T>;

const DEFAULT_MAX_BODY_BYTES = 1_000_000; // 1MB

export async function readValidatedJson<T extends z.ZodTypeAny>(
  req: Request,
  schema: T,
  opts?: { maxBodyBytes?: number }
): Promise<z.infer<T>> {
  const maxBodyBytes = opts?.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;

  // Read body with size cap
  const buf = await req.arrayBuffer();
  if (buf.byteLength > maxBodyBytes) {
    throw new HttpError(413, "Payload too large", { maxBodyBytes });
  }

  const text = new TextDecoder().decode(buf);
  if (!text.trim()) {
    throw new HttpError(400, "Request body is required");
  }

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new HttpError(400, "Invalid request payload", parsed.error.flatten());
  }

  return parsed.data;
}

export function getBearerToken(req: Request): string | null {
  const authHeader = req.headers.get("Authorization") || req.headers.get("authorization");
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

/**
 * Sanitize error messages to prevent information leakage
 * Maps internal error details to safe user-facing messages
 */
export function sanitizeErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const lowerMessage = message.toLowerCase();
  
  // Map sensitive error patterns to generic messages
  if (lowerMessage.includes('constraint') || lowerMessage.includes('duplicate')) {
    return 'Invalid or duplicate data provided';
  }
  if (lowerMessage.includes('auth') || lowerMessage.includes('token') || lowerMessage.includes('jwt')) {
    return 'Authentication failed';
  }
  if (lowerMessage.includes('unauthorized') || lowerMessage.includes('forbidden')) {
    return 'Access denied';
  }
  if (lowerMessage.includes('not found') || lowerMessage.includes('does not exist')) {
    return 'Resource not found';
  }
  if (lowerMessage.includes('timeout') || lowerMessage.includes('timed out')) {
    return 'Request timed out. Please try again.';
  }
  if (lowerMessage.includes('network') || lowerMessage.includes('connection')) {
    return 'Connection error. Please check your network.';
  }
  if (lowerMessage.includes('rate limit') || lowerMessage.includes('too many')) {
    return 'Too many requests. Please wait and try again.';
  }
  if (lowerMessage.includes('invalid') || lowerMessage.includes('validation')) {
    return 'Invalid input provided';
  }
  
  // Default generic message
  return 'An error occurred. Please try again.';
}

/**
 * Create a safe error response for API endpoints
 */
export function createErrorResponse(
  error: unknown,
  corsHeaders: Record<string, string>,
  overrideStatus?: number
): Response {
  const isHttpError = error instanceof HttpError;
  const status = overrideStatus ?? (isHttpError ? error.status : 500);
  const message = sanitizeErrorMessage(error);
  
  // Log full error details server-side
  console.error('Error details:', error);
  
  return new Response(
    JSON.stringify({ error: message }),
    {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
}
