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

-- Shanghai calendar day and quarter-hour index only. No dimension joins or backfill.
CREATE TABLE IF NOT EXISTS market_quarter (
  day TEXT NOT NULL,
  slot INTEGER NOT NULL CHECK (slot BETWEEN 0 AND 95),
  guide_views INTEGER NOT NULL DEFAULT 0 CHECK (guide_views >= 0),
  guide_opens INTEGER NOT NULL DEFAULT 0 CHECK (guide_opens >= 0),
  impressions INTEGER NOT NULL DEFAULT 0 CHECK (impressions >= 0),
  details INTEGER NOT NULL DEFAULT 0 CHECK (details >= 0),
  installs INTEGER NOT NULL DEFAULT 0 CHECK (installs >= 0),
  PRIMARY KEY (day, slot)
) WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS prune_market_quarter
AFTER INSERT ON market_quarter
BEGIN
  DELETE FROM market_quarter WHERE day < date(NEW.day, '-29 days');
END;

-- SQLite keeps 'now' constant throughout a statement, including nested triggers.
-- Count details only from skin_daily, which already includes the source mirror.
CREATE TRIGGER IF NOT EXISTS quarter_guide_daily_insert
AFTER INSERT ON guide_daily
WHEN NEW.day = date('now', '+8 hours') AND (NEW.views > 0 OR NEW.opens > 0)
BEGIN
  INSERT INTO market_quarter (day, slot, guide_views, guide_opens)
  VALUES (NEW.day, 4 * strftime('%H', 'now', '+8 hours') + CAST(strftime('%M', 'now') AS INTEGER) / 15,
          NEW.views, NEW.opens)
  ON CONFLICT (day, slot) DO UPDATE SET
    guide_views = guide_views + excluded.guide_views,
    guide_opens = guide_opens + excluded.guide_opens;
END;

CREATE TRIGGER IF NOT EXISTS quarter_guide_daily_update
AFTER UPDATE ON guide_daily
WHEN NEW.day = date('now', '+8 hours') AND (NEW.views - OLD.views > 0 OR NEW.opens - OLD.opens > 0)
BEGIN
  INSERT INTO market_quarter (day, slot, guide_views, guide_opens)
  VALUES (NEW.day, 4 * strftime('%H', 'now', '+8 hours') + CAST(strftime('%M', 'now') AS INTEGER) / 15,
          NEW.views - OLD.views, NEW.opens - OLD.opens)
  ON CONFLICT (day, slot) DO UPDATE SET
    guide_views = guide_views + excluded.guide_views,
    guide_opens = guide_opens + excluded.guide_opens;
END;

CREATE TRIGGER IF NOT EXISTS quarter_skin_daily_insert
AFTER INSERT ON skin_daily
WHEN NEW.day = date('now', '+8 hours') AND (NEW.views > 0)
BEGIN
  INSERT INTO market_quarter (day, slot, details)
  VALUES (NEW.day, 4 * strftime('%H', 'now', '+8 hours') + CAST(strftime('%M', 'now') AS INTEGER) / 15,
          NEW.views)
  ON CONFLICT (day, slot) DO UPDATE SET
    details = details + excluded.details;
END;

CREATE TRIGGER IF NOT EXISTS quarter_skin_daily_update
AFTER UPDATE ON skin_daily
WHEN NEW.day = date('now', '+8 hours') AND (NEW.views - OLD.views > 0)
BEGIN
  INSERT INTO market_quarter (day, slot, details)
  VALUES (NEW.day, 4 * strftime('%H', 'now', '+8 hours') + CAST(strftime('%M', 'now') AS INTEGER) / 15,
          NEW.views - OLD.views)
  ON CONFLICT (day, slot) DO UPDATE SET
    details = details + excluded.details;
END;

CREATE TRIGGER IF NOT EXISTS quarter_skin_source_daily_insert
AFTER INSERT ON skin_source_daily
WHEN NEW.day = date('now', '+8 hours') AND (NEW.impressions > 0 OR NEW.installs > 0)
BEGIN
  INSERT INTO market_quarter (day, slot, impressions, installs)
  VALUES (NEW.day, 4 * strftime('%H', 'now', '+8 hours') + CAST(strftime('%M', 'now') AS INTEGER) / 15,
          NEW.impressions, NEW.installs)
  ON CONFLICT (day, slot) DO UPDATE SET
    impressions = impressions + excluded.impressions,
    installs = installs + excluded.installs;
END;

CREATE TRIGGER IF NOT EXISTS quarter_skin_source_daily_update
AFTER UPDATE ON skin_source_daily
WHEN NEW.day = date('now', '+8 hours') AND (NEW.impressions - OLD.impressions > 0 OR NEW.installs - OLD.installs > 0)
BEGIN
  INSERT INTO market_quarter (day, slot, impressions, installs)
  VALUES (NEW.day, 4 * strftime('%H', 'now', '+8 hours') + CAST(strftime('%M', 'now') AS INTEGER) / 15,
          NEW.impressions - OLD.impressions, NEW.installs - OLD.installs)
  ON CONFLICT (day, slot) DO UPDATE SET
    impressions = impressions + excluded.impressions,
    installs = installs + excluded.installs;
END;

CREATE TABLE IF NOT EXISTS page_daily (
  day TEXT PRIMARY KEY,
  views INTEGER NOT NULL CHECK (views >= 0)
) WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS prune_page_daily
AFTER INSERT ON page_daily
BEGIN
  DELETE FROM page_daily WHERE day < date(NEW.day, '-89 days');
END;
