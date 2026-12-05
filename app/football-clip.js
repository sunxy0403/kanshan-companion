import * as THREE from './vendor/three.module.js';
export async function loadFootballClip(){
 const response=await fetch(new URL('../assets/models/kanshan-football-clip.json',import.meta.url));
 if(!response.ok)throw Error('Football animation could not load');
 const clip=await response.json();
 return {version:clip.version,ballScale:clip.ballRadius/.64,sample(seconds){
  const frame=THREE.MathUtils.clamp(seconds*clip.fps,0,clip.frames.length-1),i=Math.floor(frame),f=frame-i;
  const a=clip.frames[i],b=clip.frames[Math.min(i+1,clip.frames.length-1)];
  const scalar=key=>THREE.MathUtils.lerp(a[key],b[key],f);
  return {arms:a.arms.map((arm,j)=>({
   q:arm.q.map((q,k)=>new THREE.Quaternion().fromArray(q).slerp(new THREE.Quaternion().fromArray(b.arms[j].q[k]),f)),
   p:arm.p.map((p,k)=>new THREE.Vector3().fromArray(p).lerp(new THREE.Vector3().fromArray(b.arms[j].p[k]),f))
  })),ball:new THREE.Vector3().fromArray(a.ball).lerp(new THREE.Vector3().fromArray(b.ball),f),hold:scalar('hold'),scratch:scalar('scratch'),active:scalar('active'),turn:scalar('turn'),lean:scalar('lean'),squash:scalar('squash'),spin:scalar('spin')};
 }};
}
