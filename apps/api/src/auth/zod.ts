import { BadRequestException } from '@nestjs/common';
import type { ZodType, z } from 'zod';

/** Parse a request body; on failure throw 400 with { errors: { field: message } } the web can show inline. */
export function parseBody<S extends ZodType>(schema: S, body: unknown): z.infer<S> {
  const r = schema.safeParse(body);
  if (r.success) return r.data as z.infer<S>;
  const errors: Record<string, string> = {};
  for (const issue of r.error.issues) errors[String(issue.path[0] ?? 'form')] ??= issue.message;
  throw new BadRequestException({ message: Object.values(errors)[0], errors });
}
