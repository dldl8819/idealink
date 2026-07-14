import {
  DRINKING_OPTIONS,
  DEFAULT_VISIBLE_FIELDS,
  GENDERS,
  RELATIONSHIP_GOALS,
  RELIGION_OPTIONS,
  RESIDENCE_REGIONS,
  SMOKING_OPTIONS,
  VISIBLE_PROFILE_FIELDS,
  type DrinkingOption,
  type Gender,
  type ReligionOption,
  type RelationshipGoal,
  type ResidenceRegion,
  type SmokingOption,
  type VisibleProfileField,
  type preferences,
  type profiles,
} from "@/db/schema";
import { ApiError } from "@/lib/server/api";
import {
  enumArray,
  enumValue,
  integerValue,
  objectValue,
  optionalString,
  requiredString,
  stringArray,
  type JsonObject,
} from "@/lib/server/validation";

export type ProfileInput = {
  nickname: string;
  birthYear: number;
  gender: Gender;
  relationshipGoal: RelationshipGoal;
  heightCm: number;
  residence: ResidenceRegion;
  smoking: SmokingOption;
  drinking: DrinkingOption;
  religion: ReligionOption;
  appearance: string;
  styleTags: string[];
  bio: string;
  interests: string[];
  visibleFields: VisibleProfileField[];
};

export type PreferenceInput = {
  preferredGenders: Gender[];
  preferredRelationshipGoals: RelationshipGoal[];
  minAge: number;
  maxAge: number;
  minHeightCm: number;
  maxHeightCm: number;
  preferredResidences: ResidenceRegion[];
  preferredSmoking: SmokingOption[];
  preferredDrinking: DrinkingOption[];
  preferredReligions: ReligionOption[];
  desiredAppearance: string;
  dealbreakers: string;
};

export function parseProfileInput(value: unknown): ProfileInput {
  const input = objectValue(value, "profile");
  const maximumBirthYear = new Date().getUTCFullYear() - 19;

  return {
    nickname: requiredString(input, "nickname", 2, 30),
    birthYear: integerValue(input, "birthYear", 1900, maximumBirthYear),
    gender: enumValue(input, "gender", GENDERS),
    relationshipGoal: enumValue(
      input,
      "relationshipGoal",
      RELATIONSHIP_GOALS,
    ),
    heightCm: integerValue(input, "heightCm", 120, 230),
    residence: enumValue(input, "residence", RESIDENCE_REGIONS),
    smoking: enumValue(input, "smoking", SMOKING_OPTIONS),
    drinking: enumValue(input, "drinking", DRINKING_OPTIONS),
    religion: enumValue(input, "religion", RELIGION_OPTIONS),
    appearance: optionalString(input, "appearance", 500),
    styleTags:
      input.styleTags === undefined
        ? []
        : stringArray(input, "styleTags", {
            maxItems: 8,
            itemMaxLength: 30,
          }),
    bio: optionalString(input, "bio", 1_000),
    interests: stringArray(input, "interests", {
      maxItems: 12,
      itemMaxLength: 30,
    }),
    visibleFields:
      input.visibleFields === undefined
        ? [...DEFAULT_VISIBLE_FIELDS]
        : enumArray(input, "visibleFields", VISIBLE_PROFILE_FIELDS),
  };
}

export function parsePreferenceInput(value: unknown): PreferenceInput {
  const input = objectValue(value, "preferences");
  const minAge = integerValue(input, "minAge", 19, 99);
  const maxAge = integerValue(input, "maxAge", 19, 99);
  const minHeightCm = integerValue(input, "minHeightCm", 120, 230);
  const maxHeightCm = integerValue(input, "maxHeightCm", 120, 230);
  if (minAge > maxAge || minHeightCm > maxHeightCm) {
    throw new ApiError(
      400,
      "invalid_request",
      "Preference minimums cannot exceed maximums.",
    );
  }

  return {
    preferredGenders: enumArray(input, "preferredGenders", GENDERS, {
      minItems: 1,
    }),
    preferredRelationshipGoals: enumArray(
      input,
      "preferredRelationshipGoals",
      RELATIONSHIP_GOALS,
      { minItems: 1 },
    ),
    minAge,
    maxAge,
    minHeightCm,
    maxHeightCm,
    preferredResidences: enumArray(
      input,
      "preferredResidences",
      RESIDENCE_REGIONS,
    ),
    preferredSmoking: enumArray(input, "preferredSmoking", SMOKING_OPTIONS),
    preferredDrinking: enumArray(input, "preferredDrinking", DRINKING_OPTIONS),
    preferredReligions: enumArray(
      input,
      "preferredReligions",
      RELIGION_OPTIONS,
    ),
    desiredAppearance: optionalString(input, "desiredAppearance", 500),
    dealbreakers: optionalString(input, "dealbreakers", 500),
  };
}

export function profileAndPreferencesFromBody(body: JsonObject): {
  profile: ProfileInput;
  preferences: PreferenceInput;
} {
  if (body.adultConfirmed !== true) {
    throw new ApiError(
      400,
      "adult_confirmation_required",
      "You must confirm that you are at least 19 years old.",
    );
  }

  return {
    profile: parseProfileInput(body.profile),
    preferences: parsePreferenceInput(body.preferences),
  };
}

type ProfileRow = typeof profiles.$inferSelect;
type PreferenceRow = typeof preferences.$inferSelect;

export function ageFromBirthYear(birthYear: number): number {
  return new Date().getUTCFullYear() - birthYear;
}

export function toPublicProfile(profile: ProfileRow) {
  const visible = new Set(profile.visibleFields);
  return {
    id: profile.publicId,
    nickname: profile.nickname,
    age: visible.has("age") ? ageFromBirthYear(profile.birthYear) : null,
    gender: visible.has("gender") ? profile.gender : null,
    relationshipGoal: visible.has("relationshipGoal")
      ? profile.relationshipGoal
      : null,
    heightCm: visible.has("heightCm") ? profile.heightCm : null,
    residence: visible.has("residence") ? profile.residence : null,
    smoking: visible.has("smoking") ? profile.smoking : null,
    drinking: visible.has("drinking") ? profile.drinking : null,
    religion: visible.has("religion") ? profile.religion : null,
    appearance: visible.has("appearance") ? profile.appearance : null,
    styleTags: visible.has("appearance") ? profile.styleTags : null,
    bio: visible.has("bio") ? profile.bio : null,
    interests: visible.has("interests") ? profile.interests : null,
  };
}

export function toOwnProfile(profile: ProfileRow) {
  return {
    nickname: profile.nickname,
    birthYear: profile.birthYear,
    gender: profile.gender,
    relationshipGoal: profile.relationshipGoal,
    heightCm: profile.heightCm,
    residence: profile.residence,
    smoking: profile.smoking,
    drinking: profile.drinking,
    religion: profile.religion,
    appearance: profile.appearance,
    styleTags: profile.styleTags,
    bio: profile.bio,
    interests: profile.interests,
    visibleFields: profile.visibleFields,
  };
}

export function toPreferenceResponse(preference: PreferenceRow) {
  return {
    preferredGenders: preference.preferredGenders,
    preferredRelationshipGoals: preference.preferredRelationshipGoals,
    minAge: preference.minAge,
    maxAge: preference.maxAge,
    minHeightCm: preference.minHeightCm,
    maxHeightCm: preference.maxHeightCm,
    preferredResidences: preference.preferredResidences,
    preferredSmoking: preference.preferredSmoking,
    preferredDrinking: preference.preferredDrinking,
    preferredReligions: preference.preferredReligions,
    desiredAppearance: preference.desiredAppearance,
    dealbreakers: preference.dealbreakers,
  };
}
