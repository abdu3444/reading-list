// models/Book.js - the rules that validate.js checked by hand now live in the schema
import mongoose from 'mongoose';

export const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'title is required'],
      trim: true,
      minlength: [1, 'title must be 1 to 100 characters'],
      maxlength: [100, 'title must be 1 to 100 characters'],
    },
    // a reference instead of a copied name: renaming the author changes every book
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Author',
      required: [true, 'author is required'],
    },
    year: {
      type: Number,
      required: [true, 'year is required'],
      validate: {
        validator: (v) => Number.isInteger(v) && v >= 1000 && v <= new Date().getFullYear(),
        message: () => `year must be an integer between 1000 and ${new Date().getFullYear()}`,
      },
    },
    genre: {
      type: String,
      required: [true, 'genre is required'],
      enum: { values: GENRES, message: `genre must be one of: ${GENRES.join(', ')}` },
    },
    read: { type: Boolean, default: false },
    rating: {
      type: Number,
      default: null,
      validate: [
        {
          validator: (v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 5),
          message: 'rating must be an integer from 1 to 5, or null',
        },
        {
          // "this" is the document on create/save; rating needs read === true
          validator(v) {
            return v === null || this.read === true;
          },
          message: 'rating is only allowed when read is true',
        },
      ],
    },
    // the user who added the book; only this user or an admin may change it
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'owner is required'],
      immutable: true,
    },
    tags: {
      type: [{ type: String, trim: true, lowercase: true, maxlength: 30 }],
      default: [],
      validate: {
        validator: (arr) => arr.length <= 10 && arr.every((t) => t.length > 0),
        message: 'tags must be at most 10 non-empty strings',
      },
    },
  },
  { timestamps: true },
);

// one book per title + author (case-insensitive) -> duplicate key error 11000
bookSchema.index({ title: 1, author: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });
// indexes for the filters used by GET /api/books
bookSchema.index({ genre: 1 });
bookSchema.index({ tags: 1 });
bookSchema.index({ owner: 1 });

bookSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    delete ret._id;
    return ret;
  },
});

export default mongoose.model('Book', bookSchema);
