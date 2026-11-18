/**
 * ==============================================================================
 * AUTOMATED DATABASE MIGRATION RUNNER
 * Applies database/schema.sql to PostgreSQL 16 + TimescaleDB + PostGIS
 * ==============================================================================
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

async function runMigration() {
  const dbUrl = process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/aquaharvest';
  console.log('==============================================================================');
  console.log(' AQUA-HARVEST DATABASE MIGRATION RUNNER');
  console.log(` Target DB: ${dbUrl}`);
  console.log('==============================================================================');

  const pool = new Pool({
    connectionString: dbUrl,
    connectionTimeoutMillis: 4000
  });

  try {
    const client = await pool.connect();
    console.log('[MIGRATION] Connected to PostgreSQL. Reading schema.sql...');

    const schemaPath = path.join(__dirname, 'schema.sql');
    const sql = fs.readFileSync(schemaPath, 'utf8');

    console.log('[MIGRATION] Executing 9 tables DDL, triggers and seed data...');
    await client.query(sql);
    client.release();

    console.log('[MIGRATION] SUCCESS! 9 Tables, Triggers & Seed data applied successfully.');
    process.exit(0);
  } catch (err) {
    console.error('[MIGRATION FAILED]', err.message);
    console.log('\nTip: Make sure PostgreSQL 16 is running (e.g. via docker-compose up -d) before migrating.');
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runMigration();
