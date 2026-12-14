CREATE TABLE IF NOT EXISTS snake_scores (
  board TEXT NOT NULL,
  player TEXT NOT NULL,
  score INTEGER NOT NULL CHECK (score > 0),
  PRIMARY KEY (board, player)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS snake_scores_top ON snake_scores(board,score DESC,player);
