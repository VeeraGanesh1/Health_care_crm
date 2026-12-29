import 'dotenv/config';
import { pool } from '../config/db.js';
import userRepo from '../repositories/userRepo.js';
import userService from '../services/userService.js';

const main = async () => {
  if (process.env.NODE_ENV === 'production') {
    console.error('[SeedTestUser] Refusing to seed a test account when NODE_ENV=production.');
    process.exit(1);
  }

  const email = (process.env.TEST_USER_EMAIL || 'testuser@healthcrm.local').trim();
  const password = process.env.TEST_USER_PASSWORD;
  const name = (process.env.TEST_USER_NAME || 'Test CRM User').trim();
  const accountId = (process.env.TEST_USER_ACCOUNT_ID || 'TEST001').trim();
  const role = process.env.TEST_USER_ROLE || 'intern';
  const groupName = process.env.TEST_USER_GROUP || 'Sales';

  if (!password) {
    console.error('[SeedTestUser] TEST_USER_PASSWORD environment variable is required.');
    process.exit(1);
  }

  try {
    const existing = await userRepo.findByEmail(email);
    if (existing) {
      console.log(`[SeedTestUser] Account already exists for ${email} (id=${existing.id}, role=${existing.role}). No changes made.`);
      return;
    }

    // Create via the application's existing userService (uses bcrypt.hash(..., 10))
    const created = await userService.createUser({
      name,
      email,
      password,
      role,
      group_name: role === 'admin' ? null : groupName,
      job_type: null,
      account_id: accountId
    });

    // Ensure test user is active and lands directly on the CRM dashboard
    await pool.query(
      'UPDATE users SET force_password_change = FALSE, is_active = TRUE WHERE id = $1',
      [created.id]
    );

    console.log(`[SeedTestUser] Created test account: id=${created.id}, email=${created.email}, role=${created.role}, group=${created.group_name}`);
  } catch (err) {
    console.error('[SeedTestUser] Failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

main();
