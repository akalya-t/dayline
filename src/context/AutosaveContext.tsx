import React, { createContext, useContext, useEffect, useState } from 'react';
import { onSaveState, publishSaveState, triggerSave, type SaveState } from '../lib/autosave';

interface AutosaveContextType {
  status: SaveState;
  triggerSave: typeof triggerSave;
}

const AutosaveContext = createContext<AutosaveContextType | undefined>(undefined);

export const AutosaveProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<SaveState>('saved');

  useEffect(() => {
    const off = onSaveState(setStatus);
    publishSaveState();
    return off;
  }, []);

  return <AutosaveContext.Provider value={{ status, triggerSave }}>{children}</AutosaveContext.Provider>;
};

export function useAutosave() {
  const context = useContext(AutosaveContext);
  if (!context) throw new Error('useAutosave must be used within an AutosaveProvider');
  return context;
}
