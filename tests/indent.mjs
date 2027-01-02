// Prüft, wohin else, elif, except und finally beim Tippen rücken (web/js/indent.js). Start: node tests/indent.mjs
import assert from 'node:assert';
import { placeFor } from '../web/js/indent.js';

const E = (n) => ' '.repeat(n);
for (const [above, text, wanted] of [
  [['if not move(East):', E(4) + 'while move(West):'], 'else:', null],            // steht richtig und bleibt (#314)
  [['if not move(East):', E(4) + 'while move(West):'], E(8) + 'else:', 0],
  [['if a:', E(4) + 'collect()'], E(4) + 'else:', 0],
  [['if a:', E(4) + 'if b:', E(8) + 'collect()'], E(8) + 'else:', 4],            // zum nächsten if
  [['if a:', E(4) + 'if b:', E(8) + 'collect()'], E(4) + 'else:', null],          // mehrere passen: Es gilt, was der Spieler will
  [['if a:', E(4) + 'if b:', E(8) + 'collect()'], 'else:', null],
  [['if a:', E(4) + 'while b:', E(8) + 'collect()'], E(8) + 'else:', 0],
  [['if a:', E(4) + 'collect()', '', '# Notiz'], E(4) + 'elif b:', 0],
  [['if a:', E(4) + 'collect()', 'elif b:', E(4) + 'collect()'], E(4) + 'else:', 0],
  [['if a:', E(4) + 'collect()', 'move(North)'], E(4) + 'else:', null],            // kein if offen
  [['try:', E(4) + 'collect()'], E(4) + 'except GameError:', 0],
  [['try:', E(4) + 'collect()', 'except GameError:', E(4) + 'wait()'], E(4) + 'finally:', 0],
  [['while a:', E(4) + 'collect()'], E(4) + 'elsewhere = 1', null],
]) assert.strictEqual(placeFor(above, text), wanted, [...above, text].join('\n'));
console.log('ALLES OK');
