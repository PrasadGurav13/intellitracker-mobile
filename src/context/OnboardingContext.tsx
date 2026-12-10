import React, { createContext, useContext, useState } from 'react';
import { ExperienceLevel, goalApi, GoalType, userApi } from '../lib/api';
import { useAuth } from './AuthContext';

export interface OnboardingData {
  age: number;
  heightCm: number;
  weightKg: number;
  experienceLevel: ExperienceLevel;
  selectedGoals: string[];
}

interface OnboardingContextValue {
  data: OnboardingData;
  setAge: (age: number) => void;
  setHeightCm: (heightCm: number) => void;
  setWeightKg: (weightKg: number) => void;
  setExperienceLevel: (level: ExperienceLevel) => void;
  setSelectedGoals: (goals: string[]) => void;
  submitOnboarding: (goalsOverride?: string[]) => Promise<void>;
}

const OnboardingContext = createContext<OnboardingContextValue | undefined>(undefined);

const GOAL_PRESETS: Record<string, { type: GoalType; targetValue: number; currentValue: number }> = {
  strength: { type: 'lift_weight', targetValue: 100, currentValue: 60 },
  muscle: { type: 'lift_weight', targetValue: 80, currentValue: 50 },
  'weight-loss': { type: 'body_weight', targetValue: 70, currentValue: 75 },
  endurance: { type: 'workout_frequency', targetValue: 20, currentValue: 0 },
  flexibility: { type: 'workout_frequency', targetValue: 16, currentValue: 0 },
  general: { type: 'workout_frequency', targetValue: 12, currentValue: 0 },
};

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const { refreshUser } = useAuth();
  const [data, setData] = useState<OnboardingData>({
    age: 27,
    heightCm: 178,
    weightKg: 75,
    experienceLevel: 'intermediate',
    selectedGoals: ['strength'],
  });

  const setAge = (age: number) => setData((prev) => ({ ...prev, age }));
  const setHeightCm = (heightCm: number) => setData((prev) => ({ ...prev, heightCm }));
  const setWeightKg = (weightKg: number) => setData((prev) => ({ ...prev, weightKg }));
  const setExperienceLevel = (experienceLevel: ExperienceLevel) =>
    setData((prev) => ({ ...prev, experienceLevel }));
  const setSelectedGoals = (selectedGoals: string[]) =>
    setData((prev) => ({ ...prev, selectedGoals }));

  const submitOnboarding = async (goalsOverride?: string[]) => {
    const profilePayload = {
      age: data.age,
      heightCm: data.heightCm,
      weightKg: data.weightKg,
      experienceLevel: data.experienceLevel,
    };

    try {
      await userApi.createProfile(profilePayload);
    } catch {
      await userApi.updateProfile(profilePayload);
    }

    const goalIds = goalsOverride ?? data.selectedGoals;
    const seenTypes = new Set<GoalType>();
    const goalsToCreate = goalIds
      .map((id) => GOAL_PRESETS[id])
      .filter((preset): preset is NonNullable<typeof preset> => {
        if (!preset || seenTypes.has(preset.type)) return false;
        seenTypes.add(preset.type);
        return true;
      });

    await Promise.allSettled(
      goalsToCreate.map((g) =>
        goalApi.create({
          type: g.type,
          targetValue: g.type === 'body_weight' ? Math.max(40, data.weightKg - 5) : g.targetValue,
          currentValue: g.type === 'body_weight' ? data.weightKg : g.currentValue,
          completed: false,
        })
      )
    );

    await refreshUser();
  };

  return (
    <OnboardingContext.Provider
      value={{
        data,
        setAge,
        setHeightCm,
        setWeightKg,
        setExperienceLevel,
        setSelectedGoals,
        submitOnboarding,
      }}
    >
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return ctx;
}
