import { ApiError } from "@/lib/server/api";

export type JsonObject = Record<string, unknown>;

const MAX_JSON_BYTES = 32_768;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function invalid(message: string): never {
  throw new ApiError(400, "invalid_request", message);
}

export async function readJsonObject(request: Request): Promise<JsonObject> {
  const contentType = request.headers.get("content-type");
  const mediaType = contentType?.split(";", 1)[0]?.trim().toLowerCase();
  if (mediaType !== "application/json") {
    throw new ApiError(
      415,
      "unsupported_media_type",
      "Content-Type must be application/json.",
    );
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_JSON_BYTES) {
    throw new ApiError(413, "payload_too_large", "The request body is too large.");
  }

  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_JSON_BYTES) {
    throw new ApiError(413, "payload_too_large", "The request body is too large.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return invalid("A valid JSON object is required.");
  }

  return objectValue(parsed, "request body");
}

export function objectValue(value: unknown, label: string): JsonObject {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return invalid(`${label} must be an object.`);
  }
  return value as JsonObject;
}

export function requiredString(
  object: JsonObject,
  key: string,
  minLength: number,
  maxLength: number,
): string {
  const value = object[key];
  if (typeof value !== "string") {
    return invalid(`${key} must be a string.`);
  }

  const trimmed = value.trim();
  if (trimmed.length < minLength || trimmed.length > maxLength) {
    return invalid(
      `${key} must contain between ${minLength} and ${maxLength} characters.`,
    );
  }
  return trimmed;
}

export function optionalString(
  object: JsonObject,
  key: string,
  maxLength: number,
): string {
  const value = object[key];
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") {
    return invalid(`${key} must be a string.`);
  }

  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    return invalid(`${key} must contain at most ${maxLength} characters.`);
  }
  return trimmed;
}

export function integerValue(
  object: JsonObject,
  key: string,
  min: number,
  max: number,
): number {
  const value = object[key];
  if (!Number.isInteger(value) || (value as number) < min || (value as number) > max) {
    return invalid(`${key} must be an integer from ${min} to ${max}.`);
  }
  return value as number;
}

export function enumValue<const T extends readonly string[]>(
  object: JsonObject,
  key: string,
  allowed: T,
): T[number] {
  const value = object[key];
  if (typeof value !== "string" || !allowed.includes(value)) {
    return invalid(`${key} has an unsupported value.`);
  }
  return value as T[number];
}

export function enumArray<const T extends readonly string[]>(
  object: JsonObject,
  key: string,
  allowed: T,
  options: { minItems?: number; maxItems?: number } = {},
): T[number][] {
  const value = object[key];
  const minItems = options.minItems ?? 0;
  const maxItems = options.maxItems ?? allowed.length;
  if (!Array.isArray(value)) {
    return invalid(`${key} must be an array.`);
  }

  const unique = [...new Set(value)];
  if (
    unique.length < minItems ||
    unique.length > maxItems ||
    unique.some((item) => typeof item !== "string" || !allowed.includes(item))
  ) {
    return invalid(`${key} contains unsupported values.`);
  }
  return unique as T[number][];
}

export function stringArray(
  object: JsonObject,
  key: string,
  options: {
    maxItems: number;
    itemMinLength?: number;
    itemMaxLength: number;
  },
): string[] {
  const value = object[key];
  if (!Array.isArray(value) || value.length > options.maxItems) {
    return invalid(`${key} must be an array with at most ${options.maxItems} items.`);
  }

  const itemMinLength = options.itemMinLength ?? 1;
  const normalized = value.map((item) => {
    if (typeof item !== "string") {
      return invalid(`${key} must contain only strings.`);
    }
    const trimmed = item.trim();
    if (
      trimmed.length < itemMinLength ||
      trimmed.length > options.itemMaxLength
    ) {
      return invalid(`${key} contains an invalid item.`);
    }
    return trimmed;
  });

  return [...new Set(normalized)];
}

export function optionalBoolean(
  object: JsonObject,
  key: string,
  fallback = false,
): boolean {
  const value = object[key];
  if (value === undefined) return fallback;
  if (typeof value !== "boolean") {
    return invalid(`${key} must be a boolean.`);
  }
  return value;
}

export function uuidValue(object: JsonObject, key: string): string {
  const value = object[key];
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    return invalid(`${key} is invalid.`);
  }
  return value.toLowerCase();
}

export function uuidQueryValue(value: string | null, key: string): string {
  if (!value || !UUID_PATTERN.test(value)) {
    return invalid(`${key} is invalid.`);
  }
  return value.toLowerCase();
}
