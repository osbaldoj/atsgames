-- A link-derived identifier and one encrypted snapshot per wheel. No roster history.
CREATE TABLE IF NOT EXISTS meeting_wheels (
  id TEXT PRIMARY KEY CHECK(length(id) = 64),
  revision INTEGER NOT NULL CHECK(revision > 0),
  sealed TEXT NOT NULL CHECK(length(sealed) BETWEEN 40 AND 12000)
) WITHOUT ROWID;
