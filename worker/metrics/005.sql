-- Lower bounds are inclusive and stable for previously aggregated rounds.
CREATE TABLE IF NOT EXISTS duration_bands (
 lower_seconds INTEGER PRIMARY KEY CHECK(lower_seconds>=0)
);
INSERT OR IGNORE INTO duration_bands VALUES (0),(60),(300),(600),(1800),(3600);

-- One anonymous aggregate per calendar pair, device, game, outcome and band.
-- The two calendar keys describe one receipt, not two copies of its time.
CREATE TABLE IF NOT EXISTS round_times (
 day TEXT NOT NULL, sh_day TEXT NOT NULL, game TEXT NOT NULL, device TEXT NOT NULL,
 outcome TEXT NOT NULL CHECK(outcome IN ('end','exit')),
 lower_seconds INTEGER NOT NULL REFERENCES duration_bands(lower_seconds),
 rounds INTEGER NOT NULL, total_seconds INTEGER NOT NULL,
 PRIMARY KEY(day,sh_day,game,device,outcome,lower_seconds)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS round_times_sh_day ON round_times(sh_day);
