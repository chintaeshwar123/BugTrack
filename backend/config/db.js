import mongoose from 'mongoose';

/**
 * Validates required runtime environment variables before starting the API.
 */
export function validateEnv() {
  const { MONGO_URI, JWT_SECRET } = process.env;

  if (!MONGO_URI || !MONGO_URI.trim()) {
    throw new Error('Configure MONGO_URI in backend/.env');
  }

  if (
    !JWT_SECRET ||
    JWT_SECRET.trim().length < 32 ||
    JWT_SECRET.startsWith('replace_')
  ) {
    throw new Error('Configure a strong JWT_SECRET (at least 32 characters) in backend/.env');
  }
}

/**
 * Connects Mongoose to MongoDB / MongoDB Atlas and surfaces actionable error hints
 * without exposing connection credentials.
 */
export async function connectDB(uri = process.env.MONGO_URI) {
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000
    });
    console.log('MongoDB connected');
  } catch (err) {
    if (err.code === 8000 || /bad auth|authentication failed/i.test(err.message)) {
      throw new Error(
        'MongoDB authentication failed (bad auth). Verify your Atlas Database Access username/password and URL-encoding in backend/.env.'
      );
    }

    if (err.name === 'MongooseServerSelectionError') {
      throw new Error(
        `Could not reach MongoDB server (${err.message}). Check your network connection and Atlas IP Access List.`
      );
    }

    throw err;
  }
}
