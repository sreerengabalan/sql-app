// All settings in one place. Each one can be changed in ..\.env; the value after || is the default.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

const env = process.env;
const num = (v, d) => (v !== undefined && v !== '' && !isNaN(Number(v)) ? Number(v) : d);
const list = (v, d) => (v ? String(v).split(',').map(s => s.trim()).filter(Boolean) : d);

const LEARNING_DB = env.LEARNING_DB || 'shop';                                 // small database for My Learning
const REAL_WORLD_DBS = list(env.REAL_WORLD_DBS, ['retail', 'hr', 'finance']);  // big databases for the final stage

module.exports = {
  APP_NAME: env.APP_NAME || 'SQL Practice Lab',
  VERSION: require('../package.json').version,
  HOST: env.APP_HOST || '127.0.0.1',                 // 127.0.0.1 = only this computer can open the app
  PORT: num(env.APP_PORT, 3000),
  APP_DB: env.APP_DB || 'sqllab_app',                // accounts and progress
  LEARNING_DB,
  REAL_WORLD_DBS,
  PRACTICE_DBS: [LEARNING_DB, ...REAL_WORLD_DBS],    // the only databases learners can query
  MAX_ROWS_RETURNED: num(env.MAX_ROWS_RETURNED, 500),
  QUERY_TIMEOUT_MS: num(env.QUERY_TIMEOUT_SECONDS, 120) * 1000,
  SESSION_DAYS: num(env.SESSION_DAYS, 30),
  LOGIN_MAX_FAILURES: num(env.LOGIN_MAX_FAILURES, 8),
  LOGIN_LOCK_MINUTES: num(env.LOGIN_LOCK_MINUTES, 15),
  MIN_PASSWORD_LENGTH: num(env.MIN_PASSWORD_LENGTH, 8),

  // Address the browser uses for the app. Google sends you back to PUBLIC_URL/api/auth/google/callback.
  PUBLIC_URL: (env.PUBLIC_URL || `http://localhost:${num(env.APP_PORT, 3000)}`).replace(/\/+$/, ''),

  // Sign-in codes sent by email. Without SMTP_HOST the code is printed in the app's window instead.
  SMTP_HOST: env.SMTP_HOST || '',
  SMTP_PORT: num(env.SMTP_PORT, 587),
  SMTP_SECURE: env.SMTP_SECURE === 'true',           // true for port 465; 587 upgrades to TLS by itself
  SMTP_USER: env.SMTP_USER || '',
  SMTP_PASS: env.SMTP_PASS || '',
  MAIL_FROM: env.MAIL_FROM || env.SMTP_USER || '',
  CODE_MINUTES: num(env.CODE_MINUTES, 10),           // a code works this long
  CODE_MAX_TRIES: num(env.CODE_MAX_TRIES, 5),        // wrong guesses before a code stops working
  CODE_RESEND_SECONDS: num(env.CODE_RESEND_SECONDS, 60),
  CODES_PER_HOUR: num(env.CODES_PER_HOUR, 6),        // per email address

  // Default account for building and checking the app: created (or updated) at every start.
  // Leave DEFAULT_USER_PASSWORD empty to switch it off.
  DEFAULT_USER_EMAIL: (env.DEFAULT_USER_EMAIL || '').trim().toLowerCase(),
  DEFAULT_USER_NAME: env.DEFAULT_USER_NAME || 'Learner',
  DEFAULT_USER_PASSWORD: env.DEFAULT_USER_PASSWORD || '',
  // TESTING ONLY: a "Quick login" button that signs in as the default account with one click.
  // Set DEV_QUICK_LOGIN=false (or delete it) in .env to remove it.
  DEV_QUICK_LOGIN: env.DEV_QUICK_LOGIN === 'true',
  // activity log rows older than this many days are deleted at start (0 = keep everything)
  LOG_KEEP_DAYS: env.LOG_KEEP_DAYS === undefined ? 365 : Number(env.LOG_KEEP_DAYS) || 0,

  // "Continue with Google". Leave empty to hide the button.
  GOOGLE_CLIENT_ID: env.GOOGLE_CLIENT_ID || '',
  GOOGLE_CLIENT_SECRET: env.GOOGLE_CLIENT_SECRET || '',
  GOOGLE_TOKEN_URL: env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token',
};
