'use strict';

const { getPool } = require('../lib/db');
const CONFIG = require('../public/js/config');

const FIELDS = [
  'empId',
  'name',
  'mobile',
  'gender',
  'route',
  'pickup',
  'food',
  'shift',
  'days'
];

function send(res, status, payload) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(status).json(payload);
}

function validate(input) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input)
  ) {
    throw new Error('Invalid registration data.');
  }

  const result = {};

  for (const field of FIELDS) {
    if (typeof input[field] !== 'string') {
      throw new Error('Please fill in every field.');
    }

    const value = input[field]
      .replace(/[\r\n]+/g, ' ')
      .trim();

    if (!value) {
      throw new Error('Please fill in every field.');
    }

    if (value.length > 120) {
      throw new Error('Each field must contain 120 characters or fewer.');
    }

    /*
     * Avoid spreadsheet formulas in newly submitted values.
     * CSV export also applies its own protection.
     */
    if (/^[=+\-@]/.test(value)) {
      throw new Error(
        `The ${field} field starts with an unsupported character.`
      );
    }

    result[field] = value;
  }

  if (!/^[6-9]\d{9}$/.test(result.mobile)) {
    throw new Error('Enter a valid 10-digit mobile number.');
  }

  if (!CONFIG.gender.includes(result.gender)) {
    throw new Error('Select a valid gender option.');
  }

  if (!CONFIG.routes.includes(result.route)) {
    throw new Error('Select a valid route.');
  }

  const allowedPickups = CONFIG.pickupsByRoute[result.route] || [];

  if (!allowedPickups.includes(result.pickup)) {
    throw new Error(
      'The pickup location does not match the selected route.'
    );
  }

  if (!CONFIG.food.includes(result.food)) {
    throw new Error('Select a valid food preference.');
  }

  if (!CONFIG.extra1.options.includes(result.shift)) {
    throw new Error(`Select a valid ${CONFIG.extra1.label}.`);
  }

  if (!CONFIG.extra2.options.includes(result.days)) {
    throw new Error(`Select a valid ${CONFIG.extra2.label}.`);
  }

  return result;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { error: 'Method not allowed.' });
  }

  const contentType = String(req.headers['content-type'] || '');

  if (!contentType.toLowerCase().startsWith('application/json')) {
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

  let registration;

  try {
    registration = validate(body);
  } catch (error) {
    return send(res, 400, { error: error.message });
  }

  try {
    const pool = getPool();

    await pool.query(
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
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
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
      message: 'Registration saved successfully.'
    });
  } catch (error) {
    if (error.code === '23505') {
      return send(res, 409, {
        error: 'This Employee ID is already registered.'
      });
    }

    console.error('Registration database error:', error);

    return send(res, 500, {
      error: 'Could not save your registration. Contact the organizer.'
    });
  }
};
