-- Marbles' doubler works by another rule since 2026-12-29: it counts for every box above it, not only for the one right
-- above it. The daily challenges and holiday levels made before with one ('=' in their rows) go, and the server makes them
-- anew under the same id (daily.RunMarbles, right after this). Those somebody has a result or a rating on stay as they are:
-- the app still plays them by the old rule (`legacy` in web/src/marbles/core/board.js).
DELETE FROM levels
WHERE collection IN ('marbles-daily', 'marbles-holiday') AND rows LIKE '%=%'
  AND NOT EXISTS (SELECT 1 FROM progress p WHERE p.level_id = levels.id)
  AND NOT EXISTS (SELECT 1 FROM ratings r WHERE r.level_id = levels.id);
