'use strict';

const { Pool } = require('pg');

let pool;

function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not configured.');
  }

  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,

      /*
       * Keep the pool small for serverless deployments.
       * Use the connection string and TLS settings provided by
       * your approved PostgreSQL provider.
       */
      max: 2,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000
    });

    pool.on('error', error => {
      console.error('PostgreSQL pool error:', error.message);
    });
  }

  return pool;
}

module.exports = { getPool };
