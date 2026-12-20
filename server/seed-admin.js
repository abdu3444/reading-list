// seed-admin.js - creates (or replaces) the one administrator account from
// ADMIN_EMAIL and ADMIN_PASSWORD. Administrators are never created through the API.
// Run with: npm run seed-admin
import { connectDB, disconnectDB } from './db.js';
import User from './models/User.js';
import { hashPassword, checkPassword } from './handlers/auth.js';

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email) throw new Error('ADMIN_EMAIL is not set (see server/.env.example)');
  if (!password) throw new Error('ADMIN_PASSWORD is not set (see server/.env.example)');
  const problem = checkPassword(password);
  if (problem) throw new Error(`ADMIN_PASSWORD: ${problem}`);

  await connectDB();
  await User.init();
  const passwordHash = await hashPassword(password);

  // "a single administrator": the old admin accounts lose the role, this one gets it
  await User.updateMany({ role: 'admin', email: { $ne: email.trim().toLowerCase() } }, { role: 'user' });
  const admin = await User.findOneAndUpdate(
    { email: email.trim().toLowerCase() },
    { email, passwordHash, role: 'admin' },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  );
  console.log(`Administrator ready: ${admin.email}`);
}

seedAdmin()
  .catch((err) => {
    console.error(`seed-admin failed: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(disconnectDB);
