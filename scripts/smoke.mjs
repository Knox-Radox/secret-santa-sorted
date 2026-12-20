// End-to-end check against a running API.
import assert from 'node:assert/strict';

const API = process.env.API || 'http://localhost:3001';
async function call(method, path, body, expect = 200) {
  const res = await fetch(API + path, { method, body: body && JSON.stringify(body) });
  const data = await res.json();
  assert.equal(res.status, expect, `${method} ${path.split('/')[1]}: ${JSON.stringify(data)}`);
  return data;
}

const { code, adminToken } = await call('POST', '/exchanges', { name: 'Smoke test', budget: 500, giftDate: '2026-12-25' });
const tokens = {};
for (const name of ['A', 'B', 'C', 'D', 'E']) {
  tokens[name] = (await call('POST', `/exchanges/${code}/join`, { name, city: `City ${name}`, wishlist: `wish-${name}` })).token;
}
const admin = `/admin/${adminToken}`;
const pid = Object.fromEntries((await call('GET', admin)).participants.map((p) => [p.name, p.pid]));
for (const other of ['B', 'C', 'D', 'E']) await call('POST', `${admin}/exclusions`, { a: pid.A, b: pid[other] });
await call('POST', `${admin}/draw`, {}, 409);
for (const other of ['C', 'D', 'E']) await call('DELETE', `${admin}/exclusions/${pid.A}/${pid[other]}`);
await call('POST', `${admin}/draw`, {});

const views = async (names) =>
  Object.fromEntries(await Promise.all(names.map(async (n) => [n, await call('GET', `/me/${tokens[n]}`)])));
function check(all) {
  const names = Object.keys(all);
  assert.deepEqual(names.map((n) => all[n].assignment.name).sort(), [...names].sort());
  for (const n of names) assert.notEqual(all[n].assignment.name, n);
  if (all.A && all.B) assert.ok(all.A.assignment.name !== 'B' && all.B.assignment.name !== 'A');
}
const before = await views(['A', 'B', 'C', 'D', 'E']);
check(before);

const organizer = JSON.stringify(await call('GET', admin));
assert.ok(!organizer.includes('assignment') && !organizer.includes('wish-'));

const { changedCount } = await call('POST', `${admin}/remove/${pid.E}`, {});
assert.ok(changedCount >= 1);
const after = await views(['A', 'B', 'C', 'D']);
check(after);
for (const n of Object.keys(after)) {
  assert.equal(after[n].updated, after[n].assignment.name !== before[n].assignment.name);
}
console.log(`PASS (dropout changed ${changedCount} assignment(s))`);
