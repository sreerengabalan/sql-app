// Turns on email sign-in codes: asks for the mail account that sends them, checks the login,
// sends a test email, and saves the settings in Learning\.env. Run it with app\setup-email.bat.
// Your password is typed here, in your own window, and is only written to your .env file.
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const ENV_FILE = process.env.SETUP_ENV_FILE || path.join(__dirname, '..', '..', '..', '.env');
const KEYS = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM'];

const SERVICES = {
  1: { name: 'Gmail', host: 'smtp.gmail.com', port: 587, secure: false, appPassword: true,
       help: 'Gmail needs an APP PASSWORD (not your normal password):\n' +
             '  1. Turn on 2-Step Verification for this Google account.\n' +
             '  2. Open https://myaccount.google.com/apppasswords , create one (name it e.g. "SQL Lab").\n' +
             '  3. Copy the 16 letters it shows and paste them below.' },
  2: { name: 'Outlook / Microsoft 365', host: 'smtp.office365.com', port: 587, secure: false,
       help: 'Use the account\'s password, or an app password if it has 2-step verification.\n' +
             'Note: some Microsoft accounts have sending by SMTP switched off; if the check fails, use Gmail.' },
  3: { name: 'Other mail service', host: null },
};

// ---------- asking questions (the password is not shown while you type) ----------
const { Writable } = require('stream');
const screen = new Writable({ write(chunk, enc, cb) { if (!this.muted) process.stdout.write(chunk, enc); cb(); } });
const tty = !!process.stdin.isTTY;
const NL = String.fromCharCode(10);
const rl = readline.createInterface({ input: process.stdin, output: screen, terminal: tty });
const lines = [];   // when answers are piped in (tests), they arrive as lines
let waiting = null;
if (!tty) rl.on('line', l => { if (waiting) { const w = waiting; waiting = null; w(l); } else lines.push(l); });
const nextLine = () => lines.length ? Promise.resolve(lines.shift()) : new Promise(r => { waiting = r; });
async function ask(q, def) {
  const prompt = q + (def ? ` [${def}]` : '') + ': ';
  const a = tty ? await new Promise(r => rl.question(prompt, r)) : (process.stdout.write(prompt), await nextLine());
  if (!tty) process.stdout.write(NL);
  return a.trim() || def || '';
}
async function askHidden(q) {
  process.stdout.write(q + ': ');
  if (!tty) { const a = await nextLine(); process.stdout.write(NL); return a; }
  screen.muted = true;   // nothing you type is echoed
  const a = await new Promise(r => rl.question('', r));
  screen.muted = false;
  process.stdout.write('(hidden)' + NL);
  return a;
}

// ---------- writing .env (other settings are kept as they are) ----------
const quote = v => /[\s#"'<>]/.test(v) ? '"' + String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"' : String(v);
function saveEnv(values) {
  const old = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/) : [];
  const keyRe = new RegExp('^\\s*#?\\s*(' + KEYS.join('|') + ')\\s*=');
  const kept = old.filter(l => !keyRe.test(l) && !/^# --- Sign-in codes by email/.test(l));
  while (kept.length && kept[kept.length - 1].trim() === '') kept.pop();
  const block = ['', '# --- Sign-in codes by email (written by setup-email.bat; run it again to change)',
    ...KEYS.filter(k => values[k] !== undefined).map(k => `${k}=${quote(values[k])}`), ''];
  fs.writeFileSync(ENV_FILE, kept.concat(block).join('\n'));
}

(async () => {
  console.log('\n  SQL Practice Lab: email setup');
  console.log('  ------------------------------');
  console.log('  Learners get a 6-digit code by email to sign up, sign in, or confirm their address.');
  console.log('  The codes are sent from a mail account you own. Which one?\n');
  Object.entries(SERVICES).forEach(([k, s]) => console.log(`    ${k}) ${s.name}`));
  console.log('');
  let choice = await ask('  Choose 1, 2 or 3', '1');
  const svc = SERVICES[choice] || SERVICES[1];
  let host = svc.host, port = svc.port, secure = svc.secure;
  if (!host) {
    host = await ask('  SMTP server (e.g. smtp.example.com)');
    port = Number(await ask('  Port', '587')) || 587;
    secure = port === 465;
  }
  const user = await ask('  Email address that sends the codes');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user)) { console.log('\n  That is not an email address. Nothing was changed.\n'); process.exit(1); }
  if (svc.help) console.log('\n  ' + svc.help.split('\n').join('\n  ') + '\n');
  let pass = await askHidden(svc.appPassword ? '  App password (hidden while you type)' : '  Password (hidden while you type)');
  if (svc.appPassword) pass = pass.replace(/\s+/g, '');   // Google shows it as 4 groups of 4
  if (!pass) { console.log('\n  No password given. Nothing was changed.\n'); process.exit(1); }
  const senderName = await ask('  Name shown as the sender', 'SQL Practice Lab');
  const testTo = await ask('  Send a test email to', user);

  // check before saving anything
  const { makeTransport, message } = require('../auth/mailer');
  const from = `${senderName.replace(/["<>]/g, '')} <${user}>`;
  const t = makeTransport({ host, port, secure, user, pass });
  process.stdout.write(`\n  Logging in to ${host}... `);
  try { await t.verify(); console.log('ok'); }
  catch (err) {
    console.log('FAILED');
    console.log(`  ${err.message}`);
    console.log(svc.appPassword ? '  Check the address, and that you pasted an APP password (16 letters), not your normal password.' : '  Check the server, port, address and password.');
    console.log('  Nothing was changed. Run setup-email.bat again to retry.\n');
    process.exit(1);
  }
  process.stdout.write(`  Sending a test email to ${testTo}... `);
  try { await t.sendMail(message(testTo, '', 'test', from)); console.log('sent'); }
  catch (err) { console.log('FAILED'); console.log(`  ${err.message}\n  Nothing was changed.\n`); process.exit(1); }

  saveEnv({ SMTP_HOST: host, SMTP_PORT: port, SMTP_SECURE: secure ? 'true' : 'false', SMTP_USER: user, SMTP_PASS: pass, MAIL_FROM: from });
  console.log(`\n  Saved in ${ENV_FILE}`);
  console.log(`  Check the inbox of ${testTo} (and the spam folder) for "email is working".`);
  console.log('  Then restart the app (stop.bat, then start.bat): learners will get their codes by email.\n');
  rl.close();
  process.exit(0);
})().catch(err => { console.error('\n  Setup failed:', err.message, '\n'); process.exit(1); });
