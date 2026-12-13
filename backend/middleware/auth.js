import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const OBJECT_ID_RE = /^[a-fA-F0-9]{24}$/;

export const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export const fail = (status, message) => Object.assign(new Error(message), { status });

export const auth = wrap(async (req, res, next) => {
  const match = req.headers.authorization?.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();

  if (!token) {
    throw fail(401, 'Please sign in');
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw fail(500, 'Authentication is not configured');
  }

  let payload;
  try {
    payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError'
        ? 'Session expired. Please sign in again'
        : 'Invalid authentication token';
    throw fail(401, message);
  }

  const userId = payload?.sub;
  if (typeof userId !== 'string' || !OBJECT_ID_RE.test(userId)) {
    throw fail(401, 'Invalid authentication token');
  }

  let user;
  try {
    user = await User.findById(userId);
  } catch {
    throw fail(503, 'Authentication service unavailable');
  }

  req.user = user;
  if (!req.user) {
    throw fail(401, 'Account not found');
  }

  next();
});
