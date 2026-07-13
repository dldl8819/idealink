import { and, desc, eq, isNull, lt, ne, or } from "drizzle-orm";

import { getDb } from "@/db";
import { matches, messages } from "@/db/schema";
import { ApiError, apiJson, withApi } from "@/lib/server/api";
import { requireApiUserId } from "@/lib/server/auth";
import {
  otherParticipantId,
  requireMessagingAllowed,
  requireParticipatingMatch,
} from "@/lib/server/match-access";
import {
  readJsonObject,
  requiredString,
  uuidQueryValue,
  uuidValue,
} from "@/lib/server/validation";

export const dynamic = "force-dynamic";

function parseLimit(value: string | null): number {
  if (value === null) return 50;
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new ApiError(400, "invalid_request", "limit must be from 1 to 50.");
  }
  return limit;
}

type MessageCursor = { createdAt: number; id: string };

function parseBefore(value: string | null): MessageCursor | null {
  if (value === null) return null;
  const separator = value.indexOf(":");
  if (separator < 1) {
    throw new ApiError(400, "invalid_request", "before is invalid.");
  }
  const createdAt = Number(value.slice(0, separator));
  const id = uuidQueryValue(value.slice(separator + 1), "before");
  if (!Number.isInteger(createdAt) || createdAt < 0) {
    throw new ApiError(400, "invalid_request", "before is invalid.");
  }
  return { createdAt, id };
}

export async function GET(request: Request): Promise<Response> {
  return withApi(async () => {
    const userId = await requireApiUserId();
    const url = new URL(request.url);
    const matchId = uuidQueryValue(url.searchParams.get("matchId"), "matchId");
    const limit = parseLimit(url.searchParams.get("limit"));
    const before = parseBefore(url.searchParams.get("before"));
    const db = getDb();
    const match = await requireParticipatingMatch(db, matchId, userId);
    const partnerId = otherParticipantId(match, userId);
    await requireMessagingAllowed(db, userId, partnerId);

    const rows = await db
      .select()
      .from(messages)
      .where(
        before === null
          ? eq(messages.matchId, matchId)
          : and(
              eq(messages.matchId, matchId),
              or(
                lt(messages.createdAt, before.createdAt),
                and(
                  eq(messages.createdAt, before.createdAt),
                  lt(messages.id, before.id),
                ),
              ),
            ),
      )
      .orderBy(desc(messages.createdAt), desc(messages.id))
      .limit(limit);
    const oldestMessage = rows.at(-1);
    const nextBefore =
      rows.length === limit && oldestMessage
        ? `${oldestMessage.createdAt}:${oldestMessage.id}`
        : null;
    const now = Math.floor(Date.now() / 1_000);
    await db
      .update(messages)
      .set({ readAt: now })
      .where(
        and(
          eq(messages.matchId, matchId),
          ne(messages.senderId, userId),
          isNull(messages.readAt),
        ),
      );

    return apiJson({
      messages: [...rows].reverse().map((message) => ({
        id: message.id,
        body: message.body,
        isMine: message.senderId === userId,
        createdAt: message.createdAt,
        readAt: message.readAt,
      })),
      nextBefore,
    });
  });
}

export async function POST(request: Request): Promise<Response> {
  return withApi(async () => {
    const userId = await requireApiUserId();
    const body = await readJsonObject(request);
    const matchId = uuidValue(body, "matchId");
    const messageBody = requiredString(body, "body", 1, 2_000);
    const db = getDb();
    const match = await requireParticipatingMatch(db, matchId, userId);
    const partnerId = otherParticipantId(match, userId);
    await requireMessagingAllowed(db, userId, partnerId);

    const now = Math.floor(Date.now() / 1_000);
    const id = crypto.randomUUID();
    await db.batch([
      db.insert(messages).values({
        id,
        matchId,
        senderId: userId,
        body: messageBody,
        createdAt: now,
      }),
      db
        .update(matches)
        .set({ lastMessageAt: now })
        .where(eq(matches.id, matchId)),
    ]);

    return apiJson(
      {
        message: {
          id,
          body: messageBody,
          isMine: true,
          createdAt: now,
          readAt: null,
        },
      },
      { status: 201 },
    );
  });
}
