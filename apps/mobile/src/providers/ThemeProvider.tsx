import { darkColors, lightColors, type ColorScheme } from '@venue/shared';
import { createContext, useContext, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

type Colors = { [K in keyof ColorScheme]: string };
const ThemeContext = createContext<{ colors: Colors; dark: boolean }>({ colors: lightColors, dark: false });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const dark = useColorScheme() === 'dark';
  return <ThemeContext.Provider value={{ colors: dark ? darkColors : lightColors, dark }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
