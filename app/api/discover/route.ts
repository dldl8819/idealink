import { desc, eq, inArray, ne, or } from "drizzle-orm";

import { getDb } from "@/db";
import {
  blocks,
  preferences,
  profiles,
  reactions,
} from "@/db/schema";
import { ApiError, apiJson, withApi } from "@/lib/server/api";
import { requireApiUserId } from "@/lib/server/auth";
import { ageFromBirthYear, toPublicProfile } from "@/lib/server/profile";

export const dynamic = "force-dynamic";

type ProfileRow = typeof profiles.$inferSelect;
type PreferenceRow = typeof preferences.$inferSelect;

function includesNormalized(values: string[], target: string): boolean {
  const normalizedTarget = target.toLocaleLowerCase();
  return values.some((value) => value.toLocaleLowerCase() === normalizedTarget);
}

function preferenceAccepts(
  preference: PreferenceRow,
  profile: ProfileRow,
): boolean {
  const age = ageFromBirthYear(profile.birthYear);
  return (
    preference.preferredGenders.includes(profile.gender) &&
    preference.preferredRelationshipGoals.includes(profile.relationshipGoal) &&
    age >= preference.minAge &&
    age <= preference.maxAge &&
    profile.heightCm >= preference.minHeightCm &&
    profile.heightCm <= preference.maxHeightCm &&
    (preference.preferredResidences.length === 0 ||
      preference.preferredResidences.includes(profile.residence)) &&
    (preference.preferredSmoking.length === 0 ||
      preference.preferredSmoking.includes(profile.smoking)) &&
    (preference.preferredDrinking.length === 0 ||
      preference.preferredDrinking.includes(profile.drinking)) &&
    (preference.preferredReligions.length === 0 ||
      preference.preferredReligions.includes(profile.religion))
  );
}

function compatibility(
  me: ProfileRow,
  candidate: ProfileRow,
): { score: number; tags: string[] } {
  let score = 50;
  const tags: string[] = [];
  const candidateVisible = new Set(candidate.visibleFields);
  const myVisible = new Set(me.visibleFields);
  const mutuallyVisible = (field: (typeof me.visibleFields)[number]) =>
    candidateVisible.has(field) && myVisible.has(field);

  if (
    mutuallyVisible("relationshipGoal") &&
    me.relationshipGoal === candidate.relationshipGoal
  ) {
    score += 14;
    tags.push("relationshipGoal");
  }

  if (mutuallyVisible("residence") && me.residence === candidate.residence) {
    score += 12;
    tags.push("location");
  }
  if (mutuallyVisible("smoking") && me.smoking === candidate.smoking) {
    score += 8;
    tags.push("smoking");
  }
  if (mutuallyVisible("drinking") && me.drinking === candidate.drinking) {
    score += 8;
    tags.push("drinking");
  }
  if (mutuallyVisible("religion") && me.religion === candidate.religion) {
    score += 8;
    tags.push("religion");
  }
  if (
    mutuallyVisible("interests") &&
    me.interests.some((interest) =>
      includesNormalized(candidate.interests, interest),
    )
  ) {
    score += 4;
    tags.push("interests");
  }

  return { score: Math.min(score, 100), tags };
}

export async function GET(): Promise<Response> {
  return withApi(async () => {
    const userId = await requireApiUserId();
    const db = getDb();
    const [me] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .limit(1);
    const [myPreference] = await db
      .select()
      .from(preferences)
      .where(eq(preferences.userId, userId))
      .limit(1);
    if (!me?.onboardingComplete || !myPreference) {
      throw new ApiError(
        409,
        "profile_required",
        "Complete your profile and preferences first.",
      );
    }

    const [reactedRows, blockRows, candidateRows] = await Promise.all([
      db
        .select({ userId: reactions.toUserId })
        .from(reactions)
        .where(eq(reactions.fromUserId, userId)),
      db
        .select({ blockerId: blocks.blockerId, blockedId: blocks.blockedId })
        .from(blocks)
        .where(or(eq(blocks.blockerId, userId), eq(blocks.blockedId, userId))),
      db
        .select()
        .from(profiles)
        .where(ne(profiles.userId, userId))
        .orderBy(desc(profiles.updatedAt))
        // Stay below D1's 100-variable limit for the later preference lookup.
        .limit(90),
    ]);

    const excludedIds = new Set(reactedRows.map((row) => row.userId));
    for (const block of blockRows) {
      excludedIds.add(
        block.blockerId === userId ? block.blockedId : block.blockerId,
      );
    }

    const eligibleProfiles = candidateRows.filter(
      (candidate) =>
        candidate.onboardingComplete &&
        !excludedIds.has(candidate.userId) &&
        preferenceAccepts(myPreference, candidate),
    );
    if (eligibleProfiles.length === 0) {
      return apiJson({ candidates: [] });
    }

    const candidatePreferences = await db
      .select()
      .from(preferences)
      .where(
        inArray(
          preferences.userId,
          eligibleProfiles.map((profile) => profile.userId),
        ),
      );
    const preferenceByUserId = new Map(
      candidatePreferences.map((preference) => [preference.userId, preference]),
    );

    const candidates = eligibleProfiles
      .flatMap((candidate) => {
        const candidatePreference = preferenceByUserId.get(candidate.userId);
        if (!candidatePreference || !preferenceAccepts(candidatePreference, me)) {
          return [];
        }
        const result = compatibility(me, candidate);
        return [
          {
            profile: toPublicProfile(candidate),
            compatibilityScore: result.score,
            compatibilityTags: result.tags,
          },
        ];
      })
      .sort((first, second) => second.compatibilityScore - first.compatibilityScore)
      .slice(0, 20);

    return apiJson({ candidates });
  });
}
