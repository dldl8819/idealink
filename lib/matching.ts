/**
 * Matching inputs must be self-reported by the profile owner.
 * This module never infers appearance, attractiveness, identity, or protected traits.
 */

export const SMOKING_STATUSES = ["비흡연", "가끔 흡연", "흡연"] as const;
export type SmokingStatus = (typeof SMOKING_STATUSES)[number];

export const DRINKING_STATUSES = ["하지 않음", "가끔", "즐김"] as const;
export type DrinkingStatus = (typeof DRINKING_STATUSES)[number];

export const RELIGIONS = [
  "무교",
  "개신교",
  "천주교",
  "불교",
  "기타",
  "비공개",
] as const;
export type Religion = (typeof RELIGIONS)[number];

export const RELATIONSHIP_GOALS = [
  "진지한 만남",
  "천천히 알아가기",
  "결혼을 전제로",
  "친구부터",
] as const;
export type RelationshipGoal = (typeof RELATIONSHIP_GOALS)[number];

export const IMPORTANCE_LEVELS = [
  "관심 없음",
  "낮음",
  "보통",
  "높음",
  "필수",
] as const;
export type ImportanceLevel = (typeof IMPORTANCE_LEVELS)[number];

export const MATCH_CRITERIA = [
  "age",
  "height",
  "region",
  "smoking",
  "drinking",
  "religion",
  "relationshipGoal",
  "styleTags",
  "interests",
] as const;
export type MatchCriterion = (typeof MATCH_CRITERIA)[number];

export const PUBLIC_PROFILE_FIELDS = [
  "age",
  "height",
  "region",
  "smoking",
  "drinking",
  "religion",
  "relationshipGoal",
  "introduction",
  "styleTags",
  "interests",
] as const;
export type PublicProfileField = (typeof PUBLIC_PROFILE_FIELDS)[number];

export interface NumericRange {
  readonly min: number;
  readonly max: number;
}

export type PreferenceImportance = Readonly<
  Record<MatchCriterion, ImportanceLevel>
>;

export interface MatchPreferences {
  readonly ageRange: NumericRange | null;
  readonly heightRangeCm: NumericRange | null;
  readonly regions: readonly string[];
  readonly smoking: readonly SmokingStatus[];
  readonly drinking: readonly DrinkingStatus[];
  readonly religions: readonly Religion[];
  readonly relationshipGoals: readonly RelationshipGoal[];
  readonly styleTags: readonly string[];
  readonly interests: readonly string[];
  readonly importance: PreferenceImportance;
}

/** A CSS-only, non-identifying portrait placeholder. */
export interface PortraitTheme {
  readonly accent: string;
  readonly soft: string;
  readonly mark: string;
}

export interface CandidateProfile {
  /** A fictional or user-chosen alias. Do not place a real name or account ID here. */
  readonly alias: string;
  readonly age: number;
  readonly heightCm: number;
  /** Broad area only, such as a city or province. Never store an exact address. */
  readonly region: string;
  readonly smoking: SmokingStatus;
  readonly drinking: DrinkingStatus;
  /** Self-reported only. */
  readonly religion: Religion;
  readonly relationshipGoal: RelationshipGoal;
  readonly introduction: string;
  /** Style words selected by the profile owner, never model-inferred. */
  readonly styleTags: readonly string[];
  readonly interests: readonly string[];
  readonly publicFields: readonly PublicProfileField[];
  readonly portrait: PortraitTheme;
  readonly preferences: MatchPreferences;
}

export interface CriterionAssessment {
  readonly criterion: MatchCriterion;
  readonly label: string;
  readonly importance: ImportanceLevel;
  readonly weight: number;
  readonly score: number;
  readonly matched: boolean;
  readonly visibility: "public" | "private";
  readonly reason: string;
}

export interface DirectionalSatisfaction {
  readonly score: number;
  readonly assessments: readonly CriterionAssessment[];
  readonly requiredMismatches: readonly MatchCriterion[];
}

export interface MatchExplanation {
  readonly method: "harmonic-mean";
  readonly formula: "2 × A × B ÷ (A + B)";
  readonly userToCandidate: number;
  readonly candidateToUser: number;
  readonly note: string;
}

export interface MatchResult {
  readonly candidate: CandidateProfile;
  readonly score: number;
  readonly userSatisfaction: DirectionalSatisfaction;
  readonly candidateSatisfaction: DirectionalSatisfaction;
  readonly recommendationReasons: readonly string[];
  readonly considerations: readonly string[];
  readonly explanation: MatchExplanation;
}

const IMPORTANCE_WEIGHTS: Readonly<Record<ImportanceLevel, number>> = {
  "관심 없음": 0,
  낮음: 1,
  보통: 2,
  높음: 3,
  필수: 5,
};

const CRITERION_LABELS: Readonly<Record<MatchCriterion, string>> = {
  age: "연령",
  height: "키",
  region: "거주 지역",
  smoking: "흡연",
  drinking: "음주",
  religion: "종교",
  relationshipGoal: "관계 목적",
  styleTags: "스타일",
  interests: "관심사",
};

const CRITERION_PUBLIC_FIELD: Readonly<
  Record<MatchCriterion, PublicProfileField>
> = {
  age: "age",
  height: "height",
  region: "region",
  smoking: "smoking",
  drinking: "drinking",
  religion: "religion",
  relationshipGoal: "relationshipGoal",
  styleTags: "styleTags",
  interests: "interests",
};

const MATCH_REASON: Readonly<Record<MatchCriterion, string>> = {
  age: "상대의 연령이 설정한 선호 범위에 들어요.",
  height: "상대의 키가 설정한 선호 범위에 들어요.",
  region: "희망한 생활권과 잘 맞아요.",
  smoking: "흡연 생활 방식이 선호와 맞아요.",
  drinking: "음주 생활 방식이 선호와 맞아요.",
  religion: "직접 입력한 종교 선호와 맞아요.",
  relationshipGoal: "기대하는 관계 방향과 맞아요.",
  styleTags: "선호하는 스타일 키워드가 겹쳐요.",
  interests: "함께 즐길 만한 관심사가 있어요.",
};

const MISMATCH_REASON: Readonly<Record<MatchCriterion, string>> = {
  age: "연령 선호 범위와는 차이가 있어요.",
  height: "키 선호 범위와는 차이가 있어요.",
  region: "희망한 생활권과는 거리가 있어요.",
  smoking: "흡연 생활 방식 선호가 달라요.",
  drinking: "음주 생활 방식 선호가 달라요.",
  religion: "직접 입력한 종교 선호와 차이가 있어요.",
  relationshipGoal: "기대하는 관계 방향에 차이가 있어요.",
  styleTags: "선호하는 스타일 키워드가 적게 겹쳐요.",
  interests: "선호한 관심사와 겹치는 항목이 적어요.",
};

const PRIVATE_REASON =
  "상대가 공개하지 않은 항목은 값이 드러나지 않도록 점수에만 반영했어요.";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function roundScore(value: number): number {
  return Math.round(clamp(value, 0, 100));
}

function normalizedRange(range: NumericRange): NumericRange {
  return range.min <= range.max
    ? range
    : { min: range.max, max: range.min };
}

function rangeCompatibility(
  value: number,
  range: NumericRange,
  minimumSoftMargin: number,
): number {
  const normalized = normalizedRange(range);

  if (value >= normalized.min && value <= normalized.max) {
    return 1;
  }

  const distance =
    value < normalized.min ? normalized.min - value : value - normalized.max;
  const rangeWidth = normalized.max - normalized.min;
  const softMargin = Math.max(minimumSoftMargin, rangeWidth);

  return clamp(1 - distance / softMargin, 0, 1);
}

function normalizeText(value: string): string {
  return value.trim().toLocaleLowerCase("ko-KR");
}

function includesText(values: readonly string[], target: string): boolean {
  const normalizedTarget = normalizeText(target);
  return values.some((value) => normalizeText(value) === normalizedTarget);
}

function overlapCompatibility(
  desired: readonly string[],
  actual: readonly string[],
): number {
  const uniqueDesired = new Set(desired.map(normalizeText).filter(Boolean));

  if (uniqueDesired.size === 0) {
    return 1;
  }

  const actualValues = new Set(actual.map(normalizeText).filter(Boolean));
  let overlapCount = 0;

  for (const value of uniqueDesired) {
    if (actualValues.has(value)) {
      overlapCount += 1;
    }
  }

  return overlapCount / uniqueDesired.size;
}

function hasConfiguredPreference(
  criterion: MatchCriterion,
  preferences: MatchPreferences,
): boolean {
  switch (criterion) {
    case "age":
      return preferences.ageRange !== null;
    case "height":
      return preferences.heightRangeCm !== null;
    case "region":
      return preferences.regions.length > 0;
    case "smoking":
      return preferences.smoking.length > 0;
    case "drinking":
      return preferences.drinking.length > 0;
    case "religion":
      return preferences.religions.length > 0;
    case "relationshipGoal":
      return preferences.relationshipGoals.length > 0;
    case "styleTags":
      return preferences.styleTags.length > 0;
    case "interests":
      return preferences.interests.length > 0;
  }
}

function compatibilityFor(
  criterion: MatchCriterion,
  preferences: MatchPreferences,
  profile: CandidateProfile,
): number {
  switch (criterion) {
    case "age":
      return preferences.ageRange
        ? rangeCompatibility(profile.age, preferences.ageRange, 4)
        : 1;
    case "height":
      return preferences.heightRangeCm
        ? rangeCompatibility(profile.heightCm, preferences.heightRangeCm, 8)
        : 1;
    case "region":
      return includesText(preferences.regions, profile.region) ? 1 : 0;
    case "smoking":
      return preferences.smoking.includes(profile.smoking) ? 1 : 0;
    case "drinking":
      return preferences.drinking.includes(profile.drinking) ? 1 : 0;
    case "religion":
      return preferences.religions.includes(profile.religion) ? 1 : 0;
    case "relationshipGoal":
      return preferences.relationshipGoals.includes(profile.relationshipGoal)
        ? 1
        : 0;
    case "styleTags":
      return overlapCompatibility(preferences.styleTags, profile.styleTags);
    case "interests":
      return overlapCompatibility(preferences.interests, profile.interests);
  }
}

/** Scores how well one person's preferences are met by another profile. */
export function scorePreferences(
  preferences: MatchPreferences,
  profile: CandidateProfile,
): DirectionalSatisfaction {
  const assessments: CriterionAssessment[] = [];

  for (const criterion of MATCH_CRITERIA) {
    const importance = preferences.importance[criterion];
    const weight = IMPORTANCE_WEIGHTS[importance];

    if (weight === 0 || !hasConfiguredPreference(criterion, preferences)) {
      continue;
    }

    const compatibility = clamp(
      compatibilityFor(criterion, preferences, profile),
      0,
      1,
    );
    const score = roundScore(compatibility * 100);
    const visibility = profile.publicFields.includes(
      CRITERION_PUBLIC_FIELD[criterion],
    )
      ? "public"
      : "private";

    assessments.push({
      criterion,
      label: CRITERION_LABELS[criterion],
      importance,
      weight,
      score,
      matched: score === 100,
      visibility,
      reason:
        visibility === "private"
          ? PRIVATE_REASON
          : score === 100
            ? MATCH_REASON[criterion]
            : MISMATCH_REASON[criterion],
    });
  }

  const requiredMismatches = assessments
    .filter(
      (assessment) =>
        assessment.importance === "필수" && assessment.score < 100,
    )
    .map((assessment) => assessment.criterion);
  const totalWeight = assessments.reduce(
    (sum, assessment) => sum + assessment.weight,
    0,
  );
  const weightedScore = assessments.reduce(
    (sum, assessment) => sum + assessment.score * assessment.weight,
    0,
  );
  const score =
    requiredMismatches.length > 0
      ? 0
      : totalWeight === 0
        ? 100
        : roundScore(weightedScore / totalWeight);

  return { score, assessments, requiredMismatches };
}

/**
 * Combines two 0-100 satisfaction scores with a harmonic mean.
 * A low score on either side therefore pulls the mutual result down.
 */
export function harmonicMean(left: number, right: number): number {
  const normalizedLeft = clamp(left, 0, 100);
  const normalizedRight = clamp(right, 0, 100);

  if (normalizedLeft === 0 || normalizedRight === 0) {
    return 0;
  }

  return roundScore(
    (2 * normalizedLeft * normalizedRight) /
      (normalizedLeft + normalizedRight),
  );
}

function assessmentFor(
  satisfaction: DirectionalSatisfaction,
  criterion: MatchCriterion,
): CriterionAssessment | undefined {
  return satisfaction.assessments.find(
    (assessment) => assessment.criterion === criterion,
  );
}

function isMutualPublicMatch(
  userSatisfaction: DirectionalSatisfaction,
  candidateSatisfaction: DirectionalSatisfaction,
  criterion: MatchCriterion,
): boolean {
  const userAssessment = assessmentFor(userSatisfaction, criterion);
  const candidateAssessment = assessmentFor(candidateSatisfaction, criterion);

  return (
    userAssessment?.score === 100 &&
    userAssessment.visibility === "public" &&
    candidateAssessment?.score === 100 &&
    candidateAssessment.visibility === "public"
  );
}

function isCriterionPublicForBoth(
  viewer: CandidateProfile,
  candidate: CandidateProfile,
  criterion: MatchCriterion,
): boolean {
  const field = CRITERION_PUBLIC_FIELD[criterion];
  return (
    viewer.publicFields.includes(field) &&
    candidate.publicFields.includes(field)
  );
}

function sharedPublicValues(
  viewer: CandidateProfile,
  candidate: CandidateProfile,
  field: "styleTags" | "interests",
): string[] {
  if (
    !viewer.publicFields.includes(field) ||
    !candidate.publicFields.includes(field)
  ) {
    return [];
  }

  const candidateValues = new Set(candidate[field].map(normalizeText));
  return viewer[field].filter((value, index, values) => {
    const normalized = normalizeText(value);
    return (
      candidateValues.has(normalized) &&
      values.findIndex((item) => normalizeText(item) === normalized) === index
    );
  });
}

function buildRecommendationReasons(
  viewer: CandidateProfile,
  candidate: CandidateProfile,
  userSatisfaction: DirectionalSatisfaction,
  candidateSatisfaction: DirectionalSatisfaction,
): string[] {
  const reasons: string[] = [];
  const sharedInterests = sharedPublicValues(viewer, candidate, "interests");

  if (sharedInterests.length > 0) {
    reasons.push(
      `함께 즐길 수 있는 관심사가 있어요: ${sharedInterests.slice(0, 3).join(", ")}.`,
    );
  }

  if (
    isMutualPublicMatch(
      userSatisfaction,
      candidateSatisfaction,
      "relationshipGoal",
    )
  ) {
    reasons.push("두 분이 기대하는 관계 방향이 서로 잘 맞아요.");
  }

  if (
    isMutualPublicMatch(userSatisfaction, candidateSatisfaction, "smoking") &&
    isMutualPublicMatch(userSatisfaction, candidateSatisfaction, "drinking")
  ) {
    reasons.push("흡연·음주 생활 방식이 서로의 선호와 잘 맞아요.");
  } else if (
    isMutualPublicMatch(userSatisfaction, candidateSatisfaction, "smoking")
  ) {
    reasons.push("흡연 생활 방식이 서로의 선호와 잘 맞아요.");
  } else if (
    isMutualPublicMatch(userSatisfaction, candidateSatisfaction, "drinking")
  ) {
    reasons.push("음주 생활 방식이 서로의 선호와 잘 맞아요.");
  }

  if (
    reasons.length < 3 &&
    isMutualPublicMatch(userSatisfaction, candidateSatisfaction, "region")
  ) {
    reasons.push("서로 선호하는 생활권과 잘 맞아요.");
  }

  if (
    reasons.length < 3 &&
    isMutualPublicMatch(userSatisfaction, candidateSatisfaction, "age") &&
    isMutualPublicMatch(userSatisfaction, candidateSatisfaction, "height")
  ) {
    reasons.push("서로 설정한 연령·키 선호 범위에 들어요.");
  }

  if (
    reasons.length < 3 &&
    isMutualPublicMatch(userSatisfaction, candidateSatisfaction, "styleTags")
  ) {
    reasons.push("서로 선호하는 스타일 키워드가 잘 맞아요.");
  }

  if (reasons.length === 0) {
    reasons.push(
      "서로 직접 입력한 프로필과 선호 조건을 기준으로 계산한 결과예요.",
    );
  }

  return reasons.slice(0, 3);
}

function buildConsiderations(
  viewer: CandidateProfile,
  candidate: CandidateProfile,
  userSatisfaction: DirectionalSatisfaction,
  candidateSatisfaction: DirectionalSatisfaction,
): string[] {
  const criteria = new Set<MatchCriterion>();

  for (const satisfaction of [userSatisfaction, candidateSatisfaction]) {
    for (const assessment of satisfaction.assessments) {
      if (
        assessment.visibility === "public" &&
        isCriterionPublicForBoth(viewer, candidate, assessment.criterion) &&
        (assessment.importance === "높음" ||
          assessment.importance === "필수") &&
        assessment.score < 100
      ) {
        criteria.add(assessment.criterion);
      }
    }
  }

  return [...criteria].slice(0, 2).map((criterion) => {
    const label = CRITERION_LABELS[criterion];
    return `${label} 조건에는 차이가 있어 대화로 확인해 보는 것이 좋아요.`;
  });
}

/** Calculates a two-way, explainable match for a viewer and one candidate. */
export function calculateMutualMatch(
  viewer: CandidateProfile,
  candidate: CandidateProfile,
): MatchResult {
  const userSatisfaction = scorePreferences(viewer.preferences, candidate);
  const candidateSatisfaction = scorePreferences(
    candidate.preferences,
    viewer,
  );
  const score = harmonicMean(
    userSatisfaction.score,
    candidateSatisfaction.score,
  );

  return {
    candidate,
    score,
    userSatisfaction,
    candidateSatisfaction,
    recommendationReasons: buildRecommendationReasons(
      viewer,
      candidate,
      userSatisfaction,
      candidateSatisfaction,
    ),
    considerations: buildConsiderations(
      viewer,
      candidate,
      userSatisfaction,
      candidateSatisfaction,
    ),
    explanation: {
      method: "harmonic-mean",
      formula: "2 × A × B ÷ (A + B)",
      userToCandidate: userSatisfaction.score,
      candidateToUser: candidateSatisfaction.score,
      note: "양쪽 중 한 사람의 만족도가 낮으면 최종 점수도 낮아지도록 조화평균을 사용합니다.",
    },
  };
}

/** Alias for UI code that reads more naturally at the call site. */
export const scoreCandidateForUser = calculateMutualMatch;

/** Returns a new array sorted by mutual score without mutating the input. */
export function rankMatches(
  viewer: CandidateProfile,
  candidates: readonly CandidateProfile[],
  limit: number = candidates.length,
): MatchResult[] {
  const safeLimit = Math.max(0, Math.floor(limit));

  return candidates
    .map((candidate) => calculateMutualMatch(viewer, candidate))
    .filter(
      (result) =>
        result.userSatisfaction.requiredMismatches.length === 0 &&
        result.candidateSatisfaction.requiredMismatches.length === 0,
    )
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }

      const leftMinimum = Math.min(
        left.userSatisfaction.score,
        left.candidateSatisfaction.score,
      );
      const rightMinimum = Math.min(
        right.userSatisfaction.score,
        right.candidateSatisfaction.score,
      );

      if (rightMinimum !== leftMinimum) {
        return rightMinimum - leftMinimum;
      }

      return left.candidate.alias.localeCompare(
        right.candidate.alias,
        "ko-KR",
      );
    })
    .slice(0, safeLimit);
}
