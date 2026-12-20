// models/Author.js - an author is stored once and referenced by many books
import mongoose from 'mongoose';
import { toJSONOptions } from './toJSON.js';

const currentYear = () => new Date().getFullYear();

const authorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      minLength: [1, 'name must be 1 to 100 characters'],
      maxLength: [100, 'name must be 1 to 100 characters'],
    },
    born: {
      type: Number,
      min: [1000, 'born must be a year from 1000'],
      validate: [
        { validator: Number.isInteger, message: 'born must be an integer' },
        { validator: (v) => v <= currentYear(), message: () => `born must not be after ${currentYear()}` },
      ],
    },
  },
  { timestamps: true, strict: true },
);

// no two authors with the same name: enforced by the database (error 11000)
authorSchema.index({ name: 1 }, { unique: true });

authorSchema.set('toJSON', toJSONOptions);

export default mongoose.model('Author', authorSchema);
