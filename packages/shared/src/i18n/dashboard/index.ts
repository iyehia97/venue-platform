import { createTranslator, type Locale, type Paths } from '../index';
import { ar } from './ar';
import { en, type DashboardDictionary } from './en';

export const dashboardDictionaries: Record<Locale, DashboardDictionary> = { en, ar };
export type DashboardKey = Paths<DashboardDictionary>;

/** Look up a dashboard string. Same rules as `translate`: falls back to English, then to the key. */
export const translateDashboard = createTranslator<DashboardKey>(dashboardDictionaries);
