'use strict';

const { getPool } = require('../lib/db');
const { send, isAuthorized } = require('../lib/http');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return send(res, 405, { error: 'Method not allowed.' });
  }

  if (!process.env.ADMIN_API_KEY) {
    console.error('ADMIN_API_KEY is not configured.');

    return send(res, 503, {
      error: 'Organizer access is not configured.'
    });
  }

  if (!isAuthorized(req)) {
    return send(res, 401, {
      error: 'Invalid organizer key.'
    });
  }

  try {
    const result = await getPool().query(`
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
    console.error('Registration list failed:', error.code || error.message);

    return send(res, 500, {
      error: 'Could not load registrations.'
    });
  }
};
