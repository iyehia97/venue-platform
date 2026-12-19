import { createContext, useContext, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { dark as darkColors, light as lightColors, type AppColors } from '@/theme';

const ThemeContext = createContext<{ colors: AppColors; dark: boolean }>({ colors: lightColors, dark: false });

/** Follows the phone's light/dark setting. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const dark = useColorScheme() === 'dark';
  return <ThemeContext.Provider value={{ colors: dark ? darkColors : lightColors, dark }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
