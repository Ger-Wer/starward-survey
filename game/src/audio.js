// Starward Survey — synthesized audio (Web Audio API).
// All sounds generated programmatically, no external files.

let audioCtx = null;
let masterGain = null;
let muted = false;

export function initAudio() {
  if (audioCtx) return audioCtx;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  masterGain = audioCtx.createGain();
  masterGain.connect(audioCtx.destination);
  masterGain.gain.value = 0.35; // overall volume
  return audioCtx;
}

export function getAudioContext() {
  return audioCtx;
}

export function setMuted(m) {
  muted = m;
  if (masterGain) masterGain.gain.value = m ? 0 : 0.35;
}

export function isMuted() {
  return muted;
}

function createOscillator(type, freq, duration, gainValue = 1) {
  if (!audioCtx || muted) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.value = gainValue;
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
  return osc;
}

function createEnvelope(gain, attack, decay, sustain, release, peak = 1) {
  const now = audioCtx.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(peak, now + attack);
  gain.gain.linearRampToValueAtTime(sustain, now + attack + decay);
  gain.gain.setValueAtTime(sustain, now + attack + decay);
  gain.gain.linearRampToValueAtTime(0, now + attack + decay + release);
}

// Thrust loop (continuous while thrusting)
let thrustOsc = null;
let thrustGain = null;

export function startThrustSound() {
  if (!audioCtx || muted || thrustOsc) return;
  thrustOsc = audioCtx.createOscillator();
  thrustGain = audioCtx.createGain();
  thrustOsc.type = 'sawtooth';
  thrustOsc.frequency.value = 65; // low C
  thrustGain.gain.value = 0.08;
  thrustOsc.connect(thrustGain);
  thrustGain.connect(masterGain);
  // Add a filter for engine character
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 200;
  filter.Q.value = 2;
  thrustGain.disconnect();
  thrustGain.connect(filter);
  filter.connect(masterGain);
  thrustOsc.start();
}

export function stopThrustSound() {
  if (thrustOsc) {
    thrustOsc.stop();
    thrustOsc.disconnect();
    if (thrustGain) thrustGain.disconnect();
    thrustOsc = null;
    thrustGain = null;
  }
}

export function playScanPing() {
  if (!audioCtx || muted) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(880, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(1760, audioCtx.currentTime + 0.15);
  gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.35);
}

export function playDiscoveryChord() {
  if (!audioCtx || muted) return;
  // Major chord: C5, E5, G5
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, i) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const delay = i * 0.04;
    gain.gain.setValueAtTime(0, audioCtx.currentTime + delay);
    gain.gain.linearRampToValueAtTime(0.12, audioCtx.currentTime + delay + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + delay + 1.2);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(audioCtx.currentTime + delay);
    osc.stop(audioCtx.currentTime + delay + 1.3);
  });
}

export function playImpact() {
  if (!audioCtx || muted) return;
  // Noise burst for impact
  const bufferSize = audioCtx.sampleRate * 0.3;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2);
  }
  const source = audioCtx.createBufferSource();
  const gain = audioCtx.createGain();
  const filter = audioCtx.createBiquadFilter();
  source.buffer = buffer;
  filter.type = 'lowpass';
  filter.frequency.value = 400;
  gain.gain.value = 0.25;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  source.start();
}

export function playVictoryFanfare() {
  if (!audioCtx || muted) return;
  // Rising arpeggio: C4, E4, G4, C5, E5, G5, C6
  const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
  notes.forEach((freq, i) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    const delay = i * 0.08;
    gain.gain.setValueAtTime(0, audioCtx.currentTime + delay);
    gain.gain.linearRampToValueAtTime(0.1, audioCtx.currentTime + delay + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + delay + 0.8);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(audioCtx.currentTime + delay);
    osc.stop(audioCtx.currentTime + delay + 0.9);
  });
  // Final chord
  setTimeout(() => {
    if (audioCtx && !muted) {
      [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, audioCtx.currentTime);
        gain.gain.linearRampToValueAtTime(0.15, audioCtx.currentTime + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 2);
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start();
        osc.stop(audioCtx.currentTime + 2.2);
      });
    }
  }, notes.length * 80);
}

export function playClick() {
  if (!audioCtx || muted) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'square';
  osc.frequency.value = 1200;
  gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.06);
}

// Resume audio context on user interaction (browser policy)
export function resumeAudio() {
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}