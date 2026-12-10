import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, Edit3 } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter, useLocalSearchParams } from 'expo-router';
import { workoutApi, WorkoutItem } from '../../lib/api';
import { computeWorkoutStats, formatVolume } from '../../lib/formatters';

export default function WorkoutDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [workout, setWorkout] = useState<WorkoutItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadWorkout = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const res = await workoutApi.getById(id);
      setWorkout(res.data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load workout');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadWorkout();
    }, [loadWorkout])
  );

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  if (error || !workout) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', padding: 24 }]}>
        <Text style={{ color: '#EF4444', marginBottom: 16 }}>{error || 'Workout not found'}</Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ color: '#4F46E5', fontWeight: '700' }}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const stats = computeWorkoutStats(workout);
  const detailExercises = (workout.exercises ?? []).map((ex) => ({
    id: ex.id,
    name: ex.exercise?.name || `Exercise #${ex.exerciseId}`,
    sets: (ex.sets ?? []).map((s, idx) => ({
      set: idx + 1,
      weight: s.weightKg ?? 0,
      reps: s.reps ?? 0,
    })),
  }));
  const fullDateLabel = new Date(workout.date).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Header Background Gradient */}
        <LinearGradient
          colors={['rgba(79,70,229,0.15)', 'transparent']}
          style={styles.headerGradient}
        >
          <SafeAreaView edges={['top']} />
          
          <View style={styles.headerTop}>
            <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
              <ChevronLeft size={24} color="#94A3B8" />
            </TouchableOpacity>
            
            <View style={styles.headerTitleBox}>
              <Text style={styles.headerTitle}>{stats.title}</Text>
              <Text style={styles.headerSubtitle}>{fullDateLabel} • {stats.formattedDuration}</Text>
            </View>
            
            <TouchableOpacity style={styles.iconBtn} onPress={() => router.push(`/workout/edit/${workout.id}` as any)}>
              <Edit3 size={22} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          {/* Stats Grid */}
          <View style={styles.statsGrid}>
            {[
              { label: "Exercises", value: String(stats.exerciseCount), color: "#4F46E5" },
              { label: "Total Sets", value: String(stats.totalSets), color: "#8B5CF6" },
              { label: "Volume", value: formatVolume(stats.totalVolumeKg).replace(' kg', ''), color: "#22C55E" },
              { label: "Duration", value: stats.formattedDuration.replace(' min', 'm'), color: "#F97316" },
            ].map(s => (
              <View key={s.label} style={styles.statBox}>
                <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
                <Text style={styles.statLabel}>{s.label}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>

        {/* Notes */}
        {workout.notes ? (
          <View style={styles.section}>
            <View style={styles.notesBox}>
              <Text style={styles.notesEmoji}>🤔</Text>
              <Text style={styles.notesText}>{workout.notes}</Text>
            </View>
          </View>
        ) : null}

        {/* Exercise List */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Exercises</Text>
          
          <View style={styles.exercisesContainer}>
            {detailExercises.map((exercise, index) => (
              <View key={exercise.name} style={styles.exerciseCard}>
                <View style={styles.exerciseHeader}>
                  <Text style={styles.exerciseName}>{index + 1}. {exercise.name}</Text>
                  <Text style={styles.exerciseSetsCount}>{exercise.sets.length} sets</Text>
                </View>

                {/* Sets Table Header */}
                <View style={styles.tableHeaderRow}>
                  <Text style={[styles.tableHeaderCol, { flex: 0.8 }]}>Set</Text>
                  <Text style={[styles.tableHeaderCol, { flex: 1 }]}>kg</Text>
                  <Text style={[styles.tableHeaderCol, { flex: 1 }]}>Reps</Text>
                  <Text style={[styles.tableHeaderCol, { flex: 1, textAlign: 'right' }]}>Vol</Text>
                </View>

                {/* Sets Rows */}
                {exercise.sets.map((s, setIndex) => (
                  <View key={s.set} style={[styles.setRow, setIndex % 2 === 0 && styles.setRowBg]}>
                    <View style={[styles.setCol, { flex: 0.8 }]}>
                      <Text style={styles.setText}>{s.set}</Text>
                    </View>
                    <View style={[styles.setCol, { flex: 1 }]}>
                      <Text style={styles.setText}>{s.weight}</Text>
                    </View>
                    <View style={[styles.setCol, { flex: 1 }]}>
                      <Text style={styles.setText}>{s.reps}</Text>
                    </View>
                    <View style={[styles.setCol, { flex: 1, alignItems: 'flex-end' }]}>
                      <Text style={[styles.setText, { color: '#94A3B8' }]}>{s.weight * s.reps}</Text>
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </View>
        
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  scrollContent: { paddingBottom: 60 },

  headerGradient: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  headerTop: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 24, marginTop: 12,
  },
  iconBtn: { padding: 4 },
  headerTitleBox: { flex: 1, paddingHorizontal: 12 },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#F8FAFC', letterSpacing: -0.5 },
  headerSubtitle: { fontSize: 13, color: '#94A3B8', marginTop: 4 },

  statsGrid: { flexDirection: 'row', gap: 10 },
  statBox: {
    flex: 1, paddingVertical: 12, paddingHorizontal: 4,
    backgroundColor: '#1E293B', borderRadius: 14,
    borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)',
    alignItems: 'center', justifyContent: 'center'
  },
  statValue: { fontSize: 18, fontWeight: '800', marginBottom: 2 },
  statLabel: { fontSize: 10, color: '#94A3B8' },

  section: { paddingHorizontal: 24, marginBottom: 24 },
  
  notesBox: {
    flexDirection: 'row', gap: 12, padding: 16, borderRadius: 14,
    backgroundColor: 'rgba(249,115,22,0.08)', borderWidth: 1, borderColor: 'rgba(249,115,22,0.2)'
  },
  notesEmoji: { fontSize: 18 },
  notesText: { flex: 1, fontSize: 13, color: '#94A3B8', lineHeight: 20 },

  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#F8FAFC', marginBottom: 16 },
  exercisesContainer: { gap: 16 },
  
  exerciseCard: {
    padding: 16, borderRadius: 18, backgroundColor: '#1E293B',
    borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)'
  },
  exerciseHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 16,
  },
  exerciseName: { fontSize: 15, fontWeight: '700', color: '#F8FAFC' },
  exerciseSetsCount: { fontSize: 13, color: '#94A3B8', fontWeight: '600' },
  
  tableHeaderRow: { flexDirection: 'row', marginBottom: 8, paddingHorizontal: 8 },
  tableHeaderCol: { fontSize: 12, color: '#94A3B8', fontWeight: '600' },
  
  setRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 8,
    borderRadius: 8,
  },
  setRowBg: { backgroundColor: 'rgba(248,250,252,0.03)' },
  setCol: { justifyContent: 'center' },
  setText: { fontSize: 15, fontWeight: '600', color: '#F8FAFC' },
});
