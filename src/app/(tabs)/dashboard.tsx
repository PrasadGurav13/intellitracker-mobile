import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { Award, Bell, Calendar, ChevronRight, Dumbbell, Flame, Plus, Target, TrendingUp } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Dimensions, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { VictoryArea, VictoryAxis, VictoryChart, VictoryScatter } from 'victory-native';
import { useAuth } from '../../context/AuthContext';
import { goalApi, GoalItem, workoutApi, WorkoutItem } from '../../lib/api';
import { computeWorkoutStats, formatGoalDisplay, formatVolume } from '../../lib/formatters';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const PR_COLORS = ['#4F46E5', '#8B5CF6', '#F97316'];

export default function DashboardScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [workouts, setWorkouts] = useState<WorkoutItem[]>([]);
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const [wRes, gRes] = await Promise.all([workoutApi.list(), goalApi.list()]);
      setWorkouts((wRes.data ?? []).filter((w) => !w.isDeleted));
      setGoals((gRes.data ?? []).filter((g) => !g.isDeleted));
    } catch (err: any) {
      setError(err?.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const {
    latestWorkout,
    thisWeekCount,
    totalVolumeKg,
    estimatedCalories,
    weeklyData,
    recentWorkouts,
    prs,
    activeGoals,
  } = useMemo(() => {
    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 6);
    weekAgo.setHours(0, 0, 0, 0);

    const dayVolumes: Record<string, number> = {
      Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0,
    };

    let weekCount = 0;
    let totalVol = 0;
    const prMap = new Map<string, { exercise: string; weight: number; date: string }>();

    const enriched = workouts.map((w) => {
      const stats = computeWorkoutStats(w);
      totalVol += stats.totalVolumeKg;
      const d = new Date(w.date);
      if (d >= weekAgo) {
        weekCount += 1;
        const dayIndex = (d.getDay() + 6) % 7;
        const dayLabel = DAYS[dayIndex];
        dayVolumes[dayLabel] = (dayVolumes[dayLabel] || 0) + stats.totalVolumeKg;
      }

      for (const ex of w.exercises ?? []) {
        const exName = ex.exercise?.name;
        if (!exName) continue;
        for (const s of ex.sets ?? []) {
          if (s.weightKg && s.weightKg > 0) {
            const existing = prMap.get(exName);
            if (!existing || s.weightKg > existing.weight) {
              prMap.set(exName, {
                exercise: exName,
                weight: s.weightKg,
                date: stats.formattedDate,
              });
            }
          }
        }
      }

      return { workout: w, stats };
    });

    const prList = Array.from(prMap.values())
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 3)
      .map((p, idx) => ({
        exercise: p.exercise,
        weight: `${p.weight} kg`,
        date: p.date,
        color: PR_COLORS[idx % PR_COLORS.length],
      }));

    return {
      latestWorkout: enriched[0] ?? null,
      thisWeekCount: weekCount,
      totalVolumeKg: totalVol,
      estimatedCalories: Math.round(weekCount * 350 + totalVol * 0.02),
      weeklyData: DAYS.map((day) => ({ day, volume: dayVolumes[day] || 0 })),
      recentWorkouts: enriched.slice(0, 3),
      prs: prList,
      activeGoals: goals.filter((g) => !g.completed).slice(0, 2).map(formatGoalDisplay),
    };
  }, [workouts, goals]);

  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Athlete';

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => loadData(true)} tintColor="#4F46E5" />
        }
      >
        {/* Header section with gradient background */}
        <LinearGradient
          colors={['rgba(79,70,229,0.2)', 'transparent']}
          style={styles.headerGradient}
        >
          <View style={styles.headerTop}>
            <View>
              <Text style={styles.greeting}>Good morning 👋</Text>
              <Text style={styles.name}>{fullName}</Text>
            </View>
            <TouchableOpacity style={styles.bellBtn}>
              <Bell size={18} color="#94A3B8" />
              <View style={styles.badge} />
            </TouchableOpacity>
          </View>

          {/* Today's workout card */}
          <LinearGradient
            colors={['#4F46E5', '#7C3AED']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={styles.heroCardTop}>
              <View>
                <Text style={styles.heroCardLabel}>
                  {latestWorkout ? 'Latest Workout' : 'Ready to Train?'}
                </Text>
                <Text style={styles.heroCardTitle}>
                  {latestWorkout ? latestWorkout.stats.title : 'Log your first workout'}
                </Text>
              </View>
              <View style={styles.iconCircle}>
                <Dumbbell size={20} color="#FFF" />
              </View>
            </View>

            <View style={styles.heroStatsRow}>
              {[
                [latestWorkout ? String(latestWorkout.stats.totalSets) : '0', 'Sets'],
                [latestWorkout ? latestWorkout.stats.formattedDuration.replace(' min', '') : '0', 'min'],
                [
                  latestWorkout
                    ? latestWorkout.stats.totalVolumeKg >= 1000
                      ? `${(latestWorkout.stats.totalVolumeKg / 1000).toFixed(1)}k`
                      : String(latestWorkout.stats.totalVolumeKg)
                    : '0',
                  'kg',
                ],
              ].map(([val, label]) => (
                <View key={label}>
                  <Text style={styles.heroStatValue}>{val}</Text>
                  <Text style={styles.heroStatLabel}>{label}</Text>
                </View>
              ))}
            </View>

            <TouchableOpacity
              style={styles.heroBtn}
              onPress={() =>
                latestWorkout
                  ? router.push(`/workout/${latestWorkout.workout.id}`)
                  : router.push('/workout/create')
              }
            >
              <Text style={styles.heroBtnText}>
                {latestWorkout ? 'View Workout →' : 'Start Workout →'}
              </Text>
            </TouchableOpacity>
          </LinearGradient>
        </LinearGradient>

        {loading && workouts.length === 0 ? (
          <View style={{ padding: 24, alignItems: 'center' }}>
            <ActivityIndicator color="#4F46E5" />
          </View>
        ) : null}

        {error ? (
          <TouchableOpacity
            onPress={() => loadData()}
            style={{
              marginHorizontal: 24,
              marginBottom: 16,
              padding: 12,
              borderRadius: 12,
              backgroundColor: 'rgba(239,68,68,0.12)',
              borderWidth: 1,
              borderColor: 'rgba(239,68,68,0.3)',
            }}
          >
            <Text style={{ color: '#EF4444', fontSize: 13, textAlign: 'center' }}>
              {error} — Tap to retry
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* Stats row */}
        <View style={styles.statsRow}>
          {[
            { label: "This Week", value: String(thisWeekCount), unit: "workouts", Icon: Calendar, color: "#4F46E5" },
            { label: "Calories", value: estimatedCalories.toLocaleString(), unit: "kcal", Icon: Flame, color: "#F97316" },
            {
              label: "Volume",
              value: totalVolumeKg >= 1000 ? `${(totalVolumeKg / 1000).toFixed(1)}k` : String(totalVolumeKg),
              unit: "kg total",
              Icon: TrendingUp,
              color: "#22C55E",
            },
          ].map(stat => (
            <View key={stat.label} style={styles.statBox}>
              <View style={styles.statBoxHeader}>
                <stat.Icon size={14} color={stat.color} />
                <Text style={styles.statBoxLabel}>{stat.label}</Text>
              </View>
              <Text style={styles.statBoxValue}>{stat.value}</Text>
              <Text style={styles.statBoxUnit}>{stat.unit}</Text>
            </View>
          ))}
        </View>

        {/* Weekly Chart (Simple Bar implementation) */}
        <View style={styles.section}>
          <View style={styles.card}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Weekly Volume</Text>
              <Text style={styles.chartSubtitle}>↗ 12% vs last week</Text>
            </View>

            <View style={styles.chartWrapper}>
              <VictoryChart
                width={Dimensions.get('window').width - 64}
                height={160}
                padding={{ top: 30, bottom: 30, left: 24, right: 24 }}
              >
                <VictoryArea
                  data={weeklyData}
                  x="day"
                  y="volume"
                  style={{
                    data: {
                      fill: "rgba(79,70,229,0.15)",
                      stroke: "#4F46E5",
                      strokeWidth: 3
                    }
                  }}
                  interpolation="monotoneX"
                />
                <VictoryScatter
                  data={weeklyData}
                  x="day"
                  y="volume"
                  size={5}
                  style={{
                    data: {
                      fill: "#1E293B",
                      stroke: "#4F46E5",
                      strokeWidth: 3
                    }
                  }}
                />
                <VictoryAxis
                  style={{
                    axis: { stroke: "transparent" },
                    ticks: { stroke: "transparent" },
                    tickLabels: { fontSize: 11, fill: '#94A3B8' }
                  }}
                />
              </VictoryChart>
            </View>
          </View>
        </View>

        {/* Active Goals */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Active Goals</Text>
            <TouchableOpacity style={styles.seeAllBtn} onPress={() => router.push('/(tabs)/goals')}>
              <Text style={styles.seeAllText}>See all</Text>
              <ChevronRight size={14} color="#4F46E5" />
            </TouchableOpacity>
          </View>

          <View style={styles.goalsContainer}>
            {activeGoals.length === 0 ? (
              <TouchableOpacity
                style={styles.goalCard}
                onPress={() => router.push('/goals/create')}
              >
                <Text style={styles.goalDetail}>No active goals yet. Tap to create one.</Text>
              </TouchableOpacity>
            ) : (
              activeGoals.map(goal => (
                <TouchableOpacity
                  key={goal.id}
                  style={styles.goalCard}
                  onPress={() => router.push(`/goals/${goal.id}`)}
                >
                  <View style={styles.goalTop}>
                    <View style={styles.goalTitleRow}>
                      <Target size={14} color={goal.color} />
                      <Text style={styles.goalLabel}>{goal.name}</Text>
                    </View>
                    <Text style={[styles.goalProgressText, { color: goal.color }]}>{goal.progress}%</Text>
                  </View>

                  <View style={styles.goalTrack}>
                    <View style={[styles.goalFill, { width: `${goal.progress}%`, backgroundColor: goal.color }]} />
                  </View>

                  <View style={styles.goalBottom}>
                    <Text style={styles.goalDetail}>Current: {goal.current} {goal.unit}</Text>
                    <Text style={styles.goalDetail}>Target: {goal.target} {goal.unit}</Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
        </View>

        {/* Recent Workouts */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Workouts</Text>
            <TouchableOpacity style={styles.seeAllBtn} onPress={() => router.push('/(tabs)/workouts')}>
              <Text style={styles.seeAllText}>See all</Text>
              <ChevronRight size={14} color="#4F46E5" />
            </TouchableOpacity>
          </View>

          <View style={styles.listContainer}>
            {recentWorkouts.length === 0 ? (
              <TouchableOpacity
                style={styles.listItem}
                onPress={() => router.push('/workout/create')}
              >
                <Text style={styles.listSubtitle}>No workouts logged yet. Tap to log your first session.</Text>
              </TouchableOpacity>
            ) : (
              recentWorkouts.map(({ workout, stats }) => (
                <TouchableOpacity
                  key={workout.id}
                  style={styles.listItem}
                  onPress={() => router.push(`/workout/${workout.id}`)}
                >
                  <View style={styles.emojiBox}>
                    <Text style={styles.emojiText}>🏋️‍♂️</Text>
                  </View>
                  <View style={styles.listBody}>
                    <Text style={styles.listTitle}>{stats.title}</Text>
                    <Text style={styles.listSubtitle}>
                      {stats.formattedDate} • {stats.totalSets} sets • {stats.formattedDuration}
                    </Text>
                  </View>
                  <View style={styles.listRight}>
                    <Text style={styles.listValue}>{formatVolume(stats.totalVolumeKg)}</Text>
                    <ChevronRight size={14} color="#94A3B8" />
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
        </View>

        {/* PRs */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Award size={18} color="#F97316" />
            <Text style={[styles.sectionTitle, { marginLeft: 8 }]}>Personal Records</Text>
          </View>

          <View style={styles.listContainer}>
            {prs.length === 0 ? (
              <View style={styles.prItem}>
                <Text style={styles.listSubtitle}>Log weighted sets to track your personal records.</Text>
              </View>
            ) : (
              prs.map(pr => (
                <View key={pr.exercise} style={styles.prItem}>
                  <View style={styles.prLeft}>
                    <View style={[styles.prDot, { backgroundColor: pr.color }]} />
                    <Text style={styles.prTitle}>{pr.exercise}</Text>
                  </View>
                  <View style={styles.prRight}>
                    <Text style={[styles.prWeight, { color: pr.color }]}>{pr.weight}</Text>
                    <Text style={styles.prDate}>{pr.date}</Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.gridContainer}>
            {[
              { label: "New Workout", icon: "🏋️‍♂️", route: "/workout/create" as const },
              { label: "Browse Exercises", icon: "📚", route: "/(tabs)/exercises" as const },
              { label: "Set a Goal", icon: "🎯", route: "/goals/create" as const },
              { label: "View Progress", icon: "📈", route: "/(tabs)/goals" as const },
            ].map(action => (
              <TouchableOpacity
                key={action.label}
                style={styles.gridItem}
                onPress={() => router.push(action.route)}
              >
                <Text style={styles.gridIcon}>{action.icon}</Text>
                <Text style={styles.gridLabel}>{action.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

      </ScrollView>

      {/* FAB */}
      <TouchableOpacity style={styles.fab} onPress={() => router.push('/workout/create')}>
        <LinearGradient
          colors={['#4F46E5', '#6366F1']}
          style={styles.fabGradient}
        >
          <Plus size={24} color="#FFF" strokeWidth={2.5} />
        </LinearGradient>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  scrollContent: { paddingBottom: 100 },

  headerGradient: {
    padding: 24,
    paddingTop: 60, // approximate safe area
    paddingBottom: 24,
  },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  greeting: { fontSize: 13, color: '#94A3B8', fontWeight: '500', marginBottom: 2 },
  name: { fontSize: 24, fontWeight: '800', color: '#F8FAFC', letterSpacing: -0.5 },
  bellBtn: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: '#263348',
    borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)',
    alignItems: 'center', justifyContent: 'center',
  },
  badge: {
    position: 'absolute', top: 8, right: 8, width: 8, height: 8, borderRadius: 4,
    backgroundColor: '#F97316', borderWidth: 2, borderColor: '#0F172A',
  },

  heroCard: {
    padding: 16, borderRadius: 20,
    shadowColor: '#4F46E5', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 24, elevation: 8,
  },
  heroCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  heroCardLabel: { fontSize: 12, color: 'rgba(255,255,255,0.7)', marginBottom: 2 },
  heroCardTitle: { fontSize: 18, fontWeight: '700', color: '#FFF' },
  iconCircle: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  heroStatsRow: { flexDirection: 'row', gap: 24, marginBottom: 16 },
  heroStatValue: { fontSize: 20, fontWeight: '800', color: '#FFF' },
  heroStatLabel: { fontSize: 11, color: 'rgba(255,255,255,0.65)' },
  heroBtn: {
    width: '100%', height: 38, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  heroBtnText: { color: '#FFF', fontSize: 14, fontWeight: '600' },

  statsRow: { flexDirection: 'row', paddingHorizontal: 24, gap: 12, marginBottom: 24 },
  statBox: {
    flex: 1, padding: 12, borderRadius: 16, backgroundColor: '#1E293B',
    borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)',
  },
  statBoxHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  statBoxLabel: { fontSize: 10, fontWeight: '600', color: '#94A3B8' },
  statBoxValue: { fontSize: 20, fontWeight: '800', color: '#F8FAFC', marginBottom: 2 },
  statBoxUnit: { fontSize: 10, color: '#94A3B8' },

  section: { paddingHorizontal: 24, marginBottom: 24 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#F8FAFC', flex: 1 },
  seeAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAllText: { fontSize: 13, fontWeight: '600', color: '#4F46E5' },

  card: { padding: 16, borderRadius: 20, backgroundColor: '#1E293B', borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)' },
  chartSubtitle: { fontSize: 12, color: '#94A3B8' },
  chartWrapper: { marginTop: -10, marginBottom: -20, marginHorizontal: -10 },

  goalsContainer: { gap: 10 },
  goalCard: { padding: 14, borderRadius: 16, backgroundColor: '#1E293B', borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)' },
  goalTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  goalTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  goalLabel: { fontSize: 14, fontWeight: '600', color: '#F8FAFC' },
  goalProgressText: { fontSize: 13, fontWeight: '700' },
  goalTrack: { height: 6, borderRadius: 3, backgroundColor: '#263348', overflow: 'hidden' },
  goalFill: { height: '100%', borderRadius: 3 },
  goalBottom: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  goalDetail: { fontSize: 11, color: '#94A3B8' },

  listContainer: { gap: 10 },
  listItem: {
    flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 16,
    backgroundColor: '#1E293B', borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)'
  },
  emojiBox: { width: 46, height: 46, borderRadius: 14, backgroundColor: 'rgba(79,70,229,0.12)', alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  emojiText: { fontSize: 22 },
  listBody: { flex: 1 },
  listTitle: { fontSize: 15, fontWeight: '700', color: '#F8FAFC', marginBottom: 4 },
  listSubtitle: { fontSize: 12, color: '#94A3B8' },
  listRight: { alignItems: 'flex-end', flexDirection: 'row' },
  listValue: { fontSize: 13, fontWeight: '700', color: '#4F46E5', marginRight: 4 },

  prItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14,
    borderRadius: 14, backgroundColor: '#1E293B', borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)'
  },
  prLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  prDot: { width: 8, height: 8, borderRadius: 4 },
  prTitle: { fontSize: 14, fontWeight: '600', color: '#F8FAFC' },
  prRight: { alignItems: 'flex-end' },
  prWeight: { fontSize: 15, fontWeight: '800', marginBottom: 2 },
  prDate: { fontSize: 11, color: '#94A3B8' },

  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  gridItem: {
    width: '48%', padding: 16, borderRadius: 16, backgroundColor: '#1E293B',
    borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)', flexDirection: 'row', alignItems: 'center', gap: 10
  },
  gridIcon: { fontSize: 24 },
  gridLabel: { fontSize: 13, fontWeight: '700', color: '#F8FAFC' },

  fab: {
    position: 'absolute', right: 20, bottom: 20,
    shadowColor: '#4F46E5', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.45, shadowRadius: 20, elevation: 8,
  },
  fabGradient: {
    width: 56, height: 56, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center',
  }
});
