import React, { createContext, useContext, useEffect, useState } from 'react';
import { translations, type Dictionary, type Language } from '../i18n/translations';
import { currentLanguage, LANGUAGE_KEY, setCurrentLanguage } from '../i18n/tr';

interface LanguageContextType {
  language: Language;
  setLanguage: (language: Language) => void;
  t: Dictionary;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setState] = useState<Language>(currentLanguage);

  const setLanguage = (next: Language) => {
    setCurrentLanguage(next);
    setState(next);
  };

  useEffect(() => {
    localStorage.setItem(LANGUAGE_KEY, language);
    document.documentElement.lang = language;
  }, [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t: translations[language] }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within a LanguageProvider');
  return context;
}
