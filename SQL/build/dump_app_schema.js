// Writes SQL/06_app_database.sql: the design of the app's own database (APP_DB, default sqllab_app),
// where accounts, sessions, progress and the question catalog live. Tables and views only, never rows:
// the rows are people's accounts and progress, and the questions table is refilled by the app at every start.
//
// The app creates and upgrades this database itself on start (backend/auth/accounts.js and
// backend/question-catalog.js); this file is the same design as plain SQL, so the SQL folder holds
// every database the platform uses. It is read from the live database, so it always matches it.
//
// Run from the app folder after changing those files and starting the app once:
//   node ..\SQL\build\dump_app_schema.js
const path = require('path'), fs = require('fs');
const APP = path.join(__dirname, '..', '..', 'app');
const { APP_DB } = require(path.join(APP, 'backend', 'config.js'));      // also loads .env
const { dbOptions } = require(path.join(APP, 'backend', 'db-options.js')); // same login and TLS as the app
const mysql = require(path.join(APP, 'node_modules', 'mysql2', 'promise'));
const OUT = path.join(__dirname, '..', '06_app_database.sql');

(async () => {
  const c = await mysql.createConnection(dbOptions());
  const [objs] = await c.query(
    `SELECT table_name AS name, table_type AS type FROM information_schema.tables WHERE table_schema = ? ORDER BY table_type, table_name`, [APP_DB]);
  if (!objs.length) throw new Error(`database ${APP_DB} not found or empty: start the app once first`);
  const id = n => mysql.escapeId(n);
  const parts = [];
  for (const o of objs.filter(o => o.type === 'BASE TABLE')) {
    const [[row]] = await c.query(`SHOW CREATE TABLE ${id(APP_DB)}.${id(o.name)}`);
    parts.push(row['Create Table']
      .replace(/^CREATE TABLE/, 'CREATE TABLE IF NOT EXISTS')
      .replace(/ AUTO_INCREMENT=\d+/, '') + ';');           // the next id is data, not design
  }
  const views = [];
  for (const o of objs.filter(o => o.type === 'VIEW')) {
    const [[row]] = await c.query(`SHOW CREATE VIEW ${id(APP_DB)}.${id(o.name)}`);
    views.push({ name: o.name, sql: row['Create View']
      .replace(/^CREATE .*? VIEW/, 'CREATE OR REPLACE VIEW')  // drop ALGORITHM / DEFINER / SQL SECURITY: they name a local user
      .replace(new RegExp('`' + APP_DB + '`\\.', 'g'), '') + ';' });
  }
  // a view that reads another view must come after it
  const uses = (a, b) => a.sql.split(' AS ').slice(1).join(' AS ').includes('`' + b.name + '`');
  while (views.length) {
    const i = views.findIndex(v => !views.some(w => w !== v && uses(v, w)));
    parts.push(views.splice(i < 0 ? 0 : i, 1)[0].sql);
  }
  await c.end();
  const tables = objs.filter(o => o.type === 'BASE TABLE').length, nViews = objs.length - tables;
  const sql = `/* =====================================================================
   SQL PRACTICE LAB - THE APP'S OWN DATABASE (${APP_DB})
   ---------------------------------------------------------------------
   Accounts, sign-in codes, sessions, progress, drafts, submissions,
   the activity log and the question catalog: ${tables} tables, ${nViews} views.

   Design only, no rows. The app creates and upgrades this database by
   itself on start (app/backend/auth/accounts.js, question-catalog.js),
   so you never have to run this file; it is here so the SQL folder holds
   every database the platform uses. Safe to run: it only creates what
   is missing and never deletes data.

   Generated from the live database by SQL/build/dump_app_schema.js.
   Do not edit by hand: change the app code, start the app, run the tool.
   ===================================================================== */

CREATE DATABASE IF NOT EXISTS ${id(APP_DB)} CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE ${id(APP_DB)};
SET @old_fk_checks = @@foreign_key_checks;
SET foreign_key_checks = 0;   -- the tables link to each other; this lets them be created in any order

${parts.join('\n\n')}

SET foreign_key_checks = @old_fk_checks;
`;
  fs.writeFileSync(OUT, sql.replace(/\r?\n/g, '\r\n'), 'utf8');
  console.log(`written ${path.relative(process.cwd(), OUT)}: ${tables} tables, ${nViews} views`);
})().catch(e => { console.error(e.message); process.exit(1); });
