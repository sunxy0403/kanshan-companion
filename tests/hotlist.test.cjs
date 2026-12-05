const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createHotlist,normalize,dayKey}=require('../desktop/hotlist.cjs');
const payload={code:200,data:[{title:'今天的热榜问题',link:'https://www.zhihu.com/question/123',hot_value_desc:'100 万热度'}]};
const official=items=>({Code:0,Data:{Items:items.map(i=>({Title:i.title,Url:i.link,Summary:i.summary}))}});
test('keeps each official summary through cache restoration',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kanshan-summary-'));try{
 const file=path.join(dir,'hot.json'),data=[{title:'问题',link:'https://www.zhihu.com/question/42',summary:'这道题的背景'}];
 const service=createHotlist({file,secret:'test',fetcher:async()=>({ok:true,json:async()=>official(data)})});
 assert.equal((await service.load()).items[0].summary,'这道题的背景');
 const restored=createHotlist({file,secret:'test',fetcher:async()=>{throw Error('should use cache');}});
 assert.equal((await restored.load()).items[0].summary,'这道题的背景');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('only valid Zhihu question links survive normalization',()=>{
const result=normalize({code:200,data:[...payload.data,{title:'wrong',link:'https://evil.example/question/123'},{title:'duplicate',link:'https://www.zhihu.com/question/123'},{title:'script',link:'javascript:alert(1)'}]});assert.equal(result.length,1);assert.equal(result[0].rank,1);assert.throws(()=>normalize({code:200,data:[]}));});
test('cached hotlist refreshes after 30 minutes on the same day',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kanshan-fresh-'));try{
 let clock=Date.parse('2026-11-23T03:00:00Z'),calls=0;
 const service=createHotlist({file:path.join(dir,'hot.json'),secret:'test',now:()=>clock,fetcher:async()=>{calls++;return {ok:true,json:async()=>official(payload.data)};}});
 await service.load();clock+=29*60000;await service.load();assert.equal(calls,1);clock+=60000;await service.load();assert.equal(calls,2);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('daily cache survives restart, refreshes after Shanghai midnight, and survives network failure',async()=>{
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kanshan-hot-'));try{
let clock=Date.parse('2026-11-23T15:50:00Z'),calls=0,fail=false;
const file=path.join(dir,'hot.json');const fetcher=async()=>{calls++;if(fail)throw Error('offline');return {ok:true,json:async()=>official(payload.data)};};
const create=()=>createHotlist({file,fetcher,now:()=>clock,secret:'test-secret'});let service=create();
assert.equal((await service.load()).items.length,1);await service.load();assert.equal(calls,1);
service=create();assert.equal((await service.load()).items.length,1);assert.equal(calls,1);
clock+=40*60*1000;assert.notEqual(dayKey(clock),dayKey(clock-40*60*1000));await service.load();assert.equal(calls,2);
clock+=86400000;fail=true;const result=await service.load();assert.equal(result.stale,true);assert.equal(result.unavailable,true);assert.equal(result.items.length,1);await service.load();assert.equal(calls,3);
}finally{fs.rmSync(dir,{recursive:true,force:true});}});
test('first-run network failure returns empty fallback without throwing',async()=>{const service=createHotlist({file:path.join(os.tmpdir(),'kanshan-missing-'+Date.now()+'.json'),fetcher:async()=>{throw Error('offline');}});assert.deepEqual((await service.load()).items,[]);});
test('refresh archives dropped questions, deduplicates, and restores more than 50 history entries',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'kanshan-archive-'));
 try{
 let clock=Date.now(),batch=0;
 const file=path.join(dir,'history.json');
 const fetcher=async()=>({ok:true,json:async()=>official(Array.from({length:30},(_,i)=>({title:'?? '+(batch*30+i),link:'https://www.zhihu.com/question/'+(1000+batch*30+i)})))});
 let service=createHotlist({file,fetcher,now:()=>clock,secret:'test-secret'});const original=await service.load();
 for(batch=1;batch<=3;batch++){clock+=61000;await service.load(true);}
 let result=await service.load();assert.equal(result.history.length,90);assert.ok(result.history.some(i=>i.url===original.items[0].url));
 service=createHotlist({file,fetcher,now:()=>clock,secret:'test-secret'});result=await service.load();assert.equal(result.history.length,90);assert.equal(result.items[5].rank,6);
 batch=3;clock+=61000;result=await service.load(true);assert.equal(result.history.length,90);assert.equal(new Set([...result.items,...result.history].map(i=>i.url)).size,120);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

