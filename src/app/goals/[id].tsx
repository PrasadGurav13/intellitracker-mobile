import { useLocalSearchParams, useRouter } from 'expo-router';
import { Award, Calendar, Check, ChevronLeft, Target, TrendingUp } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { VictoryArea, VictoryAxis, VictoryChart, VictoryLine, VictoryScatter, VictoryTooltip, VictoryVoronoiContainer } from 'victory-native';
import { goalApi, GoalItem } from '../../lib/api';
import { formatGoalDisplay } from '../../lib/formatters';

const getProgressData = (goal: ReturnType<typeof formatGoalDisplay>) => {
  const isLossGoal = goal.typeLabel === "Body Weight";
  const start = isLossGoal ? goal.target * 1.15 : goal.target * 0.7;
  const data = [];
  const points = 6;

  for (let i = 0; i < points; i++) {
    const fraction = i / (points - 1);
    let val = start + (goal.current - start) * fraction;
    if (i > 0 && i < points - 1) {
      val += (i % 2 === 0 ? 1 : -1) * (goal.target * 0.015);
    }
    data.push({
      date: `Wk ${i + 1}`,
      value: Math.round(val * 10) / 10
    });
  }
  return data;
};

export default function GoalDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [rawGoal, setRawGoal] = useState<GoalItem | null>(null);
  const [progressInput, setProgressInput] = useState('');
  const [updating, setUpdating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadGoal = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const res = await goalApi.getById(id);
      setRawGoal(res.data);
      if (res.data) {
        setProgressInput(String(res.data.currentValue));
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load goal');
    } finally {
      setLoading(false);
    }
  }, [id]);

  const handleUpdateGoal = async (nextCurrent: number, nextCompleted: boolean) => {
    if (!rawGoal) return;
    setUpdating(true);
    try {
      const res = await goalApi.update(rawGoal.id, {
        type: rawGoal.type,
        exerciseId: rawGoal.exerciseId ?? undefined,
        targetValue: rawGoal.targetValue,
        currentValue: nextCurrent,
        completed: nextCompleted,
      });
      setRawGoal(res.data);
      setProgressInput(String(res.data.currentValue));
    } catch (err: any) {
      Alert.alert('Update Failed', err?.message || 'Could not update goal');
    } finally {
      setUpdating(false);
    }
  };

  useEffect(() => {
    loadGoal();
  }, [loadGoal]);

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </SafeAreaView>
    );
  }

  if (error || !rawGoal) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center', padding: 24 }]}>
        <Text style={{ color: '#EF4444', marginBottom: 16 }}>{error || 'Goal not found'}</Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ color: '#4F46E5', fontWeight: '700' }}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const goal = formatGoalDisplay(rawGoal);

  const ringRadius = 40;
  const strokeWidth = 8;
  const circumference = 2 * Math.PI * ringRadius;
  const progressClamped = Math.max(0, Math.min(100, goal.progress));
  const strokeDashoffset = circumference - (circumference * progressClamped) / 100;

  const isLossGoal = goal.typeLabel === "Body Weight";
  const remainingValue = Math.max(0, isLossGoal ? goal.current - goal.target : goal.target - goal.current);
  const startValue = Math.round(isLossGoal ? goal.target * 1.15 : goal.target * 0.7);
  const improvement = Math.round(goal.current - startValue);

  const progressData = getProgressData(goal);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        {/* Header Section */}
        <View style={[styles.headerSection, { backgroundColor: `${goal.color}15` }]}>
          <View style={styles.headerTop}>
            <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
              <ChevronLeft size={28} color="#94A3B8" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>{goal.name}</Text>
          </View>

          <View style={styles.overviewContainer}>
            {/* Progress Ring */}
            <View style={styles.ringContainer}>
              <Svg width={100} height={100} viewBox="0 0 100 100">
                <Circle cx="50" cy="50" r={ringRadius} fill="none" stroke="#1E293B" strokeWidth={strokeWidth} />
                <Circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  fill="none"
                  stroke={goal.color}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  origin="50, 50"
                  rotation="-90"
                />
              </Svg>
              <View style={styles.ringTextContainer}>
                <Text style={[styles.ringPercent, { color: goal.color }]}>{goal.progress}%</Text>
              </View>
            </View>

            {/* Metrics Grid */}
            <View style={styles.metricsGrid}>
              {[
                { label: "Current", value: `${goal.current}${goal.unit}`, color: "#F8FAFC" },
                { label: "Target", value: `${goal.target}${goal.unit}`, color: goal.color },
                { label: "Remaining", value: `${remainingValue}${goal.unit}`, color: "#94A3B8" },
                { label: "Status", value: goal.completed ? "Done" : "Active", color: "#F97316" },
              ].map((s, i) => (
                <View key={i} style={styles.metricBox}>
                  <Text style={styles.metricLabel}>{s.label}</Text>
                  <Text style={[styles.metricValue, { color: s.color }]}>{s.value}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Progress Chart */}
        <View style={styles.chartSection}>
          <View style={styles.chartCard}>
            <View style={styles.chartHeader}>
              <Text style={styles.chartTitle}>Progress History</Text>
              <View style={styles.gainBadge}>
                <Text style={styles.gainText}>📈 {goal.progress}% {isLossGoal ? 'progress' : 'gain'}</Text>
              </View>
            </View>

            <View style={styles.chartContainer}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 10 }}>
                <VictoryChart
                  height={180}
                  width={Math.max(400, progressData.length * 80)}
                  padding={{ top: 10, bottom: 25, left: 0, right: 0 }}
                  domainPadding={{ x: 20, y: 30 }}
                  containerComponent={
                    <VictoryVoronoiContainer 
                      voronoiDimension="x"
                      voronoiBlacklist={["targetLine", "progressArea"]}
                      labels={({ datum }) => `${datum.date}\n${datum.value} ${goal.unit}`}
                      labelComponent={
                        <VictoryTooltip
                          renderInPortal={false}
                          style={{ fill: "#F8FAFC", fontSize: 11, fontWeight: "600", textAnchor: "middle" }}
                          flyoutStyle={{ fill: "#0F172A", stroke: goal.color, strokeWidth: 1.5, rx: 8, ry: 8 }}
                          pointerLength={8}
                          dy={-5}
                        />
                      }
                    />
                  }
                >
                  <VictoryAxis
                    style={{
                      axis: { stroke: "transparent" },
                      ticks: { stroke: "transparent" },
                      tickLabels: { fill: "#94A3B8", fontSize: 11, fontWeight: "600" }
                    }}
                  />
                  <VictoryLine
                    name="targetLine"
                    y={() => goal.target}
                    style={{
                      data: { stroke: goal.color, strokeWidth: 1.5, strokeDasharray: "4,4", opacity: 0.5 }
                    }}
                  />
                  <VictoryArea
                    name="progressArea"
                    data={progressData}
                    x="date"
                    y="value"
                    style={{
                      data: { fill: `${goal.color}30`, stroke: goal.color, strokeWidth: 2.5 }
                    }}
                  />
                  <VictoryScatter
                    name="progressScatter"
                    data={progressData}
                    x="date"
                    y="value"
                    size={5}
                    style={{ data: { fill: goal.color, stroke: "#1E293B", strokeWidth: 2 } }}
                  />
                </VictoryChart>
                {/* Update Progress */}
        <View style={styles.statsSection}>
          <Text style={styles.sectionTitle}>Update Progress</Text>
          <View style={styles.updateCard}>
            <View style={styles.updateRow}>
              <TextInput
                style={styles.updateInput}
                value={progressInput}
                onChangeText={setProgressInput}
                keyboardType="numeric"
                placeholder="Current value"
                placeholderTextColor="#64748B"
              />
              <Text style={styles.updateUnit}>{goal.unit}</Text>
              <TouchableOpacity
                style={[styles.updateBtn, { backgroundColor: goal.color }, updating && { opacity: 0.6 }]}
                disabled={updating}
                onPress={() => {
                  const val = Number(progressInput);
                  if (!Number.isFinite(val) || val < 0) {
                    Alert.alert('Invalid Value', 'Please enter a valid number.');
                    return;
                  }
                  const autoDone = isLossGoal ? val <= goal.target : val >= goal.target;
                  handleUpdateGoal(val, autoDone);
                }}
              >
                <Text style={styles.updateBtnText}>{updating ? 'Saving...' : 'Update'}</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.completeBtn, rawGoal.completed && styles.completeBtnActive]}
              disabled={updating}
              onPress={() => handleUpdateGoal(rawGoal.currentValue, !rawGoal.completed)}
            >
              <Check size={16} color={rawGoal.completed ? '#22C55E' : '#F8FAFC'} />
              <Text style={[styles.completeBtnText, rawGoal.completed && { color: '#22C55E' }]}>
                {rawGoal.completed ? 'Completed (Tap to Reopen)' : 'Mark as Completed'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

      </ScrollView>
            </View>
          </View>
        </View>

        {/* Statistics */}
        <View style={styles.statsSection}>
          <Text style={styles.sectionTitle}>Statistics</Text>
          <View style={styles.statsList}>
            {[
              { label: "Started with", value: `${startValue} ${goal.unit}`, icon: <TrendingUp size={18} color="#94A3B8" /> },
              { label: "Total improvement", value: `${improvement > 0 && !isLossGoal ? '+' : ''}${improvement} ${goal.unit}`, icon: <Award size={18} color="#22C55E" /> },
              { label: "Average change", value: `~2.1 ${goal.unit}/mo`, icon: <Calendar size={18} color="#4F46E5" /> },
              { label: "Projected comp.", value: "Dec 25", icon: <Target size={18} color="#F97316" /> },
            ].map((s, i) => (
              <View key={i} style={styles.statRow}>
                <View style={styles.statLabelRow}>
                  {s.icon}
                  <Text style={styles.statLabel}>{s.label}</Text>
                </View>
                <Text style={styles.statValue}>{s.value}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Milestones */}
        <View style={styles.milestoneSection}>
          <Text style={styles.sectionTitle}>Milestones</Text>
          {[
            { label: `Start (${startValue}${goal.unit})`, achieved: true, date: "Wk 1" },
            { label: `Quarter way`, achieved: goal.progress >= 25, date: "Wk 3" },
            { label: `Halfway`, achieved: goal.progress >= 50, date: "Wk 6" },
            { label: `Almost there`, achieved: goal.progress >= 90, date: "Wk 10" },
            { label: `Goal! 🏆 (${goal.target}${goal.unit})`, achieved: goal.progress >= 100, date: "Target" },
          ].map((m, i) => (
            <View key={i} style={styles.milestoneRow}>
              <View style={[styles.milestoneCheck, m.achieved ? styles.milestoneCheckAchieved : {}]}>
                {m.achieved ? <Check size={14} color="#22C55E" strokeWidth={3} /> : <View style={styles.milestoneCheckDot} />}
              </View>
              <Text style={[styles.milestoneLabel, m.achieved ? styles.milestoneLabelAchieved : {}]}>{m.label}</Text>
              <Text style={styles.milestoneDate}>{m.date}</Text>
            </View>
          ))}
        </View>

        {/* Update Progress */}
        <View style={styles.statsSection}>
          <Text style={styles.sectionTitle}>Update Progress</Text>
          <View style={styles.updateCard}>
            <View style={styles.updateRow}>
              <TextInput
                style={styles.updateInput}
                value={progressInput}
                onChangeText={setProgressInput}
                keyboardType="numeric"
                placeholder="Current value"
                placeholderTextColor="#64748B"
              />
              <Text style={styles.updateUnit}>{goal.unit}</Text>
              <TouchableOpacity
                style={[styles.updateBtn, { backgroundColor: goal.color }, updating && { opacity: 0.6 }]}
                disabled={updating}
                onPress={() => {
                  const val = Number(progressInput);
                  if (!Number.isFinite(val) || val < 0) {
                    Alert.alert('Invalid Value', 'Please enter a valid number.');
                    return;
                  }
                  const autoDone = isLossGoal ? val <= goal.target : val >= goal.target;
                  handleUpdateGoal(val, autoDone);
                }}
              >
                <Text style={styles.updateBtnText}>{updating ? 'Saving...' : 'Update'}</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.completeBtn, rawGoal.completed && styles.completeBtnActive]}
              disabled={updating}
              onPress={() => handleUpdateGoal(rawGoal.currentValue, !rawGoal.completed)}
            >
              <Check size={16} color={rawGoal.completed ? '#22C55E' : '#F8FAFC'} />
              <Text style={[styles.completeBtnText, rawGoal.completed && { color: '#22C55E' }]}>
                {rawGoal.completed ? 'Completed (Tap to Reopen)' : 'Mark as Completed'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  scrollContent: { paddingBottom: 60 },

  headerSection: {
    paddingTop: 12, paddingBottom: 24, paddingHorizontal: 16,
    borderBottomLeftRadius: 30, borderBottomRightRadius: 30,
    marginBottom: 20
  },
  headerTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  iconBtn: { padding: 8, marginLeft: -8 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#F8FAFC', flex: 1, marginLeft: 8 },

  overviewContainer: { flexDirection: 'row', alignItems: 'center', gap: 20, paddingHorizontal: 8 },
  ringContainer: { position: 'relative', width: 100, height: 100 },
  ringTextContainer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  ringPercent: { fontSize: 20, fontWeight: '900' },

  metricsGrid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metricBox: {
    width: '48%', padding: 10, borderRadius: 12,
    backgroundColor: '#1E293B', borderWidth: 1, borderColor: 'rgba(248,250,252,0.08)'
  },
  metricLabel: { fontSize: 11, color: '#94A3B8', marginBottom: 2 },
  metricValue: { fontSize: 15, fontWeight: '800' },

  chartSection: { paddingHorizontal: 24, marginBottom: 24 },
  chartCard: {
    padding: 16, borderRadius: 20, backgroundColor: '#1E293B',
    borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)'
  },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  chartTitle: { fontSize: 15, fontWeight: '700', color: '#F8FAFC' },
  gainBadge: { backgroundColor: 'rgba(34,197,94,0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  gainText: { color: '#22C55E', fontSize: 12, fontWeight: '700' },
  chartContainer: { height: 180, marginLeft: -10, marginRight: -10 },

  statsSection: { paddingHorizontal: 24, marginBottom: 24 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#F8FAFC', marginBottom: 12 },
  statsList: { gap: 10 },
  statRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 14, paddingHorizontal: 16, borderRadius: 14,
    backgroundColor: '#1E293B', borderWidth: 1.5, borderColor: 'rgba(248,250,252,0.08)'
  },
  statLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statLabel: { fontSize: 14, color: '#94A3B8', fontWeight: '500' },
  statValue: { fontSize: 15, fontWeight: '700', color: '#F8FAFC' },

  milestoneSection: { paddingHorizontal: 24, marginBottom: 24 },
  milestoneRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  milestoneCheck: {
    width: 28, height: 28, borderRadius: 8, backgroundColor: '#1E293B',
    borderWidth: 2, borderColor: 'rgba(248,250,252,0.08)',
    alignItems: 'center', justifyContent: 'center'
  },
  milestoneCheckAchieved: { backgroundColor: 'rgba(34,197,94,0.15)', borderColor: '#22C55E' },
  milestoneCheckDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(248,250,252,0.08)' },
  milestoneLabel: { flex: 1, fontSize: 14, color: '#94A3B8', fontWeight: '500' },
  milestoneLabelAchieved: { color: '#F8FAFC', fontWeight: '600' },
  milestoneDate: { fontSize: 12, color: '#94A3B8' },

  updateCard: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#1E293B',
    borderWidth: 1.5,
    borderColor: 'rgba(248,250,252,0.08)',
    gap: 12,
  },
  updateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  updateInput: {
    flex: 1,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: 'rgba(248,250,252,0.1)',
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
  },
  updateUnit: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94A3B8',
  },
  updateBtn: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  updateBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700',
  },
  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(248,250,252,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(248,250,252,0.1)',
  },
  completeBtnActive: {
    backgroundColor: 'rgba(34,197,94,0.12)',
    borderColor: 'rgba(34,197,94,0.35)',
  },
  completeBtnText: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '600',
  },
});
