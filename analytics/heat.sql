SELECT skin, sum(views) AS clicks
FROM skin_daily
WHERE day BETWEEN date('now', '+8 hours', '-6 days') AND date('now', '+8 hours')
GROUP BY skin
ORDER BY clicks DESC, skin ASC
LIMIT 10;
