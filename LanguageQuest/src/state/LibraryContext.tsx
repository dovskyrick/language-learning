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
import { fetchManifest } from '../services/firebase';
import { Manifest } from '../types';

interface LibraryContextValue {
  manifest: Manifest | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

/** Loads the lesson manifest once after sign-in and shares it with every screen. */
export function LibraryProvider({ children }: PropsWithChildren) {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchManifest();
      if (!mountedRef.current) return;
      setManifest(data);
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Failed to load lessons');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const value = useMemo<LibraryContextValue>(
    () => ({ manifest, loading, error, reload: load }),
    [manifest, loading, error, load],
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryContextValue {
  const value = useContext(LibraryContext);
  if (!value) throw new Error('useLibrary must be used inside LibraryProvider');
  return value;
}
