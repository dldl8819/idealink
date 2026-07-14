import { and, desc, eq, isNull, lt, ne, or, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { blocks, matches, messages } from "@/db/schema";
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

const MESSAGE_LIMIT_PER_MINUTE = 20;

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
    const messageStatement = db
      .insert(messages)
      .select(sql`
        SELECT ${id}, ${matchId}, ${userId}, ${messageBody}, ${now}, NULL
        WHERE (
          SELECT COUNT(*) FROM ${messages}
          WHERE ${messages.senderId} = ${userId}
            AND ${messages.createdAt} > ${now - 60}
        ) < ${MESSAGE_LIMIT_PER_MINUTE}
        AND EXISTS (
          SELECT 1 FROM ${matches}
          WHERE ${matches.id} = ${matchId}
            AND ${matches.endedAt} IS NULL
            AND (
              ${matches.userAId} = ${userId}
              OR ${matches.userBId} = ${userId}
            )
        )
        AND NOT EXISTS (
          SELECT 1 FROM ${blocks}
          WHERE (
            ${blocks.blockerId} = ${userId}
            AND ${blocks.blockedId} = ${partnerId}
          ) OR (
            ${blocks.blockerId} = ${partnerId}
            AND ${blocks.blockedId} = ${userId}
          )
        )
      `)
      .returning({ id: messages.id });
    const [insertedMessages] = await db.batch([
      messageStatement,
      db
        .update(matches)
        .set({ lastMessageAt: now })
        .where(
          and(
            eq(matches.id, matchId),
            isNull(matches.endedAt),
            sql`EXISTS (SELECT 1 FROM ${messages} WHERE ${messages.id} = ${id})`,
          ),
        ),
    ]);
    if (insertedMessages.length === 0) {
      const currentMatch = await requireParticipatingMatch(db, matchId, userId);
      await requireMessagingAllowed(
        db,
        userId,
        otherParticipantId(currentMatch, userId),
      );
      throw new ApiError(
        429,
        "message_rate_limited",
        "Please wait before sending more messages.",
        { "retry-after": "60" },
      );
    }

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
