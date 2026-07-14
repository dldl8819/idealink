import { and, eq, isNull, or, sql } from "drizzle-orm";

import { getDb } from "@/db";
import {
  blocks,
  matches,
  profiles,
  reactions,
  reports,
  REPORT_REASONS,
} from "@/db/schema";
import { ApiError, apiJson, withApi } from "@/lib/server/api";
import { requireApiUserId } from "@/lib/server/auth";
import { requireProfileByPublicId } from "@/lib/server/match-access";
import {
  enumValue,
  optionalBoolean,
  optionalString,
  readJsonObject,
  uuidValue,
} from "@/lib/server/validation";

export const dynamic = "force-dynamic";

const SAFETY_ACTIONS = ["block", "unblock", "report"] as const;

export async function POST(request: Request): Promise<Response> {
  return withApi(async () => {
    const userId = await requireApiUserId();
    const body = await readJsonObject(request);
    const action = enumValue(body, "action", SAFETY_ACTIONS);
    const targetProfileId = uuidValue(body, "targetProfileId");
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
      throw new ApiError(400, "invalid_request", "This action is not allowed.");
    }

    if (action === "unblock") {
      await db
        .delete(blocks)
        .where(
          and(eq(blocks.blockerId, userId), eq(blocks.blockedId, target.userId)),
        );
      return apiJson({ blocked: false });
    }

    const now = Math.floor(Date.now() / 1_000);
    const activeMatchCondition = and(
      isNull(matches.endedAt),
      or(
        and(
          eq(matches.userAId, userId),
          eq(matches.userBId, target.userId),
        ),
        and(
          eq(matches.userAId, target.userId),
          eq(matches.userBId, userId),
        ),
      ),
    );
    const pairReactionCondition = or(
      and(
        eq(reactions.fromUserId, userId),
        eq(reactions.toUserId, target.userId),
      ),
      and(
        eq(reactions.fromUserId, target.userId),
        eq(reactions.toUserId, userId),
      ),
    );
    const blockStatement = db
      .insert(blocks)
      .values({ blockerId: userId, blockedId: target.userId, createdAt: now })
      .onConflictDoNothing({ target: [blocks.blockerId, blocks.blockedId] });
    if (action === "block") {
      await db.batch([
        blockStatement,
        db.delete(reactions).where(pairReactionCondition),
        db
          .update(matches)
          .set({ endedAt: now })
          .where(activeMatchCondition),
      ]);
      return apiJson({ blocked: true });
    }

    const reason = enumValue(body, "reason", REPORT_REASONS);
    const details = optionalString(body, "details", 1_000);
    const alsoBlock = optionalBoolean(body, "alsoBlock", true);
    const reportId = crypto.randomUUID();
    const reportStatement = db
      .insert(reports)
      .select(sql`
        SELECT ${reportId}, ${userId}, ${target.userId}, ${reason}, ${details}, ${now}
        WHERE NOT EXISTS (
          SELECT 1 FROM ${reports}
          WHERE ${reports.reporterId} = ${userId}
            AND ${reports.reportedId} = ${target.userId}
            AND ${reports.createdAt} > ${now - 300}
        )
      `)
      .returning({ id: reports.id });
    let insertedReports: { id: string }[];
    if (alsoBlock) {
      [insertedReports] = await db.batch([
        reportStatement,
        blockStatement,
        db.delete(reactions).where(pairReactionCondition),
        db
          .update(matches)
          .set({ endedAt: now })
          .where(activeMatchCondition),
      ]);
    } else {
      insertedReports = await reportStatement;
    }
    if (insertedReports.length === 0) {
      if (alsoBlock) {
        return apiJson({ reported: true, blocked: true, duplicate: true });
      }
      throw new ApiError(
        409,
        "report_already_submitted",
        "A report for this profile has already been submitted.",
      );
    }

    return apiJson(
      { reported: true, blocked: alsoBlock, duplicate: false },
      { status: 201 },
    );
  });
}
