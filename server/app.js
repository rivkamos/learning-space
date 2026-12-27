import express from 'express';
import { errorHandler, HttpError } from './lib/errors.js';
import { createGuards } from './lib/auth-middleware.js';
import health from './routes/health.js';
import authRoutes from './routes/auth.js';
import admin from './routes/admin.js';
import students from './routes/students.js';
import subjects from './routes/subjects.js';
import schedule from './routes/schedule.js';
import tasks from './routes/tasks.js';
import links from './routes/links.js';
import chat from './routes/chat.js';

export function createApp(deps) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  // Routers without a body still get an object to read from.
  app.use((req, res, next) => {
    req.body ??= {};
    next();
  });
  const context = { ...deps, ...createGuards(deps) };
  const routes = { health, auth: authRoutes, admin, students, subjects, schedule, tasks, links, chat };
  for (const [name, route] of Object.entries(routes)) app.use(`/api/${name}`, route(context));
  app.use('/api', () => {
    throw new HttpError(404, 'לא נמצא');
  });
  app.use(errorHandler);
  return app;
}
