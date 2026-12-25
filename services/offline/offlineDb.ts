import * as SQLite from "expo-sqlite";

export interface GpsBreadcrumb {
  sessionId: string;
  trailId: string;
  lng: number;
  lat: number;
  altitudeM: number | null;
  accuracyM: number | null;
  speedMps: number | null;
  recordedAt: number;
}

export interface StoredPackRecord {
  trailId: string;
  nativePackId: string | null;
  sizeMb: number;
  downloadedAt: number;
  metadataJson: string;
}

let dbInstance: SQLite.SQLiteDatabase | null = null;

function getDb(): SQLite.SQLiteDatabase {
  if (dbInstance) return dbInstance;
  const db = SQLite.openDatabaseSync("trailclaim.db");
  db.execSync(`
    CREATE TABLE IF NOT EXISTS gps_breadcrumbs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      trail_id TEXT NOT NULL,
      lng REAL NOT NULL,
      lat REAL NOT NULL,
      altitude_m REAL,
      accuracy_m REAL,
      speed_mps REAL,
      recorded_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_crumbs_session ON gps_breadcrumbs(session_id, recorded_at);

    CREATE TABLE IF NOT EXISTS trail_packs (
      trail_id TEXT PRIMARY KEY,
      native_pack_id TEXT,
      size_mb REAL NOT NULL,
      downloaded_at INTEGER NOT NULL,
      metadata_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS queued_hikes (
      local_id TEXT PRIMARY KEY,
      trail_id TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      synced INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
  `);
  dbInstance = db;
  return db;
}

export async function appendBreadcrumb(crumb: GpsBreadcrumb): Promise<void> {
  const db = getDb();
  db.runSync(
    `INSERT INTO gps_breadcrumbs (session_id, trail_id, lng, lat, altitude_m, accuracy_m, speed_mps, recorded_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    crumb.sessionId,
    crumb.trailId,
    crumb.lng,
    crumb.lat,
    crumb.altitudeM,
    crumb.accuracyM,
    crumb.speedMps,
    crumb.recordedAt,
  );
}

export async function readBreadcrumbs(
  sessionId: string,
): Promise<GpsBreadcrumb[]> {
  const db = getDb();
  const rows = db.getAllSync<{
    session_id: string;
    trail_id: string;
    lng: number;
    lat: number;
    altitude_m: number | null;
    accuracy_m: number | null;
    speed_mps: number | null;
    recorded_at: number;
  }>(
    `SELECT session_id, trail_id, lng, lat, altitude_m, accuracy_m, speed_mps, recorded_at
     FROM gps_breadcrumbs WHERE session_id = ? ORDER BY recorded_at ASC`,
    sessionId,
  );
  return rows.map((r) => ({
    sessionId: r.session_id,
    trailId: r.trail_id,
    lng: r.lng,
    lat: r.lat,
    altitudeM: r.altitude_m,
    accuracyM: r.accuracy_m,
    speedMps: r.speed_mps,
    recordedAt: r.recorded_at,
  }));
}

export async function clearBreadcrumbs(sessionId: string): Promise<void> {
  getDb().runSync(`DELETE FROM gps_breadcrumbs WHERE session_id = ?`, sessionId);
}

export async function savePackRecord(record: StoredPackRecord): Promise<void> {
  getDb().runSync(
    `INSERT OR REPLACE INTO trail_packs (trail_id, native_pack_id, size_mb, downloaded_at, metadata_json)
     VALUES (?, ?, ?, ?, ?)`,
    record.trailId,
    record.nativePackId,
    record.sizeMb,
    record.downloadedAt,
    record.metadataJson,
  );
}

export async function loadPackRecord(
  trailId: string,
): Promise<StoredPackRecord | null> {
  const row = getDb().getFirstSync<{
    trail_id: string;
    native_pack_id: string | null;
    size_mb: number;
    downloaded_at: number;
    metadata_json: string;
  }>(
    `SELECT trail_id, native_pack_id, size_mb, downloaded_at, metadata_json
     FROM trail_packs WHERE trail_id = ?`,
    trailId,
  );
  if (!row) return null;
  return {
    trailId: row.trail_id,
    nativePackId: row.native_pack_id,
    sizeMb: row.size_mb,
    downloadedAt: row.downloaded_at,
    metadataJson: row.metadata_json,
  };
}

export async function listAllPackRecords(): Promise<StoredPackRecord[]> {
  const rows = getDb().getAllSync<{
    trail_id: string;
    native_pack_id: string | null;
    size_mb: number;
    downloaded_at: number;
    metadata_json: string;
  }>(
    `SELECT trail_id, native_pack_id, size_mb, downloaded_at, metadata_json
     FROM trail_packs ORDER BY downloaded_at DESC`,
  );
  return rows.map((row) => ({
    trailId: row.trail_id,
    nativePackId: row.native_pack_id,
    sizeMb: row.size_mb,
    downloadedAt: row.downloaded_at,
    metadataJson: row.metadata_json,
  }));
}

export async function deletePackRecord(trailId: string): Promise<void> {
  getDb().runSync(`DELETE FROM trail_packs WHERE trail_id = ?`, trailId);
}

export interface StoredQueuedHike {
  localId: string;
  trailId: string;
  payloadJson: string;
  synced: number;
  createdAt: number;
}

export async function saveQueuedHike(
  localId: string,
  trailId: string,
  payloadJson: string,
): Promise<void> {
  getDb().runSync(
    `INSERT OR REPLACE INTO queued_hikes (local_id, trail_id, payload_json, synced, created_at)
     VALUES (?, ?, ?, 0, ?)`,
    localId,
    trailId,
    payloadJson,
    Date.now(),
  );
}

export async function listPendingHikes(): Promise<StoredQueuedHike[]> {
  const rows = getDb().getAllSync<{
    local_id: string;
    trail_id: string;
    payload_json: string;
    synced: number;
    created_at: number;
  }>(
    `SELECT local_id, trail_id, payload_json, synced, created_at
     FROM queued_hikes WHERE synced = 0 ORDER BY created_at ASC`,
  );
  return rows.map((r) => ({
    localId: r.local_id,
    trailId: r.trail_id,
    payloadJson: r.payload_json,
    synced: r.synced,
    createdAt: r.created_at,
  }));
}

export async function markHikeSynced(localId: string): Promise<void> {
  getDb().runSync(
    `UPDATE queued_hikes SET synced = 1 WHERE local_id = ?`,
    localId,
  );
}
