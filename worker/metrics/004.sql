-- Additive Shanghai reporting. Older day-only facts stay in the UTC archive.
-- All day boundaries use UTC+08:00. Preserve the first receipt date on retries.
CREATE TABLE IF NOT EXISTS sh_runs (
 run TEXT PRIMARY KEY REFERENCES plays(run) ON DELETE CASCADE, day TEXT NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS sh_runs_day ON sh_runs(day);
CREATE TRIGGER IF NOT EXISTS sh_play_insert AFTER INSERT ON plays BEGIN
 INSERT INTO sh_runs VALUES(NEW.run,date('now','+8 hours'));
END;
CREATE VIEW IF NOT EXISTS sh_plays AS
 SELECT s.day,p.run,p.actor,p.game,p.version,p.device,p.country,p.started,p.ended,
 p.abandoned,p.error,p.restart,p.seconds,p.load_ms,p.fps,p.stars,p.revision
 FROM sh_runs s JOIN plays p USING(run);
CREATE TABLE IF NOT EXISTS sh_votes (
 game TEXT NOT NULL,voter TEXT NOT NULL,day TEXT NOT NULL,
 PRIMARY KEY(game,voter), FOREIGN KEY(game,voter) REFERENCES ratings(game,voter) ON DELETE CASCADE
) WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS sh_vote_insert AFTER INSERT ON ratings BEGIN
 INSERT INTO sh_votes VALUES(NEW.game,NEW.voter,date('now','+8 hours'));
END;
CREATE TRIGGER IF NOT EXISTS sh_vote_change AFTER UPDATE OF stars ON ratings WHEN NEW.stars<>OLD.stars BEGIN
 INSERT INTO sh_votes VALUES(NEW.game,NEW.voter,date('now','+8 hours'))
 ON CONFLICT(game,voter) DO UPDATE SET day=excluded.day;
END;
CREATE VIEW IF NOT EXISTS sh_ratings AS
 SELECT s.day,r.game,r.version,r.stars,r.device FROM sh_votes s JOIN ratings r USING(game,voter);

-- Derive the local day's increments atomically, including clients from older caches.
CREATE TABLE IF NOT EXISTS sh_audience_daily (
 day TEXT NOT NULL,game TEXT NOT NULL,device TEXT NOT NULL,starts INTEGER NOT NULL,
 ends INTEGER NOT NULL,exits INTEGER NOT NULL,seconds INTEGER NOT NULL,
 PRIMARY KEY(day,game,device)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS sh_discovery (
 day TEXT NOT NULL,game TEXT NOT NULL,device TEXT NOT NULL,source TEXT NOT NULL,
 filtered INTEGER NOT NULL,returning_player INTEGER NOT NULL,event TEXT NOT NULL,hits INTEGER NOT NULL,
 PRIMARY KEY(day,game,device,source,filtered,returning_player,event)
) WITHOUT ROWID;
CREATE TRIGGER IF NOT EXISTS sh_audience_daily_insert AFTER INSERT ON audience_daily BEGIN
 INSERT INTO sh_audience_daily VALUES(date('now','+8 hours'),NEW.game,NEW.device,
  NEW.starts,NEW.ends,NEW.exits,NEW.seconds)
 ON CONFLICT DO UPDATE SET starts=starts+excluded.starts,ends=ends+excluded.ends,exits=exits+excluded.exits,seconds=seconds+excluded.seconds;
END;
CREATE TRIGGER IF NOT EXISTS sh_audience_daily_update AFTER UPDATE ON audience_daily BEGIN
 INSERT INTO sh_audience_daily VALUES(date('now','+8 hours'),NEW.game,NEW.device,
  NEW.starts-OLD.starts,NEW.ends-OLD.ends,NEW.exits-OLD.exits,NEW.seconds-OLD.seconds)
 ON CONFLICT DO UPDATE SET starts=starts+excluded.starts,ends=ends+excluded.ends,exits=exits+excluded.exits,seconds=seconds+excluded.seconds;
END;
CREATE TRIGGER IF NOT EXISTS sh_discovery_insert AFTER INSERT ON discovery BEGIN
 INSERT INTO sh_discovery VALUES(date('now','+8 hours'),NEW.game,NEW.device,NEW.source,NEW.filtered,NEW.returning_player,NEW.event,
  NEW.hits)
 ON CONFLICT DO UPDATE SET hits=hits+excluded.hits;
END;
CREATE TRIGGER IF NOT EXISTS sh_discovery_update AFTER UPDATE ON discovery BEGIN
 INSERT INTO sh_discovery VALUES(date('now','+8 hours'),NEW.game,NEW.device,NEW.source,NEW.filtered,NEW.returning_player,NEW.event,
  NEW.hits-OLD.hits)
 ON CONFLICT DO UPDATE SET hits=hits+excluded.hits;
END;
CREATE TABLE IF NOT EXISTS sh_marks (
 day TEXT NOT NULL,game TEXT NOT NULL,device TEXT NOT NULL,kind TEXT NOT NULL,hits INTEGER NOT NULL,
 PRIMARY KEY(day,game,device,kind)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS sh_traffic (
 day TEXT PRIMARY KEY, visits INTEGER NOT NULL, raw INTEGER NOT NULL, requests INTEGER NOT NULL,
 regions TEXT NOT NULL, refreshed TEXT NOT NULL
) WITHOUT ROWID;
INSERT OR IGNORE INTO settings VALUES('sh_since',datetime('now','+8 hours'));
