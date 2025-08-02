const { Client } = require('pg');
require('dotenv').config();

async function dropDatabase() {
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    user: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    database: process.env.DB_DATABASE || 'mveb_db',
  });

  try {
    console.log('🔌 Connecting to database...');
    await client.connect();
    console.log('✅ Connected to database successfully');

    // Disable foreign key checks temporarily
    console.log('🔧 Disabling foreign key checks...');
    await client.query('SET session_replication_role = replica;');

    // Get all tables in the database
    console.log('📋 Getting list of tables...');
    const tablesResult = await client.query(`
      SELECT tablename 
      FROM pg_tables 
      WHERE schemaname = 'public' 
      AND tablename NOT LIKE 'pg_%' 
      AND tablename NOT LIKE 'sql_%'
      ORDER BY tablename;
    `);

    const tables = tablesResult.rows.map(row => row.tablename);
    console.log(`📊 Found ${tables.length} tables:`, tables);

    if (tables.length === 0) {
      console.log('ℹ️  No tables found to drop');
      return;
    }

    // Drop all tables
    console.log('🗑️  Dropping all tables...');
    for (const table of tables) {
      try {
        await client.query(`DROP TABLE IF EXISTS "${table}" CASCADE;`);
        console.log(`✅ Dropped table: ${table}`);
      } catch (error) {
        console.error(`❌ Error dropping table ${table}:`, error.message);
      }
    }

    // Drop custom types
    console.log('🗑️  Dropping custom types...');
    const typesToDrop = ['user_role', 'event_status', 'booking_status'];
    
    for (const type of typesToDrop) {
      try {
        await client.query(`DROP TYPE IF EXISTS "${type}" CASCADE;`);
        console.log(`✅ Dropped type: ${type}`);
      } catch (error) {
        console.log(`ℹ️  Type ${type} not found or already dropped`);
      }
    }

    // Drop functions
    console.log('🗑️  Dropping functions...');
    try {
      await client.query('DROP FUNCTION IF EXISTS update_updated_at_column() CASCADE;');
      console.log('✅ Dropped function: update_updated_at_column');
    } catch (error) {
      console.log('ℹ️  Function update_updated_at_column not found or already dropped');
    }

    // Re-enable foreign key checks
    console.log('🔧 Re-enabling foreign key checks...');
    await client.query('SET session_replication_role = DEFAULT;');

    // Verify all tables are dropped
    console.log('🔍 Verifying all tables are dropped...');
    const verifyResult = await client.query(`
      SELECT tablename 
      FROM pg_tables 
      WHERE schemaname = 'public' 
      AND tablename NOT LIKE 'pg_%' 
      AND tablename NOT LIKE 'sql_%'
      ORDER BY tablename;
    `);

    const remainingTables = verifyResult.rows.map(row => row.tablename);
    
    if (remainingTables.length === 0) {
      console.log('✅ All tables successfully dropped!');
      console.log('🗄️  Database is now clean and ready for fresh setup');
    } else {
      console.log('⚠️  Some tables could not be dropped:', remainingTables);
    }

  } catch (error) {
    console.error('❌ Error during database drop:', error.message);
    console.error('Stack trace:', error.stack);
  } finally {
    try {
      await client.end();
      console.log('🔌 Database connection closed');
    } catch (error) {
      console.error('❌ Error closing database connection:', error.message);
    }
  }
}

// Function to drop the entire database (optional)
async function dropEntireDatabase() {
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    user: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    database: 'postgres', // Connect to default postgres database
  });

  try {
    console.log('🔌 Connecting to postgres database...');
    await client.connect();
    console.log('✅ Connected to postgres database');

    const dbName = process.env.DB_DATABASE || 'mveb_db';
    
    // Terminate all connections to the target database
    console.log(`🔌 Terminating connections to database: ${dbName}`);
    await client.query(`
      SELECT pg_terminate_backend(pid) 
      FROM pg_stat_activity 
      WHERE datname = $1 AND pid <> pg_backend_pid();
    `, [dbName]);

    // Drop the database
    console.log(`🗑️  Dropping database: ${dbName}`);
    await client.query(`DROP DATABASE IF EXISTS "${dbName}";`);
    console.log(`✅ Database ${dbName} dropped successfully`);

  } catch (error) {
    console.error('❌ Error dropping database:', error.message);
  } finally {
    try {
      await client.end();
      console.log('🔌 Database connection closed');
    } catch (error) {
      console.error('❌ Error closing database connection:', error.message);
    }
  }
}

// Main execution
async function main() {
  const args = process.argv.slice(2);
  const dropEntire = args.includes('--drop-database') || args.includes('-d');
  
  console.log('🚀 Starting database cleanup...');
  console.log('📅', new Date().toISOString());
  console.log('');

  if (dropEntire) {
    console.log('🗄️  Mode: Drop entire database');
    await dropEntireDatabase();
  } else {
    console.log('🗑️  Mode: Drop all tables only');
    await dropDatabase();
  }

  console.log('');
  console.log('✨ Database cleanup completed!');
}

// Handle command line arguments
if (require.main === module) {
  main().catch((error) => {
    console.error('💥 Fatal error:', error);
    process.exit(1);
  });
}

module.exports = { dropDatabase, dropEntireDatabase }; 