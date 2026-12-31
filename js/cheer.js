// The celebration: clay-colored confetti, and a "You did it!" card for
// milestones. Skipped for anyone whose device asks for less motion.
import { h } from './ui.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const COLORS = ['#B5674F', '#7F9A80', '#E3AE92', '#C9A096', '#D9A441', '#567A5F'];
let bits = [], frame, hide, canvas, note, last = null;
addEventListener('pointerup', e => { last = { x: e.clientX, y: e.clientY, at: performance.now() }; }, true);

export function cheer(size, title) {
  const big = size === '3';
  if (big) {
    note ||= document.body.appendChild(h('div', { class: 'yay', 'aria-hidden': 'true' }));
    note.replaceChildren(h('strong', {}, 'You did it!'), h('span', {}, title.length > 140 ? `${title.slice(0, 137)}...` : title));
    requestAnimationFrame(() => note.classList.add('on'));
    clearTimeout(hide); hide = setTimeout(() => note.classList.remove('on'), 2800);
  }
  if (calm.matches) return;
  canvas ||= document.body.appendChild(h('canvas', { class: 'confetti', 'aria-hidden': 'true' }));
  const q = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight, g = canvas.getContext('2d');
  canvas.width = W * q; canvas.height = H * q; canvas.hidden = false;
  // Starts at Today on the timeline if it is on screen, or else where you just clicked.
  const today = document.querySelector('.timeline-art .today-pill')?.getBoundingClientRect(), seen = today && today.top > 0 && today.bottom < H;
  const from = seen ? { x: today.x + today.width / 2, y: today.bottom + 60 } : last && performance.now() - last.at < 1500 ? last : { x: W / 2, y: H / 3 };
  const speed = { 1: 3, 2: 5, 3: 8 }[size] || 3, count = { 1: 18, 2: 45, 3: 170 }[size] || 18;
  for (let i = 0; i < count; i++) {
    const rain = big && i % 2, a = Math.random() * 6.28, v = speed * (.4 + Math.random());
    bits.push({ x: rain ? Math.random() * W : from.x, y: rain ? -20 - Math.random() * 200 : from.y, vx: rain ? Math.random() * 2 - 1 : Math.cos(a) * v, vy: rain ? 1.5 + Math.random() * 2 : Math.sin(a) * v - speed * .75,
      r: 4 + Math.random() * (big ? 8 : 4), a, spin: Math.random() * .2 - .1, color: COLORS[i % 6], shape: i % 3, life: big ? 190 : 75 });
  }
  cancelAnimationFrame(frame);
  const step = () => {
    g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, W, H);
    bits = bits.filter(b => b.life > 0 && b.y < H + 30);
    for (const b of bits) {
      b.vy = (b.vy + .07) * .985; b.vx *= .99; b.x += b.vx; b.y += b.vy; b.a += b.spin; b.life--;
      g.save(); g.globalAlpha = Math.min(1, b.life / 30); g.translate(b.x, b.y); g.rotate(b.a); g.fillStyle = b.color; g.beginPath();
      if (b.shape === 0) g.ellipse(0, 0, b.r, b.r * .45, 0, 0, 7);
      else if (b.shape === 1) g.arc(0, 0, b.r * .5, 0, 7);
      else { g.moveTo(-b.r, 0); g.quadraticCurveTo(0, -b.r, b.r, 0); g.quadraticCurveTo(0, b.r * .2, -b.r, 0); }
      g.fill(); g.restore();
    }
    if (bits.length) frame = requestAnimationFrame(step); else canvas.hidden = true;
  };
  step();
}
