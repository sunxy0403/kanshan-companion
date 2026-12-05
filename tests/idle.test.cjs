const { test } = require('node:test');
const assert = require('node:assert/strict');
test('闲置到期才动作，用户活动后重新计时', async () => {
  const { IdleDirector } = await import('../app/idle-director.mjs');
  const director = new IdleDirector(0, () => 0);
  assert.equal(director.next(11999), null);
  assert.equal(director.next(12000), 'look');
  director.touch(13000);
  assert.equal(director.next(30000), null);
  assert.equal(director.next(31000), 'stretch');
});
test('打开面板、执行交互或散步时不抢占动作', async () => {
  const { IdleDirector } = await import('../app/idle-director.mjs');
  for (const options of [{ enabled: false }, { busy: true }, { walking: true }]) {
    const director = new IdleDirector(0, () => 0);
    assert.equal(director.next(50000, options), null);
    assert.equal(director.next(50001), null);
  }
});
test('长时间闲置可以打瞌睡，连续动作不重复', async () => {
  const { IdleDirector } = await import('../app/idle-director.mjs');
  const director = new IdleDirector(0, () => .4);
  assert.equal(director.next(100000), 'doze');
  assert.notEqual(director.next(150000), 'doze');
});
test('精力低时不随机安排跳跃与踏步', async () => {
  const { IdleDirector } = await import('../app/idle-director.mjs');
  for (let n=0;n<10;n++) {
    const random = () => (n+.5)/10;
    const tired = new IdleDirector(0,random);
    assert.ok(!['hop','march'].includes(tired.next(50000,{energy:10})));
  }
  const energetic = new IdleDirector(0, () => .999);
  assert.equal(energetic.next(50000,{energy:80}),'march');
});
