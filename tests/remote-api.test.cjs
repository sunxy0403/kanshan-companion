const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createRemoteApi}=require('../desktop/remote-api.cjs');
test('requires HTTPS outside local development and does not send credentials',async()=>{
  assert.equal(createRemoteApi('http://example.com'),null);
  let seen;const api=createRemoteApi('https://api.example/base',async(url,options)=>{seen={url,options};return {ok:true,json:async()=>({text:'你好'})};});
  assert.deepEqual(await api.chat([{role:'user',content:'你好'}]),{text:'你好'});
  assert.equal(seen.url,'https://api.example/base/chat');assert.equal(seen.options.headers.Authorization,undefined);
});
test('network and rate-limit errors are handled',async()=>{
  const api=createRemoteApi('http://127.0.0.1:9000',async()=>({ok:false,status:429}));
  assert.equal((await api.hotlist()).error,'rate_limited');
  assert.equal((await createRemoteApi('https://example.com',async()=>{throw Error('offline');}).hotlist()).error,'network');
});
