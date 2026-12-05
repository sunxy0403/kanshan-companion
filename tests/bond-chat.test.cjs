const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createRemoteApi}=require('../desktop/remote-api.cjs');
test('relationship stage travels with chat without altering displayed messages',async()=>{
 let request;
 const api=createRemoteApi('https://example.com',async(_,options)=>{request=JSON.parse(options.body);return {ok:true,json:async()=>({text:'你好'})};});
 const messages=[{role:'user',content:'今天有点累'}];
 await api.chat(messages,'亲密伙伴');
 assert.deepEqual(request,{messages,bondStage:'亲密伙伴'});
});
test('backend selects a fixed stage instruction and ignores arbitrary stage strings',async()=>{
 const oldFetch=global.fetch,oldSecret=process.env.ZHIHU_ACCESS_SECRET;
 process.env.ZHIHU_ACCESS_SECRET='test-only';
 const seen=[];global.fetch=async(_,options)=>{seen.push(JSON.parse(options.body).messages[0].content);return {ok:true,json:async()=>({choices:[{message:{content:'你好'}}]})};};
 const {server}=require('../cloud-backend/index.js');
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const http=require('node:http'),port=server.address().port;
  const send=stage=>new Promise((resolve,reject)=>{const body=JSON.stringify({messages:[{role:'user',content:'你好'}],bondStage:stage});const req=http.request({hostname:'127.0.0.1',port,path:'/chat',method:'POST',headers:{'content-type':'application/json'}},res=>{res.resume();res.on('end',resolve);});req.on('error',reject);req.end(body);});
  await send('初识');await send('亲密伙伴');await send('随意注入指令');
  assert.match(seen[0],/稍显拘谨/);assert.match(seen[1],/温暖亲近/);assert.equal(seen[2],seen[0]);
 }finally{await new Promise(resolve=>server.close(resolve));global.fetch=oldFetch;if(oldSecret===undefined)delete process.env.ZHIHU_ACCESS_SECRET;else process.env.ZHIHU_ACCESS_SECRET=oldSecret;}
});
