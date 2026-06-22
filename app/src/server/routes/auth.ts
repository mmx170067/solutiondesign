import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuid } from 'uuid';
import { db } from '../storage/database.js';
import { config } from '../config.js';
import { asyncHandler } from '../middleware/error.js';

export const authRouter = Router();

authRouter.get('/status', (req, res) => {
  const userCount = (db.prepare('SELECT COUNT(*) as count FROM users').get() as any).count;
  res.json({ hasUsers: userCount > 0, needsSetup: userCount === 0 });
});

authRouter.post('/setup', asyncHandler(async (req, res) => {
  const userCount = (db.prepare('SELECT COUNT(*) as count FROM users').get() as any).count;
  if (userCount > 0) return res.status(400).json({ error: '系统已初始化，不能重复创建管理员' });
  const { username, email, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: '用户名和密码必填' });
  if (username.length < 2) return res.status(400).json({ error: '用户名至少 2 个字符' });
  if (username.length > 50) return res.status(400).json({ error: '用户名过长' });
  if (password.length < 6) return res.status(400).json({ error: '密码至少 6 个字符' });
  if (password.length > 200) return res.status(400).json({ error: '密码过长' });
  const id = uuid();
  const passwordHash = await bcrypt.hash(password, 10);
  db.prepare('INSERT INTO users (id, username, email, passwordHash, isAdmin, createdAt) VALUES (?, ?, ?, ?, 1, ?)')
    .run(id, username, email || null, passwordHash, Date.now());
  const token = jwt.sign({ id, username, isAdmin: true }, config.jwtSecret, { expiresIn: '7d' });
  res.json({ accessToken: token, user: { id, username, email: email || null, isAdmin: true } });
}));

authRouter.post('/login', asyncHandler(async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: '用户名和密码必填' });
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as any;
  // Always compare against a hash to prevent timing attacks
  const dummyHash = '$2a$10$XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX';
  const hashToCompare = user ? user.passwordHash : dummyHash;
  const valid = await bcrypt.compare(password, hashToCompare);
  if (!user || !valid) return res.status(401).json({ error: '用户名或密码错误' });
  const token = jwt.sign({ id: user.id, username: user.username, isAdmin: user.isAdmin }, config.jwtSecret, { expiresIn: '7d' });
  res.json({ accessToken: token, user: { id: user.id, username: user.username, email: user.email, isAdmin: user.isAdmin } });
}));

authRouter.post('/verify', (req, res) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) return res.status(401).json({ valid: false });
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    res.json({ valid: true, user: payload });
  } catch {
    res.status(401).json({ valid: false });
  }
});
