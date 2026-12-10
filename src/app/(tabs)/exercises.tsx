import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, RefreshControl, Modal, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus, Search, X } from 'lucide-react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { exerciseApi, ExerciseItem } from '../../lib/api';
import { getCategoryMeta } from '../../lib/formatters';

const CATEGORY_NAMES = ['Chest', 'Back', 'Legs', 'Arms', 'Shoulders', 'Core', 'Cardio', 'Full Body'];

export default function ExerciseLibraryScreen() {
  const router = useRouter();
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [exercises, setExercises] = useState<ExerciseItem[]>([]);
  const [selectedExercise, setSelectedExercise] = useState<ExerciseItem | null>(null);
  const [query, setQuery] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("Chest");
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadExercises = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await exerciseApi.list();
      setExercises((res.data ?? []).filter((e) => !e.isDeleted));
    } catch (err: any) {
      setError(err?.message || "Failed to load exercises");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const handleCreateExercise = async () => {
    const trimmed = newName.trim();
    if (trimmed.length < 2) {
      Alert.alert("Invalid Name", "Exercise name must be at least 2 characters.");
      return;
    }
    setCreating(true);
    try {
      const res = await exerciseApi.create({ name: trimmed, category: newCategory });
      if (res.data) {
        setExercises((prev) => [...prev, res.data]);
      }
      setNewName("");
      setShowCreateModal(false);
    } catch (err: any) {
      Alert.alert("Create Failed", err?.message || "Could not create exercise");
    } finally {
      setCreating(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadExercises();
    }, [loadExercises])
  );

  const categories = useMemo(() => {
    return CATEGORY_NAMES.map((name) => {
      const meta = getCategoryMeta(name);
      const count = exercises.filter(
        (e) => (e.category || '').toLowerCase() === name.toLowerCase()
      ).length;
      return { name, emoji: meta.emoji, color: meta.color, count };
    });
  }, [exercises]);

  const filtered = exercises.filter(e =>
    (!activeCategory || (e.category || '').toLowerCase() === activeCategory.toLowerCase()) &&
    (!query || e.name.toLowerCase().includes(query.toLowerCase()))
  );

  return (
    <>
      <SafeAreaView style={styles.container} edges={['top']}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadExercises(true)} tintColor="#4F46E5" />
          }
        >
        
        {/* Header */}
        <View style={[styles.header, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
          <Text style={styles.headerTitle}>Exercise Library</Text>
          <TouchableOpacity
            onPress={() => setShowCreateModal(true)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              backgroundColor: '#4F46E5',
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 20,
            }}
          >
            <Plus size={16} color="#FFF" />
            <Text style={{ color: '#FFF', fontSize: 13, fontWeight: '700' }}>Add</Text>
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={styles.searchContainer}>
          <Search size={18} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Search exercises, muscles..."
            placeholderTextColor="#64748B"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery("")}>
              <X size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        {/* Total count */}
        <Text style={styles.countText}>{exercises.length} exercises in library</Text>

        {/* Categories grid */}
        <View style={styles.categoriesGrid}>
          {categories.map(cat => {
            const isActive = activeCategory === cat.name;
            return (
              <TouchableOpacity
                key={cat.name}
                onPress={() => setActiveCategory(isActive ? null : cat.name)}
                style={[
                  styles.categoryBox,
                  isActive && { backgroundColor: `${cat.color}20`, borderColor: cat.color, borderWidth: 2 }
                ]}
              >
                <Text style={styles.catEmoji}>{cat.emoji}</Text>
                <Text style={[styles.catName, isActive && { color: cat.color }]}>{cat.name}</Text>
                <Text style={styles.catCount}>{cat.count}</Text>
              </TouchableOpacity>
            )
          })}
        </View>

        {/* Active Category Header */}
        {activeCategory && (
          <View style={styles.activeCatHeader}>
            <Text style={styles.activeCatTitle}>{activeCategory} Exercises</Text>
            <TouchableOpacity onPress={() => setActiveCategory(null)}>
              <Text style={styles.showAllText}>Show all</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Exercise list */}
        {loading && exercises.length === 0 ? (
          <View style={{ padding: 24, alignItems: 'center' }}>
            <ActivityIndicator color="#4F46E5" />
          </View>
        ) : null}

        {error ? (
          <TouchableOpacity onPress={() => loadExercises()} style={{ padding: 16, alignItems: 'center' }}>
            <Text style={{ color: '#EF4444' }}>{error} — Tap to retry</Text>
          </TouchableOpacity>
        ) : null}

        <View style={styles.listContainer}>
          {!loading && filtered.length === 0 ? (
            <View style={{ padding: 24, alignItems: 'center' }}>
              <Text style={{ color: '#94A3B8' }}>No exercises match your filter.</Text>
            </View>
          ) : (
            filtered.map(ex => {
              const meta = getCategoryMeta(ex.category);
              return (
                <TouchableOpacity
                  key={ex.id}
                  onPress={() => setSelectedExercise(ex)}
                  style={styles.exerciseRow}
                >
                  <View style={styles.exEmojiBox}>
                    <Text style={styles.exEmoji}>{meta.emoji}</Text>
                  </View>

                  <View style={styles.exInfo}>
                    <Text style={styles.exName}>{ex.name}</Text>
                    <Text style={styles.exMuscle}>{ex.category || 'General'}</Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>

      </ScrollView>
      </SafeAreaView>

      {/* Exercise detail modal */}
      <Modal visible={!!selectedExercise} transparent animationType="slide" statusBarTranslucent onRequestClose={() => setSelectedExercise(null)}>
        {selectedExercise && (
          <View style={styles.modalOverlay}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelectedExercise(null)} />
            <View style={styles.modalContent}>
              
              <View style={styles.modalHandle} />

              <View style={styles.modalHeaderRow}>
                <View style={styles.modalEmojiBox}>
                  <Text style={styles.modalEmoji}>{getCategoryMeta(selectedExercise.category).emoji}</Text>
                </View>
                <View style={styles.modalHeaderInfo}>
                  <Text style={styles.modalTitle}>{selectedExercise.name}</Text>
                  <View style={styles.pillsRow}>
                    <View style={styles.pill}>
                      <Text style={styles.pillText}>{selectedExercise.category || 'General'}</Text>
                    </View>
                  </View>
                </View>
                <TouchableOpacity onPress={() => setSelectedExercise(null)} style={{ padding: 4 }}>
                  <X size={24} color="#94A3B8" />
                </TouchableOpacity>
              </View>

              <View style={styles.infoGrid}>
                {[
                  { label: "Category", value: selectedExercise.category || "General" },
                  { label: "Exercise ID", value: `#${selectedExercise.id}` },
                ].map(info => (
                  <View key={info.label} style={styles.infoBox}>
                    <Text style={styles.infoLabel}>{info.label}</Text>
                    <Text style={styles.infoValue}>{info.value}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.howToBox}>
                <Text style={styles.howToTitle}>How to perform</Text>
                <Text style={styles.howToText}>
                  1. Set up the equipment with appropriate weight.{"\n"}
                  2. Position yourself correctly with proper form.{"\n"}
                  3. Perform the movement through full range of motion.{"\n"}
                  4. Control the eccentric (lowering) phase.{"\n"}
                  5. Breathe in on the way down, out on the way up.
                </Text>
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity onPress={() => setSelectedExercise(null)} style={styles.closeBtn}>
                  <Text style={styles.closeBtnText}>Close</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.addBtn}
                  onPress={() => {
                    setSelectedExercise(null);
                    router.push('/workout/create');
                  }}
                >
                  <Text style={styles.addBtnText}>Add to Workout</Text>
                </TouchableOpacity>
              </View>

            </View>
          </View>
        )}
      </Modal>

      {/* Create Exercise modal */}
      <Modal visible={showCreateModal} transparent animationType="slide" statusBarTranslucent onRequestClose={() => setShowCreateModal(false)}>
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowCreateModal(false)} />
          <View style={styles.modalContent}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>New Exercise</Text>
              <TouchableOpacity onPress={() => setShowCreateModal(false)} style={{ padding: 4 }}>
                <X size={24} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 13, fontWeight: '600', color: '#94A3B8', marginBottom: 8 }}>Exercise Name</Text>
            <TextInput
              style={{
                height: 48,
                paddingHorizontal: 14,
                borderRadius: 12,
                backgroundColor: '#0F172A',
                borderWidth: 1,
                borderColor: 'rgba(248,250,252,0.1)',
                color: '#F8FAFC',
                fontSize: 15,
                marginBottom: 16,
              }}
              value={newName}
              onChangeText={setNewName}
              placeholder="e.g. Incline Dumbbell Press"
              placeholderTextColor="#64748B"
            />

            <Text style={{ fontSize: 13, fontWeight: '600', color: '#94A3B8', marginBottom: 8 }}>Category</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 }}>
              {CATEGORY_NAMES.map((cat) => {
                const active = newCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => setNewCategory(cat)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 12,
                      backgroundColor: active ? 'rgba(79,70,229,0.25)' : '#0F172A',
                      borderWidth: 1,
                      borderColor: active ? '#4F46E5' : 'rgba(248,250,252,0.08)',
                    }}
                  >
                    <Text style={{ color: active ? '#F8FAFC' : '#94A3B8', fontSize: 13, fontWeight: '600' }}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setShowCreateModal(false)} style={styles.closeBtn}>
                <Text style={styles.closeBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCreateExercise}
                disabled={creating}
                style={[styles.addBtn, creating && { opacity: 0.6 }]}
              >
                <Text style={styles.addBtnText}>{creating ? 'Saving...' : 'Create'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  scrollContent: { paddingBottom: 60 },
  
  header: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 20 },
  headerTitle: { fontSize: 28, fontWeight: '800', color: '#F8FAFC', letterSpacing: -0.5 },
  
  searchContainer: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginHorizontal: 24, marginBottom: 12, paddingHorizontal: 16,
    height: 48, borderRadius: 14, backgroundColor: '#1E293B',
    borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)'
  },
  searchInput: { flex: 1, color: '#F8FAFC', fontSize: 15 },
  countText: { fontSize: 13, color: '#94A3B8', paddingHorizontal: 24, marginBottom: 16 },
  
  categoriesGrid: {
    flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 24, gap: 10, marginBottom: 24
  },
  categoryBox: {
    width: '22.5%', paddingVertical: 12, borderRadius: 14, backgroundColor: '#1E293B',
    borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)',
    alignItems: 'center', justifyContent: 'center'
  },
  catEmoji: { fontSize: 22, marginBottom: 4 },
  catName: { fontSize: 11, fontWeight: '600', color: '#F8FAFC', marginBottom: 2 },
  catCount: { fontSize: 10, color: '#94A3B8' },

  activeCatHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 24, marginBottom: 12
  },
  activeCatTitle: { fontSize: 16, fontWeight: '700', color: '#F8FAFC' },
  showAllText: { fontSize: 13, fontWeight: '600', color: '#4F46E5' },

  listContainer: { paddingHorizontal: 24, gap: 10 },
  exerciseRow: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    padding: 14, borderRadius: 16, backgroundColor: '#1E293B',
    borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)'
  },
  exEmojiBox: {
    width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(79,70,229,0.12)',
    alignItems: 'center', justifyContent: 'center'
  },
  exEmoji: { fontSize: 24 },
  exInfo: { flex: 1 },
  exName: { fontSize: 15, fontWeight: '700', color: '#F8FAFC', marginBottom: 3 },
  exMuscle: { fontSize: 12, color: '#94A3B8', marginBottom: 6 },
  
  pillsRow: { flexDirection: 'row', gap: 6 },
  pill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: 'rgba(248,250,252,0.08)' },
  pillText: { fontSize: 11, fontWeight: '600', color: '#94A3B8' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end', margin: 0, bottom: 0 },
  modalContent: {
    backgroundColor: '#1E293B', borderTopLeftRadius: 28, borderTopRightRadius: 28,
    padding: 24, paddingBottom: 50, maxHeight: '85%'
  },
  modalHandle: {
    width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(248,250,252,0.1)',
    alignSelf: 'center', marginBottom: 20
  },
  modalHeaderRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 16, marginBottom: 24 },
  modalEmojiBox: {
    width: 64, height: 64, borderRadius: 20, backgroundColor: 'rgba(79,70,229,0.12)',
    alignItems: 'center', justifyContent: 'center'
  },
  modalEmoji: { fontSize: 32 },
  modalHeaderInfo: { flex: 1 },
  modalTitle: { fontSize: 22, fontWeight: '800', color: '#F8FAFC', marginBottom: 8, letterSpacing: -0.3 },
  
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 },
  infoBox: {
    width: '48%', padding: 12, borderRadius: 14, backgroundColor: 'rgba(248,250,252,0.05)'
  },
  infoLabel: { fontSize: 11, color: '#94A3B8', fontWeight: '500', marginBottom: 4 },
  infoValue: { fontSize: 14, fontWeight: '700', color: '#F8FAFC' },
  
  howToBox: {
    padding: 16, borderRadius: 14, backgroundColor: 'rgba(248,250,252,0.05)', marginBottom: 24
  },
  howToTitle: { fontSize: 13, fontWeight: '700', color: '#F8FAFC', marginBottom: 8 },
  howToText: { fontSize: 13, color: '#94A3B8', lineHeight: 22 },
  
  modalActions: { flexDirection: 'row', gap: 12 },
  closeBtn: {
    flex: 1, height: 52, borderRadius: 14, backgroundColor: 'rgba(248,250,252,0.1)',
    alignItems: 'center', justifyContent: 'center'
  },
  closeBtnText: { color: '#F8FAFC', fontSize: 15, fontWeight: '600' },
  addBtn: {
    flex: 2, height: 52, borderRadius: 14, backgroundColor: '#4F46E5',
    alignItems: 'center', justifyContent: 'center'
  },
  addBtnText: { color: '#FFF', fontSize: 15, fontWeight: '700' }
});
