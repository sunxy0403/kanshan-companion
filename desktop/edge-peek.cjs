function edgePeek(bounds,area,threshold=8){
  if(!bounds||!area||bounds.width<=0||bounds.height<=0||area.width<=bounds.width||area.height<=bounds.height)return null;
  const left=area.x,right=area.x+area.width,top=area.y,bottom=area.y+area.height;
  const side=bounds.x<=left+threshold?'left':bounds.x+bounds.width>=right-threshold?'right':bounds.y<=top+threshold?'top':bounds.y+bounds.height>=bottom-threshold?'bottom':null;
  if(!side)return null;
  const returnX=side==='left'?left:side==='right'?right-bounds.width:bounds.x;
  const returnY=side==='top'?top:side==='bottom'?bottom-bounds.height:bounds.y;
  return {side,hiddenX:returnX,hiddenY:returnY,returnX,returnY};
}
function snapDraggedToEdge(bounds,area,cursor,threshold=24){
  if(!bounds||!area||!cursor)return null;
  const right=area.x+area.width,bottom=area.y+area.height;
  if(cursor.x<area.x-threshold||cursor.x>right+threshold||cursor.y<area.y-threshold||cursor.y>bottom+96)return null;
  const candidates=[{side:'left',distance:Math.abs(cursor.x-area.x)},{side:'right',distance:Math.abs(cursor.x-right)},{side:'top',distance:Math.abs(cursor.y-area.y)},{side:'bottom',distance:cursor.y>=bottom?0:bottom-cursor.y}].filter(item=>item.distance<=threshold).sort((a,b)=>a.distance-b.distance);
  if(!candidates.length)return null;
  const side=candidates[0].side;
  return {x:side==='left'?area.x:side==='right'?right-bounds.width:bounds.x,y:side==='top'?area.y:side==='bottom'?bottom-bounds.height:bounds.y};
}
module.exports={edgePeek,snapDraggedToEdge};
