// Blend rigid joint motions as dual quaternions instead of averaging
// rotation matrices, which can collapse a turning wrist into a thin sheet.
export function dualQuaternion(q,t){
 const [x,y,z,w]=q,[a,b,c]=t;
 return [x,y,z,w,.5*(a*w+b*z-c*y),.5*(-a*z+b*w+c*x),.5*(a*y-b*x+c*w),-.5*(a*x+b*y+c*z)];
}
export function deformVolume(rest,restNormals,weights,joints,positions,normals){
 for(let i=0,j=0;i<rest.length;i+=3,j+=3){
  let reference=0;if(weights[j+1]>weights[j])reference=1;if(weights[j+2]>weights[j+reference])reference=2;
  const r=joints[reference];let x=0,y=0,z=0,w=0,dx=0,dy=0,dz=0,dw=0;
  for(let bone=0;bone<3;bone++){
   const q=joints[bone],weight=weights[j+bone]*(q[0]*r[0]+q[1]*r[1]+q[2]*r[2]+q[3]*r[3]<0?-1:1);
   x+=q[0]*weight;y+=q[1]*weight;z+=q[2]*weight;w+=q[3]*weight;
   dx+=q[4]*weight;dy+=q[5]*weight;dz+=q[6]*weight;dw+=q[7]*weight;
  }
  const inverse=1/Math.hypot(x,y,z,w);x*=inverse;y*=inverse;z*=inverse;w*=inverse;
  dx*=inverse;dy*=inverse;dz*=inverse;dw*=inverse;
  const dot=x*dx+y*dy+z*dz+w*dw;dx-=x*dot;dy-=y*dot;dz-=z*dot;dw-=w*dot;
  const px=rest[i],py=rest[i+1],pz=rest[i+2];
  const tx=2*(y*pz-z*py),ty=2*(z*px-x*pz),tz=2*(x*py-y*px);
  positions[i]=px+w*tx+y*tz-z*ty+2*(w*dx-dw*x+y*dz-z*dy);
  positions[i+1]=py+w*ty+z*tx-x*tz+2*(w*dy-dw*y+z*dx-x*dz);
  positions[i+2]=pz+w*tz+x*ty-y*tx+2*(w*dz-dw*z+x*dy-y*dx);
  const nx=restNormals[i],ny=restNormals[i+1],nz=restNormals[i+2];
  const ux=2*(y*nz-z*ny),uy=2*(z*nx-x*nz),uz=2*(x*ny-y*nx);
  normals[i]=nx+w*ux+y*uz-z*uy;normals[i+1]=ny+w*uy+z*ux-x*uz;normals[i+2]=nz+w*uz+x*uy-y*ux;
 }
}
