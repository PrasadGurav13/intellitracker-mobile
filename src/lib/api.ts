import { Platform } from 'react-native';
import { storage, STORAGE_KEYS } from './storage';

const DEFAULT_API_URL = Platform.select({
  android: 'http://10.0.2.2:4000/api',
  default: 'http://localhost:4000/api',
});

export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL).replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;
  details?: Array<{ field: string; message: string }>;

  constructor(message: string, status: number, details?: Array<{ field: string; message: string }>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export interface AuthUser {
  id: number;
  email: string;
  firstName: string;
  lastName?: string | null;
  mobileNo?: string | null;
  profile?: UserProfile | null;
}

export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';

export interface UserProfile {
  id: number;
  userId: number;
  age?: number | null;
  heightCm?: number | null;
  weightKg?: number | null;
  experienceLevel?: ExperienceLevel | null;
}

export interface AuthResponse {
  token: { accessToken: string } | string;
  userData: AuthUser;
}

export interface ExerciseItem {
  id: number;
  name: string;
  category?: string | null;
  isDeleted?: boolean;
  createdAt?: string;
}

export interface WorkoutSetItem {
  id: number;
  weightKg?: number | null;
  reps?: number | null;
  durationSec?: number | null;
}

export interface WorkoutExerciseItem {
  id: number;
  exerciseId: number;
  exercise?: ExerciseItem;
  sets: WorkoutSetItem[];
}

export interface WorkoutItem {
  id: number;
  userId: number;
  date: string;
  notes?: string | null;
  isDeleted?: boolean;
  exercises?: WorkoutExerciseItem[];
}

export type GoalType = 'lift_weight' | 'workout_frequency' | 'body_weight';

export interface GoalItem {
  id: number;
  userId: number;
  type: GoalType;
  exerciseId?: number | null;
  exercise?: ExerciseItem | null;
  targetValue: number;
  currentValue: number;
  completed: boolean;
  isDeleted?: boolean;
  createdAt?: string;
}

interface RequestOptions extends RequestInit {
  auth?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { auth = true, headers, ...rest } = options;
  const token = auth ? storage.getString(STORAGE_KEYS.AUTH_TOKEN) : null;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers || {}),
    },
  });

  const text = await response.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!response.ok) {
    if (response.status === 401 && auth && unauthorizedHandler) {
      unauthorizedHandler();
    }
    const detailMsg = Array.isArray(json?.details) && json.details.length > 0
      ? json.details.map((d: { message: string }) => d.message).join(', ')
      : undefined;
    const message = detailMsg || json?.message || `Request failed (${response.status})`;
    throw new ApiError(message, response.status, json?.details);
  }

  return json as T;
}

export function extractToken(tokenField: AuthResponse['token']): string {
  return typeof tokenField === 'string' ? tokenField : tokenField.accessToken;
}

export const authApi = {
  login(email: string, password: string) {
    return apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email, password }),
    });
  },

  signup(payload: {
    firstName: string;
    lastName?: string;
    email: string;
    mobileNo: string;
    password: string;
  }) {
    return apiRequest<AuthResponse>('/auth/signup', {
      method: 'POST',
      auth: false,
      body: JSON.stringify(payload),
    });
  },

  forgotPassword(email: string) {
    return apiRequest<{ message: string; resetToken?: string }>('/auth/forgot-password', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email }),
    });
  },

  resetPassword(token: string, newPassword: string) {
    return apiRequest<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ token, newPassword }),
    });
  },
};

export const userApi = {
  getMe() {
    return apiRequest<{ success: boolean; data: AuthUser }>('/user/me');
  },

  updateMe(payload: { firstName?: string; lastName?: string; mobileNo?: string }) {
    return apiRequest<{ success: boolean; data: AuthUser }>('/user/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteMe() {
    return apiRequest<{ success: boolean; data: AuthUser }>('/user/me', {
      method: 'DELETE',
    });
  },

  createProfile(payload: {
    age?: number;
    heightCm?: number;
    weightKg?: number;
    experienceLevel?: ExperienceLevel;
  }) {
    return apiRequest<{ success: boolean; data: UserProfile }>('/user/me/profile', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateProfile(payload: {
    age?: number;
    heightCm?: number;
    weightKg?: number;
    experienceLevel?: ExperienceLevel;
  }) {
    return apiRequest<{ success: boolean; data: UserProfile }>('/user/me/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};

export const exerciseApi = {
  list() {
    return apiRequest<{ success: boolean; data: ExerciseItem[] }>('/exercise');
  },

  create(payload: { name: string; category: string }) {
    return apiRequest<{ success: boolean; data: ExerciseItem }>('/exercise', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export const workoutApi = {
  list() {
    return apiRequest<{ success: boolean; data: WorkoutItem[] }>('/workout');
  },

  getById(id: number | string) {
    return apiRequest<{ success: boolean; data: WorkoutItem }>(`/workout/${id}`);
  },

  create(payload: {
    date?: string;
    notes?: string;
    exercises: Array<{
      exerciseId: number;
      sets: Array<{ weightKg?: number; reps?: number; durationSec?: number }>;
    }>;
  }) {
    return apiRequest<{ success: boolean; data: WorkoutItem }>('/workout', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(
    id: number | string,
    payload: {
      date?: string;
      notes?: string;
      exercises?: Array<{
        id?: number;
        exerciseId: number;
        sets: Array<{ id?: number; weightKg?: number; reps?: number; durationSec?: number }>;
      }>;
    }
  ) {
    return apiRequest<{ success: boolean; data: WorkoutItem }>(`/workout/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};

export const goalApi = {
  list() {
    return apiRequest<{ success: boolean; data: GoalItem[] }>('/goal');
  },

  getById(id: number | string) {
    return apiRequest<{ success: boolean; data: GoalItem }>(`/goal/${id}`);
  },

  create(payload: {
    type: GoalType;
    exerciseId?: number;
    targetValue: number;
    currentValue: number;
    completed: boolean;
  }) {
    return apiRequest<{ success: boolean; data: GoalItem }>('/goal', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(
    id: number | string,
    payload: {
      type: GoalType;
      exerciseId?: number;
      targetValue: number;
      currentValue: number;
      completed: boolean;
    }
  ) {
    return apiRequest<{ success: boolean; data: GoalItem }>(`/goal/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};
