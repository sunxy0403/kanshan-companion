const fs=require('node:fs');
const dayKey=time=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(time));
function normalize(payload){
  if(payload?.code!==200||!Array.isArray(payload.data))throw Error('Invalid hot list');
  const seen=new Set();
  const items=payload.data.slice(0,50).flatMap((item,index)=>{
    let url;try{url=new URL(item.link);}catch{return [];}
    if(url.protocol!=='https:'||!['www.zhihu.com','zhihu.com'].includes(url.hostname)||!/^\/question\/\d+\/?$/.test(url.pathname)||typeof item.title!=='string'||!item.title.trim()||seen.has(url.pathname))return [];
    seen.add(url.pathname);
    return [{title:item.title.trim().slice(0,300),url:url.origin+url.pathname,heat:String(item.hot_value_desc||'').slice(0,40),summary:typeof item.summary==='string'?item.summary.trim().slice(0,300):'',rank:index+1}];
  });
  if(!items.length)throw Error('Empty hot list');
  return items;
}
function createHotlist({file,fetcher=fetch,now=Date.now,secret=process.env.ZHIHU_ACCESS_SECRET}){
  let cache=null,inflight=null,lastAttempt=-Infinity;
  try{
    const saved=JSON.parse(fs.readFileSync(file,'utf8'));
    const clean=list=>list.slice(0,200).flatMap(i=>{try{const [item]=normalize({code:200,data:[{title:i.title,link:i.url,hot_value_desc:i.heat,summary:i.summary}]});return [{...item,rank:Number.isInteger(i.rank)&&i.rank>0?i.rank:1}];}catch{return [];}});
    const items=clean(saved.items);let history=[];try{history=clean(saved.history||[]);}catch{}
    if(saved.source==='??????'&&items.length&&Number.isFinite(saved.updatedAt)&&saved.updatedAt<=now())cache={items,history,updatedAt:saved.updatedAt};
  }catch{}
  function snapshot(){return {items:cache?.items||[],history:cache?.history||[],updatedAt:cache?.updatedAt||null,stale:!cache||now()-cache.updatedAt>=30*60*1000,source:'知乎官方热榜'};}
  async function load(force=false){
    if(inflight)return inflight;
    const fresh=cache&&now()-cache.updatedAt<30*60*1000;
    if((fresh&&!force)||now()-lastAttempt<60000)return snapshot();
    lastAttempt=now();
    inflight=(async()=>{
      try{
        if(!secret)throw Error('Missing Access Secret');
        const response=await fetcher('https://developer.zhihu.com/api/v1/content/hot_list?Limit=30',{headers:{Authorization:'Bearer '+secret,'X-Request-Timestamp':String(Math.floor(now()/1000)),'Content-Type':'application/json'},signal:AbortSignal.timeout(12000),redirect:'error'});
        if(!response.ok)throw Error('HTTP '+response.status);
        const payload=await response.json();
        if(payload.Code!==0||!Array.isArray(payload.Data?.Items))throw Error('Invalid official hot list');
        const items=normalize({code:200,data:payload.Data.Items.map(item=>({title:item.Title,link:item.Url,summary:item.Summary}))});
        const current=new Set(items.map(i=>i.url));
        const history=[...(cache?.items||[]),...(cache?.history||[])].filter(item=>{
          if(current.has(item.url))return false;current.add(item.url);return true;
        }).slice(0,200);
        cache={items,history,updatedAt:now(),source:'??????'};
        try{fs.writeFileSync(file+'.tmp',JSON.stringify(cache),'utf8');fs.renameSync(file+'.tmp',file);}catch{}
        return snapshot();
      }catch{return {...snapshot(),unavailable:true};}
      finally{inflight=null;}
    })();return inflight;
  }
  return {load};
}
module.exports={createHotlist,normalize,dayKey};
