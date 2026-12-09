// Accounts, sessions and saved progress for SQL Practice Lab.
// Everything lives in its own MySQL database (APP_DB in config.js, created on first start):
//   users        - username, display name, and the ways to sign in: password (scrypt hash),
//                  verified email (sign-in codes) and/or a linked Google account
//   email_codes  - one-time sign-in codes (only a SHA-256 of each code is stored)
//   sessions     - login sessions (only a SHA-256 of the cookie token is stored)
//   solved       - which question each user has solved, and when
//   drafts       - the last query typed for each question
//   submissions  - every Submit: the query, pass/fail, rows and time
const crypto = require('crypto');
const { promisify } = require('util');
const scrypt = promisify(crypto.scrypt);

const CFG = require('../config');
const { APP_DB, SESSION_DAYS, LOGIN_MAX_FAILURES, LOGIN_LOCK_MINUTES, MIN_PASSWORD_LENGTH } = CFG;
const mailer = require('./mailer');
const COOKIE = 'sqllab_session';
const OAUTH_COOKIE = 'sqllab_oauth';
const googleEnabled = () => Boolean(CFG.GOOGLE_CLIENT_ID && CFG.GOOGLE_CLIENT_SECRET);

const SCHEMA = [
  `CREATE DATABASE IF NOT EXISTS ${APP_DB} CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`,
  `CREATE TABLE IF NOT EXISTS ${APP_DB}.users (
     user_id       INT AUTO_INCREMENT PRIMARY KEY,
     username      VARCHAR(30)  NOT NULL,
     display_name  VARCHAR(60)  NOT NULL,
     password_hash VARCHAR(200) NULL,
     email         VARCHAR(254) NULL,
     email_verified_at DATETIME NULL,
     google_sub    VARCHAR(64)  NULL,
     created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
     last_login_at DATETIME     NULL,
     UNIQUE KEY uq_users_username (username),
     UNIQUE KEY uq_users_email (email),
     UNIQUE KEY uq_users_google (google_sub)
   )`,
  `CREATE TABLE IF NOT EXISTS ${APP_DB}.email_codes (
     code_id     BIGINT AUTO_INCREMENT PRIMARY KEY,
     email       VARCHAR(254) NOT NULL,
     purpose     VARCHAR(10)  NOT NULL,
     user_id     INT          NULL,
     code_hash   CHAR(64)     NOT NULL,
     tries       TINYINT      NOT NULL DEFAULT 0,
     created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
     expires_at  DATETIME     NOT NULL,
     used_at     DATETIME     NULL,
     KEY ix_codes_email (email, created_at)
   )`,
  `CREATE TABLE IF NOT EXISTS ${APP_DB}.sessions (
     token_hash  CHAR(64)  PRIMARY KEY,
     user_id     INT       NOT NULL,
     created_at  DATETIME  NOT NULL DEFAULT CURRENT_TIMESTAMP,
     expires_at  DATETIME  NOT NULL,
     user_agent  VARCHAR(200) NULL,
     KEY ix_sessions_user (user_id),
     FOREIGN KEY (user_id) REFERENCES ${APP_DB}.users (user_id) ON DELETE CASCADE
   )`,
  `CREATE TABLE IF NOT EXISTS ${APP_DB}.solved (
     user_id     INT          NOT NULL,
     question_id VARCHAR(20)  NOT NULL,
     solved_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
     PRIMARY KEY (user_id, question_id),
     FOREIGN KEY (user_id) REFERENCES ${APP_DB}.users (user_id) ON DELETE CASCADE
   )`,
  `CREATE TABLE IF NOT EXISTS ${APP_DB}.drafts (
     user_id     INT          NOT NULL,
     question_id VARCHAR(20)  NOT NULL,
     sql_text    MEDIUMTEXT   NOT NULL,
     updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
     PRIMARY KEY (user_id, question_id),
     FOREIGN KEY (user_id) REFERENCES ${APP_DB}.users (user_id) ON DELETE CASCADE
   )`,
  `CREATE TABLE IF NOT EXISTS ${APP_DB}.submissions (
     submission_id BIGINT AUTO_INCREMENT PRIMARY KEY,
     user_id       INT          NOT NULL,
     question_id   VARCHAR(20)  NOT NULL,
     sql_text      MEDIUMTEXT   NOT NULL,
     passed        TINYINT(1)   NOT NULL,
     row_count     INT          NULL,
     elapsed_ms    INT          NULL,
     message       VARCHAR(300) NULL,
     submitted_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
     KEY ix_submissions_user (user_id, submitted_at),
     FOREIGN KEY (user_id) REFERENCES ${APP_DB}.users (user_id) ON DELETE CASCADE
   )`,
  // My Learning: which topics were opened, whose notes were read, and where the reader stopped
  `CREATE TABLE IF NOT EXISTS ${APP_DB}.topic_progress (
     user_id       INT          NOT NULL,
     slug          VARCHAR(40)  NOT NULL,
     opened_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
     read_at       DATETIME     NULL,
     last_section  VARCHAR(20)  NULL,
     updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
     PRIMARY KEY (user_id, slug),
     FOREIGN KEY (user_id) REFERENCES ${APP_DB}.users (user_id) ON DELETE CASCADE
   )`,
  // Every question a learner has touched: opened, run, solution shown (solved -> solved, attempts -> submissions)
  `CREATE TABLE IF NOT EXISTS ${APP_DB}.question_progress (
     user_id            INT          NOT NULL,
     question_id        VARCHAR(20)  NOT NULL,
     first_opened_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
     last_opened_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
     opens              INT          NOT NULL DEFAULT 0,
     runs               INT          NOT NULL DEFAULT 0,
     last_run_at        DATETIME     NULL,
     solution_viewed_at DATETIME     NULL,
     PRIMARY KEY (user_id, question_id),
     KEY ix_qp_recent (user_id, last_opened_at),
     FOREIGN KEY (user_id) REFERENCES ${APP_DB}.users (user_id) ON DELETE CASCADE
   )`,
  // Where the learner was last (screen address and question), so another computer can pick up from there
  `CREATE TABLE IF NOT EXISTS ${APP_DB}.user_state (
     user_id          INT          PRIMARY KEY,
     last_hash        VARCHAR(120) NULL,
     last_question_id VARCHAR(20)  NULL,
     updated_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
     FOREIGN KEY (user_id) REFERENCES ${APP_DB}.users (user_id) ON DELETE CASCADE
   )`,
  // Everything a user does, one row per action, never updated: the full history.
  // action: login, login_failed, logout, screen, topic_open, topic_section, topic_read, topic_unread,
  //         question_open, run, submit, solution_view, sandbox_reset, password_change, name_change
  `CREATE TABLE IF NOT EXISTS ${APP_DB}.activity_log (
     log_id       BIGINT       AUTO_INCREMENT PRIMARY KEY,
     happened_at  DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
     user_id      INT          NULL,                 -- NULL: a failed login for an unknown name
     session_key  CHAR(16)     NULL,                 -- the same value for everything done in one login
     action       VARCHAR(30)  NOT NULL,
     question_id  VARCHAR(20)  NULL,
     topic_slug   VARCHAR(40)  NULL,
     db_name      VARCHAR(64)  NULL,
     sql_text     MEDIUMTEXT   NULL,
     outcome      VARCHAR(20)  NULL,                 -- ok / error / passed / failed / stopped
     row_count    INT          NULL,
     elapsed_ms   INT          NULL,
     detail       VARCHAR(300) NULL,                 -- error message, login method, screen address ...
     ip           VARCHAR(45)  NULL,
     user_agent   VARCHAR(200) NULL,
     KEY ix_log_user_time (user_id, happened_at),
     KEY ix_log_action_time (action, happened_at),
     KEY ix_log_question (question_id),
     FOREIGN KEY (user_id) REFERENCES ${APP_DB}.users (user_id) ON DELETE CASCADE
   )`,
];

// Accounts made by an older version: add the email/Google columns and make the password optional.
const UPGRADES = [
  ['email', `ADD COLUMN email VARCHAR(254) NULL AFTER password_hash, ADD UNIQUE KEY uq_users_email (email)`],
  ['email_verified_at', `ADD COLUMN email_verified_at DATETIME NULL AFTER email`],
  ['google_sub', `ADD COLUMN google_sub VARCHAR(64) NULL AFTER email_verified_at, ADD UNIQUE KEY uq_users_google (google_sub)`],
];
async function ensureSchema(pool) {
  for (const sql of SCHEMA) await pool.query(sql);
  const [cols] = await pool.query(
    `SELECT COLUMN_NAME AS c, IS_NULLABLE AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users'`, [APP_DB]);
  const have = new Map(cols.map(r => [r.c, r.n]));
  for (const [col, ddl] of UPGRADES) if (!have.has(col)) await pool.query(`ALTER TABLE ${APP_DB}.users ${ddl}`);
  if (have.get('password_hash') === 'NO') await pool.query(`ALTER TABLE ${APP_DB}.users MODIFY password_hash VARCHAR(200) NULL`);
  await pool.query(`DELETE FROM ${APP_DB}.sessions WHERE expires_at < NOW()`);
  await pool.query(`DELETE FROM ${APP_DB}.email_codes WHERE created_at < NOW() - INTERVAL 1 DAY`);
  if (CFG.LOG_KEEP_DAYS > 0) await pool.query(`DELETE FROM ${APP_DB}.activity_log WHERE happened_at < NOW() - INTERVAL ? DAY`, [CFG.LOG_KEEP_DAYS]);
}

// ---------- default account (DEFAULT_USER_* in .env) ----------
// Makes sure one known account can always log in with a password, even while email codes are off.
// .env is the source of truth: the password and name there win over what the account had.
const quickLoginEnabled = () => CFG.DEV_QUICK_LOGIN && !!CFG.DEFAULT_USER_EMAIL && !!CFG.DEFAULT_USER_PASSWORD;
async function ensureDefaultUser(pool) {
  const email = CFG.DEFAULT_USER_EMAIL, pw = CFG.DEFAULT_USER_PASSWORD;
  if (!email || !pw) return null;
  if (!EMAIL_RE.test(email)) throw new Error(`DEFAULT_USER_EMAIL "${email}" is not a valid email address.`);
  const bad = checkNewPassword(pw);
  if (bad) throw new Error('DEFAULT_USER_PASSWORD: ' + bad);
  const name = cleanName(CFG.DEFAULT_USER_NAME) || 'Learner';
  const [rows] = await pool.query(`SELECT user_id, password_hash FROM ${APP_DB}.users WHERE email = ?`, [email]);
  if (rows.length) {
    const u = rows[0];
    const same = u.password_hash && await verifyPassword(pw, u.password_hash);
    await pool.query(`UPDATE ${APP_DB}.users SET display_name = ?, email_verified_at = COALESCE(email_verified_at, NOW())
                      ${same ? '' : ', password_hash = ?'} WHERE user_id = ?`,
      same ? [name, u.user_id] : [name, await hashPassword(pw), u.user_id]);
    return { email, created: false };
  }
  const base = (email.split('@')[0].replace(/[^a-z0-9_.-]/g, '').slice(0, 24) || 'learner').padEnd(3, '0');
  for (let i = 1; i < 200; i++) {
    try {
      await pool.query(`INSERT INTO ${APP_DB}.users SET ?`, [{ username: i === 1 ? base : base + i, display_name: name,
        password_hash: await hashPassword(pw), email, email_verified_at: new Date() }]);
      return { email, created: true };
    } catch (err) { if (!(err.code === 'ER_DUP_ENTRY' && /uq_users_username/.test(err.message))) throw err; }
  }
  throw new Error('Could not create the default account.');
}

// ---------- passwords (scrypt, random salt, constant-time compare) ----------
async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString('base64')}$${key.toString('base64')}`;
}
async function verifyPassword(pw, stored) {
  const [alg, N, r, p, saltB64, keyB64] = String(stored).split('$');
  if (alg !== 'scrypt') return false;
  const want = Buffer.from(keyB64, 'base64');
  const got = await scrypt(pw, Buffer.from(saltB64, 'base64'), want.length, { N: +N, r: +r, p: +p });
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}
function cookieText(name, value, maxAgeSec, sameSite = 'Strict', path = '/') {
  const secure = CFG.PUBLIC_URL.startsWith('https:') ? '; Secure' : '';
  return `${name}=${value ? encodeURIComponent(value) : ''}; Path=${path}; HttpOnly; SameSite=${sameSite}; Max-Age=${maxAgeSec}${secure}`;
}
function addCookie(res, text) {
  const prev = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', [...(prev ? [].concat(prev) : []), text]);
}
function setCookie(res, token, maxAgeSec) { addCookie(res, cookieText(COOKIE, token, maxAgeSec)); }

// ---------- simple brute-force guard: LOGIN_MAX_FAILURES failed logins per username+IP in LOGIN_LOCK_MINUTES ----------
const failures = new Map();
function tooManyFailures(key) {
  const now = Date.now();
  const list = (failures.get(key) || []).filter(t => now - t < LOGIN_LOCK_MINUTES * 60 * 1000);
  failures.set(key, list);
  return list.length >= LOGIN_MAX_FAILURES;
}
function noteFailure(key) { (failures.get(key) || failures.set(key, []).get(key)).push(Date.now()); }

const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,30}$/;
// a person's name as they typed it: single spaces, no control characters, at most 60 characters
const cleanName = n => String(n || '').replace(/[\x00-\x1f\x7f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-zA-Z]{2,}$/;
const normEmail = e => String(e || '').trim().toLowerCase();
const codeHash = (email, purpose, code) => sha256(`${email}|${purpose}|${code}`);
const b64urlSha256 = s => crypto.createHash('sha256').update(s).digest('base64url');
function checkNewPassword(pw) {
  if (typeof pw !== 'string' || pw.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters for the password.`;
  if (pw.length > 200) return 'That password is too long.';
  return null;
}

// Express 4 does not catch errors thrown by async handlers: pass them on to the error handler.
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function mount(app, pool, { questionIds, topicSlugs }) {
  const A = { get: (p, f) => app.get(p, wrap(f)), post: (p, f) => app.post(p, wrap(f)), put: (p, f) => app.put(p, wrap(f)) };
  const validQ = id => questionIds().has(id);
  const validTopic = slug => topicSlugs().has(slug);

  // ---------- activity log: one row per action (never blocks or breaks the request) ----------
  const LOG_FIELDS = ['question_id', 'topic_slug', 'db_name', 'sql_text', 'outcome', 'row_count', 'elapsed_ms', 'detail'];
  function logActivity(req, action, f = {}) {
    const uid = f.user_id !== undefined ? f.user_id : (req.user ? req.user.user_id : null);
    const key = (f.session || req.tokenHash || '').slice(0, 16) || null;
    const v = LOG_FIELDS.map(k => f[k] === undefined ? null : f[k]);
    if (v[3] != null) v[3] = String(v[3]).slice(0, 200000);
    if (v[7] != null) v[7] = String(v[7]).slice(0, 300);
    pool.query(
      `INSERT INTO ${APP_DB}.activity_log (user_id, session_key, action, ${LOG_FIELDS.join(', ')}, ip, user_agent)
       VALUES (?, ?, ?, ${LOG_FIELDS.map(() => '?').join(', ')}, ?, ?)`,
      [uid, key, action, ...v, String(req.ip || '').slice(0, 45), String(req.headers['user-agent'] || '').slice(0, 200)])
      .catch(err => console.warn('could not write activity log:', err.message));
  }
  const LOGIN_METHOD = { '/api/auth/login': 'password', '/api/auth/quick-login': 'quick login (testing)', '/api/auth/email/verify': 'email code' };

  async function startSession(res, req, userId) {
    const token = crypto.randomBytes(32).toString('base64url');
    logActivity(req, 'login', { user_id: userId, session: sha256(token), detail: LOGIN_METHOD[req.path] || (req.path.includes('google') ? 'google' : req.path) });
    await pool.query(
      `INSERT INTO ${APP_DB}.sessions (token_hash, user_id, expires_at, user_agent)
       VALUES (?, ?, NOW() + INTERVAL ${SESSION_DAYS} DAY, ?)`,
      [sha256(token), userId, String(req.headers['user-agent'] || '').slice(0, 200)]);
    await pool.query(`UPDATE ${APP_DB}.users SET last_login_at = NOW() WHERE user_id = ?`, [userId]);
    setCookie(res, token, SESSION_DAYS * 86400);
  }

  // who is logged in? (sets req.user)
  app.use('/api', async (req, res, next) => {
    req.user = null;
    const token = readCookie(req, COOKIE);
    if (token) {
      try {
        const [rows] = await pool.query(
          `SELECT u.user_id, u.username, u.display_name, u.created_at, u.email,
                  u.password_hash IS NOT NULL AS has_password, u.google_sub IS NOT NULL AS has_google
           FROM ${APP_DB}.sessions s JOIN ${APP_DB}.users u ON u.user_id = s.user_id
           WHERE s.token_hash = ? AND s.expires_at > NOW()`, [sha256(token)]);
        if (rows.length) { req.user = rows[0]; req.tokenHash = sha256(token); }
      } catch (err) { return next(err); }
    }
    next();
  });

  // New accounts are made only with a verified email (email + 6-digit code); see /api/auth/email/*.
  A.post('/api/auth/register', (req, res) => {
    res.status(410).json({ error: 'New accounts are created with your email address: enter it on the sign-in screen and we email you a code.' });
  });

  A.post('/api/auth/login', async (req, res) => {
    const username = String(req.body.username || '').trim();
    const key = username.toLowerCase() + '|' + req.ip;
    if (tooManyFailures(key)) return res.status(429).json({ error: `Too many wrong passwords. Wait ${LOGIN_LOCK_MINUTES} minutes and try again.` });
    const byEmail = username.includes('@');
    const [rows] = await pool.query(`SELECT user_id, username, display_name, password_hash FROM ${APP_DB}.users WHERE ${byEmail ? 'email' : 'username'} = ?`,
      [byEmail ? normEmail(username) : username]);
    if (rows.length && !rows[0].password_hash) {
      return res.status(400).json({ error: 'This account has no password. Sign in with an email code or Google, then you can set a password in My progress.' });
    }
    const ok = rows.length && await verifyPassword(String(req.body.password || ''), rows[0].password_hash);
    if (!ok) { noteFailure(key); logActivity(req, 'login_failed', { user_id: rows.length ? rows[0].user_id : null, detail: 'password, tried: ' + username.slice(0, 100) }); return res.status(401).json({ error: `Wrong ${byEmail ? 'email' : 'username'} or password.` }); }
    failures.delete(key);
    await startSession(res, req, rows[0].user_id);
    res.json({ ok: true, user: { username: rows[0].username, displayName: rows[0].display_name } });
  });

  // TESTING ONLY (DEV_QUICK_LOGIN=true): sign in as the default account without typing the password
  A.post('/api/auth/quick-login', async (req, res) => {
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    if (!quickLoginEnabled() || !local) return res.status(404).json({ error: 'Not available.' });
    const [rows] = await pool.query(`SELECT user_id, username, display_name FROM ${APP_DB}.users WHERE email = ?`, [CFG.DEFAULT_USER_EMAIL]);
    if (!rows.length) return res.status(404).json({ error: 'The default account does not exist yet. Restart the app.' });
    await startSession(res, req, rows[0].user_id);
    res.json({ ok: true, user: { username: rows[0].username, displayName: rows[0].display_name } });
  });

  A.post('/api/auth/logout', async (req, res) => {
    if (req.user) logActivity(req, 'logout');
    if (req.tokenHash) await pool.query(`DELETE FROM ${APP_DB}.sessions WHERE token_hash = ?`, [req.tokenHash]);
    setCookie(res, null, 0);
    res.json({ ok: true });
  });

  const publicUser = u => ({
    username: u.username, displayName: u.display_name, since: u.created_at, email: u.email || null,
    hasPassword: Boolean(u.has_password), hasGoogle: Boolean(u.has_google),
  });
  A.get('/api/auth/me', (req, res) => {
    if (!req.user) return res.json({ user: null });
    res.json({ user: publicUser(req.user) });
  });

  // ---------- new accounts get a unique username and a friendly display name ----------
  // The person's own name is shown in the app; the internal username comes from their email
  // (anna.novak@... -> anna.novak, then anna.novak2, ... if taken). Nobody gets a made-up name.
  async function createUser(displayName, email, fields) {
    const base = (String(email || '').split('@')[0].toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 24) || 'learner').padEnd(3, '0');
    for (let i = 1; i < 200; i++) {
      const username = i === 1 ? base : `${base}${i}`;
      try {
        const [r] = await pool.query(`INSERT INTO ${APP_DB}.users SET ?`, [{ username, display_name: displayName, ...fields }]);
        return { user_id: r.insertId, username, display_name: displayName };
      } catch (err) {
        if (err.code === 'ER_DUP_ENTRY' && /uq_users_username/.test(err.message)) continue;   // taken: try the next number
        throw err;
      }
    }
    throw new Error('Could not create the account. Please try again.');
  }

  // ---------- email sign-in codes ----------
  // purpose 'signin': log in, or create an account if the email is new
  // purpose 'link'  : add (or change) the email of the account that is logged in
  A.post('/api/auth/email/start', async (req, res) => {
    const email = normEmail(req.body.email);
    const purpose = req.body.purpose === 'link' ? 'link' : 'signin';
    if (mailer.mode === 'off') {
      return res.status(503).json({ error: 'Signing in with an email code is not available yet. Please use the Password tab to log in or create an account.', emailOff: true });
    }
    if (!EMAIL_RE.test(email) || email.length > 254) return res.status(400).json({ error: 'Enter a valid email address, like name@example.com.' });
    if (purpose === 'link' && !req.user) return res.status(401).json({ error: 'Please log in.', needLogin: true });
    const [owner] = await pool.query(`SELECT user_id FROM ${APP_DB}.users WHERE email = ?`, [email]);
    if (purpose === 'link' && owner.length) {
      return res.status(409).json({ error: owner[0].user_id === req.user.user_id ? 'That is already your email.' : 'That email belongs to another account.' });
    }
    const [[recent]] = await pool.query(
      `SELECT COUNT(*) AS n, TIMESTAMPDIFF(SECOND, MAX(created_at), NOW()) AS ago
       FROM ${APP_DB}.email_codes WHERE email = ? AND created_at > NOW() - INTERVAL 1 HOUR`, [email]);
    if (recent.n && recent.ago < CFG.CODE_RESEND_SECONDS) {
      const wait = CFG.CODE_RESEND_SECONDS - recent.ago;
      return res.status(429).json({ error: `A code was just sent. You can ask for a new one in ${wait} seconds.`, retryAfter: wait });
    }
    if (recent.n >= CFG.CODES_PER_HOUR) return res.status(429).json({ error: 'Too many codes for this email in the last hour. Please try again later.' });

    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    await pool.query(`UPDATE ${APP_DB}.email_codes SET used_at = NOW() WHERE email = ? AND used_at IS NULL`, [email]);   // older codes stop working
    const [ins] = await pool.query(
      `INSERT INTO ${APP_DB}.email_codes (email, purpose, user_id, code_hash, expires_at)
       VALUES (?, ?, ?, ?, NOW() + INTERVAL ${CFG.CODE_MINUTES} MINUTE)`,
      [email, purpose, purpose === 'link' ? req.user.user_id : null, codeHash(email, purpose, code)]);
    let sent;
    try { sent = await mailer.sendCode(email, code, purpose); }
    catch (err) {
      await pool.query(`DELETE FROM ${APP_DB}.email_codes WHERE code_id = ?`, [ins.insertId]);
      console.error('Sending the code failed:', err.message);
      return res.status(502).json({ error: 'We could not send the email just now. Please try again in a minute, or use the Password tab.' });
    }
    res.json({ ok: true, email, mode: sent.mode, newAccount: purpose === 'signin' && !owner.length,
      minutes: CFG.CODE_MINUTES, resendSeconds: CFG.CODE_RESEND_SECONDS });
  });

  A.post('/api/auth/email/verify', async (req, res) => {
    const email = normEmail(req.body.email);
    const purpose = req.body.purpose === 'link' ? 'link' : 'signin';
    const code = String(req.body.code || '').replace(/\s/g, '');
    if (purpose === 'link' && !req.user) return res.status(401).json({ error: 'Please log in.', needLogin: true });
    // a new account needs the person's own name (asked on the code screen)
    const displayName = cleanName(req.body.displayName);
    let [users] = purpose === 'signin' ? await pool.query(`SELECT user_id, username, display_name FROM ${APP_DB}.users WHERE email = ?`, [email]) : [[]];
    const [rows] = await pool.query(
      `SELECT code_id, code_hash, tries, user_id FROM ${APP_DB}.email_codes
       WHERE email = ? AND purpose = ? AND used_at IS NULL AND expires_at > NOW()
       ORDER BY code_id DESC LIMIT 1`, [email, purpose]);
    const row = rows[0];
    if (!row || (purpose === 'link' && row.user_id !== req.user.user_id)) {
      return res.status(400).json({ error: 'This code has expired or was replaced. Ask for a new one.', expired: true });
    }
    if (row.tries >= CFG.CODE_MAX_TRIES) return res.status(429).json({ error: 'Too many wrong codes. Ask for a new one.', expired: true });
    const want = Buffer.from(row.code_hash), got = Buffer.from(codeHash(email, purpose, code));
    if (!/^\d{6}$/.test(code) || !crypto.timingSafeEqual(want, got)) {
      await pool.query(`UPDATE ${APP_DB}.email_codes SET tries = tries + 1 WHERE code_id = ?`, [row.code_id]);
      const left = CFG.CODE_MAX_TRIES - row.tries - 1;
      return res.status(400).json({ error: left > 0 ? `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'That code is not right. Ask for a new one.', expired: left <= 0 });
    }
    // right code, but a new account also needs a name: ask for it, the code stays valid
    if (purpose === 'signin' && !users.length && !displayName) {
      return res.status(400).json({ error: 'Please type your name, so we know what to call you.', needName: true });
    }
    // mark used only if nobody else used it a moment earlier
    const [upd] = await pool.query(`UPDATE ${APP_DB}.email_codes SET used_at = NOW() WHERE code_id = ? AND used_at IS NULL`, [row.code_id]);
    if (!upd.affectedRows) return res.status(400).json({ error: 'This code was already used. Ask for a new one.', expired: true });

    if (purpose === 'link') {
      try {
        await pool.query(`UPDATE ${APP_DB}.users SET email = ?, email_verified_at = NOW() WHERE user_id = ?`, [email, req.user.user_id]);
      } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That email belongs to another account.' });
        throw err;
      }
      return res.json({ ok: true, email });
    }
    let user = users[0], created = false;
    if (!user) {
      try { user = await createUser(displayName, email, { email, email_verified_at: new Date() }); created = true; }
      catch (err) {   // two tabs verified at the same moment: use the account the other one made
        if (err.code !== 'ER_DUP_ENTRY') throw err;
        [users] = await pool.query(`SELECT user_id, username, display_name FROM ${APP_DB}.users WHERE email = ?`, [email]);
        user = users[0];
      }
    }
    await startSession(res, req, user.user_id);
    res.json({ ok: true, created, user: { username: user.username, displayName: user.display_name } });
  });

  // ---------- Continue with Google (OAuth 2.0 authorization code flow with PKCE) ----------
  const redirectUri = () => `${CFG.PUBLIC_URL}/api/auth/google/callback`;
  const pendingGoogle = new Map();   // state -> { verifier, nonce, linkUserId, at }
  // Google sends the browser back here; finish with a tiny page so the app opens normally
  function finishPage(res, target) {
    res.set('Cache-Control', 'no-store').type('html')
      .send(`<!DOCTYPE html><meta charset="utf-8"><title>Signing in...</title><script>location.replace(${JSON.stringify(target)})</script>`);
  }
  const fail = (res, msg) => finishPage(res, '/?authError=' + encodeURIComponent(msg));

  app.get('/api/auth/google/start', (req, res) => {
    if (!googleEnabled()) return fail(res, 'Signing in with Google is not available yet. Please use an email code or a password.');
    const link = req.query.mode === 'link';
    if (link && !req.user) return fail(res, 'Please log in first, then connect Google from My progress.');
    for (const [k, v] of pendingGoogle) if (Date.now() - v.at > 10 * 60 * 1000) pendingGoogle.delete(k);
    const state = crypto.randomBytes(24).toString('base64url');
    const verifier = crypto.randomBytes(48).toString('base64url');
    const nonce = crypto.randomBytes(16).toString('base64url');
    pendingGoogle.set(state, { verifier, nonce, linkUserId: link ? req.user.user_id : null, at: Date.now() });
    // Lax, not Strict: the browser must send it when Google redirects back here
    addCookie(res, cookieText(OAUTH_COOKIE, state, 600, 'Lax', '/api/auth/google'));
    const q = new URLSearchParams({
      client_id: CFG.GOOGLE_CLIENT_ID, redirect_uri: redirectUri(), response_type: 'code',
      scope: 'openid email profile', state, nonce, code_challenge: b64urlSha256(verifier), code_challenge_method: 'S256',
      prompt: 'select_account',
    });
    res.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + q);
  });

  app.get('/api/auth/google/callback', wrap(async (req, res) => {
    const state = String(req.query.state || '');
    const pending = pendingGoogle.get(state);
    pendingGoogle.delete(state);
    addCookie(res, cookieText(OAUTH_COOKIE, null, 0, 'Lax', '/api/auth/google'));
    if (!pending || readCookie(req, OAUTH_COOKIE) !== state || Date.now() - pending.at > 10 * 60 * 1000) {
      return fail(res, 'The Google sign-in took too long or was started in another window. Please try again.');
    }
    const back = pending.linkUserId ? '/#account' : '/';
    if (req.query.error) return fail(res, req.query.error === 'access_denied' ? 'Google sign-in was cancelled.' : `Google said: ${req.query.error}`);

    // swap the one-time code for the user's ID token, straight from Google over HTTPS
    let claims;
    try {
      const r = await fetch(CFG.GOOGLE_TOKEN_URL, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code: String(req.query.code || ''), client_id: CFG.GOOGLE_CLIENT_ID, client_secret: CFG.GOOGLE_CLIENT_SECRET,
          redirect_uri: redirectUri(), grant_type: 'authorization_code', code_verifier: pending.verifier }),
        signal: AbortSignal.timeout(15000),
      });
      const body = await r.json();
      if (!r.ok || !body.id_token) throw new Error(body.error_description || body.error || `HTTP ${r.status}`);
      claims = JSON.parse(Buffer.from(body.id_token.split('.')[1], 'base64url').toString('utf8'));
    } catch (err) {
      console.error('Google sign-in failed:', err.message);
      return fail(res, 'Signing in with Google did not work this time. Please try again, or use an email code or a password.');
    }
    const okIssuer = ['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss);
    if (!okIssuer || claims.aud !== CFG.GOOGLE_CLIENT_ID || !(claims.exp * 1000 > Date.now()) || claims.nonce !== pending.nonce || !claims.sub) {
      return fail(res, 'Google sign-in could not be checked. Please try again.');
    }
    const sub = String(claims.sub);
    const gEmail = claims.email && claims.email_verified ? normEmail(claims.email) : null;
    const [bySub] = await pool.query(`SELECT user_id FROM ${APP_DB}.users WHERE google_sub = ?`, [sub]);

    if (pending.linkUserId) {   // connect Google to the account that is logged in
      if (bySub.length && bySub[0].user_id !== pending.linkUserId) return fail(res, 'That Google account is already used by another account here.');
      await pool.query(`UPDATE ${APP_DB}.users SET google_sub = ? WHERE user_id = ?`, [sub, pending.linkUserId]);
      if (gEmail) {   // no email yet? take Google's verified one, if no other account has it
        await pool.query(`UPDATE ${APP_DB}.users SET email = ?, email_verified_at = NOW() WHERE user_id = ? AND email IS NULL`,
          [gEmail, pending.linkUserId]).catch(err => { if (err.code !== 'ER_DUP_ENTRY') throw err; });   // unique: skipped if taken
      }
      return finishPage(res, back);
    }
    let userId = bySub.length ? bySub[0].user_id : null;
    if (!userId && gEmail) {   // same verified email as an existing account: that is the same person
      const [byEmail] = await pool.query(`SELECT user_id FROM ${APP_DB}.users WHERE email = ?`, [gEmail]);
      if (byEmail.length) {
        userId = byEmail[0].user_id;
        await pool.query(`UPDATE ${APP_DB}.users SET google_sub = ? WHERE user_id = ? AND google_sub IS NULL`, [sub, userId]);
      }
    }
    let created = false;
    if (!userId) {
      const gName = cleanName(claims.name || [claims.given_name, claims.family_name].filter(Boolean).join(' ')) || (gEmail ? gEmail.split('@')[0] : 'Learner');
      userId = (await createUser(gName, gEmail || claims.email, { google_sub: sub, email: gEmail, email_verified_at: gEmail ? new Date() : null })).user_id;
      created = true;
    }
    await startSession(res, req, userId);
    finishPage(res, created ? '/?welcome=1' : '/');
  }));

  // everything else under /api needs a login
  app.use('/api', (req, res, next) => {
    if (req.path.startsWith('/auth/') || req.path === '/health' || req.path === '/config') return next();
    if (!req.user) return res.status(401).json({ error: 'Please log in.', needLogin: true });
    next();
  });

  A.post('/api/auth/password', async (req, res) => {
    if (!req.user) return res.status(401).json({ error: 'Please log in.', needLogin: true });
    const [rows] = await pool.query(`SELECT password_hash FROM ${APP_DB}.users WHERE user_id = ?`, [req.user.user_id]);
    // accounts made with an email code or Google have no password yet: they can set one without the old one
    if (!rows.length || (rows[0].password_hash && !await verifyPassword(String(req.body.current || ''), rows[0].password_hash))) {
      return res.status(400).json({ error: 'The current password is not right.' });
    }
    const bad = checkNewPassword(req.body.next);
    if (bad) return res.status(400).json({ error: bad });
    await pool.query(`UPDATE ${APP_DB}.users SET password_hash = ? WHERE user_id = ?`, [await hashPassword(req.body.next), req.user.user_id]);
    // log out every other session
    await pool.query(`DELETE FROM ${APP_DB}.sessions WHERE user_id = ? AND token_hash <> ?`, [req.user.user_id, req.tokenHash]);
    logActivity(req, 'password_change');
    res.json({ ok: true });
  });

  // ---------- account settings ----------
  A.post('/api/account/name', async (req, res) => {
    const name = String(req.body.displayName || '').replace(/\s+/g, ' ').trim();
    if (!name || name.length > 60) return res.status(400).json({ error: 'Use 1 to 60 characters for your name.' });
    await pool.query(`UPDATE ${APP_DB}.users SET display_name = ? WHERE user_id = ?`, [name, req.user.user_id]);
    logActivity(req, 'name_change', { detail: name });
    res.json({ ok: true, displayName: name });
  });

  // keep at least one way to sign in
  A.post('/api/account/google/disconnect', async (req, res) => {
    const u = req.user;
    if (!u.has_password && !u.email) return res.status(400).json({ error: 'Add an email or set a password first, otherwise you could not sign in any more.' });
    await pool.query(`UPDATE ${APP_DB}.users SET google_sub = NULL WHERE user_id = ?`, [u.user_id]);
    res.json({ ok: true });
  });

  // ---------- progress ----------
  A.get('/api/progress', async (req, res) => {
    const uid = req.user.user_id;
    const [solved] = await pool.query(`SELECT question_id, solved_at FROM ${APP_DB}.solved WHERE user_id = ?`, [uid]);
    const [drafts] = await pool.query(`SELECT question_id, sql_text FROM ${APP_DB}.drafts WHERE user_id = ?`, [uid]);
    const [topics] = await pool.query(`SELECT slug, opened_at, read_at, last_section FROM ${APP_DB}.topic_progress WHERE user_id = ?`, [uid]);
    const [activity] = await pool.query(
      `SELECT q.question_id, q.first_opened_at, q.last_opened_at, q.opens, q.runs, q.last_run_at, q.solution_viewed_at,
              COALESCE(s.submits, 0) AS submits, s.last_submit_at
       FROM ${APP_DB}.question_progress q
       LEFT JOIN (SELECT question_id, COUNT(*) AS submits, MAX(submitted_at) AS last_submit_at
                  FROM ${APP_DB}.submissions WHERE user_id = ? GROUP BY question_id) s ON s.question_id = q.question_id
       WHERE q.user_id = ?
       UNION ALL   -- submitted from an older version, never recorded as opened
       SELECT s.question_id, NULL, NULL, 0, 0, NULL, NULL, COUNT(*), MAX(s.submitted_at)
       FROM ${APP_DB}.submissions s
       WHERE s.user_id = ? AND NOT EXISTS (SELECT 1 FROM ${APP_DB}.question_progress q WHERE q.user_id = s.user_id AND q.question_id = s.question_id)
       GROUP BY s.question_id`, [uid, uid, uid]);
    const [[place]] = await pool.query(`SELECT last_hash, last_question_id, updated_at FROM ${APP_DB}.user_state WHERE user_id = ?`, [uid]);
    res.json({
      questions: Object.fromEntries(activity.map(r => [r.question_id, {
        firstOpenedAt: r.first_opened_at, lastOpenedAt: r.last_opened_at, opens: Number(r.opens), runs: Number(r.runs),
        lastRunAt: r.last_run_at, solutionViewedAt: r.solution_viewed_at, submits: Number(r.submits), lastSubmitAt: r.last_submit_at }])),
      place: place ? { hash: place.last_hash, questionId: place.last_question_id, updatedAt: place.updated_at } : null,
      solved: solved.map(r => r.question_id),
      solvedAt: Object.fromEntries(solved.map(r => [r.question_id, r.solved_at])),
      drafts: Object.fromEntries(drafts.map(r => [r.question_id, r.sql_text])),
      topics: Object.fromEntries(topics.map(r => [r.slug, { openedAt: r.opened_at, readAt: r.read_at, lastSection: r.last_section }])),
    });
  });

  // a topic was opened (and, while reading, which section the reader is at)
  A.post('/api/topics/:slug/visit', async (req, res) => {
    if (!validTopic(req.params.slug)) return res.status(404).json({ error: 'Unknown topic' });
    const section = /^sec-\d{1,3}$/.test(String(req.body.section || '')) ? req.body.section : null;
    await pool.query(
      `INSERT INTO ${APP_DB}.topic_progress (user_id, slug, last_section) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE last_section = COALESCE(VALUES(last_section), last_section)`, [req.user.user_id, req.params.slug, section]);
    logActivity(req, section ? 'topic_section' : 'topic_open', { topic_slug: req.params.slug, detail: section });
    res.json({ ok: true });
  });
  // the notes were read to the end (read: true), or the learner wants them unmarked (read: false)
  A.post('/api/topics/:slug/read', async (req, res) => {
    if (!validTopic(req.params.slug)) return res.status(404).json({ error: 'Unknown topic' });
    const read = req.body.read !== false;
    await pool.query(
      `INSERT INTO ${APP_DB}.topic_progress (user_id, slug, read_at) VALUES (?, ?, IF(?, NOW(), NULL))
       ON DUPLICATE KEY UPDATE read_at = IF(?, COALESCE(read_at, NOW()), NULL)`, [req.user.user_id, req.params.slug, read, read]);
    logActivity(req, read ? 'topic_read' : 'topic_unread', { topic_slug: req.params.slug });
    const [[row]] = await pool.query(`SELECT read_at FROM ${APP_DB}.topic_progress WHERE user_id = ? AND slug = ?`, [req.user.user_id, req.params.slug]);
    res.json({ ok: true, readAt: row.read_at });
  });

  // ---------- question activity: opened / run / solution shown ----------
  async function noteQuestion(userId, id, what) {
    if (!userId || !validQ(id)) return;
    const set = { open: 'opens = opens + 1, last_opened_at = NOW()',
                  run: 'runs = runs + 1, last_run_at = NOW()',
                  solution: 'solution_viewed_at = COALESCE(solution_viewed_at, NOW())' }[what];
    await pool.query(
      `INSERT INTO ${APP_DB}.question_progress (user_id, question_id, opens, runs, last_run_at, solution_viewed_at)
       VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE ${set}`,
      [userId, id, what === 'open' ? 1 : 0, what === 'run' ? 1 : 0, what === 'run' ? new Date() : null, what === 'solution' ? new Date() : null]);
    if (what === 'open') {
      await pool.query(
        `INSERT INTO ${APP_DB}.user_state (user_id, last_question_id, last_hash) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE last_question_id = VALUES(last_question_id), last_hash = VALUES(last_hash)`, [userId, id, '#' + id]);
    }
  }
  A.post('/api/questions/:id/opened', async (req, res) => {
    if (!validQ(req.params.id)) return res.status(404).json({ error: 'Unknown question' });
    await noteQuestion(req.user.user_id, req.params.id, 'open');
    logActivity(req, 'question_open', { question_id: req.params.id });
    res.json({ ok: true });
  });
  // the screen the learner is on (#home, #learn/cte, #company-practice ...), so another computer can continue there
  A.put('/api/me/place', async (req, res) => {
    const hash = String(req.body.hash || '');
    if (!/^#[A-Za-z0-9_\-\/]{1,100}$/.test(hash)) return res.status(400).json({ error: 'Bad place' });
    await pool.query(
      `INSERT INTO ${APP_DB}.user_state (user_id, last_hash) VALUES (?, ?) ON DUPLICATE KEY UPDATE last_hash = VALUES(last_hash)`,
      [req.user.user_id, hash]);
    logActivity(req, 'screen', { detail: hash });
    res.json({ ok: true });
  });

  A.put('/api/drafts/:id', async (req, res) => {
    const id = req.params.id;
    if (!validQ(id) && id !== 'playground') return res.status(404).json({ error: 'Unknown question' });
    const text = String(req.body.sql || '').slice(0, 200000);
    await pool.query(
      `INSERT INTO ${APP_DB}.drafts (user_id, question_id, sql_text) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE sql_text = VALUES(sql_text)`, [req.user.user_id, id, text]);
    res.json({ ok: true });
  });

  // progress saved in this browser before accounts existed: move it into the account once
  A.post('/api/progress/import', async (req, res) => {
    const solved = (Array.isArray(req.body.solved) ? req.body.solved : []).filter(validQ).slice(0, 1000);
    const drafts = Object.entries(req.body.drafts || {}).filter(([k, v]) => (validQ(k) || k === 'playground') && typeof v === 'string').slice(0, 1000);
    for (const id of solved) {
      await pool.query(`INSERT IGNORE INTO ${APP_DB}.solved (user_id, question_id) VALUES (?, ?)`, [req.user.user_id, id]);
    }
    for (const [id, text] of drafts) {
      await pool.query(`INSERT IGNORE INTO ${APP_DB}.drafts (user_id, question_id, sql_text) VALUES (?, ?, ?)`,
        [req.user.user_id, id, text.slice(0, 200000)]);
    }
    res.json({ ok: true, solved: solved.length, drafts: drafts.length });
  });

  A.get('/api/me/stats', async (req, res) => {
    const uid = req.user.user_id;
    const [[totals]] = await pool.query(
      `SELECT COUNT(*) AS submissions, COALESCE(SUM(passed), 0) AS passed, COUNT(DISTINCT question_id) AS tried
       FROM ${APP_DB}.submissions WHERE user_id = ?`, [uid]);
    const [recent] = await pool.query(
      `SELECT question_id, passed, row_count, elapsed_ms, message, submitted_at
       FROM ${APP_DB}.submissions WHERE user_id = ? ORDER BY submission_id DESC LIMIT 25`, [uid]);
    const [days] = await pool.query(
      `SELECT DATE(solved_at) AS day, COUNT(*) AS solved FROM ${APP_DB}.solved
       WHERE user_id = ? GROUP BY DATE(solved_at) ORDER BY day DESC LIMIT 30`, [uid]);
    res.json({ totals, recent, days });
  });

  // called by /api/check after grading
  async function recordSubmission(user, q, sql, verdict, result) {
    if (!user) return;
    await pool.query(
      `INSERT INTO ${APP_DB}.submissions (user_id, question_id, sql_text, passed, row_count, elapsed_ms, message)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [user.user_id, q.id, sql.slice(0, 200000), verdict.pass ? 1 : 0, result ? result.rowCount : null,
       result ? result.elapsedMs : null, (verdict.messages || []).join(' ').slice(0, 300) || null]);
    if (verdict.pass) {
      await pool.query(`INSERT IGNORE INTO ${APP_DB}.solved (user_id, question_id) VALUES (?, ?)`, [user.user_id, q.id]);
    }
  }
  return { recordSubmission, noteQuestion, logActivity };
}

module.exports = { APP_DB, ensureSchema, ensureDefaultUser, quickLoginEnabled, mount, hashPassword, verifyPassword, googleEnabled };
