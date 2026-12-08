let audioCtx = null;
let soundConfig = { soundOn: true, volume: 0.5 };

export function setAudioConfig({ soundOn, volume }) {
  soundConfig = { soundOn: Boolean(soundOn), volume: typeof volume === 'number' ? volume : 0.5 };
}

export function getAudio() {
  if (!audioCtx && typeof window !== 'undefined') {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playTone(freq, type = 'sine', dur = 0.1, vol = 0.3, decay = true) {
  if (!soundConfig.soundOn) return;
  try {
    const ctx = getAudio();
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.type = type;
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    g.gain.setValueAtTime(vol * soundConfig.volume, ctx.currentTime);
    if (decay) g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.start();
    o.stop(ctx.currentTime + dur);
  } catch {
    // Ignore Web Audio errors when autoplay is blocked
  }
}

export function playSweep(startFreq, endFreq, type = 'sawtooth', dur = 0.14, vol = 0.28) {
  if (!soundConfig.soundOn) return;
  try {
    const ctx = getAudio();
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.type = type;
    o.frequency.setValueAtTime(startFreq, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), ctx.currentTime + dur);
    g.gain.setValueAtTime(vol * soundConfig.volume, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.start();
    o.stop(ctx.currentTime + dur);
  } catch {
    // Ignore audio errors
  }
}

export function playNoiseBurst(dur = 0.09, filterFreq = 1200, filterType = 'bandpass', vol = 0.32) {
  if (!soundConfig.soundOn) return;
  try {
    const ctx = getAudio();
    if (!ctx) return;
    const sampleCount = Math.max(256, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol * soundConfig.volume, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start();
    src.stop(ctx.currentTime + dur);
  } catch {
    // Ignore audio errors
  }
}

export const SFX = {
  shoot: () => {
    playTone(800, 'square', 0.08, 0.2);
    playTone(1200, 'square', 0.05, 0.15);
  },
  gunShot: (weaponId = 'rifle') => {
    if (weaponId === 'shotgun') {
      playNoiseBurst(0.22, 650, 'lowpass', 0.55);
      playSweep(190, 48, 'sawtooth', 0.18, 0.42);
    } else if (weaponId === 'plasma') {
      playSweep(1100, 260, 'sawtooth', 0.14, 0.28);
      playSweep(1650, 420, 'sine', 0.12, 0.22);
    } else if (weaponId === 'pistol') {
      playNoiseBurst(0.075, 1900, 'bandpass', 0.35);
      playSweep(420, 110, 'triangle', 0.08, 0.26);
    } else if (weaponId === 'smg') {
      playNoiseBurst(0.05, 2200, 'bandpass', 0.28);
      playSweep(520, 150, 'square', 0.055, 0.18);
    } else if (weaponId === 'carbine') {
      playNoiseBurst(0.11, 1400, 'highpass', 0.36);
      playSweep(480, 95, 'sawtooth', 0.11, 0.32);
    } else {
      // M4 Assault Rifle punchy tactical crack
      playNoiseBurst(0.085, 1500, 'bandpass', 0.36);
      playSweep(340, 88, 'sawtooth', 0.09, 0.28);
    }
  },
  weaponSwitch: () => {
    playSweep(420, 740, 'triangle', 0.06, 0.14);
    setTimeout(() => playTone(980, 'sine', 0.05, 0.12), 55);
  },
  reload: () => {
    playTone(360, 'triangle', 0.06, 0.18);
    setTimeout(() => playTone(520, 'triangle', 0.06, 0.2), 110);
    setTimeout(() => playSweep(600, 920, 'sine', 0.07, 0.22), 240);
  },
  emptyClick: () => {
    playTone(1250, 'square', 0.028, 0.14);
  },
  zombieHit: (headshot = false) => {
    playNoiseBurst(0.06, headshot ? 2400 : 900, 'bandpass', 0.26);
    playSweep(headshot ? 680 : 240, headshot ? 960 : 120, 'triangle', 0.08, 0.24);
    if (headshot) {
      setTimeout(() => playTone(1380, 'sine', 0.09, 0.22), 30);
    }
  },
  zombieDie: () => {
    playSweep(210, 62, 'sawtooth', 0.26, 0.32);
    playNoiseBurst(0.14, 520, 'lowpass', 0.28);
  },
  enemyFire: (role = 'archer') => {
    if (role === 'archer' || role === 'boss') {
      playSweep(520, 210, 'triangle', 0.12, 0.22);
      playNoiseBurst(0.09, 2600, 'highpass', 0.16);
    } else if (role === 'katana') {
      playNoiseBurst(0.11, 3200, 'highpass', 0.32);
      playSweep(950, 280, 'sine', 0.11, 0.2);
    } else {
      playSweep(180, 75, 'sawtooth', 0.14, 0.24);
    }
  },
  explosion: () => {
    playNoiseBurst(0.38, 360, 'lowpass', 0.65);
    playSweep(130, 28, 'sawtooth', 0.35, 0.5);
  },
  playerHurt: () => {
    playSweep(240, 72, 'sawtooth', 0.18, 0.42);
    playNoiseBurst(0.11, 700, 'lowpass', 0.35);
    setTimeout(() => playTone(580, 'sine', 0.08, 0.18), 55);
  },
  jump: () => {
    playSweep(220, 440, 'sine', 0.11, 0.18);
  },
  land: () => {
    playNoiseBurst(0.06, 420, 'lowpass', 0.18);
  },
  scopeToggle: (on = true) => {
    playSweep(on ? 540 : 840, on ? 920 : 500, 'sine', 0.08, 0.16);
  },
  lootPickup: (type = 'ammo') => {
    if (type === 'gun') {
      [420, 560, 740, 980].forEach((f, i) => setTimeout(() => playTone(f, 'triangle', 0.12, 0.24), i * 55));
    } else if (type === 'medikit') {
      playSweep(480, 880, 'sine', 0.16, 0.24);
    } else {
      playTone(720, 'sine', 0.08, 0.18);
      setTimeout(() => playTone(1040, 'sine', 0.08, 0.16), 55);
    }
  },
  batHit: (power = 1) => {
    playNoiseBurst(0.06, 1750, 'bandpass', 0.34);
    playSweep(power > 1.2 ? 320 : 240, 95, 'triangle', 0.09, 0.32);
  },
  stumpCrash: () => {
    playNoiseBurst(0.18, 950, 'highpass', 0.44);
    playSweep(580, 120, 'square', 0.16, 0.28);
    setTimeout(() => playTone(290, 'triangle', 0.1, 0.22), 70);
  },
  crowdCheer: (big = false) => {
    playNoiseBurst(big ? 0.55 : 0.3, 1200, 'bandpass', big ? 0.28 : 0.16);
    if (big) {
      [520, 660, 790].forEach((f, i) => setTimeout(() => playTone(f, 'sine', 0.18, 0.16), i * 85));
    }
  },
  ballWhoosh: () => {
    playSweep(680, 220, 'sine', 0.12, 0.14);
  },
  pitchBounce: () => {
    playNoiseBurst(0.03, 520, 'lowpass', 0.14);
  },
  umpireSignal: (kind = 'extra') => {
    if (kind === 'out') {
      playSweep(520, 240, 'triangle', 0.22, 0.24);
    } else if (kind === 'noball') {
      playTone(880, 'square', 0.1, 0.16);
      setTimeout(() => playTone(1120, 'square', 0.14, 0.16), 95);
    } else {
      playTone(740, 'sine', 0.12, 0.18);
      setTimeout(() => playTone(920, 'sine', 0.12, 0.16), 90);
    }
  },
  runComplete: (total = 1) => {
    const f = 540 + total * 95;
    playTone(f, 'sine', 0.09, 0.2);
    setTimeout(() => playTone(f * 1.25, 'sine', 0.1, 0.18), 65);
  },
  nitroBoost: () => {
    playSweep(180, 640, 'sawtooth', 0.22, 0.24);
    playNoiseBurst(0.24, 900, 'bandpass', 0.2);
  },
  tireScreech: () => {
    playNoiseBurst(0.14, 2400, 'bandpass', 0.18);
    playSweep(920, 740, 'triangle', 0.12, 0.1);
  },
  carCrash: () => {
    playNoiseBurst(0.28, 450, 'lowpass', 0.52);
    playSweep(160, 42, 'sawtooth', 0.24, 0.4);
  },
  overtakePing: () => {
    playTone(760, 'sine', 0.07, 0.15);
    setTimeout(() => playTone(1140, 'sine', 0.08, 0.14), 50);
  },
  coinCollect: () => {
    playTone(980, 'sine', 0.055, 0.16);
    setTimeout(() => playTone(1320, 'sine', 0.07, 0.14), 38);
  },
  laneSwipe: () => {
    playSweep(320, 560, 'sine', 0.06, 0.13);
  },
  rollSlide: () => {
    playSweep(480, 160, 'triangle', 0.09, 0.16);
  },
  stumbleHit: () => {
    playNoiseBurst(0.14, 520, 'lowpass', 0.32);
    playSweep(210, 95, 'sawtooth', 0.14, 0.25);
  },
  jetpackBoost: () => {
    playSweep(240, 960, 'sawtooth', 0.2, 0.22);
    playNoiseBurst(0.18, 1200, 'bandpass', 0.18);
  },
  hit: () => {
    playTone(200, 'sawtooth', 0.15, 0.3);
    playTone(150, 'sawtooth', 0.1, 0.2);
  },
  point: () => {
    playTone(600, 'sine', 0.1, 0.2);
    setTimeout(() => playTone(900, 'sine', 0.08, 0.15), 80);
  },
  levelUp: () => {
    [400, 500, 600, 800].forEach((f, i) => setTimeout(() => playTone(f, 'sine', 0.2, 0.3), i * 100));
  },
  die: () => {
    [400, 300, 200, 100].forEach((f, i) => setTimeout(() => playTone(f, 'sawtooth', 0.15, 0.4), i * 80));
  },
  flap: () => {
    playTone(300, 'sine', 0.06, 0.15);
  },
  whack: () => {
    playTone(500, 'square', 0.1, 0.3);
    playTone(300, 'square', 0.08, 0.2);
  },
  powerup: () => {
    [300, 400, 500, 700, 1000].forEach((f, i) => setTimeout(() => playTone(f, 'sine', 0.15, 0.3), i * 60));
  },
  click: () => {
    playTone(800, 'sine', 0.05, 0.1);
  },
  select: () => {
    playTone(600, 'sine', 0.08, 0.1);
    setTimeout(() => playTone(900, 'sine', 0.06, 0.08), 60);
  },
};
