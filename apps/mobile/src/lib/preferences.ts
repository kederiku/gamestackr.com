import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";

const STORAGE_KEY = "gamestackr.preferences.v1";

interface PreferencesState {
  hapticsEnabled: boolean;
  onboardingCompleted: boolean;
  hydrated: boolean;
  setHapticsEnabled: (value: boolean) => Promise<void>;
  setOnboardingCompleted: (value: boolean) => Promise<void>;
  hydrate: () => Promise<void>;
}

interface PersistedPreferences {
  hapticsEnabled: boolean;
  onboardingCompleted: boolean;
}

const DEFAULT_PERSISTED: PersistedPreferences = {
  hapticsEnabled: true,
  onboardingCompleted: false,
};

async function readPersisted(): Promise<PersistedPreferences> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED;
    const parsed = JSON.parse(raw) as Partial<PersistedPreferences>;
    return { ...DEFAULT_PERSISTED, ...parsed };
  } catch {
    return DEFAULT_PERSISTED;
  }
}

async function writePersisted(value: PersistedPreferences) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(value));
}

function snapshot(state: PreferencesState): PersistedPreferences {
  return {
    hapticsEnabled: state.hapticsEnabled,
    onboardingCompleted: state.onboardingCompleted,
  };
}

export const usePreferencesStore = create<PreferencesState>((set, get) => ({
  hapticsEnabled: DEFAULT_PERSISTED.hapticsEnabled,
  onboardingCompleted: DEFAULT_PERSISTED.onboardingCompleted,
  hydrated: false,
  hydrate: async () => {
    const persisted = await readPersisted();
    set({
      hapticsEnabled: persisted.hapticsEnabled,
      onboardingCompleted: persisted.onboardingCompleted,
      hydrated: true,
    });
  },
  setHapticsEnabled: async (value) => {
    set({ hapticsEnabled: value });
    await writePersisted(snapshot(get()));
  },
  setOnboardingCompleted: async (value) => {
    set({ onboardingCompleted: value });
    await writePersisted(snapshot(get()));
  },
}));
