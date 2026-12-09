// Shows one user's activity log in the console (admin use).
// Usage: user-log.bat <email or username> [days, default 7]      or with no name: the latest 50 actions of everybody
require('../config');
const mysql = require('mysql2/promise');
const { dbOptions } = require('../db-options');
const { APP_DB } = require('../auth/accounts');

(async () => {
  const who = process.argv[2], days = Number(process.argv[3]) || 7;
  const c = await mysql.createConnection(dbOptions({ dateStrings: true }));
  try {
    let where = '1 = 1', args = [];
    if (who) {
      const [u] = await c.query(`SELECT user_id, email, username, display_name FROM ${APP_DB}.users WHERE email = ? OR username = ?`, [who, who]);
      if (!u.length) { console.log(`No user "${who}".`); return; }
      console.log(`Activity of ${u[0].display_name} (${u[0].email || u[0].username}), last ${days} day(s):\n`);
      where = 'user_id = ? AND happened_at >= NOW() - INTERVAL ? DAY'; args = [u[0].user_id, days];
    } else console.log('Latest 50 actions of all users:\n');
    const [rows] = await c.query(
      `SELECT happened_at, display_name, action, question_id, topic_slug, db_name, outcome, row_count, elapsed_ms, detail, sql_text
       FROM ${APP_DB}.v_activity WHERE ${where} ORDER BY log_id DESC LIMIT ${who ? 1000 : 50}`, args);
    for (const r of rows.reverse()) {
      const what = [r.question_id, r.topic_slug, r.db_name && 'on ' + r.db_name, r.outcome,
        r.row_count != null && r.row_count + ' rows', r.elapsed_ms != null && r.elapsed_ms + ' ms', r.detail].filter(Boolean).join(' | ');
      console.log(`${r.happened_at.slice(0, 19)}  ${who ? '' : (r.display_name || '?').padEnd(14)}${r.action.padEnd(15)}${what}`);
      if (r.sql_text) console.log('                     ' + r.sql_text.replace(/\s+/g, ' ').slice(0, 150));
    }
    if (!rows.length) console.log('Nothing logged.');
  } finally { await c.end(); }
})().catch(err => { console.error(err.message); process.exit(1); });
