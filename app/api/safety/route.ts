import { and, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { blocks, profiles, reports, REPORT_REASONS } from "@/db/schema";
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
    const blockStatement = db
      .insert(blocks)
      .values({ blockerId: userId, blockedId: target.userId, createdAt: now })
      .onConflictDoNothing({ target: [blocks.blockerId, blocks.blockedId] });
    if (action === "block") {
      await blockStatement;
      return apiJson({ blocked: true });
    }

    const reason = enumValue(body, "reason", REPORT_REASONS);
    const details = optionalString(body, "details", 1_000);
    const alsoBlock = optionalBoolean(body, "alsoBlock", true);
    const reportStatement = db.insert(reports).values({
      id: crypto.randomUUID(),
      reporterId: userId,
      reportedId: target.userId,
      reason,
      details,
      createdAt: now,
    });
    if (alsoBlock) {
      await db.batch([reportStatement, blockStatement]);
    } else {
      await reportStatement;
    }

    return apiJson({ reported: true, blocked: alsoBlock }, { status: 201 });
  });
}
