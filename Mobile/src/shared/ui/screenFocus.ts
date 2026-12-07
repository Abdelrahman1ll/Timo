import { createContext, useContext } from 'react';

export interface FocusTarget {
  measureInWindow?: (cb: (x: number, y: number, width: number, height: number) => void) => void;
}

export const ScreenFocusContext = createContext<((target: FocusTarget | null) => void) | null>(null);

export function useScreenFocus() {
  return useContext(ScreenFocusContext);
}
