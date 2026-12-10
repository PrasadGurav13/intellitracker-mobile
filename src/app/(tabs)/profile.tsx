import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, Edit3, User } from 'lucide-react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../../context/AuthContext';
import { goalApi, GoalItem, workoutApi, WorkoutItem } from '../../lib/api';
import { computeWorkoutStats, formatGoalDisplay } from '../../lib/formatters';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const [workouts, setWorkouts] = useState<WorkoutItem[]>([]);
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [, wRes, gRes] = await Promise.all([
        refreshUser(),
        workoutApi.list(),
        goalApi.list(),
      ]);
      setWorkouts((wRes.data ?? []).filter((w) => !w.isDeleted));
      setGoals((gRes.data ?? []).filter((g) => !g.isDeleted));
    } catch {
      // Keep cached user on transient errors
    } finally {
      setRefreshing(false);
    }
  }, [refreshUser]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const { stats, bmiValue, bmiStatus } = useMemo(() => {
    let totalSets = 0;
    let totalVol = 0;
    for (const w of workouts) {
      const s = computeWorkoutStats(w);
      totalSets += s.totalSets;
      totalVol += s.totalVolumeKg;
    }
    const volLabel = totalVol >= 1000 ? `${Math.round(totalVol / 1000)}k` : String(totalVol);

    const h = user?.profile?.heightCm;
    const wKg = user?.profile?.weightKg;
    let bmi = '—';
    let status = 'N/A';
    if (h && wKg && h > 0) {
      const val = wKg / Math.pow(h / 100, 2);
      bmi = val.toFixed(1);
      status = val < 18.5 ? 'Underweight' : val < 25 ? 'Normal' : val < 30 ? 'Overweight' : 'Obese';
    }

    return {
      stats: [
        { label: "Workouts", value: String(workouts.length) },
        { label: "Total Sets", value: String(totalSets) },
        { label: "Volume", value: volLabel },
        { label: "Goals", value: String(goals.length) },
      ],
      bmiValue: bmi,
      bmiStatus: status,
    };
  }, [workouts, goals, user]);

  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Athlete';
  const initials = [user?.firstName?.[0], user?.lastName?.[0]].filter(Boolean).join('').toUpperCase() || 'IT';
  const expLevel = user?.profile?.experienceLevel
    ? user.profile.experienceLevel.charAt(0).toUpperCase() + user.profile.experienceLevel.slice(1)
    : 'Beginner';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => loadData(true)} tintColor="#4F46E5" />
        }
      >
        {/* Header */}
        <LinearGradient
          colors={['rgba(79,70,229,0.2)', 'transparent']}
          style={styles.header}
        >
          <View style={styles.headerTop}>
            <Text style={styles.headerTitle}>Profile</Text>
            <TouchableOpacity onPress={() => router.push('/settings/edit-profile' as any)} style={styles.iconBtn}>
              <Edit3 size={20} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          {/* Avatar + info */}
          <View style={styles.profileInfo}>
            <View style={styles.avatarContainer}>
              <View style={styles.avatarBg}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
              <View style={styles.statusBadge}>
                <Text style={{color: 'white', fontSize: 10}}>✓</Text>
              </View>
            </View>
            <View style={styles.infoTextContainer}>
              <Text style={styles.nameText}>{fullName}</Text>
              <Text style={styles.emailText}>{user?.email || ''}</Text>
              <View style={styles.levelBadge}>
                <Text style={styles.levelBadgeText}>🏋️ {expLevel} Lifter</Text>
              </View>
            </View>
          </View>
        </LinearGradient>

        {/* Stats */}
        <View style={styles.section}>
          <View style={styles.statsGrid}>
            {stats.map(s => (
              <View key={s.label} style={styles.statBox}>
                <Text style={styles.statValue}>{s.value}</Text>
                <Text style={styles.statLabel}>{s.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Physical stats */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Physical Stats</Text>
          <View style={styles.card}>
            <View style={styles.statsRow}>
              {[
                { label: "Age", value: user?.profile?.age ? `${user.profile.age} yrs` : "—" },
                { label: "Height", value: user?.profile?.heightCm ? `${user.profile.heightCm} cm` : "—" },
                { label: "Weight", value: user?.profile?.weightKg ? `${user.profile.weightKg} kg` : "—" },
              ].map(s => (
                <View key={s.label} style={styles.statCol}>
                  <Text style={styles.physStatValue}>{s.value}</Text>
                  <Text style={styles.physStatLabel}>{s.label}</Text>
                </View>
              ))}
            </View>
            <View style={styles.divider} />
            <View style={styles.statsRow}>
              {[
                { label: "BMI", value: bmiValue, status: bmiStatus },
                { label: "Experience", value: expLevel, status: "Active" },
              ].map(s => (
                <View key={s.label} style={styles.statCol}>
                  <Text style={styles.physStatValue2}>{s.value}</Text>
                  <Text style={styles.physStatLabel2}>
                    {s.label} • <Text style={styles.statusText}>{s.status}</Text>
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Goals summary */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Fitness Goals</Text>
          <View style={styles.goalsWrap}>
            {goals.length === 0 ? (
              <View style={styles.goalChip}>
                <Text style={styles.goalChipText}>No goals set yet</Text>
              </View>
            ) : (
              goals.slice(0, 4).map(g => {
                const formatted = formatGoalDisplay(g);
                return (
                  <View key={g.id} style={styles.goalChip}>
                    <Text style={styles.goalChipText}>{formatted.emoji} {formatted.name}</Text>
                  </View>
                );
              })
            )}
          </View>
        </View>

        {/* Settings shortcut */}
        <View style={styles.section}>
          <TouchableOpacity onPress={() => router.push('/settings')} style={styles.settingsShortcut}>
            <View style={styles.settingsShortcutLeft}>
              <View style={styles.settingsIconWrap}>
                <User size={18} color="#4F46E5" />
              </View>
              <View>
                <Text style={styles.settingsTitle}>Account Settings</Text>
                <Text style={styles.settingsSubtitle}>Privacy, notifications & more</Text>
              </View>
            </View>
            <ChevronRight size={20} color="#94A3B8" />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  scrollContent: { paddingBottom: 40 },
  header: {
    paddingTop: 12, paddingHorizontal: 24, paddingBottom: 24,
  },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 },
  headerTitle: { fontSize: 28, fontWeight: '800', color: '#F8FAFC' },
  iconBtn: { padding: 4 },
  
  profileInfo: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  avatarContainer: { position: 'relative' },
  avatarBg: { width: 80, height: 80, borderRadius: 24, backgroundColor: '#4F46E5', alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 36, fontWeight: 'bold', color: 'white' },
  statusBadge: {
    position: 'absolute', bottom: -2, right: -2, width: 20, height: 20,
    borderRadius: 6, backgroundColor: '#22C55E', alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#0F172A'
  },
  infoTextContainer: { flex: 1 },
  nameText: { fontSize: 22, fontWeight: '800', color: '#F8FAFC', marginBottom: 4 },
  emailText: { fontSize: 14, color: '#94A3B8', marginBottom: 6 },
  levelBadge: {
    alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: 10, borderRadius: 8,
    backgroundColor: 'rgba(79,70,229,0.15)',
  },
  levelBadgeText: { color: '#4F46E5', fontSize: 12, fontWeight: '600' },

  section: { paddingHorizontal: 24, marginBottom: 24 },
  statsGrid: { flexDirection: 'row', gap: 10, justifyContent: 'space-between' },
  statBox: {
    flex: 1, paddingVertical: 12, paddingHorizontal: 4, borderRadius: 14,
    backgroundColor: '#1E293B', borderWidth: 1.5, borderColor: '#334155', alignItems: 'center'
  },
  statValue: { fontSize: 16, fontWeight: '800', color: '#F8FAFC' },
  statLabel: { fontSize: 10, color: '#94A3B8', marginTop: 2 },

  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#F8FAFC', marginBottom: 12 },
  card: { padding: 16, borderRadius: 18, backgroundColor: '#1E293B', borderWidth: 1.5, borderColor: '#334155' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  statCol: { alignItems: 'center', flex: 1 },
  physStatValue: { fontSize: 20, fontWeight: '800', color: '#4F46E5' },
  physStatLabel: { fontSize: 12, color: '#94A3B8', marginTop: 2 },
  divider: { height: 1, backgroundColor: '#334155', marginVertical: 16 },
  physStatValue2: { fontSize: 20, fontWeight: '800', color: '#F8FAFC' },
  physStatLabel2: { fontSize: 12, color: '#94A3B8', marginTop: 2 },
  statusText: { color: '#22C55E' },

  goalsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  goalChip: {
    paddingVertical: 8, paddingHorizontal: 14, borderRadius: 24,
    backgroundColor: 'rgba(79,70,229,0.1)', borderWidth: 1, borderColor: 'rgba(79,70,229,0.2)'
  },
  goalChipText: { fontSize: 13, fontWeight: '500', color: '#F8FAFC' },

  settingsShortcut: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: 16, borderRadius: 16, backgroundColor: '#1E293B',
    borderWidth: 1.5, borderColor: '#334155'
  },
  settingsShortcutLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingsIconWrap: { width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(79,70,229,0.12)', alignItems: 'center', justifyContent: 'center' },
  settingsTitle: { fontSize: 15, fontWeight: '600', color: '#F8FAFC' },
  settingsSubtitle: { fontSize: 12, color: '#94A3B8' }
});
