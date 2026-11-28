import { useRef, useCallback, useEffect } from "react";

/**
 * Buzz Signature Acoustic Marimba Note Synthesis
 * Replicates the physical acoustic properties of a rosewood marimba bar:
 * 1. Warm sine fundamental tone
 * 2. Harmonic 3.98x overtone with fast damping
 * 3. Soft mallet attack thump transient
 * 4. Exponential acoustic decay
 */
function playMarimbaBar(
  ctx: AudioContext,
  freq: number,
  time: number,
  destinationNode: AudioNode,
  duration = 0.55
): OscillatorNode[] {
  const oscs: OscillatorNode[] = [];

  // 1. Fundamental Tone (Warm Rosewood Resonance)
  const oscFund = ctx.createOscillator();
  const gainFund = ctx.createGain();
  oscFund.type = "sine";
  oscFund.frequency.setValueAtTime(freq, time);

  gainFund.gain.setValueAtTime(0, time);
  gainFund.gain.linearRampToValueAtTime(0.24, time + 0.005); // Fast mallet strike
  gainFund.gain.exponentialRampToValueAtTime(0.0001, time + duration);

  oscFund.connect(gainFund);
  gainFund.connect(destinationNode);
  oscFund.start(time);
  oscFund.stop(time + duration);
  oscs.push(oscFund);

  // 2. Double-Octave Overtone (~3.98x freq — Marimba bar tuning characteristic)
  const oscOvertone = ctx.createOscillator();
  const gainOvertone = ctx.createGain();
  oscOvertone.type = "sine";
  oscOvertone.frequency.setValueAtTime(freq * 3.98, time);

  gainOvertone.gain.setValueAtTime(0, time);
  gainOvertone.gain.linearRampToValueAtTime(0.09, time + 0.003);
  gainOvertone.gain.exponentialRampToValueAtTime(0.0001, time + 0.12); // Fast decay

  oscOvertone.connect(gainOvertone);
  gainOvertone.connect(destinationNode);
  oscOvertone.start(time);
  oscOvertone.stop(time + 0.15);
  oscs.push(oscOvertone);

  // 3. Mallet Attack Transient (Subtle acoustic mallet knock)
  const oscThump = ctx.createOscillator();
  const gainThump = ctx.createGain();
  oscThump.type = "triangle";
  oscThump.frequency.setValueAtTime(freq * 0.5, time);

  gainThump.gain.setValueAtTime(0, time);
  gainThump.gain.linearRampToValueAtTime(0.07, time + 0.002);
  gainThump.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);

  oscThump.connect(gainThump);
  gainThump.connect(destinationNode);
  oscThump.start(time);
  oscThump.stop(time + 0.05);
  oscs.push(oscThump);

  return oscs;
}

// Buzz Signature Incoming Marimba Ringtone
// Iconic 8-note uplifting melody (E Major):
// E5 -> B5 -> C#6 -> E6 | G#6 -> F#6 -> D#6 -> E6
function createRingtone(ctx: AudioContext): OscillatorNode[] {
  const master = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  filter.type = "lowpass";
  filter.frequency.value = 3600; // Warm natural filter
  filter.Q.value = 0.8;

  master.gain.value = 0.95;
  filter.connect(master);
  master.connect(ctx.destination);

  const notes = {
    E5: 659.25,
    B5: 987.77,
    CSharp6: 1108.73,
    Dsharp6: 1244.51,
    E6: 1318.51,
    Fsharp6: 1479.98,
    Gsharp6: 1661.22,
  };

  const melody = [
    // Phrase 1: Rising Call
    { note: notes.E5, offset: 0.0, dur: 0.42 },
    { note: notes.B5, offset: 0.14, dur: 0.42 },
    { note: notes.CSharp6, offset: 0.28, dur: 0.42 },
    { note: notes.E6, offset: 0.42, dur: 0.55 },

    // Phrase 2: Joyful Answer
    { note: notes.Gsharp6, offset: 0.74, dur: 0.42 },
    { note: notes.Fsharp6, offset: 0.88, dur: 0.42 },
    { note: notes.Dsharp6, offset: 1.02, dur: 0.42 },
    { note: notes.E6, offset: 1.18, dur: 0.7 },
  ];

  const allOscs: OscillatorNode[] = [];
  const now = ctx.currentTime;
  const cycleLength = 2.8; // Repeats every 2.8 seconds
  const totalCycles = 16;  // Runs up to ~45 seconds

  for (let c = 0; c < totalCycles; c++) {
    const cycleStart = now + c * cycleLength;
    for (const item of melody) {
      const oscs = playMarimbaBar(ctx, item.note, cycleStart + item.offset, filter, item.dur);
      allOscs.push(...oscs);
    }
  }

  return allOscs;
}

// Buzz Signature Soft Dial Tone (Outgoing Call)
// Gentle dual marimba ping (E5 -> B5) with warm acoustic decay every 2.6 seconds
function createDialTone(ctx: AudioContext): OscillatorNode[] {
  const master = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  filter.type = "lowpass";
  filter.frequency.value = 3200;
  master.gain.value = 0.7;

  filter.connect(master);
  master.connect(ctx.destination);

  const allOscs: OscillatorNode[] = [];
  const now = ctx.currentTime;
  const cycleLength = 2.6;
  const totalCycles = 20;

  for (let c = 0; c < totalCycles; c++) {
    const cycleStart = now + c * cycleLength;
    const o1 = playMarimbaBar(ctx, 659.25, cycleStart, filter, 0.45); // E5
    const o2 = playMarimbaBar(ctx, 987.77, cycleStart + 0.18, filter, 0.6); // B5
    allOscs.push(...o1, ...o2);
  }

  return allOscs;
}

export function useCallSounds() {
  const ctxRef = useRef<AudioContext | null>(null);
  const oscsRef = useRef<OscillatorNode[]>([]);

  const stopSound = useCallback(() => {
    oscsRef.current.forEach((o) => {
      try { o.stop(); } catch {}
    });
    oscsRef.current = [];
    if (ctxRef.current) {
      ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
  }, []);

  const playRingtone = useCallback(() => {
    stopSound();
    const ctx = new AudioContext();
    ctxRef.current = ctx;
    oscsRef.current = createRingtone(ctx);
  }, [stopSound]);

  const playDialTone = useCallback(() => {
    stopSound();
    const ctx = new AudioContext();
    ctxRef.current = ctx;
    oscsRef.current = createDialTone(ctx);
  }, [stopSound]);

  useEffect(() => {
    return () => { stopSound(); };
  }, [stopSound]);

  return { playRingtone, playDialTone, stopSound };
}
