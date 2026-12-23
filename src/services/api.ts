import { SEED_DATA } from '../data/seedData';
import type { AppState, AuthSession, UserRole } from '../types';

/**
 * Storage keys used by the demo localStorage adapter.
 * To connect a real backend later, replace the implementations inside
 * `apiService` with `fetch` / `axios` calls returning the same shapes.
 */
const DATA_KEY = 'swasthyalink_demo_data_v1';
const SESSION_KEY = 'swasthyalink_demo_session_v1';

const delay = (ms = 260) => new Promise((resolve) => setTimeout(resolve, ms));

function cloneSeed(): AppState {
  return JSON.parse(JSON.stringify(SEED_DATA)) as AppState;
}

export function loadLocalState(): AppState {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (!raw) {
      const initial = cloneSeed();
      localStorage.setItem(DATA_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed.patients || !parsed.doctors || !parsed.credentials) {
      throw new Error('Corrupt local demo store');
    }
    return parsed;
  } catch {
    const initial = cloneSeed();
    localStorage.setItem(DATA_KEY, JSON.stringify(initial));
    return initial;
  }
}

export function saveLocalState(state: AppState): void {
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function loadLocalSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export function saveLocalSession(session: AuthSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_KEY);
    } else {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export interface LoginPayload {
  role: UserRole;
  email: string;
  password: string;
}

export interface RegisterPayload {
  role: UserRole;
  fullName: string;
  email: string;
  password: string;
  phone: string;
  bloodGroup?: string;
  speciality?: string;
  clinic?: string;
}

export const apiService = {
  async login(state: AppState, payload: LoginPayload): Promise<AuthSession> {
    await delay(320);
    const normalisedEmail = payload.email.trim().toLowerCase();
    const match = state.credentials.find(
      (c) => c.role === payload.role && c.email.toLowerCase() === normalisedEmail
    );

    if (!match) {
      throw new Error(
        `No ${payload.role} demo account found for ${payload.email}. Use the demo credentials shown below or register a new demo account.`
      );
    }

    if (payload.password.trim().length < 4) {
      throw new Error('Please enter a valid password (at least 4 characters).');
    }

    if (match.password !== payload.password) {
      throw new Error('Incorrect password. For pre-seeded demo accounts, use "password123".');
    }

    // Pull latest display name from profile if edited
    let name = match.name;
    if (match.role === 'patient') {
      const p = state.patients.find((x) => x.id === match.id);
      if (p) name = p.fullName;
    } else {
      const d = state.doctors.find((x) => x.id === match.id);
      if (d) name = d.name;
    }

    return {
      role: match.role,
      userId: match.id,
      name,
      email: match.email,
    };
  },

  async simulateSave<T>(result: T, ms = 240): Promise<T> {
    await delay(ms);
    return result;
  },

  resetDemoData(): AppState {
    const fresh = cloneSeed();
    saveLocalState(fresh);
    return fresh;
  },
};
