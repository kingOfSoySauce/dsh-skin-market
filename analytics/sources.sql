-- Bind :skin to a public ID or NULL for the whole market.
-- skin_daily includes these same details plus legacy traffic, so never join it.
WITH sources(position, source) AS (
  VALUES (1, 'home'), (2, 'search'), (3, 'related'), (4, 'stars'), (5, 'ink'),
         (6, 'comic'), (7, 'bubble'), (8, 'glass'), (9, 'code'), (10, 'retro'),
         (11, 'industrial'), (12, 'direct')
), totals AS (
  SELECT source, sum(impressions) AS impressions, sum(details) AS details, sum(installs) AS installs
  FROM skin_source_daily
  WHERE day BETWEEN date('now', '+8 hours', '-6 days') AND date('now', '+8 hours')
    AND (:skin IS NULL OR skin = :skin)
  GROUP BY source
), counts AS (
  SELECT position, source,
         CASE WHEN source <> 'direct' THEN coalesce(impressions, 0) END AS impressions,
         CASE WHEN source <> 'direct' THEN coalesce(details, 0) END AS details,
         coalesce(installs, 0) AS installs
  FROM sources LEFT JOIN totals USING (source)
)
SELECT source, impressions, details,
       CASE WHEN details <= impressions THEN round(100.0 * details / nullif(impressions, 0), 2) END AS click_rate_pct,
       installs,
       round(100.0 * details / nullif(sum(details) OVER (), 0), 2) AS detail_share_pct
FROM counts
ORDER BY position;
