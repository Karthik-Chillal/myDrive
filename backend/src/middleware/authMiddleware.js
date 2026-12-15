import jwt from 'jsonwebtoken';
import Session from '../models/Session.js';

export function sessionFilter(token, secret) {
  if (!token) return null;
  try {
    const { sid, userId } = jwt.verify(token, secret);
    if (!sid || !userId) return null;
    return { _id: sid, user: userId };
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) return null;
    throw error;
  }
}

export function bearerToken(req) {
  const header = req.header('Authorization');
  return header?.startsWith('Bearer ') ? header.slice(7) : null;
}

export async function activeSession(token, secret) {
  const filter = sessionFilter(token, secret);
  if (!filter) return null;
  // MongoDB's TTL cleanup can lag behind the expiration time.
  return Session.findOne({ ...filter, expiresAt: { $gt: new Date() } });
}

export default async function verifyToken(req, res, next) {
  const session = await activeSession(
    bearerToken(req),
    process.env.JWT_ACCESS_SECRET
  );
  if (!session) return res.status(401).json({ error: 'Unauthorized' });
  req.userId = session.user.toString();
  next();
}
