import * as THREE from './vendor/three.module.js';
export async function loadFeedingClip(){
 const response=await fetch(new URL('../assets/models/kanshan-feeding-clip.json',import.meta.url));
 if(!response.ok)throw Error('Feeding animation could not load');
 const clip=await response.json();
 return {duration:clip.duration,sample(seconds){
  const frame=THREE.MathUtils.clamp(seconds*clip.fps,0,clip.frames.length-1),i=Math.floor(frame),t=frame-i;
  const a=clip.frames[i],b=clip.frames[Math.min(i+1,clip.frames.length-1)],scalar=k=>THREE.MathUtils.lerp(a[k],b[k],t);
  return {arms:a.arms.map((arm,j)=>({
   q:arm.q.map((q,k)=>new THREE.Quaternion().fromArray(q).slerp(new THREE.Quaternion().fromArray(b.arms[j].q[k]),t)),
   p:arm.p.map((p,k)=>new THREE.Vector3().fromArray(p).lerp(new THREE.Vector3().fromArray(b.arms[j].p[k]),t))
  })),cookie:new THREE.Vector3().fromArray(a.cookie).lerp(new THREE.Vector3().fromArray(b.cookie),t),active:scalar('active'),lift:scalar('lift'),chew:scalar('chew'),lean:scalar('lean'),impact:scalar('impact'),spin:scalar('spin'),happy:scalar('happy'),hop:scalar('hop'),joySquash:scalar('joySquash'),airborne:a.airborne,stage:a.stage,visible:a.visible};
 }};
}
export function createBiscuit(){
 const group=new THREE.Group(),stages=[];
 const dough=new THREE.MeshStandardMaterial({color:0xdba15d,roughness:.95});
 const chocolate=new THREE.MeshStandardMaterial({color:0x583427,roughness:.9});
 const bites=[[],[[.12,.30,.17]],[[.02,.28,.26]]];
 for(let stage=0;stage<3;stage++){
  const shape=new THREE.Shape();
  for(let i=0;i<=128;i++){
   const angle=i/128*Math.PI*2,u=Math.cos(angle),v=Math.sin(angle);let r=.30;
   for(const [x,y,radius] of bites[stage]){
    const projection=x*u+y*v,discriminant=radius*radius-(x*x+y*y-projection*projection);
    if(discriminant>=0){const start=projection-Math.sqrt(discriminant),end=projection+Math.sqrt(discriminant);if(start>0&&start<r&&end>=r)r=start;}
   }
   if(i===0)shape.moveTo(r*u,r*v);else shape.lineTo(r*u,r*v);
  }
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:.09,bevelEnabled:true,bevelSize:.012,bevelThickness:.008,bevelSegments:2,steps:1});geometry.translate(0,0,-.045);geometry.computeVertexNormals();
  const model=new THREE.Group(),disk=new THREE.Mesh(geometry,dough);disk.castShadow=true;model.add(disk);
  for(const [x,y,r] of [[-.12,.10,.035],[.08,.14,.032],[.13,-.06,.04],[-.10,-.12,.032],[.015,-.025,.034]]){
   if(bites[stage].some(([a,b,rad])=>Math.hypot(x-a,y-b)<rad+r))continue;
   const chip=new THREE.Mesh(new THREE.SphereGeometry(r,10,6),chocolate);chip.position.set(x,y,.052);chip.scale.z=.40;model.add(chip);
  }
  group.add(model);stages.push(model);
 }
 return {group,setStage(stage){stages.forEach((model,i)=>{model.visible=i===stage;});}};
}
