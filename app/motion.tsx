'use client';
import { useEffect, useRef } from 'react';

// Home page background: API tokens drift upward all the time; near the cursor they wire up to it
// and the cursor leaves a trail of packets. Static frame only when the user prefers reduced motion.
const TOKENS = ['GET', 'POST', 'PUT', 'DELETE', '{ }', '[ ]', '200', '201', '404', '429', '/v1', 'JSON', '=>', 'x-api-key', '?q=', 'MCP'];
const INK = '18, 51, 45';
const CORAL = '232, 97, 90';

type P = { x: number; y: number; vx: number; vy: number; t: string; a: number; phase: number };

export function ApiField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, raf = 0;
    let ps: P[] = [];
    const mouse = { x: -1e4, y: -1e4 };
    const trail: { x: number; y: number; life: number }[] = [];

    const make = (y?: number): P => ({
      x: Math.random() * w, y: y ?? Math.random() * h,
      vx: (Math.random() - 0.5) * 0.2, vy: -(0.15 + Math.random() * 0.35),
      t: TOKENS[Math.floor(Math.random() * TOKENS.length)], a: 0.15 + Math.random() * 0.25, phase: Math.random() * 6.28,
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ps = Array.from({ length: Math.round(Math.min(70, (w * h) / 22000)) }, () => make());
      if (still) draw(0);
    };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.font = '600 12px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const p of ps) {
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy);
        if (!still) {
          if (d < 140 && d > 1) { p.x += (dx / d) * 0.6; p.y += (dy / d) * 0.6; } // nudge away from the cursor
          p.x += p.vx + Math.sin(time / 1500 + p.phase) * 0.15; p.y += p.vy;
          if (p.y < -20) Object.assign(p, make(h + 20));
          if (p.x < -40) p.x = w + 40; else if (p.x > w + 40) p.x = -40;
        }
        if (d < 180) {
          ctx.strokeStyle = `rgba(${CORAL}, ${(1 - d / 180) * 0.6})`;
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(mouse.x, mouse.y); ctx.lineTo(p.x, p.y); ctx.stroke();
        }
        ctx.fillStyle = d < 180 ? `rgba(${CORAL}, 0.9)` : `rgba(${INK}, ${p.a})`;
        ctx.fillText(p.t, p.x, p.y);
      }
      for (let i = trail.length - 1; i >= 0; i--) {
        const q = trail[i];
        q.life -= 0.025; q.y -= 0.3;
        if (q.life <= 0) { trail.splice(i, 1); continue; }
        ctx.fillStyle = i % 2 ? `rgba(${CORAL}, ${q.life})` : `rgba(241, 227, 184, ${q.life})`;
        ctx.fillRect(Math.round(q.x) - 3, Math.round(q.y) - 3, 6, 6);
      }
      if (!still) raf = requestAnimationFrame(draw);
    };

    const move = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - mouse.x, e.clientY - mouse.y) > 14 && !still) trail.push({ x: e.clientX, y: e.clientY, life: 1 });
      if (trail.length > 40) trail.shift();
      mouse.x = e.clientX; mouse.y = e.clientY;
    };
    const leave = () => { mouse.x = mouse.y = -1e4; };

    resize();
    raf = requestAnimationFrame(draw);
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
