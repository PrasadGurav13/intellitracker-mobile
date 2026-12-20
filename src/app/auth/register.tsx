import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Mail, Lock, User, Phone, Eye, EyeOff, ChevronLeft } from 'lucide-react-native';
import { Input } from '../../components/ui/Input';
import { PrimaryButton } from '../../components/ui/PrimaryButton';
import { useAuth } from '../../context/AuthContext';

function getPasswordStrength(pw: string) {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) return { score, label: 'Weak', color: '#EF4444' };
  if (score === 2) return { score, label: 'Medium strength', color: '#F97316' };
  if (score === 3) return { score, label: 'Strong', color: '#22C55E' };
  return { score, label: 'Very strong', color: '#22C55E' };
}

export default function RegisterScreen() {
  const router = useRouter();
  const { signUp } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNo, setMobileNo] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const handleRegister = async () => {
    setError('');
    const trimmedName = name.trim();
    const cleanPhone = mobileNo.replace(/\D/g, '');
    if (!trimmedName || !email.trim() || !cleanPhone || !password) {
      setError('Please fill in all fields');
      return;
    }
    if (cleanPhone.length !== 10) {
      setError('Mobile number must be 10 digits');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long');
      return;
    }

    const parts = trimmedName.split(/\s+/);
    const firstName = parts[0];
    const lastName = parts.slice(1).join(' ') || undefined;

    setLoading(true);
    try {
      await signUp({
        firstName,
        lastName,
        email: email.trim(),
        mobileNo: cleanPhone,
        password,
      });
      router.replace('/onboarding');
    } catch (err: any) {
      setError(err?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/welcome');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <TouchableOpacity style={styles.backButton} onPress={handleBack} hitSlop={10}>
            <ChevronLeft size={20} color="#94A3B8" />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>

        <View style={styles.header}>
          <Text style={styles.title}>Create account</Text>
          <Text style={styles.subtitle}>Start your fitness journey today</Text>
        </View>

        <View style={styles.form}>
          <Input
            label="Full name"
            placeholder="Alex Johnson"
            icon={<User size={18} color="#94A3B8" />}
            value={name}
            onChangeText={setName}
          />

          <Input
            label="Email address"
            placeholder="you@example.com"
            icon={<Mail size={18} color="#94A3B8" />}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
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

          <Input
            label="Password"
            placeholder="At least 8 characters"
            secureTextEntry={!showPw}
            icon={<Lock size={18} color="#94A3B8" />}
            value={password}
            onChangeText={setPassword}
            trailing={
              <TouchableOpacity onPress={() => setShowPw(!showPw)} style={{ padding: 4 }}>
                {showPw ? <EyeOff size={18} color="#94A3B8" /> : <Eye size={18} color="#94A3B8" />}
              </TouchableOpacity>
            }
          />

          {password.length > 0 && (
            <View style={styles.strengthContainer}>
              <View style={styles.strengthBars}>
                {[1, 2, 3, 4].map(i => (
                  <View
                    key={i}
                    style={[
                      styles.strengthBar,
                      { backgroundColor: i <= strength.score ? strength.color : '#263348' },
                    ]}
                  />
                ))}
              </View>
              <Text style={[styles.strengthText, { color: strength.color }]}>{strength.label}</Text>
            </View>
          )}
        </View>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <View style={styles.footer}>
          <PrimaryButton label="Sign Up" onPress={handleRegister} loading={loading} />
          <TouchableOpacity style={styles.loginLink} onPress={() => router.push('/auth/login')}>
            <Text style={styles.loginLinkText}>
              Already have an account? <Text style={styles.loginLinkAccent}>Sign In</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  scrollContent: { flexGrow: 1, padding: 24, paddingTop: 12 },
  backButton: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingVertical: 8, paddingRight: 16, marginBottom: 16 },
  backText: { color: '#94A3B8', fontSize: 16, marginLeft: 4 },
  header: { marginBottom: 28 },
  title: { fontSize: 28, fontWeight: '800', color: '#F8FAFC', marginBottom: 6, letterSpacing: -0.5 },
  subtitle: { fontSize: 15, color: '#94A3B8' },
  form: { gap: 14 },
  strengthContainer: { marginTop: 4 },
  strengthBars: { flexDirection: 'row', gap: 4, marginBottom: 6 },
  strengthBar: { flex: 1, height: 4, borderRadius: 2 },
  strengthText: { fontSize: 12, color: '#F97316' },
  errorText: { color: '#EF4444', textAlign: 'center', marginTop: 16 },
  footer: { marginTop: 32 },
  loginLink: { alignItems: 'center', marginTop: 20, paddingVertical: 8 },
  loginLinkText: { color: '#94A3B8', fontSize: 14 },
  loginLinkAccent: { color: '#6366F1', fontWeight: '700' },
});
