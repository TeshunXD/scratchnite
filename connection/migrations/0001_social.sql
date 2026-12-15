CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  created_at INTEGER NOT NULL,
  last_seen INTEGER NOT NULL
);
CREATE TABLE credentials (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL CHECK(counter >= 0),
  transports TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX credentials_account ON credentials(account_id);
CREATE TABLE challenges (
  id TEXT PRIMARY KEY,
  purpose TEXT NOT NULL CHECK(purpose IN ('register','login')),
  account_id TEXT NOT NULL,
  username TEXT NOT NULL,
  challenge TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX challenges_expiry ON challenges(expires_at);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE TABLE rate_windows (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX rate_expiry ON rate_windows(expires_at);
CREATE TABLE friendships (
  a TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  b TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  requested_by TEXT NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('pending','accepted')),
  created_at INTEGER NOT NULL,
  PRIMARY KEY(a,b),
  CHECK(a < b AND requested_by IN (a,b))
);
CREATE INDEX friendships_b ON friendships(b);
CREATE TABLE parties (
  id TEXT PRIMARY KEY,
  leader_id TEXT NOT NULL REFERENCES accounts(id),
  capacity INTEGER NOT NULL CHECK(capacity IN (2,3,4)),
  created_at INTEGER NOT NULL
);
CREATE TABLE party_members (
  party_id TEXT NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  ready INTEGER NOT NULL DEFAULT 0 CHECK(ready IN (0,1)),
  joined_at INTEGER NOT NULL
);
CREATE INDEX members_party ON party_members(party_id);
CREATE TABLE party_invites (
  party_id TEXT NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  PRIMARY KEY(party_id,account_id)
);
CREATE INDEX invites_account ON party_invites(account_id);
CREATE TRIGGER party_capacity BEFORE INSERT ON party_members
WHEN (SELECT COUNT(*) FROM party_members WHERE party_id=NEW.party_id) >=
     (SELECT capacity FROM parties WHERE id=NEW.party_id)
BEGIN SELECT RAISE(ABORT,'party full'); END;
CREATE TRIGGER party_capacity_update BEFORE UPDATE OF capacity ON parties
WHEN NEW.capacity < (SELECT COUNT(*) FROM party_members WHERE party_id=NEW.id)
BEGIN SELECT RAISE(ABORT,'party full'); END;
CREATE TRIGGER party_reset_join AFTER INSERT ON party_members
BEGIN UPDATE party_members SET ready=0 WHERE party_id=NEW.party_id; END;
CREATE TRIGGER party_reset_leave AFTER DELETE ON party_members
BEGIN UPDATE party_members SET ready=0 WHERE party_id=OLD.party_id; END;
CREATE TRIGGER party_reset_mode AFTER UPDATE OF capacity ON parties
BEGIN UPDATE party_members SET ready=0 WHERE party_id=NEW.id; END;
