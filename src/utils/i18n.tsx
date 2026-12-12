import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ModulePage } from '../types/finance';
import { loadFromIndexedDB, saveToIndexedDB } from './storage';

export type LanguageCode = 'id' | 'en';

export const LANG_STORAGE_KEY = 'finlog_lang_v1';

interface LanguageContextValue {
  lang: LanguageCode;
  setLang: (next: LanguageCode) => void;
  toggleLang: () => void;
  tx: (idText: string, enText: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'id',
  setLang: () => {},
  toggleLang: () => {},
  tx: (idText) => idText,
});

export function getInitialLanguage(): LanguageCode {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'id') return saved;
  } catch {
    // ignore
  }
  return 'id';
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<LanguageCode>(getInitialLanguage);

  useEffect(() => {
    let active = true;
    try {
      if (!localStorage.getItem(LANG_STORAGE_KEY)) {
        void loadFromIndexedDB<LanguageCode>(LANG_STORAGE_KEY).then((val) => {
          if (active && (val === 'id' || val === 'en')) {
            setLangState(val);
            try {
              localStorage.setItem(LANG_STORAGE_KEY, val);
            } catch {
              // ignore
            }
          }
        });
      }
    } catch {
      // ignore
    }
    return () => {
      active = false;
    };
  }, []);

  const setLang = (next: LanguageCode) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
    void saveToIndexedDB(LANG_STORAGE_KEY, next);
  };

  const toggleLang = () => setLang(lang === 'id' ? 'en' : 'id');
  const tx = (idText: string, enText: string) => (lang === 'en' ? enText : idText);

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, tx }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export const PAGE_TITLES: Record<LanguageCode, Record<ModulePage, string>> = {
  id: {
    overview: 'Ringkasan',
    wallet: 'Dompet',
    paylater: 'PayLater',
    spending: 'Pengeluaran',
    budget: 'Anggaran',
    bills: 'Tagihan',
    assets: 'Aset',
    portfolio: 'Portofolio',
    goals: 'Kantung & Goals',
    settings: 'Pengaturan',
  },
  en: {
    overview: 'Overview',
    wallet: 'Wallet',
    paylater: 'PayLater',
    spending: 'Spending',
    budget: 'Budget',
    bills: 'Bills',
    assets: 'Assets',
    portfolio: 'Portfolio',
    goals: 'Pockets & Goals',
    settings: 'Settings',
  },
};
