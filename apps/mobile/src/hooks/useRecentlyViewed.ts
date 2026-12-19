import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

const KEY = 'app.recentlyViewed';
const MAX = 10;

/** Recently viewed venue ids, kept only on this device. */
export function useRecentlyViewed() {
  const [ids, setIds] = useState<string[]>([]);

  const reload = useCallback(async () => {
    const raw = await AsyncStorage.getItem(KEY);
    setIds(raw ? (JSON.parse(raw) as string[]) : []);
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => setIds(raw ? (JSON.parse(raw) as string[]) : []));
  }, []);

  const track = useCallback(async (id: string) => {
    const raw = await AsyncStorage.getItem(KEY);
    const current = raw ? (JSON.parse(raw) as string[]) : [];
    const next = [id, ...current.filter((x) => x !== id)].slice(0, MAX);
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
    setIds(next);
  }, []);

  return { ids, track, reload };
}
