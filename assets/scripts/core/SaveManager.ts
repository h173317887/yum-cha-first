import { GameState, HistoryEntry, UserPreferences } from '../data/Types';

const SAVE_KEY_PREFIX = 'yum_cha_first_v1_level_';
const PREF_KEY = 'yum_cha_first_v1_prefs';

export interface SavedSession {
    levelId: number;
    levelVersion: number;
    state: GameState;
    history: HistoryEntry[];
    savedAt: number;
}

function getStorage(): Storage | null {
    try {
        if (typeof globalThis !== 'undefined' && (globalThis as any).sys?.localStorage) {
            return (globalThis as any).sys.localStorage;
        }
        if (typeof localStorage !== 'undefined') {
            return localStorage;
        }
    } catch {
        // Ignore storage unavailable environments
    }
    return null;
}

export function saveLevelSession(state: GameState, history: HistoryEntry[]): void {
    const storage = getStorage();
    if (!storage) return;
    const payload: SavedSession = {
        levelId: state.levelId,
        levelVersion: state.levelVersion,
        state,
        history,
        savedAt: Date.now(),
    };
    try {
        storage.setItem(`${SAVE_KEY_PREFIX}${state.levelId}`, JSON.stringify(payload));
    } catch {
        // Storage quota or restricted environment
    }
}

export function loadLevelSession(levelId: number, expectedVersion: number): SavedSession | null {
    const storage = getStorage();
    if (!storage) return null;
    try {
        const raw = storage.getItem(`${SAVE_KEY_PREFIX}${levelId}`);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as SavedSession;
        if (
            !parsed ||
            parsed.levelId !== levelId ||
            parsed.levelVersion !== expectedVersion ||
            !parsed.state
        ) {
            return null;
        }
        return parsed;
    } catch {
        return null;
    }
}

export function clearLevelSession(levelId: number): void {
    const storage = getStorage();
    if (!storage) return;
    try {
        storage.removeItem(`${SAVE_KEY_PREFIX}${levelId}`);
    } catch {
        // Ignore
    }
}

export function loadPreferences(): UserPreferences {
    const defaults: UserPreferences = {
        reduceMotion: false,
        soundEnabled: true,
        peekModeTap: false,
    };
    const storage = getStorage();
    if (!storage) return defaults;
    try {
        const raw = storage.getItem(PREF_KEY);
        if (!raw) return defaults;
        return { ...defaults, ...JSON.parse(raw) };
    } catch {
        return defaults;
    }
}

export function savePreferences(prefs: UserPreferences): void {
    const storage = getStorage();
    if (!storage) return;
    try {
        storage.setItem(PREF_KEY, JSON.stringify(prefs));
    } catch {
        // Ignore
    }
}
