// models/User.js - accounts. There is no password field: only a bcrypt hash.
import mongoose from 'mongoose';
import { toJSONOptions } from './toJSON.js';

export const ROLES = ['user', 'admin'];

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'email is required'],
      trim: true,
      lowercase: true, // stored in lower case, so the comparison ignores case
      maxLength: [254, 'email is too long'],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'email is not a valid email address'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false, // never loaded unless a query asks for it with "+passwordHash"
    },
    role: {
      type: String,
      enum: { values: ROLES, message: `role must be one of: ${ROLES.join(', ')}` },
      default: 'user',
    },
  },
  { timestamps: true, strict: true },
);

// a duplicate email is refused by the database (error 11000 -> 409)
userSchema.index({ email: 1 }, { unique: true });

userSchema.set('toJSON', toJSONOptions);

export default mongoose.model('User', userSchema);
