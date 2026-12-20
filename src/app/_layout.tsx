import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../context/AuthContext';
import { OnboardingProvider } from '../context/OnboardingContext';

export default function RootLayout() {
  return (
    <SafeAreaProvider style={{ backgroundColor: '#0F172A' }}>
      <StatusBar style="light" />
      <AuthProvider>
        <OnboardingProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: '#0F172A' },
            }}
          />
        </OnboardingProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
