// MySQL 8 logs in with caching_sha2_password. When the server's login cache is cold
// (after a MySQL restart) the password must travel over TLS, or mysql2 refuses to log in.
// MySQL 8 turns TLS on by default with a self-signed certificate, so on this machine we
// encrypt without checking the certificate. For a remote server, set DB_SSL_CA to its CA file.
const fs = require('fs');

function tlsOptions() {
  if (process.env.DB_SSL === 'off') return undefined;
  if (process.env.DB_SSL_CA) return { ca: fs.readFileSync(process.env.DB_SSL_CA) };
  return { rejectUnauthorized: false };
}

function dbOptions(extra = {}) {
  return {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ssl: tlsOptions(),
    ...extra,
  };
}

module.exports = { dbOptions };
