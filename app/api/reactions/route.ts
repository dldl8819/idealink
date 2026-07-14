import { and, eq, isNull, sql } from "drizzle-orm";

import { getDb } from "@/db";
import {
  blocks,
  matches,
  profiles,
  reactions,
  REACTION_TYPES,
} from "@/db/schema";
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
    const reactionStatement = db
      .insert(reactions)
      .select(sql`
        SELECT ${crypto.randomUUID()}, ${userId}, ${target.userId}, ${type}, ${now}, ${now}
        WHERE NOT EXISTS (
          SELECT 1 FROM ${blocks}
          WHERE (
            ${blocks.blockerId} = ${userId}
            AND ${blocks.blockedId} = ${target.userId}
          ) OR (
            ${blocks.blockerId} = ${target.userId}
            AND ${blocks.blockedId} = ${userId}
          )
        )
      `)
      .onConflictDoUpdate({
        target: [reactions.fromUserId, reactions.toUserId],
        set: { type, updatedAt: now },
      });

    const [userAId, userBId] = canonicalUserPair(userId, target.userId);
    if (type !== "like") {
      await db.batch([
        reactionStatement,
        db
          .update(matches)
          .set({ endedAt: now })
          .where(
            and(
              eq(matches.userAId, userAId),
              eq(matches.userBId, userBId),
              isNull(matches.endedAt),
            ),
          ),
      ]);
      return apiJson({ matched: false });
    }

    const newMatchId = crypto.randomUUID();
    const matchStatement = db
      .insert(matches)
      .select(sql`
        SELECT ${newMatchId}, ${userAId}, ${userBId}, ${now}, NULL, NULL
        WHERE EXISTS (
          SELECT 1 FROM ${reactions}
          WHERE ${reactions.fromUserId} = ${userId}
            AND ${reactions.toUserId} = ${target.userId}
            AND ${reactions.type} = 'like'
        )
        AND EXISTS (
          SELECT 1 FROM ${reactions}
          WHERE ${reactions.fromUserId} = ${target.userId}
            AND ${reactions.toUserId} = ${userId}
            AND ${reactions.type} = 'like'
        )
        AND NOT EXISTS (
          SELECT 1 FROM ${blocks}
          WHERE (
            ${blocks.blockerId} = ${userId}
            AND ${blocks.blockedId} = ${target.userId}
          ) OR (
            ${blocks.blockerId} = ${target.userId}
            AND ${blocks.blockedId} = ${userId}
          )
        )
      `)
      .onConflictDoUpdate({
        target: [matches.userAId, matches.userBId],
        set: {
          createdAt: sql`CASE WHEN ${matches.endedAt} IS NOT NULL THEN ${now} ELSE ${matches.createdAt} END`,
          lastMessageAt: sql`CASE WHEN ${matches.endedAt} IS NOT NULL THEN NULL ELSE ${matches.lastMessageAt} END`,
          endedAt: null,
        },
      })
      .returning({ id: matches.id, createdAt: matches.createdAt });
    const [, matchedRows] = await db.batch([reactionStatement, matchStatement]);
    const match = matchedRows[0];
    if (!match) {
      return apiJson({ matched: false });
    }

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
