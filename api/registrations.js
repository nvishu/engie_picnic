'use strict';

const crypto = require('crypto');
const { getPool } = require('../lib/db');

function send(res, status, payload) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(status).json(payload);
}

function isAuthorized(req) {
  const configuredKey = process.env.ADMIN_API_KEY;

  if (!configuredKey) {
    return false;
  }

  const authorization = String(req.headers.authorization || '');
  const prefix = 'Bearer ';

  if (!authorization.startsWith(prefix)) {
    return false;
  }

  const suppliedKey = authorization.slice(prefix.length);

  /*
   * Hash both inputs to fixed-length buffers before comparison.
   */
  const expectedHash = crypto
    .createHash('sha256')
    .update(configuredKey)
    .digest();

  const suppliedHash = crypto
    .createHash('sha256')
    .update(suppliedKey)
    .digest();

  return crypto.timingSafeEqual(expectedHash, suppliedHash);
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return send(res, 405, { error: 'Method not allowed.' });
  }

  if (!process.env.ADMIN_API_KEY) {
    console.error('ADMIN_API_KEY is not configured.');

    return send(res, 500, {
      error: 'Organizer access is not configured.'
    });
  }

  if (!isAuthorized(req)) {
    return send(res, 401, {
      error: 'Invalid organizer key.'
    });
  }

  try {
    const pool = getPool();

    const result = await pool.query(`
      SELECT
        created_at AS time,
        emp_id AS "empId",
        full_name AS name,
        mobile,
        gender,
        route,
        pickup,
        food,
        shift,
        travel_days AS days
      FROM picnic_registrations
      ORDER BY created_at DESC, id DESC
    `);

    return send(res, 200, result.rows);
  } catch (error) {
    console.error('Registrations database error:', error);

    return send(res, 500, {
      error: 'Could not load registrations.'
    });
  }
};
