require('dotenv').config({ path: '.env' });
const { Client } = require('pg');

async function test(name, url) {
  const client = new Client({ connectionString: url });
  try {
    await client.connect();
    const res = await client.query('SELECT version()');
    console.log(`${name}: SUCCESS`);
    console.log(`Server version: ${res.rows[0].version}`);
  } catch (e) {
    console.log(`${name}: FAILURE`);
    console.log(`Error: ${e.message}`);
  } finally {
    await client.end().catch(()=>{});
  }
}

(async () => {
  console.log('--- Testing DATABASE_URL ---');
  await test('DATABASE_URL', process.env.DATABASE_URL);
  console.log('--- Testing DIRECT_URL ---');
  await test('DIRECT_URL', process.env.DIRECT_URL);
})();
