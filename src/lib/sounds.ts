let audioCtx: AudioContext | null = null;

export const initAudio = () => {
  if (typeof window === 'undefined') return;
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
};

const playTone = (freq: number, type: OscillatorType, duration: number, vol: number = 0.1) => {
  if (!audioCtx) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {
    console.error("Audio playback failed", e);
  }
};

const playNoise = (duration: number, vol: number = 0.1, filterFreq: number = 1000) => {
  if (!audioCtx) return;
  try {
    const bufferSize = audioCtx.sampleRate * duration;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;
    const gain = audioCtx.createGain();
    
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
    
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    
    noise.start();
  } catch (e) {
    console.error("Audio playback failed", e);
  }
};

export const sounds = {
  cardPlay: () => playTone(600, 'sine', 0.1, 0.05),
  cardReveal: () => playTone(800, 'triangle', 0.15, 0.05),
  iceMelt: () => playNoise(0.4, 0.15, 800),
  iceFreeze: () => playTone(1200, 'sine', 0.3, 0.05),
  move: () => playTone(300, 'square', 0.1, 0.02),
  push: () => playTone(150, 'sawtooth', 0.2, 0.05),
  splash: () => playNoise(0.8, 0.3, 400),
  phase: () => {
    playTone(440, 'sine', 0.3, 0.03);
    setTimeout(() => playTone(554, 'sine', 0.3, 0.03), 100);
  },
  error: () => playTone(200, 'sawtooth', 0.2, 0.05),
  win: () => {
    playTone(440, 'sine', 0.2, 0.05);
    setTimeout(() => playTone(554, 'sine', 0.2, 0.05), 150);
    setTimeout(() => playTone(659, 'sine', 0.4, 0.05), 300);
  }
};
