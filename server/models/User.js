// models/User.js - accounts; only a bcrypt hash of the password is stored
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';

export const ROLES = ['user', 'admin'];
const SALT_ROUNDS = 12;

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'email is required'],
      trim: true,
      lowercase: true,
      maxlength: [254, 'email is too long'],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'email is not valid'],
      unique: true,
    },
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      minlength: [2, 'name must be 2 to 50 characters'],
      maxlength: [50, 'name must be 2 to 50 characters'],
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: { values: ROLES, message: `role must be one of: ${ROLES.join(', ')}` },
      default: 'user',
    },
  },
  { timestamps: true },
);

// the plain password is checked here and never saved
export function checkPassword(password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
    return 'password must be 8 to 72 characters'; // bcrypt only uses the first 72 bytes
  }
  return null;
}

userSchema.statics.hashPassword = (password) => bcrypt.hash(password, SALT_ROUNDS);

userSchema.methods.comparePassword = function comparePassword(password) {
  return bcrypt.compare(password, this.passwordHash);
};

userSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    delete ret._id;
    delete ret.passwordHash; // never sent, even if it was selected
    return ret;
  },
});

export default mongoose.model('User', userSchema);
