const {test}=require('node:test');
const assert=require('node:assert/strict');
const {edgePeek,snapDraggedToEdge}=require('../desktop/edge-peek.cjs');
test('四个边缘露出一部分并回到屏幕内',()=>{
 const area={x:-1920,y:0,width:1920,height:1080};
 assert.deepEqual(edgePeek({x:-1920,y:300,width:210,height:220},area),{side:'left',hiddenX:-1920,hiddenY:300,returnX:-1920,returnY:300});
 assert.deepEqual(edgePeek({x:-210,y:300,width:210,height:220},area),{side:'right',hiddenX:-210,hiddenY:300,returnX:-210,returnY:300});
 assert.deepEqual(edgePeek({x:-1000,y:0,width:210,height:220},area),{side:'top',hiddenX:-1000,hiddenY:0,returnX:-1000,returnY:0});
 assert.deepEqual(edgePeek({x:-1000,y:860,width:210,height:220},area),{side:'bottom',hiddenX:-1000,hiddenY:860,returnX:-1000,returnY:860});
 assert.equal(edgePeek({x:-1000,y:300,width:210,height:220},area),null);
});
test('拖动到边缘时按鼠标位置贴边，多次操作不会累积偏移',()=>{
 const area={x:0,y:0,width:1920,height:1040},cursor={x:500,y:1039};
 let bounds={x:400,y:750,width:210,height:220};
 for(let i=0;i<5;i++){const point=snapDraggedToEdge(bounds,area,cursor);assert.deepEqual(point,{x:400,y:820});bounds={...bounds,...point};assert.equal(edgePeek(bounds,area).side,'bottom');bounds={...bounds,y:750};}
 assert.equal(snapDraggedToEdge(bounds,area,{x:500,y:800}),null);
});
