(function (root) {
  'use strict';
  let ac = null, master = null, music = null, noiseBuf = null, windNode = null, windGain = null, muted = false, unlocked = false, musicOn = false, nextNote = 0, step = 0, timer = null;
  function ensure() {
    if (!unlocked) return null;
    if (!ac) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain(); master.gain.value = muted ? 0 : 0.75; master.connect(ac.destination);
      music = ac.createGain(); music.gain.value = 0.16; music.connect(master);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function tone(freq, t, dur, type, vol, dest) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    env(g, t, 0.01, vol, dur); o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  const S = {
    unlock() { unlocked = true; ensure(); },
    setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.75, ac.currentTime, 0.05); },
    meow(pitch, vol) {
      if (!ensure()) return;
      pitch = pitch || 1; vol = vol || 0.32;
      const t = ac.currentTime, o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      const b = 560 * pitch;
      o.type = 'sawtooth'; o2.type = 'triangle';
      [o, o2].forEach((osc, i) => {
        const m = i ? 2 : 1;
        osc.frequency.setValueAtTime(b * 0.85 * m, t);
        osc.frequency.linearRampToValueAtTime(b * 1.35 * m, t + 0.11);
        osc.frequency.linearRampToValueAtTime(b * 0.75 * m, t + 0.36);
      });
      f.type = 'bandpass'; f.Q.value = 4;
      f.frequency.setValueAtTime(800 * pitch, t); f.frequency.linearRampToValueAtTime(2000 * pitch, t + 0.1); f.frequency.linearRampToValueAtTime(900 * pitch, t + 0.36);
      env(g, t, 0.035, vol, 0.34);
      o.connect(f); o2.connect(f); f.connect(g); g.connect(master);
      o.start(t); o2.start(t); o.stop(t + 0.42); o2.stop(t + 0.42);
    },
    thump(v) {
      if (!ensure()) return;
      const t = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      n.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = 260 + v * 400;
      env(g, t, 0.005, 0.25 + v * 0.45, 0.12); n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + 0.2);
      const o = tone(150, t, 0.14, 'sine', 0.3 + v * 0.3); o.frequency.exponentialRampToValueAtTime(55, t + 0.14);
    },
    whoosh() {
      if (!ensure()) return;
      const t = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      n.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.25);
      env(g, t, 0.02, 0.12, 0.22); n.connect(f); f.connect(g); g.connect(master); n.start(t); n.stop(t + 0.3);
    },
    chime(notes, gap, type, vol) {
      if (!ensure()) return;
      const t = ac.currentTime;
      notes.forEach((n, i) => tone(n, t + i * (gap || 0.08), 0.28, type || 'triangle', vol || 0.22));
    },
    perfect(combo) { const b = 660 * Math.pow(1.06, Math.min(8, combo)); S.chime([b, b * 1.25, b * 1.5, b * 2], 0.06, 'triangle', 0.2); },
    click() { S.chime([880], 0, 'square', 0.06); },
    rotate() { S.chime([520, 700], 0.04, 'triangle', 0.1); },
    clear() { S.chime([523, 659, 784, 1047, 784, 1047, 1319], 0.11, 'triangle', 0.24); },
    ouch() { if (!ensure()) return; const t = ac.currentTime; const o = tone(620, t, 0.28, 'square', 0.09); o.frequency.exponentialRampToValueAtTime(180, t + 0.28); },
    fail() { S.chime([440, 392, 330, 262], 0.16, 'sine', 0.24); },
    tick(n) { S.chime([700 + n * 120], 0, 'sine', 0.18); },
    wind(level) {
      if (!ac) return;
      if (!windNode && level > 0.02) {
        windNode = ac.createBufferSource(); windNode.buffer = noiseBuf; windNode.loop = true;
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.8;
        windGain = ac.createGain(); windGain.gain.value = 0;
        windNode.connect(f); f.connect(windGain); windGain.connect(master); windNode.start();
      }
      if (windGain) windGain.gain.setTargetAtTime(level * 0.16, ac.currentTime, 0.2);
    },
    music(on) {
      musicOn = on;
      if (!on) { clearInterval(timer); timer = null; S.wind(0); return; }
      if (!ensure() || timer) return;
      nextNote = ac.currentTime + 0.1;
      timer = setInterval(schedule, 60);
    },
  };
  const MEL = [0, 2, 4, 7, 4, 2, 4, -1, 7, 9, 7, 4, 2, 4, 0, -1, 0, 2, 4, 7, 9, 7, 9, 12, 9, 7, 4, 2, 4, 2, 0, -1];
  const BASS = [0, 0, 5, 5, 7, 7, 0, 0];
  function hz(semi, base) { return base * Math.pow(2, semi / 12); }
  function schedule() {
    if (!musicOn || !ac) return;
    const beat = 60 / 112 / 2;
    while (nextNote < ac.currentTime + 0.25) {
      const m = MEL[step % MEL.length];
      if (m >= 0) tone(hz(m, 523), nextNote, 0.22, 'triangle', 0.5, music);
      if (step % 4 === 0) tone(hz(BASS[(step / 4) % BASS.length], 131), nextNote, 0.4, 'sine', 0.8, music);
      if (step % 2 === 1) tone(hz(BASS[Math.floor(step / 4) % BASS.length] + 7, 262), nextNote, 0.1, 'sine', 0.25, music);
      nextNote += beat; step++;
    }
  }
  root.CatSound = S;
})(typeof self !== 'undefined' ? self : this);
