const smooth = (a,b,t) => { const u=Math.max(0,Math.min(1,(t-a)/(b-a))); return u*u*(3-2*u); };
// Official sleep.gif: 100 frames at 20 fps, droop then wake before looping.
export function restPose(age) {
  const drowsy=smooth(.65,1.65,age)*(1-smooth(3.65,4.05,age));
  return {drowsy, lean:.22*drowsy, drop:-.055*drowsy,
    breath:Math.sin(age*Math.PI*1.4)*.006*drowsy,
    eye:1-.90*smooth(.75,1.2,age)*(1-smooth(3.65,3.95,age)),
    letters:smooth(.65,1.1,age)*(1-smooth(3.4,3.9,age))};
}
