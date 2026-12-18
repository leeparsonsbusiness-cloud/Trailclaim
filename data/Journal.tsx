import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  ReactNode,
} from "react";
import { Text, AppState } from "react-native";
import { local } from "../services/api/local";
import type { Snapshot, TrailclaimAPI } from "../services/api";
import type { Outing } from "./hikes";
import { progress } from "./hikes";
const api: TrailclaimAPI = local;
const catalog = api.trails.list();
export function useCatalog() {
  return catalog;
}
function useStore(initial: Snapshot, writable: boolean, onError: () => void) {
  const [state, set] = useState(initial);
  const [now, tick] = useState(Date.now);

  const queue = useRef(Promise.resolve());
  useEffect(() => {
    if (!writable) return;
    queue.current = queue.current.then(() => api.persist(state)).catch(onError);
  }, [state]);
  useEffect(() => {
    const refresh = () => tick(Date.now());
    const timer = setInterval(refresh, 30000);
    const sub = AppState.addEventListener("change", refresh);
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  const { trails, parks } = catalog;
  const trail = (id: string) => trails.find((t) => t.id === id)!;
  const registry = api.registry.verified(state);
  const verified = registry.filter((e) => e.hiker === "Lee");
  const history = state.history;
  // Historical mock records can contribute to local progress. Outings never enter the verified registry.
  const claims = [
    ...history,
    ...verified.map((e) => ({ trail: trail(e.trailId), recorded: false })),
  ];
  const done = (id: string) =>
    claims.some((c) => !c.recorded && c.trail.id === id);
  const peaks = trails.filter((t) => t.is_summit);
  const percent = (id: string, skip = 0) =>
    progress(
      claims.slice(skip),
      trails.find((t) => t.park_id === id)!,
    );
  const park = parks.find((p) => p.id === state.parkId) ?? parks[0];
  const leaders = Object.entries(
    registry
      .filter((e) => now - e.date <= 90 * 86400000)
      .reduce<Record<string, number>>((a, c) => {
        a[c.hiker] = (a[c.hiker] ?? 0) + 1;
        return a;
      }, {}),
  ).sort((a, b) => b[1] - a[1]);
  return {
    state,
    api,
    now,
    park,
    trail,
    registry,
    verified,
    leaders,
    history,
    percent,
    done,
    peaks,
    rocks: state.real_rock_collection,
    pendingScans: state.pending_rock_scans ?? [],
    offlinePacks: state.offline_packs ?? [],
    remaining: api.rockScans.remaining(state),
    reports: api.conditions.recent(state, Math.max(now, Date.now())),
    choosePark: (id: string) =>
      set((s) => (s.parkId === id ? s : api.claims.selectPark(s, id))),
    downloadPack: (trailId: string) =>
      set((s) => api.offlinePacks.toggle(s, trailId)),
    add: (o: Outing) => set((s) => api.claims.record(s, o)),
    update: (action: (s: Snapshot) => Snapshot) => set(action),
  };
}
const Store = createContext<ReturnType<typeof useStore> | null>(null);
export function useTrailclaimStore() {
  const store = useContext(Store);
  if (!store) throw Error("Missing Trailclaim provider");
  return store;
}
function Ready({
  initial,
  writable,
  children,
  fail,
}: {
  initial: Snapshot;
  writable: boolean;
  children: ReactNode;
  fail: () => void;
}) {
  const store = useStore(initial, writable, fail);
  return <Store.Provider value={store}>{children}</Store.Provider>;
}
export function FieldJournal({
  children,
  parkId,
}: {
  children: ReactNode;
  parkId: string;
}) {
  const [state, set] = useState<Snapshot>();
  const [failed, warn] = useState(false);
  useEffect(() => {
    if (!parkId) return;
    api
      .load(parkId)
      .then(set)
      .catch(() => {
        warn(true);
        set(api.fallback(parkId));
      });
  }, [!!parkId]);
  if (!parkId) return <>{children}</>;
  return (
    <>
      {failed && (
        <Text>
          Journal storage unavailable. Check device storage and reload.
        </Text>
      )}
      {state && (
        <Ready writable={!failed} initial={state} fail={() => warn(true)}>
          {children}
        </Ready>
      )}
    </>
  );
}
