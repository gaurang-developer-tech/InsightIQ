const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'bi_user',
  password: process.env.DB_PASSWORD || 'bi_password',
  database: process.env.DB_NAME || 'bi_dashboard',
  port: process.env.DB_PORT || 5432,
});

module.exports = {
  query: (text, params) => pool.query(text, params),
};
