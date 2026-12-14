(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('matter-js'));
  else root.CatSim = factory(root.Matter);
})(typeof self !== 'undefined' ? self : this, function (Matter) {
  'use strict';
  const { Engine, Bodies, Body, Composite, Events } = Matter;

  const CM_PER_PX = 0.5;
  const DROP_GAP = 330;
  const HOLD_MS = 2500;

  const CATS = {
    loaf:   { name: '식빵냥', w: 92,  h: 58, r: 20, density: 0.0016, friction: 0.9 },
    long:   { name: '길쭉냥', w: 150, h: 42, r: 18, density: 0.0015, friction: 0.9 },
    chonk:  { name: '뚱냥',   w: 102, h: 86, r: 30, density: 0.0022, friction: 0.85 },
    ball:   { name: '동글냥', circle: 34,          density: 0.0016, friction: 0.7 },
    kitten: { name: '아기냥', w: 58,  h: 44, r: 16, density: 0.0014, friction: 0.9 },
    box:    { name: '상자냥', w: 80,  h: 74, r: 6,  density: 0.0018, friction: 1.1 },
  };

  const STAGES = [
    { id: 1, name: '푹신한 소파',   base: 'sofa',    width: 380, goal: 130, cats: 10, par: 6,  pool: ['loaf', 'long', 'box'] },
    { id: 2, name: '공부 책상',     base: 'desk',    width: 300, goal: 170, cats: 12, par: 7,  pool: ['loaf', 'long', 'box', 'chonk'] },
    { id: 3, name: '냉장고 꼭대기', base: 'fridge',  width: 210, goal: 180, cats: 12, par: 8,  pool: ['loaf', 'long', 'box', 'chonk', 'kitten', 'ball'] },
    { id: 4, name: '흔들 그네',     base: 'swing', width: 270, goal: 180, cats: 13, par: 8,  pool: ['loaf', 'long', 'box', 'chonk', 'kitten'], sway: { amp: 30, period: 6500 } },
    { id: 5, name: '바람 부는 옥상', base: 'roof',   width: 280, goal: 180, cats: 14, par: 9,  pool: ['loaf', 'long', 'box', 'chonk', 'kitten', 'ball'], wind: 0.00008 },
    { id: 6, name: '미끌 어항',     base: 'tank',    width: 250, goal: 200, cats: 14, par: 9,  pool: ['loaf', 'long', 'box', 'chonk', 'kitten'], ice: true },
    { id: 7, name: '아슬 장대',     base: 'pole',    width: 140, goal: 200, cats: 15, par: 10, pool: ['loaf', 'long', 'box', 'chonk', 'kitten', 'ball'] },
    { id: 8, name: '달나라 냥탑',   base: 'moon',    width: 260, goal: 300, cats: 20, par: 14, pool: ['loaf', 'long', 'box', 'chonk', 'kitten'], gravity: 0.45 },
  ];
  const ENDLESS = { id: 0, name: '무한 냥탑', base: 'cloud', width: 280, goal: Infinity, cats: Infinity, par: 0, pool: ['loaf', 'long', 'box', 'chonk', 'kitten', 'ball'], endless: true };

  const COATS = ['orange', 'gray', 'black', 'white', 'calico', 'cream', 'tux'];

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function starsFor(result, stage) {
    if (!result.cleared) return 0;
    let s = 1;
    if (result.fallen === 0) s++;
    if (result.used <= stage.par) s++;
    return s;
  }

  function isUnlocked(stageId, save) {
    if (stageId === 0) return (save.stars[3] || 0) > 0;
    if (stageId === 1) return true;
    return (save.stars[stageId - 1] || 0) > 0;
  }

  function cm(px) { return Math.max(0, Math.round(px * CM_PER_PX)); }

  function createSim(stage, opts) {
    opts = opts || {};
    const rand = rng(opts.seed == null ? (Date.now() & 0xffffffff) : opts.seed);
    const engine = Engine.create();
    engine.gravity.y = stage.gravity || 1;
    engine.positionIterations = 10;
    engine.velocityIterations = 8;
    const world = engine.world;
    const baseH = 400;
    const base = Bodies.rectangle(320, baseH / 2, stage.width, baseH, {
      isStatic: true, friction: stage.ice ? 0.03 : 1, frictionStatic: stage.ice ? 0.05 : 1.5, label: 'base', chamfer: { radius: [10, 10, 0, 0] },
    });
    Composite.add(world, base);

    const sim = {
      stage, engine, base, cats: [], events: [], time: 0,
      state: 'aim', lives: 3, catsLeft: stage.cats, used: 0, fallen: 0,
      held: null, next: null, aimX: 320, tower: 0, aimHeight: 0, best: 0,
      holdT: 0, lastDropped: null, dropAt: -1e9, wind: 0, combo: 0, wobble: 0, idleT: 0, milestone: 0,
    };

    let lastType = null, lastFallAt = -1e9, picks = 0;
    function pick() {
      const pool = stage.pool, w = pool.map(t => (t === 'ball' ? (lastType === 'ball' ? 0 : 0.45) : 1));
      let r = rand() * w.reduce((a, b) => a + b, 0), type = pool[0];
      for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) { type = pool[i]; break; } }
      if (picks < 2 && !stage.endless && stage.id <= 2) type = picks === 0 ? 'loaf' : 'long';
      lastType = type;
      let angle = 0;
      if ((stage.endless || stage.id >= 2) && type !== 'ball' && type !== 'box') {
        if (stage.id === 2 && picks === 1) angle = Math.PI / 2;
        else if (picks >= 2 && rand() < 0.35) angle = Math.PI / 2;
      }
      picks++;
      return { type, coat: COATS[Math.floor(rand() * COATS.length)], angle, seed: Math.floor(rand() * 1e6) };
    }
    sim.next = pick();

    function refill() {
      if (sim.catsLeft <= 0) { sim.held = null; return; }
      sim.held = sim.next;
      sim.next = sim.catsLeft > 1 ? pick() : null;
    }
    refill();

    sim.heldY = function () { return -(sim.aimHeight + DROP_GAP); };
    sim.halfWidth = function (c) {
      const d = CATS[c.type];
      if (d.circle) return d.circle;
      const ca = Math.abs(Math.cos(c.angle)), sa = Math.abs(Math.sin(c.angle));
      return (d.w * ca + d.h * sa) / 2;
    };
    sim.moveTo = function (x) {
      const hw = sim.held ? sim.halfWidth(sim.held) : 40;
      sim.aimX = Math.max(hw + 6, Math.min(640 - hw - 6, x));
    };
    sim.rotate = function (dir) {
      if (!sim.held) return;
      sim.held.angle = (sim.held.angle + dir * Math.PI / 4) % (Math.PI * 2);
      sim.moveTo(sim.aimX);
    };
    sim.canDrop = function () {
      if (sim.state !== 'aim' || !sim.held) return false;
      const ld = sim.lastDropped;
      return !ld || ld.landed || ld.gone || sim.time - sim.dropAt > 1400;
    };
    sim.drop = function () {
      if (!sim.canDrop()) return null;
      const h = sim.held, d = CATS[h.type];
      const y = sim.heldY();
      const common = { density: d.density, friction: d.friction, frictionStatic: 1.4, restitution: 0.04, frictionAir: 0.004, label: 'cat' };
      const body = d.circle
        ? Bodies.polygon(sim.aimX, y, 8, d.circle, Object.assign({ chamfer: { radius: 10 } }, common))
        : Bodies.rectangle(sim.aimX, y, d.w, d.h, Object.assign({ chamfer: { radius: d.r } }, common));
      Body.setAngle(body, h.angle);
      const cat = { id: sim.used + 1, type: h.type, coat: h.coat, seed: h.seed, body, landed: false, gone: false, squash: 0, settledT: 0, born: sim.time };
      body.plugin.cat = cat;
      Composite.add(world, body);
      sim.cats.push(cat);
      sim.lastDropped = cat;
      sim.dropAt = sim.time;
      sim.used++;
      sim.catsLeft--;
      sim.events.push({ type: 'drop', cat });
      refill();
      return cat;
    };

    Events.on(engine, 'collisionStart', function (ev) {
      for (const pair of ev.pairs) {
        const pairs = [[pair.bodyA, pair.bodyB], [pair.bodyB, pair.bodyA]];
        for (const [a, b] of pairs) {
          const cat = a.plugin && a.plugin.cat;
          if (!cat || cat.landed || cat.gone) continue;
          const other = b.plugin && b.plugin.cat;
          if (!other && b !== base) continue;
          if (other && !other.landed) continue;
          cat.landed = true;
          const impact = Math.min(1, Math.hypot(a.velocity.x, a.velocity.y) / 9);
          cat.squash = 0.35 + impact * 0.5;
          if (other) other.squash = Math.max(other.squash, 0.25);
          const s = pair.collision.supports && pair.collision.supports[0];
          let perfect = false;
          if (other) {
            const dx = Math.abs(a.position.x - b.position.x);
            const da = Math.abs(((a.angle - b.angle) % (Math.PI / 2) + Math.PI / 2) % (Math.PI / 2));
            const topOther = sim.cats.filter(c => c.landed && !c.gone && c !== cat).reduce((m, c) => (c.body.bounds.min.y < m.body.bounds.min.y ? c : m), other);
            perfect = dx < 12 && (da < 0.12 || da > Math.PI / 2 - 0.12) && topOther === other;
          }
          sim.combo = perfect ? sim.combo + 1 : 0;
          sim.events.push({ type: 'land', cat, impact, perfect, combo: sim.combo, x: s ? s.x : a.position.x, y: s ? s.y : a.bounds.max.y });
        }
      }
    });

    sim.step = function (dt) {
      const out = sim.events;
      sim.events = [];
      if (sim.state === 'cleared' || sim.state === 'failed') { Engine.update(engine, dt); return out; }
      sim.time += dt;
      if (stage.sway) {
        const x = 320 + Math.sin(sim.time / stage.sway.period * Math.PI * 2) * stage.sway.amp * Math.min(1, 0.35 + sim.used * 0.13);
        Body.setPosition(base, { x, y: base.position.y }, true);
      }
      if (stage.wind) {
        const cycle = (sim.time % 7000) / 7000;
        const dir = Math.floor(sim.time / 7000) % 2 ? -1 : 1;
        const strength = cycle < 0.45 ? 0 : Math.sin((cycle - 0.45) / 0.55 * Math.PI);
        sim.wind = dir * strength;
        for (const c of sim.cats) if (!c.gone) Body.applyForce(c.body, c.body.position, { x: sim.wind * stage.wind * c.body.mass * (stage.gravity || 1), y: 0 });
      }
      Engine.update(engine, dt);
      let tower = 0, moving = false, wob = 0;
      for (const c of sim.cats) {
        if (c.gone) continue;
        const b = c.body;
        c.squash *= Math.pow(0.0025, dt / 1000);
        if (b.position.y > 260 || b.position.x < -300 || b.position.x > 940) {
          c.gone = true;
          Composite.remove(world, b);
          if (c.landed || sim.time - c.born > 400) {
            const chain = sim.time - lastFallAt < 1200;
            if (!chain) sim.lives--;
            lastFallAt = sim.time;
            sim.fallen++; sim.combo = 0;
            out.push({ type: 'fall', cat: c, chain, x: Math.max(30, Math.min(610, b.position.x)) });
          }
          continue;
        }
        const speed = b.speed + Math.abs(b.angularVelocity) * 30;
        if (speed > 0.25) moving = true;
        if (c.landed && c.settledT > 0 || c.landed && sim.time - c.born > 900) wob = Math.max(wob, speed);
        c.settledT = speed < 0.12 ? c.settledT + dt : 0;
        if (c.landed) tower = Math.max(tower, -b.bounds.min.y);
      }
      sim.tower = tower;
      sim.wobble += (wob - sim.wobble) * Math.min(1, dt / 200);
      sim.best = Math.max(sim.best, tower);
      sim.aimHeight += (tower - sim.aimHeight) * Math.min(1, dt / 350);
      if (stage.endless) {
        const m = Math.floor(cm(sim.best) / 100);
        if (m > sim.milestone) { sim.milestone = m; if (sim.lives < 3) sim.lives++; out.push({ type: 'milestone', value: m * 100 }); }
      }
      if (sim.lives <= 0) { sim.state = 'failed'; out.push({ type: 'fail', reason: 'lives' }); return out; }
      const ld = sim.lastDropped;
      const settledDrop = !ld || ld.gone || ld.landed;
      if (!stage.endless && tower >= stage.goal / CM_PER_PX) {
        sim.holdT += dt;
        if (sim.holdT >= HOLD_MS) { sim.state = 'cleared'; out.push({ type: 'clear' }); return out; }
      } else sim.holdT = Math.max(0, sim.holdT - dt * 3);
      if (!sim.held && sim.holdT === 0) {
        sim.idleT = moving || !settledDrop ? 0 : sim.idleT + dt;
        if (sim.idleT > 1200) { sim.state = 'failed'; out.push({ type: 'fail', reason: 'cats' }); }
      }
      return out;
    };

    sim.result = function () {
      const r = { cleared: sim.state === 'cleared', used: sim.used, fallen: sim.fallen, height: cm(sim.best) };
      r.stars = stage.endless ? 0 : starsFor(r, stage);
      return r;
    };
    return sim;
  }

  return { CATS, STAGES, ENDLESS, COATS, CM_PER_PX, HOLD_MS, createSim, starsFor, isUnlocked, cm, rng };
});
