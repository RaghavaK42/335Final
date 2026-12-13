const $ = (id) => document.getElementById(id);
const money = (n) => '$' + n.toLocaleString('en-US');
const prizes = [
  100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000,
  250000, 500000, 1000000,
];
let game,
  busy = false;
function storedId() {
  try {
    return localStorage.getItem('budget-game');
  } catch {
    return null;
  }
}
function saveId(id) {
  try {
    id
      ? localStorage.setItem('budget-game', id)
      : localStorage.removeItem('budget-game');
  } catch {}
}
async function request(path, body) {
  const res = await fetch('/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed.');
  return data;
}
async function run(fn) {
  if (busy) return;
  busy = true;
  document.querySelectorAll('button').forEach((b) => (b.disabled = true));
  try {
    await fn();
  } catch (e) {
    $('notice').textContent = e.message;
  } finally {
    busy = false;
    document.querySelectorAll('button').forEach((b) => (b.disabled = false));
    if (game?.status === 'playing') $('fifty').disabled = game.fiftyUsed;
  }
}
function ladder() {
  $('ladder').replaceChildren();
  prizes.forEach((p, i) => {
    const li = document.createElement('li');
    li.className = [
      i === 4 || i === 9 ? 'checkpoint' : '',
      game?.status === 'playing' && game.index === i ? 'current' : '',
      game && game.index > i ? 'passed' : '',
    ].join(' ');
    const n = document.createElement('span');
    n.textContent = String(i + 1).padStart(2, '0');
    const value = document.createElement('span');
    value.textContent = (i === 4 || i === 9 ? '◆ ' : '') + money(p);
    li.append(n, value);
    $('ladder').append(li);
  });
}
function render(data) {
  game = data;
  const active = game.status === 'playing';
  $('lobby').hidden = true;
  $('game').hidden = !active;
  $('result').hidden = active;
  ladder();
  if (active) {
    saveId(game.id);
    $('contestant').textContent = game.player + ' / Q' + (game.index + 1);
    $('bank').textContent = money(game.prize);
    $('category').textContent =
      game.question.category + ' / FOR ' + money(prizes[game.index]);
    $('question').textContent = game.question.text;
    $('fifty').disabled = game.fiftyUsed;
    $('answers').replaceChildren();
    game.question.choices.forEach((choice, i) => {
      const b = document.createElement('button');
      b.className = 'answer';
      b.hidden = game.hidden.includes(i);
      const label = document.createElement('b');
      label.textContent = 'ABCD'[i] + ': ';
      b.append(label, document.createTextNode(choice));
      b.onclick = () =>
        run(async () =>
          render(
            await request('games/' + game.id + '/answer', {
              choice: i,
              index: game.index,
            }),
          ),
        );
      $('answers').append(b);
    });
  } else {
    saveId(null);
    $('result-title').textContent =
      game.status === 'won'
        ? 'A budget millionaire is born!'
        : game.status === 'walked'
          ? 'A sensible exit.'
          : 'The budget has run out.';
    $('result-copy').textContent =
      game.player +
      ', you leave with ' +
      money(game.prize) +
      ' in imaginary winnings.';
    scores();
  }
  $('notice').textContent = data.feedback
    ? data.feedback.correct
      ? 'Correct! Next question.'
      : 'Wrong answer. The answer was: ' + data.feedback.answer
    : '';
}
async function scores() {
  try {
    const rows = await request('leaderboard');
    $('scores').replaceChildren();
    rows.forEach((row) => {
      const li = document.createElement('li');
      li.textContent = row.player + ' — ' + money(row.prize);
      $('scores').append(li);
    });
    $('score-note').textContent = rows.length
      ? 'Highest score per player. Names are case-insensitive.'
      : 'No legends yet. Be the first.';
  } catch {
    $('score-note').textContent =
      'Leaderboard unavailable. Check the database connection.';
  }
}
$('clear-database').onclick = () => {
  if (
    !window.confirm(
      'Clear all saved games and leaderboard scores for everyone? This cannot be undone.',
    )
  )
    return;
  run(async () => {
    await request('database/clear', { confirmation: 'CLEAR ALL GAMES' });
    saveId(null);
    game = null;
    $('lobby').hidden = false;
    $('game').hidden = true;
    $('result').hidden = true;
    $('resume').hidden = true;
    ladder();
    await scores();
    $('notice').textContent = 'All saved games and scores have been cleared.';
  });
};
$('start-form').onsubmit = (e) => {
  e.preventDefault();
  run(async () => {
    $('notice').textContent = 'Calling the question department…';
    render(await request('games', { player: $('player').value }));
  });
};
$('fifty').onclick = () =>
  run(async () => render(await request('games/' + game.id + '/fifty', {})));
$('walk').onclick = () =>
  run(async () => render(await request('games/' + game.id + '/walk', {})));
$('again').onclick = () => {
  game = null;
  $('lobby').hidden = false;
  $('game').hidden = true;
  $('result').hidden = true;
  $('resume').hidden = true;
  $('notice').textContent = '';
  ladder();
  $('player').focus();
};
$('resume').hidden = !storedId();
$('resume').onclick = () =>
  run(async () => {
    try {
      render(await request('games/' + storedId()));
    } catch (e) {
      saveId(null);
      $('resume').hidden = true;
      throw e;
    }
  });
ladder();
scores();
