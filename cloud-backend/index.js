'use strict';
const http = require('node:http');
const { discover } = require('./recommend.cjs');
const { createHotlist } = require('./hotlist.cjs');
const path = require('node:path');
const os = require('node:os');

const hotlist = createHotlist({file:path.join(os.tmpdir(),'kanshan-hotlist.json')});
const SYSTEM = '你是刘看山桌面伙伴，亲切自然地陪用户聊天和探索问题。默认简洁回应，通常用两三句话、约100字以内；不要每次都反问。';
const STAGES={
  '初识':'你与用户刚认识。语气友善、稍显拘谨，保持礼貌和适度距离，不要冷漠或拒人千里。',
  '熟悉的朋友':'你与用户已经熟悉。语气放松自然，像熟悉的朋友一样交流，偶尔轻松俏皮。',
  '亲密伙伴':'你与用户是亲密伙伴。语气温暖亲近、自然活泼，可适当表达关心，但不要过度撒娇、声称独占或制造情感压力。'
};
const counts = new Map();
function limited(req) {
  // This is per instance only; enforce shared quotas at the gateway before publishing.
  const key = req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const old = counts.get(key);
  const state = !old || now - old.start >= 60000 ? {start:now,count:0} : old;
  state.count++; counts.set(key,state);
  if(counts.size>1000) for(const [k,v] of counts) if(now-v.start>=60000) counts.delete(k);
  return state.count > 10;
}
function reply(res,status,data){res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(data));}
async function body(req){let raw='';for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>16384)throw Error('too large');}return JSON.parse(raw||'{}');}
async function chat(messages,secret,bondStage){
  if(!Array.isArray(messages)||messages.length<1||messages.length>10||messages.some(m=>!m||!['user','assistant'].includes(m.role)||typeof m.content!=='string'||m.content.length>1000)||messages.at(-1).role!=='user')return {error:'invalid'};
  try{
    const stageInstruction=bondStage === undefined ? '' : (STAGES[bondStage]||STAGES['初识']);
    const response=await fetch('https://developer.zhihu.com/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+secret,'X-Request-Timestamp':String(Math.floor(Date.now()/1000)),'Content-Type':'application/json'},body:JSON.stringify({model:'zhida-fast-1p5',messages:[{role:'system',content:SYSTEM+' '+stageInstruction},...messages],stream:false}),signal:AbortSignal.timeout(45000),redirect:'error'});
    if(!response.ok)return {error:response.status===401||response.status===403?'auth':'request'};
    const data=await response.json(),content=data.choices?.[0]?.message?.content;
    return typeof content==='string'&&content.trim()?{text:content.trim().slice(0,4000)}:{error:'request'};
  }catch{return {error:'network'};}
}
const server=http.createServer(async(req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  if(req.method==='GET'&&pathname==='/health')return reply(res,200,{ok:true});
  if(req.method!=='POST'||!['/hotlist','/discover','/chat'].includes(pathname))return reply(res,404,{error:'not_found'});
  if(limited(req))return reply(res,429,{error:'rate_limited'});
  const secret=process.env.ZHIHU_ACCESS_SECRET;
  if(!secret)return reply(res,503,{error:'missing_key'});
  try{
    const data=await body(req);
    if(pathname==='/hotlist')return reply(res,200,await hotlist.load(false));
    if(pathname==='/discover')return reply(res,200,await discover({interest:data.interest,preferences:data.preferences,exclusions:data.exclusions,feedback:data.feedback,variant:data.variant,secret}));
    return reply(res,200,await chat(data.messages,secret,data.bondStage));
  }catch{return reply(res,400,{error:'invalid'});}
});
if(require.main===module)server.listen(Number(process.env.PORT)||9000,'0.0.0.0');
module.exports={server};
