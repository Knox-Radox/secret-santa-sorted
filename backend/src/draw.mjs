// Draw engine: pure functions, no I/O.
import { randomInt } from 'node:crypto';

const defaultRng = (n) => randomInt(n);

export function shuffle(list, rng = defaultRng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeCanGive(exclusions) {
  const blocked = new Set();
  for (const [a, b] of exclusions) {
    blocked.add(`${a}|${b}`);
    blocked.add(`${b}|${a}`);
  }
  return (g, r) => g !== r && !blocked.has(`${g}|${r}`);
}

/**
 * Bipartite matching (Kuhn's augmenting paths) over givers and receivers.
 * The search is exhaustive, so a failure proves that no valid draw exists.
 * On failure, `blocked` is a group of givers who together can reach fewer
 * receivers than there are people in the group (Hall's theorem).
 */
export function drawAssignments(ids, exclusions = [], rng = defaultRng) {
  const canGive = makeCanGive(exclusions);
  const options = new Map(ids.map((g) => [g, shuffle(ids.filter((r) => canGive(g, r)), rng)]));
  const giverOf = new Map();

  for (const giver of shuffle(ids, rng)) {
    const seen = new Set();
    const visited = new Set();
    const augment = (g) => {
      visited.add(g);
      for (const r of options.get(g)) {
        if (seen.has(r)) continue;
        seen.add(r);
        if (!giverOf.has(r) || augment(giverOf.get(r))) {
          giverOf.set(r, g);
          return true;
        }
      }
      return false;
    };
    if (!augment(giver)) return { ok: false, blocked: [...visited] };
  }

  const assignment = {};
  for (const [r, g] of giverOf) assignment[g] = r;
  return { ok: true, assignment };
}

/**
 * Someone leaves after the draw (giver -> dropped -> receiver).
 * Change as few pairs as possible: splice (1), then swap (2), then redraw.
 */
export function repairAfterDropout(assignment, droppedId, exclusions = [], rng = defaultRng) {
  const canGive = makeCanGive(exclusions);
  const next = { ...assignment };
  const receiver = next[droppedId];
  const giver = Object.keys(next).find((g) => next[g] === droppedId);
  delete next[droppedId];

  if (giver !== receiver && canGive(giver, receiver)) {
    next[giver] = receiver;
    return { ok: true, assignment: next, changed: [giver], strategy: 'splice' };
  }

  for (const a of shuffle(Object.keys(next).filter((g) => g !== giver), rng)) {
    const b = next[a];
    if (canGive(giver, b) && canGive(a, receiver)) {
      next[giver] = b;
      next[a] = receiver;
      return { ok: true, assignment: next, changed: [giver, a], strategy: 'swap' };
    }
  }

  const redraw = drawAssignments(Object.keys(next), exclusions, rng);
  if (!redraw.ok) return { ok: false };
  const changed = Object.keys(redraw.assignment).filter((g) => redraw.assignment[g] !== assignment[g]);
  return { ok: true, assignment: redraw.assignment, changed, strategy: 'redraw' };
}
