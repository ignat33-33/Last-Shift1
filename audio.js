/* ============================================================
   ЗВУК — процедурный WebAudio, без внешних файлов
   ============================================================ */
'use strict';

const Sound = (() => {
  let ac = null;
  let master = null;
  let noiseBuf = null;
  let drone = null;
  let hum = null;
  let tension = 0;
  let unlocked = false;

  function init() {
    if (ac) {
      if (ac.state === 'suspended') ac.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0.85;
      master.connect(ac.destination);
      noiseBuf = makeNoise(2.0);
      unlocked = true;
      startDrone();
    } catch (e) {
      console.warn('Audio unavailable', e);
    }
  }

  function now() { return ac ? ac.currentTime : 0; }

  function makeNoise(seconds) {
    const len = Math.floor(ac.sampleRate * seconds);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function noiseSource() {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    src.loopStart = Math.random();
    return src;
  }

  function envGain(peak, attack, decay, startAt) {
    const g = ac.createGain();
    const t = startAt || now();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    return g;
  }

  /* ------------------------- фон ------------------------- */
  function startDrone() {
    if (!ac || drone) return;
    const t = now();
    const mix = ac.createGain();
    mix.gain.value = 0.0001;
    mix.gain.exponentialRampToValueAtTime(0.055, t + 3);
    mix.connect(master);

    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 140;
    lp.Q.value = 7;
    lp.connect(mix);

    const o1 = ac.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.value = 38.5;
    const o2 = ac.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = 57.7;
    const o3 = ac.createOscillator();
    o3.type = 'triangle';
    o3.frequency.value = 19.3;

    const g1 = ac.createGain(); g1.gain.value = 0.5;
    const g2 = ac.createGain(); g2.gain.value = 0.6;
    const g3 = ac.createGain(); g3.gain.value = 0.8;
    o1.connect(g1).connect(lp);
    o2.connect(g2).connect(lp);
    o3.connect(g3).connect(lp);

    const lfo = ac.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = ac.createGain();
    lfoGain.gain.value = 55;
    lfo.connect(lfoGain).connect(lp.frequency);

    const wind = noiseSource();
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 380;
    bp.Q.value = 0.8;
    const wg = ac.createGain();
    wg.gain.value = 0.012;
    wind.connect(bp).connect(wg).connect(master);

    o1.start(t); o2.start(t); o3.start(t); lfo.start(t); wind.start(t);
    drone = { o1, o2, o3, lp, mix, lfo, wind };
  }

  function setTension(v) {
    tension = clamp(v, 0, 1);
    if (!drone) return;
    const t = now();
    drone.lp.frequency.setTargetAtTime(130 + tension * 420, t, 0.7);
    drone.o1.frequency.setTargetAtTime(38.5 - tension * 6, t, 1.2);
    drone.mix.gain.setTargetAtTime(0.055 + tension * 0.05, t, 0.8);
  }

  /* ------------------------- эффекты ------------------------- */
  function footstep(sprint) {
    if (!ac) return;
    const t = now();
    const src = noiseSource();
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = sprint ? 420 : 260;
    bp.Q.value = 1.1;
    const g = envGain(sprint ? 0.15 : 0.09, 0.006, 0.11, t);
    src.connect(bp).connect(g).connect(master);
    src.start(t);
    src.stop(t + 0.16);

    const th = ac.createOscillator();
    th.type = 'sine';
    th.frequency.setValueAtTime(92, t);
    th.frequency.exponentialRampToValueAtTime(44, t + 0.1);
    const tg = envGain(sprint ? 0.1 : 0.055, 0.004, 0.1, t);
    th.connect(tg).connect(master);
    th.start(t); th.stop(t + 0.16);
  }

  function pickup() {
    if (!ac) return;
    const t = now();
    [660, 990].forEach((f, i) => {
      const o = ac.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = envGain(0.07, 0.01, 0.2, t + i * 0.07);
      o.connect(g).connect(master);
      o.start(t + i * 0.07);
      o.stop(t + i * 0.07 + 0.25);
    });
  }

  function paper() {
    if (!ac) return;
    const t = now();
    const src = noiseSource();
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const g = envGain(0.05, 0.02, 0.25, t);
    src.connect(hp).connect(g).connect(master);
    src.start(t); src.stop(t + 0.3);
  }

  function fuseIn() {
    if (!ac) return;
    const t = now();
    const o = ac.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.12);
    const g = envGain(0.09, 0.005, 0.16, t);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 700;
    o.connect(lp).connect(g).connect(master);
    o.start(t); o.stop(t + 0.2);
  }

  function beep(freq) {
    if (!ac) return;
    const t = now();
    const o = ac.createOscillator();
    o.type = 'square';
    o.frequency.value = freq || 880;
    const g = envGain(0.035, 0.005, 0.09, t);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + 0.12);
  }

  function wrong() {
    if (!ac) return;
    const t = now();
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.5);
    const g = envGain(0.11, 0.01, 0.55, t);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 800;
    o.connect(lp).connect(g).connect(master);
    o.start(t); o.stop(t + 0.65);
  }

  function unlock() {
    if (!ac) return;
    const t = now();
    const o = ac.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(520, t);
    o.frequency.setValueAtTime(780, t + 0.08);
    const g = envGain(0.06, 0.005, 0.35, t);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + 0.4);
    beep(1040);
  }

  function locker() {
    if (!ac) return;
    const t = now();
    const src = noiseSource();
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    bp.Q.value = 4;
    const g = envGain(0.11, 0.005, 0.3, t);
    src.connect(bp).connect(g).connect(master);
    src.start(t); src.stop(t + 0.35);
    const th = ac.createOscillator();
    th.type = 'sine';
    th.frequency.value = 85;
    const tg = envGain(0.08, 0.005, 0.2, t);
    th.connect(tg).connect(master);
    th.start(t); th.stop(t + 0.25);
  }

  function door() {
    if (!ac) return;
    const t = now();
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(120, t);
    o.frequency.linearRampToValueAtTime(88, t + 0.7);
    const g = envGain(0.045, 0.08, 0.8, t);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 5;
    o.connect(bp).connect(g).connect(master);
    o.start(t); o.stop(t + 1.0);
  }

  function growl(strong) {
    if (!ac) return;
    const t = now();
    const dur = strong ? 1.5 : 1.0;
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(strong ? 68 : 55, t);
    o.frequency.exponentialRampToValueAtTime(26, t + dur);
    const g = envGain(strong ? 0.16 : 0.09, 0.08, dur, t);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 320; lp.Q.value = 4;
    o.connect(lp).connect(g).connect(master);
    o.start(t); o.stop(t + dur + 0.2);

    const src = noiseSource();
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 180; bp.Q.value = 2;
    const ng = envGain(strong ? 0.1 : 0.05, 0.1, dur, t);
    src.connect(bp).connect(ng).connect(master);
    src.start(t); src.stop(t + dur + 0.2);
  }

  function stinger() {
    if (!ac) return;
    const t = now();
    const src = noiseSource();
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 900;
    const g = envGain(0.3, 0.003, 0.9, t);
    src.connect(hp).connect(g).connect(master);
    src.start(t); src.stop(t + 1.0);

    [320, 337, 91].forEach((f, i) => {
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.4, t + 0.9);
      const og = envGain(0.06, 0.004, 0.9, t);
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 1400;
      o.connect(lp).connect(og).connect(master);
      o.start(t); o.stop(t + 1.1);
    });
  }

  function heart(danger) {
    if (!ac) return;
    const t = now();
    const beat = (offset, amp) => {
      const o = ac.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(72, t + offset);
      o.frequency.exponentialRampToValueAtTime(34, t + offset + 0.14);
      const g = envGain(amp, 0.008, 0.16, t + offset);
      o.connect(g).connect(master);
      o.start(t + offset); o.stop(t + offset + 0.24);
    };
    beat(0, 0.09 + danger * 0.12);
    beat(0.17, 0.06 + danger * 0.08);
  }

  function whisper() {
    if (!ac) return;
    const t = now();
    const dur = rnd(1.2, 2.6);
    const src = noiseSource();
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(rnd(700, 1100), t);
    bp.frequency.linearRampToValueAtTime(rnd(1400, 2400), t + dur * 0.5);
    bp.frequency.linearRampToValueAtTime(rnd(600, 900), t + dur);
    bp.Q.value = 9;
    const g = envGain(0.045, 0.25, dur, t);
    let pan = null;
    try {
      pan = ac.createStereoPanner();
      pan.pan.value = rnd(-0.9, 0.9);
    } catch (e) { pan = null; }
    if (pan) src.connect(bp).connect(g).connect(pan).connect(master);
    else src.connect(bp).connect(g).connect(master);
    src.start(t); src.stop(t + dur + 0.5);
  }

  function slam() {
    if (!ac) return;
    const t = now();
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(80, t);
    o.frequency.exponentialRampToValueAtTime(30, t + 0.4);
    const g = envGain(0.18, 0.004, 0.5, t);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + 0.6);

    const src = noiseSource();
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 500;
    const ng = envGain(0.14, 0.004, 0.3, t);
    src.connect(lp).connect(ng).connect(master);
    src.start(t); src.stop(t + 0.4);
  }

  function powerOn() {
    if (!ac) return;
    const t = now();
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(30, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.7);
    const g = envGain(0.14, 0.02, 1.4, t);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 500;
    o.connect(lp).connect(g).connect(master);
    o.start(t); o.stop(t + 1.6);
    slam();
    startHum();
  }

  function startHum() {
    if (!ac || hum) return;
    const t = now();
    const g = ac.createGain();
    g.gain.value = 0.0001;
    g.gain.exponentialRampToValueAtTime(0.022, t + 1.5);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 380;
    const o1 = ac.createOscillator();
    o1.type = 'sawtooth'; o1.frequency.value = 100;
    const o2 = ac.createOscillator();
    o2.type = 'sine'; o2.frequency.value = 150;
    o1.connect(lp); o2.connect(lp);
    lp.connect(g).connect(master);
    o1.start(t); o2.start(t);
    hum = { o1, o2, g };
  }

  function win() {
    if (!ac) return;
    const t = now();
    [196, 246.9, 293.7, 392].forEach((f, i) => {
      const o = ac.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.05, t + i * 0.18 + 0.4);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
      o.connect(g).connect(master);
      o.start(t + i * 0.18);
      o.stop(t + 4.8);
    });
    if (drone) drone.mix.gain.setTargetAtTime(0.0001, t, 1.2);
  }

  return {
    init, setTension,
    footstep, pickup, paper, fuseIn, beep, wrong, unlock, locker, door,
    growl, stinger, heart, whisper, slam, powerOn, win
  };
})();
