'use strict';

// All configuration comes from environment variables (12-factor).
// Secrets are NEVER hard-coded or committed: they are injected at runtime.
function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function load() {
  return {
    port: parseInt(process.env.PORT || '3000', 10),
    apiKey: required('API_KEY'),
    db: {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '3306', 10),
      user: required('DB_USER'),
      password: required('DB_PASSWORD'),
      database: required('DB_NAME'),
    },
  };
}

module.exports = { load };
