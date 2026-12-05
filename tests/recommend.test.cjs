const {test}=require('node:test');
const assert=require('node:assert/strict');
const {discover,canonical}=require('../desktop/recommend.cjs');
const items=[{Title:'剧情与叙事',Url:'https://www.zhihu.com/question/12?utm=a',ContentText:'单机剧情'},{Title:'重复',Url:'https://www.zhihu.com/question/12?utm=b'},{Title:'赛事',Url:'https://zhuanlan.zhihu.com/p/22'}];
const search=()=>({ok:true,json:async()=>({Code:0,Data:{Items:items}})});
const expansionFallback=fetcher=>async(url,options)=>{if(String(url).includes('/chat/completions')&&String(options?.body).includes('搜索短语'))throw Error('offline');return fetcher(url,options);};
test('filters duplicates and dislikes before AI, preserving source links',async()=>{
 let calls=0;
 const result=await discover({interest:'游戏',preferences:'喜欢剧情',feedback:[{url:'https://zhuanlan.zhihu.com/p/22',title:'赛事',rating:'dislike'}],secret:'test',fetcher:expansionFallback(async url=>{calls++;return String(url).includes('zhihu_search')?search():({ok:true,json:async()=>({choices:[{message:{content:'{"indices":[0]}'}}]})});})});
 assert.equal(result.ranked,true);assert.equal(result.items.length,1);assert.equal(result.items[0].url,items[0].Url);assert.equal(calls,4);
});
test('invalid AI output falls back to original results and is not labelled as ranked',async()=>{
 const result=await discover({interest:'游戏',secret:'test',fetcher:expansionFallback(async url=>String(url).includes('zhihu_search')?search():({ok:true,json:async()=>({choices:[{message:{content:'{"indices":[99]}'}}]})}))});
 assert.equal(result.ranked,false);assert.equal(result.items.length,2);
});
test('valid empty AI selection does not invent recommendations',async()=>{
 const result=await discover({interest:'游戏',secret:'test',fetcher:expansionFallback(async url=>String(url).includes('zhihu_search')?search():({ok:true,json:async()=>({choices:[{message:{content:'{"indices":[]}'}}]})}))});
 assert.equal(result.ranked,true);assert.deepEqual(result.items,[]);
});
test('invalid interest or missing secret makes no network calls',async()=>{
 let calls=0;const fetcher=async()=>{calls++;};assert.equal((await discover({interest:'任意地址',secret:'x',fetcher})).error,'invalid');assert.equal((await discover({interest:'游戏',fetcher})).error,'missing_key');assert.equal(calls,0);assert.equal(canonical('https://evil.example/x'),null);
});
test('candidate searches rotate through related concepts instead of repeating the category',async()=>{
 const queries=[];const fetcher=expansionFallback(async url=>{queries.push(new URL(url).searchParams.get('Query'));return {ok:true,json:async()=>({Code:0,Data:{Items:[]}})};});
 await discover({interest:'心理',variant:0,secret:'test',fetcher});await discover({interest:'心理',variant:1,secret:'test',fetcher});
 assert.deepEqual(queries,['情绪管理','人际关系','自我认知','压力应对','情绪管理','人际关系']);
});
test('uses generated related queries when expansion succeeds',async()=>{
 const queries=[];const fetcher=async(url,opts)=>{if(String(url).includes('/chat/completions'))return {ok:true,json:async()=>({choices:[{message:{content:'{"queries":["悬疑叙事","角色成长"]}'}}]})};queries.push(new URL(url).searchParams.get('Query'));return {ok:true,json:async()=>({Code:0,Data:{Items:[]}})};};
 const result=await discover({interest:'游戏',preferences:'剧情',variant:1,secret:'test',fetcher});assert.deepEqual(queries,['角色成长','悬疑叙事']);assert.equal(result.querySource,'动态方向');
});
test('requests search results ordered by votes and retains provided counts',async()=>{
 let order;const fetcher=expansionFallback(async(url)=>{if(String(url).includes('zhihu_search')){order=new URL(url).searchParams.get('SortBy');return {ok:true,json:async()=>({Code:0,Data:{Items:[{Title:'有讨论的内容',Url:'https://www.zhihu.com/question/123',VoteUpCount:88}]}})};}return {ok:false};});
 const result=await discover({interest:'游戏',secret:'test',fetcher});assert.equal(order,'VoteUpCount:desc');assert.equal(result.items[0].votes,88);
});
test('exclusions filter explicit matches and are sent to the ranking model',async()=>{
 let prompt='';const fetcher=expansionFallback(async(url,options)=>{if(String(url).includes('zhihu_search'))return search();prompt=JSON.parse(options.body).messages[0].content;return {ok:true,json:async()=>({choices:[{message:{content:'{"indices":[0]}'}}]})};});
 const result=await discover({interest:'游戏',exclusions:'赛事',secret:'test',fetcher});
 assert.deepEqual(result.items.map(x=>x.title),['剧情与叙事']);assert.ok(prompt.includes('赛事'));assert.ok(result.query);
});
test('does not expose unranked results when exclusion screening fails',async()=>{
 const fetcher=expansionFallback(async url=>String(url).includes('zhihu_search')?search():{ok:false});
 const result=await discover({interest:'游戏',exclusions:'恐怖',secret:'test',fetcher});
 assert.deepEqual(result.items,[]);assert.equal(result.filteredUnavailable,true);
});
test('mixes different directions even when AI ranks one direction first',async()=>{
 let n=0;const fetcher=expansionFallback(async url=>{if(String(url).includes('zhihu_search')){const group=n++;return {ok:true,json:async()=>({Code:0,Data:{Items:[0,1].map(i=>({Title:`方向${group}话题${i}`,Url:`https://www.zhihu.com/question/${group*10+i+1}`}))}})};}return {ok:true,json:async()=>({choices:[{message:{content:'{"indices":[0,3,1,4,2,5]}'}}]})};});
 const result=await discover({interest:'美食',secret:'test',fetcher});assert.equal(n,3);assert.deepEqual(result.items.slice(0,3).map(x=>x.sourceGroup),[0,1,2]);
});
