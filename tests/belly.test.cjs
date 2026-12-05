const {test}=require('node:test');
const assert=require('node:assert/strict');
test('belly deformation favors the lower front and leaves the face and back nearly unchanged',async()=>{
 const {bellyOffset}=await import('../app/belly.mjs');
 const belly=bellyOffset(0,2.35,1.2),face=bellyOffset(0,4.7,1.2),back=bellyOffset(0,2.35,-1);
 assert.ok(belly.z>.5);assert.ok(face.z<.01);assert.equal(back.z,0);
});
