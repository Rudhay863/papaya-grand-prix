// Pick-up items: original orchard-themed powers, weighted so trailing karts
// draw stronger comebacks. Icons are drawn with canvas paths, never emoji.

export const ITEMS = {
  berry:  { name: 'Turbo berry',  color: '#e63b5f', hint: 'Boost burst' },
  bubble: { name: 'Bubble shield', color: '#2aa7c9', hint: 'Blocks one hit' },
  peel:   { name: 'Slick peel',   color: '#f2c531', hint: 'Drop behind you' },
  spark:  { name: 'Spark seeker', color: '#f07f2e', hint: 'Homes to the kart ahead' },
  star:   { name: 'Papaya star',  color: '#ffb020', hint: 'Fast and untouchable' },
};

// position is 1..8. Leaders mostly get defence; the back of the pack gets speed.
export function rollItem(position, rng = Math.random) {
  const table = position <= 2
    ? [['peel', 34], ['bubble', 30], ['berry', 26], ['spark', 10]]
    : position <= 5
      ? [['berry', 34], ['spark', 24], ['bubble', 18], ['peel', 16], ['star', 8]]
      : [['berry', 30], ['star', 26], ['spark', 26], ['bubble', 18]];
  let roll = rng() * 100;
  for (const [id, weight] of table) { roll -= weight; if (roll <= 0) return id; }
  return 'berry';
}

export function drawItemIcon(ctx, id, x, y, size) {
  ctx.save(); ctx.translate(x, y); const s = size / 24; ctx.scale(s, s);
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(40,26,10,.55)';
  if (id === 'berry') {
    ctx.fillStyle = '#e63b5f';
    ctx.beginPath(); ctx.arc(0, 3, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3f9e4d';
    ctx.beginPath(); ctx.ellipse(3, -7, 6, 3.4, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath(); ctx.arc(-3.4, -0.5, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'bubble') {
    ctx.fillStyle = 'rgba(120,215,245,.55)';
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2aa7c9'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath(); ctx.arc(-3.6, -4, 2.8, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'peel') {
    ctx.fillStyle = '#f2c531';
    for (const a of [-0.9, 0, 0.9]) {
      ctx.save(); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(4.5, -4, 2.5, -11);
      ctx.quadraticCurveTo(-1, -5, -2.5, 2); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(0, 4, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (id === 'spark') {
    ctx.fillStyle = '#f07f2e';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, r = i % 2 ? 4.6 : 11;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'star') {
    ctx.fillStyle = '#ffb020';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 5 : 11.5;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7a4a00';
    ctx.beginPath(); ctx.arc(-2.6, -1, 1.3, 0, Math.PI * 2); ctx.arc(2.6, -1, 1.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
