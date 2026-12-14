(function () {
  'use strict';
  const { CATS, STAGES, ENDLESS, createSim, isUnlocked, cm, HOLD_MS, CM_PER_PX } = CatSim;
  const { drawCat, rr, ICONS, INK } = CatArt;
  const Snd = CatSound;
  const W = 640, H = 960, STEP = 1000 / 60, BASE_SCREEN_Y = 760;
  const $ = id => document.getElementById(id);
  const canvas = $('game'), ctx = canvas.getContext('2d');
  const stageEl = $('stage');
  let scale = 1, dpr = 1;

  // ---------- save ----------
  const SAVE_KEY = 'cat-tower-v1';
  function load() {
    try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.stars) return Object.assign({ best: 0, muted: false }, s); } catch (e) { /* storage unavailable */ }
    return { stars: {}, best: 0, muted: false };
  }
  const save = load();
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } }
  Snd.setMuted(save.muted);

  // ---------- layout ----------
  function resize() {
    scale = Math.min(innerWidth / W, innerHeight / H);
    stageEl.style.width = W * scale + 'px';
    stageEl.style.height = H * scale + 'px';
    stageEl.style.setProperty('--u', scale + 'px');
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * scale * dpr);
    canvas.height = Math.round(H * scale * dpr);
  }
  addEventListener('resize', resize);
  resize();

  // ---------- state ----------
  let screen = 'title';
  let sim = null, stage = null, demo = true, paused = false;
  let cam = -BASE_SCREEN_Y, camShake = 0, flash = 0;
  let acc = 0, last = performance.now(), now = 0;
  const TOUCH = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  let keys = {}, hint = null, hintT = 0, lastTick = 0, firstDrop = true;
  const fx = [];
  const pops = [];

  let runId = 0;
  function startDemo() {
    runId++;
    demo = true;
    stage = Object.assign({}, ENDLESS, { base: 'cloud', width: 300 });
    sim = createSim(stage, { seed: 7 });
    cam = -540;
  }

  let runSeed = 0;
  function startStage(def, again) {
    if (!again || def !== stage) runSeed = (Math.random() * 1e9) >>> 0;
    Snd.unlock();
    demo = false; paused = false; runId++;
    stage = def;
    sim = createSim(def, { seed: runSeed });
    cam = -BASE_SCREEN_Y;
    fx.length = 0; pops.length = 0;
    firstDrop = true;
    hint = def.id === 1 ? 'drop' : def.id === 2 ? 'rotate' : null;
    hintT = 0;
    show('hud');
    $('stageName').innerHTML = def.endless ? `${def.name}<small>100cm마다 ♥ 회복</small>`
      : `${def.id}. ${def.name}<small>${ICONS.star} 목표 ${def.goal}cm · ${ICONS.star} 안 떨어뜨리기 · ${ICONS.star} ${def.par}마리 안에</small>`;
    $('stageName').classList.remove('fade');
    clearTimeout(startStage.fadeT);
    startStage.fadeT = setTimeout(() => $('stageName').classList.add('fade'), 2800);
    $('goalText').textContent = def.endless ? `최고 ${save.best}cm` : `목표 ${def.goal}cm`;
    renderLives(true);
    Snd.music(true);
    canvas.focus && canvas.focus();
  }

  // ---------- screens ----------
  const screens = ['title', 'select', 'pause', 'result', 'hud'];
  function show(name) {
    screen = name === 'hud' ? 'play' : name;
    for (const s of screens) $(s).hidden = true;
    if (name === 'pause' || name === 'result') $('hud').hidden = false;
    $(name).hidden = false;
    const primary = { title: 'startBtn', select: null, pause: 'resumeBtn', result: 'nextBtn' }[name];
    if (name === 'select') buildSelect();
    if (name === 'title') updateTitle();
    setTimeout(() => {
      if (primary && !$(primary).hidden) $(primary).focus();
      else if (name === 'select') { const t = document.querySelector('.tile:not(.locked)'); t && t.focus(); }
      else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    }, 30);
  }

  function updateTitle() {
    const ok = isUnlocked(0, save);
    $('endlessBtn').innerHTML = ok ? `무한 냥탑${save.best ? ` <small>최고 ${save.best}cm</small>` : ''}` : `${ICONS.lock.replace('<svg', '<svg style="width:1em;height:1em;vertical-align:-0.12em"')} 무한 냥탑 <small>3단계 깨면 열려요</small>`;
    $('endlessBtn').disabled = !ok;
    $('endlessBtn').title = ok ? '' : '3단계를 깨면 열려요';
    setSoundIcons();
  }

  function starsHTML(n, total) {
    let h = '';
    for (let i = 0; i < (total || 3); i++) h += i < n ? ICONS.star : ICONS.starOff;
    return h;
  }

  function buildSelect() {
    const g = $('grid');
    g.innerHTML = '';
    STAGES.forEach(st => {
      const b = document.createElement('button');
      const ok = isUnlocked(st.id, save);
      b.className = 'tile' + (ok ? '' : ' locked');
      b.innerHTML = `<span class="num">${ok ? st.id : ICONS.lock.replace('<svg', '<svg style="width:70%;height:70%"')}</span><span><div class="tname">${st.name}</div><div class="tstars">${starsHTML(save.stars[st.id] || 0)}</div></span>`;
      b.setAttribute('aria-label', `${st.id}단계 ${st.name}${ok ? '' : ' 잠김'}`);
      if (ok) b.onclick = () => { Snd.click(); startStage(st); };
      else b.onclick = () => { Snd.chime([300, 250], 0.08, 'square', 0.08); b.animate([{ transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], { duration: 200 }); };
      g.appendChild(b);
    });
    const e = $('endlessTile');
    const ok = isUnlocked(0, save);
    e.className = 'tile wide' + (ok ? '' : ' locked');
    e.innerHTML = ok ? `무한 냥탑 <small>최고 ${save.best}cm</small>` : `${ICONS.lock.replace('<svg', '<svg style="width:1.2em;height:1.2em"')} 무한 냥탑 <small>3단계를 깨면 열려요</small>`;
    e.onclick = ok ? () => { Snd.click(); startStage(ENDLESS); } : null;
  }

  function setSoundIcons() {
    $('soundBtn').innerHTML = save.muted ? ICONS.soundOff : ICONS.soundOn;
    $('soundBtn2').textContent = save.muted ? '소리 꺼짐' : '소리 켜짐';
  }
  function toggleSound() {
    save.muted = !save.muted; persist(); Snd.setMuted(save.muted); setSoundIcons(); Snd.click();
  }

  let livesShown = -1;
  function renderLives(force) {
    if (!sim || (!force && sim.lives === livesShown)) return;
    const prev = livesShown;
    livesShown = sim.lives;
    let h = '';
    for (let i = 0; i < 3; i++) h += ICONS.heart.replace('<svg', `<svg class="${i >= sim.lives ? 'lost' : ''}${!force && i === sim.lives && prev > sim.lives ? ' hit' : ''}"`);
    $('lives').innerHTML = h;
  }

  let hudH = -1, hudC = -1;
  function updateHUD() {
    const h = cm(sim.tower);
    if (h !== hudH) {
      hudH = h;
      $('height').textContent = h;
      $('goalfill').style.width = (stage.endless ? Math.min(100, (h % 100)) : Math.min(100, h / stage.goal * 100)) + '%';
    }
    const c = stage.endless ? '∞' : sim.catsLeft;
    if (c !== hudC) { hudC = c; $('catsLeft').textContent = c; }
    renderLives(false);
  }

  function drawNext() {
    const nc = $('nextCat'), x = nc.getContext('2d');
    x.clearRect(0, 0, nc.width, nc.height);
    const c = sim && sim.held;
    if (!c) return;
    const d = CATS[c.type];
    const size = d.circle ? d.circle * 2 : Math.max(d.w, d.h);
    const k = Math.min(1.1, 120 / (size + 40));
    x.save(); x.translate(80, 66); x.scale(k, k);
    drawCat(x, d, c.type, c.coat, c.seed, 0, 0, 0, 0, 'held', now);
    x.restore();
  }

  // ---------- result ----------
  function finish(ev) {
    Snd.music(false);
    const r = sim.result();
    let title, info, stars = 0, cleared = r.cleared;
    if (stage.endless) {
      const nb = r.height > save.best;
      const prevBest = save.best;
      if (nb) { save.best = r.height; persist(); $('goalText').textContent = `최고 ${save.best}cm`; }
      const prev = prevBest;
      title = nb ? '신기록!' : '와르르!';
      info = `이번 최고 <b>${r.height}cm</b><br><small>${nb ? (prev ? `+${r.height - prev}cm · 전 기록 ${prev}cm` : '첫 기록!') : `내 기록 ${save.best}cm`}</small>`;
      cleared = nb;
    } else if (cleared) {
      stars = r.stars;
      save.stars[stage.id] = Math.max(save.stars[stage.id] || 0, stars); persist();
      title = stars === 3 ? '완벽해요!' : '성공!';
      const tips = [];
      if (r.fallen) tips.push(`떨어진 냥이 ${r.fallen}`);
      if (r.used > stage.par) tips.push(`${stage.par}마리 안에 쌓으면 별 하나 더`);
      info = `최고 <b>${r.height}cm</b> · 고양이 ${r.used}마리` + (tips.length ? `<br><small>${tips.join(' · ')}</small>` : '');
    } else {
      title = ev.reason === 'cats' ? '조금만 더!' : '와르르!';
      info = ev.reason === 'cats' ? `고양이를 다 썼어요<br><small>최고 ${cm(sim.best)}cm · 목표 ${stage.goal}cm</small>` : `하트를 다 잃었어요<br><small>최고 ${cm(sim.best)}cm · 목표 ${stage.goal}cm</small>`;
    }
    const id = runId;
    setTimeout(() => {
      if (id !== runId) return;
      $('resultTitle').textContent = title;
      $('resultTitle').className = cleared ? '' : 'fail';
      const rs = $('resultStars');
      rs.innerHTML = stage.endless ? '' : starsHTML(stars);
      [...rs.children].forEach((s, i) => { s.style.animationDelay = (0.25 + i * 0.25) + 's'; if (i < stars) setTimeout(() => Snd.chime([784 + i * 200, 1047 + i * 200], 0.06, 'triangle', 0.2), 250 + i * 250); });
      $('resultInfo').innerHTML = info;
      const next = STAGES[stage.id];
      const showNext = !stage.endless && r.cleared && next;
      $('nextBtn').hidden = !showNext;
      $('nextBtn').textContent = '다음 단계';
      if (!showNext) { $('retryBtn').classList.remove('alt'); } else $('retryBtn').classList.add('alt');
      show('result');
      if (!showNext) setTimeout(() => $('retryBtn').focus(), 40);
    }, cleared || r.cleared ? 1300 : 1000);
  }

  // ---------- effects ----------
  function burst(x, y, kind, n, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = kind === 'dust' ? 1 + Math.random() * 2.5 : 2 + Math.random() * 5;
      fx.push({ kind, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'dust' ? 0.5 : 2.5), life: 0, max: 600 + Math.random() * 600, size: kind === 'dust' ? 8 + Math.random() * 10 : 9 + Math.random() * 9, rot: Math.random() * 6, color: color || ['#ffd166', '#ff7a59', '#57c9a8', '#7aa7ff', '#ff8fb1'][i % 5] });
    }
  }
  function pop(text, x, y, opt) {
    x = Math.max(130, Math.min(510, x));
    pops.push(Object.assign({ text, x, y, life: 0, max: 1100, size: 40, color: '#fff' }, opt || {}));
  }
  const LAND_WORDS = ['냥!', '먀!', '폭신', '꾹!', '냐앙', '쿵!'];

  function handle(events) {
    for (const e of events) {
      if (e.type === 'drop') { if (!demo) Snd.whoosh(); firstDrop = false; if (hint === 'drop') hint = null; }
      else if (e.type === 'land') {
        const c = e.cat;
        burst(e.x, e.y, 'dust', 5 + Math.round(e.impact * 6), 'rgba(255,255,255,.9)');
        if (demo) continue;
        Snd.thump(e.impact);
        const pitch = { kitten: 1.45, chonk: 0.72, long: 0.9, ball: 1.15, box: 1, loaf: 1 }[c.type] * (0.92 + (c.seed % 17) / 100);
        Snd.meow(pitch, 0.18 + e.impact * 0.18);
        if (e.impact > 0.7) camShake = Math.max(camShake, 4 + e.impact * 5);
        if (e.perfect) {
          Snd.perfect(e.combo);
          burst(c.body.position.x, c.body.bounds.min.y, 'star', 14);
          pop(sim.wobble > 0.55 ? '아슬아슬!' : e.combo > 1 ? `완벽! ×${e.combo}` : '완벽!', c.body.position.x, sim.holdT > 0 ? c.body.bounds.min.y + 60 : c.body.bounds.min.y - 30, { size: 56, color: '#ffd166', max: 1300 });
          flash = 0.25;
        } else {
          burst(c.body.position.x, c.body.bounds.min.y, 'heart', 3);
          pop(LAND_WORDS[c.seed % LAND_WORDS.length], c.body.position.x, c.body.bounds.min.y - 20, { size: 38 });
        }
      } else if (e.type === 'fall') {
        if (demo) continue;
        Snd.meow(0.7, 0.32);
        if (!e.chain) Snd.ouch();
        camShake = 14;
        const sy = cam + H - 120;
        pop(e.chain ? '와르르!' : '앗! −♥', e.x, sy, { size: 58, color: '#ff8a8a', max: 1400 });
        burst(e.x, sy + 40, 'heart', 6, '#ff6b7d');
      } else if (e.type === 'milestone') {
        if (demo) continue;
        Snd.clear();
        pop(`${e.value}cm 돌파!`, 320, cam + 330, { size: 64, color: '#ffd166', max: 1600, fixed: true });
        burst(320, cam + 330, 'star', 20);
      } else if (e.type === 'clear') {
        if (demo) { const id = runId; setTimeout(() => { if (id === runId && demo) startDemo(); }, 600); continue; }
        Snd.clear();
        for (let i = 0; i < 4; i++) setTimeout(() => burst(80 + Math.random() * 480, cam + 200 + Math.random() * 300, 'confetti', 26), i * 180);
        pop('성공!', 320, cam + 380, { size: 96, color: '#ffd166', max: 1500, fixed: true });
        finish(e);
      } else if (e.type === 'fail') {
        if (demo) { const id = runId; setTimeout(() => { if (id === runId && demo) startDemo(); }, 600); continue; }
        Snd.fail();
        finish(e);
      }
    }
  }

  function updateFx(dt) {
    const k = dt / 16.67;
    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i];
      p.life += dt;
      p.x += p.vx * k; p.y += p.vy * k;
      p.vy += (p.kind === 'dust' ? 0.02 : p.kind === 'confetti' ? 0.12 : 0.18) * k;
      p.vx *= Math.pow(0.97, k);
      p.rot += 0.1 * k;
      if (p.life > p.max) fx.splice(i, 1);
    }
    for (let i = pops.length - 1; i >= 0; i--) { pops[i].life += dt; if (pops[i].life > pops[i].max) pops.splice(i, 1); }
    camShake *= Math.pow(0.002, dt / 1000);
    flash = Math.max(0, flash - dt / 600);
  }

  // ---------- demo bot ----------
  function demoBot() {
    if (!sim.canDrop()) return;
    const calm = sim.cats.every(c => c.gone || c.settledT > 200);
    if (!calm && sim.time - sim.dropAt < 1800) return;
    const live = sim.cats.filter(c => c.landed && !c.gone);
    if (cm(sim.tower) > 330 || live.length > 14) { startDemo(); return; }
    const top = live.reduce((m, c) => (!m || c.body.bounds.min.y < m.body.bounds.min.y ? c : m), null);
    sim.moveTo((top ? top.body.position.x : 320) + (Math.random() - 0.5) * 30);
    sim.drop();
  }

  // ---------- input ----------
  function toWorldY(clientY) { const r = canvas.getBoundingClientRect(); return (clientY - r.top) / r.height * H; }
  function toWorldX(clientX) { const r = canvas.getBoundingClientRect(); return (clientX - r.left) / r.width * W; }
  let touchAim = false;
  canvas.addEventListener('pointermove', e => { if (screen === 'play' && !paused && sim) { if (e.pointerType === 'touch' ? touchAim : toWorldY(e.clientY) < 850) sim.moveTo(toWorldX(e.clientX)); } });
  canvas.addEventListener('pointerdown', e => {
    Snd.unlock();
    if (screen !== 'play' || paused || !sim) return;
    const over = document.elementFromPoint(e.clientX, e.clientY);
    if (over && over !== canvas && over.closest('button')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) { if (e.button === 2) rotate(1); return; }
    sim.moveTo(toWorldX(e.clientX));
    if (e.pointerType === 'touch') { touchAim = true; return; }
    tryDrop();
  });
  canvas.addEventListener('pointerup', e => { if (e.pointerType === 'touch' && touchAim) { touchAim = false; tryDrop(); } });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { if (screen === 'play' && !paused) { e.preventDefault(); rotate(e.deltaY > 0 ? 1 : -1); } }, { passive: false });

  function tryDrop() {
    if (!sim.canDrop()) { if (sim.state === 'aim' && sim.held) pop('잠깐!', sim.aimX, cam + 70, { size: 32, max: 500 }); return; }
    sim.drop();
  }
  function rotate(d) {
    if (!sim || !sim.held || sim.state !== 'aim') return;
    sim.rotate(d); Snd.rotate();
    if (hint === 'rotate') hint = null;
  }
  function togglePause() {
    if (screen === 'play' && sim && sim.state === 'aim') { paused = true; Snd.music(false); show('pause'); }
    else if (screen === 'pause') resume();
  }
  function resume() { paused = false; show('hud'); Snd.music(true); }

  addEventListener('pointerdown', () => document.body.classList.remove('kbd'), true);
  if (TOUCH) document.querySelector('.keys').textContent = '끌어서 옮기고 · 손 떼면 쿵!';
  addEventListener('keydown', e => {
    document.body.classList.add('kbd');
    Snd.unlock();
    const k = e.key;
    if (k === 'Tab' && screen !== 'play') {
      const list = [...$(screen).querySelectorAll('button')].filter(b => !b.disabled && b.offsetParent && b.tabIndex >= 0);
      if (list.length) {
        e.preventDefault();
        const i = list.indexOf(document.activeElement);
        list[(i + (e.shiftKey ? -1 : 1) + list.length) % list.length].focus();
      }
      return;
    }
    if (screen === 'play' && k === 'Tab') { e.preventDefault(); return; }
    if (screen === 'play' && !paused) {
      if (document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.blur();
      if ([' ', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'Enter'].includes(k)) e.preventDefault();
      keys[k.toLowerCase()] = true;
      if (k === ' ' || k === 'ArrowDown' || k === 'Enter' || k === 's' || k === 'S') { if (!e.repeat) tryDrop(); }
      else if (k === 'q' || k === 'Q' || k === 'z' || k === 'Z') rotate(-1);
      else if (k === 'e' || k === 'E' || k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'x' || k === 'X') rotate(1);
      else if (k === 'Escape' || k === 'p' || k === 'P') togglePause();
      else if (k === 'r' || k === 'R') startStage(stage, true);
      else if (k === 'm' || k === 'M') toggleSound();
    } else if (screen === 'pause' && (k === 'Escape' || k === 'p' || k === 'P')) { e.preventDefault(); resume(); }
    else if (screen === 'select' && k === 'Escape') show('title');
    else if (screen === 'select' && /^[1-8]$/.test(k)) { const st = STAGES[+k - 1]; if (isUnlocked(st.id, save)) startStage(st); }
    else if (screen === 'result' && (k === 'r' || k === 'R')) startStage(stage, true);
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  addEventListener('blur', () => { keys = {}; if (screen === 'play' && sim && sim.state === 'aim') togglePause(); });

  $('startBtn').onclick = () => { Snd.unlock(); Snd.click(); const firstOpen = STAGES.find(s => !save.stars[s.id]); if (!firstOpen || firstOpen.id > 1) show('select'); else startStage(STAGES[0]); };
  $('endlessBtn').onclick = () => { Snd.click(); startStage(ENDLESS); };
  $('soundBtn').onclick = toggleSound;
  $('soundBtn2').onclick = toggleSound;
  $('backBtn').innerHTML = ICONS.back;
  $('backBtn').onclick = () => { Snd.click(); show('title'); startDemo(); };
  $('pauseBtn').innerHTML = ICONS.pause;
  $('pauseBtn').onclick = e => { e.currentTarget.blur(); togglePause(); };
  $('rotL').innerHTML = ICONS.rotL; $('rotR').innerHTML = ICONS.rotR;
  $('rotL').onclick = e => { e.currentTarget.blur(); rotate(-1); };
  $('rotR').onclick = e => { e.currentTarget.blur(); rotate(1); };
  $('resumeBtn').onclick = resume;
  const retry = () => { Snd.click(); startStage(stage, true); };
  const list = () => { Snd.click(); Snd.music(false); startDemo(); show('select'); };
  $('retryBtn').onclick = retry; $('retryBtn2').onclick = retry;
  $('listBtn').onclick = list; $('listBtn2').onclick = list;
  $('nextBtn').onclick = () => { Snd.click(); startStage(STAGES[stage.id]); };

  // ---------- render ----------
  function lerpColor(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const r = (pa >> 16) + ((pb >> 16) - (pa >> 16)) * t, g = ((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t, bl = (pa & 255) + ((pb & 255) - (pa & 255)) * t;
    return `rgb(${r | 0},${g | 0},${bl | 0})`;
  }
  const SKY = [[0, '#ffe7d1', '#bfe6ff'], [500, '#bfe6ff', '#8fd0ff'], [1100, '#8fd0ff', '#5c6fd6'], [1800, '#5c6fd6', '#1d1f4f'], [2600, '#1d1f4f', '#0b0c24']];
  function skyAt(h) {
    for (let i = SKY.length - 1; i >= 0; i--) if (h >= SKY[i][0]) {
      const nx = SKY[i + 1];
      const t = nx ? (h - SKY[i][0]) / (nx[0] - SKY[i][0]) : 0;
      return [lerpColor(SKY[i][1], nx ? nx[1] : SKY[i][2], t), lerpColor(SKY[i][2], nx ? nx[2] : SKY[i][2], t)];
    }
    return [SKY[0][1], SKY[0][2]];
  }
  function hashRand(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  function drawBackground(t) {
    const h = -cam - BASE_SCREEN_Y;
    const space = stage.base === 'moon';
    const [top, bottom] = space ? ['#0b0c24', '#262a63'] : skyAt(h + 400);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const starA = space ? 1 : Math.max(0, Math.min(1, (h - 1300) / 800));
    if (starA > 0) {
      ctx.fillStyle = `rgba(255,255,230,${starA})`;
      for (let i = 0; i < 70; i++) {
        const x = hashRand(i) * W, y = ((hashRand(i + 99) * 1400 - cam * 0.2) % 1400 + 1400) % 1400 - 220;
        const tw = 1.5 + Math.sin(t / 500 + i) * 1;
        ctx.beginPath(); ctx.arc(x, y, tw, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (space) {
      const ey = 180 - (cam + BASE_SCREEN_Y) * 0.1;
      ctx.fillStyle = '#5aa7ff'; ctx.beginPath(); ctx.arc(500, ey, 70, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6fd38d'; ctx.beginPath(); ctx.ellipse(480, ey - 15, 30, 22, 0.5, 0, Math.PI * 2); ctx.ellipse(530, ey + 25, 22, 14, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(500, ey, 76, 0, Math.PI * 2); ctx.stroke();
    } else {
      for (let i = 0; i < 9; i++) {
        const wy = -i * 420 - 150, sy = wy * 0.6 - cam * 0.6 - (cam + BASE_SCREEN_Y) * 0 ;
        const y = wy - cam * 0.6 + (-BASE_SCREEN_Y) * 0.4 + 460;
        const x = ((hashRand(i + 5) * 760 + t * 0.008 * (1 + i % 3)) % 860) - 110;
        cloud(x, y + (sy - sy), 0.7 + hashRand(i) * 0.6, starA);
      }
      // far city hill
      const hy = BASE_SCREEN_Y - (cam + BASE_SCREEN_Y) * 0.35 + 40;
      if (hy < H + 200) {
        ctx.fillStyle = 'rgba(255,214,184,.8)';
        ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, hy + 30);
        for (let x = 0; x <= W; x += 80) ctx.quadraticCurveTo(x + 40, hy - 30 - hashRand(x) * 30, x + 80, hy + 20);
        ctx.lineTo(W, H); ctx.fill();
        ctx.fillStyle = 'rgba(244,180,150,.9)';
        for (let i = 0; i < 8; i++) { const bx = i * 84 + 10, bh = 80 + hashRand(i + 20) * 90; ctx.fillRect(bx, hy + 70 - bh + 60, 60, bh + 200); }
      }
    }
  }
  function cloud(x, y, s, dark) {
    ctx.fillStyle = `rgba(255,255,255,${0.85 - dark * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, 34 * s, 0, Math.PI * 2); ctx.arc(x + 38 * s, y - 16 * s, 42 * s, 0, Math.PI * 2); ctx.arc(x + 82 * s, y, 32 * s, 0, Math.PI * 2);
    ctx.rect(x, y, 82 * s, 30 * s);
    ctx.fill();
  }

  function drawBase(t) {
    const b = sim.base, x = b.position.x, w = stage.width, y0 = 0;
    const L = x - w / 2;
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
    const kind = stage.base;
    if (kind === 'sofa') {
      rr(ctx, L - 26, y0 + 18, w + 52, 260, 26); ctx.fillStyle = '#e4677b'; ctx.fill(); ctx.stroke();
      rr(ctx, L - 40, y0 + 6, 48, 120, 22); ctx.fillStyle = '#f07f92'; ctx.fill(); ctx.stroke();
      rr(ctx, L + w - 8, y0 + 6, 48, 120, 22); ctx.fill(); ctx.stroke();
      rr(ctx, L, y0, w, 44, 18); ctx.fillStyle = '#ff9db0'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y0 + 6); ctx.lineTo(x, y0 + 40); ctx.stroke();
    } else if (kind === 'desk') {
      ctx.fillStyle = '#c98b52'; rr(ctx, L, y0, w, 26, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b07440'; ctx.fillRect(L + 14, y0 + 26, 22, 300); ctx.strokeRect(L + 14, y0 + 26, 22, 300);
      rr(ctx, L + w - 120, y0 + 26, 106, 300, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e0a56a'; for (let i = 0; i < 2; i++) { rr(ctx, L + w - 110, y0 + 36 + i * 70, 86, 58, 6); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(L + w - 67, y0 + 65 + i * 70, 5, 0, 7); ctx.fillStyle = INK; ctx.fill(); ctx.fillStyle = '#e0a56a'; }
      // mug & book
      ctx.fillStyle = '#7ab8ff'; rr(ctx, L + 50, y0 + 40, 70, 18, 4); ctx.fill(); ctx.stroke();
    } else if (kind === 'fridge') {
      rr(ctx, L, y0, w, 420, 22); ctx.fillStyle = '#bfeee0'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(L, y0 + 110); ctx.lineTo(L + w, y0 + 110); ctx.stroke();
      ctx.fillStyle = '#e9fff8'; rr(ctx, L + w - 34, y0 + 30, 12, 60, 6); ctx.fill(); ctx.stroke(); rr(ctx, L + w - 34, y0 + 130, 12, 60, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(L + 40, y0 + 150, 12, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff7a59'; ctx.beginPath(); ctx.arc(L + 74, y0 + 170, 10, 0, 7); ctx.fill(); ctx.stroke();
    } else if (kind === 'swing') {
      ctx.strokeStyle = '#8a5a35'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(L + 10, y0 + 10); ctx.lineTo(L - 160, y0 - 1400); ctx.moveTo(L + w - 10, y0 + 10); ctx.lineTo(L + w + 160, y0 - 1400); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 4;
      rr(ctx, L, y0, w, 30, 12); ctx.fillStyle = '#e8b06b'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c98b52'; for (let i = 1; i < 4; i++) ctx.fillRect(L + w * i / 4 - 2, y0 + 4, 4, 22);
    } else if (kind === 'roof') {
      ctx.fillStyle = '#f6e6d2'; ctx.fillRect(L + 10, y0 + 30, w - 20, 400); ctx.strokeRect(L + 10, y0 + 30, w - 20, 400);
      ctx.fillStyle = '#7ec3ff'; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { rr(ctx, L + 40 + i * (w - 140), y0 + 70 + j * 90, 60, 60, 6); ctx.fill(); ctx.stroke(); }
      rr(ctx, L, y0, w, 34, 8); ctx.fillStyle = '#d9604c'; ctx.fill(); ctx.stroke();
      // flag
      const fxp = L + w - 18, wv = sim.wind;
      ctx.beginPath(); ctx.moveTo(fxp, y0); ctx.lineTo(fxp, y0 - 0); ctx.stroke();
      ctx.save(); ctx.translate(L + 14, y0 + 2);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 90); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.moveTo(L + 14, y0 + 30); ctx.quadraticCurveTo(L + 14 - 30 * (wv < 0 ? 1 : -1) * (0.3 + Math.abs(wv)), y0 + 38 + Math.sin(t / 120) * 4, L + 14 - 54 * (wv < 0 ? 1 : -1) * (0.3 + Math.abs(wv)), y0 + 46); ctx.lineTo(L + 14, y0 + 62); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (kind === 'tank') {
      rr(ctx, L + 8, y0 + 18, w - 16, 300, 14); ctx.fillStyle = 'rgba(120,200,255,.75)'; ctx.fill(); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const fxp = L + 50 + ((t * 0.04 * (i + 1) + i * 70) % (w - 100)), fy = y0 + 80 + i * 50;
        ctx.fillStyle = ['#ff9a3c', '#ffd166', '#ff6b7d'][i];
        ctx.beginPath(); ctx.ellipse(fxp, fy, 16, 10, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.moveTo(fxp - 14, fy); ctx.lineTo(fxp - 26, fy - 9); ctx.lineTo(fxp - 26, fy + 9); ctx.fill();
        ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(fxp + 8, fy - 2, 2.5, 0, 7); ctx.fill();
      }
      rr(ctx, L, y0, w, 22, 8); ctx.fillStyle = '#e8f8ff'; ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(L + 20, y0 + 7); ctx.lineTo(L + 60, y0 + 7); ctx.moveTo(L + w - 80, y0 + 9); ctx.lineTo(L + w - 30, y0 + 9); ctx.stroke();
    } else if (kind === 'pole') {
      for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : '#ff7a59'; ctx.fillRect(x - 18, y0 + 20 + i * 30, 36, 30); }
      ctx.strokeRect(x - 18, y0 + 20, 36, 400);
      rr(ctx, L, y0, w, 24, 10); ctx.fillStyle = '#ffd166'; ctx.fill(); ctx.stroke();
    } else if (kind === 'moon') {
      ctx.fillStyle = '#c9c6d6'; ctx.beginPath(); ctx.ellipse(x, y0 + 160, w / 2 + 90, 180, 0, Math.PI, 0); ctx.lineTo(x + w / 2 + 90, H); ctx.lineTo(x - w / 2 - 90, H); ctx.fill(); ctx.stroke();
      rr(ctx, L, y0, w, 30, 12); ctx.fillStyle = '#e1deeb'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#aaa6bd'; [[-60, 70, 18], [40, 110, 26], [90, 60, 12], [-20, 150, 14]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.arc(x + dx, y0 + dy, r, 0, 7); ctx.fill(); });
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) ctx.arc(L + i * w / 6, y0 + 26 + (i % 2) * 8, 34, 0, Math.PI * 2);
      ctx.fill();
      rr(ctx, L - 20, y0 + 10, w + 40, 80, 40); ctx.fill();
      rr(ctx, L, y0, w, 30, 15); ctx.fillStyle = '#fff6fb'; ctx.fill(); ctx.stroke();
    }
  }

  function moodOf(c) {
    if (c.squash > 0.3) return 'squash';
    if (!c.landed && c.body.speed > 3) return 'fall';
    if (c.landed && c.body.speed > 4) return 'fall';
    if (c.settledT > 5000) return 'sleep';
    return 'idle';
  }

  function render(t) {
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    if (!sim) return;
    const sx = (Math.random() - 0.5) * camShake, sy = (Math.random() - 0.5) * camShake;
    drawBackground(t);
    ctx.save();
    ctx.translate(sx, -cam + sy);

    // goal line
    if (!stage.endless) {
      const gy = -stage.goal / CM_PER_PX;
      const reached = sim.tower >= -gy;
      ctx.setLineDash([18, 14]); ctx.lineDashOffset = -t / 40;
      ctx.strokeStyle = reached ? '#ffd166' : 'rgba(255,255,255,.95)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      rr(ctx, 12, gy - 46, 150, 40, 20); ctx.fillStyle = reached ? '#ffd166' : '#fff'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK; ctx.font = '30px Jua, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`목표 ${stage.goal}cm`, 87, gy - 25);
    } else {
      const gy = -save.best / CM_PER_PX;
      if (save.best > 0 && !demo) {
        ctx.setLineDash([10, 12]); ctx.strokeStyle = 'rgba(255,209,102,.9)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.font = '28px Jua, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        ctx.strokeText(`최고 ${save.best}cm`, 14, gy - 6); ctx.fillText(`최고 ${save.best}cm`, 14, gy - 6);
      }
    }

    drawBase(t);
    for (const c of sim.cats) {
      if (c.gone) continue;
      const b = c.body;
      drawCat(ctx, CATS[c.type], c.type, c.coat, c.seed, b.position.x, b.position.y, b.angle, c.squash, moodOf(c), t);
      if (c.settledT > 5000 && Math.floor(t / 900 + c.seed) % 3 === 0) {
        ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.font = '24px Jua, sans-serif'; ctx.textAlign = 'center';
        const zy = b.bounds.min.y - 8 - ((t / 20) % 20);
        ctx.strokeText('z', b.position.x + 28, zy); ctx.fillText('z', b.position.x + 28, zy);
      }
    }

    // held cat
    if (sim.held && sim.state === 'aim' && !(screen === 'title' || screen === 'select')) {
      const h = sim.held, d = CATS[h.type], hy = sim.heldY();
      const ready = sim.canDrop();
      ctx.globalAlpha = ready ? 1 : 0.45;
      ctx.setLineDash([6, 12]); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(sim.aimX, hy + 40); ctx.lineTo(sim.aimX, cam + H); ctx.stroke(); ctx.setLineDash([]);
      const bob = Math.sin(t / 260) * 4;
      // claw
      ctx.strokeStyle = INK; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(sim.aimX, cam - 10); ctx.lineTo(sim.aimX, hy - 34 + bob); ctx.stroke();
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(sim.aimX, hy - 38 + bob, 10, 0, 7); ctx.fill(); ctx.stroke();
      drawCat(ctx, d, h.type, h.coat, h.seed, sim.aimX, hy + bob, h.angle, 0, 'held', t);
      ctx.globalAlpha = 1;
    }

    // particles
    for (const p of fx) {
      const a = 1 - p.life / p.max;
      ctx.globalAlpha = Math.max(0, a);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.kind === 'dust') { ctx.beginPath(); ctx.arc(0, 0, p.size * (1.4 - a * 0.6), 0, 7); ctx.fill(); }
      else if (p.kind === 'heart') { const s = p.size / 10; ctx.scale(s, s); ctx.beginPath(); ctx.moveTo(0, 3); ctx.bezierCurveTo(-6, -2, -4, -8, 0, -4); ctx.bezierCurveTo(4, -8, 6, -2, 0, 3); ctx.fill(); }
      else if (p.kind === 'star') { star(p.size); }
      else { ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    for (const p of pops) {
      const k = p.life / p.max;
      const s = k < 0.15 ? 0.5 + k / 0.15 * 0.7 : k < 0.25 ? 1.2 - (k - 0.15) : 1;
      ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
      ctx.save(); ctx.translate(p.x, p.y - k * 50); ctx.scale(s, s);
      ctx.font = `${p.size}px Jua, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = p.size / 6; ctx.strokeStyle = INK; ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.color; ctx.fillText(p.text, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    if (demo) return;
    // wind streaks
    if (Math.abs(sim.wind) > 0.08) {
      const a = Math.min(1, Math.abs(sim.wind));
      ctx.strokeStyle = `rgba(255,255,255,${0.6 * a})`; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let i = 0; i < 10; i++) {
        const y = 140 + hashRand(i) * 700, len = 60 + hashRand(i + 3) * 80;
        const x = ((t * 0.9 * Math.sign(sim.wind) + hashRand(i + 7) * 900) % 900 + 900) % 900 - 130;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
      }
      label(sim.wind > 0 ? '바람 →' : '← 바람', 320, 300, 44, '#bfe6ff');
    }
    // hold countdown
    if (sim.holdT > 0 && sim.state === 'aim') {
      const left = Math.max(0, (HOLD_MS - sim.holdT) / 1000);
      const p = sim.holdT / HOLD_MS;
      ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(74,50,38,.35)';
      ctx.beginPath(); ctx.arc(320, 400, 74, 0, 7); ctx.stroke();
      ctx.strokeStyle = '#ffd166'; ctx.beginPath(); ctx.arc(320, 400, 74, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); ctx.stroke();
      label(Math.ceil(left).toString(), 320, 404, 84, '#ffd166');
      label('버텨!', 320, 510, 52, '#fff');
      const n = Math.ceil(left);
      if (n !== lastTick) { lastTick = n; Snd.tick(3 - n); }
    } else lastTick = 0;
    // offscreen goal arrow
    if (!stage.endless) {
      const gy = -stage.goal / CM_PER_PX - cam;
      if (gy < 120) { label(`▲ 목표 ${stage.goal}cm`, 320, 160, 32, '#fff'); }
    }
    // hints
    if (hint && sim.state === 'aim') {
      hintT += 16;
      const bob = Math.sin(t / 220) * 8;
      if (hint === 'drop' && sim.time > 3300) { label(TOUCH ? '톡!' : '클릭!', sim.aimX, sim.heldY() - cam - 96 + bob, 56, '#ffd166'); label(TOUCH ? '끌어서 옮기고 손을 떼면 떨어져요' : '마우스 · ← → 로 옮기고 클릭 · 스페이스', 320, 790, 34, '#fff'); }
      if (hint === 'rotate' && sim.used >= 1) { label('서 있는 냥이는 돌려서 눕혀요!', 320, 740, 36, '#ffd166'); label(TOUCH ? '아래 화살표 버튼으로 돌리기' : 'Q · E · 휠 · 아래 버튼으로 돌리기', 320, 790, 34, '#fff'); }
    }
    if (!demo && sim.state === 'aim' && sim.wobble > 0.55 && sim.tower > 60 && !pops.some(p => p.text === '아슬아슬!')) {
      const wy = -sim.tower - cam - 46, k = Math.min(1, (sim.wobble - 0.55) * 2);
      ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t / 120)) * k;
      label('흔들흔들!', 320 + Math.sin(t / 60) * 6 * k, Math.max(330, wy), 40, sim.wobble > 1 ? '#ff8a8a' : '#ffd166');
      ctx.globalAlpha = 1;
    }
    if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash})`; ctx.fillRect(0, 0, W, H); }
  }
  function label(text, x, y, size, color) {
    ctx.font = `${size}px Jua, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = size / 5; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y);
    ctx.fillStyle = color; ctx.fillText(text, x, y);
  }
  function star(s) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.45 : s; const a = i * Math.PI / 5 - Math.PI / 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill();
  }

  // ---------- loop ----------
  function frame(ts) {
    const dt = Math.min(100, ts - last); last = ts; now = ts;
    const running = sim && (demo || (screen === 'play' && !paused) || screen === 'result');
    if (running) {
      if (!demo && screen === 'play') {
        const dir = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0);
        if (dir) sim.moveTo(sim.aimX + dir * 0.55 * dt);
      }
      if (demo) demoBot();
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 5) { handle(sim.step(STEP)); acc -= STEP; n++; }
      if (n === 5) acc = 0;
      updateFx(dt);
      const target = demo ? Math.min(-540, -(sim.aimHeight + 320)) : Math.min(-BASE_SCREEN_Y, -(sim.aimHeight + 330 + 330));
      cam += (target - cam) * Math.min(1, dt / 250);
      if (!demo) { updateHUD(); Snd.wind(Math.abs(sim.wind)); }
    }
    render(ts);
    if (!demo && screen === 'play') drawNext();
    requestAnimationFrame(frame);
  }

  startDemo();
  show('title');
  requestAnimationFrame(t => { last = t; frame(t); });
  window.__catTower = { get sim() { return sim; }, get screen() { return screen; }, save };
})();
