import express from 'express';
import mongoose from 'mongoose';
import Game from './gameModel.js';
import { guaranteed, loadQuestions, prizes, view } from './quizLogic.js';
export function gameRouter(questionLoader = loadQuestions) {
  const router = express.Router();
  const wrap = (fn) => (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);
  const locks = new Set();

  router.use('/:id', (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(400).json({ error: 'Invalid game ID.' });
    if (req.method === 'GET') return next();
    if (locks.has(req.params.id))
      return res
        .status(409)
        .json({ error: 'An action is already being processed.' });
    locks.add(req.params.id);
    res.on('finish', () => locks.delete(req.params.id));
    res.on('close', () => locks.delete(req.params.id));
    next();
  });
  router.post(
    '/',
    wrap(async (req, res) => {
      const player =
        typeof req.body.player === 'string' ? req.body.player.trim() : '';
      if (!player || player.length > 30)
        return res
          .status(400)
          .json({ error: 'Enter a name with 1–30 characters.' });
      let questions;
      try {
        questions = await questionLoader();
      } catch (e) {
        return res.status(502).json({ error: e.message });
      }
      const game = await Game.create({ player, questions });
      res.status(201).json(view(game));
    }),
  );
  router.get(
    '/:id',
    wrap(async (req, res) => {
      const game = await Game.findById(req.params.id);
      if (!game) return res.status(404).json({ error: 'Game not found.' });
      res.json(view(game));
    }),
  );
  router.post(
    '/:id/:action',
    wrap(async (req, res) => {
      const game = await Game.findById(req.params.id);
      if (!game) return res.status(404).json({ error: 'Game not found.' });
      if (game.status !== 'playing')
        return res.status(409).json({ error: 'This game has ended.' });
      const q = game.questions[game.index];
      let feedback;
      switch (req.params.action) {
        case 'answer': {
          const choice = req.body.choice;
          if (req.body.index !== game.index)
            return res
              .status(409)
              .json({ error: 'Question has changed. Reload the game.' });
          if (
            !Number.isInteger(choice) ||
            choice < 0 ||
            choice > 3 ||
            game.hidden.includes(choice)
          )
            return res
              .status(400)
              .json({ error: 'Choose an available answer.' });
          feedback = {
            correct: choice === q.correct,
            answer: q.choices[q.correct],
          };
          if (feedback.correct) {
            game.prize = prizes[game.index];
            game.index++;
            if (game.index === 15) game.status = 'won';
          } else {
            game.prize = guaranteed(game.index);
            game.status = 'lost';
          }
          game.hidden = [];
          break;
        }
        case 'fifty':
          if (game.fiftyUsed)
            return res
              .status(409)
              .json({ error: '50:50 has already been used.' });
          game.fiftyUsed = true;
          game.hidden = [0, 1, 2, 3]
            .filter((i) => i !== q.correct)
            .sort(() => Math.random() - 0.5)
            .slice(0, 2);
          break;
        case 'walk':
          game.status = 'walked';
          break;
        default:
          return res.status(404).json({ error: 'Unknown action.' });
      }
      await game.save();
      res.json({ ...view(game), feedback });
    }),
  );
  return router;
}

