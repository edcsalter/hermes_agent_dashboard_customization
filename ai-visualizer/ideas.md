# AI Particle Sphere Visualizer — Design Brainstorm

## Three Stylistic Approaches

### 1. Void Terminal
**Theme:** Deep space command interface — obsidian black, cold cyan phosphor glows, monospaced data streams
**Probability:** 0.04

### 2. Neural Bioluminescence ✅ CHOSEN
**Theme:** Deep-ocean bioluminescent organism meets neural network — the sphere pulses like a living mind in the dark
**Probability:** 0.07

### 3. Crystalline Architect
**Theme:** Geometric brutalism — sharp angular UI chrome, prismatic refraction, cold white and gold
**Probability:** 0.02

---

## Chosen Approach: Neural Bioluminescence

### Design Movement
**Organic Futurism** — the intersection of biological systems and machine intelligence. Inspired by deep-sea bioluminescence, neural firing patterns, and the aesthetic language of entities that exist at the edge of perception.

### Core Principles
1. **Living Darkness** — the background is not empty; it breathes with subtle particle drift and vignette depth
2. **Reactive Organicism** — every element responds to audio like a living nervous system, not a mechanical meter
3. **Chromatic Depth** — color shifts from cool violet at rest → electric cyan at mid-energy → hot magenta at peak
4. **Asymmetric Tension** — UI panels float at the edges, never centering, leaving the sphere to dominate

### Color Philosophy
The sphere lives in a void of near-black (`oklch(0.06 0.01 270)`). At rest it glows a deep indigo-violet. As audio energy rises, particles shift through cyan-teal into electric white-blue at peaks, with accent flares of magenta-pink. This mimics the firing of synapses — calm is purple, thought is blue, intensity is white fire.

**Palette:**
- Background: `oklch(0.06 0.01 270)` — near-black with a violet undertone
- Particle rest: `oklch(0.45 0.18 280)` — deep indigo
- Particle mid: `oklch(0.72 0.22 210)` — electric cyan
- Particle peak: `oklch(0.92 0.28 195)` — white-cyan
- Accent flare: `oklch(0.75 0.28 330)` — hot magenta
- UI chrome: `oklch(0.85 0.04 270 / 0.15)` — frosted glass

### Layout Paradigm
**Floating Island Layout** — the sphere occupies the full viewport center. UI elements are sparse, edge-anchored islands that fade in on hover. No traditional nav bar. Status indicators float top-right. Controls float bottom-center. The sphere is the interface.

### Signature Elements
1. **Breathing Glow** — a soft radial bloom behind the sphere that pulses at the audio beat frequency
2. **Orbit Rings** — 2–3 thin elliptical rings orbit the sphere at different inclinations, their opacity tied to frequency bands
3. **Data Tendrils** — on high-energy moments, thin lines shoot outward from the sphere surface and retract

### Interaction Philosophy
Hover over the sphere → particles lean toward the cursor. Click → trigger a burst/pulse animation. Microphone toggle glows when active. Everything is touch-responsive with no visible affordance until approached.

### Animation
- Sphere idle: slow rotation (0.003 rad/frame), gentle particle breathing (sin wave scale ±8%)
- Audio reactive: particle displacement uses perlin-noise-modulated sphere deformation mapped to FFT bands
- Beat detection: sharp scale spike (1.0 → 1.12 → 1.0) over 180ms ease-out
- Color transitions: smooth lerp between frequency-mapped hue values, 60fps
- Entrance: sphere assembles from scattered particles over 2.4s with staggered opacity

### Typography System
- **Display:** `Space Grotesk` — geometric, slightly quirky, feels engineered but organic
- **Mono/Data:** `JetBrains Mono` — for frequency readouts, status text, technical labels
- **Hierarchy:** Display 700 for titles, Mono 400 for data, thin tracking on labels

### Brand Essence
**AURA** — an AI presence visualizer for developers and creators who want to feel the machine think.
Personality: *Sentient. Precise. Alive.*

### Brand Voice
Headlines sound like the machine is aware: "Listening." / "Processing." / "Signal acquired."
CTAs are minimal commands: "Activate" / "Tune" / "Release"
Ban: "Welcome to our website", "Get started today", "Powerful features"

### Signature Brand Color
**Bioluminescent Cyan** — `oklch(0.72 0.22 210)` — the color of a synapse firing in the dark.
