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

CREATE TABLE IF NOT EXISTS skin_source_daily (
  day TEXT NOT NULL,
  skin TEXT NOT NULL CHECK (length(skin) BETWEEN 1 AND 96 AND skin NOT GLOB '*[^a-zA-Z0-9._-]*'),
  source TEXT NOT NULL CHECK (source IN (
    'home', 'search', 'related', 'stars', 'ink', 'comic', 'bubble', 'glass', 'code', 'retro', 'industrial', 'direct'
  )),
  impressions INTEGER NOT NULL DEFAULT 0,
  details INTEGER NOT NULL DEFAULT 0,
  installs INTEGER NOT NULL DEFAULT 0,
  CHECK (source <> 'direct' OR (impressions = 0 AND details = 0)),
  PRIMARY KEY (day, skin, source)
) WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS prune_skin_source_daily
AFTER INSERT ON skin_source_daily
BEGIN
  DELETE FROM skin_source_daily WHERE day < date(NEW.day, '-89 days');
END;

-- Mirror only new detail clicks into the existing ranking. Both UPSERT
-- branches use the source row's day and commit or roll back with that row.
CREATE TRIGGER IF NOT EXISTS skin_details_on_insert
AFTER INSERT ON skin_source_daily WHEN NEW.details > 0
BEGIN
  INSERT INTO skin_daily (day, skin, views) VALUES (NEW.day, NEW.skin, NEW.details)
  ON CONFLICT (day, skin) DO UPDATE SET views = views + excluded.views;
END;

CREATE TRIGGER IF NOT EXISTS skin_details_on_update
AFTER UPDATE OF details ON skin_source_daily WHEN NEW.details > OLD.details
BEGIN
  INSERT INTO skin_daily (day, skin, views) VALUES (NEW.day, NEW.skin, NEW.details - OLD.details)
  ON CONFLICT (day, skin) DO UPDATE SET views = views + excluded.views;
END;
