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
