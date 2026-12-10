// Owned by platform. Parse a body, query or path value with a zod schema; on failure, 400 with the first problem.
import { BadRequestException } from '@nestjs/common';
import type { z } from 'zod';

const where = (path: readonly PropertyKey[]) => path.map(String).join('.') || 'input';

export function parseInput<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const r = schema.safeParse(input);
  if (r.success) return r.data as z.output<S>;
  const errors: Record<string, string> = {};
  for (const issue of r.error.issues) errors[where(issue.path)] ??= issue.message;
  const first = r.error.issues[0], field = first ? where(first.path) : 'input', message = first?.message ?? 'Invalid input.';
  throw new BadRequestException({ message: field === 'input' ? message : `${field}: ${message}`, errors });
}
