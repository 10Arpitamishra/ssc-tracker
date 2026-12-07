import { useSyncExternalStore } from 'react';
import { defaultSettings, emptyData } from '../lib/defaults';
import { COLLECTION_KEYS, type AppData, type CollectionKey } from '../lib/types';
import * as cloud from './cloud';
import { openLocal, type LocalAdapter, type LocalKind } from './storage';

export interface SyncStatus {
  local: LocalKind;
  cloud: 'off' | 'signed-out' | 'syncing' | 'synced' | 'error';
  email?: string;
  lastSync?: number;
  error?: string;
  saveError?: string;
}

let data: AppData = emptyData();
let stamps: Record<string, number> = {};
let adapter: LocalAdapter | null = null;
let status: SyncStatus = { local: 'memory', cloud: cloud.cloudConfigured ? 'signed-out' : 'off' };
let userId: string | null = null;
const listeners = new Set<() => void>();
const statusListeners = new Set<() => void>();
const dirty = new Set<CollectionKey>();
const cloudDirty = new Set<CollectionKey>();
let flushQueued = false;
let cloudTimer: ReturnType<typeof setTimeout> | null = null;

function emit() { listeners.forEach((l) => l()); }
function setStatus(p: Partial<SyncStatus>) { status = { ...status, ...p }; statusListeners.forEach((l) => l()); }

export function getData(): AppData { return data; }
export function getStatus(): SyncStatus { return status; }

export function useData(): AppData {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => data);
}
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore((l) => { statusListeners.add(l); return () => statusListeners.delete(l); }, () => status);
}

/** Merge loaded collections over defaults so older saves gain new fields safely. */
function hydrate(raw: Record<string, unknown>): AppData {
  const base = emptyData();
  const out = { ...base } as AppData;
  for (const k of COLLECTION_KEYS) if (raw[k] !== undefined) (out as unknown as Record<string, unknown>)[k] = raw[k];
  const def = defaultSettings();
  const s = (raw.settings ?? {}) as Partial<typeof def>;
  out.settings = {
    ...def,
    ...s,
    schedule: { ...def.schedule, ...(s.schedule ?? {}) },
    targets: { ...def.targets, ...(s.targets ?? {}) },
    durations: { ...def.durations, ...(s.durations ?? {}) },
    mockScheme: { ...def.mockScheme, ...(s.mockScheme ?? {}) },
    lifestyle: { ...def.lifestyle, ...(s.lifestyle ?? {}) },
  };
  out.meta = { ...base.meta, ...((raw.meta as object) ?? {}) };
  return out;
}

export async function initStore(): Promise<void> {
  adapter = await openLocal();
  setStatus({ local: adapter.kind });
  const raw = await adapter.loadAll();
  stamps = (raw._stamps as Record<string, number>) ?? {};
  const isNew = !raw.settings;
  data = hydrate(raw);
  if (isNew) {
    // first run: persist the permanent routine and targets as saved defaults
    COLLECTION_KEYS.forEach((k) => dirty.add(k));
    queueFlush();
  }
  emit();
  if (cloud.cloudConfigured) void initCloud();
}

/** Replace some collections. Every change is written to the local database right away. */
export function setCollections(patch: Partial<AppData>): void {
  const keys = Object.keys(patch) as CollectionKey[];
  if (!keys.length) return;
  data = { ...data, ...patch };
  keys.forEach((k) => dirty.add(k));
  emit();
  queueFlush();
}

export function update(fn: (d: AppData) => Partial<AppData>): void {
  setCollections(fn(data));
}

function queueFlush() {
  if (flushQueued) return;
  flushQueued = true;
  queueMicrotask(() => void flush());
}

export async function flush(): Promise<void> {
  flushQueued = false;
  if (!adapter || !dirty.size) return;
  const keys = [...dirty];
  dirty.clear();
  const now = Date.now();
  try {
    for (const k of keys) {
      await adapter.put(k, data[k]);
      stamps[k] = now;
      cloudDirty.add(k);
    }
    await adapter.put('_stamps', stamps);
    if (status.saveError) setStatus({ saveError: undefined });
  } catch (e) {
    keys.forEach((k) => dirty.add(k));
    setStatus({ saveError: e instanceof Error ? e.message : String(e) });
  }
  scheduleCloudPush();
}

// ───────── Cloud sync ─────────
async function initCloud() {
  try {
    const u = await cloud.currentUser();
    await cloud.onAuthChange((nu) => {
      const changed = (nu?.id ?? null) !== userId;
      userId = nu?.id ?? null;
      setStatus({ cloud: userId ? 'synced' : 'signed-out', email: nu?.email });
      if (changed && userId) void syncNow();
    });
    userId = u?.id ?? null;
    setStatus({ cloud: userId ? 'syncing' : 'signed-out', email: u?.email });
    if (userId) await syncNow();
  } catch (e) {
    setStatus({ cloud: 'error', error: e instanceof Error ? e.message : String(e) });
  }
}

/** Two-way merge: for each collection, the newer copy (local or cloud) wins. */
export async function syncNow(): Promise<void> {
  if (!userId) return;
  setStatus({ cloud: 'syncing', error: undefined });
  try {
    const rows = await cloud.pullAll();
    const patch: Partial<AppData> = {};
    const remoteStamp: Record<string, number> = {};
    for (const r of rows) {
      const ts = new Date(r.updated_at).getTime();
      remoteStamp[r.key] = ts;
      if (!(COLLECTION_KEYS as string[]).includes(r.key)) continue;
      if (ts > (stamps[r.key] ?? 0)) {
        (patch as Record<string, unknown>)[r.key] = r.data;
        stamps[r.key] = ts;
      }
    }
    if (Object.keys(patch).length) {
      data = hydrate({ ...data, ...patch });
      for (const k of Object.keys(patch)) await adapter?.put(k, data[k as CollectionKey]);
      await adapter?.put('_stamps', stamps);
      emit();
    }
    const toPush = COLLECTION_KEYS.filter((k) => (stamps[k] ?? 0) > (remoteStamp[k] ?? 0));
    await cloud.pushRows(userId, toPush.map((k) => ({ key: k, data: data[k], updatedAt: stamps[k] ?? Date.now() })));
    cloudDirty.clear();
    setStatus({ cloud: 'synced', lastSync: Date.now() });
  } catch (e) {
    setStatus({ cloud: 'error', error: e instanceof Error ? e.message : String(e) });
  }
}

function scheduleCloudPush() {
  if (!userId || !cloudDirty.size) return;
  if (cloudTimer) clearTimeout(cloudTimer);
  cloudTimer = setTimeout(async () => {
    const keys = [...cloudDirty];
    cloudDirty.clear();
    try {
      setStatus({ cloud: 'syncing' });
      await cloud.pushRows(userId!, keys.map((k) => ({ key: k, data: data[k], updatedAt: stamps[k] ?? Date.now() })));
      setStatus({ cloud: 'synced', lastSync: Date.now(), error: undefined });
    } catch (e) {
      keys.forEach((k) => cloudDirty.add(k));
      // local data is safe; cloud will retry on the next change or manual sync
      setStatus({ cloud: 'error', error: e instanceof Error ? e.message : String(e) });
    }
  }, 1500);
}

// ───────── Backup ─────────
export function exportJson(): string {
  return JSON.stringify({ app: 'ssc-cgl-tracker', version: 1, exportedAt: new Date().toISOString(), data }, null, 2);
}
export function importJson(text: string): void {
  const parsed = JSON.parse(text);
  const raw = parsed?.data ?? parsed;
  if (!raw || typeof raw !== 'object' || !raw.settings) throw new Error('This file is not an SSC tracker backup.');
  data = hydrate(raw);
  COLLECTION_KEYS.forEach((k) => dirty.add(k));
  emit();
  queueFlush();
}
export async function resetAll(): Promise<void> {
  await adapter?.clear();
  stamps = {};
  data = emptyData();
  COLLECTION_KEYS.forEach((k) => dirty.add(k));
  emit();
  queueFlush();
}

/** Test hook: load data directly (used by unit tests). */
export function __setDataForTests(d: AppData) { data = d; }
