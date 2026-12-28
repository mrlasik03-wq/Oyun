import { createContext, useContext, useMemo, type ReactNode } from 'react';
import {
  formatNumber,
  getLanguageMeta,
  TRANSLATIONS,
  type LanguageCode,
  type Translations,
} from './i18n';

interface LanguageContextValue {
  language: LanguageCode;
  locale: string;
  t: Translations;
  fmtNum: (n: number) => string;
  setLanguage: (code: LanguageCode) => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'tr',
  locale: 'tr-TR',
  t: TRANSLATIONS.tr,
  fmtNum: (n) => formatNumber(n, 'tr'),
  setLanguage: () => {},
});

export function LanguageProvider({
  language,
  setLanguage,
  children,
}: {
  language: LanguageCode;
  setLanguage: (code: LanguageCode) => void;
  children: ReactNode;
}) {
  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      locale: getLanguageMeta(language).locale,
      t: TRANSLATIONS[language],
      fmtNum: (n) => formatNumber(n, language),
      setLanguage,
    }),
    [language, setLanguage]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
