import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { preferences, profiles } from "@/db/schema";
import { apiJson, withApi } from "@/lib/server/api";
import { requireApiUserId } from "@/lib/server/auth";
import {
  profileAndPreferencesFromBody,
  toOwnProfile,
  toPreferenceResponse,
} from "@/lib/server/profile";
import { readJsonObject } from "@/lib/server/validation";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  return withApi(async () => {
    const userId = await requireApiUserId();
    const db = getDb();
    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .limit(1);

    if (!profile) {
      return apiJson({ profile: null, preferences: null });
    }

    const [preference] = await db
      .select()
      .from(preferences)
      .where(eq(preferences.userId, userId))
      .limit(1);

    return apiJson({
      profile: toOwnProfile(profile),
      preferences: preference ? toPreferenceResponse(preference) : null,
    });
  });
}

export async function PUT(request: Request): Promise<Response> {
  return withApi(async () => {
    const userId = await requireApiUserId();
    const payload = profileAndPreferencesFromBody(await readJsonObject(request));
    const db = getDb();
    const [existing] = await db
      .select({ publicId: profiles.publicId })
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .limit(1);

    const now = Math.floor(Date.now() / 1_000);
    const publicId = existing?.publicId ?? crypto.randomUUID();
    await db.batch([
      db
        .insert(profiles)
        .values({
          userId,
          publicId,
          ...payload.profile,
          onboardingComplete: true,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: profiles.userId,
          set: {
            ...payload.profile,
            onboardingComplete: true,
            updatedAt: now,
          },
        }),
      db
        .insert(preferences)
        .values({ userId, ...payload.preferences, updatedAt: now })
        .onConflictDoUpdate({
          target: preferences.userId,
          set: { ...payload.preferences, updatedAt: now },
        }),
    ]);

    return apiJson(
      {
        profile: payload.profile,
        preferences: payload.preferences,
      },
      { status: existing ? 200 : 201 },
    );
  });
}
