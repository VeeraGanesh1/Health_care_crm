import pg from 'pg';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', '.env') });

let pool;
if (process.env.DATABASE_URL) {
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });
} else {
  throw new Error('DATABASE_URL not found in environment variables');
}

async function seedAdminUser(client) {
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim();
  const adminPassword = process.env.ADMIN_PASSWORD || '';
  const adminName = (process.env.ADMIN_NAME || 'Admin User').trim();
  const adminAccountId = (process.env.ADMIN_ACCOUNT_ID || 'ADMIN001').trim();
  const forcePasswordChange = process.env.ADMIN_FORCE_PASSWORD_CHANGE === 'true';

  if (!adminEmail || !adminPassword) {
    console.log('[Seed] Skipping admin seed: set ADMIN_EMAIL and ADMIN_PASSWORD to seed an administrator account.');
    return;
  }

  try {
    const existing = await client.query(
      'SELECT id, role FROM users WHERE LOWER(email) = LOWER($1)',
      [adminEmail]
    );

    if (existing.rowCount > 0) {
      console.log(`[Seed] Admin account already exists for ${adminEmail} (existing password preserved).`);
      return;
    }

    const hash = await bcrypt.hash(adminPassword, 10);
    await client.query(
      `INSERT INTO users (name, email, password_hash, role, account_id, force_password_change, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE)`,
      [adminName, adminEmail, hash, 'admin', adminAccountId, forcePasswordChange]
    );
    console.log(`[Seed] Created admin account: ${adminEmail}`);
  } catch (err) {
    console.error('[Seed] Error seeding admin account:', err.message);
  }
}

export async function initDB() {
  let client;
  try {
    client = await pool.connect();
    console.log('Database connected successfully');

    const initSQL = fs.readFileSync(path.join(__dirname, '..', 'init.sql'), 'utf8');
    await client.query(initSQL);
    console.log('Tables initialized successfully');

    await seedAdminUser(client);

    await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS password_attempts INTEGER DEFAULT 0');
    await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS gender VARCHAR(20)');
    await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS force_password_change BOOLEAN DEFAULT TRUE');
    await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE');
    await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS job_type VARCHAR(100)');
    await client.query('ALTER TABLE leads ADD COLUMN IF NOT EXISTS city VARCHAR(100)');
    await client.query('ALTER TABLE demos ADD COLUMN IF NOT EXISTS feedback TEXT');

    // MIGRATION: Convert groups to Sales/Technical
    await client.query(`
      UPDATE users 
      SET group_name = 'Sales' 
      WHERE group_name IN ('Group 1', 'Group 2', 'Group 3', 'Group 4', 'Group 5')
    `);

    await client.query(`
      UPDATE users 
      SET job_type = group_name, group_name = 'Technical' 
      WHERE role = 'intern' 
      AND group_name NOT IN ('Sales', 'Group 1', 'Group 2', 'Group 3', 'Group 4', 'Group 5')
      AND (job_type IS NULL OR job_type = '')
    `);

    // Technical Team Tables
    await client.query(`
      CREATE TABLE IF NOT EXISTS tech_groups (
          id SERIAL PRIMARY KEY,
          name VARCHAR(255) UNIQUE NOT NULL,
          description TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS tech_tasks (
          id SERIAL PRIMARY KEY,
          title VARCHAR(255) NOT NULL,
          description TEXT,
          assigned_to_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
          group_id INTEGER REFERENCES tech_groups(id) ON DELETE SET NULL,
          due_date DATE,
          priority VARCHAR(50) DEFAULT 'Medium',
          status VARCHAR(50) DEFAULT 'Todo',
          admin_unread BOOLEAN DEFAULT FALSE,
          intern_unread BOOLEAN DEFAULT FALSE,
          last_submitted_at TIMESTAMP,
          attachments TEXT[],
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS tech_task_comments (
          id SERIAL PRIMARY KEY,
          task_id INTEGER REFERENCES tech_tasks(id) ON DELETE CASCADE,
          user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
          comment TEXT NOT NULL,
          is_read BOOLEAN DEFAULT FALSE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS tech_activities (
          id SERIAL PRIMARY KEY,
          user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
          action VARCHAR(255) NOT NULL,
          details TEXT,
          timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Ensure 'Technical' group exists
    await client.query(`
      INSERT INTO tech_groups (name, description) 
      SELECT 'Technical', 'General technical team'
      WHERE NOT EXISTS (SELECT 1 FROM tech_groups WHERE name = 'Technical')
    `);

    // Point all tasks to 'Technical' group
    await client.query(`
      UPDATE tech_tasks 
      SET group_id = (SELECT id FROM tech_groups WHERE name = 'Technical')
      WHERE group_id IS NULL OR group_id NOT IN (SELECT id FROM tech_groups WHERE name = 'Technical')
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS notifications (
          id SERIAL PRIMARY KEY,
          type VARCHAR(50) NOT NULL,
          task_id INTEGER REFERENCES tech_tasks(id) ON DELETE CASCADE,
          demo_id INTEGER REFERENCES demos(id) ON DELETE CASCADE,
          sender_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
          receiver_role VARCHAR(50) NOT NULL,
          receiver_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
          title TEXT,
          message TEXT,
          is_read BOOLEAN DEFAULT FALSE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await client.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS receiver_id INTEGER REFERENCES users(id) ON DELETE CASCADE');
  } catch (err) {
    console.error('Database initialization error:', err.message);
    throw err;
  } finally {
    if (client) {
      client.release();
    }
  }
}

export { pool };

export const getClient = async () => pool.connect();

export const runTransaction = async (callback) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
};
