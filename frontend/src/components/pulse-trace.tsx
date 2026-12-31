// The heartbeat on the sign-in screens. It beats on its own and once for every
// key typed into the form, and goes red and flat when the form is refused.

import { useEffect, useRef } from "react";

const EVENT = "pulse-error";

export const reportPulseError = () => window.dispatchEvent(new Event(EVENT));

// One heartbeat, as heights from -1 to 1.
const BEAT = [
  0, 0.08, 0.14, 0.05, 0, -0.14, 0.45, 1, 0.3, -0.6, -0.25, 0, 0.06, 0.18, 0.22, 0.12, 0,
];
const STEP = 3; // pixels between samples
const SPEED = 130; // pixels a second
const IDLE_MS = 1700;
const ERROR_MS = 1800;

export function PulseTrace({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let samples: number[] = [];
    let waiting: number[] = [];
    let owed = 0;
    let last = performance.now();
    let lastBeat = 0;
    let errorUntil = 0;
    let frame = 0;

    const draw = () => {
      if (!width) return;
      const color = performance.now() < errorUntil ? "#f87171" : "#4ddba5";
      const y = (value: number) => height * 0.62 - value * height * 0.46;

      context.clearRect(0, 0, width, height);
      context.beginPath();
      samples.forEach((value, i) => {
        const x = width - (samples.length - 1 - i) * STEP - 6;
        if (i) context.lineTo(x, y(value));
        else context.moveTo(x, y(value));
      });
      // Older parts of the line fade out to the left.
      const fade = context.createLinearGradient(0, 0, width, 0);
      fade.addColorStop(0, "transparent");
      fade.addColorStop(0.45, color);
      context.strokeStyle = fade;
      context.lineWidth = 2.5;
      context.lineJoin = "round";
      context.lineCap = "round";
      context.shadowColor = color;
      context.shadowBlur = 12;
      context.stroke();

      context.beginPath();
      context.arc(width - 6, y(samples.at(-1) ?? 0), 4, 0, Math.PI * 2);
      context.fillStyle = color;
      context.fill();
    };

    const resize = () => {
      const ratio = window.devicePixelRatio || 1;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.ceil(width / STEP) + 1;
      // A still picture shows a few beats; a moving one starts with them too.
      samples = Array.from({ length: count }, (_, i) => BEAT[i % 56] ?? 0);
      draw();
    };

    const beat = (size: number) => {
      // Fast typing does not pile up more than a couple of beats.
      if (waiting.length < BEAT.length) waiting.push(...BEAT.map((v) => v * size));
      lastBeat = performance.now();
    };

    const tick = (now: number) => {
      owed += (Math.min(now - last, 100) / 1000) * SPEED;
      last = now;
      if (now > errorUntil && now - lastBeat > IDLE_MS) beat(0.8);

      for (; owed >= STEP; owed -= STEP) {
        samples.push(waiting.shift() ?? (Math.random() - 0.5) * 0.03);
        samples.shift();
      }
      draw();
      frame = requestAnimationFrame(tick);
    };

    const onKey = () => {
      errorUntil = 0;
      beat(0.55 + Math.random() * 0.45);
    };
    const onError = () => {
      errorUntil = performance.now() + ERROR_MS;
      waiting = [];
      if (still) draw();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    window.addEventListener(EVENT, onError);
    if (!still) {
      window.addEventListener("input", onKey);
      frame = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener(EVENT, onError);
      window.removeEventListener("input", onKey);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} />;
}
