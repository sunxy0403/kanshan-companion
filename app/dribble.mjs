// Four-second football performance, timed against the supplied 80-frame GIF.
const ease=t=>t*t*(3-2*t);
export function sampleTrack(keys,time) {
 if(time<=keys[0][0])return keys[0][1];
 for(let i=1;i<keys.length;i++)if(time<=keys[i][0]){
  const a=keys[i-1],b=keys[i],t=ease((time-a[0])/(b[0]-a[0]));
  return a[1]+(b[1]-a[1])*t;
 }
 return keys.at(-1)[1];
}
export function footballPose(seconds) {
 const t=Math.max(0,Math.min(4,seconds));
 const hold=sampleTrack([[0,0],[.28,0],[.52,1],[.72,1],[.88,0],[1.95,0],[2.22,1],[3.55,1],[3.9,0],[4,0]],t);
 const scratch=sampleTrack([[0,0],[2.48,0],[2.78,1],[3.48,1],[3.72,0],[4,0]],t);
 const active=sampleTrack([[0,0],[.22,0],[.52,1],[3.58,1],[4,0]],t);
 const juggling=t>=.82&&t<=2.12;
 const cycle=(t-1.02)/.48;
 const kick=i=>juggling?Math.max(0,1-Math.abs((cycle-i/2)-Math.round(cycle-i/2))*7):0;
 return {t,hold,scratch,active,juggling,kicks:[kick(0),kick(1)],
  ballX:sampleTrack([[0,2.65],[.28,2.65],[.52,.20],[.78,.20],[1.02,-.44],[1.26,.48],[1.50,-.44],[1.74,.48],[1.98,-.30],[2.22,.20],[3.55,.20],[4,2.8]],t),
  ballY:sampleTrack([[0,1.9],[.78,1.9],[1.02,.92],[1.14,1.48],[1.26,.92],[1.38,1.48],[1.50,.92],[1.62,1.48],[1.74,.92],[1.86,1.48],[1.98,.92],[2.22,1.9],[3.55,1.9],[4,.67]],t),
  bob:juggling?-.045+.035*Math.cos(cycle*Math.PI*2):-.04*active,
  lean:juggling?.045*Math.sin(cycle*Math.PI):-.025*hold,
  visible:t>.20&&t<3.99};
}
