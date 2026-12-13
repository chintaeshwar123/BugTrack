import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254
    },
    password: {
      type: String,
      required: true,
      select: false
    }
  },
  { timestamps: true }
);

// Hash plaintext passwords before the document is persisted.
// Re-saving an already-hashed value is a no-op.
userSchema.pre('save', async function (next) {
  if (!this.isModified('password') || this.password == null) {
    return next();
  }

  if (typeof this.password !== 'string') {
    return next(new Error('Password must be a string'));
  }

  if (this.password.startsWith('$2')) {
    return next();
  }

  try {
    this.password = await bcrypt.hash(this.password, 12);
  } catch (err) {
    next(err);
    return;
  }

  next();
});

// Safe password comparison that tolerates a missing password hash.
userSchema.methods.comparePassword = async function (candidate) {
  if (!this.password || typeof this.password !== 'string') {
    return false;
  }

  try {
    return await bcrypt.compare(candidate, this.password);
  } catch {
    return false;
  }
};

export default mongoose.model('User', userSchema);
