"use client";

import type { CSSProperties, FormEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { demoRankedMatches, demoUserProfile } from "../lib/demo-data";

type AppSection = "discover" | "likes" | "chats" | "profile";
type EditorTab = "profile" | "preferences";
type LoadStatus = "demo" | "loading" | "ready" | "missing" | "error";
type SafetyAction = "report" | "block";

type ApiGender = "woman" | "man" | "nonbinary" | "other";
type ApiSmoking = "never" | "sometimes" | "often" | "quitting";
type ApiDrinking = "never" | "socially" | "often";
type ApiReligion =
  | "none"
  | "christianity"
  | "catholicism"
  | "buddhism"
  | "other"
  | "prefer_not_to_say";
type ApiRelationshipGoal =
  | "long_term"
  | "marriage"
  | "casual"
  | "friendship"
  | "not_sure";
type ApiVisibleField =
  | "age"
  | "gender"
  | "heightCm"
  | "residence"
  | "smoking"
  | "drinking"
  | "religion"
  | "appearance"
  | "bio"
  | "interests"
  | "relationshipGoal";

type ApiOwnProfile = {
  nickname?: string | null;
  birthYear?: number | null;
  gender?: ApiGender | null;
  relationshipGoal?: ApiRelationshipGoal | null;
  heightCm?: number | null;
  residence?: string | null;
  smoking?: ApiSmoking | null;
  drinking?: ApiDrinking | null;
  religion?: ApiReligion | null;
  appearance?: string | null;
  bio?: string | null;
  interests?: string[] | null;
  styleTags?: string[] | null;
  visibleFields?: ApiVisibleField[] | null;
};

type ApiPreferences = {
  preferredGenders?: ApiGender[] | null;
  preferredRelationshipGoals?: ApiRelationshipGoal[] | null;
  minAge?: number | null;
  maxAge?: number | null;
  minHeightCm?: number | null;
  maxHeightCm?: number | null;
  preferredResidences?: string[] | null;
  preferredSmoking?: ApiSmoking[] | null;
  preferredDrinking?: ApiDrinking[] | null;
  preferredReligions?: ApiReligion[] | null;
  desiredAppearance?: string | null;
  dealbreakers?: string | null;
};

type ApiMeResponse = {
  profile: ApiOwnProfile | null;
  preferences: ApiPreferences | null;
};

type ApiPublicProfile = {
  id?: string | null;
  nickname?: string | null;
  age?: number | null;
  gender?: ApiGender | null;
  relationshipGoal?: ApiRelationshipGoal | null;
  heightCm?: number | null;
  residence?: string | null;
  smoking?: ApiSmoking | null;
  drinking?: ApiDrinking | null;
  religion?: ApiReligion | null;
  appearance?: string | null;
  bio?: string | null;
  interests?: string[] | null;
  styleTags?: string[] | null;
};

type ApiDiscoverCandidate = {
  profile?: ApiPublicProfile | null;
  compatibilityScore?: number | null;
  compatibilityTags?: string[] | null;
};

type ApiDiscoverResponse = { candidates?: ApiDiscoverCandidate[] | null };

type ApiReactionResponse = {
  matched?: boolean;
  match?: {
    id?: string | null;
    partner?: ApiPublicProfile | null;
    createdAt?: number | null;
  } | null;
};

type ApiMatchSummary = {
  id?: string | null;
  partner?: ApiPublicProfile | null;
  createdAt?: number | null;
  lastMessageAt?: number | null;
};

type ApiMatchesResponse = { matches?: ApiMatchSummary[] | null };

type ApiMessage = {
  id?: string | null;
  body?: string | null;
  isMine?: boolean | null;
  createdAt?: number | null;
  readAt?: number | null;
};

type ApiMessagesResponse = {
  messages?: ApiMessage[] | null;
  nextBefore?: string | null;
};

type ApiMessageResponse = { message?: ApiMessage | null };
type ApiSafetyResponse = {
  blocked?: boolean;
  reported?: boolean;
};

const GENDER_LABELS: Readonly<Record<ApiGender, string>> = {
  woman: "여성",
  man: "남성",
  nonbinary: "논바이너리",
  other: "직접 표현",
};
const SMOKING_TO_API = {
  비흡연: "never",
  "가끔 흡연": "sometimes",
  흡연: "often",
  "금연 중": "quitting",
} as const;
const DRINKING_TO_API = {
  "하지 않음": "never",
  가끔: "socially",
  즐김: "often",
} as const;
const RELIGION_TO_API = {
  무교: "none",
  개신교: "christianity",
  천주교: "catholicism",
  불교: "buddhism",
  기타: "other",
  비공개: "prefer_not_to_say",
} as const;
const GOAL_TO_API = {
  "진지한 만남": "long_term",
  "결혼을 전제로": "marriage",
  "가벼운 만남": "casual",
  "친구부터": "friendship",
  "아직 모르겠어요": "not_sure",
} as const;
type SmokingLabel = keyof typeof SMOKING_TO_API;
type DrinkingLabel = keyof typeof DRINKING_TO_API;
type ReligionLabel = keyof typeof RELIGION_TO_API;
type GoalLabel = keyof typeof GOAL_TO_API;

type ProfileState = {
  alias: string;
  age: number;
  gender: ApiGender;
  height: number;
  region: string;
  smoking: SmokingLabel;
  drinking: DrinkingLabel;
  religion: ReligionLabel;
  goal: GoalLabel;
  appearance: string;
  bio: string;
  styles: string[];
  interests: string[];
  visibleFields: ApiVisibleField[];
};

type PreferenceState = {
  preferredGenders: ApiGender[];
  preferredRelationshipGoals: ApiRelationshipGoal[];
  minAge: number;
  maxAge: number;
  minHeightCm: number;
  maxHeightCm: number;
  preferredResidences: string[];
  preferredSmoking: ApiSmoking[];
  preferredDrinking: ApiDrinking[];
  preferredReligions: ApiReligion[];
  desiredAppearance: string;
  dealbreakers: string;
};

type UiCandidateProfile = {
  profileId: string | null;
  alias: string;
  age: number | null;
  heightCm: number | null;
  region: string | null;
  smoking: string | null;
  drinking: string | null;
  religion: string | null;
  relationshipGoal: string | null;
  introduction: string;
  styleTags: string[];
  interests: string[];
  portrait: { accent: string; soft: string; mark: string };
};

type UiMatch = {
  candidate: UiCandidateProfile;
  score: number;
  recommendationReasons: string[];
};

type ChatEntry = {
  matchId: string | null;
  match: UiMatch;
  compatibilityScore: number | null;
  createdAt: number | null;
  lastMessageAt: number | null;
};

type ChatMessage = {
  id: number | string;
  mine: boolean;
  body: string;
  time: string;
  createdAt: number | null;
};

const CURRENT_YEAR = new Date().getUTCFullYear();
const DEFAULT_VISIBLE_FIELDS: ApiVisibleField[] = [
  "age",
  "gender",
  "residence",
  "relationshipGoal",
];
const REGION_OPTIONS = [
  "서울",
  "경기",
  "인천",
  "부산",
  "대구",
  "광주",
  "대전",
  "울산",
  "세종",
  "강원",
  "충북",
  "충남",
  "전북",
  "전남",
  "경북",
  "경남",
  "제주",
] as const;
const INITIAL_PROFILE: ProfileState = {
  alias: "새 프로필",
  age: 29,
  gender: "woman",
  height: 165,
  region: "서울",
  smoking: "비흡연",
  drinking: "가끔",
  religion: "비공개",
  goal: "진지한 만남",
  appearance: "",
  bio: "",
  styles: ["단정한", "미니멀"],
  interests: ["전시", "산책", "러닝"],
  visibleFields: [...DEFAULT_VISIBLE_FIELDS],
};
const DEMO_PROFILE: ProfileState = {
  ...INITIAL_PROFILE,
  alias: demoUserProfile.alias,
  age: demoUserProfile.age,
  height: demoUserProfile.heightCm,
  region: demoUserProfile.region,
  smoking: demoUserProfile.smoking,
  drinking: demoUserProfile.drinking,
  religion: demoUserProfile.religion,
  goal:
    demoUserProfile.relationshipGoal === "천천히 알아가기"
      ? "아직 모르겠어요"
      : demoUserProfile.relationshipGoal,
  bio: demoUserProfile.introduction,
  styles: [...demoUserProfile.styleTags],
  interests: [...demoUserProfile.interests],
};
const INITIAL_PREFERENCES: PreferenceState = {
  preferredGenders: ["woman", "man", "nonbinary", "other"],
  preferredRelationshipGoals: ["long_term"],
  minAge: 19,
  maxAge: 45,
  minHeightCm: 145,
  maxHeightCm: 195,
  preferredResidences: [],
  preferredSmoking: [],
  preferredDrinking: [],
  preferredReligions: [],
  desiredAppearance: "",
  dealbreakers: "",
};

const API_TO_SMOKING: Readonly<Record<ApiSmoking, SmokingLabel>> = {
  never: "비흡연",
  sometimes: "가끔 흡연",
  often: "흡연",
  quitting: "금연 중",
};
const API_TO_DRINKING: Readonly<Record<ApiDrinking, DrinkingLabel>> = {
  never: "하지 않음",
  socially: "가끔",
  often: "즐김",
};
const API_TO_RELIGION: Readonly<Record<ApiReligion, ReligionLabel>> = {
  none: "무교",
  christianity: "개신교",
  catholicism: "천주교",
  buddhism: "불교",
  other: "기타",
  prefer_not_to_say: "비공개",
};
const API_TO_GOAL: Readonly<Record<ApiRelationshipGoal, GoalLabel>> = {
  long_term: "진지한 만남",
  marriage: "결혼을 전제로",
  casual: "가벼운 만남",
  friendship: "친구부터",
  not_sure: "아직 모르겠어요",
};
const PORTRAIT_PALETTE = [
  { accent: "#8E63CE", soft: "#F1EAF9" },
  { accent: "#4A7DBA", soft: "#E8F2FC" },
  { accent: "#3A9B8C", soft: "#E5F6F2" },
  { accent: "#E06B55", soft: "#FCECE8" },
  { accent: "#C58B24", soft: "#FFF3D7" },
] as const;

class ApiRequestError extends Error {
  constructor(readonly status: number) {
    super("API request failed");
    this.name = "ApiRequestError";
  }
}

async function requestJson<T>(
  url: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined) headers.set("content-type", "application/json");
  const response = await fetch(url, {
    ...init,
    headers,
    cache: "no-store",
    credentials: "same-origin",
  });
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok || payload === null) {
    throw new ApiRequestError(response.status || 500);
  }
  return payload as T;
}

function operationError(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError && error.status === 401) {
    return "로그인 세션을 확인할 수 없어요. 다시 로그인해 주세요.";
  }
  if (error instanceof ApiRequestError && error.status === 409) {
    return "프로필과 선호 조건을 먼저 저장해 주세요.";
  }
  return fallback;
}

function isApiGender(value: unknown): value is ApiGender {
  return ["woman", "man", "nonbinary", "other"].includes(String(value));
}

function isApiGoal(value: unknown): value is ApiRelationshipGoal {
  return ["long_term", "marriage", "casual", "friendship", "not_sure"].includes(
    String(value),
  );
}

function isApiVisibleField(value: unknown): value is ApiVisibleField {
  return [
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
  ].includes(String(value));
}

function safeStrings(value: unknown, maximum = 12): string[] {
  return Array.isArray(value)
    ? value
        .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
        .slice(0, maximum)
    : [];
}

function normalizeOwnProfile(
  value: ApiOwnProfile,
  fallback: ProfileState,
): ProfileState {
  const birthYear =
    typeof value.birthYear === "number" ? Math.trunc(value.birthYear) : null;
  const age = birthYear === null ? fallback.age : CURRENT_YEAR - birthYear;
  const visibleFields = Array.isArray(value.visibleFields)
    ? value.visibleFields.filter(isApiVisibleField)
    : [...DEFAULT_VISIBLE_FIELDS];

  return {
    ...fallback,
    alias:
      typeof value.nickname === "string" && value.nickname.trim()
        ? value.nickname.trim()
        : fallback.alias,
    age: age >= 19 && age <= 99 ? age : fallback.age,
    gender: isApiGender(value.gender) ? value.gender : fallback.gender,
    height:
      typeof value.heightCm === "number" ? value.heightCm : fallback.height,
    region:
      typeof value.residence === "string" &&
      REGION_OPTIONS.includes(value.residence as (typeof REGION_OPTIONS)[number])
        ? value.residence
        : fallback.region,
    smoking:
      value.smoking && value.smoking in API_TO_SMOKING
        ? API_TO_SMOKING[value.smoking]
        : fallback.smoking,
    drinking:
      value.drinking && value.drinking in API_TO_DRINKING
        ? API_TO_DRINKING[value.drinking]
        : fallback.drinking,
    religion:
      value.religion && value.religion in API_TO_RELIGION
        ? API_TO_RELIGION[value.religion]
        : fallback.religion,
    goal:
      value.relationshipGoal && value.relationshipGoal in API_TO_GOAL
        ? API_TO_GOAL[value.relationshipGoal]
        : fallback.goal,
    appearance:
      typeof value.appearance === "string" ? value.appearance : fallback.appearance,
    bio: typeof value.bio === "string" ? value.bio : fallback.bio,
    styles: Array.isArray(value.styleTags)
      ? safeStrings(value.styleTags, 8)
      : fallback.styles,
    interests: Array.isArray(value.interests)
      ? safeStrings(value.interests)
      : fallback.interests,
    visibleFields,
  };
}

function normalizePreferences(value: ApiPreferences | null): PreferenceState {
  if (!value) return { ...INITIAL_PREFERENCES };
  const preferredGenders = Array.isArray(value.preferredGenders)
    ? value.preferredGenders.filter(isApiGender)
    : INITIAL_PREFERENCES.preferredGenders;
  const preferredRelationshipGoals = Array.isArray(
    value.preferredRelationshipGoals,
  )
    ? value.preferredRelationshipGoals.filter(isApiGoal)
    : INITIAL_PREFERENCES.preferredRelationshipGoals;
  return {
    preferredGenders:
      preferredGenders.length > 0
        ? preferredGenders
        : INITIAL_PREFERENCES.preferredGenders,
    preferredRelationshipGoals:
      preferredRelationshipGoals.length > 0
        ? preferredRelationshipGoals
        : INITIAL_PREFERENCES.preferredRelationshipGoals,
    minAge:
      typeof value.minAge === "number" ? value.minAge : INITIAL_PREFERENCES.minAge,
    maxAge:
      typeof value.maxAge === "number" ? value.maxAge : INITIAL_PREFERENCES.maxAge,
    minHeightCm:
      typeof value.minHeightCm === "number"
        ? value.minHeightCm
        : INITIAL_PREFERENCES.minHeightCm,
    maxHeightCm:
      typeof value.maxHeightCm === "number"
        ? value.maxHeightCm
        : INITIAL_PREFERENCES.maxHeightCm,
    preferredResidences: safeStrings(value.preferredResidences, 10).filter(
      (region) =>
        REGION_OPTIONS.includes(region as (typeof REGION_OPTIONS)[number]),
    ),
    preferredSmoking: Array.isArray(value.preferredSmoking)
      ? value.preferredSmoking.filter(
          (item): item is ApiSmoking =>
            typeof item === "string" && item in API_TO_SMOKING,
        )
      : [],
    preferredDrinking: Array.isArray(value.preferredDrinking)
      ? value.preferredDrinking.filter(
          (item): item is ApiDrinking =>
            typeof item === "string" && item in API_TO_DRINKING,
        )
      : [],
    preferredReligions: Array.isArray(value.preferredReligions)
      ? value.preferredReligions.filter(
          (item): item is ApiReligion =>
            typeof item === "string" && item in API_TO_RELIGION,
        )
      : [],
    desiredAppearance:
      typeof value.desiredAppearance === "string" ? value.desiredAppearance : "",
    dealbreakers:
      typeof value.dealbreakers === "string" ? value.dealbreakers : "",
  };
}

function publicProfileToCandidate(
  value: ApiPublicProfile | null | undefined,
  index: number,
): UiCandidateProfile | null {
  if (
    !value ||
    typeof value.id !== "string" ||
    !value.id.trim() ||
    typeof value.nickname !== "string" ||
    !value.nickname.trim()
  ) {
    return null;
  }
  const palette = PORTRAIT_PALETTE[index % PORTRAIT_PALETTE.length];
  return {
    profileId: value.id,
    alias: value.nickname.trim(),
    age: typeof value.age === "number" ? value.age : null,
    heightCm: typeof value.heightCm === "number" ? value.heightCm : null,
    region: typeof value.residence === "string" ? value.residence : null,
    smoking:
      value.smoking && value.smoking in API_TO_SMOKING
        ? API_TO_SMOKING[value.smoking]
        : null,
    drinking:
      value.drinking && value.drinking in API_TO_DRINKING
        ? API_TO_DRINKING[value.drinking]
        : null,
    religion:
      value.religion && value.religion in API_TO_RELIGION
        ? API_TO_RELIGION[value.religion]
        : null,
    relationshipGoal:
      value.relationshipGoal && value.relationshipGoal in API_TO_GOAL
        ? API_TO_GOAL[value.relationshipGoal]
        : null,
    introduction:
      typeof value.bio === "string" && value.bio.trim()
        ? value.bio.trim()
        : "소개는 아직 공개되지 않았어요.",
    styleTags: safeStrings(value.styleTags, 8),
    interests: safeStrings(value.interests),
    portrait: {
      ...palette,
      mark: value.nickname.trim().slice(0, 1),
    },
  };
}

function recommendationReasons(tags: unknown): string[] {
  const reasonByTag: Readonly<Record<string, string>> = {
    relationshipGoal: "기대하는 관계 방향이 잘 맞아요.",
    location: "공개한 생활권이 서로 가까워요.",
    smoking: "흡연 생활 방식이 잘 맞아요.",
    drinking: "음주 생활 방식이 잘 맞아요.",
    religion: "직접 공개한 종교 조건이 잘 맞아요.",
    interests: "함께 즐길 만한 관심사가 있어요.",
  };
  const reasons = safeStrings(tags)
    .map((tag) => reasonByTag[tag])
    .filter((reason): reason is string => Boolean(reason));
  return reasons.length > 0
    ? reasons.slice(0, 3)
    : ["서로 설정한 필수 조건을 모두 통과한 추천이에요."];
}

function normalizeDiscoverResponse(value: ApiDiscoverResponse): UiMatch[] {
  if (!value || !Array.isArray(value.candidates)) {
    throw new ApiRequestError(502);
  }
  return value.candidates.flatMap((item, index) => {
    const candidate = publicProfileToCandidate(item?.profile, index);
    if (!candidate) return [];
    const rawScore =
      typeof item.compatibilityScore === "number" ? item.compatibilityScore : 0;
    return [
      {
        candidate,
        score: Math.max(0, Math.min(100, Math.round(rawScore))),
        recommendationReasons: recommendationReasons(item.compatibilityTags),
      },
    ];
  });
}

function normalizeMatchesResponse(value: ApiMatchesResponse): ChatEntry[] {
  if (!value || !Array.isArray(value.matches)) {
    throw new ApiRequestError(502);
  }
  return value.matches.flatMap((item, index) => {
    if (!item || typeof item.id !== "string" || !item.id) return [];
    const candidate = publicProfileToCandidate(item.partner, index);
    if (!candidate) return [];
    return [
      {
        matchId: item.id,
        match: {
          candidate,
          score: 0,
          recommendationReasons: ["서로 좋아요를 보내 연결된 상대예요."],
        },
        compatibilityScore: null,
        createdAt:
          typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
            ? item.createdAt
            : null,
        lastMessageAt:
          typeof item.lastMessageAt === "number" &&
          Number.isFinite(item.lastMessageAt)
            ? item.lastMessageAt
            : null,
      },
    ];
  });
}

const DEMO_MATCHES: UiMatch[] = demoRankedMatches.map((match) => ({
  candidate: {
    profileId: null,
    alias: match.candidate.alias,
    age: match.candidate.age,
    heightCm: match.candidate.heightCm,
    region: match.candidate.region,
    smoking: match.candidate.smoking,
    drinking: match.candidate.drinking,
    religion: match.candidate.religion,
    relationshipGoal: match.candidate.relationshipGoal,
    introduction: match.candidate.introduction,
    styleTags: [...match.candidate.styleTags],
    interests: [...match.candidate.interests],
    portrait: match.candidate.portrait,
  },
  score: match.score,
  recommendationReasons: [...match.recommendationReasons],
}));
const DEMO_CHAT_ENTRIES: ChatEntry[] = DEMO_MATCHES[0]
  ? [
      {
        matchId: null,
        match: DEMO_MATCHES[0],
        compatibilityScore: DEMO_MATCHES[0].score,
        createdAt: null,
        lastMessageAt: null,
      },
    ]
  : [];

const NAV_ITEMS: ReadonlyArray<{
  id: AppSection;
  label: string;
  icon: string;
}> = [
  { id: "discover", label: "추천", icon: "⌂" },
  { id: "likes", label: "좋아요", icon: "♡" },
  { id: "chats", label: "채팅", icon: "◌" },
  { id: "profile", label: "내 정보", icon: "◎" },
];

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 1,
    mine: false,
    body: "안녕하세요! 전시 좋아하신다고 해서 반가웠어요.",
    time: "오후 7:42",
    createdAt: null,
  },
  {
    id: 2,
    mine: true,
    body: "저도 반가워요. 요즘 기억에 남은 전시가 있나요?",
    time: "오후 7:45",
    createdAt: null,
  },
  {
    id: 3,
    mine: false,
    body: "사진전 하나가 좋았어요. 천천히 이야기 나눠봐요 🙂",
    time: "오후 7:47",
    createdAt: null,
  },
];

const STYLE_OPTIONS = ["단정한", "미니멀", "자연스러운", "캐주얼"];
const INTEREST_OPTIONS = ["전시", "산책", "러닝", "커피", "독서", "요리"];

function cleanAlias(alias: string): string {
  return alias.replace(/^가상-/, "");
}

function portraitStyle(profile: UiCandidateProfile): CSSProperties {
  return {
    "--portrait-accent": profile.portrait.accent,
    "--portrait-soft": profile.portrait.soft,
  } as CSSProperties;
}

function Portrait({
  profile,
  size = "large",
}: {
  profile: UiCandidateProfile;
  size?: "small" | "medium" | "large";
}) {
  return (
    <div
      className={`portrait portrait-${size}`}
      style={portraitStyle(profile)}
      aria-label={`${cleanAlias(profile.alias)}의 프로필 이미지 자리표시자`}
      role="img"
    >
      <span className="portrait-sun" />
      <span className="portrait-wave" />
      <span className="portrait-mark">{profile.portrait.mark}</span>
    </div>
  );
}

function ScoreRing({ score }: { score: number }) {
  return (
    <div
      className="score-ring"
      style={{ "--score": `${score * 3.6}deg` } as CSSProperties}
      aria-label={`취향 연결도 ${score}점`}
    >
      <span>{score}</span>
    </div>
  );
}

function EscapeListener({ onEscape }: { onEscape: () => void }) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onEscape();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onEscape]);
  return null;
}

async function fetchDiscoveryMatches(signal?: AbortSignal): Promise<UiMatch[]> {
  const response = await requestJson<ApiDiscoverResponse>("/api/discover", {
    signal,
  });
  return normalizeDiscoverResponse(response);
}

function apiMessageToChatMessage(
  value: ApiMessage | null | undefined,
): ChatMessage | null {
  if (
    !value ||
    typeof value.id !== "string" ||
    !value.id ||
    typeof value.body !== "string" ||
    typeof value.isMine !== "boolean"
  ) {
    return null;
  }
  const createdAt =
    typeof value.createdAt === "number" && Number.isFinite(value.createdAt)
      ? new Date(value.createdAt * 1_000)
      : null;
  return {
    id: value.id,
    mine: value.isMine,
    body: value.body,
    time: createdAt
      ? new Intl.DateTimeFormat("ko-KR", {
          hour: "numeric",
          minute: "2-digit",
        }).format(createdAt)
      : "방금",
    createdAt:
      typeof value.createdAt === "number" && Number.isFinite(value.createdAt)
        ? value.createdAt
        : null,
  };
}

function mergeChatMessages(
  current: readonly ChatMessage[],
  incoming: readonly ChatMessage[],
): ChatMessage[] {
  const merged = new Map<string, ChatMessage>();
  for (const message of [...current, ...incoming]) {
    merged.set(String(message.id), message);
  }
  return [...merged.values()].sort((first, second) => {
    if (first.createdAt === null || second.createdAt === null) return 0;
    return (
      first.createdAt - second.createdAt ||
      String(first.id).localeCompare(String(second.id))
    );
  });
}

export function IdeaLinkApp({ signedIn }: { signedIn: boolean }) {
  const [section, setSection] = useState<AppSection>("discover");
  const [matches, setMatches] = useState<UiMatch[]>(() =>
    signedIn ? [] : DEMO_MATCHES,
  );
  const [candidateIndex, setCandidateIndex] = useState(0);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorTab, setEditorTab] = useState<EditorTab>("profile");
  const [matchOpen, setMatchOpen] = useState(false);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [safetyGuideOpen, setSafetyGuideOpen] = useState(false);
  const [safetyTarget, setSafetyTarget] = useState<UiMatch | null>(null);
  const [activeChat, setActiveChat] = useState(false);
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null);
  const [chatMatch, setChatMatch] = useState<UiMatch | null>(() =>
    signedIn ? null : DEMO_MATCHES[0] ?? null,
  );
  const [chatEntries, setChatEntries] = useState<ChatEntry[]>(() =>
    signedIn ? [] : DEMO_CHAT_ENTRIES,
  );
  const [chatListStatus, setChatListStatus] = useState<LoadStatus>(
    signedIn ? "loading" : "demo",
  );
  const [chatListNotice, setChatListNotice] = useState(
    signedIn ? "기존 매치를 불러오는 중이에요." : "가상 매치를 체험 중이에요.",
  );
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    signedIn ? [] : INITIAL_MESSAGES,
  );
  const messageRequestRef = useRef(0);
  const activeMatchIdRef = useRef<string | null>(null);
  const [messageNextBefore, setMessageNextBefore] = useState<string | null>(null);
  const [messageHistoryLoading, setMessageHistoryLoading] = useState(false);
  const [messageDraft, setMessageDraft] = useState("");
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    kind: "success" | "error" | "info";
  } | null>(null);
  const [profile, setProfile] = useState<ProfileState>(() =>
    signedIn ? { ...INITIAL_PROFILE } : { ...DEMO_PROFILE },
  );
  const [preferences, setPreferences] = useState<PreferenceState>({
    ...INITIAL_PREFERENCES,
  });
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [profileStatus, setProfileStatus] = useState<LoadStatus>(
    signedIn ? "loading" : "demo",
  );
  const [discoveryStatus, setDiscoveryStatus] = useState<LoadStatus>(
    signedIn ? "loading" : "demo",
  );
  const [discoveryMessage, setDiscoveryMessage] = useState(
    signedIn ? "추천을 불러오는 중이에요." : "가상 추천을 둘러보는 중이에요.",
  );
  const [busyAction, setBusyAction] = useState<
    "reaction" | "profile" | "message" | "safety" | null
  >(null);
  const [reloadKey, setReloadKey] = useState(0);

  const currentMatch =
    matches.length > 0 ? matches[candidateIndex % matches.length] : null;
  const profileCompletion = useMemo(() => {
    const values = [
      cleanAlias(profile.alias),
      profile.region,
      profile.height,
      profile.smoking,
      profile.drinking,
      profile.goal,
      profile.bio,
      profile.appearance || profile.styles.length,
      profile.interests.length,
    ];
    return Math.round(
      (values.filter((value) => Boolean(value)).length / values.length) * 100,
    );
  }, [profile]);

  const sharedInterests = useMemo(
    () =>
      currentMatch
        ? currentMatch.candidate.interests.filter((interest) =>
            profile.interests.includes(interest),
          )
        : [],
    [currentMatch, profile.interests],
  );

  const showToast = (
    message: string,
    kind: "success" | "error" | "info" = "info",
  ) => {
    setToast({ message, kind });
    window.setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    let active = true;

    const initialize = async () => {
      setProfileStatus("loading");
      setDiscoveryStatus("loading");
      setDiscoveryMessage("내 정보와 추천을 불러오는 중이에요.");
      try {
        const me = await requestJson<ApiMeResponse>("/api/me", {
          signal: controller.signal,
        });
        if (!active) return;
        if (!me || typeof me !== "object" || !("profile" in me)) {
          throw new ApiRequestError(502);
        }
        if (!me.profile) {
          setProfileStatus("missing");
          setDiscoveryStatus("missing");
          setDiscoveryMessage("프로필과 선호 조건을 저장하면 추천이 시작돼요.");
          setEditorTab("profile");
          setEditorOpen(true);
          return;
        }

        setProfile((current) => normalizeOwnProfile(me.profile ?? {}, current));
        setPreferences(normalizePreferences(me.preferences));
        setProfileStatus("ready");
        if (!me.preferences) {
          setDiscoveryStatus("missing");
          setDiscoveryMessage("원하는 상대 조건을 저장하면 추천이 시작돼요.");
          setEditorTab("preferences");
          setEditorOpen(true);
          return;
        }

        try {
          const discovered = await fetchDiscoveryMatches(controller.signal);
          if (!active) return;
          setMatches(discovered);
          setCandidateIndex(0);
          setDiscoveryStatus("ready");
          setDiscoveryMessage(
            discovered.length > 0
              ? "상대가 공개한 정보만 보여드려요."
              : "조건에 맞는 새로운 추천이 아직 없어요.",
          );
        } catch (error: unknown) {
          if (!active) return;
          setMatches([]);
          setDiscoveryStatus("error");
          setDiscoveryMessage(
            operationError(error, "추천을 불러오지 못했어요. 잠시 후 다시 시도해 주세요."),
          );
        }
      } catch (error: unknown) {
        if (!active) return;
        setMatches([]);
        setProfileStatus("error");
        setDiscoveryStatus("error");
        setDiscoveryMessage(
          operationError(error, "내 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요."),
        );
      }
    };

    const initializeChats = async () => {
      setChatListStatus("loading");
      setChatListNotice("기존 매치를 불러오는 중이에요.");
      try {
        const response = await requestJson<ApiMatchesResponse>("/api/matches", {
          signal: controller.signal,
        });
        if (!active) return;
        const entries = normalizeMatchesResponse(response);
        setChatEntries(entries);
        setChatListStatus("ready");
        setChatListNotice(
          entries.length > 0
            ? "대화할 매치를 선택해 주세요."
            : "아직 상호 좋아요가 확인된 매치가 없어요.",
        );
        const first = entries[0] ?? null;
        activeMatchIdRef.current = first?.matchId ?? null;
        setActiveMatchId(first?.matchId ?? null);
        setChatMatch(first?.match ?? null);
        setMessages([]);
        setMessageNextBefore(null);
        setMessageDraft("");
        setChatNotice(null);
      } catch (error: unknown) {
        if (!active) return;
        setChatEntries([]);
        setChatListStatus("error");
        setChatListNotice(
          operationError(
            error,
            "기존 매치를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.",
          ),
        );
        setActiveMatchId(null);
        activeMatchIdRef.current = null;
        setChatMatch(null);
        setMessages([]);
        setMessageNextBefore(null);
      }
    };

    void initialize();
    void initializeChats();
    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadKey, signedIn]);

  const retryAppData = () => setReloadKey((current) => current + 1);

  const nextCandidate = () => {
    if (matches.length === 0) return;
    setCandidateIndex((index) => (index + 1) % matches.length);
  };

  const removeCurrentCandidate = (profileId: string | null) => {
    if (!profileId) return;
    setMatches((current) =>
      current.filter((match) => match.candidate.profileId !== profileId),
    );
    if (matches.length <= 1) {
      setDiscoveryMessage("조건에 맞는 새로운 추천이 아직 없어요.");
    }
    setCandidateIndex(0);
  };

  const handleSkip = async () => {
    if (!signedIn) {
      nextCandidate();
      showToast("가상 체험: 다음 추천으로 이동했어요.", "info");
      return;
    }
    const profileId = currentMatch?.candidate.profileId;
    if (!profileId) {
      showToast("추천 대상을 확인할 수 없어요. 추천을 다시 불러와 주세요.", "error");
      return;
    }
    setBusyAction("reaction");
    try {
      const response = await requestJson<ApiReactionResponse>("/api/reactions", {
        method: "POST",
        body: JSON.stringify({ targetProfileId: profileId, type: "pass" }),
      });
      if (response.matched !== false) throw new ApiRequestError(502);
      removeCurrentCandidate(profileId);
      showToast("관심 없음을 반영했어요.", "success");
    } catch (error: unknown) {
      showToast(
        operationError(error, "응답을 반영하지 못했어요. 잠시 후 다시 시도해 주세요."),
        "error",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleLike = async () => {
    if (!signedIn) {
      if (candidateIndex % Math.max(matches.length, 1) === 0) {
        setMatchOpen(true);
        return;
      }
      nextCandidate();
      showToast("가상 체험: 좋아요를 보냈다고 가정했어요.", "info");
      return;
    }
    const selectedMatch = currentMatch;
    const profileId = selectedMatch?.candidate.profileId;
    if (!selectedMatch || !profileId) {
      showToast("추천 대상을 확인할 수 없어요. 추천을 다시 불러와 주세요.", "error");
      return;
    }
    setBusyAction("reaction");
    try {
      const response = await requestJson<ApiReactionResponse>("/api/reactions", {
        method: "POST",
        body: JSON.stringify({ targetProfileId: profileId, type: "like" }),
      });
      if (typeof response.matched !== "boolean") {
        throw new ApiRequestError(502);
      }
      if (response.matched) {
        const matchId = response.match?.id;
        if (typeof matchId !== "string" || !matchId) {
          throw new ApiRequestError(502);
        }
        activeMatchIdRef.current = matchId;
        setActiveMatchId(matchId);
        setChatMatch(selectedMatch);
        setChatEntries((current) => [
          {
            matchId,
            match: selectedMatch,
            compatibilityScore: selectedMatch.score,
            createdAt:
              typeof response.match?.createdAt === "number"
                ? response.match.createdAt
                : null,
            lastMessageAt: null,
          },
          ...current.filter((entry) => entry.matchId !== matchId),
        ]);
        setChatListStatus("ready");
        setChatListNotice("대화할 매치를 선택해 주세요.");
        setMessages([]);
        setMatchOpen(true);
      } else {
        removeCurrentCandidate(profileId);
        showToast("좋아요를 보냈어요. 서로 좋아하면 알려드릴게요.", "success");
      }
    } catch (error: unknown) {
      showToast(
        operationError(error, "좋아요를 보내지 못했어요. 잠시 후 다시 시도해 주세요."),
        "error",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const loadMessages = useCallback(async (
    matchId: string,
    options: { silent?: boolean; before?: string } = {},
  ) => {
    const requestId = messageRequestRef.current + 1;
    messageRequestRef.current = requestId;
    const isHistoryRequest = Boolean(options.before);
    if (isHistoryRequest) setMessageHistoryLoading(true);
    if (!options.silent && !isHistoryRequest) {
      setChatNotice("대화를 불러오는 중이에요.");
    }
    try {
      const params = new URLSearchParams({ matchId, limit: "50" });
      if (options.before) params.set("before", options.before);
      const response = await requestJson<ApiMessagesResponse>(
        `/api/messages?${params.toString()}`,
      );
      if (!response || !Array.isArray(response.messages)) {
        throw new ApiRequestError(502);
      }
      if (
        messageRequestRef.current !== requestId ||
        activeMatchIdRef.current !== matchId
      ) {
        return;
      }
      const loaded = response.messages.flatMap((message) => {
        const normalized = apiMessageToChatMessage(message);
        return normalized ? [normalized] : [];
      });
      if (isHistoryRequest || options.silent) {
        setMessages((current) => mergeChatMessages(current, loaded));
      } else {
        setMessages(loaded);
      }
      if (!options.silent) {
        setMessageNextBefore(response.nextBefore ?? null);
        setChatNotice(
          loaded.length === 0 && !isHistoryRequest
            ? "아직 메시지가 없어요. 다정하게 인사해 보세요."
            : null,
        );
      }
    } catch (error: unknown) {
      if (
        messageRequestRef.current !== requestId ||
        activeMatchIdRef.current !== matchId ||
        options.silent
      ) {
        return;
      }
      if (!isHistoryRequest) setMessages([]);
      setChatNotice(
        operationError(error, "대화를 불러오지 못했어요. 잠시 후 다시 시도해 주세요."),
      );
    } finally {
      if (isHistoryRequest && activeMatchIdRef.current === matchId) {
        setMessageHistoryLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!signedIn || !activeChat || !activeMatchId) return;
    const matchId = activeMatchId;
    const intervalId = window.setInterval(() => {
      void loadMessages(matchId, { silent: true });
    }, 10_000);
    return () => window.clearInterval(intervalId);
  }, [activeChat, activeMatchId, loadMessages, signedIn]);

  const loadOlderMessages = () => {
    const matchId = activeMatchIdRef.current;
    if (!matchId || !messageNextBefore || messageHistoryLoading) return;
    void loadMessages(matchId, { before: messageNextBefore });
  };

  const selectChat = (entry: ChatEntry) => {
    messageRequestRef.current += 1;
    activeMatchIdRef.current = entry.matchId;
    setActiveMatchId(entry.matchId);
    setChatMatch(entry.match);
    setActiveChat(true);
    setMessages(entry.matchId === null ? INITIAL_MESSAGES : []);
    setMessageNextBefore(null);
    setMessageHistoryLoading(false);
    setMessageDraft("");
    setChatNotice(null);
    if (signedIn && entry.matchId) void loadMessages(entry.matchId);
  };

  const openChat = () => {
    setMatchOpen(false);
    setSection("chats");
    setActiveChat(true);
    setMessageDraft("");
    setMessageNextBefore(null);
    if (signedIn && activeMatchId) {
      activeMatchIdRef.current = activeMatchId;
      setMessages([]);
      void loadMessages(activeMatchId);
    }
    if (signedIn && currentMatch?.candidate.profileId) {
      removeCurrentCandidate(currentMatch.candidate.profileId);
    }
  };

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = messageDraft.trim();
    if (!body) return;
    if (!signedIn) {
      setMessages((current) => [
        ...current,
        { id: Date.now(), mine: true, body, time: "방금", createdAt: null },
      ]);
      setMessageDraft("");
      return;
    }
    const targetMatchId = activeMatchId;
    if (!targetMatchId) {
      showToast("상호 매치가 확인된 대화에서만 메시지를 보낼 수 있어요.", "error");
      return;
    }
    setBusyAction("message");
    try {
      const response = await requestJson<ApiMessageResponse>("/api/messages", {
        method: "POST",
        body: JSON.stringify({ matchId: targetMatchId, body }),
      });
      const sent = response.message
        ? apiMessageToChatMessage(response.message)
        : null;
      if (!sent) throw new ApiRequestError(502);
      if (activeMatchIdRef.current === targetMatchId) {
        setMessages((current) => mergeChatMessages(current, [sent]));
        setMessageDraft("");
        setChatNotice(null);
      }
    } catch (error: unknown) {
      showToast(
        operationError(error, "메시지를 보내지 못했어요. 잠시 후 다시 시도해 주세요."),
        "error",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const toggleCollectionValue = (
    key: "styles" | "interests",
    value: string,
  ) => {
    setProfile((current) => {
      const collection = current[key];
      return {
        ...current,
        [key]: collection.includes(value)
          ? collection.filter((item) => item !== value)
          : [...collection, value],
      };
    });
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!adultConfirmed || profile.age < 19) {
      showToast("만 19세 이상임을 확인해야 저장할 수 있어요.", "error");
      return;
    }
    if (cleanAlias(profile.alias).trim().length < 2) {
      showToast("프로필 별칭은 두 글자 이상 입력해 주세요.", "error");
      return;
    }
    if (profile.height < 120 || profile.height > 230) {
      showToast("키는 120cm에서 230cm 사이로 입력해 주세요.", "error");
      return;
    }
    if (
      preferences.preferredGenders.length === 0 ||
      preferences.preferredRelationshipGoals.length === 0
    ) {
      showToast("원하는 상대와 관계 목적을 하나 이상 선택해 주세요.", "error");
      return;
    }
    if (
      preferences.minAge > preferences.maxAge ||
      preferences.minHeightCm > preferences.maxHeightCm ||
      preferences.minHeightCm < 120 ||
      preferences.maxHeightCm > 230
    ) {
      showToast("선호 범위를 다시 확인해 주세요.", "error");
      return;
    }
    if (!signedIn) {
      setEditorOpen(false);
      setAdultConfirmed(false);
      showToast(
        "가상 체험에만 반영했어요. 로그인하면 서버에 저장할 수 있어요.",
        "info",
      );
      return;
    }

    setBusyAction("profile");
    try {
      const response = await requestJson<ApiMeResponse>("/api/me", {
        method: "PUT",
        body: JSON.stringify({
          profile: {
            nickname: cleanAlias(profile.alias).trim(),
            birthYear: CURRENT_YEAR - profile.age,
            gender: profile.gender,
            relationshipGoal: GOAL_TO_API[profile.goal],
            heightCm: profile.height,
            residence: profile.region,
            smoking: SMOKING_TO_API[profile.smoking],
            drinking: DRINKING_TO_API[profile.drinking],
            religion: RELIGION_TO_API[profile.religion],
            appearance: profile.appearance.trim(),
            bio: profile.bio.trim(),
            interests: profile.interests,
            styleTags: profile.styles,
            visibleFields: profile.visibleFields,
          },
          preferences,
          adultConfirmed: true,
        }),
      });
      if (!response?.profile || !response.preferences) {
        throw new ApiRequestError(502);
      }
      setProfile((current) => normalizeOwnProfile(response.profile ?? {}, current));
      setPreferences(normalizePreferences(response.preferences));
      setProfileStatus("ready");
      setEditorOpen(false);
      setAdultConfirmed(false);
      showToast("프로필과 선호 조건을 저장했어요.", "success");

      setDiscoveryStatus("loading");
      setDiscoveryMessage("새 추천을 불러오는 중이에요.");
      try {
        const discovered = await fetchDiscoveryMatches();
        setMatches(discovered);
        setCandidateIndex(0);
        setDiscoveryStatus("ready");
        setDiscoveryMessage(
          discovered.length > 0
            ? "상대가 공개한 정보만 보여드려요."
            : "조건에 맞는 새로운 추천이 아직 없어요.",
        );
      } catch (error: unknown) {
        setMatches([]);
        setDiscoveryStatus("error");
        setDiscoveryMessage(
          operationError(error, "저장은 완료됐지만 추천을 불러오지 못했어요."),
        );
      }
    } catch (error: unknown) {
      showToast(
        operationError(error, "프로필을 저장하지 못했어요. 잠시 후 다시 시도해 주세요."),
        "error",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const openSafety = (target: UiMatch | null) => {
    if (!target) {
      setSafetyGuideOpen(true);
      return;
    }
    setSafetyTarget(target);
    setSafetyOpen(true);
  };

  const handleSafetyAction = async (action: SafetyAction) => {
    if (!signedIn) {
      setSafetyOpen(false);
      showToast(
        action === "block"
          ? "가상 체험: 차단 동작을 미리 확인했어요."
          : "가상 체험: 신고 동작을 미리 확인했어요.",
        "info",
      );
      return;
    }
    const profileId = safetyTarget?.candidate.profileId;
    if (!profileId) {
      showToast("안전 조치를 적용할 상대를 확인할 수 없어요.", "error");
      return;
    }
    setBusyAction("safety");
    try {
      const response = await requestJson<ApiSafetyResponse>("/api/safety", {
        method: "POST",
        body: JSON.stringify(
          action === "block"
            ? { action, targetProfileId: profileId }
            : {
                action,
                targetProfileId: profileId,
                reason: "other",
                alsoBlock: false,
              },
        ),
      });
      if (
        (action === "block" && response.blocked !== true) ||
        (action === "report" && response.reported !== true)
      ) {
        throw new ApiRequestError(502);
      }
      setSafetyOpen(false);
      if (action === "block") {
        removeCurrentCandidate(profileId);
        setChatEntries((current) =>
          current.filter(
            (entry) => entry.match.candidate.profileId !== profileId,
          ),
        );
        if (chatMatch?.candidate.profileId === profileId) {
          setChatMatch(null);
          activeMatchIdRef.current = null;
          setActiveMatchId(null);
          setMessages([]);
          setMessageNextBefore(null);
          setMessageDraft("");
          setActiveChat(false);
        }
      }
      showToast(
        action === "block"
          ? "차단했어요. 상대에게는 알리지 않아요."
          : "신고를 접수했어요. 필요한 정보만 검토할게요.",
        "success",
      );
    } catch (error: unknown) {
      showToast(
        operationError(error, "안전 조치를 적용하지 못했어요. 잠시 후 다시 시도해 주세요."),
        "error",
      );
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <main className="app-canvas">
      <aside className="brand-rail" aria-label="IdeaLink 소개">
        <div>
          <a className="wordmark" href="#app-home" aria-label="IdeaLink 홈">
            <span className="brand-dot">i</span>
            IdeaLink
          </a>
          <p className="brand-kicker">취향은 솔직하게, 연결은 다정하게.</p>
        </div>

        <div className="rail-story">
          <span className="eyebrow">오늘의 연결 기준</span>
          <h1>닮아서 편하고,<br />달라서 궁금한 사람.</h1>
          <p>
            보여주고 싶은 정보만 공개하고, 두 사람의 선호를 함께 살펴
            균형 있는 연결을 제안해요.
          </p>
        </div>

        <div className="rail-safety">
          <span className="safety-mark">✓</span>
          <div>
            <strong>정확한 위치는 묻지 않아요</strong>
            <p>지역은 시·도 수준으로만 사용합니다.</p>
          </div>
        </div>
      </aside>

      <section className="phone-stage" id="app-home" aria-label="IdeaLink 앱">
        <div className="phone-shell">
          <header className="app-header">
            <a className="mobile-wordmark" href="#app-home">
              <span className="brand-dot">i</span>
              IdeaLink
            </a>
            <div className="header-actions">
              {!signedIn && <span className="demo-badge">체험 모드</span>}
              <button
                className="round-button"
                type="button"
                onClick={() => setEditorOpen(true)}
                aria-label="내 정보와 선호 조건 편집"
                disabled={signedIn && profileStatus !== "ready" && profileStatus !== "missing"}
              >
                ≡
              </button>
            </div>
          </header>

          <div className="app-content">
            {section === "discover" && (
              currentMatch ? (
                <DiscoverView
                  match={currentMatch}
                  sharedInterests={sharedInterests}
                  onSkip={() => void handleSkip()}
                  onLike={() => void handleLike()}
                  onSafety={() => openSafety(currentMatch)}
                  busy={busyAction === "reaction"}
                />
              ) : (
                <DiscoveryPlaceholder
                  status={discoveryStatus}
                  message={discoveryMessage}
                  onRetry={retryAppData}
                  onProfile={() => {
                    setEditorTab("profile");
                    setEditorOpen(true);
                  }}
                />
              )
            )}

            {!signedIn && section === "likes" && (
              <LikesView
                matches={signedIn ? [] : matches.slice(0, 3)}
                signedIn={signedIn}
                onOpen={(index) => {
                  setCandidateIndex(index);
                  setSection("discover");
                }}
              />
            )}

            {section === "chats" && (
              <ChatsView
                match={chatMatch}
                entries={chatEntries}
                active={activeChat}
                activeMatchId={activeMatchId}
                activeScore={
                  chatEntries.find((entry) => entry.matchId === activeMatchId)
                    ?.compatibilityScore ?? null
                }
                messages={messages}
                draft={messageDraft}
                onOpen={selectChat}
                onBack={() => {
                  setActiveChat(false);
                  setMessageDraft("");
                }}
                onDraft={setMessageDraft}
                onSend={(event) => void sendMessage(event)}
                onSafety={() => openSafety(chatMatch)}
                onRefresh={() => {
                  if (activeMatchId) void loadMessages(activeMatchId);
                }}
                onLoadOlder={loadOlderMessages}
                hasOlder={Boolean(messageNextBefore)}
                historyLoading={messageHistoryLoading}
                onRetry={retryAppData}
                notice={chatNotice}
                sending={busyAction === "message"}
                signedIn={signedIn}
                listStatus={chatListStatus}
                listNotice={chatListNotice}
              />
            )}

            {section === "profile" && (
              <ProfileView
                signedIn={signedIn}
                profile={profile}
                completion={profileCompletion}
                status={profileStatus}
                onEdit={() => setEditorOpen(true)}
                onSafetyGuide={() => setSafetyGuideOpen(true)}
                onRetry={retryAppData}
              />
            )}
          </div>

          <nav className="bottom-nav" aria-label="주요 메뉴">
            {NAV_ITEMS.filter((item) => !signedIn || item.id !== "likes").map((item) => (
              <button
                key={item.id}
                type="button"
                className={section === item.id ? "nav-item is-active" : "nav-item"}
                onClick={() => {
                  setSection(item.id);
                  if (item.id !== "chats") setActiveChat(false);
                }}
                aria-current={section === item.id ? "page" : undefined}
                aria-pressed={section === item.id}
              >
                <span aria-hidden="true">{item.icon}</span>
                {item.label}
                {item.id === "chats" && chatEntries.length > 0 && <i className="nav-dot" />}
              </button>
            ))}
          </nav>
        </div>
      </section>

      <aside className="insight-rail" aria-label="매칭 안내">
        <div className="insight-card featured">
          <span className="eyebrow">서로를 위한 점수</span>
          <div className="insight-score">
            <ScoreRing score={currentMatch?.score ?? 0} />
            <div>
              <strong>양방향 취향 연결도</strong>
              <p>서로의 필수 조건을 통과한 뒤 공개된 공통점을 점수화해요.</p>
            </div>
          </div>
        </div>

        <div className="insight-card">
          <span className="eyebrow">공개 범위</span>
          <ul className="privacy-list">
            <li><span>●</span> 정확한 생년월일은 비공개</li>
            <li><span>●</span> 종교·키는 선택 입력</li>
            <li><span>●</span> 좋아요는 매칭 전까지 비공개</li>
          </ul>
        </div>

        <p className="fiction-note">
          {signedIn
            ? "추천에는 상대가 직접 공개한 정보만 표시됩니다."
            : "화면 속 모든 프로필과 대화는 기능을 보여주기 위한 가상 데이터입니다."}
        </p>
      </aside>

      {editorOpen && (
        <ProfileEditor
          tab={editorTab}
          profile={profile}
          preferences={preferences}
          adultConfirmed={adultConfirmed}
          saving={busyAction === "profile"}
          onTab={setEditorTab}
          onClose={() => setEditorOpen(false)}
          onProfile={setProfile}
          onPreferences={setPreferences}
          onAdultConfirmed={setAdultConfirmed}
          onToggle={toggleCollectionValue}
          onSubmit={(event) => void saveProfile(event)}
        />
      )}

      {matchOpen && currentMatch && (
        <MatchDialog
          match={currentMatch}
          onClose={() => {
            setMatchOpen(false);
            if (signedIn) {
              removeCurrentCandidate(currentMatch.candidate.profileId);
            } else {
              nextCandidate();
            }
          }}
          onChat={openChat}
        />
      )}

      {safetyOpen && safetyTarget && (
        <SafetyDialog
          targetAlias={cleanAlias(safetyTarget.candidate.alias)}
          onClose={() => setSafetyOpen(false)}
          onAction={(action) => void handleSafetyAction(action)}
          busy={busyAction === "safety"}
        />
      )}

      {safetyGuideOpen && (
        <SafetyGuideDialog onClose={() => setSafetyGuideOpen(false)} />
      )}

      {toast && (
        <div className={`toast ${toast.kind}`} role="status">
          <span>{toast.kind === "success" ? "✓" : toast.kind === "error" ? "!" : "i"}</span>
          {toast.message}
        </div>
      )}
    </main>
  );
}

function DiscoveryPlaceholder({
  status,
  message,
  onProfile,
  onRetry,
}: {
  status: LoadStatus;
  message: string;
  onProfile: () => void;
  onRetry: () => void;
}) {
  return (
    <section className="simple-view" aria-labelledby="discover-empty-title">
      <div className="section-heading roomy">
        <div>
          <span className="eyebrow">오늘의 추천</span>
          <h2 id="discover-empty-title">
            {status === "loading" ? "연결을 찾고 있어요" : "추천 상태"}
          </h2>
        </div>
      </div>
      <div className="chat-callout" role={status === "error" ? "alert" : "status"}>
        <span>{status === "loading" ? "…" : status === "error" ? "!" : "◇"}</span>
        <div>
          <strong>{message}</strong>
          <p>인증 사용자는 서버 응답 없이 가상 추천으로 전환되지 않아요.</p>
        </div>
      </div>
      {status === "missing" && (
        <button type="button" className="primary-button" onClick={onProfile}>
          내 정보와 선호 조건 확인하기
        </button>
      )}
      {status === "error" && (
        <button type="button" className="primary-button" onClick={onRetry}>
          다시 시도하기
        </button>
      )}
    </section>
  );
}

function DiscoverView({
  match,
  sharedInterests,
  onSkip,
  onLike,
  onSafety,
  busy,
}: {
  match: UiMatch;
  sharedInterests: string[];
  onSkip: () => void;
  onLike: () => void;
  onSafety: () => void;
  busy: boolean;
}) {
  const { candidate } = match;
  const metadata = [
    candidate.region,
    candidate.heightCm === null ? null : `${candidate.heightCm}cm`,
    candidate.relationshipGoal,
  ].filter((value): value is string => Boolean(value));

  return (
    <section className="discover-view" aria-labelledby="discover-title">
      <div className="section-heading">
        <div>
          <span className="eyebrow">오늘의 추천</span>
          <h2 id="discover-title">이런 사람은 어때요?</h2>
        </div>
        <span className="daily-count">1 / 5</span>
      </div>

      <article className="profile-card">
        <div className="profile-visual" style={portraitStyle(candidate)}>
          <div className="visual-copy">
            <span className="compatibility-pill">♥ 취향 연결도 {match.score}</span>
            <button
              type="button"
              className="more-button"
              aria-label="안전 메뉴 열기"
              onClick={onSafety}
            >
              ···
            </button>
          </div>
          <span className="visual-orb orb-one" />
          <span className="visual-orb orb-two" />
          <span className="visual-line" />
          <strong className="visual-monogram">{candidate.portrait.mark}</strong>
          <span className="fiction-label">공개 프로필</span>
        </div>

        <div className="profile-body">
          <div className="profile-title-row">
            <div>
              <h3>
                {cleanAlias(candidate.alias)}
                {candidate.age === null ? "" : `, ${candidate.age}`}
              </h3>
              <p>{metadata.length > 0 ? metadata.join(" · ") : "공개된 기본 정보가 없어요"}</p>
            </div>
            <span className="verified-pill">19세 이상 자기확인</span>
          </div>

          <p className="profile-intro">{candidate.introduction}</p>

          <div className="trait-row" aria-label="프로필 특성">
            {candidate.smoking && <span>흡연 {candidate.smoking}</span>}
            {candidate.drinking && <span>음주 {candidate.drinking}</span>}
            {candidate.religion && <span>{candidate.religion}</span>}
            {!candidate.smoking && !candidate.drinking && !candidate.religion && (
              <span>생활 방식 비공개</span>
            )}
          </div>

          <div className="match-reasons">
            <div className="reason-title">
              <span className="spark">✦</span>
              <strong>왜 잘 맞을까요?</strong>
            </div>
            <ul>
              {match.recommendationReasons.slice(0, 2).map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
            {sharedInterests.length > 0 && (
              <div className="shared-row">
                <span>공통 관심사</span>
                {sharedInterests.slice(0, 3).map((interest) => (
                  <b key={interest}>#{interest}</b>
                ))}
              </div>
            )}
          </div>
        </div>
      </article>

      <div className="decision-row" aria-label="추천 응답">
        <button type="button" className="decision-button skip" onClick={onSkip} disabled={busy}>
          <span>×</span>
          다음에
        </button>
        <button type="button" className="decision-button like" onClick={onLike} disabled={busy}>
          <span>♥</span>
          좋아요
        </button>
      </div>
      <p className="decision-hint">서로 좋아요를 보낸 뒤에만 채팅이 열려요.</p>
    </section>
  );
}

function LikesView({
  matches,
  signedIn,
  onOpen,
}: {
  matches: readonly UiMatch[];
  signedIn: boolean;
  onOpen: (index: number) => void;
}) {
  return (
    <section className="simple-view" aria-labelledby="likes-title">
      <div className="section-heading roomy">
        <div>
          <span className="eyebrow">받은 마음</span>
          <h2 id="likes-title">나를 궁금해한 사람</h2>
        </div>
        <span className="count-pill">{matches.length}</span>
      </div>
      <p className="section-description">
        상대의 선호 조건은 공개하지 않고, 두 사람의 공개 정보로만 연결 이유를 보여드려요.
      </p>

      <div className="likes-grid">
        {matches.length === 0 && (
          <div className="chat-callout">
            <span>♡</span>
            <div>
              <strong>
                {signedIn
                  ? "받은 좋아요 목록은 아직 제공되지 않아요."
                  : "가상 추천에서 좋아요 흐름을 체험해 보세요."}
              </strong>
              <p>서버에 없는 좋아요를 데모 데이터로 채우지 않아요.</p>
            </div>
          </div>
        )}
        {matches.map((match, index) => (
          <article
            className="like-card"
            key={match.candidate.profileId ?? match.candidate.alias}
          >
            <Portrait profile={match.candidate} size="medium" />
            <div className="like-card-copy">
              <span className="match-mini">{match.score} 연결</span>
              <h3>
                {cleanAlias(match.candidate.alias)}
                {match.candidate.age === null ? "" : `, ${match.candidate.age}`}
              </h3>
              <p>
                {[match.candidate.region, match.candidate.relationshipGoal]
                  .filter(Boolean)
                  .join(" · ") || "공개 정보 없음"}
              </p>
              <div className="mini-tags">
                {match.candidate.interests.slice(0, 2).map((item) => (
                  <span key={item}>{item}</span>
                ))}
              </div>
            </div>
            <button type="button" onClick={() => onOpen(index)}>
              프로필 보기 <span>→</span>
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

function ChatsView({
  match,
  entries,
  active,
  activeMatchId,
  activeScore,
  messages,
  draft,
  onOpen,
  onBack,
  onDraft,
  onSend,
  onSafety,
  onRefresh,
  onLoadOlder,
  hasOlder,
  historyLoading,
  onRetry,
  notice,
  sending,
  signedIn,
  listStatus,
  listNotice,
}: {
  match: UiMatch | null;
  entries: ChatEntry[];
  active: boolean;
  activeMatchId: string | null;
  activeScore: number | null;
  messages: ChatMessage[];
  draft: string;
  onOpen: (entry: ChatEntry) => void;
  onBack: () => void;
  onDraft: (value: string) => void;
  onSend: (event: FormEvent<HTMLFormElement>) => void;
  onSafety: () => void;
  onRefresh: () => void;
  onLoadOlder: () => void;
  hasOlder: boolean;
  historyLoading: boolean;
  onRetry: () => void;
  notice: string | null;
  sending: boolean;
  signedIn: boolean;
  listStatus: LoadStatus;
  listNotice: string;
}) {
  const messageListRef = useRef<HTMLDivElement>(null);
  const latestMessageId = messages.at(-1)?.id;

  useEffect(() => {
    if (!active || latestMessageId === undefined) return;
    const frame = window.requestAnimationFrame(() => {
      const messageList = messageListRef.current;
      if (messageList) messageList.scrollTop = messageList.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [active, activeMatchId, latestMessageId]);

  if (entries.length === 0) {
    return (
      <section className="simple-view" aria-labelledby="chats-empty-title">
        <div className="section-heading roomy">
          <div>
            <span className="eyebrow">서로의 대화</span>
            <h2 id="chats-empty-title">채팅</h2>
          </div>
          <span className="count-pill">0</span>
        </div>
        <div className="chat-callout" role={listStatus === "error" ? "alert" : "status"}>
          <span>{listStatus === "loading" ? "…" : listStatus === "error" ? "!" : "♡"}</span>
          <div>
            <strong>{listNotice}</strong>
            <p>
              {signedIn && listStatus === "error"
                ? "서버 응답 없이 가상 대화로 전환하지 않아요."
                : signedIn
                  ? "상호 좋아요가 확인되면 이곳에서 대화를 시작할 수 있어요."
                : "가상 추천에서 매칭 흐름을 체험해 보세요."}
            </p>
            {signedIn && listStatus === "error" && (
              <button type="button" className="inline-retry" onClick={onRetry}>
                다시 시도
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  if (!active) {
    return (
      <section className="simple-view" aria-labelledby="chats-title">
        <div className="section-heading roomy">
          <div>
            <span className="eyebrow">서로의 대화</span>
            <h2 id="chats-title">채팅</h2>
          </div>
          <span className="count-pill">{entries.length}</span>
        </div>

        <div className="chat-callout">
          <span>♥</span>
          <div>
            <strong>좋은 대화는 작은 공통점에서 시작돼요</strong>
            <p>개인 연락처나 정확한 위치는 충분히 신뢰가 쌓인 뒤 나눠주세요.</p>
          </div>
        </div>

        {entries.map((entry) => {
          const alias = cleanAlias(entry.match.candidate.alias);
          const isSelected = entry.matchId === activeMatchId;
          const activity = entry.lastMessageAt ?? entry.createdAt;
          return (
            <button
              key={entry.matchId ?? "demo-chat"}
              type="button"
              className="conversation-row"
              onClick={() => onOpen(entry)}
              aria-label={`${alias}님과의 대화 열기`}
            >
              <Portrait profile={entry.match.candidate} size="small" />
              <div>
                <strong>{alias}</strong>
                <p>
                  {isSelected
                    ? messages[messages.length - 1]?.body ?? "대화를 시작해 보세요."
                    : "대화를 열어 메시지를 확인하세요."}
                </p>
              </div>
              <span className="conversation-meta">
                {activity
                  ? new Intl.DateTimeFormat("ko-KR", {
                      month: "numeric",
                      day: "numeric",
                    }).format(new Date(activity * 1_000))
                  : "매치"}
              </span>
            </button>
          );
        })}
      </section>
    );
  }

  if (!match) return null;

  return (
    <section className="chat-room" aria-label={`${cleanAlias(match.candidate.alias)}와의 채팅`}>
      <header className="chat-header">
        <button type="button" onClick={onBack} aria-label="채팅 목록으로 돌아가기">←</button>
        <Portrait profile={match.candidate} size="small" />
        <div>
          <strong>{cleanAlias(match.candidate.alias)}</strong>
          <span>매칭됨 · 10초마다 새 메시지 확인</span>
        </div>
        <div className="chat-header-actions">
          <button type="button" onClick={onRefresh} aria-label="메시지 새로고침">↻</button>
          <button type="button" onClick={onSafety} aria-label="채팅 안전 메뉴">···</button>
        </div>
      </header>

      <div className="chat-safety-note">
        연락처·계좌·정확한 위치 공유를 재촉하면 대화를 멈추고 신고해 주세요.
      </div>

      <div className="message-list" aria-live="polite" ref={messageListRef}>
        {activeScore === null ? (
          <div className="match-day">상호 좋아요로 연결된 대화</div>
        ) : (
          <div className="match-day">오늘, 취향 연결도 {activeScore}</div>
        )}
        {hasOlder && (
          <button
            type="button"
            className="older-messages-button"
            onClick={onLoadOlder}
            disabled={historyLoading}
          >
            {historyLoading ? "이전 메시지 불러오는 중…" : "이전 메시지 보기"}
          </button>
        )}
        {notice && <div className="match-day">{notice}</div>}
        {messages.map((message) => (
          <div key={message.id} className={message.mine ? "message-row mine" : "message-row"}>
            <div className="message-bubble">{message.body}</div>
            <time>{message.time}</time>
          </div>
        ))}
      </div>

      <form className="message-form" onSubmit={onSend}>
        <label className="sr-only" htmlFor="message-input">메시지</label>
        <input
          id="message-input"
          value={draft}
          onChange={(event) => onDraft(event.target.value)}
          placeholder="다정한 첫마디를 건네보세요"
          autoComplete="off"
          maxLength={500}
          disabled={sending}
        />
        <button type="submit" aria-label="메시지 보내기" disabled={sending}>↑</button>
      </form>
    </section>
  );
}

function ProfileView({
  signedIn,
  profile,
  completion,
  status,
  onEdit,
  onSafetyGuide,
  onRetry,
}: {
  signedIn: boolean;
  profile: ProfileState;
  completion: number;
  status: LoadStatus;
  onEdit: () => void;
  onSafetyGuide: () => void;
  onRetry: () => void;
}) {
  return (
    <section className="simple-view profile-view" aria-labelledby="profile-title">
      <div className="section-heading roomy">
        <div>
          <span className="eyebrow">나답게, 필요한 만큼만</span>
          <h2 id="profile-title">내 정보</h2>
        </div>
        <button type="button" className="text-button" onClick={onEdit} disabled={signedIn && status !== "ready" && status !== "missing"}>편집</button>
      </div>

      {!signedIn && (
        <div className="signin-card">
          <span className="signin-icon">↗</span>
          <div>
            <strong>지금은 안전한 체험 모드예요</strong>
            <p>입력한 정보는 이 화면에만 임시 반영돼요.</p>
          </div>
          <a href="/signin-with-chatgpt?return_to=%2F">로그인</a>
        </div>
      )}

      {signedIn && status !== "ready" && (
        <div className="signin-card" role={status === "error" ? "alert" : "status"}>
          <span className="signin-icon">{status === "loading" ? "…" : "!"}</span>
          <div>
            <strong>
              {status === "loading"
                ? "내 정보를 불러오는 중이에요"
                : status === "missing"
                  ? "프로필을 완성해 주세요"
                  : "내 정보를 불러오지 못했어요"}
            </strong>
            <p>서버 응답 없이 가상 내 정보로 표시하지 않아요.</p>
            {status === "error" && (
              <button type="button" className="inline-retry" onClick={onRetry}>
                다시 시도
              </button>
            )}
          </div>
        </div>
      )}

      {(!signedIn || status === "ready") && <article className="my-profile-card">
        <div className="my-avatar">나</div>
        <div className="my-profile-copy">
          <h3>{cleanAlias(profile.alias)}, {profile.age}</h3>
          <p>{profile.region} · {profile.height}cm · {profile.goal}</p>
          <div className="completion-row">
            <div><span style={{ width: `${completion}%` }} /></div>
            <b>{completion}% 완성</b>
          </div>
        </div>
      </article>}

      {(!signedIn || status === "ready") && <div className="profile-info-card">
        <div className="profile-info-header">
          <strong>생활과 가치관</strong>
          <span>공개 범위 설정 가능</span>
        </div>
        <dl>
          <div><dt>흡연</dt><dd>{profile.smoking}</dd></div>
          <div><dt>음주</dt><dd>{profile.drinking}</dd></div>
          <div><dt>종교</dt><dd>{profile.religion}</dd></div>
          <div><dt>스타일</dt><dd>{profile.styles.join(" · ")}</dd></div>
        </dl>
      </div>}

      <div className="settings-list">
        <button type="button" onClick={onEdit} disabled={signedIn && status !== "ready" && status !== "missing"}>
          <span>◇</span><div><strong>원하는 상대 설정</strong><p>필수 조건과 선호도를 따로 정해요</p></div><i>→</i>
        </button>
        <button type="button" onClick={onSafetyGuide}>
          <span>✓</span><div><strong>안전 이용 안내</strong><p>개인정보 보호와 상대별 신고 방법 확인</p></div><i>→</i>
        </button>
      </div>
    </section>
  );
}

function ProfileEditor({
  tab,
  profile,
  preferences,
  adultConfirmed,
  saving,
  onTab,
  onClose,
  onProfile,
  onPreferences,
  onAdultConfirmed,
  onToggle,
  onSubmit,
}: {
  tab: EditorTab;
  profile: ProfileState;
  preferences: PreferenceState;
  adultConfirmed: boolean;
  saving: boolean;
  onTab: (tab: EditorTab) => void;
  onClose: () => void;
  onProfile: React.Dispatch<React.SetStateAction<ProfileState>>;
  onPreferences: React.Dispatch<React.SetStateAction<PreferenceState>>;
  onAdultConfirmed: (confirmed: boolean) => void;
  onToggle: (key: "styles" | "interests", value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const togglePreference = <
    Key extends
      | "preferredGenders"
      | "preferredRelationshipGoals"
      | "preferredResidences"
      | "preferredSmoking"
      | "preferredDrinking"
      | "preferredReligions",
  >(
    key: Key,
    value: PreferenceState[Key][number],
  ) => {
    onPreferences((current) => {
      const selected = current[key] as Array<PreferenceState[Key][number]>;
      return {
        ...current,
        [key]: selected.includes(value)
          ? selected.filter((item) => item !== value)
          : [...selected, value],
      };
    });
  };

  const toggleVisibleField = (field: ApiVisibleField) => {
    onProfile((current) => ({
      ...current,
      visibleFields: current.visibleFields.includes(field)
        ? current.visibleFields.filter((item) => item !== field)
        : [...current.visibleFields, field],
    }));
  };

  return (
    <div className="modal-layer" role="presentation">
      <EscapeListener onEscape={onClose} />
      <div className="sheet editor-sheet" role="dialog" aria-modal="true" aria-labelledby="editor-title">
        <div className="sheet-handle" />
        <header className="sheet-header">
          <div>
            <span className="eyebrow">프로필 완성도 82%</span>
            <h2 id="editor-title">나와 잘 맞는 사람 찾기</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="편집 닫기">×</button>
        </header>

        <div className="editor-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "profile"} onClick={() => onTab("profile")}>내 정보</button>
          <button type="button" role="tab" aria-selected={tab === "preferences"} onClick={() => onTab("preferences")}>원하는 상대</button>
        </div>

        <form onSubmit={onSubmit}>
          <div className="editor-scroll">
            {tab === "profile" ? (
              <>
                <div className="privacy-banner">
                  <span>✓</span>
                  <p><strong>선택한 항목만 공개돼요.</strong> 정확한 생년월일과 위치는 상대에게 보이지 않아요.</p>
                </div>

                <label className="field-block">
                  <span>프로필 별칭</span>
                  <input
                    value={cleanAlias(profile.alias)}
                    onChange={(event) => onProfile((current) => ({ ...current, alias: event.target.value }))}
                    minLength={2}
                    maxLength={30}
                    placeholder="사용할 별칭"
                    required
                  />
                </label>

                <label className="field-block">
                  <span>성별 <small>직접 입력한 값만 사용</small></span>
                  <select
                    value={profile.gender}
                    onChange={(event) =>
                      onProfile((current) => ({
                        ...current,
                        gender: event.target.value as ApiGender,
                      }))
                    }
                  >
                    {(Object.keys(GENDER_LABELS) as ApiGender[]).map((gender) => (
                      <option key={gender} value={gender}>{GENDER_LABELS[gender]}</option>
                    ))}
                  </select>
                </label>

                <div className="field-grid">
                  <label className="field-block">
                    <span>나이 <small>나이만 표시</small></span>
                    <select value={profile.age} onChange={(event) => onProfile((current) => ({ ...current, age: Number(event.target.value) }))}>
                      {Array.from({ length: 81 }, (_, index) => index + 19).map((age) => <option key={age} value={age}>{age}세</option>)}
                    </select>
                  </label>
                  <label className="field-block">
                    <span>거주 지역 <small>시·도만</small></span>
                    <select value={profile.region} onChange={(event) => onProfile((current) => ({ ...current, region: event.target.value }))}>
                      {REGION_OPTIONS.map((region) => <option key={region}>{region}</option>)}
                    </select>
                  </label>
                </div>

                <label className="field-block range-field">
                  <span>키 <strong>{profile.height}cm</strong></span>
                  <input type="range" min="120" max="230" value={profile.height} onChange={(event) => onProfile((current) => ({ ...current, height: Number(event.target.value) }))} />
                  <div><small>120cm</small><small>230cm</small></div>
                </label>

                <OptionField label="원하는 관계" options={Object.keys(GOAL_TO_API) as GoalLabel[]} value={profile.goal} onChange={(goal) => onProfile((current) => ({ ...current, goal }))} />
                <OptionField label="흡연" options={Object.keys(SMOKING_TO_API) as SmokingLabel[]} value={profile.smoking} onChange={(smoking) => onProfile((current) => ({ ...current, smoking }))} />
                <OptionField label="음주" options={Object.keys(DRINKING_TO_API) as DrinkingLabel[]} value={profile.drinking} onChange={(drinking) => onProfile((current) => ({ ...current, drinking }))} />
                <OptionField label="종교 (기본 비공개)" options={Object.keys(RELIGION_TO_API) as ReligionLabel[]} value={profile.religion} onChange={(religion) => onProfile((current) => ({ ...current, religion }))} />

                <ChipField label="나를 표현하는 스타일" options={STYLE_OPTIONS} selected={profile.styles} onToggle={(value) => onToggle("styles", value)} />
                <ChipField label="좋아하는 것" options={INTEREST_OPTIONS} selected={profile.interests} onToggle={(value) => onToggle("interests", value)} />

                <label className="field-block">
                  <span>외모·스타일 자기소개 <small>직접 작성한 내용만 사용</small></span>
                  <textarea
                    value={profile.appearance}
                    onChange={(event) => onProfile((current) => ({ ...current, appearance: event.target.value }))}
                    maxLength={500}
                    placeholder="예: 안경을 쓰고 단정한 스타일을 좋아해요"
                  />
                </label>
                <label className="field-block">
                  <span>소개</span>
                  <textarea
                    value={profile.bio}
                    onChange={(event) => onProfile((current) => ({ ...current, bio: event.target.value }))}
                    maxLength={1000}
                    placeholder="서로 존중하는 대화를 기대해요"
                  />
                </label>

                <fieldset className="option-field">
                  <legend>공개 범위 <small>종교는 기본 비공개</small></legend>
                  <div className="chip-select-grid">
                    {([
                      ["age", "나이"],
                      ["gender", "성별"],
                      ["residence", "시·도"],
                      ["relationshipGoal", "관계 목적"],
                      ["smoking", "흡연"],
                      ["drinking", "음주"],
                      ["heightCm", "키"],
                      ["religion", "종교"],
                      ["appearance", "외모·스타일"],
                      ["bio", "소개"],
                      ["interests", "관심사"],
                    ] as const).map(([field, label]) => {
                      const selected = profile.visibleFields.includes(field);
                      return (
                        <button
                          key={field}
                          type="button"
                          className={selected ? "is-selected" : ""}
                          aria-pressed={selected}
                          onClick={() => toggleVisibleField(field)}
                        >
                          {selected ? "✓ " : "+ "}{label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              </>
            ) : (
              <>
                <div className="preference-intro">
                  <span>✦</span>
                  <div><strong>선택한 조건은 모두 필수로 적용돼요</strong><p>두 사람 모두 서로의 범위를 충족할 때만 추천하며, 선택하지 않은 생활 조건은 제한하지 않아요.</p></div>
                </div>

                <LabeledChipField
                  label="원하는 상대"
                  options={(Object.keys(GENDER_LABELS) as ApiGender[]).map((value) => ({ value, label: GENDER_LABELS[value] }))}
                  selected={preferences.preferredGenders}
                  onToggle={(value) => togglePreference("preferredGenders", value)}
                />
                <LabeledChipField
                  label="원하는 관계 목적"
                  options={(Object.keys(API_TO_GOAL) as ApiRelationshipGoal[]).map((value) => ({ value, label: API_TO_GOAL[value] }))}
                  selected={preferences.preferredRelationshipGoals}
                  onToggle={(value) => togglePreference("preferredRelationshipGoals", value)}
                />

                <div className="preference-card">
                  <div className="preference-card-title"><strong>나이 범위</strong><span className="optional-label">19세 이상</span></div>
                  <div className="range-values">
                    <select aria-label="최소 선호 나이" value={preferences.minAge} onChange={(event) => onPreferences((current) => ({ ...current, minAge: Number(event.target.value) }))}>{Array.from({ length: 81 }, (_, index) => index + 19).map((age) => <option key={age}>{age}</option>)}</select>
                    <i>—</i>
                    <select aria-label="최대 선호 나이" value={preferences.maxAge} onChange={(event) => onPreferences((current) => ({ ...current, maxAge: Number(event.target.value) }))}>{Array.from({ length: 81 }, (_, index) => index + 19).map((age) => <option key={age}>{age}</option>)}</select>
                  </div>
                </div>

                <div className="preference-card">
                  <div className="preference-card-title"><strong>키 범위</strong><span className="optional-label">120–230cm</span></div>
                  <div className="range-values">
                    <input aria-label="최소 선호 키" type="number" min="120" max="230" value={preferences.minHeightCm} onChange={(event) => onPreferences((current) => ({ ...current, minHeightCm: Number(event.target.value) }))} />
                    <i>—</i>
                    <input aria-label="최대 선호 키" type="number" min="120" max="230" value={preferences.maxHeightCm} onChange={(event) => onPreferences((current) => ({ ...current, maxHeightCm: Number(event.target.value) }))} />
                  </div>
                </div>

                <ChipField label="선호 지역 (시·도)" options={REGION_OPTIONS} selected={preferences.preferredResidences} onToggle={(value) => togglePreference("preferredResidences", value)} />
                <LabeledChipField label="선호 흡연 방식" options={(Object.keys(API_TO_SMOKING) as ApiSmoking[]).map((value) => ({ value, label: API_TO_SMOKING[value] }))} selected={preferences.preferredSmoking} onToggle={(value) => togglePreference("preferredSmoking", value)} />
                <LabeledChipField label="선호 음주 방식" options={(Object.keys(API_TO_DRINKING) as ApiDrinking[]).map((value) => ({ value, label: API_TO_DRINKING[value] }))} selected={preferences.preferredDrinking} onToggle={(value) => togglePreference("preferredDrinking", value)} />
                <LabeledChipField label="선호 종교 (선택)" options={(Object.keys(API_TO_RELIGION) as ApiReligion[]).map((value) => ({ value, label: API_TO_RELIGION[value] }))} selected={preferences.preferredReligions} onToggle={(value) => togglePreference("preferredReligions", value)} />

                <label className="field-block">
                  <span>원하는 외모·스타일 메모 <small>저장만 되며 현재 자동 매칭에는 사용되지 않음</small></span>
                  <textarea value={preferences.desiredAppearance} onChange={(event) => onPreferences((current) => ({ ...current, desiredAppearance: event.target.value }))} maxLength={500} placeholder="예: 자연스럽고 편안한 스타일" />
                </label>
                <label className="field-block">
                  <span>대화 전 확인할 조건 메모 <small>비공개이며 자동 제외 조건이 아님</small></span>
                  <textarea value={preferences.dealbreakers} onChange={(event) => onPreferences((current) => ({ ...current, dealbreakers: event.target.value }))} maxLength={500} />
                </label>

                <p className="algorithm-note">선택형 조건과 범위는 양쪽의 필수 필터로 적용합니다. 원하는 외모·스타일 및 대화 전 확인 메모는 현재 저장만 되며 자동 필터나 점수에 반영되지 않습니다. 얼굴 분석이나 외모 점수도 사용하지 않아요.</p>
              </>
            )}
          </div>

          <div className="sheet-footer">
            <label className="privacy-banner">
              <input
                type="checkbox"
                checked={adultConfirmed}
                onChange={(event) => onAdultConfirmed(event.target.checked)}
                required
              />
              <p><strong>본인은 만 19세 이상입니다.</strong> 외부 기관의 성인 인증이 아닌 자기확인 항목이에요.</p>
            </label>
            <button type="submit" className="primary-button" disabled={saving}>
              {saving ? "저장 중…" : "저장하고 추천 새로 받기"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function OptionField<Value extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly Value[];
  value: Value;
  onChange: (value: Value) => void;
}) {
  return (
    <fieldset className="option-field">
      <legend>{label}</legend>
      <div className="option-grid">
        {options.map((option) => (
          <button key={option} type="button" className={value === option ? "is-selected" : ""} aria-pressed={value === option} onClick={() => onChange(option)}>{option}</button>
        ))}
      </div>
    </fieldset>
  );
}

function ChipField<Value extends string>({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string;
  options: readonly Value[];
  selected: readonly Value[];
  onToggle: (value: Value) => void;
}) {
  return (
    <fieldset className="option-field">
      <legend>{label}</legend>
      <div className="chip-select-grid">
        {options.map((option) => (
          <button key={option} type="button" className={selected.includes(option) ? "is-selected" : ""} aria-pressed={selected.includes(option)} onClick={() => onToggle(option)}>{selected.includes(option) ? "✓ " : "+ "}{option}</button>
        ))}
      </div>
    </fieldset>
  );
}

function LabeledChipField<Value extends string>({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string;
  options: readonly { value: Value; label: string }[];
  selected: readonly Value[];
  onToggle: (value: Value) => void;
}) {
  return (
    <fieldset className="option-field">
      <legend>{label}</legend>
      <div className="chip-select-grid">
        {options.map((option) => {
          const isSelected = selected.includes(option.value);
          return (
            <button
              key={option.value}
              type="button"
              className={isSelected ? "is-selected" : ""}
              aria-pressed={isSelected}
              onClick={() => onToggle(option.value)}
            >
              {isSelected ? "✓ " : "+ "}{option.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function MatchDialog({
  match,
  onClose,
  onChat,
}: {
  match: UiMatch;
  onClose: () => void;
  onChat: () => void;
}) {
  return (
    <div className="modal-layer centered" role="presentation">
      <EscapeListener onEscape={onClose} />
      <div className="dialog match-dialog" role="dialog" aria-modal="true" aria-labelledby="match-title">
        <button type="button" className="dialog-close" onClick={onClose} aria-label="매칭 알림 닫기">×</button>
        <span className="match-confetti confetti-one" />
        <span className="match-confetti confetti-two" />
        <span className="match-confetti confetti-three" />
        <div className="paired-portraits">
          <div className="my-match-avatar">나</div>
          <Portrait profile={match.candidate} size="medium" />
          <span>♥</span>
        </div>
        <span className="eyebrow">서로의 마음이 닿았어요</span>
        <h2 id="match-title">새로운 연결!</h2>
        <p><strong>{cleanAlias(match.candidate.alias)}</strong>님도 회원님을 궁금해했어요.<br />공통 관심사로 가볍게 인사해보세요.</p>
        <button type="button" className="primary-button" onClick={onChat}>대화 시작하기</button>
        <button type="button" className="secondary-button" onClick={onClose}>조금 더 둘러보기</button>
      </div>
    </div>
  );
}

function SafetyDialog({
  targetAlias,
  onClose,
  onAction,
  busy,
}: {
  targetAlias: string;
  onClose: () => void;
  onAction: (action: SafetyAction) => void;
  busy: boolean;
}) {
  return (
    <div className="modal-layer centered" role="presentation">
      <EscapeListener onEscape={onClose} />
      <div className="dialog safety-dialog" role="dialog" aria-modal="true" aria-labelledby="safety-title">
        <button type="button" className="dialog-close" onClick={onClose} aria-label="안전 메뉴 닫기">×</button>
        <span className="safety-dialog-icon">✓</span>
        <h2 id="safety-title">{targetAlias}님 안전 메뉴</h2>
        <p><strong>{targetAlias}님</strong>과의 연결에 적용됩니다. 불편한 상황에는 설명 없이도 연결을 멈출 수 있고, 차단 여부는 상대에게 알리지 않습니다.</p>
        <div className="safety-actions">
          <button type="button" onClick={onClose} disabled={busy}><span>←</span><div><strong>계속 이용하기</strong><small>아무 조치 없이 닫기</small></div><i>→</i></button>
          <button type="button" onClick={() => onAction("report")} disabled={busy}><span>!</span><div><strong>신고하기</strong><small>운영팀 검토 요청</small></div><i>→</i></button>
          <button type="button" className="danger-action" onClick={() => onAction("block")} disabled={busy}><span>×</span><div><strong>차단하기</strong><small>추천과 채팅 모두 중단</small></div><i>→</i></button>
        </div>
      </div>
    </div>
  );
}

function SafetyGuideDialog({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-layer centered" role="presentation">
      <EscapeListener onEscape={onClose} />
      <div className="dialog safety-dialog" role="dialog" aria-modal="true" aria-labelledby="safety-guide-title">
        <button type="button" className="dialog-close" onClick={onClose} aria-label="안전 이용 안내 닫기">×</button>
        <span className="safety-dialog-icon">✓</span>
        <h2 id="safety-guide-title">안전 이용 안내</h2>
        <p>상대별 신고와 차단은 추천 카드의 더보기 또는 채팅방 오른쪽 위 안전 메뉴에서 진행할 수 있어요.</p>
        <ul className="safety-guide-list">
          <li>연락처·계좌·정확한 위치를 서둘러 공유하지 마세요.</li>
          <li>금전 요구나 위협이 있으면 대화를 멈추고 해당 상대의 안전 메뉴에서 신고하세요.</li>
          <li>프로필 공개 범위는 내 정보 편집에서 언제든 조정할 수 있어요.</li>
        </ul>
        <button type="button" className="primary-button" onClick={onClose}>확인했어요</button>
      </div>
    </div>
  );
}
