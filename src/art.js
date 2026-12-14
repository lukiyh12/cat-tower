(function (root) {
  'use strict';
  const INK = '#4a3226';
  const COATS = {
    orange: { body: '#f7a54d', stripe: '#d97a2c', belly: '#ffe3bd', eye: INK },
    gray:   { body: '#aab2bf', stripe: '#7c8595', belly: '#e9ecf2', eye: INK },
    black:  { body: '#3d3843', stripe: null,      belly: '#5b5464', eye: '#ffd84d', light: true },
    white:  { body: '#fffaf2', stripe: null,      belly: '#ffffff', eye: INK },
    calico: { body: '#fff6ea', stripe: null,      belly: '#ffffff', eye: INK, patches: ['#f2a04e', '#3e3a42'] },
    cream:  { body: '#f7ddb5', stripe: '#e2b981', belly: '#fff2dc', eye: INK },
    tux:    { body: '#35323b', stripe: null,      belly: '#ffffff', eye: '#9be27a', light: true, face: '#ffffff' },
  };

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function ear(ctx, x, y, s, dir, coat) {
    ctx.beginPath();
    ctx.moveTo(x - 11 * s, y + 6 * s);
    ctx.quadraticCurveTo(x + dir * 2 * s, y - 22 * s, x + dir * 4 * s, y - 20 * s);
    ctx.quadraticCurveTo(x + 13 * s, y - 6 * s, x + 12 * s, y + 6 * s);
    ctx.closePath();
    ctx.fillStyle = coat.body; ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 5 * s, y + 2 * s);
    ctx.quadraticCurveTo(x + dir * 2 * s, y - 13 * s, x + dir * 3 * s, y - 12 * s);
    ctx.quadraticCurveTo(x + 7 * s, y - 4 * s, x + 6 * s, y + 2 * s);
    ctx.fillStyle = '#ffb3b8'; ctx.fill();
  }

  function face(ctx, x, y, s, coat, mood, t, seed) {
    const lw = ctx.lineWidth;
    if (coat.face) { ctx.fillStyle = coat.face; ctx.beginPath(); ctx.ellipse(x, y + 7 * s, 17 * s, 12 * s, 0, 0, Math.PI * 2); ctx.fill(); }
    const eyeC = coat.light && !coat.face ? coat.eye : INK;
    ctx.fillStyle = 'rgba(255,120,140,.45)';
    ctx.beginPath(); ctx.ellipse(x - 17 * s, y + 7 * s, 6 * s, 4 * s, 0, 0, Math.PI * 2); ctx.ellipse(x + 17 * s, y + 7 * s, 6 * s, 4 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = coat.light ? '#f4e9dd' : INK;
    ctx.fillStyle = eyeC;
    ctx.lineWidth = 2.6 * s;
    const ex = 10 * s;
    const blink = ((t / 1000 + (seed % 97) / 13) % 3.4) < 0.13;
    if (mood === 'squash') {
      ctx.beginPath();
      ctx.moveTo(x - ex - 4 * s, y - 4 * s); ctx.lineTo(x - ex + 3 * s, y); ctx.lineTo(x - ex - 4 * s, y + 4 * s);
      ctx.moveTo(x + ex + 4 * s, y - 4 * s); ctx.lineTo(x + ex - 3 * s, y); ctx.lineTo(x + ex + 4 * s, y + 4 * s);
      ctx.stroke();
    } else if (mood === 'sleep' || (blink && mood === 'idle')) {
      ctx.beginPath();
      ctx.arc(x - ex, y - 1 * s, 4.5 * s, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.moveTo(x + ex + 4.5 * s, y);
      ctx.arc(x + ex, y - 1 * s, 4.5 * s, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else {
      const r = mood === 'fall' ? 6.5 * s : mood === 'held' ? 5.8 * s : 4.6 * s;
      ctx.beginPath(); ctx.arc(x - ex, y, r, 0, Math.PI * 2); ctx.arc(x + ex, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(x - ex + r * 0.35, y - r * 0.35, r * 0.38, 0, Math.PI * 2); ctx.arc(x + ex + r * 0.35, y - r * 0.35, r * 0.38, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ff8fa0';
    ctx.beginPath(); ctx.moveTo(x - 3 * s, y + 4 * s); ctx.lineTo(x + 3 * s, y + 4 * s); ctx.lineTo(x, y + 7 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = coat.light && !coat.face ? '#f4e9dd' : INK;
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    if (mood === 'fall') { ctx.ellipse(x, y + 12 * s, 3.5 * s, 4.5 * s, 0, 0, Math.PI * 2); }
    else {
      ctx.moveTo(x - 6 * s, y + 8 * s); ctx.quadraticCurveTo(x - 3 * s, y + 13 * s, x, y + 8 * s);
      ctx.quadraticCurveTo(x + 3 * s, y + 13 * s, x + 6 * s, y + 8 * s);
    }
    ctx.stroke();
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(x - 22 * s, y + 3 * s); ctx.lineTo(x - 33 * s, y + 1 * s);
    ctx.moveTo(x - 22 * s, y + 8 * s); ctx.lineTo(x - 33 * s, y + 10 * s);
    ctx.moveTo(x + 22 * s, y + 3 * s); ctx.lineTo(x + 33 * s, y + 1 * s);
    ctx.moveTo(x + 22 * s, y + 8 * s); ctx.lineTo(x + 33 * s, y + 10 * s);
    ctx.stroke();
    ctx.lineWidth = lw;
  }

  function markings(ctx, coat, w, h, seed) {
    if (coat.stripe) {
      ctx.strokeStyle = coat.stripe; ctx.lineWidth = Math.max(4, h * 0.1); ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = -1; i <= 1; i++) {
        const sx = i * w * 0.18 - w * 0.08;
        ctx.moveTo(sx - 4, -h / 2 - 2); ctx.quadraticCurveTo(sx + 2, -h / 2 + h * 0.16, sx - 2, -h / 2 + h * 0.3);
      }
      ctx.stroke();
    }
    if (coat.patches) {
      ctx.fillStyle = coat.patches[0];
      ctx.beginPath(); ctx.ellipse(-w * 0.28, -h * 0.28, w * 0.26, h * 0.32, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = coat.patches[1];
      ctx.beginPath(); ctx.ellipse(w * 0.08 + (seed % 7), -h * 0.45, w * 0.16, h * 0.22, -0.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = coat.belly;
    ctx.beginPath(); ctx.ellipse(0, h * 0.42, w * 0.32, h * 0.22, 0, 0, Math.PI * 2); ctx.fill();
  }

  function tail(ctx, x, y, s, coat, t, seed, dir) {
    const wag = Math.sin(t / 380 + seed) * 6 * s;
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 13 * s;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + dir * 22 * s, y - 2 * s, x + dir * (18 * s) + wag, y - 26 * s); ctx.stroke();
    ctx.strokeStyle = coat.stripe || coat.body; ctx.lineWidth = 7.5 * s;
    ctx.stroke();
  }

  // def: CATS entry. cat: {type, coat, seed}. mood: held|fall|squash|sleep|idle
  function drawCat(ctx, def, type, coatName, seed, x, y, angle, squash, mood, t) {
    const coat = COATS[coatName] || COATS.orange;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const sq = Math.min(0.9, squash) * 0.32;
    ctx.scale(1 + sq, 1 - sq);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    if (def.circle) {
      const r = def.circle, s = r / 34;
      tail(ctx, -r * 0.7, r * 0.55, s, coat, t, seed, -1);
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      ear(ctx, -r * 0.48, -r * 0.72, s, -1, coat); ear(ctx, r * 0.48, -r * 0.72, s, 1, coat);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = coat.body; ctx.fill();
      ctx.save(); ctx.clip(); markings(ctx, coat, r * 2, r * 2, seed); ctx.restore();
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
      face(ctx, 0, -r * 0.12, s, coat, mood, t, seed);
    } else if (type === 'box') {
      const w = def.w, h = def.h, s = 0.95;
      const by = -h / 2 + h * 0.42;
      ear(ctx, -15, -h / 2 + 10, 0.8, -1, coat); ear(ctx, 15, -h / 2 + 10, 0.8, 1, coat);
      rr(ctx, -w * 0.38, -h / 2 + 4, w * 0.76, h * 0.6, 22); ctx.fillStyle = coat.body; ctx.fill(); ctx.stroke();
      face(ctx, 0, -h / 2 + 24, 0.78, coat, mood, t, seed);
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      rr(ctx, -w / 2, by, w, h / 2 - by, def.r); ctx.fillStyle = '#d9a66a'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e8bd85';
      ctx.beginPath(); ctx.moveTo(-w / 2, by); ctx.lineTo(-w / 2 - 10, by - 12); ctx.lineTo(-w * 0.12, by - 10); ctx.lineTo(-w * 0.05, by); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w / 2, by); ctx.lineTo(w / 2 + 10, by - 12); ctx.lineTo(w * 0.12, by - 10); ctx.lineTo(w * 0.05, by); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b9864e'; ctx.fillRect(-w * 0.18, by + (h / 2 - by) * 0.45, w * 0.36, 4);
      // paws
      ctx.fillStyle = coat.body;
      ctx.beginPath(); ctx.ellipse(-12, by + 1, 8, 6, 0, 0, Math.PI * 2); ctx.ellipse(12, by + 1, 8, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 2.5; ctx.stroke();
    } else {
      const w = def.w, h = def.h;
      const side = type === 'loaf' || type === 'long';
      const s = type === 'kitten' ? 0.85 : type === 'chonk' ? 1.15 : type === 'long' ? 0.8 : 0.95;
      const fx = side ? w / 2 - 30 * s : 0, fy = side ? -h * 0.06 : -h * 0.12;
      tail(ctx, -w / 2 + 6, h * 0.18, s, coat, t, seed, -1);
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      const ey = -h / 2 + 5;
      if (side) { ear(ctx, fx - 14 * s, ey, s, -1, coat); ear(ctx, fx + 14 * s, ey, s, 1, coat); }
      else { ear(ctx, -w / 2 + 20 * s, ey + 2, s, -1, coat); ear(ctx, w / 2 - 20 * s, ey + 2, s, 1, coat); }
      rr(ctx, -w / 2, -h / 2, w, h, def.r);
      ctx.fillStyle = coat.body; ctx.fill();
      ctx.save(); ctx.clip(); markings(ctx, coat, w, h, seed); ctx.restore();
      rr(ctx, -w / 2, -h / 2, w, h, def.r);
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
      // paws
      ctx.fillStyle = coat.light ? '#ffffff' : coat.belly;
      ctx.lineWidth = 2.5;
      const pw = Math.min(10, w * 0.1);
      ctx.beginPath(); ctx.ellipse(fx - 12 * s, h / 2 - 3, pw, 6, 0, Math.PI, 0); ctx.ellipse(fx + 12 * s, h / 2 - 3, pw, 6, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
      face(ctx, fx, fy, s, coat, mood, t, seed);
    }
    ctx.restore();
  }

  const ICONS = {
    heart: '<svg viewBox="0 0 48 48"><path d="M24 42 6 25C0 18 3 7 13 7c5 0 8 3 11 7 3-4 6-7 11-7 10 0 13 11 7 18z" fill="#ff6b7d" stroke="#4a3226" stroke-width="4" stroke-linejoin="round"/><ellipse cx="14" cy="16" rx="4" ry="3" fill="#fff" opacity=".7"/></svg>',
    star: '<svg viewBox="0 0 48 48"><path d="M24 4l6 13 14 2-10 10 3 14-13-7-13 7 3-14L4 19l14-2z" fill="#ffd166" stroke="#4a3226" stroke-width="4" stroke-linejoin="round"/></svg>',
    starOff: '<svg viewBox="0 0 48 48"><path d="M24 4l6 13 14 2-10 10 3 14-13-7-13 7 3-14L4 19l14-2z" fill="#e6d8cc" stroke="#a08f84" stroke-width="4" stroke-linejoin="round"/></svg>',
    pause: '<svg viewBox="0 0 48 48"><rect x="11" y="9" width="9" height="30" rx="3" fill="#4a3226"/><rect x="28" y="9" width="9" height="30" rx="3" fill="#4a3226"/></svg>',
    rotL: '<svg viewBox="0 0 48 48"><path d="M14 18a14 14 0 1 1-2 14" fill="none" stroke="#4a3226" stroke-width="6" stroke-linecap="round"/><path d="M5 8l2 16 15-6z" fill="#4a3226"/></svg>',
    rotR: '<svg viewBox="0 0 48 48"><path d="M34 18a14 14 0 1 0 2 14" fill="none" stroke="#4a3226" stroke-width="6" stroke-linecap="round"/><path d="M43 8l-2 16-15-6z" fill="#4a3226"/></svg>',
    soundOn: '<svg viewBox="0 0 48 48"><path d="M8 18h8l11-9v30l-11-9H8z" fill="#4a3226" stroke="#4a3226" stroke-width="3" stroke-linejoin="round"/><path d="M33 16c4 4 4 12 0 16M38 11c7 7 7 19 0 26" fill="none" stroke="#4a3226" stroke-width="4" stroke-linecap="round"/></svg>',
    soundOff: '<svg viewBox="0 0 48 48"><path d="M8 18h8l11-9v30l-11-9H8z" fill="#4a3226" stroke="#4a3226" stroke-width="3" stroke-linejoin="round"/><path d="M33 18l10 12M43 18 33 30" stroke="#ff6b7d" stroke-width="5" stroke-linecap="round"/></svg>',
    back: '<svg viewBox="0 0 48 48"><path d="M30 8 12 24l18 16" fill="none" stroke="#4a3226" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    lock: '<svg viewBox="0 0 48 48"><rect x="9" y="21" width="30" height="22" rx="5" fill="#8a7466" stroke="#4a3226" stroke-width="3"/><path d="M15 21v-6a9 9 0 0 1 18 0v6" fill="none" stroke="#4a3226" stroke-width="5"/></svg>',
  };

  root.CatArt = { drawCat, rr, COATS, ICONS, INK };
})(typeof self !== 'undefined' ? self : this);
