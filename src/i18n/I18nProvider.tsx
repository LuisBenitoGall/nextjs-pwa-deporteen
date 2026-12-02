'use client';

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { I18N_DEFAULTS } from '@/config/constants';
import {
  SUPPORTED_LOCALES,
  DEFAULT_LOCALE,
  LOCALE_LABELS,
  LOCALE_COOKIE_NAME,
  isSupportedLocale,
  type Locale,
} from './config';
import { usePathname } from 'next/navigation';
import { getDictionary, makeT } from './dictionary';
import { lazyChunksForPathname } from './chunks';
import esCoreDict from './messages/es/core.json';

const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 ano

function writeLocaleCookie(locale: Locale) {
  if (typeof document === 'undefined') return;
  try {
    document.cookie = `${LOCALE_COOKIE_NAME}=${locale};path=/;max-age=${LOCALE_COOKIE_MAX_AGE};SameSite=Lax`;
  } catch {
    /* ignore */
  }
}

function readLocaleCookie(): string {
  if (typeof document === 'undefined') return '';
  const m = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE_NAME}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : '';
}

type Messages = Record<string, any>;

/** Traductor del locale por defecto (núcleo): red de seguridad cuando un locale no tiene la clave. */
const defaultT = makeT(esCoreDict as Record<string, any>);

type I18nCtx = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, vars?: Record<string, any>) => string;
  /** Diccionario cargado (para `LegalDoc` y claves anidadas). */
  messages: Messages;
  locales: { code: Locale; label: string; disabled?: boolean }[];
};

export const I18nContext = createContext<I18nCtx>({
  locale: DEFAULT_LOCALE,
  setLocale: () => {},
  t: (k: string, vars?: Record<string, any>) => defaultT(k, { ...I18N_DEFAULTS, ...vars }) ?? k,
  messages: {},
  locales: SUPPORTED_LOCALES.map(code => ({ code, label: LOCALE_LABELS[code] })),
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);
  const [dict, setDict] = useState<Messages>(esCoreDict as Messages); // SSR/primer paint (núcleo es)
  const didInitialRefresh = useRef(false);
  const loadedLocaleRef = useRef<Locale | null>(null);
  const loadedChunksRef = useRef<string>('');

  // Locale inicial: localStorage -> navegador -> default
  useEffect(() => {
    try {
      const stored = (localStorage.getItem('locale') || '').toLowerCase();
      const browser = (navigator.language || DEFAULT_LOCALE).slice(0, 2).toLowerCase();
      const initial = isSupportedLocale(stored) ? (stored as Locale)
                    : isSupportedLocale(browser) ? (browser as Locale)
                    : DEFAULT_LOCALE;
      setLocaleState(initial);
      const cookieBefore = readLocaleCookie();
      writeLocaleCookie(initial);
      // Refrescar só se a cookie non coincidía co preferido (evita petición extra cando o SSR xa veu a cookie correcta)
      if (!didInitialRefresh.current && initial !== DEFAULT_LOCALE && cookieBefore !== initial) {
        didInitialRefresh.current = true;
        try {
          router.refresh();
        } catch {
          /* ignore */
        }
      }
    } catch {
      setLocaleState(DEFAULT_LOCALE);
      writeLocaleCookie(DEFAULT_LOCALE);
    }
  }, [router]);

  // Carga núcleo (+ lazy) solo si cambia locale o hacen falta chunks nuevos (evita I/O en cada soft nav)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const chunks = lazyChunksForPathname(pathname ?? '/');
        const chunkKey = chunks.slice().sort().join(',');
        if (loadedLocaleRef.current === locale && loadedChunksRef.current === chunkKey) {
          return;
        }
        // Si solo faltan chunks lazy y el locale ya está, aún hay que fusionar; si el set de chunks
        // es subconjunto del anterior (p. ej. salimos de /legal), no hace falta recargar.
        const prevChunks = loadedChunksRef.current ? loadedChunksRef.current.split(',').filter(Boolean) : [];
        const chunksAlreadyCovered =
          loadedLocaleRef.current === locale &&
          chunks.every((c) => prevChunks.includes(c));
        if (chunksAlreadyCovered) {
          loadedChunksRef.current = chunkKey;
          return;
        }
        const { dict: loaded } = await getDictionary(locale, { chunks });
        if (!cancelled) {
          setDict(loaded);
          loadedLocaleRef.current = locale;
          loadedChunksRef.current = chunkKey;
        }
      } catch {
        if (!cancelled) setDict(esCoreDict as Messages);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locale, pathname]);

  const setLocale = (newLocale: Locale) => {
    if (!isSupportedLocale(newLocale)) return;
    try {
      localStorage.setItem('locale', newLocale);
    } catch {
      /* ignore */
    }
    writeLocaleCookie(newLocale);
    setLocaleState(newLocale);
    try {
      router.refresh();
    } catch {
      /* ignore */
    }
  };

  const t = useMemo(() => {
    const base = makeT(dict);
    return (key: string, vars?: Record<string, any>) => {
      const opts = { ...I18N_DEFAULTS, ...vars };
      return base(key, opts) ?? defaultT(key, opts) ?? '';
    };
  }, [dict]);

  const locales = useMemo(
    () => SUPPORTED_LOCALES.map(code => ({ code, label: LOCALE_LABELS[code] })),
    []
  );

  return (
    <I18nContext.Provider value={{ locale, setLocale, t, messages: dict, locales }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}

export function useLocale() {
    const { locale, setLocale, locales } = useContext(I18nContext);
    return { locale, setLocale, locales };
}

export function useT() {
    return useContext(I18nContext).t;
}
