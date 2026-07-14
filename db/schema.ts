import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const GENDERS = ["woman", "man", "nonbinary", "other"] as const;
export const RESIDENCE_REGIONS = [
  "서울",
  "부산",
  "대구",
  "인천",
  "광주",
  "대전",
  "울산",
  "세종",
  "경기",
  "강원",
  "충북",
  "충남",
  "전북",
  "전남",
  "경북",
  "경남",
  "제주",
] as const;
export const SMOKING_OPTIONS = [
  "never",
  "sometimes",
  "often",
  "quitting",
] as const;
export const DRINKING_OPTIONS = ["never", "socially", "often"] as const;
export const RELIGION_OPTIONS = [
  "none",
  "christianity",
  "catholicism",
  "buddhism",
  "other",
  "prefer_not_to_say",
] as const;
export const RELATIONSHIP_GOALS = [
  "long_term",
  "marriage",
  "casual",
  "friendship",
  "not_sure",
] as const;
export const VISIBLE_PROFILE_FIELDS = [
  "age",
  "gender",
  "heightCm",
  "residence",
  "smoking",
  "drinking",
  "religion",
  "appearance",
  "bio",
  "interests",
  "relationshipGoal",
] as const;
export const REACTION_TYPES = ["like", "pass"] as const;
export const REPORT_REASONS = [
  "spam",
  "harassment",
  "impersonation",
  "inappropriate",
  "other",
] as const;

export type Gender = (typeof GENDERS)[number];
export type ResidenceRegion = (typeof RESIDENCE_REGIONS)[number];
export type SmokingOption = (typeof SMOKING_OPTIONS)[number];
export type DrinkingOption = (typeof DRINKING_OPTIONS)[number];
export type ReligionOption = (typeof RELIGION_OPTIONS)[number];
export type RelationshipGoal = (typeof RELATIONSHIP_GOALS)[number];
export type VisibleProfileField = (typeof VISIBLE_PROFILE_FIELDS)[number];
export type ReactionType = (typeof REACTION_TYPES)[number];
export type ReportReason = (typeof REPORT_REASONS)[number];

// Nickname is the app-facing identity and is always visible. These defaults
// expose only the core facts needed to evaluate a dating recommendation;
// lifestyle, belief, appearance, bio, and interests remain opt-in.
export const DEFAULT_VISIBLE_FIELDS: VisibleProfileField[] = [
  "age",
  "gender",
  "residence",
  "relationshipGoal",
];

export const profiles = sqliteTable(
  "profiles",
  {
    // One-way SIWC identity hash. API responses never expose this value.
    userId: text("user_id").primaryKey(),
    // Random API-facing reference keeps the identity hash private.
    publicId: text("public_id").notNull(),
    nickname: text("nickname").notNull(),
    birthYear: integer("birth_year").notNull(),
    gender: text("gender").$type<Gender>().notNull(),
    relationshipGoal: text("relationship_goal")
      .$type<RelationshipGoal>()
      .notNull(),
    heightCm: integer("height_cm").notNull(),
    residence: text("residence").$type<ResidenceRegion>().notNull(),
    smoking: text("smoking").$type<SmokingOption>().notNull(),
    drinking: text("drinking").$type<DrinkingOption>().notNull(),
    religion: text("religion").$type<ReligionOption>().notNull(),
    appearance: text("appearance").notNull(),
    styleTags: text("style_tags", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    bio: text("bio").notNull(),
    interests: text("interests", { mode: "json" })
      .$type<string[]>()
      .notNull(),
    visibleFields: text("visible_fields", { mode: "json" })
      .$type<VisibleProfileField[]>()
      .notNull(),
    onboardingComplete: integer("onboarding_complete", { mode: "boolean" })
      .notNull()
      .default(false),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    uniqueIndex("profiles_public_id_unique").on(table.publicId),
    index("profiles_discovery_idx").on(
      table.onboardingComplete,
      table.updatedAt,
    ),
    check(
      "profiles_birth_year_check",
      sql`${table.birthYear} >= 1900 AND ${table.birthYear} <= 2100`,
    ),
    check(
      "profiles_height_check",
      sql`${table.heightCm} >= 120 AND ${table.heightCm} <= 230`,
    ),
    check(
      "profiles_relationship_goal_check",
      sql`${table.relationshipGoal} IN ('long_term', 'marriage', 'casual', 'friendship', 'not_sure')`,
    ),
    check(
      "profiles_residence_check",
      sql`${table.residence} IN ('서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주')`,
    ),
  ],
);

export const preferences = sqliteTable("preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => profiles.userId, { onDelete: "cascade" }),
  preferredGenders: text("preferred_genders", { mode: "json" })
    .$type<Gender[]>()
    .notNull(),
  preferredRelationshipGoals: text("preferred_relationship_goals", {
    mode: "json",
  })
    .$type<RelationshipGoal[]>()
    .notNull(),
  minAge: integer("min_age").notNull(),
  maxAge: integer("max_age").notNull(),
  minHeightCm: integer("min_height_cm").notNull(),
  maxHeightCm: integer("max_height_cm").notNull(),
  preferredResidences: text("preferred_residences", { mode: "json" })
    .$type<ResidenceRegion[]>()
    .notNull(),
  preferredSmoking: text("preferred_smoking", { mode: "json" })
    .$type<SmokingOption[]>()
    .notNull(),
  preferredDrinking: text("preferred_drinking", { mode: "json" })
    .$type<DrinkingOption[]>()
    .notNull(),
  preferredReligions: text("preferred_religions", { mode: "json" })
    .$type<ReligionOption[]>()
    .notNull(),
  desiredAppearance: text("desired_appearance").notNull(),
  dealbreakers: text("dealbreakers").notNull(),
  updatedAt: integer("updated_at")
    .notNull()
    .default(sql`(unixepoch())`),
});

export const reactions = sqliteTable(
  "reactions",
  {
    id: text("id").primaryKey(),
    fromUserId: text("from_user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    toUserId: text("to_user_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    type: text("type").$type<ReactionType>().notNull(),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    uniqueIndex("reactions_pair_unique").on(
      table.fromUserId,
      table.toUserId,
    ),
    index("reactions_to_type_idx").on(table.toUserId, table.type),
    check("reactions_not_self_check", sql`${table.fromUserId} != ${table.toUserId}`),
    check("reactions_type_check", sql`${table.type} IN ('like', 'pass')`),
  ],
);

export const matches = sqliteTable(
  "matches",
  {
    id: text("id").primaryKey(),
    userAId: text("user_a_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    userBId: text("user_b_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
    lastMessageAt: integer("last_message_at"),
    endedAt: integer("ended_at"),
  },
  (table) => [
    uniqueIndex("matches_pair_unique").on(table.userAId, table.userBId),
    index("matches_user_a_idx").on(table.userAId, table.lastMessageAt),
    index("matches_user_b_idx").on(table.userBId, table.lastMessageAt),
    check("matches_canonical_pair_check", sql`${table.userAId} < ${table.userBId}`),
  ],
);

export const messages = sqliteTable(
  "messages",
  {
    id: text("id").primaryKey(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    senderId: text("sender_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
    readAt: integer("read_at"),
  },
  (table) => [
    index("messages_match_created_idx").on(table.matchId, table.createdAt),
    index("messages_sender_created_idx").on(table.senderId, table.createdAt),
  ],
);

export const blocks = sqliteTable(
  "blocks",
  {
    blockerId: text("blocker_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    blockedId: text("blocked_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    primaryKey({ columns: [table.blockerId, table.blockedId] }),
    index("blocks_blocked_idx").on(table.blockedId),
    check("blocks_not_self_check", sql`${table.blockerId} != ${table.blockedId}`),
  ],
);

export const reports = sqliteTable(
  "reports",
  {
    id: text("id").primaryKey(),
    reporterId: text("reporter_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    reportedId: text("reported_id")
      .notNull()
      .references(() => profiles.userId, { onDelete: "cascade" }),
    reason: text("reason").$type<ReportReason>().notNull(),
    details: text("details").notNull(),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => [
    index("reports_pair_created_idx").on(
      table.reporterId,
      table.reportedId,
      table.createdAt,
    ),
    index("reports_reported_created_idx").on(table.reportedId, table.createdAt),
    index("reports_reporter_created_idx").on(table.reporterId, table.createdAt),
    check("reports_not_self_check", sql`${table.reporterId} != ${table.reportedId}`),
    check(
      "reports_reason_check",
      sql`${table.reason} IN ('spam', 'harassment', 'impersonation', 'inappropriate', 'other')`,
    ),
  ],
);
