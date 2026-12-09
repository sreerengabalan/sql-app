// Sends sign-in codes by email.
//
// Mode (shown to the browser as `emailCodes` in /api/config):
//   'email'   - SMTP_* is set in ..\..\.env: the code is emailed to the learner. This is the normal mode.
//   'off'     - no SMTP_* yet: email sign-in is switched off and the login screen says so
//               (password sign-in still works). Run app\setup-email.bat to turn it on.
//   'console' - only when EMAIL_DEV_CONSOLE=true: codes are printed in the app window instead of
//               being sent. For testing the app without a mail account; never for real learners.
const nodemailer = require('nodemailer');
const CFG = require('../config');

const configured = Boolean(CFG.SMTP_HOST && CFG.MAIL_FROM);
const mode = configured ? 'email' : (process.env.EMAIL_DEV_CONSOLE === 'true' ? 'console' : 'off');

function makeTransport(o) {
  return nodemailer.createTransport({
    host: o.host,
    port: o.port,
    secure: o.secure,
    requireTLS: !o.secure,               // never send the password or the code unencrypted
    auth: o.user ? { user: o.user, pass: o.pass } : undefined,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
}
const transport = configured ? makeTransport({ host: CFG.SMTP_HOST, port: CFG.SMTP_PORT, secure: CFG.SMTP_SECURE, user: CFG.SMTP_USER, pass: CFG.SMTP_PASS }) : null;

const WHY = { signin: 'sign in to', link: 'confirm this email address for', test: 'test the email settings of' };

function message(to, code, purpose, from = CFG.MAIL_FROM) {
  const why = WHY[purpose] || 'use';
  const subject = purpose === 'test' ? `${CFG.APP_NAME}: email is working` : `${code} is your ${CFG.APP_NAME} code`;
  const text = purpose === 'test'
    ? `This is a test from ${CFG.APP_NAME}. Email sign-in codes will be sent from this address.`
    : `Your code to ${why} ${CFG.APP_NAME}:\n\n    ${code}\n\nIt works for ${CFG.CODE_MINUTES} minutes. Type it on the sign-in screen.\nIf you did not ask for it, you can ignore this email: nobody can sign in without the code.`;
  const html = `<!DOCTYPE html><html><body style="margin:0;background:#f6f7f9;padding:24px 0">
  <div style="max-width:460px;margin:0 auto;background:#ffffff;border:1px solid #e3e6eb;border-radius:14px;overflow:hidden;font-family:Segoe UI,Arial,sans-serif;color:#1d2330">
    <div style="background:#24324f;color:#ffffff;padding:16px 24px;font-size:16px;font-weight:600">${CFG.APP_NAME}</div>
    <div style="padding:24px">
      ${purpose === 'test'
        ? `<p style="font-size:15px;margin:0 0 8px">Email is working.</p><p style="color:#6b7280;margin:0">Sign-in codes will be sent from this address.</p>`
        : `<p style="font-size:15px;margin:0 0 6px">Your code to ${why} <b>${CFG.APP_NAME}</b>:</p>
      <p style="font-size:32px;font-weight:700;letter-spacing:8px;margin:18px 0;color:#2f6fde">${code}</p>
      <p style="color:#6b7280;font-size:13px;margin:0">It works for ${CFG.CODE_MINUTES} minutes. Type it on the sign-in screen.<br>
      If you did not ask for it, you can ignore this email: nobody can sign in without the code.</p>`}
    </div>
  </div></body></html>`;
  return { from, to, subject, text, html };
}

async function sendCode(to, code, purpose) {
  if (mode === 'console') {
    console.log(`\n  [EMAIL_DEV_CONSOLE] Code for ${to}: ${code}   (valid ${CFG.CODE_MINUTES} min)\n`);
    return { mode };
  }
  if (mode === 'off') throw Object.assign(new Error('Email is not set up'), { code: 'EMAIL_OFF' });
  await transport.sendMail(message(to, code, purpose));
  return { mode };
}

// check the SMTP login once at start-up, so a typo in .env shows up in the window right away
async function verify() {
  if (mode === 'off') return 'Email: not set up, so email sign-in is off (passwords still work). To turn it on, run setup-email.bat.';
  if (mode === 'console') return 'Email: EMAIL_DEV_CONSOLE=true, codes are printed in this window (testing only).';
  try { await transport.verify(); return `Email: sending sign-in codes from ${CFG.MAIL_FROM} via ${CFG.SMTP_HOST}.`; }
  catch (err) { return `Email: could NOT log in to ${CFG.SMTP_HOST} (${err.message}). Run setup-email.bat again.`; }
}

module.exports = { mode, enabled: mode !== 'off', sendCode, verify, makeTransport, message };
