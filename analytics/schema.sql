CREATE TABLE IF NOT EXISTS guide_daily (
  day TEXT NOT NULL,
  guide TEXT NOT NULL CHECK (guide IN ('stars', 'ink', 'comic', 'bubble', 'glass', 'code', 'retro', 'industrial')),
  views INTEGER NOT NULL DEFAULT 0,
  opens INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, guide)
) WITHOUT ROWID;

-- Prune only when a new day/guide row is created, never on counter increments.
-- Keep today's Shanghai date plus the preceding 89 calendar days.
CREATE TRIGGER IF NOT EXISTS prune_guide_daily
AFTER INSERT ON guide_daily
BEGIN
  DELETE FROM guide_daily WHERE day < date(NEW.day, '-89 days');
END;

CREATE TABLE IF NOT EXISTS skin_daily (
  day TEXT NOT NULL,
  skin TEXT NOT NULL CHECK (length(skin) BETWEEN 1 AND 96 AND skin NOT GLOB '*[^a-zA-Z0-9._-]*'),
  views INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, skin)
) WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS prune_skin_daily
AFTER INSERT ON skin_daily
BEGIN
  DELETE FROM skin_daily WHERE day < date(NEW.day, '-89 days');
END;
