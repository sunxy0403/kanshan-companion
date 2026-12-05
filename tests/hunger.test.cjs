const {test}=require('node:test');
const assert=require('node:assert/strict');
const model=require('../app/model.js');
test('hunger reminder needs low fullness and waits two hours between reminders',()=>{
 const now=Date.now(),state=model.fresh(now);state.fullness=21;
 assert.equal(model.shouldRemindHunger(state,now),false);state.fullness=20;
 assert.equal(model.shouldRemindHunger(state,now),true);state.lastHungerAt=now;
 assert.equal(model.shouldRemindHunger(state,now+7199999),false);
 assert.equal(model.shouldRemindHunger(state,now+7200000),true);
 state.fullness=36;assert.equal(model.shouldRemindHunger(state,now+7200000),false);
});
test('restores reminder cooldown after restarting',()=>{
 const now=Date.now(),state=model.fresh(now);state.fullness=10;state.lastHungerAt=now;
 const restored=model.restore(state,now+1000);
 assert.equal(model.shouldRemindHunger(restored,now+1000),false);
});
test('tired reminder only fires at low energy and observes cooldown',()=>{
 const now=Date.now(),state=model.fresh(now);state.energy=21;assert.equal(model.shouldRemindTired(state,now),false);
 state.energy=20;assert.equal(model.shouldRemindTired(state,now),true);state.lastTiredAt=now;
 assert.equal(model.shouldRemindTired(state,now+7199999),false);assert.equal(model.shouldRemindTired(state,now+7200000),true);
});
