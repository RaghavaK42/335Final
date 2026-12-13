import express from 'express';
import { fileURLToPath } from 'node:url';
import Game from './gameModel.js';
import { gameRouter } from './gameRoutes.js';
export function createApp(questionLoader) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '8kb' }));
  app.use('/api/games', gameRouter(questionLoader));
  app.get('/api/leaderboard', async (req, res, next) => {
    try {
      res.json(
        await Game.find({ status: { $ne: 'playing' } })
          .sort({ prize: -1, createdAt: 1 })
          .limit(10)
          .select('player prize status -_id')
          .lean(),
      );
    } catch (e) {
      next(e);
    }
  });
  const browserFiles = {
    '/': 'index.html',
    '/index.html': 'index.html',
    '/client.js': 'client.js',
    '/style.css': 'style.css',
  };
  for (const [route, file] of Object.entries(browserFiles)) {
    app.get(route, (req, res) => {
      res.sendFile(fileURLToPath(new URL(file, import.meta.url)));
    });
  }
  app.use('/api', (req, res) =>
    res.status(404).json({ error: 'Endpoint not found.' }),
  );
  app.use((err, req, res, next) => {
    console.error(err.message);
    res.status(err.status === 400 ? 400 : 500).json({
      error:
        err.status === 400
          ? 'Invalid JSON request.'
          : 'Could not save or load data. Check the server database connection.',
    });
  });
  return app;
}
