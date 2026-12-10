import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NumberSelector } from '../../components/ui/NumberSelector';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { StepHeader } from '../../components/ui/StepHeader';
import { useOnboarding } from '../../context/OnboardingContext';

export default function OnboardingWeight() {
  const router = useRouter();
  const { data, setWeightKg } = useOnboarding();
  const [kg, setKg] = useState(data.weightKg);
  const [unit, setUnit] = useState<'kg' | 'lbs'>('kg');

  const handleContinue = () => {
    setWeightKg(kg);
    router.push('/onboarding/experience');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <StepHeader
          step={3}
          total={5}
          title="What's your weight?"
          subtitle="Helps calculate calories burned and volume metrics."
          onBack={() => router.back()}
        />

        <View style={styles.content}>
          <View style={styles.toggleContainer}>
            <TouchableOpacity
              style={[styles.toggleBtn, unit === 'kg' && styles.toggleActive]}
              onPress={() => setUnit('kg')}
            >
              <Text style={[styles.toggleText, unit === 'kg' && styles.toggleTextActive]}>kg</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleBtn, unit === 'lbs' && styles.toggleActive]}
              onPress={() => setUnit('lbs')}
            >
              <Text style={[styles.toggleText, unit === 'lbs' && styles.toggleTextActive]}>lbs</Text>
            </TouchableOpacity>
          </View>

          <NumberSelector
            value={kg}
            onChange={setKg}
            min={30} max={200}
            unit={unit === 'kg' ? 'kg' : Math.round(kg * 2.20462) + ' lbs'}
          />
        </View>

        <View style={styles.footer}>
          <PrimaryButton label="Continue" onPress={handleContinue} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#0F172A' },
  container: { flex: 1, paddingTop: 20 },
  content: { flex: 1, paddingHorizontal: 24 },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#263348',
    borderRadius: 12,
    padding: 4,
    marginTop: 20,
    marginBottom: 8,
  },
  toggleBtn: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleActive: {
    backgroundColor: '#4F46E5',
  },
  toggleText: {
    color: '#94A3B8',
    fontWeight: '600',
    fontSize: 14,
  },
  toggleTextActive: {
    color: '#FFF',
  },
  footer: { padding: 24, paddingBottom: 50 },
});
