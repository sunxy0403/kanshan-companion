const {test}=require('node:test');const assert=require('node:assert/strict');
test('a half-turn joint blend keeps the cross section instead of flattening it',async()=>{
 const {dualQuaternion,deformVolume}=await import('../app/volume-skinning.mjs');
 const points=new Float32Array([1,0,0,0,1,0,-1,0,0,0,-1,0]),weights=new Float32Array(Array(4).fill([.5,.5,0]).flat());
 const joints=[dualQuaternion([0,0,0,1],[0,0,0]),dualQuaternion([0,0,1,0],[0,0,0]),dualQuaternion([0,0,0,1],[0,0,0])];
 const output=new Float32Array(12),normals=new Float32Array(12);deformVolume(points,points,weights,joints,output,normals);
 for(let i=0;i<12;i+=3){assert.ok(Math.abs(Math.hypot(...output.slice(i,i+3))-1)<1e-6);assert.ok(Math.abs(Math.hypot(...normals.slice(i,i+3))-1)<1e-6);}
});
test('volume deformation applies translation and keeps quaternion sign equivalence',async()=>{
 const {dualQuaternion,deformVolume}=await import('../app/volume-skinning.mjs');
 const q=dualQuaternion([0,0,Math.SQRT1_2,Math.SQRT1_2],[2,3,4]),opposite=q.map(v=>-v);
 const output=new Float32Array(3),normals=new Float32Array(3);
 deformVolume([1,0,0],[1,0,0],[.5,.5,0],[q,opposite,q],output,normals);
 [2,4,4].forEach((n,i)=>assert.ok(Math.abs(output[i]-n)<1e-6));
 [0,1,0].forEach((n,i)=>assert.ok(Math.abs(normals[i]-n)<1e-6));
});
