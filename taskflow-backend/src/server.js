import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import './db.js';
import authRoutes from './routes/auth.js';
import projectRoutes from './routes/projects.js';
import taskRoutes from './routes/tasks.js';
import adminRoutes from './routes/admin.js';
import commentRoutes from './routes/comments.js';
import notificationRoutes from './routes/notifications.js';
import { errorHandler } from './errors.js';

const app = express();
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api', commentRoutes); // /api/tasks/:taskId/comments and /api/comments/:commentId
app.use('/api', taskRoutes); // /api/projects/:id/tasks and /api/tasks/:taskId
app.use('/api', (req, res) => res.status(404).json({ message: 'Endpoint not found.' }));
app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`TaskFlow API running at http://localhost:${config.port}/api`);
});
