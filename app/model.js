(function (root) {
  const bound = value => Math.max(0, Math.min(100, value));
  const lastReplies = new Map();
  function reply(key, choices) {
    let index = Math.floor(Math.random() * choices.length);
    if (choices.length > 1 && index === lastReplies.get(key)) index = (index + 1) % choices.length;
    lastReplies.set(key, index);
    return choices[index];
  }
  function fresh(now = Date.now()) { return { name: '看山', fullness: 55, energy: 80, bond: 10, lastBondInteraction: now, bondDecayDays: 0, gifts:[], pendingGift:null, giftFullSince:null, balance: 0, outfit: 'none', renderMode:'3d', theme:'blue', quiet: false, shareMinutes:60, updatedAt: now, lastSharedAt: now, memories: [] }; }
  const day=24*60*60*1000;
  const photos=[
    {id:'hello',threshold:0,title:'初次见面',note:'你好呀，欢迎来到我的小世界。'},
    {id:'ball',threshold:30,title:'一起玩耍',note:'和你一起玩的时光，想好好收藏。'},
    {id:'tea',threshold:70,title:'窗边的午后',note:'有你在身边，安静的时光也很温暖。'}
  ];
  function unlockPhotos(state){
    if(!Array.isArray(state.photos))state.photos=[];
    const unlocked=photos.filter(photo=>state.bond>=photo.threshold&&!state.photos.includes(photo.id));
    state.photos.push(...unlocked.map(photo=>photo.id));
    return unlocked;
  }
  const gifts=[{id:'leaf',icon:'🍃',name:'风带来的叶子',note:'路边捡到一片漂亮的叶子，想送给你。'},{id:'stone',icon:'🪨',name:'圆圆的小石头',note:'这颗石头圆滚滚的，很像我的小肚子！'},{id:'flower',icon:'🌼',name:'一朵小花',note:'看见它的时候，就想起了你。'},{id:'shell',icon:'🐚',name:'小小贝壳',note:'把海边的声音装进贝壳里送给你。'},{id:'postcard',icon:'💌',name:'手写明信片',note:'写了一句悄悄话：今天也很高兴有你陪伴。'},{id:'star',icon:'⭐',name:'口袋里的星星',note:'这颗小星星，留给特别的你。'},{id:'bookmark',icon:'🔖',name:'好奇书签',note:'下次发现有趣的故事，我们一起看吧。'},{id:'acorn',icon:'🌰',name:'小小橡果',note:'捡到一颗小橡果，给你收藏起来！'}];
  gifts.push(...[{id:'mushroom',icon:'🍄',name:'雨后小蘑菇',note:'雨停啦，草丛里藏着一个小惊喜。'},{id:'feather',icon:'🪶',name:'轻轻的羽毛',note:'一根轻轻的羽毛，像风捎来的问候。'},{id:'biscuit',icon:'🍪',name:'心形小饼干',note:'这块饼干是特地给你留的。'},{id:'moon',icon:'🌙',name:'弯弯月亮',note:'把月亮送给你，今晚也要睡个好觉。'},{id:'pinecone',icon:'🌲',name:'松果',note:'散步时找到的小松果，像一棵迷你树。'},{id:'strawberry',icon:'🍓',name:'甜甜草莓',note:'给你一颗草莓，愿今天甜甜的。'},{id:'boat',icon:'⛵',name:'纸船',note:'一起把小小的心愿放进纸船吧。'},{id:'marble',icon:'🔵',name:'蓝色玻璃珠',note:'转一转，好像把天空装了进去。'},{id:'maple',icon:'🍁',name:'秋天的枫叶',note:'捡到了一小片秋天，想和你分享。'},{id:'tea',icon:'☕',name:'暖暖的茶',note:'歇一会儿吧，我陪你喝杯热茶。'},{id:'bell',icon:'🔔',name:'小铃铛',note:'轻轻摇一摇，就像在跟你打招呼。'},{id:'ribbon',icon:'🎀',name:'红色蝴蝶结',note:'把今天的好心情扎成一个蝴蝶结。'},{id:'raindrop',icon:'💧',name:'雨滴',note:'下雨的时候，也有我陪着你。'},{id:'key',icon:'🗝️',name:'小钥匙',note:'这把钥匙，通往我们的小小秘密基地。'},{id:'seeds',icon:'🌱',name:'花种子',note:'把它种下，等以后一起看花开。'},{id:'lantern',icon:'🏮',name:'小灯笼',note:'天黑了，让这盏小灯陪着你。'}]);
  Object.assign(gifts.find(g=>g.id==='raindrop'),{icon:'🌈',name:'小彩虹',note:'把一小段彩虹送给你，愿今天也有好心情。'});
  function updateGifts(state,now=Date.now(),random=Math.random){
    if(state.bond<100){state.giftFullSince=null;return null;}
    if(!Number.isFinite(state.giftFullSince)||state.giftFullSince>now){state.giftFullSince=now;return null;}
    const remaining=gifts.filter(g=>!state.gifts.includes(g.id));
    if(!remaining.length||state.pendingGift||now-state.giftFullSince<day)return null;
    const gift=remaining[Math.min(remaining.length-1,Math.max(0,Math.floor(random()*remaining.length)))];
    state.gifts.push(gift.id);state.pendingGift=gift.id;state.giftFullSince=now;return gift;
  }
  function decayBond(state, now=Date.now()) {
    const elapsed=Math.max(0,now-state.lastBondInteraction);
    const days=Math.max(0,Math.floor((elapsed-7*day)/day));
    const additional=Math.max(0,days-state.bondDecayDays);
    if(additional && state.bond>30)state.bond=Math.max(30,state.bond-additional);
    state.bondDecayDays=Math.max(state.bondDecayDays,days);
  }
  function bondInteraction(state, now=Date.now()) {
    const returning=now-state.lastBondInteraction>=7*day;
    decayBond(state,now);state.lastBondInteraction=now;state.bondDecayDays=0;
    return returning;
  }
  function restore(saved, now = Date.now()) {
    const state = fresh(now);
    if (!saved || typeof saved !== 'object') return state;
    if (typeof saved.name === 'string') state.name = saved.name.trim().slice(0, 12) || '看山';
    for (const key of ['fullness', 'energy', 'bond']) if (Number.isFinite(saved[key])) state[key] = bound(saved[key]);
    if(Number.isFinite(saved.lastBondInteraction) && saved.lastBondInteraction>=0 && saved.lastBondInteraction<=now){state.lastBondInteraction=saved.lastBondInteraction;state.bondDecayDays=Number.isSafeInteger(saved.bondDecayDays)&&saved.bondDecayDays>=0?saved.bondDecayDays:0;decayBond(state,now);}
    state.gifts=Array.isArray(saved.gifts)?[...new Set(saved.gifts.filter(id=>gifts.some(g=>g.id===id)))]:[];
    state.photos=Array.isArray(saved.photos)?[...new Set(saved.photos.filter(id=>photos.some(photo=>photo.id===id)))]:[];
    state.pendingGift=state.gifts.includes(saved.pendingGift)?saved.pendingGift:null;
    state.giftFullSince=Number.isFinite(saved.giftFullSince)&&saved.giftFullSince>=0&&saved.giftFullSince<=now?saved.giftFullSince:null;
    if(state.bond<100)state.giftFullSince=null;
    if (Number.isFinite(saved.balance)) state.balance = Math.max(-100, Math.min(100, saved.balance));
    if (['none', 'bow', 'cap', 'glasses'].includes(saved.outfit)) state.outfit = saved.outfit;
    if (saved.view && Number.isFinite(saved.view.yaw) && Number.isFinite(saved.view.pitch)) state.view = {yaw: Math.max(-10000,Math.min(10000,saved.view.yaw)), pitch: Math.max(-.9,Math.min(.9,saved.view.pitch))};
    if (['2d','3d'].includes(saved.renderMode)) state.renderMode=saved.renderMode;
    if (['blue','green'].includes(saved.theme)) state.theme=saved.theme;
    state.quiet = saved.quiet === true;
    state.petTouches = Number.isSafeInteger(saved.petTouches) ? Math.max(0,Math.min(100000,saved.petTouches)) : 0;
    state.renameInvited = saved.renameInvited === true;
    const allowedInterests=['科技','人工智能','游戏','电影','音乐','读书','动物','旅行','美食','心理','历史','学习','运动','健康','摄影','动漫','艺术','自然','生活','职场','科学','天文','手工','时尚'];
    state.interests = Array.isArray(saved.interests) ? [...new Set(saved.interests.filter(x=>allowedInterests.includes(x)))].slice(0,allowedInterests.length) : [];
    state.interestDetails = typeof saved.interestDetails==='string' ? saved.interestDetails.slice(0,300) : '';
    state.topicExclusions = typeof saved.topicExclusions==='string' ? saved.topicExclusions.slice(0,300) : '';
    state.topicFeedback = Array.isArray(saved.topicFeedback) ? saved.topicFeedback.filter(f=>f && ['like','dislike'].includes(f.rating) && typeof f.url==='string' && typeof f.title==='string').slice(-50).map(f=>({url:f.url.slice(0,1000),title:f.title.slice(0,160),rating:f.rating})) : [];
    state.seenTopics = Array.isArray(saved.seenTopics) ? saved.seenTopics.filter(x=>typeof x==='string').slice(-100) : [];
    state.shareMinutes = [0,30,60,120,240].includes(saved.shareMinutes) ? saved.shareMinutes : state.quiet ? 0 : 60;
    state.waterMinutes = [0,30,60,90,120].includes(saved.waterMinutes) ? saved.waterMinutes : 0;
    state.lastWaterAt = Number.isFinite(saved.lastWaterAt) ? saved.lastWaterAt : now;
    state.lastHungerAt = Number.isFinite(saved.lastHungerAt) && saved.lastHungerAt <= now ? saved.lastHungerAt : 0;
    state.lastTiredAt = Number.isFinite(saved.lastTiredAt) && saved.lastTiredAt <= now ? saved.lastTiredAt : 0;
    state.memories = Array.isArray(saved.memories) ? saved.memories.filter(x => typeof x === 'string').slice(-12) : [];
    state.chatHistory = Array.isArray(saved.chatHistory) ? saved.chatHistory.filter(m => m && ['user','assistant'].includes(m.role) && typeof m.content === 'string').slice(-40).map(m => ({role:m.role,content:m.content.slice(0,4000)})) : [];
    state.lastSharedAt = Number.isFinite(saved.lastSharedAt) ? saved.lastSharedAt : now;
    const hours = Math.min(12, Math.max(0, (now - (Number.isFinite(saved.updatedAt) ? saved.updatedAt : now)) / 3600000));
    state.fullness = bound(state.fullness - hours * 3);
    state.energy = bound(state.energy + hours * 3);
    return state;
  }
  function act(state, action) {
    if (action === 'feed') {
      if (state.fullness > 85) return reply('full',['肚子已经满啦，先把饼干装进口袋吧。','嗝～已经吃饱了，留着下次再吃！','谢谢你，不过我现在一块也吃不下啦。','不能再吃啦，再吃就要变成肥嘟嘟了～','饼干先收起来，等我消消食再吃！']);
      state.fullness = bound(state.fullness + 16); state.balance = Math.min(100, state.balance + 14); state.bond = bound(state.bond + 2);
      if (state.fullness > 85) return reply('fedFull',['嗝～肚子变得圆鼓鼓啦！','吃饱饱啦，肚子都鼓起来了！','摸摸小肚子，今天的饼干真好吃。','圆滚滚的我，也要陪你一起玩！']);
      if (state.balance >= 28) return reply('round',['咔嚓！肚子又圆了一点点，陪我玩球消消食吧～','这块也好香！吃完我们一起活动一下吧。','饼干收下啦，等会儿陪我踢踢球好吗？']);
      return reply('feed',['咔嚓！这块饼干好香。等会儿陪我玩球好不好？','啊呜，谢谢你分我饼干！','咔嚓咔嚓，和你一起吃东西真开心。','好香呀，我会把这份心意吃掉！']);
    }
    if (action === 'play') {
      if (state.energy < 18) return reply('tired',['让我歇一会儿，睡醒再一起玩。','呼，有点累啦，先坐下来休息一下吧。','球先放在这里，等我恢复力气再陪你玩。','累嘟嘟了，好想休息一下呀。']);
      state.energy = bound(state.energy - 15); state.fullness = bound(state.fullness - 8); state.balance = Math.max(-100, state.balance - 10); state.bond = bound(state.bond + 3);
      return reply('play',['接住！和你一起玩，今天又多了一件开心的事。','看球！这次轮到你接啦。','再来一球，我准备好啦！','和你玩球真开心，嘿咻！']);
    }
    if (action === 'sleep') { state.energy = bound(state.energy + 20); return reply('sleep',['我眯一小会儿，你忙完再来找我。','让我偷偷打个盹，醒来继续陪你。','晚安……不对，是小憩一会儿。',`充充电，待会儿又是精神满满的${state.name}。`]); }
    state.bond = bound(state.bond + 1); return '我在呢。今天有什么新鲜事想跟我说？';
  }
  const api = { fresh, restore, act, decayBond, bondInteraction, gifts, updateGifts, photos, unlockPhotos, bondStage: state => state.bond >= 70 ? '亲密伙伴' : state.bond >= 30 ? '熟悉的朋友' : '初识', shouldRemindHunger: (state, now=Date.now()) => state.fullness<=20 && (!state.lastHungerAt || now-state.lastHungerAt>=2*60*60*1000), shouldRemindTired: (state, now=Date.now()) => state.energy<=20 && (!state.lastTiredAt || now-state.lastTiredAt>=2*60*60*1000), shape: state => state.balance >= 28 ? '圆润' : state.balance <= -35 ? '轻盈' : '标准' };
  if (typeof module !== 'undefined') module.exports = api; else root.PetModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
