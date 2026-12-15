// Initial schema, generated from 0001_social.sql. Only fixed additive SQL.
const statements=[
  "CREATE TABLE IF NOT EXISTS accounts (\n  id TEXT PRIMARY KEY,\n  username TEXT NOT NULL UNIQUE COLLATE NOCASE,\n  created_at INTEGER NOT NULL,\n  last_seen INTEGER NOT NULL\n);",
  "CREATE TABLE IF NOT EXISTS credentials (\n  id TEXT PRIMARY KEY,\n  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,\n  public_key TEXT NOT NULL,\n  counter INTEGER NOT NULL CHECK(counter >= 0),\n  transports TEXT NOT NULL DEFAULT '[]'\n);",
  "CREATE INDEX IF NOT EXISTS credentials_account ON credentials(account_id);",
  "CREATE TABLE IF NOT EXISTS challenges (\n  id TEXT PRIMARY KEY,\n  purpose TEXT NOT NULL CHECK(purpose IN ('register','login')),\n  account_id TEXT NOT NULL,\n  username TEXT NOT NULL,\n  challenge TEXT NOT NULL,\n  expires_at INTEGER NOT NULL\n);",
  "CREATE INDEX IF NOT EXISTS challenges_expiry ON challenges(expires_at);",
  "CREATE TABLE IF NOT EXISTS sessions (\n  token_hash TEXT PRIMARY KEY,\n  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,\n  expires_at INTEGER NOT NULL\n);",
  "CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);",
  "CREATE TABLE IF NOT EXISTS rate_windows (\n  key TEXT PRIMARY KEY,\n  count INTEGER NOT NULL,\n  expires_at INTEGER NOT NULL\n);",
  "CREATE INDEX IF NOT EXISTS rate_expiry ON rate_windows(expires_at);",
  "CREATE TABLE IF NOT EXISTS friendships (\n  a TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,\n  b TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,\n  requested_by TEXT NOT NULL,\n  state TEXT NOT NULL CHECK(state IN ('pending','accepted')),\n  created_at INTEGER NOT NULL,\n  PRIMARY KEY(a,b),\n  CHECK(a < b AND requested_by IN (a,b))\n);",
  "CREATE INDEX IF NOT EXISTS friendships_b ON friendships(b);",
  "CREATE TABLE IF NOT EXISTS parties (\n  id TEXT PRIMARY KEY,\n  leader_id TEXT NOT NULL REFERENCES accounts(id),\n  capacity INTEGER NOT NULL CHECK(capacity IN (2,3,4)),\n  created_at INTEGER NOT NULL\n);",
  "CREATE TABLE IF NOT EXISTS party_members (\n  party_id TEXT NOT NULL REFERENCES parties(id) ON DELETE CASCADE,\n  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,\n  ready INTEGER NOT NULL DEFAULT 0 CHECK(ready IN (0,1)),\n  joined_at INTEGER NOT NULL\n);",
  "CREATE INDEX IF NOT EXISTS members_party ON party_members(party_id);",
  "CREATE TABLE IF NOT EXISTS party_invites (\n  party_id TEXT NOT NULL REFERENCES parties(id) ON DELETE CASCADE,\n  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,\n  expires_at INTEGER NOT NULL,\n  PRIMARY KEY(party_id,account_id)\n);",
  "CREATE INDEX IF NOT EXISTS invites_account ON party_invites(account_id);",
  "CREATE TRIGGER IF NOT EXISTS party_capacity BEFORE INSERT ON party_members\nWHEN (SELECT COUNT(*) FROM party_members WHERE party_id=NEW.party_id) >=\n     (SELECT capacity FROM parties WHERE id=NEW.party_id)\nBEGIN SELECT RAISE(ABORT,'party full'); END;",
  "CREATE TRIGGER IF NOT EXISTS party_capacity_update BEFORE UPDATE OF capacity ON parties\nWHEN NEW.capacity < (SELECT COUNT(*) FROM party_members WHERE party_id=NEW.id)\nBEGIN SELECT RAISE(ABORT,'party full'); END;",
  "CREATE TRIGGER IF NOT EXISTS party_reset_join AFTER INSERT ON party_members\nBEGIN UPDATE party_members SET ready=0 WHERE party_id=NEW.party_id; END;",
  "CREATE TRIGGER IF NOT EXISTS party_reset_leave AFTER DELETE ON party_members\nBEGIN UPDATE party_members SET ready=0 WHERE party_id=OLD.party_id; END;",
  "CREATE TRIGGER IF NOT EXISTS party_reset_mode AFTER UPDATE OF capacity ON parties\nBEGIN UPDATE party_members SET ready=0 WHERE party_id=NEW.id; END;"
];
const version='0001_social';
const marker='CREATE TABLE IF NOT EXISTS webnite_schema_versions (version TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)';
export async function ensureSchema(db){
  // Check the marker without writing on ordinary requests.
  const exists=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='webnite_schema_versions'").first();
  if(exists&&await db.prepare('SELECT version FROM webnite_schema_versions WHERE version=?').bind(version).first())return;
  // D1 batches are transactional. IF NOT EXISTS makes simultaneous first requests safe.
  await db.batch([db.prepare(marker),...statements.map(sql=>db.prepare(sql)),db.prepare('INSERT OR IGNORE INTO webnite_schema_versions(version,applied_at) VALUES(?,?)').bind(version,Date.now())]);
}
