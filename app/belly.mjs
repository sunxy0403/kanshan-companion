// Displace the lower front of the torso; leave the face and back in place.
export function bellyOffset(x,y,z){
  const front=Math.max(0,Math.min(1,(z-.05)/.9));
  const height=Math.exp(-(((y-2.35)/.8)**2));
  const center=Math.exp(-((x/1.15)**2));
  const weight=front*height*center;
  return {x:x*.10*weight,y:0,z:.8*weight};
}
