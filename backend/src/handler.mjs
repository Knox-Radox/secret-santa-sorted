import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { drawAssignments, repairAfterDropout } from './draw.mjs';
import { ensureTable, get, put, del, query } from './db.mjs';

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const MAX_PEOPLE = 50;

class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
const fail = (status, code, message) => { throw new ApiError(status, code, message); };

const hash = (token) => createHash('sha256').update(token).digest('hex');
const exKey = (code) => `EX#${code}`;

function text(value, field, max = 200, required = true) {
  const clean = String(value ?? '').trim().slice(0, max);
  if (required && !clean) fail(400, 'INVALID', `${field} is required`);
  return clean;
}

async function newToken(code, role, pid) {
  const token = randomBytes(18).toString('base64url');
  await put({ PK: `TOKEN#${hash(token)}`, SK: 'TOKEN', code, role, pid });
  return token;
}

async function load(code) {
  const items = await query(exKey(code));
  const meta = items.find((i) => i.SK === 'META');
  if (!meta) fail(404, 'NOT_FOUND', 'Exchange not found');
  const people = items.filter((i) => i.SK.startsWith('P#'));
  return {
    code,
    meta,
    people,
    active: people.filter((p) => p.status === 'ACTIVE'),
    exclusions: items.filter((i) => i.SK.startsWith('X#')).map((i) => [i.a, i.b]),
    assignment: Object.fromEntries(items.filter((i) => i.SK.startsWith('A#')).map((i) => [i.SK.slice(2), i.receiverId])),
  };
}

async function auth(token, role) {
  const item = await get(`TOKEN#${hash(token)}`, 'TOKEN');
  if (!item || item.role !== role) fail(404, 'NOT_FOUND', 'This link is not valid');
  return item;
}

const exchangeInfo = ({ meta }) => ({
  name: meta.name,
  budget: meta.budget,
  currency: meta.currency,
  giftDate: meta.giftDate,
  status: meta.status,
});

const nameList = (names) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

function impossibleMessage(ex, blocked) {
  const names = blocked.map((id) => ex.people.find((p) => p.pid === id)?.name).filter(Boolean);
  return `No valid draw: ${nameList(names)} ${names.length === 1 ? 'has' : 'have'} too few people they are allowed to draw. Remove one of their exclusions.`;
}

const routes = [
  ['POST', /^\/exchanges$/, async (_, body) => {
    const budget = Number(body.budget);
    if (!(budget > 0)) fail(400, 'INVALID', 'Budget must be a positive number');
    let code;
    do {
      code = Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
    } while (await get(exKey(code), 'META'));
    await put({
      PK: exKey(code), SK: 'META',
      name: text(body.name, 'Name', 80),
      budget,
      currency: text(body.currency || 'INR', 'Currency', 3),
      giftDate: text(body.giftDate, 'Gift date', 10),
      status: 'OPEN',
      createdAt: new Date().toISOString(),
    });
    return { code, adminToken: await newToken(code, 'ADMIN') };
  }],

  ['GET', /^\/exchanges\/([A-Z0-9]{6})$/, async ([code]) => {
    const ex = await load(code);
    return { ...exchangeInfo(ex), count: ex.active.length };
  }],

  ['POST', /^\/exchanges\/([A-Z0-9]{6})\/join$/, async ([code], body) => {
    const ex = await load(code);
    if (ex.meta.status === 'DRAWN') fail(409, 'ALREADY_DRAWN', 'Names have already been drawn');
    if (ex.active.length >= MAX_PEOPLE) fail(409, 'FULL', 'This exchange is full');
    const pid = randomUUID().slice(0, 8);
    await put({
      PK: exKey(code), SK: `P#${pid}`, pid,
      name: text(body.name, 'Name', 60),
      city: text(body.city, 'City', 60),
      wishlist: text(body.wishlist, 'Wishlist', 1000, false),
      shippingNote: text(body.shippingNote, 'Shipping note', 500, false),
      status: 'ACTIVE',
      giftUpdated: false,
    });
    return { token: await newToken(code, 'PARTICIPANT', pid) };
  }],

  ['GET', /^\/me\/([\w-]+)$/, async ([token]) => {
    const { code, pid } = await auth(token, 'PARTICIPANT');
    const ex = await load(code);
    const me = ex.people.find((p) => p.pid === pid);
    const receiver = ex.people.find((p) => p.pid === ex.assignment[pid]);
    return {
      exchange: exchangeInfo(ex),
      me: { name: me.name, city: me.city, wishlist: me.wishlist, shippingNote: me.shippingNote, status: me.status },
      participants: ex.active.map((p) => ({ name: p.name, city: p.city })),
      assignment: receiver
        ? { name: receiver.name, city: receiver.city, wishlist: receiver.wishlist, shippingNote: receiver.shippingNote }
        : null,
      updated: Boolean(me.giftUpdated),
    };
  }],

  ['PUT', /^\/me\/([\w-]+)$/, async ([token], body) => {
    const { code, pid } = await auth(token, 'PARTICIPANT');
    const me = await get(exKey(code), `P#${pid}`);
    await put({
      ...me,
      city: text(body.city, 'City', 60),
      wishlist: text(body.wishlist, 'Wishlist', 1000, false),
      shippingNote: text(body.shippingNote, 'Shipping note', 500, false),
    });
    return { ok: true };
  }],

  ['POST', /^\/me\/([\w-]+)\/seen$/, async ([token]) => {
    const { code, pid } = await auth(token, 'PARTICIPANT');
    const me = await get(exKey(code), `P#${pid}`);
    await put({ ...me, giftUpdated: false });
    return { ok: true };
  }],

  // The organizer view never includes assignments or wishlist text.
  ['GET', /^\/admin\/([\w-]+)$/, async ([token]) => {
    const { code } = await auth(token, 'ADMIN');
    const ex = await load(code);
    return {
      code,
      exchange: exchangeInfo(ex),
      participants: ex.people.map((p) => ({
        pid: p.pid, name: p.name, city: p.city, status: p.status, hasWishlist: Boolean(p.wishlist),
      })),
      exclusions: ex.exclusions,
    };
  }],

  ['POST', /^\/admin\/([\w-]+)\/exclusions$/, async ([token], body) => {
    const { code } = await auth(token, 'ADMIN');
    const ex = await load(code);
    if (ex.meta.status === 'DRAWN') fail(409, 'ALREADY_DRAWN', 'Names have already been drawn');
    const ids = ex.active.map((p) => p.pid);
    const [a, b] = [body.a, body.b].sort();
    if (a === b || !ids.includes(a) || !ids.includes(b)) fail(400, 'INVALID', 'Pick two different people');
    await put({ PK: exKey(code), SK: `X#${a}#${b}`, a, b });
    return { ok: true };
  }],

  ['DELETE', /^\/admin\/([\w-]+)\/exclusions\/(\w+)\/(\w+)$/, async ([token, x, y]) => {
    const { code } = await auth(token, 'ADMIN');
    const [a, b] = [x, y].sort();
    await del(exKey(code), `X#${a}#${b}`);
    return { ok: true };
  }],

  ['POST', /^\/admin\/([\w-]+)\/draw$/, async ([token]) => {
    const { code } = await auth(token, 'ADMIN');
    const ex = await load(code);
    if (ex.meta.status === 'DRAWN') fail(409, 'ALREADY_DRAWN', 'Names have already been drawn');
    if (ex.active.length < 3) fail(409, 'TOO_FEW', 'You need at least 3 people to draw names');
    const result = drawAssignments(ex.active.map((p) => p.pid), ex.exclusions);
    if (!result.ok) fail(409, 'IMPOSSIBLE', impossibleMessage(ex, result.blocked));
    for (const [giver, receiverId] of Object.entries(result.assignment)) {
      await put({ PK: exKey(code), SK: `A#${giver}`, receiverId });
    }
    await put({ ...ex.meta, status: 'DRAWN' });
    return { ok: true, count: ex.active.length };
  }],

  ['POST', /^\/admin\/([\w-]+)\/remove\/(\w+)$/, async ([token, pid]) => {
    const { code } = await auth(token, 'ADMIN');
    const ex = await load(code);
    const person = ex.active.find((p) => p.pid === pid);
    if (!person) fail(404, 'NOT_FOUND', 'No such participant');
    let changed = [];
    if (ex.meta.status === 'DRAWN') {
      if (ex.active.length <= 3) fail(409, 'TOO_FEW', 'At least 3 people must remain');
      const result = repairAfterDropout(ex.assignment, pid, ex.exclusions);
      if (!result.ok) fail(409, 'IMPOSSIBLE', 'The draw cannot be repaired with the current exclusions. Remove one and try again.');
      changed = result.changed;
      for (const giver of changed) {
        await put({ PK: exKey(code), SK: `A#${giver}`, receiverId: result.assignment[giver] });
        await put({ ...ex.people.find((p) => p.pid === giver), giftUpdated: true });
      }
      await del(exKey(code), `A#${pid}`);
    }
    for (const [a, b] of ex.exclusions.filter((pair) => pair.includes(pid))) {
      await del(exKey(code), `X#${a}#${b}`);
    }
    await put({ ...person, status: 'DROPPED' });
    return { ok: true, changedCount: changed.length };
  }],
];

const reply = (statusCode, body) => ({
  statusCode,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export async function handler(event) {
  const method = event.requestContext.http.method;
  const path = event.rawPath.replace(/^\/api(?=\/)/, '');
  try {
    await ensureTable();
    for (const [verb, pattern, action] of routes) {
      const match = verb === method && path.match(pattern);
      if (!match) continue;
      const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString() : event.body;
      let body;
      try {
        body = JSON.parse(raw || '{}') ?? {};
      } catch {
        fail(400, 'INVALID', 'Body must be JSON');
      }
      return reply(200, await action(match.slice(1), body));
    }
    fail(404, 'NOT_FOUND', 'No such route');
  } catch (error) {
    if (error instanceof ApiError) return reply(error.status, { error: error.code, message: error.message });
    console.error(error);
    return reply(500, { error: 'SERVER_ERROR', message: 'Something went wrong' });
  }
}
