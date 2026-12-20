// models/Book.js - every rule for a book lives here, not in the routes
import mongoose from 'mongoose';
import { toJSONOptions } from './toJSON.js';

export const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];
const currentYear = () => new Date().getFullYear();

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'title is required'],
      trim: true,
      minLength: [1, 'title must be 1 to 100 characters'],
      maxLength: [100, 'title must be 1 to 100 characters'],
    },
    // a reference, not a copy of the name; populate() replaces it with { id, name }
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Author',
      required: [true, 'author is required'],
    },
    year: {
      type: Number,
      required: [true, 'year is required'],
      min: [1000, 'year must be from 1000'],
      validate: [
        { validator: Number.isInteger, message: 'year must be an integer' },
        { validator: (v) => v <= currentYear(), message: () => `year must not be after ${currentYear()}` },
      ],
    },
    genre: {
      type: String,
      enum: { values: GENRES, message: `genre must be one of: ${GENRES.join(', ')}` },
      default: 'other',
    },
    read: { type: Boolean, default: false },
    rating: {
      type: Number,
      default: null,
      min: [1, 'rating must be from 1 to 5'],
      max: [5, 'rating must be from 1 to 5'],
      validate: [
        { validator: (v) => v === null || Number.isInteger(v), message: 'rating must be an integer' },
        {
          // runs with the whole document on save(): works when only read or only rating changes
          validator(v) {
            return v === null || this.read === true;
          },
          message: 'a rating is only allowed when read is true',
        },
      ],
    },
    // embedded: tags belong to this book only
    tags: {
      type: [
        {
          type: String,
          trim: true,
          lowercase: true,
          minLength: [1, 'each tag must be 1 to 20 characters'],
          maxLength: [20, 'each tag must be 1 to 20 characters'],
        },
      ],
      default: [],
      validate: { validator: (arr) => arr.length <= 5, message: 'a book can have at most 5 tags' },
    },
  },
  { timestamps: true, strict: true }, // strict: unknown fields in a body are dropped
);

// the same title (any upper/lower case) by the same author only once
bookSchema.index(
  { title: 1, author: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 }, name: 'unique_title_author' },
);

bookSchema.set('toJSON', toJSONOptions);

export default mongoose.model('Book', bookSchema);
