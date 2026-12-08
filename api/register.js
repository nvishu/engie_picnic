'use strict';

const { getPool } = require('../lib/db');
const { send } = require('../lib/http');
const { validate } = require('../lib/validation');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { error: 'Method not allowed.' });
  }

  const contentType = String(
    req.headers['content-type'] || ''
  ).split(';')[0].trim().toLowerCase();

  if (contentType !== 'application/json') {
    return send(res, 415, {
      error: 'Content-Type must be application/json.'
    });
  }

  let body = req.body;

  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return send(res, 400, { error: 'Invalid JSON.' });
    }
  }

  if (Buffer.byteLength(JSON.stringify(body) || '', 'utf8') > 16384) {
    return send(res, 413, { error: 'Request is too large.' });
  }

  let registration;

  try {
    registration = validate(body);
  } catch (error) {
    return send(res, 400, {
      error: error.message,
      field: error.field || ''
    });
  }

  try {
    const result = await getPool().query(
      `
      INSERT INTO picnic_registrations (
        emp_id,
        full_name,
        mobile,
        gender,
        route,
        pickup,
        food,
        shift,
        travel_days
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      RETURNING created_at
      `,
      [
        registration.empId,
        registration.name,
        registration.mobile,
        registration.gender,
        registration.route,
        registration.pickup,
        registration.food,
        registration.shift,
        registration.days
      ]
    );

    return send(res, 201, {
      ok: true,
      message: 'Your registration is confirmed.',
      time: result.rows[0].created_at
    });
  } catch (error) {
    if (error.code === '23505') {
      return send(res, 409, {
        error: 'This Employee ID is already registered.',
        field: 'empId'
      });
    }

    console.error('Registration save failed:', error.code || error.message);

    return send(res, 500, {
      error: 'Could not save your registration. Please contact the organizer.'
    });
  }
};
