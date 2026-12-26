// Ayurveda quiz and memory match. Both draw into their own panel.
import { sound } from './audio.js';
import { ICONS } from './config.js';
const $ = (id) => document.getElementById(id), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s !== undefined) e.textContent = s; return e; };
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const LEVELS = ['Easy', 'Medium', 'Hard'];

// first answer is the right one; answers are shuffled when shown
export const QUESTIONS = [[
  ['What does the word Ayurveda mean?', 'Knowledge of life', 'Power of plants', 'Art of cooking', 'Science of sleep'],
  ['In which country did Ayurveda begin?', 'India', 'Greece', 'Egypt', 'Japan'],
  ['Which plant is also called holy basil?', 'Tulsi', 'Neem', 'Brahmi', 'Hibiscus'],
  ['Which plant has thick leaves filled with clear gel?', 'Aloe vera', 'Turmeric', 'Amla', 'Neem'],
  ['What colour is turmeric powder?', 'Golden yellow', 'Dark green', 'White', 'Blue'],
  ['How many doshas does Ayurveda describe?', 'Three', 'Two', 'Seven', 'Ten'],
  ['What does "pancha" mean in Panchakarma?', 'Five', 'Water', 'Oil', 'Healing'],
  ['What is Abhyanga?', 'A massage with warm oil', 'A breathing exercise', 'A kind of tea', 'A yoga pose'],
  ['Which tree is famous for its very bitter leaves?', 'Neem', 'Mango', 'Coconut', 'Jackfruit'],
  ['What is another name for amla?', 'Indian gooseberry', 'Holy basil', 'Star fruit', 'Wild ginger'],
], [
  ['What are the names of the three doshas?', 'Vata, Pitta, Kapha', 'Agni, Ama, Ojas', 'Tulsi, Neem, Amla', 'Rasa, Guna, Virya'],
  ['In Shirodhara, where is the stream of oil poured?', 'On the forehead', 'On the hands', 'On the feet', 'On the back'],
  ['What kind of therapy is Swedana?', 'Herbal steam', 'Cold water', 'Mud bath', 'Sun bath'],
  ['What is a kashayam?', 'A herbal decoction', 'A medicated oil', 'A dry powder', 'A herbal soap'],
  ['What is a thailam?', 'A medicated oil', 'A herbal tea', 'A sweet paste', 'A massage tool'],
  ['What is the carved wooden treatment table called?', 'Droni', 'Veena', 'Uruli', 'Chakra'],
  ['Which three fruits make Triphala?', 'Amla, haritaki, bibhitaki', 'Mango, banana, papaya', 'Lemon, lime, orange', 'Fig, date, grape'],
  ['Which small herb of wet ground is classic in hair oils?', 'Brahmi', 'Ashwagandha', 'Pepper', 'Cardamom'],
  ['In which form is a choornam?', 'Powder', 'Oil', 'Syrup', 'Smoke'],
  ['Which part of the turmeric plant becomes the spice?', 'The underground stem', 'The flower', 'The leaf', 'The seed'],
], [
  ['Which classical text is best known for surgery?', 'Sushruta Samhita', 'Arthashastra', 'Natya Shastra', 'Panchatantra'],
  ['Who is the author linked with Ashtanga Hridayam?', 'Vagbhata', 'Kalidasa', 'Patanjali', 'Aryabhata'],
  ['Which dosha is linked with movement?', 'Vata', 'Pitta', 'Kapha', 'None of them'],
  ['Which dosha is linked with digestion and transformation?', 'Pitta', 'Vata', 'Kapha', 'All of them'],
  ['Nasya is a therapy given through the...', 'Nose', 'Ears', 'Skin', 'Feet'],
  ['Which Panchakarma therapy is a medicated enema?', 'Basti', 'Nasya', 'Vamana', 'Virechana'],
  ['What is the botanical name of tulsi?', 'Ocimum tenuiflorum', 'Azadirachta indica', 'Curcuma longa', 'Bacopa monnieri'],
  ['Withania somnifera is better known as...', 'Ashwagandha', 'Brahmi', 'Neem', 'Tulsi'],
  ['How is an arishtam prepared?', 'By fermentation', 'By freezing', 'By smoking', 'By grinding dry seeds'],
  ['What does "agni" refer to in Ayurveda?', 'The digestive fire', 'The breath', 'The bones', 'The mind'],
]];
export const QUIZ_SCORES = [['Midhuna', 900], ['Aneesa', 860], ['Suhana', 610], ['Sandra', 340], ['Musaamil', 180]];
export const MEMORY_SCORES = [['Sandra', 900], ['Aneesa', 820], ['Safwan', 700], ['Fargan', 666], ['Musaamil', 250]];

let timer = 0, live = null; export const stopMini = () => { cancelAnimationFrame(timer); live = null; };
export function scoreTable(list, mine, fmt = (x) => x, low = false) { const t = el('ol', 'scores'), a = [...list.map(([n, s]) => [n, s, 0])]; if (mine !== undefined && mine !== null) a.push(['You', mine, 1]); a.sort((p, q) => (low ? p[1] - q[1] : q[1] - p[1])); a.forEach(([n, s, me]) => { const l = el('li', me ? 'me' : ''); l.append(el('span', '', n), el('b', '', fmt(s))); t.append(l); }); return t; }
const levelPick = (box, title, text, best, start, extra) => { box.replaceChildren(el('h2', '', title), el('p', '', text)); const r = el('div', 'levels'); LEVELS.forEach((n, i) => { const b = el('button', 'btn' + (i ? '' : ' gold'), n); b.append(el('small', '', extra[i])); b.onclick = () => { sound.click(); start(i); }; r.append(b); }); box.append(r, el('h3', '', 'High scores'), best); const c = el('button', 'btn', 'Close'); c.onclick = () => $('veil').dispatchEvent(new Event('closepanel')); box.append(c); };

export function quiz(X) {
  const box = $('quizbox'), show = () => { stopMini(); levelPick(box, 'Ayurveda quiz', 'Ten questions. Quick answers and streaks score more.', scoreTable(QUIZ_SCORES, X.G.games.quiz && X.G.games.quiz.best), go, ['20 seconds each', '15 seconds each', '10 seconds each']); };
  const go = (lv) => { const qs = shuffle(QUESTIONS[lv]), T = [20, 15, 10][lv]; let i = 0, score = 0, right = 0, streak = 0;
    const next = () => { if (i >= qs.length) return end(); const [q, ...a] = qs[i], good = a[0]; box.replaceChildren(); const top = el('div', 'qtop'); top.append(el('span', '', `Question ${i + 1} of 10`), el('b', 'qs', `${score} points`)); const bar = el('div', 'tbar'), fill = el('i'); bar.append(fill); const g = el('div', 'answers'), note = el('p', 'qnote', '\u00a0'); let done = false; const t0 = performance.now(); const me = live = {};
      const ans = (b, txt) => { if (done) return; done = true; cancelAnimationFrame(timer); const left = Math.max(0, 1 - (performance.now() - t0) / 1000 / T), ok = txt === good; [...g.children].forEach((c) => { c.disabled = true; if (c.dataset.a === good) c.classList.add('ok'); }); if (ok) { right++; streak++; const p = 60 + Math.round(left * 30) + Math.min(30, (streak - 1) * 5); score += p; note.textContent = `Correct! +${p}` + (streak > 2 ? `. ${streak} in a row!` : ''); note.className = 'qnote good'; sound.coin(); } else { streak = 0; if (b) b.classList.add('no'); note.textContent = txt === null ? `Time is up. The answer is ${good}.` : `Not quite. The answer is ${good}.`; note.className = 'qnote bad'; sound.wrong(); } top.lastChild.textContent = `${score} points`; i++; setTimeout(() => { if (live === me) next(); }, ok ? 1100 : 2300); };
      shuffle(a).forEach((t) => { const b = el('button', 'ans', t); b.dataset.a = t; b.onclick = () => ans(b, t); g.append(b); }); box.append(top, bar, el('h3', 'qq', q), g, note); const quit = el('button', 'link', 'Stop the quiz'); quit.onclick = show; box.append(quit);
      const tick = () => { if (live !== me) return; const l = 1 - (performance.now() - t0) / 1000 / T; fill.style.width = Math.max(0, l * 100) + '%'; fill.className = l < .3 ? 'low' : ''; if (l <= 0) ans(null, null); else timer = requestAnimationFrame(tick); }; timer = requestAnimationFrame(tick); };
    const end = () => { stopMini(); const old = X.G.games.quiz, best = Math.max(score, old ? old.best : 0); X.G.games.quiz = { best, right: Math.max(right, old ? old.right : 0), level: Math.max(lv, old ? old.level : 0) }; const pts = Math.round(score / 10) * (lv + 1); X.points(pts); right >= 6 ? sound.win() : sound.goal(); if (right >= 6) X.confetti(); box.replaceChildren(el('h2', '', right >= 8 ? 'Brilliant!' : right >= 5 ? 'Well done!' : 'Good try!'), el('p', 'lead', `${right} of 10 right on ${LEVELS[lv].toLowerCase()}`)); const st = el('div', 'stats'); for (const [a, b] of [[score, 'Quiz score'], [best, 'Best score'], ['+' + pts, 'Game points']]) { const d = el('div'); d.append(el('b', '', a), el('span', '', b)); st.append(d); } box.append(st, scoreTable(QUIZ_SCORES, best)); const r = el('div', 'row'), a = el('button', 'btn gold', 'Play again'), c = el('button', 'btn', 'Close'); a.onclick = show; c.onclick = () => $('veil').dispatchEvent(new Event('closepanel')); r.append(a, c); box.append(r); X.check(); };
    next(); };
  show();
}

const S = (b, bg) => `<svg viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="22" fill="${bg}"/>${b}</svg>`;
const pet = (n, r, c, w = 5, l = 11) => Array.from({ length: n }, (_, i) => `<ellipse cx="24" cy="${24 - r}" rx="${w}" ry="${l}" fill="${c}" transform="rotate(${i * 360 / n} 24 24)"/>`).join('');
export const CARDS = {
  Tulsi: S('<path d="M24 42V16" stroke="#2f6b2c" stroke-width="2"/><path d="M24 34c-9 1-12-4-12-8 7-1 11 2 12 8zm0 0c9 1 12-4 12-8-7-1-11 2-12 8zM24 25c-7 0-9-4-9-7 5 0 8 2 9 7zm0 0c7 0 9-4 9-7-5 0-8 2-9 7z" fill="#4e9a45"/><path d="M24 17V6" stroke="#8a55a0" stroke-width="4"/>', '#e4f0d2'),
  'Aloe vera': S('<path d="M24 42c-3-12-3-22 0-34 3 12 3 22 0 34zM24 42C18 36 12 26 11 14c7 6 12 17 13 28zm0 0c6-6 12-16 13-28-7 6-12 17-13 28zM24 42C16 40 9 34 6 26c8 2 15 8 18 16zm0 0c8-2 15-8 18-16-8 2-15 8-18 16z" fill="#5da57c" stroke="#2f6f4e"/>', '#f7efcf'),
  Lotus: S(pet(1, 0, '#fff') + '<path d="M24 36C14 36 6 30 5 21c8 1 14 5 19 15zm0 0c10 0 18-6 19-15-8 1-14 5-19 15z" fill="#f49ac0"/><path d="M24 36c-7-4-11-11-10-20 6 4 10 11 10 20zm0 0c7-4 11-11 10-20-6 4-10 11-10 20z" fill="#f7b6d2"/><path d="M24 36c-5-7-5-17 0-26 5 9 5 19 0 26z" fill="#ffd9e8"/><path d="M8 39h32" stroke="#3f8f6a" stroke-width="3"/>', '#d5ecea'),
  Hibiscus: S(pet(5, 10, '#e2364a', 7, 10) + '<path d="M24 24l7-14" stroke="#ffd45e" stroke-width="3"/><circle cx="31.500" cy="9.500" r="2.500" fill="#ffd45e"/><circle cx="24" cy="24" r="3" fill="#8f1f30"/>', '#e4f0d2'),
  Turmeric: S('<path d="M9 30c3-6 9-4 12-8s8-9 12-6 0 7 3 9 5 6 1 9-8-1-12 2-7 6-11 4-7-5-5-10z" fill="#e8961e" stroke="#a65c10" stroke-width="1.500"/><path d="M17 27l3 6M26 21l4 6M33 27l2 4" stroke="#a65c10" stroke-width="1.500"/><circle cx="36" cy="16" r="5" fill="#ffc22e"/>', '#fbe8c4'),
  Amla: S('<circle cx="18" cy="28" r="9" fill="#b9d468"/><circle cx="32" cy="30" r="8" fill="#a5c552"/><path d="M18 19v18M12 22c3 4 3 9 0 13M24 22c-3 4-3 9 0 13" stroke="#8aa93c"/><path d="M8 11c12-4 22-2 32 4" stroke="#6e523a" stroke-width="2.500"/><path d="M18 19V10M31 22V12" stroke="#6e523a" stroke-width="1.500"/><path d="M13 12l-3 5M22 10l1 5M27 11l-2 5M36 14l1 5" stroke="#5c9440" stroke-width="3"/>', '#f3f0d8'),
  Neem: S('<path d="M10 38C20 34 32 24 38 9" stroke="#3f6a2e" stroke-width="2"/><path d="M14 36c-4-5-4-9-2-12 4 3 5 8 2 12zM21 31c-4-5-4-10-1-13 4 3 4 9 1 13zM28 25c-3-5-2-10 1-13 3 4 3 9-1 13zM16 36c4 4 9 4 12 2-3-4-8-5-12-2zM23 30c4 4 9 3 12 1-3-4-8-4-12-1zM29 23c4 3 8 3 11 0-3-3-8-3-11 0z" fill="#5a9a3c"/>', '#e6eed6'),
  'Brass lamp': S('<path d="M24 38V18M16 41h16M12 19h24c-2 5-6 7-12 7s-10-2-12-7z" stroke="#b67a18" stroke-width="3" fill="#e3ab33"/><path d="M24 5c4 5 4 9 0 11-4-2-4-6 0-11z" fill="#ff8a2a"/><path d="M24 10c2 2 2 4 0 6-2-2-2-4 0-6z" fill="#ffe08a"/>', '#0d4a35'),
  'Herbal oil': S('<rect x="19" y="6" width="10" height="7" rx="2" fill="#5a3218"/><path d="M20 13h8v4c6 3 8 6 8 11v10a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V28c0-5 2-8 8-11z" fill="#fff6dd"/><path d="M15 28h18v9a2 2 0 0 1-2 2H17a2 2 0 0 1-2-2z" fill="#d9902a"/>', '#f2c9a0'),
  'Mortar and pestle': S('<path d="M31 5l5 3-10 17-5-2z" fill="#a9713f"/><path d="M8 22h32c0 9-5 15-11 17v3H19v-3C13 37 8 31 8 22z" fill="#8b8f94" stroke="#5d6166" stroke-width="1.500"/><path d="M13 22c4-4 18-4 22 0" fill="#6fae4c"/>', '#efe4cc'),
  'Herbal tea': S('<path d="M9 20h24v9a10 10 0 0 1-10 10h-4A10 10 0 0 1 9 29z" fill="#fff"/><path d="M33 23h3a5 5 0 0 1 0 10h-4" stroke="#fff" stroke-width="3"/><path d="M12 24h18v3H12z" fill="#a8642a"/><path d="M16 15c-3-4 3-5 0-9M24 15c-3-4 3-5 0-9" stroke="#fff" stroke-width="2.400"/>', '#2f7d5b'),
  Coconut: S('<circle cx="24" cy="26" r="15" fill="#6b4226"/><path d="M10 22a15 15 0 0 0 28 0c-6-7-22-7-28 0z" fill="#fffdf3"/><path d="M14 22c5-4 15-4 20 0-4 4-16 4-20 0z" fill="#d9efe8"/><path d="M27 12c4-7 10-8 14-6-4 1-8 4-10 9" fill="#5a9a3c"/>', '#cfe6f0'),
};
export function memory(X) {
  const box = $('membox'), show = () => { stopMini(); levelPick(box, 'Memory match', 'Turn over two cards at a time and find all the pairs.', scoreTable(MEMORY_SCORES, X.G.games.memory && X.G.games.memory.best), go, ['6 pairs', '8 pairs', '12 pairs']); };
  const go = (lv) => { const n = [6, 8, 12][lv], names = shuffle(Object.keys(CARDS)).slice(0, n), deck = shuffle([...names, ...names]); let open = [], moves = 0, found = 0, t0 = performance.now(), lock = false; const me = live = {}; const calc = () => Math.max(50, 1000 + lv * 150 - Math.max(0, moves - n) * 22 - Math.floor((performance.now() - t0) / 1000) * 3);
    box.replaceChildren(); const top = el('div', 'qtop'), a = el('span', '', '0:00'), b = el('span', '', '0 moves'), c = el('b', 'qs', ''); top.append(a, b, c); const g = el('div', 'cards l' + lv);
    deck.forEach((k, i) => { const d = el('button', 'card'); d.setAttribute('aria-label', `Card ${i + 1}`); const f = el('span', 'front'); f.innerHTML = CARDS[k]; f.append(el('small', '', k)); const bk = el('span', 'back'); d.append(f, bk); d.dataset.k = k; d.onclick = () => { if (lock || d.classList.contains('up') || live !== me) return; sound.flip(); d.classList.add('up'); d.setAttribute('aria-label', k); open.push(d); if (open.length < 2) return; moves++; b.textContent = `${moves} moves`; const [p, q] = open; open = []; if (p.dataset.k === q.dataset.k) { found++; setTimeout(() => { p.classList.add('hit'); q.classList.add('hit'); sound.coin(); }, 260); if (found === n) setTimeout(() => live === me && end(), 900); } else { lock = true; setTimeout(() => { for (const x of [p, q]) { x.classList.remove('up'); x.setAttribute('aria-label', 'Card'); } lock = false; }, 820); } }; g.append(d); });
    box.append(top, g); const quit = el('button', 'link', 'Stop the game'); quit.onclick = show; box.append(quit); const tick = () => { if (live !== me || found === n) return; a.textContent = X.time((performance.now() - t0) / 1000); c.textContent = `${calc()} points`; timer = requestAnimationFrame(tick); }; tick();
    const end = () => { const score = calc(), sec = (performance.now() - t0) / 1000; stopMini(); const old = X.G.games.memory, best = Math.max(score, old ? old.best : 0); X.G.games.memory = { best, level: Math.max(lv, old ? old.level : 0) }; const pts = Math.round(score / 10); X.points(pts); sound.win(); X.confetti(); box.replaceChildren(el('h2', '', 'All pairs found!'), el('p', 'lead', `${moves} moves in ${X.time(sec)}`)); const st = el('div', 'stats'); for (const [q, w] of [[score, 'Score'], [best, 'Best score'], ['+' + pts, 'Game points']]) { const d = el('div'); d.append(el('b', '', q), el('span', '', w)); st.append(d); } box.append(st, scoreTable(MEMORY_SCORES, best)); const r = el('div', 'row'), y = el('button', 'btn gold', 'Play again'), z = el('button', 'btn', 'Close'); y.onclick = show; z.onclick = () => $('veil').dispatchEvent(new Event('closepanel')); r.append(y, z); box.append(r); X.check(); }; };
  show();
}
