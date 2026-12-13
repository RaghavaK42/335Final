export const prizes = [
  100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000,
  250000, 500000, 1000000,
];
export function guaranteed(index) {
  return index >= 10 ? 32000 : index >= 5 ? 1000 : 0;
}
export function view(game) {
  const q = game.questions[game.index];
  return {
    id: game.id,
    player: game.player,
    index: game.index,
    prize: game.prize,
    status: game.status,
    fiftyUsed: game.fiftyUsed,
    hidden: game.hidden,
    prizes,
    question:
      game.status === 'playing' && q
        ? { text: q.text, category: q.category, choices: q.choices }
        : null,
  };
}
export async function loadQuestions() {
  const response = await fetch(
    'https://opentdb.com/api.php?amount=15&type=multiple&encode=url3986',
    { signal: AbortSignal.timeout(15000) },
  );
  if (!response.ok)
    throw new Error('Trivia service is unavailable. Try again shortly.');
  const body = await response.json();
  if (body.response_code !== 0 || body.results?.length !== 15)
    throw new Error(
      'Trivia service is busy. Wait at least 5 seconds and try again.',
    );
  const rank = { easy: 0, medium: 1, hard: 2 };
  return body.results
    .sort((a, b) => rank[a.difficulty] - rank[b.difficulty])
    .map((q) => {
      const answer = decodeURIComponent(q.correct_answer);
      const choices = [...q.incorrect_answers.map(decodeURIComponent), answer];
      for (let i = choices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [choices[i], choices[j]] = [choices[j], choices[i]];
      }
      return {
        text: decodeURIComponent(q.question),
        category: decodeURIComponent(q.category),
        choices,
        correct: choices.indexOf(answer),
      };
    });
}
