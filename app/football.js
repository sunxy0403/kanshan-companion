import * as THREE from './vendor/three.module.js';
export function createFootball() {
 const group=new THREE.Group(),radius=.64;
 const base=new THREE.IcosahedronGeometry(1,0),p=base.attributes.position;
 const vertices=[],faces=[],lookup=new Map();
 for(let i=0;i<p.count;i+=3){const face=[];for(let j=0;j<3;j++){
  const v=new THREE.Vector3().fromBufferAttribute(p,i+j),key=v.toArray().map(n=>n.toFixed(5)).join(',');
  if(!lookup.has(key)){lookup.set(key,vertices.length);vertices.push(v);}face.push(lookup.get(key));
 }faces.push(face);}
 const neighbors=vertices.map(()=>new Set());
 for(const f of faces)for(let i=0;i<3;i++){neighbors[f[i]].add(f[(i+1)%3]);neighbors[f[i]].add(f[(i+2)%3]);}
 const cut=(a,b)=>vertices[a].clone().multiplyScalar(2/3).addScaledVector(vertices[b],1/3).normalize().multiplyScalar(radius);
 const white=new THREE.MeshStandardMaterial({color:0xf4f2e8,roughness:.9,side:THREE.DoubleSide});
 const black=new THREE.MeshStandardMaterial({color:0x17191a,roughness:.85,side:THREE.DoubleSide});
 function panel(points,material){
  const center=points.reduce((sum,v)=>sum.add(v),new THREE.Vector3()).normalize().multiplyScalar(radius),pos=[],normals=[];
  function triangle(a,b,c,depth){
   if(depth){const ab=a.clone().add(b).normalize().multiplyScalar(radius),bc=b.clone().add(c).normalize().multiplyScalar(radius),ca=c.clone().add(a).normalize().multiplyScalar(radius);
    triangle(a,ab,ca,depth-1);triangle(ab,b,bc,depth-1);triangle(ca,bc,c,depth-1);triangle(ab,bc,ca,depth-1);return;}
   for(const v of [a,b,c]){pos.push(...v.toArray());normals.push(...v.clone().normalize().toArray());}
  }
  for(let i=0;i<points.length;i++)triangle(center,points[i],points[(i+1)%points.length],2);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  const mesh=new THREE.Mesh(g,material);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
 }
 for(const [a,b,c] of faces)panel([cut(a,b),cut(b,a),cut(b,c),cut(c,b),cut(c,a),cut(a,c)],white);
 vertices.forEach((normal,a)=>{
  const tangent=new THREE.Vector3().crossVectors(normal,new THREE.Vector3(0,1,.01)).normalize(),other=new THREE.Vector3().crossVectors(normal,tangent);
  const points=[...neighbors[a]].map(b=>cut(a,b));
  points.sort((u,v)=>Math.atan2(u.dot(other),u.dot(tangent))-Math.atan2(v.dot(other),v.dot(tangent)));panel(points,black);
 });
 base.dispose();return group;
}
