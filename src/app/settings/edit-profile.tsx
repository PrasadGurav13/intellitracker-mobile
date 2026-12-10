import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, Phone, Ruler, Scale, User, Calendar } from 'lucide-react-native';
import { Input } from '../../components/ui/Input';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { useAuth } from '../../context/AuthContext';
import { ExperienceLevel, userApi } from '../../lib/api';

const EXPERIENCE_LEVELS: Array<{ id: ExperienceLevel; label: string }> = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
];

export default function EditProfileScreen() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();

  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [mobileNo, setMobileNo] = useState(user?.mobileNo ?? '');
  const [age, setAge] = useState(user?.profile?.age ? String(user.profile.age) : '');
  const [heightCm, setHeightCm] = useState(user?.profile?.heightCm ? String(user.profile.heightCm) : '');
  const [weightKg, setWeightKg] = useState(user?.profile?.weightKg ? String(user.profile.weightKg) : '');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    user?.profile?.experienceLevel ?? 'intermediate'
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    setError('');
    const cleanPhone = mobileNo.replace(/\D/g, '');
    if (firstName.trim().length < 2) {
      setError('First name must be at least 2 characters');
      return;
    }
    if (cleanPhone && cleanPhone.length !== 10) {
      setError('Mobile number must be 10 digits');
      return;
    }

    setSaving(true);
    try {
      await userApi.updateMe({
        firstName: firstName.trim(),
        lastName: lastName.trim() || undefined,
        mobileNo: cleanPhone || undefined,
      });

      const profilePayload: {
        age?: number;
        heightCm?: number;
        weightKg?: number;
        experienceLevel?: ExperienceLevel;
      } = {
        experienceLevel,
      };
      if (age.trim() && Number(age) > 0) profilePayload.age = Math.round(Number(age));
      if (heightCm.trim() && Number(heightCm) > 0) profilePayload.heightCm = Number(heightCm);
      if (weightKg.trim() && Number(weightKg) > 0) profilePayload.weightKg = Number(weightKg);

      if (user?.profile) {
        await userApi.updateProfile(profilePayload);
      } else {
        await userApi.createProfile(profilePayload);
      }

      await refreshUser();
      router.back();
    } catch (err: any) {
      const msg = err?.message || 'Failed to update profile';
      setError(msg);
      Alert.alert('Update Failed', msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
              <ChevronLeft size={28} color="#94A3B8" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Edit Profile</Text>
          </View>

          <View style={styles.form}>
            <Input
              label="First name"
              placeholder="Alex"
              icon={<User size={18} color="#94A3B8" />}
              value={firstName}
              onChangeText={setFirstName}
            />
            <Input
              label="Last name"
              placeholder="Johnson"
              icon={<User size={18} color="#94A3B8" />}
              value={lastName}
              onChangeText={setLastName}
            />
            <Input
              label="Mobile number"
              placeholder="10-digit mobile number"
              icon={<Phone size={18} color="#94A3B8" />}
              value={mobileNo}
              onChangeText={setMobileNo}
              keyboardType="phone-pad"
              maxLength={10}
            />

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Input
                  label="Age"
                  placeholder="27"
                  icon={<Calendar size={18} color="#94A3B8" />}
                  value={age}
                  onChangeText={setAge}
                  keyboardType="numeric"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Input
                  label="Height (cm)"
                  placeholder="178"
                  icon={<Ruler size={18} color="#94A3B8" />}
                  value={heightCm}
                  onChangeText={setHeightCm}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <Input
              label="Weight (kg)"
              placeholder="75"
              icon={<Scale size={18} color="#94A3B8" />}
              value={weightKg}
              onChangeText={setWeightKg}
              keyboardType="numeric"
            />

            <View>
              <Text style={styles.label}>Experience Level</Text>
              <View style={styles.chipRow}>
                {EXPERIENCE_LEVELS.map((lvl) => {
                  const active = experienceLevel === lvl.id;
                  return (
                    <TouchableOpacity
                      key={lvl.id}
                      onPress={() => setExperienceLevel(lvl.id)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{lvl.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <PrimaryButton
              label="Save Changes"
              onPress={handleSave}
              loading={saving}
              style={{ marginTop: 12 }}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  scrollContent: { paddingBottom: 60 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
  },
  backBtn: { padding: 8, marginLeft: -8 },
  headerTitle: { fontSize: 28, fontWeight: '800', color: '#F8FAFC', letterSpacing: -0.5 },
  form: { paddingHorizontal: 24, gap: 16 },
  row: { flexDirection: 'row', gap: 12 },
  label: { fontSize: 13, fontWeight: '600', color: '#94A3B8', marginBottom: 8 },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#1E293B',
    borderWidth: 1.5,
    borderColor: 'rgba(248,250,252,0.08)',
    alignItems: 'center',
  },
  chipActive: {
    backgroundColor: 'rgba(79,70,229,0.2)',
    borderColor: '#4F46E5',
  },
  chipText: { fontSize: 13, fontWeight: '600', color: '#94A3B8' },
  chipTextActive: { color: '#F8FAFC' },
  errorText: { color: '#EF4444', textAlign: 'center', fontSize: 13 },
});
