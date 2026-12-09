// Keeps every question in MySQL: table sqllab_app.questions mirrors the content files
// (backend/content/*.js are the source; this copy is refreshed at every start).
// View sqllab_app.v_question_status gives each learner's status on each question:
//   'Solved' | 'Attempted' (ran it, submitted it or has a draft) | 'Opened' | 'Not started'
// e.g.  SELECT status, COUNT(*) FROM sqllab_app.v_question_status WHERE username = '...' GROUP BY status;
const { APP_DB } = require('./auth/accounts');

const TABLE = `CREATE TABLE IF NOT EXISTS ${APP_DB}.questions (
  question_id  VARCHAR(20)  PRIMARY KEY,
  track        VARCHAR(40)  NOT NULL,
  difficulty   VARCHAR(10)  NOT NULL,
  topic        VARCHAR(60)  NOT NULL,
  company      VARCHAR(40)  NULL,
  title        VARCHAR(200) NOT NULL,
  db_name      VARCHAR(40)  NULL,
  mode         VARCHAR(10)  NOT NULL DEFAULT 'read',
  is_ordered   TINYINT(1)   NOT NULL DEFAULT 0,
  sort_order   INT          NOT NULL,
  prompt_html  MEDIUMTEXT   NOT NULL,
  solution_sql MEDIUMTEXT   NOT NULL,
  updated_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_questions_track (track, difficulty)
)`;

const VIEW = `CREATE OR REPLACE VIEW ${APP_DB}.v_question_status AS
SELECT u.user_id, u.username, q.question_id, q.track, q.difficulty, q.company, q.title,
       CASE WHEN s.solved_at IS NOT NULL                                   THEN 'Solved'
            WHEN COALESCE(qp.runs, 0) > 0 OR sub.submits > 0 OR d.question_id IS NOT NULL THEN 'Attempted'
            WHEN qp.question_id IS NOT NULL                                THEN 'Opened'
            ELSE 'Not started' END                         AS status,
       qp.first_opened_at, qp.last_opened_at, COALESCE(qp.opens, 0) AS opens,
       COALESCE(qp.runs, 0) AS runs, COALESCE(sub.submits, 0) AS submits,
       sub.last_submit_at, s.solved_at, qp.solution_viewed_at,
       d.updated_at AS draft_saved_at
FROM ${APP_DB}.users u
CROSS JOIN ${APP_DB}.questions q
LEFT JOIN ${APP_DB}.solved s             ON s.user_id = u.user_id AND s.question_id = q.question_id
LEFT JOIN ${APP_DB}.question_progress qp ON qp.user_id = u.user_id AND qp.question_id = q.question_id
LEFT JOIN ${APP_DB}.drafts d             ON d.user_id = u.user_id AND d.question_id = q.question_id
LEFT JOIN (SELECT user_id, question_id, COUNT(*) AS submits, MAX(submitted_at) AS last_submit_at
           FROM ${APP_DB}.submissions GROUP BY user_id, question_id) sub
       ON sub.user_id = u.user_id AND sub.question_id = q.question_id`;

// The activity log made readable: who, when, what, on which question or topic, and how it went
const LOG_VIEWS = [
`CREATE OR REPLACE VIEW ${APP_DB}.v_activity AS
SELECT l.log_id, l.happened_at, l.user_id, u.email, u.display_name, l.session_key, l.action,
       l.question_id, q.title AS question_title, q.track, l.topic_slug, l.db_name,
       l.outcome, l.row_count, l.elapsed_ms, l.detail, l.sql_text, l.ip, l.user_agent
FROM ${APP_DB}.activity_log l
LEFT JOIN ${APP_DB}.users u     ON u.user_id = l.user_id
LEFT JOIN ${APP_DB}.questions q ON q.question_id = l.question_id`,
// one row per login (session): when it started and ended, and what was done in it
`CREATE OR REPLACE VIEW ${APP_DB}.v_user_sessions AS
SELECT l.user_id, u.email, u.display_name, l.session_key,
       MIN(l.happened_at) AS started_at, MAX(l.happened_at) AS last_action_at,
       TIMESTAMPDIFF(MINUTE, MIN(l.happened_at), MAX(l.happened_at)) AS minutes,
       SUM(l.action = 'question_open') AS questions_opened, SUM(l.action = 'run') AS runs,
       SUM(l.action = 'submit') AS submits, SUM(l.action = 'submit' AND l.outcome = 'passed') AS passed,
       SUM(l.action LIKE 'topic%') AS topic_actions,
       MAX(CASE WHEN l.action = 'login' THEN l.detail END) AS login_method, MAX(l.user_agent) AS browser
FROM ${APP_DB}.activity_log l
JOIN ${APP_DB}.users u ON u.user_id = l.user_id
WHERE l.session_key IS NOT NULL
GROUP BY l.user_id, u.email, u.display_name, l.session_key`,
// per user and question: time from first open to first pass, and how many runs and submits it took
`CREATE OR REPLACE VIEW ${APP_DB}.v_question_journey AS
SELECT l.user_id, u.email, l.question_id, q.title,
       MIN(CASE WHEN l.action = 'question_open' THEN l.happened_at END) AS first_opened_at,
       MIN(CASE WHEN l.action = 'submit' AND l.outcome = 'passed' THEN l.happened_at END) AS first_passed_at,
       SUM(l.action = 'run') AS runs, SUM(l.action = 'submit') AS submits,
       SUM(l.action = 'submit' AND l.outcome = 'failed') AS failed_submits,
       MAX(l.action = 'solution_view') AS looked_at_solution
FROM ${APP_DB}.activity_log l
JOIN ${APP_DB}.users u ON u.user_id = l.user_id
LEFT JOIN ${APP_DB}.questions q ON q.question_id = l.question_id
WHERE l.question_id IS NOT NULL
GROUP BY l.user_id, u.email, l.question_id, q.title`,
];

async function syncCatalog(pool, questions) {
  await pool.query(TABLE);
  const rows = questions.map((q, i) => [q.id, q.track || 'general', q.difficulty, q.topic, q.company || null, q.title,
    q.mode === 'write' ? 'shop' : q.db || null, q.mode || 'read', q.ordered ? 1 : 0, i + 1, q.prompt, String(q.solution || '').trim()]);
  for (let i = 0; i < rows.length; i += 100) {
    await pool.query(
      `INSERT INTO ${APP_DB}.questions (question_id, track, difficulty, topic, company, title, db_name, mode, is_ordered, sort_order, prompt_html, solution_sql)
       VALUES ? AS new
       ON DUPLICATE KEY UPDATE track = new.track, difficulty = new.difficulty, topic = new.topic, company = new.company,
         title = new.title, db_name = new.db_name, mode = new.mode, is_ordered = new.is_ordered, sort_order = new.sort_order,
         prompt_html = new.prompt_html, solution_sql = new.solution_sql`, [rows.slice(i, i + 100)]);
  }
  // questions removed from the content files leave the catalog (learner history keeps their ids)
  await pool.query(`DELETE FROM ${APP_DB}.questions WHERE question_id NOT IN (?)`, [questions.map(q => q.id)]);
  await pool.query(VIEW);
  for (const v of LOG_VIEWS) await pool.query(v);
  return rows.length;
}

module.exports = { syncCatalog };
