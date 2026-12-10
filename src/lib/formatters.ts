import { GoalItem, WorkoutItem } from './api';

export function computeWorkoutStats(workout: WorkoutItem) {
  const exercises = workout.exercises ?? [];
  let totalSets = 0;
  let totalVolumeKg = 0;
  let totalDurationSec = 0;

  for (const ex of exercises) {
    const sets = ex.sets ?? [];
    totalSets += sets.length;
    for (const s of sets) {
      if (s.weightKg && s.reps) {
        totalVolumeKg += s.weightKg * s.reps;
      }
      if (s.durationSec) {
        totalDurationSec += s.durationSec;
      }
    }
  }

  const firstExerciseName = exercises[0]?.exercise?.name;
  const title = workout.notes?.trim()
    ? workout.notes.trim().split('\n')[0].slice(0, 32)
    : firstExerciseName
      ? `${firstExerciseName} Session`
      : `Workout #${workout.id}`;

  const dateObj = new Date(workout.date);
  const now = new Date();
  const isToday = dateObj.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = dateObj.toDateString() === yesterday.toDateString();

  const formattedDate = isToday
    ? 'Today'
    : isYesterday
      ? 'Yesterday'
      : dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  const mins = Math.round(totalDurationSec / 60);
  const formattedDuration = mins > 0 ? `${mins} min` : `${Math.max(15, totalSets * 3)} min`;

  return {
    exerciseCount: exercises.length,
    totalSets,
    totalVolumeKg: Math.round(totalVolumeKg),
    totalDurationSec,
    title,
    formattedDate,
    formattedDuration,
  };
}

export function formatVolume(kg: number): string {
  if (kg <= 0) return '—';
  if (kg >= 1000) return `${(kg / 1000).toFixed(1)}k kg`;
  return `${kg.toLocaleString()} kg`;
}

export function formatGoalDisplay(goal: GoalItem) {
  const typeMap = {
    lift_weight: {
      typeLabel: 'Strength PR',
      unit: 'kg',
      color: '#4F46E5',
      emoji: '🦍',
      defaultName: goal.exercise?.name ? `${goal.exercise.name} ${goal.targetValue}kg` : `Lift ${goal.targetValue}kg`,
    },
    workout_frequency: {
      typeLabel: 'Frequency',
      unit: 'sessions',
      color: '#22C55E',
      emoji: '📅',
      defaultName: `${goal.targetValue} Workouts`,
    },
    body_weight: {
      typeLabel: 'Body Weight',
      unit: 'kg',
      color: '#F97316',
      emoji: '⚖️',
      defaultName: `Target ${goal.targetValue}kg`,
    },
  } as const;

  const meta = typeMap[goal.type] ?? typeMap.lift_weight;
  const rawProgress =
    goal.completed
      ? 100
      : goal.targetValue > 0
        ? Math.round((goal.currentValue / goal.targetValue) * 100)
        : 0;
  const progress = Math.max(0, Math.min(100, rawProgress));
  const status: 'completed' | 'on-track' | 'at-risk' = goal.completed
    ? 'completed'
    : progress >= 50
      ? 'on-track'
      : 'at-risk';

  return {
    id: String(goal.id),
    name: meta.defaultName,
    typeLabel: meta.typeLabel,
    unit: meta.unit,
    color: meta.color,
    emoji: meta.emoji,
    progress,
    current: goal.currentValue,
    target: goal.targetValue,
    status,
    completed: goal.completed,
    exerciseName: goal.exercise?.name ?? null,
    raw: goal,
  };
}

const CATEGORY_META: Record<string, { emoji: string; color: string }> = {
  Chest: { emoji: '🦍', color: '#4F46E5' },
  Back: { emoji: '🦇', color: '#22C55E' },
  Legs: { emoji: '🦵', color: '#F97316' },
  Arms: { emoji: '💪', color: '#EF4444' },
  Shoulders: { emoji: '🥥', color: '#8B5CF6' },
  Core: { emoji: '🍫', color: '#14B8A6' },
  Cardio: { emoji: '🫀', color: '#F43F5E' },
  'Full Body': { emoji: '🔥', color: '#EAB308' },
};

export function getCategoryMeta(category?: string | null) {
  if (category && CATEGORY_META[category]) {
    return CATEGORY_META[category];
  }
  return { emoji: '🏋️‍♂️', color: '#4F46E5' };
}
