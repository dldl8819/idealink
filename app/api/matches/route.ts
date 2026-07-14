import { and, desc, eq, inArray, isNull, or } from "drizzle-orm";

import { getDb } from "@/db";
import { blocks, matches, profiles } from "@/db/schema";
import { apiJson, withApi } from "@/lib/server/api";
import { requireApiUserId } from "@/lib/server/auth";
import { otherParticipantId } from "@/lib/server/match-access";
import { toPublicProfile } from "@/lib/server/profile";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  return withApi(async () => {
    const userId = await requireApiUserId();
    const db = getDb();
    const matchRows = await db
      .select()
      .from(matches)
      .where(
        and(
          isNull(matches.endedAt),
          or(eq(matches.userAId, userId), eq(matches.userBId, userId)),
        ),
      )
      .orderBy(desc(matches.lastMessageAt), desc(matches.createdAt))
      // Bounds the partner profile IN query below D1's variable limit.
      .limit(50);
    if (matchRows.length === 0) {
      return apiJson({ matches: [] });
    }

    const partnerIds = matchRows.map((match) => otherParticipantId(match, userId));
    const [partnerProfiles, blockRows] = await Promise.all([
      db.select().from(profiles).where(inArray(profiles.userId, partnerIds)),
      db
        .select({ blockerId: blocks.blockerId, blockedId: blocks.blockedId })
        .from(blocks)
        .where(or(eq(blocks.blockerId, userId), eq(blocks.blockedId, userId))),
    ]);
    const profileById = new Map(
      partnerProfiles.map((profile) => [profile.userId, profile]),
    );
    const blockedIds = new Set(
      blockRows.map((block) =>
        block.blockerId === userId ? block.blockedId : block.blockerId,
      ),
    );

    return apiJson({
      matches: matchRows.flatMap((match) => {
        const partnerId = otherParticipantId(match, userId);
        const partner = profileById.get(partnerId);
        if (!partner || blockedIds.has(partnerId)) return [];
        return [
          {
            id: match.id,
            partner: toPublicProfile(partner),
            createdAt: match.createdAt,
            lastMessageAt: match.lastMessageAt,
          },
        ];
      }),
    });
  });
}
