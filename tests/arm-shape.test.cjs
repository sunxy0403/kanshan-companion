const {test}=require('node:test');const assert=require('node:assert/strict');
test('arm centreline makes one outward bend without crossing back into an S',async()=>{
 const {roundedArmPoint}=await import('../app/arm-shape.mjs');
 let previous=-Infinity;
 for(let i=0;i<=105;i++){
  const {point,tangent}=roundedArmPoint([0,0,0],[-.7,1,0],[0,2,0],i/100);
  assert.ok(point[0]<=1e-8&&point[0]>=-.7);assert.ok(Math.abs(point[2])<1e-8);
  assert.ok(point[1]>=previous-1e-8);previous=point[1];assert.ok(Math.abs(Math.hypot(...tangent)-1)<1e-8);
 }
});
test('corrected circular shaft keeps its radius for different palm orientations',async()=>{
 const {roundArmShaft,roundedArmPoint}=await import('../app/arm-shape.mjs');
 const radius=.12,rest=[-.23+radius,-.3,-.12,-.23-radius,-.3,-.12,-.23,-.3,0,-.23,-.3,-.24];
 const normals=[1,0,0,-1,0,0,0,0,1,0,0,-1];
 const center=roundedArmPoint([0,0,0],[-.7,1,0],[0,2,0],.3).point;
 for(const handX of [[1,0,0],[0,1,0],[0,0,1]]){
  const p=new Float32Array(rest),n=new Float32Array(normals);
  roundArmShaft(rest,normals,p,n,[0,0,0],[-.7,1,0],[0,2,0],handX,-1,1);
  for(let i=0;i<p.length;i+=3)assert.ok(Math.abs(Math.hypot(...[0,1,2].map(k=>p[i+k]-center[k]))-radius)<1e-6);
 }
});
test('sculpt curvature is removed from the straight upper-arm segment',async()=>{
 const {restArmCenter,roundArmShaft}=await import('../app/arm-shape.mjs');
 for(const [depth,x,z] of [[0,0,-.1],[.3,.23,-.12],[.65,.35,-.08],[.99,.33,.03]]){
  const center=restArmCenter(depth,1);assert.ok(Math.abs(center[0]-x)<1e-8);assert.ok(Math.abs(center[1]-z)<1e-8);
 }
 for(const depth of [.12,.24,.36,.45]){
  const [x,z]=restArmCenter(depth,-1),radius=.12;
  const rest=[x+radius,-depth,z,x-radius,-depth,z,x,-depth,z+radius,x,-depth,z-radius];
  const normal=[1,0,0,-1,0,0,0,0,1,0,0,-1],p=new Float32Array(rest),n=new Float32Array(normal);
  roundArmShaft(rest,normal,p,n,[0,0,0],[-.7,1,0],[0,2,0],[1,0,0],-1,1);
  const cx=(p[0]+p[3]+p[6]+p[9])/4,cy=(p[1]+p[4]+p[7]+p[10])/4;
  assert.ok(Math.abs(cx+.7*cy)<1e-6,'upper-arm rings should lie on one straight segment');
 }
});
