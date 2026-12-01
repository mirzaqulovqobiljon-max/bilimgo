import { randomInt, randomUUID } from 'node:crypto';
export const ROUND_MS = 30000;
export const ROUND_COUNT = 5;
export function score({ correct, remainingMs, durationMs, hard = false, speed = true }) {
  if (!Number.isFinite(remainingMs) || !Number.isFinite(durationMs) || durationMs <= 0) throw new TypeError('Vaqt noto‘g‘ri');
  if (!correct || remainingMs <= 0) return 0;
  return 100 + (speed ? Math.floor(50 * Math.min(remainingMs, durationMs) / durationMs) : 0) + (hard ? 25 : 0);
}
function makeQuestion() {
  const a = randomInt(3, 20), b = randomInt(2, 13), c = randomInt(1, 10);
  const answer = a * b + c;
  const options = [answer, answer + 1, answer + b, answer - 1];
  for (let i = options.length - 1; i > 0; i--) { const j = randomInt(i + 1); [options[i], options[j]] = [options[j], options[i]]; }
  return { id: randomUUID(), prompt: `${a} × ${b} + ${c} = ?`, answer, options, explanation: `${a} × ${b} = ${a*b}; ${a*b} + ${c} = ${answer}.` };
}
export function createSession(now = Date.now()) {
  return { token: randomUUID(), createdAt: now, questions: Array.from({length: ROUND_COUNT}, makeQuestion), index: 0, startedAt: now, result: null, total: 0, correct: 0, done: false };
}
export function snapshot(s, now = Date.now()) {
  const q = s.questions[s.index];
  return { round: s.index + 1, count: ROUND_COUNT, total: s.total, correct: s.correct, done: s.done, result: s.result, remainingMs: Math.max(0, ROUND_MS - (now - s.startedAt)), question: s.done ? null : { id: q.id, prompt: q.prompt, options: q.options } };
}
export function submit(s, { questionId, option }, now = Date.now()) {
  const q = s.questions[s.index];
  if (s.done || questionId !== q.id) throw new Error('ROUND');
  if (s.result) return snapshot(s, now);
  const remainingMs = ROUND_MS - (now - s.startedAt);
  if (remainingMs > 0 && !q.options.includes(option)) throw new Error('OPTION');
  const correct = remainingMs > 0 && option === q.answer;
  const points = score({ correct, remainingMs, durationMs: ROUND_MS });
  s.total += points; s.correct += Number(correct);
  s.result = { correct, expired: remainingMs <= 0, points, answer: q.answer, explanation: q.explanation };
  return snapshot(s, now);
}
export function next(s, now = Date.now()) {
  if (s.done) return snapshot(s, now);
  if (!s.result) throw new Error('ROUND');
  if (s.index + 1 === ROUND_COUNT) s.done = true;
  else { s.index++; s.startedAt = now; s.result = null; }
  return snapshot(s, now);
}
