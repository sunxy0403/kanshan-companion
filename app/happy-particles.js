import * as THREE from './vendor/three.module.js';
export function createHappyParticles(scene){
 const group=new THREE.Group();scene.add(group);group.visible=false;
 const shape=new THREE.Shape();
 for(let i=0;i<=64;i++){
  const t=i/64*Math.PI*2,x=16*Math.sin(t)**3/18,y=(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))/18+.20;
  if(i===0)shape.moveTo(x,y);else shape.lineTo(x,y);
 }
 const geometry=new THREE.ShapeGeometry(shape);
 const hearts=Array.from({length:6},(_,i)=>{
  const material=new THREE.MeshBasicMaterial({color:[0xe890a2,0xf1a7b5,0xdd7993][i%3],transparent:true,opacity:0,depthWrite:false,depthTest:false,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geometry,material);mesh.renderOrder=5;group.add(mesh);return mesh;
 });
 return {group,visibleCount(){return group.visible?hearts.filter(h=>h.visible).length:0;},update(age,happy,center,camera){
  group.visible=happy>.005;
  hearts.forEach((heart,i)=>{
   const u=(age-3.35-i*.12)/1.1,side=i%2===0?-1:1;
   heart.visible=u>0&&u<1;
   if(!heart.visible)return;
   heart.position.set(center.x+side*(1.65+(i%3)*.18+u*.28),center.y+3.4+u*1.5+(i%2)*.18,3);
   heart.quaternion.copy(camera.quaternion);heart.rotateZ(side*(.10+u*.15));
   heart.scale.setScalar((.12+.06*Math.sin(Math.PI*u))*(.75+.25*happy));
   heart.material.opacity=Math.sin(Math.PI*u)**.65*.9*happy;
  });
 }};
}
