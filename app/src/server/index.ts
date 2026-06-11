import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { config } from './config.js';
import { initDatabase } from './storage/database.js';
import { errorHandler } from './middleware/error.js';
import { authRouter } from './routes/auth.js';
import { chatRouter } from './routes/chat.js';
import { imageRouter } from './routes/image.js';
import { renderRouter } from './routes/render.js';
import { templateRouter } from './routes/template.js';
import { projectRouter } from './routes/project.js';
import { knowledgeRouter } from './routes/knowledge.js';
import { stageRouter } from './routes/stage.js';
import { humanizeRouter } from './routes/humanize.js';
import { fragmentRouter } from './routes/fragment.js';
import { settingsRouter } from './routes/settings.js';
import { authMiddleware } from './middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 确保数据目录存在
fs.mkdirSync(config.dataDir, { recursive: true });
fs.mkdirSync(path.join(config.dataDir, 'uploads'), { recursive: true });
fs.mkdirSync(path.join(config.dataDir, 'projects'), { recursive: true });
fs.mkdirSync(path.join(config.dataDir, 'db'), { recursive: true });

// 初始化数据库
initDatabase();

const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '100mb' }));

// 公开路由
app.use('/api/auth', authRouter);

// 需要认证的路由
app.use('/api/chat', authMiddleware, chatRouter);
app.use('/api/image', authMiddleware, imageRouter);
app.use('/api/render', authMiddleware, renderRouter);
app.use('/api/template', authMiddleware, templateRouter);
app.use('/api/project', authMiddleware, projectRouter);
app.use('/api/knowledge', authMiddleware, knowledgeRouter);
app.use('/api/humanize', authMiddleware, humanizeRouter);
app.use('/api/fragment', authMiddleware, fragmentRouter);
app.use('/api/settings', authMiddleware, settingsRouter);
app.use('/api/stage', authMiddleware, stageRouter);

// 开发模式: 代理 Vite 前端
// 生产模式: 提供静态文件
if (process.env.NODE_ENV === 'production') {
  const distPath = path.resolve(__dirname, '../../..', 'dist', 'client');
  if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('前端资源未找到，请先执行 npm run build:client');
      }
    });
  } else {
    app.get('/', (_req, res) => {
      res.send('SolutionDesign Server v1.0 - 前端资源未构建，请执行 npm run build:client');
    });
  }
}

// 错误处理
app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`\n  🚀 SolutionDesign v1.0`);
  console.log(`  📡 Server: http://localhost:${config.port}`);
  console.log(`  ⚙️  Chat Model (default): ${config.openai.chatModel}`);
  console.log(`  🖼️  Image Model (default): ${config.openai.imageModel}`);
  console.log(`  📁 Data: ${config.dataDir}\n`);
});
