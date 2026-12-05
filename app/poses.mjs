export function friendlyWavePose(progress, age) {
  const smooth=(a,b,t)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u);};
  const lift=smooth(.15,.40,progress)*(1-smooth(.84,1,progress));
  const waving=smooth(.38,.46,progress)*(1-smooth(.79,.86,progress));
  const swing=Math.sin((progress-.42)/.40*Math.PI*4)*waving;
  return {lift,shoulder:(.90+.025*swing)*lift,elbow:(1.95+.07*swing)*lift,wrist:.08*swing*lift,lean:.018*lift};
}

export function cheekRubPose(progress, age) {
  const envelope = Math.sin(Math.PI*Math.max(0,Math.min(1,progress))) ** 2;
  return {
    z: 2.85*envelope,
    x: (.65 + Math.sin(age*11)*.04)*envelope,
    offsetX: .20*envelope,
    offsetY: .08*envelope
  };
}
