'use client';
import { useEffect, useRef } from 'react';

// Home page background: plugs built from tiles of API characters wander on smooth paths, trailing
// cables with packets running along them. They swerve away from the cursor and make room around
// the headline and search box. Reduced motion: one still frame.
const CHARS = '{}[]<>/#?=&:;01GETPOSTJSON200404'.split('');
const CELL = 12;
const INK_RGB = '18, 51, 45';
const SEGS = 30; // chain points: the plug sits on the first few, the cable follows
const CABLE_FROM = 5;
// Plug tiles in cell units: u along the heading (prongs point forward), v across it.
const BODY: [number, number][] = [];
for (let u = -4; u <= 0; u++) for (let v = -3; v <= 3; v++) BODY.push([u, v]);
const PRONGS: [number, number][] = [[1, -1.5], [2, -1.5], [3, -1.5], [1, 1.5], [2, 1.5], [3, 1.5]];
const SKINS = [
  { base: '120, 134, 130', spot: '232, 97, 90' },  // grey with coral spots
  { base: '79, 127, 116', spot: '241, 227, 184' }, // teal with sand spots
  { base: '196, 160, 70', spot: '150, 112, 40' },  // gold
  { base: '232, 97, 90', spot: '18, 51, 45' },     // coral with ink spots
];

type Plug = {
  segs: { x: number; y: number }[]; angle: number; speed: number; seed: number;
  skin: (typeof SKINS)[number]; cells: { ch: string; spot: boolean }[];
};

export function ApiField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, raf = 0, frame = 0;
    let plugs: Plug[] = [];
    let box = { x: 0, y: 0, w: 0, h: 0 };
    const mouse = { x: -1e4, y: -1e4 };

    const spawn = (i: number, n: number): Plug => {
      const x = ((i + 0.5) / n) * w, y = (i % 2 ? 0.75 : 0.25) * h, angle = Math.random() * Math.PI * 2;
      return {
        segs: Array.from({ length: SEGS }, (_, k) => ({ x: x - Math.cos(angle) * k * CELL, y: y - Math.sin(angle) * k * CELL })),
        angle, speed: 0.7 + Math.random() * 0.5, seed: Math.random() * 1000, skin: SKINS[i % SKINS.length],
        cells: BODY.map(() => ({ ch: CHARS[Math.floor(Math.random() * CHARS.length)], spot: Math.random() < 0.25 })),
      };
    };

    const measure = () => {
      // Keep clear of the headline, search box and feature notes, so all stay readable.
      // Coordinates are relative to the canvas, which covers the hero band only.
      const c = canvas.getBoundingClientRect();
      const t = document.querySelector('.hero h1')?.getBoundingClientRect();
      const r = document.querySelector('.hero .searchbox')?.getBoundingClientRect();
      if (!t || !r) { box = { x: 0, y: 0, w: 0, h: 0 }; return; }
      const x = Math.min(t.left, r.left) - 30 - c.left, y = t.top - 30 - c.top;
      const bottom = document.querySelector('.hero .features')?.getBoundingClientRect().bottom ?? r.bottom;
      box = { x, y, w: Math.max(t.right, r.right) + 30 - c.left - x, h: bottom + 20 - c.top - y };
    };

    // Turn the heading toward `target` by at most `k` radians.
    const steer = (f: Plug, target: number, k: number) => {
      const d = Math.atan2(Math.sin(target - f.angle), Math.cos(target - f.angle));
      f.angle += Math.max(-k, Math.min(k, d));
    };

    const swim = (f: Plug, t: number) => {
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

    const paint = (f: Plug, t: number) => {
      ctx.font = '700 9px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const seen = new Set<number>(); // tiles snap to a grid; draw each grid cell once
      const tile = (px: number, py: number, ch: string, rgb: string, fill = 0.3) => {
        const x = Math.round(px / CELL) * CELL, y = Math.round(py / CELL) * CELL;
        if (seen.has(x * 4096 + y)) return;
        seen.add(x * 4096 + y);
        ctx.fillStyle = `rgba(${rgb}, ${fill})`;
        ctx.fillRect(x - CELL / 2 + 1, y - CELL / 2 + 1, CELL - 2, CELL - 2);
        ctx.fillStyle = `rgba(${rgb}, 0.95)`;
        ctx.fillText(ch, x, y + 0.5);
      };
      const head = f.segs[0], back = f.segs[CABLE_FROM - 1];
      const dir = Math.atan2(head.y - back.y, head.x - back.x), cs = Math.cos(dir), sn = Math.sin(dir);
      const at = (u: number, v: number): [number, number] => [head.x + (u * cs - v * sn) * CELL * 0.75, head.y + (u * sn + v * cs) * CELL * 0.75];
      PRONGS.forEach(([u, v]) => tile(...at(u, v), '=', INK_RGB, 0.15));
      BODY.forEach(([u, v], i) => tile(...at(u, v), f.cells[i].ch, f.cells[i].spot ? f.skin.spot : f.skin.base));
      // Cable, with packets running along it toward the plug.
      const len = SEGS - CABLE_FROM;
      const packets = [0, 1, 2].map((p) => len - 1 - (Math.floor(t / 90 + f.seed + p * 9) % len));
      for (let k = CABLE_FROM; k < SEGS; k++) {
        const i = k - CABLE_FROM, hit = packets.indexOf(i);
        if (hit >= 0) tile(f.segs[k].x, f.segs[k].y, hit % 2 ? '{' : '#', hit % 2 ? '196, 160, 70' : '232, 97, 90', 0.45);
        else tile(f.segs[k].x, f.segs[k].y, i % 2 ? ':' : '-', INK_RGB, 0.12);
      }
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      if (!still && ++frame % 30 === 0) measure();
      for (const f of plugs) {
        if (!still) swim(f, t);
        if (!still && Math.random() < 0.03) { // a character flickers now and then, like data passing through
          f.cells[Math.floor(Math.random() * f.cells.length)].ch = CHARS[Math.floor(Math.random() * CHARS.length)];
        }
        paint(f, t);
      }
      if (!still) raf = requestAnimationFrame(draw);
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const c = canvas.getBoundingClientRect();
      w = c.width; h = c.height;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = w < 700 ? 3 : 5;
      plugs = Array.from({ length: n }, (_, i) => spawn(i, n));
      measure();
      if (still) draw(0);
    };

    const move = (e: PointerEvent) => {
      const c = canvas.getBoundingClientRect();
      mouse.x = e.clientX - c.left; mouse.y = e.clientY - c.top;
    };
    const leave = () => { mouse.x = mouse.y = -1e4; };

    resize();
    if (!still) raf = requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    if (!still) {
      window.addEventListener('pointermove', move);
      document.documentElement.addEventListener('pointerleave', leave);
    }
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, []);

  return <canvas ref={ref} className="api-field" aria-hidden="true" />;
}
