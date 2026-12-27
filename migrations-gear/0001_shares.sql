-- Shared gears. A database of their own (moguforge-gear), so the drops keep theirs.
CREATE TABLE shares (
  id TEXT PRIMARY KEY,
  content TEXT NOT NULL UNIQUE, -- hash of the gear and the adjustments: the same content is one share
  code BLOB NOT NULL,
  adjust TEXT NOT NULL,
  name TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  extended_day TEXT NOT NULL,
  card TEXT NOT NULL DEFAULT 'none',
  card_tries INTEGER NOT NULL DEFAULT 0,
  card_bytes INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;
CREATE INDEX shares_expires ON shares (expires_at);

-- What was used on a day (UTC): shares, and later the pictures.
CREATE TABLE usage (day TEXT NOT NULL, key TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, key)) WITHOUT ROWID;

-- How many one address made; the hash is another one each day, and the rows go the day after.
CREATE TABLE makers (day TEXT NOT NULL, ip_hash TEXT NOT NULL, hour INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, ip_hash, hour)) WITHOUT ROWID;
