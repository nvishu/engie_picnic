'use strict';

const crypto = require('crypto');

function send(res, status, payload) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  return res.status(status).json(payload);
}

function isAuthorized(req) {
  const expected = process.env.ADMIN_API_KEY;

  if (!expected) return false;

  const authorization = String(req.headers.authorization || '');

  if (!authorization.startsWith('Bearer ')) return false;

  const supplied = authorization.slice(7);

  if (!supplied || supplied.length > 4096) return false;

  const hash = value =>
    crypto.createHash('sha256').update(value).digest();

  return crypto.timingSafeEqual(hash(expected), hash(supplied));
}

module.exports = { send, isAuthorized };
