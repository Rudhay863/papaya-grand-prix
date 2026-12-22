// Race state and rules: grid, countdown, laps, places, pick-ups, hazards,
// homing sparks, collisions and the finish. Rendering lives elsewhere.

import { ITEM_ROWS, BOOST_PADS, pointAt, SAMPLES } from './track.js';
import { makeKart, aiControls, stepKart } from './karts.js';
import { rollItem } from './items.js';

export const TOTAL_LAPS = 3;

export function createRace() {
  const gridOrder = [2, 5, 1, 6, 0, 7, 3, 4]; // player starts 5th: places to win
  const karts = gridOrder.map((racer, slot) => makeKart(racer, slot));
  karts.sort((a, b) => a.id - b.id);
  const boxes = [];
  for (const row of ITEM_ROWS) for (const offset of row.offsets) {
    const at = pointAt(row.index, offset);
    boxes.push({ x: at.x, y: at.y, index: row.index, active: true, respawn: 0, spin: Math.random() * 6 });
  }
  return {
    state: 'menu', time: 0, countdown: 3.6, karts, player: karts[0],
    boxes, peels: [], sparks: [], events: [], message: '', messageUntil: 0,
    results: [], winner: null, pads: BOOST_PADS.map((p) => ({ ...pointAt(p.index, p.lateral), index: p.index })),
  };
}

export function startRace(race) {
  const fresh = createRace();
  Object.assign(race, fresh, { state: 'countdown', countdown: 3.6 });
}

function say(race, text, seconds = 2.2) { race.message = text; race.messageUntil = race.time + seconds; }

export function useItem(race, kart) {
  if (!kart.item || kart.finished) return;
  const item = kart.item; kart.item = null;
  if (item === 'berry') { kart.boost = Math.max(kart.boost, 1.5); race.events.push({ type: 'boost', kart }); }
  if (item === 'bubble') { kart.shield = 9; race.events.push({ type: 'shield', kart }); }
  if (item === 'star') { kart.star = 5.5; kart.boost = Math.max(kart.boost, 5.5); race.events.push({ type: 'boost', kart }); }
  if (item === 'peel') {
    race.peels.push({ x: kart.x - Math.cos(kart.angle) * 34, y: kart.y - Math.sin(kart.angle) * 34, owner: kart.id, age: 0 });
    race.events.push({ type: 'drop', kart });
  }
  if (item === 'spark') {
    const ahead = race.karts.filter((k) => k !== kart && !k.finished && k.progress > kart.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    race.sparks.push({ x: kart.x, y: kart.y, vx: Math.cos(kart.angle) * 420, vy: Math.sin(kart.angle) * 420, target: ahead || null, owner: kart.id, life: 6 });
    race.events.push({ type: 'launch', kart });
  }
  if (kart.isPlayer) say(race, item === 'berry' ? 'Turbo berry boost' : item === 'star' ? 'Papaya star power' : 'Item used', 1.4);
}

function hitKart(race, kart, byStar = false) {
  if (kart.star > 0 || kart.spin > 0) return;
  if (kart.shield > 0 && !byStar) {
    kart.shield = 0; race.events.push({ type: 'shieldPop', kart });
    if (kart.isPlayer) say(race, 'Bubble shield saved you');
    return;
  }
  kart.spin = 1.15; kart.boost = 0; kart.drifting = false;
  race.events.push({ type: 'hit', kart });
  if (kart.isPlayer) say(race, 'You spun out');
}

export function updateRace(race, playerControls, dt) {
  race.events = [];
  if (race.state === 'countdown') {
    const before = Math.ceil(race.countdown);
    race.countdown -= dt;
    const after = Math.ceil(race.countdown);
    if (after !== before && after >= 0) race.events.push({ type: 'count', final: after === 0 });
    if (race.countdown <= 0) { race.state = 'racing'; race.time = 0; say(race, 'Go', 1.1); for (const k of race.karts) k.lapStart = 0; }
    return race.events;
  }
  if (race.state !== 'racing') return race.events;
  race.time += dt;

  for (const kart of race.karts) {
    if (kart.finished) { // victory lap cruise
      stepKart(kart, aiControls(kart, race, dt), dt, race.events); continue;
    }
    const controls = kart.isPlayer ? playerControls : aiControls(kart, race, dt);
    if (controls.useItem) useItem(race, kart);
    const lapBefore = kart.lap;
    stepKart(kart, controls, dt, race.events);
    if (kart.lap > lapBefore && kart.lap <= TOTAL_LAPS) {
      const lapTime = race.time - kart.lapStart; kart.lapStart = race.time;
      if (!kart.bestLap || lapTime < kart.bestLap) kart.bestLap = lapTime;
      if (kart.isPlayer) { say(race, kart.lap === TOTAL_LAPS ? 'Final lap' : `Lap ${kart.lap} of ${TOTAL_LAPS}`); race.events.push({ type: 'lap', kart }); }
    }
    if (kart.progress >= SAMPLES * TOTAL_LAPS && !kart.finished) {
      kart.finished = true; kart.finishTime = race.time;
      race.results.push(kart);
      if (!race.winner) race.winner = kart;
      if (kart.isPlayer) {
        race.state = 'finished';
        say(race, `You finished ${ordinal(race.results.length)}`, 99);
        race.events.push({ type: 'finish', kart });
      }
    }
    // Boost pads
    for (const pad of race.pads) {
      if (Math.hypot(pad.x - kart.x, pad.y - kart.y) < 34 && kart.boost < 0.4) {
        kart.boost = 0.85; race.events.push({ type: 'pad', kart });
      }
    }
    // Item boxes
    for (const box of race.boxes) {
      if (box.active && !kart.item && Math.hypot(box.x - kart.x, box.y - kart.y) < 30) {
        box.active = false; box.respawn = 7;
        kart.item = rollItem(kart.place);
        kart.itemTimer = 1.6 + (kart.id % 4) * 0.7;
        race.events.push({ type: 'pickup', kart });
        if (kart.isPlayer) say(race, 'Item picked up: press E or click', 1.6);
      }
    }
    // Slick peels
    for (const peel of race.peels) {
      if (peel.age > 0.8 && Math.hypot(peel.x - kart.x, peel.y - kart.y) < 24) {
        peel.dead = true; hitKart(race, kart);
      }
    }
  }
  for (const box of race.boxes) if (!box.active && (box.respawn -= dt) <= 0) box.active = true;
  race.peels = race.peels.filter((p) => !p.dead && (p.age += dt) < 40);

  // Homing sparks chase the next kart up the road.
  for (const spark of race.sparks) {
    spark.life -= dt;
    const t = spark.target;
    if (t && !t.finished) {
      const want = Math.atan2(t.y - spark.y, t.x - spark.x);
      const now = Math.atan2(spark.vy, spark.vx);
      let d = want - now;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const heading = now + Math.max(-2.6 * dt, Math.min(2.6 * dt, d));
      spark.vx = Math.cos(heading) * 520; spark.vy = Math.sin(heading) * 520;
      if (Math.hypot(t.x - spark.x, t.y - spark.y) < 30) { spark.life = 0; hitKart(race, t); }
    }
    spark.x += spark.vx * dt; spark.y += spark.vy * dt;
  }
  race.sparks = race.sparks.filter((s) => s.life > 0);

  // Kart-to-kart bumps; a star kart shoves rivals into a spin.
  for (let i = 0; i < race.karts.length; i++) for (let j = i + 1; j < race.karts.length; j++) {
    const a = race.karts[i], b = race.karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
    if (dist > 0 && dist < 38) {
      const push = (38 - dist) / 2, ux = dx / dist, uy = dy / dist;
      a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
      const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      if (rel < 0) { a.vx += ux * rel * 0.55; a.vy += uy * rel * 0.55; b.vx -= ux * rel * 0.55; b.vy -= uy * rel * 0.55; }
      if (a.star > 0) hitKart(race, b, true);
      if (b.star > 0) hitKart(race, a, true);
    }
  }

  const order = [...race.karts].sort((a, b) =>
    (a.finished ? 0 : 1) - (b.finished ? 0 : 1) || (a.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
  order.forEach((kart, i) => { kart.place = i + 1; });
  race.standings = order;
  return race.events;
}

export function ordinal(n) { return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`; }
export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}
