const { test } = require('node:test');
const assert = require('node:assert/strict');
const model = require('../app/model.js');

test('连续吃饼干变圆，体型保存后可通过玩球恢复', () => {
  const s = model.fresh(); s.fullness = 40;
  for (let i = 0; i < 3; i++) model.act(s, 'feed');
  assert.equal(s.balance, 42);
  assert.equal(model.shape(s), '圆润');
  const restored = model.restore(JSON.parse(JSON.stringify(s)));
  assert.equal(restored.balance, 42);
  model.act(restored, 'play');
  assert.equal(restored.balance, 32);
  assert.equal(model.shape(restored), '圆润');
  model.act(restored, 'play');
  assert.equal(restored.balance, 22);
  assert.equal(model.shape(restored), '标准');
});
test('初始状态吃两次后体型变圆',()=>{const s=model.fresh();model.act(s,'feed');model.act(s,'feed');assert.equal(s.balance,28);assert.equal(model.shape(s),'圆润');});
test('形象模式会保存恢复，非法模式回退到默认', () => {
  assert.equal(model.restore({renderMode:'2d'}).renderMode,'2d');
  assert.equal(model.restore({renderMode:'3d'}).renderMode,'3d');
  assert.equal(model.restore({renderMode:'invalid'}).renderMode,'3d');
});
test('饱腹时拒绝继续喂食，不增加体型数值', () => { const s = model.fresh(); s.fullness = 90; model.act(s, 'feed'); assert.equal(s.fullness, 90); assert.equal(s.balance, 0); });
test('运动消耗精力并逐渐改变体型趋势，疲惫时停止', () => { const s = model.fresh(); s.balance = 35; model.act(s, 'play'); assert.equal(model.shape(s), '标准'); s.energy = 0; const previous = s.balance; model.act(s, 'play'); assert.equal(s.balance, previous); });
test('离线变化最多按十二小时计算，坏数据不会进入存档', () => { const s = model.restore({ fullness: 55, energy: 20, updatedAt: 0, outfit: 'invalid', memories: [1, '你好'] }, 100 * 3600000); assert.equal(s.fullness, 19); assert.equal(s.energy, 56); assert.equal(s.outfit, 'none'); assert.deepEqual(s.memories, ['你好']); });
test('改名和装扮能够恢复', () => { const s = model.fresh(); s.name = '小圆'; s.outfit = 'bow'; const restored = model.restore(JSON.parse(JSON.stringify(s))); assert.equal(restored.name, '小圆'); assert.equal(restored.outfit, 'bow'); });
test('亲密度阶段在阈值处变化并能从存档恢复',()=>{
  const model=require('../app/model.js');
  assert.equal(model.bondStage({bond:29}),'初识');
  assert.equal(model.bondStage({bond:30}),'熟悉的朋友');
  assert.equal(model.bondStage(model.restore({bond:70})),'亲密伙伴');
});
test('亲密度在七天后缓慢下降，恢复存档不重复扣除，且不低于保底',()=>{
  const day=86400000,start=1000000,s=model.fresh(start);s.bond=50;
  model.decayBond(s,start+7*day);assert.equal(s.bond,50);
  model.decayBond(s,start+8*day);assert.equal(s.bond,49);
  const restored=model.restore(s,start+8*day);assert.equal(restored.bond,49);
  model.decayBond(restored,start+9*day);assert.equal(restored.bond,48);
  model.decayBond(restored,start+100*day);assert.equal(restored.bond,30);
  const low=model.fresh(start);low.bond=10;model.decayBond(low,start+100*day);assert.equal(low.bond,10);
  assert.equal(model.bondInteraction(restored,start+100*day),true);
  model.decayBond(restored,start+107*day);assert.equal(restored.bond,30);
});
test('旧存档不会因为没有互动时间而被追溯扣除',()=>{
  const s=model.restore({bond:80,updatedAt:0},100*86400000);assert.equal(s.bond,80);
});
test('亲密度满持续一天后送礼，重启保留且待查看时不重复送',()=>{
 const day=86400000,start=1000000,s=model.fresh(start);s.bond=100;
 assert.equal(model.updateGifts(s,start,()=>0),null);
 assert.equal(model.updateGifts(s,start+day-1,()=>0),null);
 assert.equal(model.updateGifts(s,start+day,()=>0).id,'leaf');
 const restored=model.restore(JSON.parse(JSON.stringify(s)),start+2*day);
 assert.deepEqual(restored.gifts,['leaf']);assert.equal(restored.pendingGift,'leaf');
 assert.equal(model.updateGifts(restored,start+2*day,()=>0),null);
 restored.pendingGift=null;assert.equal(model.updateGifts(restored,start+2*day,()=>0).id,'stone');
});
test('亲密度不满时重置礼物等待时间',()=>{
 const day=86400000,start=1000000,s=model.fresh(start);s.bond=100;model.updateGifts(s,start);
 s.bond=99;model.updateGifts(s,start+day);s.bond=100;
 assert.equal(model.updateGifts(s,start+2*day),null);
 assert.ok(model.updateGifts(s,start+3*day,()=>0));
});
