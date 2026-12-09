import { useEffect, useRef } from 'react';

// Полярная карта неба: центр — зенит, край — горизонт, сверху — север.
export default function SkyPlot({ sky, selected, onPick, labels = ['N', 'E', 'S', 'W'], ariaLabel }) {
  const ref = useRef();
  const pointsRef = useRef([]);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    const size = cv.clientWidth;
    cv.width = size * dpr;
    cv.height = size * dpr;
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const c = size / 2;
    const R = c - 26;
    ctx.clearRect(0, 0, size, size);

    // фон
    const bg = ctx.createRadialGradient(c, c, 0, c, c, R);
    bg.addColorStop(0, sky?.dark ? 'rgba(20,30,60,0.55)' : 'rgba(40,70,120,0.35)');
    bg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(c, c, R, 0, Math.PI * 2);
    ctx.fill();

    // сетка: высоты 0/30/60
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    [90, 60, 30].forEach((el) => {
      ctx.beginPath();
      ctx.arc(c, c, (R * el) / 90, 0, Math.PI * 2);
      ctx.stroke();
    });
    for (let a = 0; a < 360; a += 30) {
      const r = (a * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(c, c);
      ctx.lineTo(c + Math.sin(r) * R, c - Math.cos(r) * R);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [
      [labels[0], 0],
      [labels[1], 90],
      [labels[2], 180],
      [labels[3], 270],
    ].forEach(([t, a]) => {
      const r = (a * Math.PI) / 180;
      ctx.fillText(t, c + Math.sin(r) * (R + 14), c - Math.cos(r) * (R + 14));
    });
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText('30°', c + 4, c - (R * 60) / 90 + 9);
    ctx.fillText('60°', c + 4, c - (R * 30) / 90 + 9);

    const pts = [];
    if (sky) {
      // сначала тусклые, потом яркие — чтобы яркие были сверху
      const list = [...sky.list].sort((a, b) => Number(a.lit) - Number(b.lit));
      for (const s of list) {
        const rr = (R * (90 - s.el)) / 90;
        const a = (s.az * Math.PI) / 180;
        const x = c + Math.sin(a) * rr;
        const y = c - Math.cos(a) * rr;
        pts.push({ x, y, i: s.i });
        if (s.eye) {
          const g = ctx.createRadialGradient(x, y, 0, x, y, 9);
          g.addColorStop(0, 'rgba(127,212,255,0.9)');
          g.addColorStop(1, 'rgba(127,212,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, 9, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = s.lit ? 'rgba(235,245,255,0.95)' : 'rgba(110,130,190,0.55)';
        ctx.beginPath();
        ctx.arc(x, y, s.lit ? 2 : 1.6, 0, Math.PI * 2);
        ctx.fill();
        if (s.i === selected) {
          ctx.strokeStyle = '#7fd4ff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x, y, 8, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    pointsRef.current = pts;
  }, [sky, selected, labels]);

  const onClick = (e) => {
    const rect = ref.current.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let best = null;
    let bd = 12 * 12;
    for (const p of pointsRef.current) {
      const d = (p.x - mx) ** 2 + (p.y - my) ** 2;
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    if (best) onPick(best.i);
  };

  return <canvas ref={ref} className="skyplot" onClick={onClick} aria-label={ariaLabel} />;
}
