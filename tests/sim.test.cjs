const test = require('node:test');
const assert = require('node:assert');
const S = require('../src/sim.js');

function autoplay(stage, seed) {
  const sim = S.createSim(stage, { seed });
  let t = 0;
  while (sim.state !== 'cleared' && sim.state !== 'failed' && t < 240000) {
    const calm = sim.cats.every(c => c.gone || c.settledT > 300);
    const still = Math.abs(sim.wind) < 0.05;
    if (sim.canDrop() && still && (calm || sim.time - sim.dropAt > 2500)) {
      const live = sim.cats.filter(c => c.landed && !c.gone);
      const top = live.reduce((m, c) => (!m || c.body.bounds.min.y < m.body.bounds.min.y ? c : m), null);
      while (Math.abs(Math.sin(sim.held.angle)) > 0.01 && sim.held.type !== 'ball') sim.rotate(1);
      if (sim.held.type === 'ball') sim.held.angle = 0;
      sim.moveTo(top ? top.body.position.x + (stage.sway ? sim.base.velocity.x * 40 : 0) : sim.base.position.x);
      sim.drop();
    }
    sim.step(1000 / 60);
    t += 1000 / 60;
  }
  return sim;
}

test('stage table is well formed and progressively unlocked', () => {
  assert.strictEqual(S.STAGES.length, 8);
  S.STAGES.forEach((s, i) => {
    assert.strictEqual(s.id, i + 1);
    assert.ok(s.par < s.cats);
    s.pool.forEach(p => assert.ok(S.CATS[p], p));
  });
  const save = { stars: {} };
  assert.ok(S.isUnlocked(1, save));
  assert.ok(!S.isUnlocked(2, save));
  assert.ok(!S.isUnlocked(0, save));
  save.stars = { 1: 1, 2: 2, 3: 1 };
  assert.ok(S.isUnlocked(4, save));
  assert.ok(S.isUnlocked(0, save));
});

test('stars reward no falls and par', () => {
  const st = S.STAGES[0];
  assert.strictEqual(S.starsFor({ cleared: false, fallen: 0, used: 1 }, st), 0);
  assert.strictEqual(S.starsFor({ cleared: true, fallen: 1, used: 99 }, st), 1);
  assert.strictEqual(S.starsFor({ cleared: true, fallen: 0, used: st.par }, st), 3);
});

test('rotation keeps the held cat inside the screen', () => {
  const sim = S.createSim(S.STAGES[0], { seed: 1 });
  sim.moveTo(9999);
  sim.rotate(1); sim.rotate(1);
  assert.ok(sim.aimX + sim.halfWidth(sim.held) <= 640);
});

test('stage 2 teaches rotation: its second cat arrives standing up', () => {
  const sim = S.createSim(S.STAGES[1], { seed: 3 });
  assert.strictEqual(sim.held.angle, 0);
  sim.drop();
  for (let i = 0; i < 400 && !sim.canDrop(); i++) sim.step(1000 / 60);
  assert.strictEqual(sim.held.type, 'long');
  assert.ok(Math.abs(Math.sin(sim.held.angle)) > 0.99);
});

test('a cat dropped beside the base falls off and costs a life', () => {
  const sim = S.createSim(S.STAGES[6], { seed: 2 });
  sim.moveTo(40);
  sim.drop();
  const ev = [];
  for (let i = 0; i < 240; i++) ev.push(...sim.step(1000 / 60));
  assert.ok(ev.some(e => e.type === 'fall'));
  assert.strictEqual(sim.lives, 2);
});

for (const stage of S.STAGES) {
  test(`stage ${stage.id} (${stage.name}) is clearable by a simple centered stacker`, () => {
    let wins = 0;
    const tried = [];
    for (const seed of [1, 2, 3, 4, 5]) {
      const sim = autoplay(stage, seed);
      tried.push(`${sim.state}${sim.state==='failed'?'('+sim.fallen+')':''}:${sim.used}/${S.cm(sim.best)}cm`);
      if (sim.state === 'cleared') wins++;
    }
    console.log(stage.id, tried.join(' '));
    assert.ok(wins >= 1, tried.join(' '));
  });
}
