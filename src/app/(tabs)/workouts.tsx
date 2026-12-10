import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Search, Filter, Plus, MoreHorizontal, Dumbbell, TrendingUp, Clock } from 'lucide-react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { workoutApi, WorkoutItem } from '../../lib/api';
import { computeWorkoutStats, formatVolume } from '../../lib/formatters';

const filterTabs = ["All", "This Week", "This Month", "Strength", "Cardio"];

export default function WorkoutsScreen() {
  const [activeFilter, setActiveFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [workouts, setWorkouts] = useState<WorkoutItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const loadWorkouts = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await workoutApi.list();
      setWorkouts((res.data ?? []).filter((w) => !w.isDeleted));
    } catch (err: any) {
      setError(err?.message || "Failed to load workouts");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadWorkouts();
    }, [loadWorkouts])
  );

  const { filteredWorkouts, thisMonthCount, avgDuration } = useMemo(() => {
    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 7);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    let monthCount = 0;
    let totalMins = 0;

    const enriched = workouts.map((w) => {
      const stats = computeWorkoutStats(w);
      const d = new Date(w.date);
      if (d >= monthStart) monthCount += 1;
      totalMins += Math.round(stats.totalDurationSec / 60) || Math.max(15, stats.totalSets * 3);
      return { workout: w, stats, dateObj: d };
    });

    const filtered = enriched.filter(({ stats, dateObj, workout }) => {
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchesTitle = stats.title.toLowerCase().includes(q);
        const matchesEx = (workout.exercises ?? []).some((e) =>
          e.exercise?.name?.toLowerCase().includes(q)
        );
        if (!matchesTitle && !matchesEx) return false;
      }
      if (activeFilter === "This Week") return dateObj >= weekAgo;
      if (activeFilter === "This Month") return dateObj >= monthStart;
      if (activeFilter === "Strength") return stats.totalVolumeKg > 0;
      if (activeFilter === "Cardio") return stats.totalVolumeKg === 0;
      return true;
    });

    return {
      filteredWorkouts: filtered,
      thisMonthCount: monthCount,
      avgDuration: workouts.length > 0 ? Math.round(totalMins / workouts.length) : 0,
    };
  }, [workouts, searchQuery, activeFilter]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => loadWorkouts(true)} tintColor="#4F46E5" />
        }
      >
        
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Workouts</Text>
          <TouchableOpacity style={styles.logBtn} onPress={() => router.push('/workout/create')}>
            <Plus size={16} color="#FFF" />
            <Text style={styles.logBtnText}>Log</Text>
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={styles.searchContainer}>
          <Search size={18} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search workouts..."
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          <Filter size={18} color="#94A3B8" />
        </View>

        {/* Filter chips */}
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false} 
          contentContainerStyle={styles.filterScroll}
          style={styles.filterWrapper}
        >
          {filterTabs.map(f => {
            const isActive = activeFilter === f;
            return (
              <TouchableOpacity
                key={f}
                onPress={() => setActiveFilter(f)}
                style={[styles.filterChip, isActive ? styles.filterChipActive : styles.filterChipInactive]}
              >
                <Text style={[styles.filterChipText, isActive ? styles.filterChipTextActive : styles.filterChipTextInactive]}>
                  {f}
                </Text>
              </TouchableOpacity>
            )
          })}
        </ScrollView>

        {/* Stats summary */}
        <View style={styles.statsRow}>
          {[
            { label: "Total", value: String(workouts.length), unit: "workouts" },
            { label: "Avg Duration", value: String(avgDuration), unit: "minutes" },
            { label: "This Month", value: String(thisMonthCount), unit: "sessions" },
          ].map(s => (
            <View key={s.label} style={styles.statBox}>
              <Text style={styles.statBoxValue}>{s.value}</Text>
              <Text style={styles.statBoxUnit}>{s.unit}</Text>
            </View>
          ))}
        </View>

        {loading && workouts.length === 0 ? (
          <View style={{ padding: 24, alignItems: 'center' }}>
            <ActivityIndicator color="#4F46E5" />
          </View>
        ) : null}

        {error ? (
          <TouchableOpacity onPress={() => loadWorkouts()} style={{ padding: 16, alignItems: 'center' }}>
            <Text style={{ color: '#EF4444' }}>{error} — Tap to retry</Text>
          </TouchableOpacity>
        ) : null}

        {/* Workout list */}
        <View style={styles.listContainer}>
          {!loading && filteredWorkouts.length === 0 ? (
            <View style={{ padding: 24, alignItems: 'center' }}>
              <Text style={{ color: '#94A3B8' }}>No workouts found. Tap Log to add one!</Text>
            </View>
          ) : (
            filteredWorkouts.map(({ workout, stats }) => (
              <TouchableOpacity
                key={workout.id}
                style={styles.workoutCard}
                onPress={() => router.push(`/workout/${workout.id}`)}
              >
                <View style={styles.emojiBox}>
                  <Text style={styles.emojiText}>🏋️‍♂️</Text>
                </View>

                <View style={styles.workoutBody}>
                  <View style={styles.workoutHeaderRow}>
                    <View>
                      <Text style={styles.workoutName}>{stats.title}</Text>
                      <Text style={styles.workoutSubtitle}>{stats.formattedDate} • {stats.formattedDuration}</Text>
                    </View>
                    <TouchableOpacity onPress={() => router.push(`/workout/${workout.id}`)}>
                      <MoreHorizontal size={20} color="#94A3B8" />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.workoutStatsRow}>
                    <View style={styles.miniStat}>
                      <Dumbbell size={12} color="#94A3B8" />
                      <Text style={styles.miniStatText}>{stats.exerciseCount} exercises</Text>
                    </View>
                    <View style={styles.miniStat}>
                      <TrendingUp size={12} color="#94A3B8" />
                      <Text style={styles.miniStatText}>{stats.totalSets > 0 ? `${stats.totalSets} sets` : "Cardio"}</Text>
                    </View>
                    <View style={styles.miniStat}>
                      <Clock size={12} color="#94A3B8" />
                      <Text style={styles.miniStatText}>{formatVolume(stats.totalVolumeKg)}</Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>

        {/* Load more */}
        <TouchableOpacity style={styles.loadMoreBtn}>
          <Text style={styles.loadMoreText}>Load more workouts</Text>
        </TouchableOpacity>
        
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  scrollContent: { paddingBottom: 40 },
  
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 24, paddingTop: 12, paddingBottom: 20
  },
  headerTitle: { fontSize: 28, fontWeight: '800', color: '#F8FAFC', letterSpacing: -0.5 },
  logBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#4F46E5', paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 12,
  },
  logBtnText: { color: '#FFF', fontSize: 14, fontWeight: '600' },

  searchContainer: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginHorizontal: 24, marginBottom: 16, paddingHorizontal: 16,
    height: 48, borderRadius: 14, backgroundColor: '#1E293B',
    borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)'
  },
  searchInput: {
    flex: 1, color: '#F8FAFC', fontSize: 15,
  },

  filterWrapper: { marginBottom: 20 },
  filterScroll: { paddingHorizontal: 24, gap: 8 },
  filterChip: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 24,
    borderWidth: 1.5, justifyContent: 'center', alignItems: 'center'
  },
  filterChipActive: {
    backgroundColor: '#4F46E5', borderColor: '#4F46E5'
  },
  filterChipInactive: {
    backgroundColor: '#1E293B', borderColor: 'rgba(248,250,252,0.08)'
  },
  filterChipText: { fontSize: 13, fontWeight: '600' },
  filterChipTextActive: { color: '#FFF' },
  filterChipTextInactive: { color: '#94A3B8' },

  statsRow: {
    flexDirection: 'row', gap: 12, paddingHorizontal: 24, marginBottom: 24
  },
  statBox: {
    flex: 1, paddingVertical: 12, paddingHorizontal: 10,
    backgroundColor: '#1E293B', borderRadius: 14,
    borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)',
    alignItems: 'center'
  },
  statBoxValue: { fontSize: 20, fontWeight: '800', color: '#F8FAFC' },
  statBoxUnit: { fontSize: 10, color: '#94A3B8', marginTop: 2 },

  listContainer: { paddingHorizontal: 24, gap: 10, marginBottom: 24 },
  workoutCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 14,
    padding: 16, borderRadius: 18, backgroundColor: '#1E293B',
    borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)'
  },
  emojiBox: {
    width: 50, height: 50, borderRadius: 16,
    backgroundColor: 'rgba(79,70,229,0.12)',
    alignItems: 'center', justifyContent: 'center'
  },
  emojiText: { fontSize: 24 },
  workoutBody: { flex: 1 },
  workoutHeaderRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    marginBottom: 10
  },
  workoutName: { fontSize: 15, fontWeight: '700', color: '#F8FAFC', marginBottom: 3 },
  workoutSubtitle: { fontSize: 12, color: '#94A3B8' },
  workoutStatsRow: { flexDirection: 'row', gap: 14, flexWrap: 'wrap' },
  miniStat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  miniStatText: { fontSize: 12, color: '#94A3B8' },

  loadMoreBtn: {
    alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 24,
    borderRadius: 12, borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)'
  },
  loadMoreText: { color: '#94A3B8', fontSize: 14, fontWeight: '500' }
});
