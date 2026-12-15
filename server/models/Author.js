// models/Author.js - an author is stored once and referenced by many books
import mongoose from 'mongoose';

const authorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      minlength: [1, 'name must be 1 to 100 characters'],
      maxlength: [100, 'name must be 1 to 100 characters'],
    },
    country: {
      type: String,
      trim: true,
      maxlength: [60, 'country must be at most 60 characters'],
      default: null,
    },
    born: {
      type: Number,
      min: [1000, 'born must be a year between 1000 and the current year'],
      validate: {
        validator: (v) => v === null || (Number.isInteger(v) && v <= new Date().getFullYear()),
        message: 'born must be a year between 1000 and the current year',
      },
      default: null,
    },
  },
  { timestamps: true },
);

// the same name may not be stored twice, ignoring upper/lower case
authorSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

// API output: "id" instead of "_id", no "__v"
authorSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    delete ret._id;
    return ret;
  },
});

export default mongoose.model('Author', authorSchema);
