import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { wrap, fail } from '../middleware/auth.js';

const router = Router();
const EMAIL_RE = /^\S+@\S+\.\S+$/;

function createSession(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw fail(500, 'Authentication is not configured');
  }

  return {
    token: jwt.sign({ sub: String(user._id) }, secret, { expiresIn: '8h' }),
    user: {
      id: String(user._id),
      name: user.name,
      email: user.email
    }
  };
}

router.post(
  '/register',
  wrap(async (req, res) => {
    const { name, email, password } = req.body || {};

    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (
      !cleanName ||
      cleanName.length > 80 ||
      !cleanEmail ||
      cleanEmail.length > 254 ||
      !EMAIL_RE.test(cleanEmail) ||
      typeof password !== 'string' ||
      password.length < 8 ||
      Buffer.byteLength(password) > 72
    ) {
      throw fail(400, 'Enter a valid name, email and password (8–72 bytes)');
    }

    if (await User.exists({ email: cleanEmail })) {
      throw fail(409, 'Email already registered');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      password: passwordHash
    });

    res.status(201).json(createSession(user));
  })
);

router.post(
  '/login',
  wrap(async (req, res) => {
    const { email, password } = req.body || {};

    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (
      !cleanEmail ||
      typeof password !== 'string' ||
      !password.length ||
      Buffer.byteLength(password) > 72
    ) {
      throw fail(400, 'Enter your email and password');
    }

    const user = await User.findOne({ email: cleanEmail }).select('+password');
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw fail(401, 'Invalid email or password');
    }

    res.json(createSession(user));
  })
);

export default router;
