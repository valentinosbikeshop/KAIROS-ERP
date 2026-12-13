'use client';

import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_UF_RATE_CLP, DEFAULT_USD_RATE_CLP } from '@/lib/constants';
import type { DailyFxRates, FxSource } from '@/lib/fx-rates';
import { getSantiagoDateString } from '@/lib/santiago-date';

const STORAGE_KEY = 'figura_daily_fx_v1';

interface UseFxRatesOptions {
  fallbackUf?: number | null;
  fallbackUsd?: number | null;
  autoFetch?: boolean;
}

interface UseFxRatesResult extends DailyFxRates {
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refresh: () => Promise<DailyFxRates | null>;
}

let sharedRates: DailyFxRates | null = null;
let sharedFetchDate: string | null = null;
let inFlightPromise: Promise<DailyFxRates | null> | null = null;
const listeners = new Set<(rates: DailyFxRates) => void>();

function isValidRatesPayload(data: unknown): data is DailyFxRates {
  if (!data || typeof data !== 'object') return false;
  const rec = data as Record<string, unknown>;
  return (
    typeof rec.ufClp === 'number' &&
    Number.isFinite(rec.ufClp) &&
    rec.ufClp > 1000 &&
    typeof rec.usdClp === 'number' &&
    Number.isFinite(rec.usdClp) &&
    rec.usdClp > 100 &&
    typeof rec.date === 'string' &&
    typeof rec.source === 'string'
  );
}

function readStoredFx(today: string): DailyFxRates | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    const fetchedOn =
      parsed && typeof parsed === 'object'
        ? (parsed as Record<string, unknown>).fetchedOn
        : undefined;
    if (isValidRatesPayload(parsed) && (parsed.date === today || fetchedOn === today)) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeStoredFx(rates: DailyFxRates): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...rates, fetchedOn: getSantiagoDateString() })
    );
  } catch {
    // ignore quota errors
  }
}

function notifyListeners(rates: DailyFxRates): void {
  sharedRates = rates;
  sharedFetchDate = getSantiagoDateString();
  listeners.forEach((cb) => cb(rates));
}

async function fetchFxEndpoint(forceRefresh: boolean): Promise<DailyFxRates | null> {
  if (!forceRefresh && inFlightPromise) {
    return inFlightPromise;
  }

  const url = forceRefresh ? '/api/fx?refresh=1' : '/api/fx';
  const task = (async (): Promise<DailyFxRates | null> => {
    try {
      const signal =
        typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
          ? AbortSignal.timeout(4500)
          : undefined;
      const res = await fetch(url, { cache: 'no-store', ...(signal ? { signal } : {}) });
      if (!res.ok) return null;
      const data = (await res.json()) as unknown;
      if (!isValidRatesPayload(data)) return null;
      writeStoredFx(data);
      notifyListeners(data);
      return data;
    } catch {
      return null;
    } finally {
      if (!forceRefresh) {
        inFlightPromise = null;
      }
    }
  })();

  if (!forceRefresh) {
    inFlightPromise = task;
  }
  return task;
}

export function useFxRates(options: UseFxRatesOptions = {}): UseFxRatesResult {
  const { fallbackUf, fallbackUsd, autoFetch = true } = options;

  const safeFallbackUf =
    fallbackUf && Number(fallbackUf) > 1 ? Number(fallbackUf) : DEFAULT_UF_RATE_CLP;
  const safeFallbackUsd =
    fallbackUsd && Number(fallbackUsd) > 1 ? Number(fallbackUsd) : DEFAULT_USD_RATE_CLP;

  const [rates, setRates] = useState<DailyFxRates>(() => {
    if (sharedRates) return sharedRates;
    return {
      ufClp: safeFallbackUf,
      usdClp: safeFallbackUsd,
      date: getSantiagoDateString(),
      source: 'default' as FxSource,
      stale: true,
    };
  });
  const [loading, setLoading] = useState<boolean>(autoFetch && !sharedRates);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onUpdate = (next: DailyFxRates) => {
      setRates(next);
    };
    listeners.add(onUpdate);
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  useEffect(() => {
    if (sharedRates) {
      setRates(sharedRates);
      setLoading(false);
    } else {
      const today = getSantiagoDateString();
      const stored = readStoredFx(today);
      if (stored) {
        sharedRates = stored;
        sharedFetchDate = today;
        setRates(stored);
      } else {
        setRates((prev) =>
          prev.source === 'default'
            ? {
                ...prev,
                ufClp: safeFallbackUf,
                usdClp: safeFallbackUsd,
                date: today,
              }
            : prev
        );
      }
    }

    if (!autoFetch) {
      setLoading(false);
      return;
    }

    const today = getSantiagoDateString();
    if (sharedRates && sharedFetchDate === today && !sharedRates.stale) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    fetchFxEndpoint(false).then((result) => {
      if (!active) return;
      if (result) {
        setRates(result);
        setError(null);
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [autoFetch, safeFallbackUf, safeFallbackUsd]);

  const refresh = useCallback(async (): Promise<DailyFxRates | null> => {
    setRefreshing(true);
    setError(null);
    const result = await fetchFxEndpoint(true);
    setRefreshing(false);
    if (result) {
      setRates(result);
      return result;
    }
    setError('No se pudo actualizar la tasa diaria; usando respaldo.');
    return null;
  }, []);

  return {
    ...rates,
    loading,
    refreshing,
    error,
    refresh,
  };
}
