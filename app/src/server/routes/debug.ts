import { Router } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { getLogs, getLog, clearLogs } from '../pipeline/debug-logger.js';

export const debugRouter = Router();

debugRouter.get('/logs', (req: AuthRequest, res) => {
  const limit = parseInt(req.query.limit as string) || 50;
  res.json(getLogs(limit));
});

debugRouter.get('/logs/:id', (req: AuthRequest, res) => {
  const entry = getLog(req.params.id);
  if (!entry) return res.status(404).json({ error: '日志不存在' });
  res.json(entry);
});

debugRouter.delete('/logs', (req: AuthRequest, res) => {
  clearLogs();
  res.json({ success: true });
});
