'use client';
import { useEffect, useRef } from 'react';

// Home page background: "packet fish" built from tiles of API characters swim on smooth paths,
// swerve away from the cursor and make room around the search box. Reduced motion: one still frame.
const CHARS = '{}[]<>/#?=&:;01GETPOSTJSON200404'.split('');
const CELL = 12;
// Body width in cells from head to tail; the last ones flare into a tail fin.
const PROFILE = [3, 5, 6, 7, 7, 7, 6, 6, 5, 4, 3, 2, 2, 1, 2, 4, 5];
const SKINS = [
  { base: '120, 134, 130', spot: '232, 97, 90' },  // grey with coral spots
  { base: '79, 127, 116', spot: '241, 227, 184' }, // teal with sand spots
  { base: '196, 160, 70', spot: '150, 112, 40' },  // gold
  { base: '232, 97, 90', spot: '18, 51, 45' },     // coral with ink spots
];

type Fish = {
  segs: { x: number; y: number }[]; angle: number; speed: number; seed: number;
  skin: (typeof SKINS)[number]; cells: { ch: string; spot: boolean }[][];
};

export function ApiField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, raf = 0, frame = 0;
    let fish: Fish[] = [];
    let box = { x: 0, y: 0, w: 0, h: 0 };
    const mouse = { x: -1e4, y: -1e4 };

    const spawn = (i: number, n: number): Fish => {
      const x = ((i + 0.5) / n) * w, y = (i % 2 ? 0.75 : 0.25) * h, angle = Math.random() * Math.PI * 2;
      return {
        segs: PROFILE.map((_, k) => ({ x: x - Math.cos(angle) * k * CELL, y: y - Math.sin(angle) * k * CELL })),
        angle, speed: 0.7 + Math.random() * 0.5, seed: Math.random() * 1000, skin: SKINS[i % SKINS.length],
        cells: PROFILE.map((wd) => Array.from({ length: wd }, () => ({
          ch: CHARS[Math.floor(Math.random() * CHARS.length)], spot: Math.random() < 0.3,
        }))),
      };
    };

    const measure = () => {
      // Keep clear of the headline and the search box, so both stay readable.
      const t = document.querySelector('.hero h1')?.getBoundingClientRect();
      const r = document.querySelector('.hero .searchbox')?.getBoundingClientRect();
      if (!t || !r) { box = { x: 0, y: 0, w: 0, h: 0 }; return; }
      const x = Math.min(t.left, r.left) - 30, y = t.top - 30;
      box = { x, y, w: Math.max(t.right, r.right) + 30 - x, h: r.bottom + 30 - y };
    };

    // Turn the heading toward `target` by at most `k` radians.
    const steer = (f: Fish, target: number, k: number) => {
      const d = Math.atan2(Math.sin(target - f.angle), Math.cos(target - f.angle));
      f.angle += Math.max(-k, Math.min(k, d));
    };

    const swim = (f: Fish, t: number) => {
      const head = f.segs[0];
      f.angle += Math.sin(t / 2400 + f.seed) * 0.012; // lazy wandering
      const dm = Math.hypot(head.x - mouse.x, head.y - mouse.y);
      if (dm < 170) steer(f, Math.atan2(head.y - mouse.y, head.x - mouse.x), 0.09);
      const cx = Math.max(box.x, Math.min(head.x, box.x + box.w)), cy = Math.max(box.y, Math.min(head.y, box.y + box.h));
      if (box.w && Math.hypot(head.x - cx, head.y - cy) < 40) steer(f, Math.atan2(head.y - (box.y + box.h / 2), head.x - (box.x + box.w / 2)), 0.08);
      const m = 60;
      if (head.x < m || head.x > w - m || head.y < m || head.y > h - m) steer(f, Math.atan2(h / 2 - head.y, w / 2 - head.x), 0.04);
      const fast = dm < 170 ? 2.2 : 1;
      head.x += Math.cos(f.angle) * f.speed * fast;
      head.y += Math.sin(f.angle) * f.speed * fast;
      // Each segment follows the one ahead at a fixed distance.
      for (let k = 1; k < f.segs.length; k++) {
        const a = f.segs[k - 1], b = f.segs[k];
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        b.x = a.x + ((b.x - a.x) / d) * CELL * 0.8;
        b.y = a.y + ((b.y - a.y) / d) * CELL * 0.8;
      }
    };

    const paint = (f: Fish, t: number) => {
      ctx.font = '700 9px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const seen = new Set<number>(); // tiles snap to a grid, like the reference; draw each grid cell once
      for (let k = 0; k < f.segs.length; k++) {
        const a = f.segs[Math.max(0, k - 1)], b = f.segs[Math.min(f.segs.length - 1, k + 1)];
        const dir = Math.atan2(a.y - b.y, a.x - b.x);
        const wd = PROFILE[k];
        const wave = Math.sin(t / 220 + k * 0.5 + f.seed) * k * 0.25; // body ripple, stronger toward the tail
        for (let j = 0; j < wd; j++) {
          const off = (j - (wd - 1) / 2) * CELL * 0.8 + wave;
          const x = Math.round((f.segs[k].x - Math.sin(dir) * off) / CELL) * CELL, y = Math.round((f.segs[k].y + Math.cos(dir) * off) / CELL) * CELL;
          if (seen.has(x * 4096 + y)) continue;
          seen.add(x * 4096 + y);
          const c = f.cells[k][j];
          const rgb = c.spot ? f.skin.spot : f.skin.base;
          ctx.fillStyle = `rgba(${rgb}, 0.3)`;
          ctx.fillRect(x - CELL / 2 + 1, y - CELL / 2 + 1, CELL - 2, CELL - 2);
          ctx.fillStyle = `rgba(${rgb}, 0.95)`;
          ctx.fillText(c.ch, x, y + 0.5);
        }
      }
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      if (!still && ++frame % 30 === 0) measure();
      for (const f of fish) {
        if (!still) swim(f, t);
        if (!still && Math.random() < 0.02) { // a character flickers now and then, like data passing through
          const row = f.cells[Math.floor(Math.random() * f.cells.length)];
          row[Math.floor(Math.random() * row.length)].ch = CHARS[Math.floor(Math.random() * CHARS.length)];
        }
        paint(f, t);
      }
      if (!still) raf = requestAnimationFrame(draw);
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = w < 700 ? 3 : 5;
      fish = Array.from({ length: n }, (_, i) => spawn(i, n));
      measure();
      if (still) draw(0);
    };

    const move = (e: PointerEvent) => { mouse.x = e.clientX; mouse.y = e.clientY; };
    const leave = () => { mouse.x = mouse.y = -1e4; };

    resize();
    if (!still) raf = requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', measure, { passive: true });
    if (!still) {
      window.addEventListener('pointermove', move);
      document.documentElement.addEventListener('pointerleave', leave);
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', measure);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, []);

  return <canvas ref={ref} className="api-field" aria-hidden="true" />;
}
