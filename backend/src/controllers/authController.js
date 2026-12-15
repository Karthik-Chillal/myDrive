import Session from '../models/Session.js';
import {
  activeSession,
  bearerToken,
  sessionFilter,
} from '../middleware/authMiddleware.js';
import User from '../models/User.js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import Folders from '../models/Folders.js';
import 'dotenv/config';
export const register = async (req, res) => {
  try {
    const { username, password } = req.body;

    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return res.status(401).json({ error: 'Username taken' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      username,
      password: hashedPassword,
    });
    await Folders.create({
      folder_name: 'home',
      user: user._id,
      parent_folder_id: null,
      home_id: process.env.HOME,
    });
    res.status(201).json({ message: 'User registered successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Registration failed.' });
  }
};

export const login = async (req, res) => {
  try {
    const { username, password } = req.body;

    const user = await User.findOne({ username });
    if (!user) {
      return res.status(401).json({ error: 'No such username found' });
    }

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      return res.status(401).json({ error: 'Wrong Password' });
    }

    const session = new Session({
      user: user._id,
      expiresAt: new Date(Date.now() + lifetime),
    });
    const accessToken = issueAccessToken(session);
    const refreshToken = jwt.sign(
      { userId: user._id, sid: session._id },
      process.env.JWT_REFRESH_SECRET,
      { expiresIn: '30d' }
    );
    await session.save();
    res.cookie('jwt', refreshToken, { ...cookieOptions(), maxAge: lifetime });

    res.status(201).json({ accessToken });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login Failed' });
  }
};

const lifetime = 30 * 24 * 60 * 60 * 1000;

function cookieOptions() {
  const secure = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure,
    sameSite: secure ? 'none' : 'lax',
    path: '/',
  };
}

function issueAccessToken(session) {
  return jwt.sign(
    { userId: session.user, sid: session._id },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: '10m' }
  );
}

export const refresh = async (req, res) => {
  const session = await activeSession(
    req.cookies.jwt,
    process.env.JWT_REFRESH_SECRET
  );
  if (!session) return res.status(401).json({ message: 'Unauthorized' });
  res.json({ accessToken: issueAccessToken(session) });
};

export const logout = async (req, res) => {
  const filters = [
    sessionFilter(req.cookies.jwt, process.env.JWT_REFRESH_SECRET),
    sessionFilter(bearerToken(req), process.env.JWT_ACCESS_SECRET),
  ].filter(Boolean);
  if (filters.length) await Session.deleteMany({ $or: filters });
  res.clearCookie('jwt', cookieOptions());
  res.sendStatus(204);
};
