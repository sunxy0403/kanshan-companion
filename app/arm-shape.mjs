// Correct the shaft around a rounded shoulder-elbow-wrist path. Rotation
// interpolation may twist a cross-section; it must not bend the centreline.
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const mul=(a,s)=>a.map(x=>x*s);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/Math.max(1e-8,Math.hypot(...a)));
export function roundedArmPoint(s,e,w,depth){
 const upper=sub(e,s),lower=sub(w,e),a=Math.hypot(...upper),b=Math.hypot(...lower),u=unit(upper),v=unit(lower);
 const distance=depth<=.62?depth/.62*a:a+(depth-.62)/.43*b;
 const corner=Math.min(.13,a*.18,b*.18);
 if(distance<a-corner)return {point:add(s,mul(u,distance)),tangent:u};
 if(distance>a+corner)return {point:add(e,mul(v,distance-a)),tangent:v};
 const t=(distance-a+corner)/(2*corner),p=add(e,mul(u,-corner)),q=add(e,mul(v,corner));
 return {point:add(add(mul(p,(1-t)**2),mul(e,2*(1-t)*t)),mul(q,t*t)),tangent:unit(add(mul(u,1-t),mul(v,t)))};
}
export function restArmCenter(depth,sign){
 // This is the sculpt's actual not-a-knot cubic through its four control
 // points. A straight-line approximation leaves the original bow in each
 // segment even after its joints have been positioned correctly.
 const d=Math.max(0,Math.min(.99,depth));let u=d/.33;
 for(let i=0;i<5;i++)u=Math.max(0,Math.min(3,u-(-.01*u*u*u+.055*u*u+.255*u-d)/(-.03*u*u+.11*u+.255)));
 return [(-.005*u*u*u-.04*u*u+.275*u)*sign,u*u*u/600+.025*u*u-7*u/150-.10];
}
export function roundArmShaft(rest,restNormals,positions,normals,shoulder,elbow,wrist,handX,sign,strength){
 const endTangent=unit(sub(wrist,elbow));
 let plane=cross(sub(elbow,shoulder),sub(wrist,elbow));
 if(Math.hypot(...plane)<1e-5)plane=cross(endTangent,Math.abs(endTangent[2])<.8?[0,0,1]:[0,1,0]);
 plane=unit(plane);
 const endZ=unit(cross(endTangent,plane));
 const rollX=dot(handX,plane),rollZ=dot(handX,endZ),rollLength=Math.hypot(rollX,rollZ);
 const cosine=rollLength>1e-5?rollX/rollLength:1,sine=rollLength>1e-5?rollZ/rollLength:0;
 for(let i=0;i<rest.length;i+=3){
  const depth=-rest[i+1];if(depth>1.07)continue;
  const fade=Math.max(0,Math.min(1,(1.07-depth)/.12));
  const weight=strength*fade*fade*(3-2*fade);if(weight===0)continue;
  const {point,tangent}=roundedArmPoint(shoulder,elbow,wrist,depth),center=restArmCenter(depth,sign);
  // Transport a single roll along the bending plane. Independently aiming
  // each ring at the hand can spin adjacent rings in opposite directions.
  const x=unit(add(mul(plane,cosine),mul(cross(tangent,plane),sine))),z=unit(cross(tangent,x));
  const offsetX=rest[i]-center[0],offsetZ=rest[i+2]-center[1];
  const normal=unit(add(add(mul(x,restNormals[i]),mul(tangent,-restNormals[i+1])),mul(z,restNormals[i+2])));
  for(let k=0;k<3;k++){
   const p=point[k]+x[k]*offsetX+z[k]*offsetZ;
   positions[i+k]+=(p-positions[i+k])*weight;
   normals[i+k]+=(normal[k]-normals[i+k])*weight;
  }
 }
}
