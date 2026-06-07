const { Client } = require('pg');

async function test(name, connStr) {
  console.log(`\n--- Testing ${name} ---`);
  console.log(`URL: ${connStr.replace(/:(.*)@/, ':***@')}`);
  const client = new Client({ connectionString: connStr });
  try {
    await client.connect();
    console.log('[SUCCESS] Connected');
    const res = await client.query('SELECT NOW() as now, current_database() as db, version() as ver');
    console.log('Result:', res.rows[0]);
    await client.end();
  } catch (e) {
    console.error('[FAILURE]', e.message);
  }
}

async function run() {
  const dbUrl = process.env.DATABASE_URL;
  const directUrl = process.env.DIRECT_URL;
  await test('DATABASE_URL', dbUrl);
  await test('DIRECT_URL', directUrl);
}
run();
