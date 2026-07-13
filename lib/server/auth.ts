import { env } from "cloudflare:workers";

import { getChatGPTUser } from "@/app/chatgpt-auth";
import { ApiError } from "@/lib/server/api";

const IDENTITY_HASH_DOMAIN = "idealink-siwc-user-v1";

type IdentityRuntimeEnv = {
  IDENTITY_HMAC_KEY?: string;
};

export async function requireApiUserId(): Promise<string> {
  const user = await getChatGPTUser();
  if (!user) {
    throw new ApiError(401, "authentication_required", "Sign in is required.");
  }

  const normalizedEmail = user.email.trim().normalize("NFKC").toLowerCase();
  if (!normalizedEmail) {
    throw new ApiError(401, "authentication_required", "Sign in is required.");
  }

  const hmacSecret = (env as unknown as IdentityRuntimeEnv).IDENTITY_HMAC_KEY;
  if (!hmacSecret || hmacSecret.length < 32) {
    throw new ApiError(
      503,
      "identity_service_unavailable",
      "Identity service is temporarily unavailable.",
    );
  }

  // The source identity and HMAC key are used only in memory and are never
  // persisted, returned, or logged. The keyed digest prevents offline identity
  // enumeration even if an internal identifier were exposed elsewhere.
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(hmacSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const input = new TextEncoder().encode(
    `${IDENTITY_HASH_DOMAIN}\u0000${normalizedEmail}`,
  );
  const digest = await crypto.subtle.sign("HMAC", key, input);
  const hex = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

  return `usr_${hex}`;
}
