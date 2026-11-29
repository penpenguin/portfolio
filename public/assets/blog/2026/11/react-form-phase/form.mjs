import assert from 'node:assert/strict';

function flags(s, event) {
  if (event === 'submit') return { ...s, isSending: true };
  if (event === 'ok') return { ...s, isSent: true };
  return s;
}

function phase(s, event) {
  if (s === 'typing' && event === 'submit') return 'sending';
  if (s === 'sending' && event === 'ok') return 'sent';
  return s;
}

const events = ['submit', 'ok'];
const broken = process.argv[2] === 'flags';
const result = broken
  ? events.reduce(flags, { isSending: false, isSent: false })
  : events.reduce(phase, 'typing');
const isSending = broken ? result.isSending : result === 'sending';
const isSent = broken ? result.isSent : result === 'sent';
console.log({ isSending, isSent });
assert.ok(!(isSending && isSent), '送信中と送信済みが重なった');
assert.ok(isSent);
assert.equal(phase('typing', 'ok'), 'typing');
