-- Includes today in Shanghai. A missing denominator yields NULL, not a zero rate.
WITH guides(guide) AS (
  VALUES ('stars'), ('ink'), ('comic'), ('bubble'), ('glass'), ('code'), ('retro'), ('industrial')
)
SELECT guides.guide,
       coalesce(sum(d.views), 0) AS views,
       coalesce(sum(d.opens), 0) AS opens,
       round(100.0 * sum(d.opens) / nullif(sum(d.views), 0), 2) AS open_rate_pct
FROM guides
LEFT JOIN guide_daily AS d
  ON d.guide = guides.guide
 AND d.day BETWEEN date('now', '+8 hours', '-6 days') AND date('now', '+8 hours')
GROUP BY guides.guide
ORDER BY views DESC, guides.guide;
