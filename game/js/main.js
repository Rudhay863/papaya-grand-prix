// Papaya Grand Prix entry point: canvas, camera, game loop, menu wiring and
// deterministic screenshot staging (?shot=cover|grid|boost|finish). The staged
// scenes set real race state and render it; nothing is composited.

import { createRace, startRace, updateRace, ordinal, formatTime, TOTAL_LAPS } from './race.js';
import { drawWorld } from './render.js';
import { drawHud } from './hud.js';
import { initInput, readControls, mouse } from './input.js';
import { initAudio, setMuted, muted, sfx, engineSound, musicTick } from './audio.js';
import { pointAt, SAMPLES } from './track.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { w: canvas.width, h: canvas.height };
const race = createRace();
const camera = { x: 1200, y: 800, zoom: 0.5 };
let paused = false, frozen = false, last = performance.now(), clock = 0;

const el = (id) => document.getElementById(id);
function show(id, visible) { el(id).hidden = !visible; }

function beginRace() {
  initAudio(); sfx.click();
  startRace(race); paused = false;
  show('menu', false); show('help', false); show('results', false); show('paused', false);
}
el('start-btn').addEventListener('click', beginRace);
el('again-btn').addEventListener('click', beginRace);
el('restart-btn').addEventListener('click', beginRace);
el('help-btn').addEventListener('click', () => { initAudio(); sfx.click(); show('help', true); });
el('help-close').addEventListener('click', () => show('help', false));
el('menu-btn').addEventListener('click', () => {
  Object.assign(race, createRace()); show('results', false); show('menu', true);
});
el('resume-btn').addEventListener('click', () => togglePause(false));

function togglePause(force) {
  if (race.state !== 'racing' && race.state !== 'countdown') return;
  paused = force !== undefined ? force : !paused;
  show('paused', paused);
}
initInput(canvas, () => togglePause(), () => setMuted(!muted));

function showResults() {
  const place = race.results.indexOf(race.player) + 1;
  el('results-title').textContent = `You finished ${ordinal(place)}`;
  const rows = race.results.map((kart, i) =>
    `<li class="${kart.isPlayer ? 'you' : ''}">${kart.name} — ${formatTime(kart.finishTime)}</li>`);
  for (const kart of race.karts.filter((k) => !k.finished)) {
    rows.push(`<li class="${kart.isPlayer ? 'you' : ''}">${kart.name} — lap ${Math.min(kart.lap, TOTAL_LAPS)} of ${TOTAL_LAPS}</li>`);
  }
  el('results-list').innerHTML = rows.join('');
  el('results-note').textContent = place === 1
    ? 'First across the finish line. The orchard crowd goes wild.'
    : `Best lap ${race.player.bestLap ? formatTime(race.player.bestLap) : '—'}. Drift earlier, save the star for the final lap, and try the shortcut.`;
  show('results', true);
}

function playerControls() {
  const controls = readControls();
  if (controls.mouseSteer && race.state === 'racing') {
    // Steering assist: point the kart at the pointer and keep the throttle on.
    const p = race.player;
    const dx = mouse.x - view.w / 2, dy = mouse.y - view.h / 2;
    if (Math.hypot(dx, dy) > 40) {
      let diff = Math.atan2(dy, dx) - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      controls.steer = Math.max(-1, Math.min(1, diff * 1.8));
      controls.throttle = 1;
      controls.useItem = false; // the click that started the hold already used it
    }
  }
  return controls;
}

function playEvents(events) {
  for (const e of events) {
    if (e.type === 'pickup' && e.kart.isPlayer) sfx.pickup();
    else if (e.type === 'boost' || e.type === 'driftBoost' || e.type === 'pad') { if (e.kart.isPlayer) sfx.boost(); }
    else if (e.type === 'hit' && e.kart.isPlayer) sfx.hit();
    else if (e.type === 'shieldPop' && e.kart.isPlayer) sfx.shieldPop();
    else if (e.type === 'launch' && e.kart.isPlayer) sfx.launch();
    else if (e.type === 'count') sfx.count(e.final);
    else if (e.type === 'lap') sfx.lap();
    else if (e.type === 'finish') { sfx.finish(); showResults(); }
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  clock += dt;
  if (!paused && !frozen) {
    // Fixed substeps keep kart physics stable at any refresh rate.
    const steps = Math.max(1, Math.round(dt / (1 / 120)));
    for (let i = 0; i < steps; i++) playEvents(updateRace(race, playerControls(), dt / steps));
  }
  const p = race.player;
  const speed = Math.hypot(p.vx, p.vy);
  engineSound(Math.min(1, speed / 560), race.state === 'racing' && !paused);
  musicTick(dt, race.state === 'racing' && !paused);

  if (race.state === 'menu') {
    camera.x += (1200 - camera.x) * 0.04; camera.y += (800 - camera.y) * 0.04;
    camera.zoom += (0.53 - camera.zoom) * 0.04;
  } else {
    const lookX = p.x + p.vx * 0.32, lookY = p.y + p.vy * 0.32;
    camera.x += (lookX - camera.x) * Math.min(1, dt * 5);
    camera.y += (lookY - camera.y) * Math.min(1, dt * 5);
    const targetZoom = race.state === 'countdown' ? 0.92 : 1.02 - Math.min(0.14, speed / 4200);
    camera.zoom += (targetZoom - camera.zoom) * Math.min(1, dt * 3);
  }
  drawWorld(ctx, race, camera, view, clock);
  if (race.state !== 'menu') drawHud(ctx, race, view, race.time);
}

// --- Screenshot staging: place real karts in real race states ---------------
function place(kart, index, lateral, speed, lap = 1) {
  const at = pointAt(index, lateral);
  kart.x = at.x; kart.y = at.y; kart.angle = at.angle;
  kart.vx = Math.cos(at.angle) * speed; kart.vy = Math.sin(at.angle) * speed;
  kart.index = ((index % SAMPLES) + SAMPLES) % SAMPLES;
  kart.progress = (lap - 1) * SAMPLES + index;
  kart.lap = lap; kart.smoke = [];
}
function stageShot(name) {
  startRace(race);
  race.state = 'racing'; race.time = 74.32;
  const [you, mango, kiwi, plum, melon, fig, peach, lime] = race.karts;
  show('menu', false);
  if (name === 'grid') {
    race.state = 'countdown'; race.countdown = 2.4; race.time = 0;
    camera.x = you.x + 60; camera.y = you.y; camera.zoom = 0.92;
  } else if (name === 'boost') {
    // Final lap, drifting out of the grove bend with boost flames and a shield up.
    place(you, 640, -18, 430, 3); you.boost = 1.2; you.shield = 6; you.item = 'spark';
    you.drifting = true; you.driftCharge = 1.1;
    for (let i = 0; i < 14; i++) you.smoke.push({ x: you.x - i * 9, y: you.y + i * 4, r: 7 + i, life: 0.5 });
    place(mango, 668, 26, 390, 3); place(kiwi, 612, 30, 380, 3); place(plum, 596, -34, 370, 3);
    place(melon, 700, -10, 385, 3); place(fig, 560, 8, 360, 3); place(peach, 528, -26, 350, 3); place(lime, 500, 22, 340, 3);
    race.peels.push({ x: pointAt(618, -40).x, y: pointAt(618, -40).y, owner: 3, age: 4 });
    race.message = 'Final lap'; race.messageUntil = race.time + 99;
    camera.x = you.x + 90; camera.y = you.y - 30; camera.zoom = 0.98;
  } else if (name === 'finish') {
    // Crossing the checker line first, rivals behind, results about to show.
    place(you, 6, -12, 450, 3); you.progress = SAMPLES * TOTAL_LAPS + 6; you.finished = true; you.finishTime = 168.42;
    you.item = null; you.boost = 0.9;
    place(mango, -52, 24, 405, 3); place(kiwi, -96, -28, 395, 3); place(plum, -140, 18, 385, 3);
    place(melon, -180, -20, 375, 3); place(fig, -224, 26, 365, 3); place(peach, -268, -16, 355, 3); place(lime, -312, 20, 345, 3);
    race.results = [you]; race.winner = you; race.state = 'finished'; race.time = 168.42;
    race.message = 'You finished 1st'; race.messageUntil = race.time + 99;
    camera.x = you.x + 40; camera.y = you.y - 10; camera.zoom = 0.94;
    showResults();
    // Keep the finish line and pack visible beside the results card.
    el('results').style.placeItems = 'center end';
    el('results').style.paddingRight = '36px';
    el('results').style.background = 'transparent';
  } else { // cover: lap 2, mid-pack battle on the start straight, boxes ahead
    place(you, -72, -16, 415, 2); you.item = 'berry'; you.boost = 0.8;
    place(mango, -44, 30, 400, 2); place(kiwi, -104, 34, 395, 2); place(plum, -26, -38, 390, 2);
    place(melon, -148, -6, 385, 2); place(fig, -190, 30, 375, 2); place(peach, -234, -30, 365, 2); place(lime, -282, 12, 355, 2);
    race.message = 'Lap 2 of 3'; race.messageUntil = race.time + 99;
    camera.x = you.x + 150; camera.y = you.y - 26; camera.zoom = 0.94;
  }
  const order = [...race.karts].sort((a, b) => b.progress - a.progress);
  order.forEach((kart, i) => { kart.place = i + 1; });
  race.standings = order;
  // Render one settled frame synchronously for the screenshot.
  drawWorld(ctx, race, camera, view, 12.5);
  if (race.state !== 'menu') drawHud(ctx, race, view, race.time);
  document.title = `shot-${name}-ready`;
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) { frozen = true; stageShot(shot); }
requestAnimationFrame(frame);
