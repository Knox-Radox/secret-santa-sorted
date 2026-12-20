import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawAssignments, repairAfterDropout } from '../src/draw.mjs';

function assertValid(assignment, ids, exclusions) {
  assert.deepEqual(Object.keys(assignment).sort(), [...ids].sort());
  assert.deepEqual(Object.values(assignment).sort(), [...ids].sort());
  for (const [g, r] of Object.entries(assignment)) {
    assert.notEqual(g, r);
    assert.ok(!exclusions.some(([a, b]) => (a === g && b === r) || (a === r && b === g)));
  }
}

test('random draws are always valid', () => {
  for (let run = 0; run < 300; run++) {
    const ids = Array.from({ length: 3 + (run % 23) }, (_, i) => `p${i}`);
    const exclusions = [];
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++)
        if (Math.random() < 0.15) exclusions.push([ids[i], ids[j]]);
    const result = drawAssignments(ids, exclusions);
    if (result.ok) assertValid(result.assignment, ids, exclusions);
  }
});

test('an impossible draw is reported with the blocked givers', () => {
  const result = drawAssignments(['a', 'b', 'c'], [['a', 'b']]);
  assert.equal(result.ok, false);
  assert.ok(result.blocked.length > 0);
});

test('splice changes exactly one person', () => {
  const result = repairAfterDropout({ a: 'b', b: 'c', c: 'd', d: 'a' }, 'b');
  assert.equal(result.strategy, 'splice');
  assert.deepEqual(result.changed, ['a']);
  assertValid(result.assignment, ['a', 'c', 'd'], []);
});

test('swap changes exactly two people when splicing is not allowed', () => {
  const start = { a: 'b', b: 'c', c: 'd', d: 'e', e: 'a' };
  const exclusions = [['a', 'c']];
  const result = repairAfterDropout(start, 'b', exclusions);
  assert.equal(result.strategy, 'swap');
  assert.equal(result.changed.length, 2);
  assertValid(result.assignment, ['a', 'c', 'd', 'e'], exclusions);
});

test('a dropout from a two-person loop is repaired', () => {
  const result = repairAfterDropout({ a: 'b', b: 'a', c: 'd', d: 'e', e: 'c' }, 'b');
  assert.equal(result.changed.length, 2);
  assertValid(result.assignment, ['a', 'c', 'd', 'e'], []);
});

test('an unrepairable dropout is reported', () => {
  const result = repairAfterDropout({ a: 'b', b: 'c', c: 'a' }, 'b', [['a', 'c']]);
  assert.equal(result.ok, false);
});
