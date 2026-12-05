function createRemoteApi(base, fetcher=fetch){
  if(!base)return null;
  let url;try{url=new URL(base);}catch{return null;}
  if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname)))return null;
  if(url.username||url.password||url.search||url.hash)return null;
  const root=url.href.replace(/\/$/,'');
  async function call(route,data){
    try{
      const response=await fetcher(root+'/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(110000),redirect:'error'});
      if(!response.ok)return {error:response.status===429?'rate_limited':'request',status:response.status};
      const result=await response.json();return result&&typeof result==='object'&&!Array.isArray(result)?result:{error:'request'};
    }catch{return {error:'network'};}
  }
  return {hotlist:()=>call('hotlist',{}),discover:data=>call('discover',data),chat:(messages,bondStage)=>call('chat',{messages,bondStage})};
}
module.exports={createRemoteApi};
