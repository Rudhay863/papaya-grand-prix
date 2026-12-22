// Kart physics, rival AI and kart drawing. A kart is a velocity vector with
// grip: steering rotates the nose, grip pulls velocity toward the nose, and
// drifting loosens that grip so the kart slides and charges a boost.

import { pointAt, surfaceAt, centerline, wrapIndex, SAMPLES } from './track.js';

export const RACERS = [
  { name: 'You', color: '#e63b5f', accent: '#ffd23e', helmet: '#fff4e0' },
  { name: 'Mango', color: '#f59e0b', accent: '#7c3f00', helmet: '#ffe9c4' },
  { name: 'Kiwi', color: '#3f9e4d', accent: '#eaffea', helmet: '#e6ffd9' },
  { name: 'Plum', color: '#7c4dbd', accent: '#ffd7f2', helmet: '#f3e8ff' },
  { name: 'Melon', color: '#1f9d8f', accent: '#ff8fa3', helmet: '#e0fff8' },
  { name: 'Fig', color: '#44546e', accent: '#f2c531', helmet: '#e8edf5' },
  { name: 'Peach', color: '#ff8a5c', accent: '#8a3324', helmet: '#fff0e6' },
  { name: 'Lime', color: '#a8c61a', accent: '#2f4d00', helmet: '#f4ffd6' },
];

export function makeKart(i, gridSlot) {
  const row = Math.floor(gridSlot / 2), col = gridSlot % 2;
  const at = pointAt(-14 - row * 16, col === 0 ? -34 : 34);
  return {
    id: i, ...RACERS[i], isPlayer: i === 0,
    x: at.x, y: at.y, angle: at.angle, vx: 0, vy: 0,
    index: wrapIndex(-14 - row * 16), progress: -14 - row * 16, lap: 1,
    item: null, itemTimer: 0, boost: 0, shield: 0, star: 0, spin: 0,
    drifting: false, driftCharge: 0, driftDir: 0, finished: false, finishTime: 0,
    place: gridSlot + 1, skill: 0.9 + ((i * 37) % 10) * 0.016, wobble: i * 1.7,
    smoke: [], bestLap: 0, lapStart: 0,
  };
}

const angleDiff = (a, b) => {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

// Rival brains: aim at a point ahead on the racing line with a personal
// lateral offset, brake for curvature, drift the tight bends, use items.
export function aiControls(kart, race, dt) {
  const look = 34 + Math.hypot(kart.vx, kart.vy) * 0.09;
  const lane = Math.sin(race.time * 0.35 + kart.wobble) * 30;
  const target = pointAt(kart.index + look, lane);
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = angleDiff(want, kart.angle);
  const curve = centerline[wrapIndex(kart.index + 40)].curve;
  const speed = Math.hypot(kart.vx, kart.vy);
  let throttle = curve > 0.55 && speed > 300 ? 0.25 : 1;
  // Rubber-banding keeps the pack honest but beatable.
  const gap = race.player.progress - kart.progress;
  throttle *= gap > 160 ? 1.06 : gap < -220 ? 0.94 : 1;
  kart.itemTimer -= dt;
  const useItem = kart.item && kart.itemTimer <= 0 && race.state === 'racing';
  if (useItem) kart.itemTimer = 2.5 + (kart.id % 3);
  return {
    throttle, steer: Math.max(-1, Math.min(1, diff * 2.4)),
    drift: Math.abs(diff) > 0.62 && speed > 260, useItem,
  };
}

export function stepKart(kart, controls, dt, events) {
  const surf = surfaceAt(kart.x, kart.y, kart.index);
  kart.surface = surf.kind;
  // Unwrapped progress: signed sample delta, clamped so shortcuts count once.
  let delta = surf.index - kart.index;
  if (delta > SAMPLES / 2) delta -= SAMPLES;
  if (delta < -SAMPLES / 2) delta += SAMPLES;
  if (Math.abs(delta) <= 60) kart.progress += delta;
  kart.index = surf.index;
  kart.lap = Math.max(1, Math.floor(kart.progress / SAMPLES) + 1);

  const speed = Math.hypot(kart.vx, kart.vy);
  const forward = Math.cos(kart.angle) * kart.vx + Math.sin(kart.angle) * kart.vy;
  kart.boost = Math.max(0, kart.boost - dt);
  kart.shield = Math.max(0, kart.shield - dt);
  kart.star = Math.max(0, kart.star - dt);

  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.angle += dt * 11;
    kart.vx *= Math.pow(0.12, dt); kart.vy *= Math.pow(0.12, dt);
    return;
  }

  const wantDrift = controls.drift && controls.steer !== 0 && speed > 210 && surf.kind !== 'grass';
  if (wantDrift && !kart.drifting) { kart.drifting = true; kart.driftDir = Math.sign(controls.steer); kart.driftCharge = 0; }
  if (kart.drifting) {
    if (!controls.drift || speed < 150) {
      if (kart.driftCharge > 0.55) { kart.boost = Math.max(kart.boost, 0.7 + kart.driftCharge * 0.5); events.push({ type: 'driftBoost', kart }); }
      kart.drifting = false; kart.driftCharge = 0;
    } else {
      kart.driftCharge = Math.min(1.6, kart.driftCharge + dt);
      if (Math.random() < 0.75) kart.smoke.push({ x: kart.x, y: kart.y, r: 5 + Math.random() * 7, life: 0.55 });
    }
  }

  const steerRate = kart.drifting ? 2.55 : 2.05;
  const steerInput = kart.drifting ? kart.driftDir * (0.72 + controls.steer * kart.driftDir * 0.38) : controls.steer;
  kart.angle += steerInput * steerRate * dt * Math.min(1, Math.abs(forward) / 130 + 0.12) * (forward < -10 ? -1 : 1);

  const boosted = kart.boost > 0 || kart.star > 0;
  let topSpeed = boosted ? 560 : 405;
  if (surf.kind === 'grass') topSpeed = boosted ? 300 : 185;
  if (surf.kind === 'shortcut') topSpeed = boosted ? 470 : 330;
  if (!kart.isPlayer) topSpeed *= kart.skill;

  const accel = boosted ? 520 : 330;
  if (controls.throttle > 0) {
    kart.vx += Math.cos(kart.angle) * accel * controls.throttle * dt;
    kart.vy += Math.sin(kart.angle) * accel * controls.throttle * dt;
  } else if (controls.throttle < 0) {
    kart.vx += Math.cos(kart.angle) * 260 * controls.throttle * dt;
    kart.vy += Math.sin(kart.angle) * 260 * controls.throttle * dt;
  }
  // Grip: kill sideways velocity. Drift keeps some slide; grass is slippery-slow.
  const grip = kart.drifting ? 2.1 : surf.kind === 'grass' ? 3.2 : 7.5;
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  const fwd = fx * kart.vx + fy * kart.vy;
  const side = -fy * kart.vx + fx * kart.vy;
  const keptSide = side * Math.exp(-grip * dt);
  kart.vx = fx * fwd - fy * keptSide;
  kart.vy = fy * fwd + fx * keptSide;
  // Drag toward the surface top speed.
  const now = Math.hypot(kart.vx, kart.vy);
  const drag = now > topSpeed ? Math.exp(-2.6 * dt) : Math.exp(-0.32 * dt);
  kart.vx *= drag; kart.vy *= drag;

  kart.x += kart.vx * dt; kart.y += kart.vy * dt;
  kart.x = Math.max(36, Math.min(2364, kart.x));
  kart.y = Math.max(36, Math.min(1564, kart.y));
  kart.smoke = kart.smoke.filter((p) => (p.life -= dt) > 0);
}

export function drawKart(ctx, kart, time) {
  for (const p of kart.smoke) {
    ctx.fillStyle = `rgba(245,245,240,${p.life * 0.55})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r + (0.55 - p.life) * 16, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save(); ctx.translate(kart.x, kart.y); ctx.rotate(kart.angle); ctx.scale(1.22, 1.22);
  // Boost flames read at a glance.
  if (kart.boost > 0 || kart.star > 0) {
    const flick = 16 + Math.sin(time * 42 + kart.id) * 7;
    ctx.fillStyle = kart.star > 0 ? '#ffb020' : '#ff7a2e';
    ctx.beginPath(); ctx.moveTo(-18, -7); ctx.lineTo(-18 - flick - 14, 0); ctx.lineTo(-18, 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.moveTo(-18, -3.6); ctx.lineTo(-18 - flick, 0); ctx.lineTo(-18, 3.6); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(30,45,25,.32)';
  ctx.beginPath(); ctx.ellipse(2, 5, 24, 15, 0, 0, Math.PI * 2); ctx.fill();
  // Wheels
  ctx.fillStyle = '#22252b';
  for (const [wx, wy] of [[13, -14], [13, 14], [-13, -15], [-13, 15]]) {
    ctx.beginPath(); ctx.roundRect(wx - 6, wy - 4.4, 12, 8.8, 3); ctx.fill();
  }
  // Body: nose, side pods, cockpit, spoiler.
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.roundRect(-19, -13, 38, 26, 9); ctx.fill();
  ctx.beginPath(); ctx.moveTo(12, -8); ctx.lineTo(27, -3.4); ctx.lineTo(27, 3.4); ctx.lineTo(12, 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = kart.accent;
  ctx.beginPath(); ctx.roundRect(-6, -13, 9, 26, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.beginPath(); ctx.arc(15, 0, 6.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#26303c'; ctx.font = 'bold 9px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.id + 1), 15, 0.5);
  ctx.fillStyle = '#2b3440';
  ctx.beginPath(); ctx.roundRect(-13, -8.5, 15, 17, 6); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.roundRect(-22, -16, 6, 32, 3); ctx.fill();
  // Driver helmet with visor stripe.
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-4, 0, 7.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.arc(-4, 0, 7.6, -0.75, 0.75); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill();
  ctx.restore();

  if (kart.shield > 0) {
    ctx.strokeStyle = 'rgba(80,200,240,.9)'; ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(140,225,250,.22)';
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 31 + Math.sin(time * 5) * 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  if (kart.star > 0) {
    ctx.fillStyle = '#ffd23e';
    for (let i = 0; i < 6; i++) {
      const a = time * 4 + (i / 6) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(kart.x + Math.cos(a) * 30, kart.y + Math.sin(a) * 30, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (kart.isPlayer) {
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = 'rgba(38,48,60,.7)'; ctx.lineWidth = 1.6;
    const bob = Math.sin(time * 4) * 3;
    ctx.beginPath(); ctx.moveTo(kart.x, kart.y - 34 + bob); ctx.lineTo(kart.x - 8, kart.y - 47 + bob); ctx.lineTo(kart.x + 8, kart.y - 47 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}
