import { useEffect, useRef } from 'react';

export default function Starfield() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let stars = [];
    let frame = 0;
    let raf = 0;
    // pointer parallax: stars drift with the mouse, nearer (bigger) stars move more
    const target = { x: 0, y: 0 };
    const offset = { x: 0, y: 0 };
    const pointer = { x: -9999, y: -9999 };

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.round((window.innerWidth * window.innerHeight) / 9000);
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: Math.random() * 1.1 + 0.25,
        base: Math.random() * 0.45 + 0.1,
        speed: Math.random() * 0.02 + 0.004,
        phase: Math.random() * Math.PI * 2,
        depth: Math.random() * 0.9 + 0.1,
      }));
      draw();
    }

    function draw() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      offset.x += (target.x - offset.x) * 0.06;
      offset.y += (target.y - offset.y) * 0.06;
      for (const s of stars) {
        const x = (((s.x + offset.x * s.depth) % w) + w) % w;
        const y = (((s.y + offset.y * s.depth) % h) + h) % h;
        const twinkle = reduceMotion ? 0 : Math.sin(frame * s.speed + s.phase) * 0.18;
        // stars near the cursor glow a little brighter
        const d = Math.hypot(x - pointer.x, y - pointer.y);
        const near = d < 140 ? (1 - d / 140) * 0.5 : 0;
        const alpha = Math.min(1, Math.max(0.04, s.base + twinkle + near));
        ctx.beginPath();
        ctx.arc(x, y, s.r + near * 1.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(226, 192, 128, ${alpha})`;
        ctx.fill();
      }
    }

    function loop() {
      frame += 1;
      draw();
      raf = requestAnimationFrame(loop);
    }

    function onPointer(e) {
      if (e.pointerType !== 'mouse') return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      target.x = (e.clientX / window.innerWidth - 0.5) * -40;
      target.y = (e.clientY / window.innerHeight - 0.5) * -40;
    }

    resize();
    if (!reduceMotion) {
      raf = requestAnimationFrame(loop);
      window.addEventListener('pointermove', onPointer, { passive: true });
    }
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
    };
  }, []);

  return <canvas ref={canvasRef} className="starfield" aria-hidden="true" />;
}
