export class ValidationError extends Error {
  statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export function requireString(value: unknown, field: string, max = 500): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ValidationError(`${field} is required and must be a non-empty string`);
  }
  if (value.length > max) {
    throw new ValidationError(`${field} must be at most ${max} characters`);
  }
  return value.trim();
}

export function requireEmail(value: unknown, field = "email"): string {
  const s = requireString(value, field, 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) {
    throw new ValidationError(`${field} must be a valid email address`);
  }
  return s.toLowerCase();
}

export function requireNumber(value: unknown, field: string, min?: number, max?: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) {
    throw new ValidationError(`${field} must be a finite number`);
  }
  if (min !== undefined && n < min) {
    throw new ValidationError(`${field} must be at least ${min}`);
  }
  if (max !== undefined && n > max) {
    throw new ValidationError(`${field} must be at most ${max}`);
  }
  return n;
}

export function requireEnum<T extends string>(value: unknown, field: string, allowed: T[]): T {
  if (!allowed.includes(value as T)) {
    throw new ValidationError(`${field} must be one of: ${allowed.join(", ")}`);
  }
  return value as T;
}

export function optionalString(value: unknown, field: string, max = 500): string | null {
  if (value === undefined || value === null || value === "") return null;
  return requireString(value, field, max);
}