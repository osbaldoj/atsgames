-- Per document, each step is counted at most once while opted in.
-- Starts may come directly from a listing without a roll. Days are UTC.
SELECT day, source,
       SUM(CASE WHEN event = 'referral_landing' THEN hits ELSE 0 END) AS landings,
       SUM(CASE WHEN event = 'referral_surprise' THEN hits ELSE 0 END) AS dice,
       SUM(CASE WHEN event = 'referral_start' THEN hits ELSE 0 END) AS starts
FROM discovery
WHERE day >= date('now', '-29 days')
  AND event IN ('referral_landing', 'referral_surprise', 'referral_start')
GROUP BY day, source
ORDER BY day DESC, source;
