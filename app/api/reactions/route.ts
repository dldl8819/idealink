import { and, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { matches, profiles, reactions, REACTION_TYPES } from "@/db/schema";
import { ApiError, apiJson, withApi } from "@/lib/server/api";
import { requireApiUserId } from "@/lib/server/auth";
import {
  canonicalUserPair,
  requireProfileByPublicId,
  usersAreBlocked,
} from "@/lib/server/match-access";
import { toPublicProfile } from "@/lib/server/profile";
import {
  enumValue,
  readJsonObject,
  uuidValue,
} from "@/lib/server/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  return withApi(async () => {
    const userId = await requireApiUserId();
    const body = await readJsonObject(request);
    const targetProfileId = uuidValue(body, "targetProfileId");
    const type = enumValue(body, "type", REACTION_TYPES);
    const db = getDb();
    const [me] = await db
      .select({ onboardingComplete: profiles.onboardingComplete })
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .limit(1);
    if (!me?.onboardingComplete) {
      throw new ApiError(409, "profile_required", "Complete your profile first.");
    }

    const target = await requireProfileByPublicId(db, targetProfileId);
    if (target.userId === userId) {
      throw new ApiError(400, "invalid_request", "You cannot react to yourself.");
    }
    if (await usersAreBlocked(db, userId, target.userId)) {
      throw new ApiError(403, "interaction_unavailable", "Interaction unavailable.");
    }

    const now = Math.floor(Date.now() / 1_000);
    await db
      .insert(reactions)
      .values({
        id: crypto.randomUUID(),
        fromUserId: userId,
        toUserId: target.userId,
        type,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [reactions.fromUserId, reactions.toUserId],
        set: { type, updatedAt: now },
      });

    if (type !== "like") {
      return apiJson({ matched: false });
    }

    const [reciprocal] = await db
      .select({ id: reactions.id })
      .from(reactions)
      .where(
        and(
          eq(reactions.fromUserId, target.userId),
          eq(reactions.toUserId, userId),
          eq(reactions.type, "like"),
        ),
      )
      .limit(1);
    if (!reciprocal) {
      return apiJson({ matched: false });
    }

    const [userAId, userBId] = canonicalUserPair(userId, target.userId);
    await db
      .insert(matches)
      .values({
        id: crypto.randomUUID(),
        userAId,
        userBId,
        createdAt: now,
      })
      .onConflictDoNothing({ target: [matches.userAId, matches.userBId] });
    const [match] = await db
      .select()
      .from(matches)
      .where(and(eq(matches.userAId, userAId), eq(matches.userBId, userBId)))
      .limit(1);

    return apiJson({
      matched: true,
      match: {
        id: match.id,
        partner: toPublicProfile(target),
        createdAt: match.createdAt,
      },
    });
  });
}
