import { and, eq, isNull, or } from "drizzle-orm";

import { blocks, matches, profiles } from "@/db/schema";
import { getDb } from "@/db";
import { ApiError } from "@/lib/server/api";

type Database = ReturnType<typeof getDb>;

export async function requireProfileByPublicId(
  db: Database,
  publicId: string,
) {
  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.publicId, publicId))
    .limit(1);
  if (!profile || !profile.onboardingComplete) {
    throw new ApiError(404, "profile_not_found", "Profile not found.");
  }
  return profile;
}

export async function requireParticipatingMatch(
  db: Database,
  matchId: string,
  userId: string,
) {
  const [match] = await db
    .select()
    .from(matches)
    .where(
      and(
        eq(matches.id, matchId),
        isNull(matches.endedAt),
        or(eq(matches.userAId, userId), eq(matches.userBId, userId)),
      ),
    )
    .limit(1);
  if (!match) {
    throw new ApiError(404, "match_not_found", "Match not found.");
  }
  return match;
}

export function otherParticipantId(
  match: typeof matches.$inferSelect,
  userId: string,
): string {
  return match.userAId === userId ? match.userBId : match.userAId;
}

export async function usersAreBlocked(
  db: Database,
  firstUserId: string,
  secondUserId: string,
): Promise<boolean> {
  const [block] = await db
    .select({ blockerId: blocks.blockerId })
    .from(blocks)
    .where(
      or(
        and(
          eq(blocks.blockerId, firstUserId),
          eq(blocks.blockedId, secondUserId),
        ),
        and(
          eq(blocks.blockerId, secondUserId),
          eq(blocks.blockedId, firstUserId),
        ),
      ),
    )
    .limit(1);
  return Boolean(block);
}

export async function requireMessagingAllowed(
  db: Database,
  firstUserId: string,
  secondUserId: string,
): Promise<void> {
  if (await usersAreBlocked(db, firstUserId, secondUserId)) {
    throw new ApiError(
      403,
      "messaging_unavailable",
      "Messaging is unavailable for this match.",
    );
  }
}

export function canonicalUserPair(
  firstUserId: string,
  secondUserId: string,
): [string, string] {
  return firstUserId < secondUserId
    ? [firstUserId, secondUserId]
    : [secondUserId, firstUserId];
}
