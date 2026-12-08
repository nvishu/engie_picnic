'use strict';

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

function invalid(field, message) {
  const error = new Error(message);
  error.field = field;
  throw error;
}

function validate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    invalid('', 'Invalid registration data.');
  }

  const result = {};

  for (const field of FIELDS) {
    if (typeof input[field] !== 'string') {
      invalid(field, 'Please complete this field.');
    }

    const value = input[field].trim();

    if (!value) {
      invalid(field, 'Please complete this field.');
    }

    if (value.length > 120) {
      invalid(field, 'Use 120 characters or fewer.');
    }

    if (/[\u0000-\u001f\u007f]/.test(value)) {
      invalid(field, 'Control characters are not allowed.');
    }

    if (/^[=+\-@]/.test(value)) {
      invalid(field, 'This field starts with an unsupported character.');
    }

    result[field] = value;
  }

  if (!/^[6-9]\d{9}$/.test(result.mobile)) {
    invalid('mobile', 'Enter a valid 10-digit Indian mobile number.');
  }

  const selections = {
    gender: CONFIG.gender,
    route: CONFIG.routes,
    food: CONFIG.food,
    shift: CONFIG.extra1.options,
    days: CONFIG.extra2.options
  };

  for (const [field, options] of Object.entries(selections)) {
    if (!options.includes(result[field])) {
      invalid(field, 'Please select a valid option.');
    }
  }

  const pickups = CONFIG.pickupsByRoute[result.route] || [];

  if (!pickups.includes(result.pickup)) {
    invalid('pickup', 'Choose a pickup point on your selected route.');
  }

  return result;
}

module.exports = { validate };
