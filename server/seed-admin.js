// seed-admin.js - creates the admin account from ADMIN_EMAIL / ADMIN_PASSWORD,
// or resets its password and role if it already exists.
// Run with: npm run seed:admin
import 'dotenv/config';
import { connectDB, disconnectDB } from './db.js';
import User, { checkPassword } from './models/User.js';

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error('set ADMIN_EMAIL and ADMIN_PASSWORD in .env');
  const problem = checkPassword(password);
  if (problem) throw new Error(`ADMIN_PASSWORD: ${problem}`);

  await connectDB();
  await User.syncIndexes();
  const passwordHash = await User.hashPassword(password);
  const admin = await User.findOneAndUpdate(
    { email: email.toLowerCase() },
    { $set: { passwordHash, role: 'admin' }, $setOnInsert: { name: 'Administrator' } },
    { upsert: true, new: true, runValidators: true },
  );
  console.log(`Admin account ready: ${admin.email} (role: ${admin.role})`);
}

seedAdmin()
  .catch((err) => {
    console.error('seed-admin failed:', err.message);
    process.exitCode = 1;
  })
  .finally(disconnectDB);
