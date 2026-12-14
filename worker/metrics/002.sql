CREATE TABLE IF NOT EXISTS ratings(
 game TEXT NOT NULL, voter TEXT NOT NULL, stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),
 version TEXT NOT NULL, device TEXT NOT NULL, day TEXT NOT NULL,
 PRIMARY KEY(game,voter)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS discovery(
 day TEXT NOT NULL, game TEXT NOT NULL, device TEXT NOT NULL, source TEXT NOT NULL,
 filtered INTEGER NOT NULL, returning_player INTEGER NOT NULL, event TEXT NOT NULL,
 detail INTEGER NOT NULL, hits INTEGER NOT NULL DEFAULT 1,
 PRIMARY KEY(day,game,device,source,filtered,returning_player,event,detail)
) WITHOUT ROWID;
