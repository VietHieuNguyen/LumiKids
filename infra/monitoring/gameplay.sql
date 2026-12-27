BEGIN READ ONLY;
SET LOCAL statement_timeout = '5s';
WITH summary AS (
  SELECT v."gameType" AS game,
         count(*) FILTER (WHERE s.status='COMPLETED') AS completed,
         count(*) FILTER (WHERE s.status='ABANDONED') AS abandoned,
         percentile_cont(0.5) WITHIN GROUP (ORDER BY s."activeMs"/1000.0)
           FILTER (WHERE s.status='COMPLETED' AND s."dataCompleteness"='COMPLETE') AS median
  FROM "PlaySession" s JOIN "ActivityVersion" v USING ("versionId")
  WHERE s."endedAt" >= now() - interval '7 days' AND s."endedAt" <= now()
    AND s.status IN ('COMPLETED','ABANDONED')
  GROUP BY v."gameType"
)
SELECT format('lumikids_game_%s{game="%s"} %s', metric, game, value)
FROM summary CROSS JOIN LATERAL
  (VALUES ('completed_7d', completed::text), ('abandoned_7d', abandoned::text),
          ('median_active_seconds_7d', median::text)) AS series(metric,value)
WHERE value IS NOT NULL
ORDER BY metric,game;
COMMIT;
