import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import { config } from '../config.js';

export interface AuthRequest extends Request {
  user?: { id: string; username: string; isAdmin: boolean };
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: '未认证，请先登录' });
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret) as { id: string; username: string; isAdmin: boolean };
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ error: 'Token 无效或已过期' });
  }
}
