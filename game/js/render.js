// World rendering: the orchard circuit is painted once to an offscreen canvas
// (grass, kerbs, asphalt, shortcut, start line, trees, grandstand), then each
// frame blits the camera window and draws boxes, hazards, sparks and karts.

import { WORLD, ROAD_HALF, centerline, pointAt, SHORTCUT, surfaceAt } from './track.js';
import { drawKart } from './karts.js';
import { drawItemIcon } from './items.js';

let scenery = null;
// Deterministic scatter so every load grows the same orchard.
function seeded(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

function strokePath(ctx, width, style, offset = 0) {
  ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  centerline.forEach((p, i) => {
    const x = p.x - p.ty * offset, y = p.y + p.tx * offset;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath(); ctx.stroke();
}

function tree(ctx, x, y, r, rng) {
  ctx.fillStyle = 'rgba(30,60,30,.25)';
  ctx.beginPath(); ctx.ellipse(x + r * 0.35, y + r * 0.4, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
  const greens = ['#2e7d3b', '#37934a', '#43a857', '#2a6e45'];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = greens[Math.floor(rng() * greens.length)];
    ctx.beginPath();
    ctx.arc(x + (rng() - 0.5) * r, y + (rng() - 0.5) * r, r * (0.55 + rng() * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffb020'; // papaya fruit dots
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x + (rng() - 0.5) * r * 1.4, y + (rng() - 0.5) * r * 1.4, 3.2, 0, Math.PI * 2); ctx.fill(); }
}

function buildScenery() {
  const c = document.createElement('canvas'); c.width = WORLD.w; c.height = WORLD.h;
  const ctx = c.getContext('2d'); const rng = seeded(20261222);
  ctx.fillStyle = '#69b455'; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  // Mown stripes and meadow patches
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,220,.055)' : 'rgba(20,70,20,.06)';
    ctx.fillRect((i * WORLD.w) / 26, 0, WORLD.w / 26, WORLD.h);
  }
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = ['rgba(255,255,255,.5)', 'rgba(255,210,80,.65)', 'rgba(255,150,180,.55)'][i % 3];
    ctx.beginPath(); ctx.arc(rng() * WORLD.w, rng() * WORLD.h, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  // Pond inside the top loop
  ctx.fillStyle = '#57b8d6';
  ctx.beginPath(); ctx.ellipse(1620, 760, 250, 150, 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath(); ctx.ellipse(1540, 715, 120, 42, 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8fd0e8';
  ctx.beginPath(); ctx.ellipse(1050, 820, 300, 180, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.3)';
  ctx.beginPath(); ctx.ellipse(960, 770, 140, 50, -0.2, 0, Math.PI * 2); ctx.fill();

  // Dirt shortcut under the asphalt joins
  ctx.strokeStyle = '#c9a166'; ctx.lineWidth = SHORTCUT.half * 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(SHORTCUT.a.x, SHORTCUT.a.y); ctx.lineTo(SHORTCUT.b.x, SHORTCUT.b.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(140,100,55,.5)'; ctx.lineWidth = 5; ctx.setLineDash([16, 22]);
  ctx.beginPath(); ctx.moveTo(SHORTCUT.a.x, SHORTCUT.a.y); ctx.lineTo(SHORTCUT.b.x, SHORTCUT.b.y); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#6b4a1f'; ctx.font = 'bold 25px system-ui'; ctx.textAlign = 'center';
  ctx.save(); ctx.translate(652, 345); ctx.rotate(-0.24); ctx.fillText('SHORTCUT', 0, 0); ctx.restore();

  // Kerbs: alternating red and white dashes just outside the asphalt edge
  for (const side of [-1, 1]) {
    for (let i = 0; i < centerline.length; i += 9) {
      const a = pointAt(i, side * (ROAD_HALF + 7)), b = pointAt(i + 9, side * (ROAD_HALF + 7));
      ctx.strokeStyle = (i / 9) % 2 ? '#e8452c' : '#f7f3e8'; ctx.lineWidth = 15; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  strokePath(ctx, ROAD_HALF * 2, '#4a4f57');
  strokePath(ctx, ROAD_HALF * 2 - 14, '#565c66');
  // Racing-line wear and centre dashes
  strokePath(ctx, 62, 'rgba(30,32,38,.16)');
  ctx.setLineDash([26, 34]); strokePath(ctx, 5, 'rgba(255,255,255,.55)'); ctx.setLineDash([]);
  strokePath(ctx, 4, 'rgba(255,255,255,.85)', -ROAD_HALF + 5);
  strokePath(ctx, 4, 'rgba(255,255,255,.85)', ROAD_HALF - 5);

  // Start / finish checker band across the road at index 0
  const start = pointAt(0, 0);
  ctx.save(); ctx.translate(start.x, start.y); ctx.rotate(start.angle);
  for (let row = 0; row < 2; row++) for (let col = 0; col < 12; col++) {
    ctx.fillStyle = (row + col) % 2 ? '#1d2129' : '#ffffff';
    ctx.fillRect(-13 + row * 13, -ROAD_HALF + col * ((ROAD_HALF * 2) / 12), 13, (ROAD_HALF * 2) / 12);
  }
  ctx.restore();
  // Grid slots behind the line
  ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3.4;
  for (let slot = 0; slot < 8; slot++) {
    const row = Math.floor(slot / 2), col = slot % 2;
    const at = pointAt(-14 - row * 16, col === 0 ? -34 : 34);
    ctx.save(); ctx.translate(at.x, at.y); ctx.rotate(at.angle);
    ctx.strokeRect(-24, -17, 48, 34); ctx.restore();
  }
  // Finish gantry posts and banner
  for (const side of [-1, 1]) {
    const post = pointAt(0, side * (ROAD_HALF + 26));
    ctx.fillStyle = '#374151'; ctx.beginPath(); ctx.arc(post.x, post.y, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2c531'; ctx.beginPath(); ctx.arc(post.x, post.y, 5.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save(); ctx.translate(start.x, start.y); ctx.rotate(start.angle);
  ctx.fillStyle = '#173a2a'; ctx.beginPath(); ctx.roundRect(-17, -ROAD_HALF - 30, 34, (ROAD_HALF + 30) * 2, 8); ctx.globalAlpha = 0.0; ctx.fill(); ctx.globalAlpha = 1;
  ctx.restore();

  // Grandstand + tents near the start straight (kept off the road)
  ctx.fillStyle = '#e8e2d4'; ctx.beginPath(); ctx.roundRect(560, 1420, 430, 96, 10); ctx.fill();
  ctx.fillStyle = '#c94f38'; ctx.beginPath(); ctx.roundRect(548, 1408, 454, 30, 10); ctx.fill();
  const crowd = ['#e63b5f', '#f2c531', '#2aa7c9', '#3f9e4d', '#f07f2e', '#7c4dbd'];
  for (let i = 0; i < 150; i++) {
    ctx.fillStyle = crowd[i % crowd.length];
    ctx.beginPath(); ctx.arc(580 + rng() * 390, 1452 + rng() * 52, 4.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#173a2a'; ctx.font = 'bold 30px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('PAPAYA GRAND PRIX', 775, 1496);
  for (const [tx, ty, col] of [[1180, 1060, '#e63b5f'], [1265, 1120, '#f2c531'], [700, 1010, '#2aa7c9'], [1830, 620, '#f07f2e']]) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(tx, ty - 34); ctx.lineTo(tx + 42, ty + 24); ctx.lineTo(tx - 42, ty + 24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.moveTo(tx, ty - 34); ctx.lineTo(tx + 14, ty + 24); ctx.lineTo(tx - 14, ty + 24); ctx.closePath(); ctx.fill();
  }

  // Orchard trees everywhere the road is not
  let planted = 0, guard = 0;
  while (planted < 150 && guard++ < 2600) {
    const x = 50 + rng() * (WORLD.w - 100), y = 50 + rng() * (WORLD.h - 100);
    if (surfaceAt(x, y).dist < ROAD_HALF + 58) continue;
    if (Math.hypot(x - 1620, y - 760) < 300 || Math.hypot(x - 1050, y - 820) < 340) continue;
    tree(ctx, x, y, 26 + rng() * 26, rng); planted++;
  }
  // Tyre stacks on corner exits
  for (const idx of [250, 410, 585, 700, 845]) for (const side of [-1, 1]) {
    const at = pointAt(idx, side * (ROAD_HALF + 30));
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i % 2 ? '#e8452c' : '#f7f3e8';
      ctx.beginPath(); ctx.arc(at.x + i * 17 - 17, at.y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2b3440'; ctx.beginPath(); ctx.arc(at.x + i * 17 - 17, at.y, 4.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  return c;
}

export function drawWorld(ctx, race, camera, view, time) {
  if (!scenery) scenery = buildScenery();
  ctx.fillStyle = '#69b455'; ctx.fillRect(0, 0, view.w, view.h);
  ctx.save();
  ctx.translate(view.w / 2, view.h / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  ctx.drawImage(scenery, 0, 0);

  // Boost pads: chevrons that pulse
  for (const pad of race.pads) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    ctx.fillStyle = `rgba(255,${150 + Math.round(Math.sin(time * 6) * 60)},40,.92)`;
    for (const off of [-16, 2]) {
      ctx.beginPath(); ctx.moveTo(off, -24); ctx.lineTo(off + 18, 0); ctx.lineTo(off, 24); ctx.lineTo(off + 7, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // Item boxes: spinning crates with a question mark, bobbing above the road
  for (const box of race.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(time * 3.2 + box.spin) * 4;
    ctx.fillStyle = 'rgba(30,45,25,.28)';
    ctx.beginPath(); ctx.ellipse(box.x, box.y + 16, 19, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(box.x, box.y + bob); ctx.rotate(Math.sin(time * 2 + box.spin) * 0.22);
    ctx.fillStyle = '#ffb020'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-19, -19, 38, 38, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e63b5f'; ctx.beginPath(); ctx.roundRect(-19, -19, 38, 11, 6); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 27px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 5);
    ctx.restore();
  }
  for (const peel of race.peels) drawItemIcon(ctx, 'peel', peel.x, peel.y, 34);
  for (const spark of race.sparks) {
    drawItemIcon(ctx, 'spark', spark.x, spark.y, 40);
    ctx.fillStyle = 'rgba(255,170,60,.35)';
    ctx.beginPath(); ctx.arc(spark.x - spark.vx * 0.05, spark.y - spark.vy * 0.05, 11, 0, Math.PI * 2); ctx.fill();
  }
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, time);
  ctx.restore();
}
