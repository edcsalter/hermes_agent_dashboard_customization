/**
 * AURA — Home Page
 * Neural Bioluminescence design system
 *
 * Layout: Full-viewport canvas (WebGL) with floating island UI panels
 *  - Top-left: AURA brand mark + status
 *  - Top-right: System metrics (floating glass panel)
 *  - Bottom-center: Controls + frequency analyzer
 *  - Left edge: Vertical label
 *  - Center: WebGL canvas (sphere is the UI)
 */

import { useRef, useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Mic, MicOff, Upload, Pause, Zap,
  Activity, Radio, RotateCcw, ChevronRight
} from 'lucide-react';
import { useParticleSphere } from '@/hooks/useParticleSphere';
import FrequencyAnalyzer from '@/components/FrequencyAnalyzer';

// ─── Status messages ──────────────────────────────────────────────────────────
const STATUS_IDLE = [
  'Awaiting signal.',
  'Neural pathways idle.',
  'Listening for input.',
  'Resonance calibrated.',
  'Standing by.',
];
const STATUS_ACTIVE = [
  'Signal acquired.',
  'Processing waveform.',
  'Neural sync active.',
  'Frequency mapped.',
  'Resonance detected.',
];

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [micActive, setMicActive] = useState(false);
  const [fileActive, setFileActive] = useState(false);
  const [statusMsg, setStatusMsg] = useState(STATUS_IDLE[0]);
  const [metrics, setMetrics] = useState({ energy: 0, bass: 0, mid: 0, treble: 0 });
  const [fileName, setFileName] = useState<string | null>(null);
  const [rotSpeed, setRotSpeed] = useState(1.5);
  const [entered, setEntered] = useState(false);

  const controls = useParticleSphere(canvasRef);
  const isActive = micActive || fileActive;

  // Entrance
  useEffect(() => {
    const t = setTimeout(() => setEntered(true), 300);
    return () => clearTimeout(t);
  }, []);

  // Status cycling
  useEffect(() => {
    const msgs = isActive ? STATUS_ACTIVE : STATUS_IDLE;
    let idx = 0;
    const interval = setInterval(() => {
      idx = (idx + 1) % msgs.length;
      setStatusMsg(msgs[idx]);
    }, 3500);
    return () => clearInterval(interval);
  }, [isActive]);

  // Metrics update
  useEffect(() => {
    const interval = setInterval(() => {
      const s = controls.audioState.current;
      setMetrics({
        energy: Math.round(s.energy * 100),
        bass:   Math.round(s.bass   * 100),
        mid:    Math.round(s.mid    * 100),
        treble: Math.round(s.treble * 100),
      });
    }, 80);
    return () => clearInterval(interval);
  }, [controls.audioState]);

  const toggleMic = useCallback(async () => {
    if (micActive) {
      controls.stopMic();
      setMicActive(false);
    } else {
      if (fileActive) { controls.stopFile(); setFileActive(false); setFileName(null); }
      await controls.startMic();
      setMicActive(true);
    }
  }, [micActive, fileActive, controls]);

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (micActive) { controls.stopMic(); setMicActive(false); }
    if (fileActive) { controls.stopFile(); }
    setFileName(file.name);
    await controls.startFile(file);
    setFileActive(true);
    e.target.value = '';
  }, [micActive, fileActive, controls]);

  const stopFile = useCallback(() => {
    controls.stopFile();
    setFileActive(false);
    setFileName(null);
  }, [controls]);

  const handleRotSpeed = useCallback((v: number) => {
    setRotSpeed(v);
    controls.setRotationSpeed(v * 0.001);
  }, [controls]);

  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: '#000' }}>

      {/* ── WebGL Canvas ─────────────────────────────────────────────── */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
        style={{ touchAction: 'none' }}
      />

      {/* ── Radial ambient glow ──────────────────────────────────────── */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(ellipse 55% 55% at 50% 50%,
            rgba(30, 15, 100, ${0.06 + metrics.energy * 0.0012}) 0%,
            rgba(5, 180, 220, ${0.02 + metrics.energy * 0.0004}) 35%,
            transparent 70%)`,
          transition: 'background 0.4s ease',
        }}
      />

      {/* ── Vignette ─────────────────────────────────────────────────── */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(ellipse 80% 80% at 50% 50%, transparent 40%, rgba(0,0,0,0.55) 100%)`,
          zIndex: 4,
        }}
      />

      {/* ── Scanlines ────────────────────────────────────────────────── */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `repeating-linear-gradient(
            0deg,
            transparent,
            transparent 3px,
            rgba(10, 200, 240, 0.013) 3px,
            rgba(10, 200, 240, 0.013) 4px
          )`,
          zIndex: 5,
        }}
      />

      {/* ── TOP LEFT: Brand ──────────────────────────────────────────── */}
      <motion.div
        className="absolute top-6 left-6 z-20 flex items-center gap-3"
        initial={{ opacity: 0, x: -24 }}
        animate={entered ? { opacity: 1, x: 0 } : {}}
        transition={{ duration: 0.9, ease: [0.23, 1, 0.32, 1] }}
      >
        <img
          src="/manus-storage/aura-logo_2ddb9871.png"
          alt="AURA"
          className="w-9 h-9 object-contain"
          style={{ filter: 'drop-shadow(0 0 10px rgba(10,200,240,0.7))' }}
        />
        <div>
          <div style={{
            fontFamily: "'Space Grotesk', sans-serif",
            fontSize: '18px',
            fontWeight: 700,
            letterSpacing: '0.32em',
            color: 'rgba(10, 210, 250, 0.95)',
            textShadow: '0 0 18px rgba(10,200,240,0.7), 0 0 40px rgba(10,200,240,0.3)',
          }}>
            AURA
          </div>
          <div style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: '8.5px',
            letterSpacing: '0.22em',
            textTransform: 'uppercase',
            color: 'rgba(80, 140, 180, 0.65)',
          }}>
            AI Presence Visualizer
          </div>
        </div>
      </motion.div>

      {/* ── TOP RIGHT: System metrics ─────────────────────────────────── */}
      <motion.div
        className="absolute top-6 right-6 z-20"
        initial={{ opacity: 0, x: 24 }}
        animate={entered ? { opacity: 1, x: 0 } : {}}
        transition={{ duration: 0.9, delay: 0.1, ease: [0.23, 1, 0.32, 1] }}
        style={{
          background: 'rgba(5, 12, 28, 0.65)',
          border: '1px solid rgba(10, 200, 240, 0.16)',
          backdropFilter: 'blur(18px)',
          borderRadius: '12px',
          padding: '14px 16px',
          minWidth: '172px',
        }}
      >
        {/* Status indicator */}
        <div className="flex items-center gap-2 mb-3">
          <div style={{
            width: 6, height: 6, borderRadius: '50%',
            background: isActive ? 'rgba(220, 60, 255, 0.9)' : 'rgba(10, 200, 240, 0.7)',
            boxShadow: isActive ? '0 0 8px rgba(220,60,255,0.8)' : '0 0 8px rgba(10,200,240,0.6)',
            animation: isActive ? 'pulse-active 0.8s ease-in-out infinite' : 'pulse-idle 2s ease-in-out infinite',
          }} />
          <span style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: '9px',
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
            color: isActive ? 'rgba(220, 60, 255, 0.8)' : 'rgba(80, 140, 180, 0.7)',
          }}>
            {isActive ? 'Live' : 'Standby'}
          </span>
        </div>

        {/* Metric bars */}
        {[
          { label: 'ENERGY', value: metrics.energy, color: 'rgba(10, 200, 240, 0.9)',  glow: 'rgba(10,200,240,0.4)' },
          { label: 'BASS',   value: metrics.bass,   color: 'rgba(200, 50, 240, 0.9)',  glow: 'rgba(200,50,240,0.4)' },
          { label: 'MID',    value: metrics.mid,    color: 'rgba(10, 200, 240, 0.85)', glow: 'rgba(10,200,240,0.3)' },
          { label: 'TREBLE', value: metrics.treble, color: 'rgba(140, 240, 255, 0.9)', glow: 'rgba(140,240,255,0.3)' },
        ].map(({ label, value, color, glow }) => (
          <div key={label} style={{ marginBottom: '8px' }}>
            <div className="flex justify-between items-center" style={{ marginBottom: '3px' }}>
              <span style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: '8.5px',
                letterSpacing: '0.15em',
                color: 'rgba(60, 110, 150, 0.8)',
              }}>
                {label}
              </span>
              <span style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: '10px',
                fontWeight: 500,
                color,
                textShadow: `0 0 6px ${glow}`,
              }}>
                {value.toString().padStart(3, '0')}
              </span>
            </div>
            <div style={{
              height: '2px',
              borderRadius: '1px',
              background: 'rgba(10, 200, 240, 0.08)',
              overflow: 'hidden',
            }}>
              <motion.div
                style={{
                  height: '100%',
                  borderRadius: '1px',
                  background: color,
                  boxShadow: `0 0 5px ${glow}`,
                }}
                animate={{ width: `${value}%` }}
                transition={{ duration: 0.08, ease: 'linear' }}
              />
            </div>
          </div>
        ))}
      </motion.div>

      {/* ── LEFT EDGE: Vertical label ─────────────────────────────────── */}
      <motion.div
        className="absolute left-5 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-3"
        initial={{ opacity: 0 }}
        animate={entered ? { opacity: 1 } : {}}
        transition={{ duration: 1.2, delay: 0.5 }}
      >
        <div style={{
          writingMode: 'vertical-rl',
          textOrientation: 'mixed',
          transform: 'rotate(180deg)',
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: '8px',
          letterSpacing: '0.22em',
          color: 'rgba(40, 90, 130, 0.6)',
        }}>
          NEURAL · RESONANCE · v2.4.1
        </div>
        <div style={{
          width: '1px',
          height: '50px',
          background: 'linear-gradient(to bottom, transparent, rgba(10,200,240,0.25), transparent)',
        }} />
      </motion.div>

      {/* ── CENTER STATUS TEXT ────────────────────────────────────────── */}
      <div
        className="absolute left-1/2 -translate-x-1/2 z-10 pointer-events-none"
        style={{ top: 'calc(50% - 210px)' }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={statusMsg}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            transition={{ duration: 0.55 }}
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: '10px',
              letterSpacing: '0.28em',
              textTransform: 'uppercase',
              color: isActive
                ? 'rgba(10, 200, 240, 0.65)'
                : 'rgba(50, 100, 140, 0.5)',
              whiteSpace: 'nowrap',
            }}
          >
            {statusMsg}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* ── BOTTOM CENTER: Controls + Analyzer ───────────────────────── */}
      <motion.div
        className="absolute bottom-8 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-3"
        initial={{ opacity: 0, y: 24 }}
        animate={entered ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.9, delay: 0.25, ease: [0.23, 1, 0.32, 1] }}
      >
        {/* Frequency Analyzer panel */}
        <div style={{
          background: 'rgba(3, 10, 22, 0.7)',
          border: '1px solid rgba(10, 200, 240, 0.14)',
          backdropFilter: 'blur(16px)',
          borderRadius: '12px',
          padding: '10px 14px 8px',
        }}>
          <div className="flex items-center gap-2" style={{ marginBottom: '6px' }}>
            <Activity size={9} style={{ color: 'rgba(60, 120, 160, 0.7)' }} />
            <span style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: '8.5px',
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: 'rgba(50, 100, 140, 0.7)',
            }}>
              Frequency Spectrum
            </span>
          </div>
          <FrequencyAnalyzer
            audioStateRef={controls.audioState}
            width={288}
            height={52}
            barCount={64}
          />
        </div>

        {/* Controls row */}
        <div className="flex items-center gap-2.5">
          {/* Mic */}
          <motion.button
            onClick={toggleMic}
            whileTap={{ scale: 0.91 }}
            title={micActive ? 'Stop microphone' : 'Start microphone'}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 40, height: 40, borderRadius: '50%',
              background: micActive ? 'rgba(200, 50, 240, 0.18)' : 'rgba(5, 15, 30, 0.65)',
              border: `1px solid ${micActive ? 'rgba(200,50,240,0.55)' : 'rgba(10,200,240,0.22)'}`,
              color: micActive ? 'rgba(200, 50, 240, 0.95)' : 'rgba(10, 200, 240, 0.8)',
              boxShadow: micActive ? '0 0 14px rgba(200,50,240,0.3)' : 'none',
              backdropFilter: 'blur(8px)',
              transition: 'all 0.2s cubic-bezier(0.23,1,0.32,1)',
              cursor: 'pointer',
            }}
          >
            {micActive ? <MicOff size={15} /> : <Mic size={15} />}
          </motion.button>

          {/* Upload */}
          <motion.button
            onClick={() => fileInputRef.current?.click()}
            whileTap={{ scale: 0.91 }}
            title="Load audio file"
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 40, height: 40, borderRadius: '50%',
              background: 'rgba(5, 15, 30, 0.65)',
              border: '1px solid rgba(10, 200, 240, 0.22)',
              color: 'rgba(10, 200, 240, 0.8)',
              backdropFilter: 'blur(8px)',
              transition: 'all 0.2s cubic-bezier(0.23,1,0.32,1)',
              cursor: 'pointer',
            }}
          >
            <Upload size={15} />
          </motion.button>
          <input ref={fileInputRef} type="file" accept="audio/*" className="hidden" onChange={handleFileChange} />

          {/* File stop */}
          <AnimatePresence>
            {fileActive && (
              <motion.button
                onClick={stopFile}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                whileTap={{ scale: 0.91 }}
                title="Stop audio file"
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  width: 40, height: 40, borderRadius: '50%',
                  background: 'rgba(200, 50, 240, 0.18)',
                  border: '1px solid rgba(200, 50, 240, 0.55)',
                  color: 'rgba(200, 50, 240, 0.95)',
                  boxShadow: '0 0 14px rgba(200,50,240,0.3)',
                  backdropFilter: 'blur(8px)',
                  cursor: 'pointer',
                }}
              >
                <Pause size={15} />
              </motion.button>
            )}
          </AnimatePresence>

          {/* Divider */}
          <div style={{ width: 1, height: 28, background: 'rgba(10,200,240,0.12)' }} />

          {/* Pulse burst */}
          <motion.button
            onClick={() => controls.triggerPulse()}
            whileTap={{ scale: 0.91 }}
            title="Trigger pulse"
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 40, height: 40, borderRadius: '50%',
              background: 'rgba(5, 15, 30, 0.65)',
              border: '1px solid rgba(10, 200, 240, 0.22)',
              color: 'rgba(10, 200, 240, 0.8)',
              backdropFilter: 'blur(8px)',
              transition: 'all 0.2s cubic-bezier(0.23,1,0.32,1)',
              cursor: 'pointer',
            }}
          >
            <Zap size={15} />
          </motion.button>

          {/* Rotation speed */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: '7px',
            background: 'rgba(5, 15, 30, 0.65)',
            border: '1px solid rgba(10, 200, 240, 0.16)',
            borderRadius: '20px',
            padding: '6px 12px',
            backdropFilter: 'blur(8px)',
          }}>
            <RotateCcw size={10} style={{ color: 'rgba(60,120,160,0.7)' }} />
            <input
              type="range"
              min={0}
              max={5}
              step={0.1}
              value={rotSpeed}
              onChange={e => handleRotSpeed(parseFloat(e.target.value))}
              style={{
                width: '60px',
                height: '3px',
                appearance: 'none',
                WebkitAppearance: 'none',
                background: `linear-gradient(to right, rgba(10,200,240,0.8) ${rotSpeed / 5 * 100}%, rgba(10,200,240,0.12) ${rotSpeed / 5 * 100}%)`,
                borderRadius: '2px',
                outline: 'none',
                cursor: 'pointer',
              }}
            />
          </div>
        </div>

        {/* File name */}
        <AnimatePresence>
          {fileName && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              className="flex items-center gap-2"
            >
              <Radio size={8} style={{ color: 'rgba(200, 50, 240, 0.7)' }} />
              <span style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: '8.5px',
                letterSpacing: '0.12em',
                color: 'rgba(60, 110, 150, 0.75)',
                maxWidth: '220px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}>
                {fileName}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* ── BOTTOM RIGHT: Hint ────────────────────────────────────────── */}
      <motion.div
        className="absolute bottom-8 right-6 z-20 flex items-center gap-1.5"
        initial={{ opacity: 0 }}
        animate={entered ? { opacity: 1 } : {}}
        transition={{ duration: 1, delay: 1.4 }}
        style={{
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: '8.5px',
          letterSpacing: '0.15em',
          color: 'rgba(40, 80, 120, 0.55)',
        }}
      >
        <span>DRAG TO ROTATE</span>
        <ChevronRight size={8} />
      </motion.div>

      {/* ── BOTTOM LEFT: Coordinates ──────────────────────────────────── */}
      <motion.div
        className="absolute bottom-8 left-6 z-20"
        initial={{ opacity: 0 }}
        animate={entered ? { opacity: 1 } : {}}
        transition={{ duration: 1, delay: 0.9 }}
      >
        <CoordinateDisplay />
      </motion.div>

      {/* Pulse keyframes */}
      <style>{`
        @keyframes pulse-idle {
          0%, 100% { opacity: 0.4; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.35); }
        }
        @keyframes pulse-active {
          0%, 100% { opacity: 0.8; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.5); }
        }
        input[type=range]::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: rgba(10, 200, 240, 0.9);
          box-shadow: 0 0 6px rgba(10, 200, 240, 0.6);
          cursor: pointer;
        }
        input[type=range]::-moz-range-thumb {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: rgba(10, 200, 240, 0.9);
          box-shadow: 0 0 6px rgba(10, 200, 240, 0.6);
          cursor: pointer;
          border: none;
        }
      `}</style>
    </div>
  );
}

// ─── Coordinate display ───────────────────────────────────────────────────────
function CoordinateDisplay() {
  const [coords, setCoords] = useState({ x: 0.0000, y: 0.0000, z: 1.0000 });

  useEffect(() => {
    const interval = setInterval(() => {
      setCoords({
        x: parseFloat(((Math.random() - 0.5) * 0.02).toFixed(4)),
        y: parseFloat(((Math.random() - 0.5) * 0.02).toFixed(4)),
        z: parseFloat((1.0 + (Math.random() - 0.5) * 0.005).toFixed(4)),
      });
    }, 1500);
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: '8.5px',
      letterSpacing: '0.1em',
      color: 'rgba(40, 80, 120, 0.55)',
      lineHeight: 1.7,
    }}>
      <div>X: {coords.x >= 0 ? ' ' : ''}{coords.x.toFixed(4)}</div>
      <div>Y: {coords.y >= 0 ? ' ' : ''}{coords.y.toFixed(4)}</div>
      <div>Z: {coords.z.toFixed(4)}</div>
    </div>
  );
}
