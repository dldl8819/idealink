import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const readSource = (relativePath) =>
  readFile(new URL(`../${relativePath}`, import.meta.url), "utf8");

const [
  appSource,
  layoutSource,
  authSource,
  validationSource,
  profileSource,
  matchAccessSource,
  schemaSource,
  discoverRouteSource,
  matchesRouteSource,
  reactionsRouteSource,
  meRouteSource,
  messagesRouteSource,
  safetyRouteSource,
] = await Promise.all([
  readSource("app/IdeaLinkApp.tsx"),
  readSource("app/layout.tsx"),
  readSource("lib/server/auth.ts"),
  readSource("lib/server/validation.ts"),
  readSource("lib/server/profile.ts"),
  readSource("lib/server/match-access.ts"),
  readSource("db/schema.ts"),
  readSource("app/api/discover/route.ts"),
  readSource("app/api/matches/route.ts"),
  readSource("app/api/reactions/route.ts"),
  readSource("app/api/me/route.ts"),
  readSource("app/api/messages/route.ts"),
  readSource("app/api/safety/route.ts"),
]);

const {
  DRINKING_STATUSES,
  IMPORTANCE_LEVELS,
  MATCH_CRITERIA,
  PUBLIC_PROFILE_FIELDS,
  RELATIONSHIP_GOALS,
  RELIGIONS,
  SMOKING_STATUSES,
  calculateMutualMatch,
  harmonicMean,
  rankMatches,
  scorePreferences,
} = await import("../lib/matching.ts");

const ignoredImportance = Object.fromEntries(
  MATCH_CRITERIA.map((criterion) => [criterion, IMPORTANCE_LEVELS[0]]),
);
const normalImportance = IMPORTANCE_LEVELS[1];
const highImportance = IMPORTANCE_LEVELS.at(-2);
const requiredImportance = IMPORTANCE_LEVELS.at(-1);

function preferences(overrides = {}) {
  return {
    ageRange: null,
    heightRangeCm: null,
    regions: [],
    smoking: [],
    drinking: [],
    religions: [],
    relationshipGoals: [],
    styleTags: [],
    interests: [],
    importance: { ...ignoredImportance },
    ...overrides,
    importance: {
      ...ignoredImportance,
      ...(overrides.importance ?? {}),
    },
  };
}

function profile(overrides = {}) {
  return {
    alias: "fixture-profile",
    age: 30,
    heightCm: 170,
    region: "fixture-region",
    smoking: SMOKING_STATUSES[0],
    drinking: DRINKING_STATUSES[0],
    religion: RELIGIONS[0],
    relationshipGoal: RELATIONSHIP_GOALS[0],
    introduction: "fixture introduction",
    styleTags: [],
    interests: [],
    publicFields: [...PUBLIC_PROFILE_FIELDS],
    portrait: { accent: "#111111", soft: "#eeeeee", mark: "F" },
    preferences: preferences(),
    ...overrides,
  };
}

function sourceBetween(source, startPattern, endPattern) {
  const start = source.search(startPattern);
  assert.notEqual(start, -1, `Missing source boundary: ${startPattern}`);
  const rest = source.slice(start);
  const relativeEnd = rest.slice(1).search(endPattern);
  assert.notEqual(relativeEnd, -1, `Missing source boundary: ${endPattern}`);
  return rest.slice(0, relativeEnd + 1);
}

test("keeps the IdeaLink product shell and generated social image metadata", () => {
  assert.match(appSource, /IdeaLink/);
  assert.match(layoutSource, /IdeaLink/);
  assert.match(layoutSource, /og\.png/);
  assert.doesNotMatch(appSource, /codex-preview|react-loading-skeleton/);
});

test("clamps every finite mutual score to the zero-to-one-hundred boundary", () => {
  assert.equal(harmonicMean(-20, 100), 0);
  assert.equal(harmonicMean(100, 50), 67);
  assert.equal(harmonicMean(250, 100), 100);

  const agePreference = preferences({
    ageRange: { min: 28, max: 32 },
    importance: { age: normalImportance },
  });
  assert.equal(scorePreferences(agePreference, profile({ age: 30 })).score, 100);
  assert.equal(scorePreferences(agePreference, profile({ age: 90 })).score, 0);

  for (const left of [-20, 0, 1, 50, 100, 250]) {
    for (const right of [-20, 0, 1, 50, 100, 250]) {
      const score = harmonicMean(left, right);
      assert.ok(Number.isInteger(score));
      assert.ok(score >= 0 && score <= 100);
    }
  }
});

test("filters a candidate when either side misses a required criterion", () => {
  const viewer = profile({
    alias: "viewer-fixture",
    region: "viewer-region",
    preferences: preferences({
      regions: ["accepted-region"],
      importance: { region: requiredImportance },
    }),
  });
  const rejectedByViewer = profile({
    alias: "rejected-by-viewer",
    region: "different-region",
    preferences: preferences({
      regions: ["viewer-region"],
      importance: { region: requiredImportance },
    }),
  });
  const rejectedByCandidate = profile({
    alias: "rejected-by-candidate",
    region: "accepted-region",
    preferences: preferences({
      regions: ["different-viewer-region"],
      importance: { region: requiredImportance },
    }),
  });
  const eligible = profile({
    alias: "eligible-fixture",
    region: "accepted-region",
    preferences: preferences({
      regions: ["viewer-region"],
      importance: { region: requiredImportance },
    }),
  });

  const viewerRejection = calculateMutualMatch(viewer, rejectedByViewer);
  assert.deepEqual(viewerRejection.userSatisfaction.requiredMismatches, [
    "region",
  ]);
  assert.equal(viewerRejection.userSatisfaction.score, 0);

  const candidateRejection = calculateMutualMatch(viewer, rejectedByCandidate);
  assert.deepEqual(candidateRejection.candidateSatisfaction.requiredMismatches, [
    "region",
  ]);
  assert.equal(candidateRejection.candidateSatisfaction.score, 0);

  const ranked = rankMatches(
    viewer,
    [rejectedByViewer, rejectedByCandidate, eligible],
    10,
  );
  assert.deepEqual(
    ranked.map((result) => result.candidate.alias),
    ["eligible-fixture"],
  );
});

test("uses only mutually public fields in recommendation reasons", () => {
  const sharedInterest = "shared-interest-marker";
  const interestPreference = preferences({
    interests: [sharedInterest],
    importance: { interests: highImportance },
  });
  const viewer = profile({
    alias: "public-viewer",
    interests: [sharedInterest],
    publicFields: ["interests"],
    preferences: interestPreference,
  });
  const publicCandidate = profile({
    alias: "public-candidate",
    interests: [sharedInterest],
    publicFields: ["interests"],
    preferences: interestPreference,
  });
  const privateCandidate = profile({
    alias: "private-candidate",
    interests: [sharedInterest],
    publicFields: [],
    preferences: interestPreference,
  });

  const publicResult = calculateMutualMatch(viewer, publicCandidate);
  assert.match(publicResult.recommendationReasons.join(" "), /shared-interest-marker/);

  const oneSidedPrivateResult = calculateMutualMatch(viewer, privateCandidate);
  assert.doesNotMatch(
    oneSidedPrivateResult.recommendationReasons.join(" "),
    /shared-interest-marker/,
  );
  assert.equal(oneSidedPrivateResult.recommendationReasons.length, 1);
  assert.deepEqual(oneSidedPrivateResult.considerations, []);
});

test("does not create mismatch considerations from one-sided private fields", () => {
  const mismatchPreference = preferences({
    interests: ["preferred-interest-marker"],
    importance: { interests: highImportance },
  });
  const viewer = profile({
    alias: "consideration-viewer",
    interests: ["viewer-interest-marker"],
    publicFields: ["interests"],
    preferences: mismatchPreference,
  });
  const publicCandidate = profile({
    alias: "consideration-public-candidate",
    interests: ["candidate-interest-marker"],
    publicFields: ["interests"],
    preferences: mismatchPreference,
  });
  const privateCandidate = profile({
    ...publicCandidate,
    alias: "consideration-private-candidate",
    publicFields: [],
  });

  assert.equal(
    calculateMutualMatch(viewer, publicCandidate).considerations.length,
    1,
  );
  assert.deepEqual(
    calculateMutualMatch(viewer, privateCandidate).considerations,
    [],
  );
});

test("derives the internal identity only with a runtime HMAC secret", () => {
  assert.match(authSource, /IDENTITY_HMAC_KEY/);
  assert.match(authSource, /hmacSecret\.length\s*<\s*32/);
  assert.match(authSource, /name:\s*"HMAC"/);
  assert.match(authSource, /hash:\s*"SHA-256"/);
  assert.match(authSource, /crypto\.subtle\.sign\("HMAC"/);
  assert.doesNotMatch(authSource, /return\s+normalizedEmail/);
  assert.doesNotMatch(authSource, /console\./);
});

test("keeps birth year out of every public partner response", () => {
  const publicProfileMapper = sourceBetween(
    profileSource,
    /export function toPublicProfile/,
    /export function toOwnProfile/,
  );

  assert.match(publicProfileMapper, /id:\s*profile\.publicId/);
  assert.match(publicProfileMapper, /ageFromBirthYear\(profile\.birthYear\)/);
  assert.doesNotMatch(publicProfileMapper, /\bbirthYear\s*:/);
  for (const routeSource of [
    discoverRouteSource,
    matchesRouteSource,
    reactionsRouteSource,
  ]) {
    assert.match(routeSource, /toPublicProfile\(/);
  }

  const defaultVisibility = sourceBetween(
    schemaSource,
    /export const DEFAULT_VISIBLE_FIELDS/,
    /export const profiles/,
  );
  assert.doesNotMatch(
    defaultVisibility,
    /"(?:heightCm|smoking|drinking|religion|appearance|bio|interests)"/,
  );
});

test("requires JSON media types before every mutating API body is parsed", () => {
  const jsonReader = sourceBetween(
    validationSource,
    /export async function readJsonObject/,
    /export function objectValue/,
  );
  assert.match(jsonReader, /headers\.get\("content-type"\)/);
  assert.match(jsonReader, /mediaType\s*!==\s*"application\/json"/);
  assert.match(jsonReader, /new ApiError\(\s*415/);

  for (const routeSource of [
    meRouteSource,
    reactionsRouteSource,
    messagesRouteSource,
    safetyRouteSource,
  ]) {
    assert.match(routeSource, /readJsonObject\(request\)/);
  }
});

test("requires an explicit adult confirmation at the server boundary", () => {
  const onboardingParser = sourceBetween(
    profileSource,
    /export function profileAndPreferencesFromBody/,
    /type ProfileRow/,
  );

  assert.match(onboardingParser, /body\.adultConfirmed\s*!==\s*true/);
  assert.match(onboardingParser, /adult_confirmation_required/);
  assert.match(meRouteSource, /profileAndPreferencesFromBody\(await readJsonObject\(request\)\)/);
  assert.match(
    appSource,
    /body:\s*JSON\.stringify\(\{[\s\S]*?adultConfirmed:\s*true[\s\S]*?\}\)/,
  );
  assert.match(appSource, /19세 이상 자기확인/);
});

test("stores style tags independently and returns them through profile mappers", () => {
  const profileSchema = sourceBetween(
    schemaSource,
    /export const profiles = sqliteTable/,
    /export const preferences = sqliteTable/,
  );
  const inputParser = sourceBetween(
    profileSource,
    /export function parseProfileInput/,
    /export function parsePreferenceInput/,
  );
  const publicMapper = sourceBetween(
    profileSource,
    /export function toPublicProfile/,
    /export function toOwnProfile/,
  );
  const ownMapper = sourceBetween(
    profileSource,
    /export function toOwnProfile/,
    /export function toPreferenceResponse/,
  );

  assert.match(profileSchema, /appearance:\s*text\("appearance"\)/);
  assert.match(
    profileSchema,
    /styleTags:\s*text\("style_tags",\s*\{\s*mode:\s*"json"\s*\}\)/,
  );
  assert.match(
    profileSchema,
    /styleTags:[\s\S]*?\.default\(sql`'\[\]'`\)/,
  );
  assert.match(inputParser, /styleTags:[\s\S]*stringArray\(input,\s*"styleTags"/);
  assert.match(publicMapper, /styleTags:\s*visible\.has\("appearance"\)\s*\?\s*profile\.styleTags\s*:\s*null/);
  assert.match(ownMapper, /styleTags:\s*profile\.styleTags/);
  assert.match(meRouteSource, /profile:\s*payload\.profile/);
});

test("limits match lists and messaging to active matches", () => {
  const matchGuard = sourceBetween(
    matchAccessSource,
    /export async function requireParticipatingMatch/,
    /export function otherParticipantId/,
  );

  assert.match(matchGuard, /eq\(matches\.id,\s*matchId\)/);
  assert.match(matchGuard, /isNull\(matches\.endedAt\)/);
  assert.match(matchesRouteSource, /isNull\(matches\.endedAt\)/);
  assert.match(messagesRouteSource, /requireParticipatingMatch\(db,\s*matchId,\s*userId\)/);
  assert.match(messagesRouteSource, /\$\{matches\.endedAt\}\s+IS NULL/);
});

test("ends matches and clears stale reactions on block without unblock revival", () => {
  const nonLikeReaction = sourceBetween(
    reactionsRouteSource,
    /if \(type !== "like"\)/,
    /const newMatchId/,
  );
  const unblockAction = sourceBetween(
    safetyRouteSource,
    /if \(action === "unblock"\)/,
    /const now/,
  );
  const blockAction = sourceBetween(
    safetyRouteSource,
    /if \(action === "block"\)/,
    /const reason/,
  );

  assert.match(nonLikeReaction, /set\(\{\s*endedAt:\s*now\s*\}\)/);
  assert.match(nonLikeReaction, /isNull\(matches\.endedAt\)/);
  assert.match(blockAction, /set\(\{\s*endedAt:\s*now\s*\}\)/);
  assert.match(blockAction, /delete\(reactions\)\.where\(pairReactionCondition\)/);
  assert.doesNotMatch(unblockAction, /matches|endedAt/);
  assert.doesNotMatch(unblockAction, /reactions/);
  assert.match(
    reactionsRouteSource,
    /\.insert\(reactions\)\s*\.select\(sql`[\s\S]*WHERE NOT EXISTS \([\s\S]*FROM \$\{blocks\}/,
  );
});

test("enforces the message rate limit in the insert and returns retry guidance", () => {
  const postHandler = messagesRouteSource.slice(
    messagesRouteSource.search(/export async function POST/),
  );

  assert.match(messagesRouteSource, /MESSAGE_LIMIT_PER_MINUTE\s*=\s*\d+/);
  assert.match(
    postHandler,
    /\.insert\(messages\)\s*\.select\(sql`[\s\S]*SELECT COUNT\(\*\) FROM \$\{messages\}[\s\S]*\$\{messages\.createdAt\}\s*>\s*\$\{now\s*-\s*60\}/,
  );
  assert.match(postHandler, /429,\s*"message_rate_limited"/);
  assert.match(postHandler, /"retry-after":\s*"\d+"/);
});

test("deduplicates recent reports while always applying requested blocking", () => {
  const reportsStart = schemaSource.search(/export const reports = sqliteTable/);
  assert.notEqual(reportsStart, -1, "Missing reports schema");
  const reportsSchema = schemaSource.slice(reportsStart);

  assert.doesNotMatch(reportsSchema, /reports_pair_unique/);
  assert.match(
    reportsSchema,
    /index\("reports_pair_created_idx"\)\.on\(\s*table\.reporterId,\s*table\.reportedId,\s*table\.createdAt/,
  );
  assert.match(
    safetyRouteSource,
    /\.insert\(reports\)\s*\.select\(sql`[\s\S]*WHERE NOT EXISTS \([\s\S]*\$\{reports\.createdAt\}\s*>\s*\$\{now\s*-\s*300\}/,
  );
  assert.match(
    safetyRouteSource,
    /if \(alsoBlock\) \{[\s\S]*blockStatement,[\s\S]*delete\(reactions\)\.where\(pairReactionCondition\)[\s\S]*set\(\{ endedAt: now \}\)/,
  );
  assert.match(safetyRouteSource, /duplicate:\s*true/);
  assert.match(safetyRouteSource, /report_already_submitted/);
});

test("isolates chat state and stale responses when switching rooms", () => {
  const messageLoader = sourceBetween(
    appSource,
    /const loadMessages = useCallback/,
    /useEffect\(\(\) => \{\s*if \(!signedIn \|\| !activeChat/,
  );
  const chatSelector = sourceBetween(
    appSource,
    /const selectChat = \(entry: ChatEntry\)/,
    /const openChat/,
  );
  const messageSender = sourceBetween(
    appSource,
    /const sendMessage = async/,
    /const toggleCollectionValue/,
  );

  assert.match(messageLoader, /messageRequestRef\.current\s*!==\s*requestId/);
  assert.match(messageLoader, /activeMatchIdRef\.current\s*!==\s*matchId/);
  assert.match(chatSelector, /messageRequestRef\.current\s*\+=\s*1/);
  assert.match(chatSelector, /activeMatchIdRef\.current\s*=\s*entry\.matchId/);
  assert.match(chatSelector, /setMessages\([^;]+\);[\s\S]*setMessageDraft\(""\)/);
  assert.match(messageSender, /const targetMatchId = activeMatchId/);
  assert.match(messageSender, /activeMatchIdRef\.current\s*===\s*targetMatchId/);
});

test("hides the unimplemented likes experience for signed-in users", () => {
  assert.match(appSource, /!signedIn\s*&&\s*section\s*===\s*"likes"/);
  assert.match(
    appSource,
    /NAV_ITEMS\.filter\(\(item\)\s*=>\s*!signedIn\s*\|\|\s*item\.id\s*!==\s*"likes"\)/,
  );
});

test("keeps profile, preference, database, and UI height bounds at 120 to 230", () => {
  assert.match(
    profileSource,
    /heightCm:\s*integerValue\(input,\s*"heightCm",\s*120,\s*230\)/,
  );
  assert.match(
    profileSource,
    /minHeightCm\s*=\s*integerValue\(input,\s*"minHeightCm",\s*120,\s*230\)/,
  );
  assert.match(
    profileSource,
    /maxHeightCm\s*=\s*integerValue\(input,\s*"maxHeightCm",\s*120,\s*230\)/,
  );
  assert.match(
    schemaSource,
    /heightCm\}\s*>=\s*120\s+AND\s+\$\{table\.heightCm\}\s*<=\s*230/,
  );
  assert.match(appSource, /type="range"\s+min="120"\s+max="230"/);
  assert.ok(
    [...appSource.matchAll(/type="number"\s+min="120"\s+max="230"/g)].length >= 2,
  );
});
