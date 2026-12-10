import { Platform } from 'react-native';
import { createMMKV, type MMKV } from 'react-native-mmkv';

let mmkvInstance: MMKV | null = null;
const memoryFallback = new Map<string, string>();

if (Platform.OS !== 'web') {
  try {
    mmkvInstance = createMMKV({ id: 'intellitracker-storage' });
  } catch {
    mmkvInstance = null;
  }
}

export const STORAGE_KEYS = {
  AUTH_TOKEN: 'auth_token',
  AUTH_USER: 'auth_user',
  SETTINGS: 'app_settings',
} as const;

export const storage = {
  getString(key: string): string | null {
    if (mmkvInstance) {
      return mmkvInstance.getString(key) ?? null;
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
    return memoryFallback.get(key) ?? null;
  },

  set(key: string, value: string): void {
    if (mmkvInstance) {
      mmkvInstance.set(key, value);
      return;
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
      return;
    }
    memoryFallback.set(key, value);
  },

  remove(key: string): void {
    if (mmkvInstance) {
      mmkvInstance.remove(key);
      return;
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
      return;
    }
    memoryFallback.delete(key);
  },
};
