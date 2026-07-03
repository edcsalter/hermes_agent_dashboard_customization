/**
 * AURA — FrequencyAnalyzer
 * Real-time frequency bar chart using canvas
 * Neural Bioluminescence: indigo → cyan → white gradient bars
 */

import { useEffect, useRef, MutableRefObject } from 'react';
import type { AudioState } from '@/hooks/useParticleSphere';

interface Props {
  audioStateRef: MutableRefObject<AudioState>;
  width?: number;
  height?: number;
  barCount?: number;
}

export default function FrequencyAnalyzer({
  audioStateRef,
  width = 280,
  height = 52,
  barCount = 64,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const smoothedRef = useRef<Float32Array>(new Float32Array(barCount));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const draw = () => {
      animRef.current = requestAnimationFrame(draw);
      ctx.clearRect(0, 0, width, height);

      const smoothed = smoothedRef.current;
      const { isActive, frequencyData } = audioStateRef.current;
      const barW = (width / barCount) - 0.8;
      const lerpFast = isActive ? 0.28 : 0.05;

      for (let i = 0; i < barCount; i++) {
        let raw = 0;
        if (frequencyData && isActive) {
          const idx = Math.floor((i / barCount) * (frequencyData.length * 0.65));
          raw = frequencyData[idx] / 255;
        } else {
          // Idle wave animation
          const t = Date.now() / 1000;
          raw = Math.max(0, Math.sin(t * 1.2 + i * 0.35) * 0.06 + 0.03);
        }

        smoothed[i] += (raw - smoothed[i]) * lerpFast;
        const barH = Math.max(1.5, smoothed[i] * (height - 4));
        const x = i * (barW + 0.8);
        const y = height - barH;

        // Color gradient per bar
        const grad = ctx.createLinearGradient(0, height, 0, y);
        if (smoothed[i] > 0.7) {
          grad.addColorStop(0,   'rgba(80, 20, 180, 0.9)');
          grad.addColorStop(0.4, 'rgba(10, 190, 220, 0.95)');
          grad.addColorStop(0.8, 'rgba(140, 240, 255, 1.0)');
          grad.addColorStop(1,   'rgba(220, 255, 255, 1.0)');
        } else {
          grad.addColorStop(0,   'rgba(45, 15, 140, 0.85)');
          grad.addColorStop(0.6, 'rgba(10, 180, 210, 0.9)');
          grad.addColorStop(1,   'rgba(80, 220, 240, 0.95)');
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, [1.5, 1.5, 0, 0]);
        ctx.fill();

        // Peak dot
        if (smoothed[i] > 0.5) {
          ctx.shadowColor = 'rgba(10, 200, 240, 0.9)';
          ctx.shadowBlur = 5;
          ctx.fillStyle = 'rgba(180, 245, 255, 0.9)';
          ctx.fillRect(x, y - 2, barW, 1.5);
          ctx.shadowBlur = 0;
        }
      }
    };

    draw();
    return () => cancelAnimationFrame(animRef.current);
  }, [audioStateRef, width, height, barCount]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height, display: 'block' }}
    />
  );
}
