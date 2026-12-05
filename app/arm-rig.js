import * as THREE from './vendor/three.module.js';
import {dualQuaternion,deformVolume} from './volume-skinning.mjs';
import {roundArmShaft} from './arm-shape.mjs';
// Keep the sculpted mesh, adding three joints and continuous skin weights.
export function rigArm(mesh,sign) {
 const geometry=mesh.geometry.clone();
 const shoulder=new THREE.Bone(),elbow=new THREE.Bone(),wrist=new THREE.Bone();
 elbow.position.set(sign*.30,-.62,-.08);wrist.position.set(sign*.035,-.43,.11);
 shoulder.add(elbow);elbow.add(wrist);
 const rest1=elbow.position.clone(),rest2=wrist.position.clone();
 const positions=geometry.attributes.position,weights=[];
 const smooth=(a,b,x)=>{const t=THREE.MathUtils.clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
 const palmScale=depth=>1+.45*smooth(.92,1.08,depth)*(1-smooth(1.27,1.46,depth));
 const restNormalAttribute=geometry.attributes.normal;
 for(let i=0;i<positions.count;i++){
  const y=-positions.getY(i),lower=smooth(.32,.77,y),hand=smooth(.86,1.075,y);
  const scale=palmScale(y),offset=positions.getX(i)-sign*.34;
  const gradient=-(palmScale(y+.001)-palmScale(y-.001))/.002;
  const nx=restNormalAttribute.getX(i),ny=restNormalAttribute.getY(i),nz=restNormalAttribute.getZ(i);
  const normal=new THREE.Vector3(nx/scale,ny-nx*offset*gradient/scale,nz).normalize();
  positions.setX(i,sign*.34+offset*scale);restNormalAttribute.setXYZ(i,normal.x,normal.y,normal.z);
  weights.push(1-lower,lower*(1-hand),lower*hand);
 }
 const skin=new THREE.Mesh(geometry,mesh.material);skin.name=mesh.name;
 skin.position.copy(mesh.position);skin.add(shoulder);
 const bones=[shoulder,elbow,wrist];
 const inverseRest=[new THREE.Matrix4(),new THREE.Matrix4().makeTranslation(-rest1.x,-rest1.y,-rest1.z),new THREE.Matrix4().makeTranslation(-rest1.x-rest2.x,-rest1.y-rest2.y,-rest1.z-rest2.z)];
 const restPositions=positions.array.slice(),restNormals=geometry.attributes.normal.array.slice(),blendWeights=new Float32Array(weights);
 positions.setUsage(THREE.DynamicDrawUsage);geometry.attributes.normal.setUsage(THREE.DynamicDrawUsage);
 const inverseWorld=new THREE.Matrix4(),matrix=new THREE.Matrix4(),q=new THREE.Quaternion(),translation=new THREE.Vector3();
 let lastPose='',shapeStrength=0;
 skin.castShadow=true;skin.receiveShadow=true;skin.frustumCulled=false;
 return {mesh:skin,
  snapshot(){return {bones:[shoulder,elbow,wrist].map(b=>({q:b.quaternion.clone(),p:b.position.clone()})),strength:shapeStrength};},
  restore(pose){shapeStrength=pose.strength;[shoulder,elbow,wrist].forEach((b,i)=>{b.quaternion.copy(pose.bones[i].q);b.position.copy(pose.bones[i].p);});},
  dispose(){},
  deform(){
   const signature=shapeStrength+';'+bones.map(b=>[...b.quaternion.toArray(),...b.position.toArray()].join(',')).join(';');
   if(signature===lastPose)return;lastPose=signature;
   skin.updateWorldMatrix(true,true);inverseWorld.copy(skin.matrixWorld).invert();
   const joints=bones.map((bone,i)=>{
    matrix.copy(inverseWorld).multiply(bone.matrixWorld).multiply(inverseRest[i]);
    q.setFromRotationMatrix(matrix).normalize();translation.setFromMatrixPosition(matrix);
    return dualQuaternion(q.toArray(),translation.toArray());
   });
   deformVolume(restPositions,restNormals,blendWeights,joints,positions.array,geometry.attributes.normal.array);
   if(shapeStrength>0){
    const points=bones.map(b=>new THREE.Vector3().setFromMatrixPosition(matrix.copy(inverseWorld).multiply(b.matrixWorld)));
    const handX=new THREE.Vector3(1,0,0).applyQuaternion(new THREE.Quaternion().fromArray(joints[2].slice(0,4)));
    const rootOffset=new THREE.Vector3(0,0,-.10).applyQuaternion(shoulder.quaternion);
    roundArmShaft(restPositions,restNormals,positions.array,geometry.attributes.normal.array,points[0].add(rootOffset).toArray(),points[1].toArray(),points[2].toArray(),handX.toArray(),sign,shapeStrength);
   }
   positions.needsUpdate=true;geometry.attributes.normal.needsUpdate=true;
  },
  applyClip(pose,strength=1){
   shapeStrength=strength;
   [shoulder,elbow,wrist].forEach((bone,i)=>bone.quaternion.copy(pose.q[i]));
   elbow.position.copy(pose.p[0]);wrist.position.copy(pose.p[1]);
  },
  wave(pose){
   shapeStrength=pose.lift;
   // Reference greeting keeps the upper arm low, with a longer relaxed forearm arc.
   elbow.position.copy(rest1).multiplyScalar(1-.15*pose.lift);
   wrist.position.copy(rest2).multiplyScalar(1+.8*pose.lift);
   shoulder.rotation.set(-.10*pose.lift,0,sign*pose.shoulder);
   elbow.rotation.set(0,0,sign*pose.elbow);
   // Mirror the palm turn by side: the raised thumb points back toward the torso.
   wrist.rotation.set(0,sign*.95*pose.lift,sign*pose.wrist);
  },
  reset(){shapeStrength=0;shoulder.quaternion.identity();elbow.quaternion.identity();wrist.quaternion.identity();elbow.position.copy(rest1);wrist.position.copy(rest2);},
  palmPosition(){skin.updateMatrixWorld(true);return skin.parent.worldToLocal(wrist.localToWorld(new THREE.Vector3(sign*.005,-.17,-.03)));},
  fingerDirection(){
   skin.updateMatrixWorld(true);
   const world=wrist.getWorldQuaternion(new THREE.Quaternion());
   const parent=skin.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
   return new THREE.Vector3(0,-1,0).applyQuaternion(world).applyQuaternion(parent);
  }};
}
