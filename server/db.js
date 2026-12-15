// db.js - one place that opens and closes the MongoDB connection
import mongoose from 'mongoose';

export const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/reading-list';

export async function connectDB(uri = MONGODB_URI) {
  // fail fast instead of buffering queries for 10 s when MongoDB is down
  mongoose.set('bufferCommands', false);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  console.log(`Connected to MongoDB: ${mongoose.connection.name}`);
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
