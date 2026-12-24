import React, {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Progress is cached on-device for now (AsyncStorage) until accounts sync it.
 * Shape: { completed: { [moduleKey::lessonId]: completedAtMs } }
 * v2 scopes keys to the module so different languages never share progress.
 */
const STORAGE_KEY = 'language-quest-progress-v2';
const LEGACY_STORAGE_KEY = 'language-quest-progress-v1';

export interface CompletionResult {
  alreadyCompleted: boolean;
  previousCount: number;
  newCount: number;
}

interface ProgressContextValue {
  ready: boolean;
  completed: Record<string, number>;
  isCompleted: (lessonKey: string) => boolean;
  /**
   * Marks a lesson complete. When siblingKeys (the scoped keys of the lessons
   * in its module) are given, also returns the module's completed count before
   * and after.
   */
  completeLesson: (lessonKey: string, siblingKeys?: string[]) => Promise<CompletionResult>;
  resetProgress: () => Promise<void>;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

type StoredProgress = { completed?: Record<string, number> };

export function ProgressProvider({ children }: PropsWithChildren) {
  const [completed, setCompleted] = useState<Record<string, number>>({});
  const [ready, setReady] = useState(false);
  const completedRef = useRef<Record<string, number>>({});
  const loadPromiseRef = useRef<Promise<void> | null>(null);

  const ensureLoaded = useCallback((): Promise<void> => {
    if (!loadPromiseRef.current) {
      loadPromiseRef.current = AsyncStorage.getItem(STORAGE_KEY)
        .then((raw) => {
          if (!raw) return;
          const parsed = JSON.parse(raw) as StoredProgress;
          const stored =
            parsed && parsed.completed && typeof parsed.completed === 'object'
              ? parsed.completed
              : {};
          completedRef.current = stored;
          setCompleted(stored);
        })
        .catch(() => {
          // A missing or unreadable cache simply starts from zero progress.
        })
        .finally(() => setReady(true));
      // v1 keys were not scoped per module and reported progress across languages.
      AsyncStorage.removeItem(LEGACY_STORAGE_KEY).catch(() => {});
    }
    return loadPromiseRef.current;
  }, []);

  useEffect(() => {
    ensureLoaded();
  }, [ensureLoaded]);

  const persist = useCallback(async (next: Record<string, number>) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ completed: next }));
    } catch {
      // Keep in-memory progress even if the cache write fails.
    }
  }, []);

  const completeLesson = useCallback(
    async (lessonKey: string, siblingKeys?: string[]): Promise<CompletionResult> => {
      await ensureLoaded();
      const before = completedRef.current;
      const keys = siblingKeys && siblingKeys.length > 0 ? siblingKeys : [lessonKey];
      const previousCount = keys.filter((key) => !!before[key]).length;
      if (before[lessonKey]) {
        return { alreadyCompleted: true, previousCount, newCount: previousCount };
      }
      const next = { ...before, [lessonKey]: Date.now() };
      completedRef.current = next;
      setCompleted(next);
      await persist(next);
      const newCount = keys.filter((key) => !!next[key]).length;
      return { alreadyCompleted: false, previousCount, newCount };
    },
    [ensureLoaded, persist],
  );

  const resetProgress = useCallback(async () => {
    await ensureLoaded();
    completedRef.current = {};
    setCompleted({});
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing else to clear if the cache write fails.
    }
  }, [ensureLoaded]);

  const isCompleted = useCallback(
    (lessonKey: string) => !!completed[lessonKey],
    [completed],
  );

  const value = useMemo<ProgressContextValue>(
    () => ({ ready, completed, isCompleted, completeLesson, resetProgress }),
    [ready, completed, isCompleted, completeLesson, resetProgress],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const value = useContext(ProgressContext);
  if (!value) throw new Error('useProgress must be used inside ProgressProvider');
  return value;
}
