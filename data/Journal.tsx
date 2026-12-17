import { createContext, useState, useEffect, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Outing } from "./hikes";
import { Text } from "react-native";
const key = "trailclaim:field-journal:v1";
export const Journal = createContext<{
  history: Outing[];
  add: (o: Outing) => void;
}>({ history: [], add: () => {} });
export function FieldJournal({ children }: { children: ReactNode }) {
  const [history, set] = useState<Outing[] | null>(null);
  const [failed, error] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((v) => set(v ? JSON.parse(v) : []))
      .catch(() => {
        set([]);
        error(true);
      });
  }, []);
  if (!history) return null;
  function add(o: Outing) {
    const next = [o, ...(history ?? [])];
    set(next);
    AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => error(true));
  }
  return (
    <Journal.Provider value={{ history, add }}>
      {failed && (
        <Text>Journal storage unavailable. Changes apply to this session.</Text>
      )}
      {children}
    </Journal.Provider>
  );
}
