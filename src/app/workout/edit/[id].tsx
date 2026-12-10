import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, Dumbbell, Plus, Trash2, X } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { exerciseApi, ExerciseItem, workoutApi } from '../../../lib/api';

interface DraftSet {
  id?: number;
  weight: number;
  reps: number;
}

interface DraftExercise {
  id?: number;
  exerciseId: number;
  name: string;
  sets: DraftSet[];
}

export default function EditWorkoutScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [notes, setNotes] = useState('');
  const [exercises, setExercises] = useState<DraftExercise[]>([]);
  const [availableExercises, setAvailableExercises] = useState<ExerciseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const [wRes, eRes] = await Promise.all([workoutApi.getById(id), exerciseApi.list()]);
      const workout = wRes.data;
      setNotes(workout?.notes ?? '');
      setExercises(
        (workout?.exercises ?? []).map((ex) => ({
          id: ex.id,
          exerciseId: ex.exerciseId,
          name: ex.exercise?.name || `Exercise #${ex.exerciseId}`,
          sets: (ex.sets ?? []).map((s) => ({
            id: s.id,
            weight: s.weightKg ?? 0,
            reps: s.reps ?? 0,
          })),
        }))
      );
      setAvailableExercises((eRes.data ?? []).filter((e) => !e.isDeleted));
    } catch (err: any) {
      setError(err?.message || 'Failed to load workout');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddSet = (exIndex: number) => {
    const updated = [...exercises];
    const lastSet = updated[exIndex].sets[updated[exIndex].sets.length - 1];
    updated[exIndex].sets.push({
      weight: lastSet ? lastSet.weight : 0,
      reps: lastSet ? lastSet.reps : 0,
    });
    setExercises(updated);
  };

  const handleRemoveSet = (exIndex: number, setIndex: number) => {
    const updated = [...exercises];
    updated[exIndex].sets.splice(setIndex, 1);
    setExercises(updated);
  };

  const handleRemoveExercise = (exIndex: number) => {
    const updated = [...exercises];
    updated.splice(exIndex, 1);
    setExercises(updated);
  };

  const handleUpdateSet = (exIndex: number, setIndex: number, field: 'weight' | 'reps', value: string) => {
    const updated = [...exercises];
    updated[exIndex].sets[setIndex][field] = Number(value.replace(/[^0-9.]/g, '')) || 0;
    setExercises(updated);
  };

  const handleAddExercise = (ex: ExerciseItem) => {
    setExercises([...exercises, { exerciseId: ex.id, name: ex.name, sets: [{ weight: 0, reps: 0 }] }]);
    setShowPicker(false);
  };

  const handleSave = async () => {
    if (!id) return;
    if (exercises.length === 0) {
      Alert.alert('Validation', 'Keep at least one exercise in the workout.');
      return;
    }
    if (exercises.some((ex) => ex.sets.length === 0)) {
      Alert.alert('Validation', 'Each exercise must have at least one set.');
      return;
    }

    setSaving(true);
    try {
      await workoutApi.update(id, {
        notes: notes.trim() || undefined,
        exercises: exercises.map((ex) => ({
          ...(ex.id ? { id: ex.id } : {}),
          exerciseId: ex.exerciseId,
          sets: ex.sets.map((s) => ({
            ...(s.id ? { id: s.id } : {}),
            weightKg: s.weight,
            reps: s.reps,
          })),
        })),
      });
      router.back();
    } catch (err: any) {
      Alert.alert('Save Failed', err?.message || 'Could not update workout');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center', padding: 24 }]}>
        <Text style={{ color: '#EF4444', marginBottom: 16 }}>{error}</Text>
        <TouchableOpacity onPress={loadData}>
          <Text style={{ color: '#4F46E5', fontWeight: '700' }}>Retry</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
              <ChevronLeft size={28} color="#94A3B8" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Edit Workout</Text>
            <TouchableOpacity
              style={[styles.saveBtn, saving && { opacity: 0.6 }]}
              onPress={handleSave}
              disabled={saving}
            >
              <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.exercisesSection}>
            {exercises.map((exercise, exIndex) => (
              <View key={`${exercise.exerciseId}-${exIndex}`} style={styles.exerciseCard}>
                <View style={styles.exerciseHeader}>
                  <View style={styles.exerciseHeaderLeft}>
                    <View style={styles.iconBox}>
                      <Dumbbell size={18} color="#4F46E5" />
                    </View>
                    <Text style={styles.exerciseName}>{exercise.name}</Text>
                  </View>
                  <TouchableOpacity onPress={() => handleRemoveExercise(exIndex)} style={styles.iconBtn}>
                    <Trash2 size={18} color="#94A3B8" />
                  </TouchableOpacity>
                </View>

                <View style={styles.setsHeaderRow}>
                  <Text style={[styles.setsHeaderCol, { width: 30, textAlign: 'center' }]}>#</Text>
                  <Text style={[styles.setsHeaderCol, { flex: 1, textAlign: 'center' }]}>Weight (kg)</Text>
                  <Text style={[styles.setsHeaderCol, { flex: 1, textAlign: 'center' }]}>Reps</Text>
                  <View style={{ width: 32 }} />
                </View>

                {exercise.sets.map((s, setIndex) => (
                  <View key={setIndex} style={styles.setRow}>
                    <Text style={[styles.setIndex, { width: 30, textAlign: 'center' }]}>{setIndex + 1}</Text>
                    <TextInput
                      style={styles.setInput}
                      value={String(s.weight)}
                      onChangeText={(v) => handleUpdateSet(exIndex, setIndex, 'weight', v)}
                      keyboardType="numeric"
                      selectTextOnFocus
                    />
                    <TextInput
                      style={styles.setInput}
                      value={String(s.reps)}
                      onChangeText={(v) => handleUpdateSet(exIndex, setIndex, 'reps', v)}
                      keyboardType="numeric"
                      selectTextOnFocus
                    />
                    <TouchableOpacity onPress={() => handleRemoveSet(exIndex, setIndex)} style={styles.removeSetBtn}>
                      <X size={16} color="#94A3B8" />
                    </TouchableOpacity>
                  </View>
                ))}

                <TouchableOpacity style={styles.addSetBtn} onPress={() => handleAddSet(exIndex)}>
                  <Plus size={16} color="#4F46E5" />
                  <Text style={styles.addSetText}>Add Set</Text>
                </TouchableOpacity>
              </View>
            ))}

            <TouchableOpacity style={styles.addExerciseBtn} onPress={() => setShowPicker(true)}>
              <Plus size={20} color="#4F46E5" />
              <Text style={styles.addExerciseBtnText}>Add Exercise</Text>
            </TouchableOpacity>

            <View style={styles.notesContainer}>
              <Text style={styles.notesLabel}>Workout Notes</Text>
              <TextInput
                style={styles.notesInput}
                value={notes}
                onChangeText={setNotes}
                placeholder="Workout title or notes..."
                placeholderTextColor="#64748B"
                multiline
                textAlignVertical="top"
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={showPicker} transparent animationType="slide" onRequestClose={() => setShowPicker(false)}>
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowPicker(false)} />
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Exercise</Text>
              <TouchableOpacity onPress={() => setShowPicker(false)}>
                <X size={24} color="#94A3B8" />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {availableExercises.map((ex) => (
                <TouchableOpacity key={ex.id} style={styles.modalItem} onPress={() => handleAddExercise(ex)}>
                  <Text style={styles.modalItemText}>{ex.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  scrollContent: { paddingBottom: 100 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#F8FAFC' },
  iconBtn: { padding: 8 },
  saveBtn: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 24,
  },
  saveBtnText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  exercisesSection: { paddingHorizontal: 24, gap: 16 },
  exerciseCard: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: '#1E293B',
    borderWidth: 1.5,
    borderColor: 'rgba(248,250,252,0.08)',
  },
  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  exerciseHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(79,70,229,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exerciseName: { fontSize: 16, fontWeight: '700', color: '#F8FAFC' },
  setsHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  setsHeaderCol: { fontSize: 12, fontWeight: '600', color: '#94A3B8' },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  setIndex: { fontSize: 14, fontWeight: '700', color: '#94A3B8' },
  setInput: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#0F172A',
    color: '#F8FAFC',
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
    borderWidth: 1,
    borderColor: 'rgba(248,250,252,0.08)',
  },
  removeSetBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(79,70,229,0.1)',
  },
  addSetText: { color: '#4F46E5', fontSize: 14, fontWeight: '700' },
  addExerciseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(79,70,229,0.4)',
    backgroundColor: 'rgba(79,70,229,0.05)',
  },
  addExerciseBtnText: { color: '#4F46E5', fontSize: 15, fontWeight: '700' },
  notesContainer: { marginTop: 8 },
  notesLabel: { fontSize: 14, fontWeight: '700', color: '#F8FAFC', marginBottom: 8 },
  notesInput: {
    minHeight: 100,
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#1E293B',
    color: '#F8FAFC',
    fontSize: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(248,250,252,0.08)',
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: '#1E293B',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#F8FAFC' },
  modalItem: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(248,250,252,0.06)',
  },
  modalItemText: { fontSize: 16, color: '#F8FAFC', fontWeight: '600' },
});
