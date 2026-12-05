const {test}=require('node:test');const assert=require('node:assert/strict');
const clip=require('../assets/models/kanshan-football-clip.json');
test('football foot contacts align with alternating kick peaks',async()=>{
 const {footballPose}=await import('../app/dribble.mjs');
 for(const [t,foot] of [[1.02,0],[1.26,1],[1.50,0],[1.74,1],[1.98,0]]){
  const p=footballPose(t),frame=clip.frames[Math.round(t*clip.fps)];assert.ok(Math.abs(frame.ball[1]-1.03)<.07);assert.ok(p.kicks[foot]>.999);assert.equal(p.kicks[1-foot],0);
 }
});
test('Blender grip poses preserve segment lengths and normalized joint rotations',()=>{
 assert.equal(clip.frames.length,81);
 for(const frame of clip.frames){
  for(const arm of frame.arms){
   for(const q of arm.q)assert.ok(Math.abs(Math.hypot(...q)-1)<1e-5);
   if(frame.hold>.999&&frame.active>.999){
    arm.p.forEach((p,i)=>assert.ok(Math.abs(Math.hypot(...p)-clip.fixedGripLengths[i])<1e-5,`${frame.time}s segment ${i}: ${Math.hypot(...p)}`));
   }
  }
 }
 const held=clip.frames.filter(f=>f.time>=2.3&&f.time<=3.5);
 assert.ok(held.every(f=>Math.abs(f.spin-held[0].spin)<1e-8),'ball must stop spinning while held');
});
test('head rubbing opens the elbow sideways instead of toward the face',()=>{
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 for(const frame of clip.frames.filter(f=>f.time>=2.9&&f.time<=3.4)){
  const {p,q}=frame.arms[0],v=p[0],rotation=q[0],t=cross(rotation,v).map(x=>x*2),c=cross(rotation,t);
  const elbow=v.map((x,i)=>x+rotation[3]*t[i]+c[i]);
  assert.ok(-1.27+elbow[0]<-1.6,`${frame.time}s: elbow should open outside the shoulder`);
  assert.ok(elbow[2]<.5,`${frame.time}s: elbow should not point forward`);
 }
});
test('football performance finishes at rest and stays finite',async()=>{
 const {footballPose}=await import('../app/dribble.mjs');
 for(let i=0;i<=400;i++){const p=footballPose(i/100);for(const key of ['ballX','ballY','active','hold','scratch','bob','lean'])assert.ok(Number.isFinite(p[key]));assert.ok(p.ballY>=.64);}
 for(const t of [0,4]){const p=footballPose(t);assert.equal(p.active,0);assert.equal(p.visible,false);}
});
