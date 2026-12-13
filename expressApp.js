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
        await Game.aggregate([
          { $match: { status: { $ne: 'playing' } } },
          { $sort: { prize: -1, createdAt: 1, _id: 1 } },
          {
            $group: {
              _id: { $toLower: { $trim: { input: '$player' } } },
              player: { $first: '$player' },
              prize: { $first: '$prize' },
              status: { $first: '$status' },
              createdAt: { $first: '$createdAt' },
            },
          },
          { $sort: { prize: -1, createdAt: 1, _id: 1 } },
          { $limit: 10 },
          { $project: { _id: 0, player: 1, prize: 1, status: 1 } },
        ]),
      );
    } catch (e) {
      next(e);
    }
  });
  app.post('/api/database/clear', async (req, res, next) => {
    if (req.body.confirmation !== 'CLEAR ALL GAMES') {
      return res
        .status(400)
        .json({ error: 'Database clear confirmation is required.' });
    }
    try {
      const result = await Game.deleteMany({});
      res.json({ deletedCount: result.deletedCount });
    } catch (error) {
      next(error);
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
