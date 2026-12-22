// Heads-up display drawn on the game canvas: lap counter, place, timer,
// standings, minimap, held item, speed and drift charge. Big, high-contrast
// panels so the race state reads at a glance (and in a small screenshot).

import { centerline, WORLD, pointAt } from './track.js';
import { ITEMS, drawItemIcon } from './items.js';
import { TOTAL_LAPS, ordinal, formatTime } from './race.js';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = 'rgba(18,34,26,.78)';
  ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}
function label(ctx, text, x, y, size, color = '#ffffff', align = 'left', weight = 'bold') {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y);
}

export function drawHud(ctx, race, view, time) {
  const p = race.player;
  // Lap counter, top left
  panel(ctx, 18, 16, 196, 78);
  label(ctx, 'LAP', 36, 38, 17, '#ffd23e');
  label(ctx, `${Math.min(p.lap, TOTAL_LAPS)} / ${TOTAL_LAPS}`, 36, 70, 38);
  label(ctx, formatTime(race.time), 200, 70, 18, '#cfe8d8', 'right');
  // Place, top right
  panel(ctx, view.w - 214, 16, 196, 78);
  label(ctx, 'PLACE', view.w - 196, 38, 17, '#ffd23e');
  label(ctx, `${p.place}`, view.w - 196, 70, 40);
  label(ctx, `of 8  ·  ${ordinal(p.place)}`, view.w - 140, 70, 20, '#cfe8d8');
  // Standings under the place panel
  if (race.standings) {
    panel(ctx, view.w - 214, 104, 196, 8 * 25 + 14);
    race.standings.forEach((kart, i) => {
      const y = 104 + 20 + i * 25;
      ctx.fillStyle = kart.color; ctx.beginPath(); ctx.roundRect(view.w - 198, y - 8, 17, 16, 4); ctx.fill();
      label(ctx, `${i + 1}. ${kart.name}${kart.finished ? '  finished' : ''}`, view.w - 174, y, 16.5,
        kart.isPlayer ? '#ffd23e' : '#ffffff');
    });
  }
  drawMinimap(ctx, race, 18, 108);
  // Held item, bottom left
  panel(ctx, 18, view.h - 112, 230, 94);
  label(ctx, 'ITEM', 36, view.h - 92, 15, '#ffd23e');
  if (p.item) {
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.beginPath(); ctx.roundRect(34, view.h - 80, 56, 56, 12); ctx.fill();
    drawItemIcon(ctx, p.item, 62, view.h - 52, 46);
    label(ctx, ITEMS[p.item].name, 102, view.h - 64, 19);
    label(ctx, 'Press E or click', 102, view.h - 40, 15, '#cfe8d8', 'left', 'normal');
  } else {
    label(ctx, 'Drive through a ? box', 36, view.h - 52, 17, '#cfe8d8', 'left', 'normal');
  }
  // Speed + drift charge, bottom right
  const kmh = Math.round(Math.hypot(p.vx, p.vy) * 0.42);
  panel(ctx, view.w - 214, view.h - 112, 196, 94);
  label(ctx, `${kmh}`, view.w - 196, view.h - 72, 42);
  label(ctx, 'km/h', view.w - 112, view.h - 64, 17, '#cfe8d8');
  label(ctx, p.boost > 0 ? 'BOOST' : p.drifting ? 'DRIFTING' : p.surface === 'grass' ? 'OFF TRACK' : 'SPEED',
    view.w - 196, view.h - 36, 15, p.boost > 0 ? '#ffb020' : '#ffd23e');
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.beginPath(); ctx.roundRect(view.w - 120, view.h - 43, 88, 13, 6); ctx.fill();
  if (p.driftCharge > 0 || p.boost > 0) {
    ctx.fillStyle = p.driftCharge > 0.55 || p.boost > 0 ? '#ff7a2e' : '#2aa7c9';
    const fill = p.boost > 0 ? 1 : Math.min(1, p.driftCharge / 0.55);
    ctx.beginPath(); ctx.roundRect(view.w - 120, view.h - 43, 88 * fill, 13, 6); ctx.fill();
  }
  // Centre message and countdown
  if (race.state === 'countdown') {
    const n = Math.ceil(race.countdown);
    ctx.fillStyle = 'rgba(18,34,26,.72)';
    ctx.beginPath(); ctx.arc(view.w / 2, 128, 58, 0, Math.PI * 2); ctx.fill();
    label(ctx, n > 0 ? String(n) : 'GO', view.w / 2, 128, n > 0 ? 66 : 44, '#ffd23e', 'center');
    panel(ctx, view.w / 2 - 330, 198, 660, 46);
    label(ctx, 'On the grid: 8 karts, 3 laps. Hold W or Up to launch.', view.w / 2, 221, 20, '#ffffff', 'center');
  } else if (race.message && time < race.messageUntil) {
    const w = ctx.measureText(race.message).width;
    panel(ctx, view.w / 2 - Math.max(190, w / 2 + 70), 24, Math.max(380, w + 140), 54);
    label(ctx, race.message, view.w / 2, 52, 26, '#ffd23e', 'center');
  }
  if (p.lap === TOTAL_LAPS && race.state === 'racing' && p.place === 1) {
    label(ctx, 'Leading the final lap', view.w / 2, 96, 19, '#ffffff', 'center');
  }
}

function drawMinimap(ctx, race, x, y) {
  const w = 196, h = 132;
  panel(ctx, x, y, w, h);
  const sx = (w - 18) / WORLD.w, sy = (h - 18) / WORLD.h, s = Math.min(sx, sy);
  const ox = x + (w - WORLD.w * s) / 2, oy = y + (h - WORLD.h * s) / 2;
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  centerline.forEach((p, i) => { const px = ox + p.x * s, py = oy + p.y * s; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
  ctx.closePath(); ctx.stroke();
  const start = pointAt(0, 0);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(ox + start.x * s - 4, oy + start.y * s - 4, 8, 8);
  for (const kart of race.karts) {
    ctx.fillStyle = kart.color; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = kart.isPlayer ? 2.4 : 1.2;
    ctx.beginPath(); ctx.arc(ox + kart.x * s, oy + kart.y * s, kart.isPlayer ? 6 : 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  label(ctx, 'TRACK MAP', x + 12, y + 15, 12, '#ffd23e');
}
