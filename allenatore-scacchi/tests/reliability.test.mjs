import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { Chess } from '../vendor/chess.js';
import { contestoPosizione } from '../insight.js';

test('en passant identifica la casa del pedone catturato', () => {
  const game = new Chess('4k3/8/8/8/3p4/8/2P5/4K3 w - - 0 1');
  const before = game.fen();
  const move = game.move('c4');
  const context = contestoPosizione(move, before, game.fen()).join(' ');
  assert.match(context, /dxc3.*pedone in c4/);
});

test('rilevamento accetta sottopagine computer e rifiuta altre modalità', async () => {
  const source = await readFile(new URL('../content.js', import.meta.url), 'utf8');
  let listener;
  const location = { pathname: '/play/computer/bot' };
  const chrome = { runtime: { onMessage: { addListener(fn) { listener = fn; } } } };
  const board = { classList: { contains: () => false }, querySelectorAll: () => [
    { classList: ['wk', 'square-51'] }, { classList: ['bk', 'square-58'] }
  ] };
  const document = { querySelectorAll: () => [{ ...board, querySelector: () => true }] };
  runInNewContext(source, { chrome, document, location });
  let result;
  listener({ type: 'board' }, {}, value => { result = value; });
  assert.equal(result.placement, '4k3/8/8/8/8/8/8/4K3');
  location.pathname = '/play/computerized';
  listener({ type: 'board' }, {}, value => { result = value; });
  assert.equal(result.error, 'Modalità non riconosciuta.');
});
