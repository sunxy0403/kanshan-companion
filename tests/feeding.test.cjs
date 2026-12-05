const {test}=require('node:test');const assert=require('node:assert/strict');
const clip=require('../assets/models/kanshan-feeding-clip.json');
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const rotate=(q,p)=>{const t=cross(q,p).map(x=>2*x),c=cross(q,t);return p.map((x,i)=>x+q[3]*t[i]+c[i]);};
const multiply=(a,b)=>{const c=cross(a,b);return [...[0,1,2].map(i=>a[3]*b[i]+b[3]*a[i]+c[i]),a[3]*b[3]-a.slice(0,3).reduce((s,x,i)=>s+x*b[i],0)];};
test('biscuit is eaten in three stages and feeding ends in its resting pose',()=>{
 assert.equal(clip.frames.length,101);assert.equal(clip.duration,5);
 for(const [time,stage] of [[1,0],[1.6,1],[2.3,2],[3,3]])assert.equal(clip.frames[Math.round(time*20)].stage,stage);
 assert.equal(clip.frames[0].visible,false);assert.equal(clip.frames.at(-1).visible,false);assert.equal(clip.frames.at(-1).active,0);
 for(const arm of clip.frames.at(-1).arms){assert.ok(arm.q.every(q=>Math.abs(q[3]-1)<1e-5));}
});
test('the palm follows the biscuit during the bites',()=>{
 for(const frame of clip.frames.filter(f=>f.time>=1.25&&f.time<=2.8)){
  const {q,p}=frame.arms[0],q01=multiply(q[0],q[1]),q012=multiply(q01,q[2]);
  const parts=[[-1.27,2.94,0],rotate(q[0],p[0]),rotate(q01,p[1]),rotate(q012,[-.005,-.17,-.03])];
  const palm=[0,1,2].map(i=>parts.reduce((sum,v)=>sum+v[i],0));
  const contact=frame.cookie.map((x,i)=>x+[-.23,-.12,.04][i]);
  assert.ok(Math.hypot(...palm.map((x,i)=>x-contact[i]))<.08,`${frame.time}s: palm lost biscuit contact`);
 }
});
test('airborne biscuit follows an arc and lands in the waiting palm',()=>{
 assert.equal(clip.catchTime,.7);
 const flight=clip.frames.filter(f=>f.airborne);
 assert.ok(Math.max(...flight.map(f=>f.cookie[1]))>5);
 assert.ok(flight.every(f=>f.stage===0));
 for(let i=1;i<flight.length;i++)assert.ok(flight[i].cookie[0]>flight[i-1].cookie[0]);
 const frame=clip.frames[14],{q,p}=frame.arms[0],q01=multiply(q[0],q[1]),q012=multiply(q01,q[2]);
 const upper=rotate(q[0],p[0]),lower=rotate(q01,p[1]);
 const wrist=upper.map((x,i)=>x+lower[i]);
 assert.ok(Math.hypot(...wrist)/(Math.hypot(...p[0])+Math.hypot(...p[1]))>.98,'catch should use an extended arm');
 const palm=wrist.map((x,i)=>x+[-1.27,2.94,0][i]+rotate(q012,[-.005,-.17,-.03])[i]);
 assert.ok(Math.hypot(...palm.map((x,i)=>x-frame.cookie[i]-[-.23,-.12,.04][i]))<.08);
 const cushion=clip.frames[18].arms[0],c01=multiply(cushion.q[0],cushion.q[1]);
 const cu=rotate(cushion.q[0],cushion.p[0]),cl=rotate(c01,cushion.p[1]);
 assert.ok(Math.hypot(...cu.map((x,i)=>x+cl[i]))/(Math.hypot(...cushion.p[0])+Math.hypot(...cushion.p[1]))<.95,'elbow should yield after catching');
});
test('happy reaction follows eating, hops twice and settles on the floor',()=>{
 assert.ok(clip.frames.filter(f=>f.time<3.18).every(f=>f.happy===0&&f.hop===0));
 const happy=clip.frames.filter(f=>f.happy>.5);
 assert.ok(happy.length>0&&happy.every(f=>f.stage===3&&!f.visible));
 let runs=0,inAir=false;
 for(const frame of clip.frames){const flying=frame.hop>1e-6;if(flying&&!inAir)runs++;inAir=flying;assert.ok(frame.hop>=0);}
 assert.equal(runs,2);
 const last=clip.frames.at(-1);assert.equal(last.hop,0);assert.equal(last.happy,0);assert.equal(last.joySquash,0);
});
