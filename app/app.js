import { createPet3D } from './pet3d.js';
import { createPet2D } from './pet2d.js';
(async () => {
  const $ = id => document.getElementById(id);
  const desktop = window.desktop;
  let expanded = false, pet3d, roaming = false, dragging = false, turning = false, edgePeeking = false, clickTimer, skipClick = false;
  let pet2d, viewMode = '3d';
  const activePet = () => viewMode === '3d' ? pet3d : pet2d;
  function updateIdleMode() { activePet()?.setIdleEnabled(!expanded && !dragging && !turning); }
  function setExpanded(value) {
    if(document.body.classList.contains('has-suggestion')) {document.body.classList.remove('has-suggestion');desktop?.suggestion(false);}
    expanded = value;
    document.body.classList.toggle('compact', !expanded);
    $('pet').setAttribute('aria-expanded', String(expanded));
    desktop?.expand(expanded);
    desktop?.passthrough(false);
    activePet()?.walk(roaming && !expanded);
    if (expanded) activePet()?.act('idle');
    updateIdleMode();
  }
  function togglePanel() { setExpanded(!expanded); }
  $('collapse').onclick = () => setExpanded(false);
  $('reload-ui').onclick = async () => {
    if($('message')?.value.trim() && !confirm('输入框里还有未发送的消息，重启会清空这段文字。继续重启吗？'))return;
    if(!desktop){location.reload();return;}
    if(!desktop.restart){$('reload-ui').textContent='请退出重开';return;}
    $('reload-ui').disabled=true;
    try { state.updatedAt=Date.now();await desktop.save(state);await desktop.restart(); }
    catch { $('reload-ui').disabled=false;$('reload-ui').textContent='重启失败'; }
  };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setExpanded(false); });
  if (!desktop) document.body.classList.add('preview');
  let saved;
  try { saved = desktop ? await desktop.load() : JSON.parse(localStorage.getItem('kanshan-state')); } catch {}
  const state = PetModel.restore(saved);
  PetModel.unlockPhotos(state);
  $('bubble-text').textContent=state.name==='看山'?'我来串门啦，今天也一起好奇吧！':`我来啦，我是${state.name}！`;
  function setTheme(theme) {
    state.theme=theme; document.body.dataset.theme=theme;
    $('theme-blue').setAttribute('aria-pressed',String(theme==='blue'));
    $('theme-green').setAttribute('aria-pressed',String(theme==='green'));
  }
  setTheme(state.theme);
  $('theme-blue').onclick=()=>{setTheme('blue');save();};
  $('theme-green').onclick=()=>{setTheme('green');save();};
  const requestedMode = new URLSearchParams(location.search).get('mode');
  if (['2d','3d'].includes(requestedMode)) state.renderMode=requestedMode;
  pet2d=createPet2D($('pet')); window.pet2d=pet2d;
  try {
    pet3d = await createPet3D($('pet'));
    if(state.view) pet3d.setView(state.view);
    window.pet3d = pet3d;
    $('render-mode').textContent = '右键拖动 · 旋转视角';
  } catch (error) {
    console.warn('三维渲染不可用，保留动画模式', error);
    $('render-mode').textContent = '当前设备回退到动画模式';
  }
  function saveView(){if(pet3d){state.view=pet3d.getView();save();}}
  $('turn-left').onclick = () => {pet3d?.turn(-Math.PI / 4);saveView();};
  $('turn-right').onclick = () => {pet3d?.turn(Math.PI / 4);saveView();};
  $('turn-front').onclick = () => {pet3d?.resetView();saveView();};
  $('look-above').onclick = () => {pet3d?.tilt(.2);saveView();};
  $('look-below').onclick = () => {pet3d?.tilt(-.2);saveView();};
  let questions = [
    ['为什么猫总喜欢趴在键盘上？', '你说，它是喜欢暖和，还是想参与我们的工作？'],
    ['为什么吃饱了还能吃下甜点？', '刚吃完饼干，我又开始好奇这件事了。'],
    ['人为什么会走进房间后忘记要做什么？', '我刚走到这里，也差点忘了想跟你说什么。'],
    ['如果一天有二十五个小时，你会拿多出来的一小时做什么？', '我想先晒一会儿太阳，再陪你聊聊天。']
  ];
  let questionIndex = 0, moved = false, origin;
  let hotlistInfo=null, loadingHotlist=false, discoveryPool=[];
  async function loadHotlist(force=false){
    if(loadingHotlist)return;
    if(!force && hotlistInfo && !hotlistInfo.unavailable && Date.now()-hotlistInfo.updatedAt<30*60*1000)return;
    if(!desktop?.hotlist){$('hotlist-status').textContent='桌面版可每日获取知乎热榜 · 当前为备用问题';$('refresh-hotlist').disabled=true;return;}
    loadingHotlist=true;$('refresh-hotlist').disabled=true;$('hotlist-status').textContent='看山正在翻翻知乎热榜…';
    try{
      const result=await desktop.hotlist(force);
      if(result?.items?.length){
        const previous=questions[questionIndex]?.[2];
        questions=result.items.map(item=>[item.title,item.summary?'知乎摘要：'+item.summary:'点击下方按钮，和我聊聊这个话题，或去知乎看看大家的讨论。',item.url,item.heat,item.rank,false]);
        questionIndex=Math.max(0,questions.findIndex(q=>q[2]===previous));hotlistInfo=result;
        const time=new Date(result.updatedAt).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
        $('hotlist-status').textContent=`${result.stale||result.unavailable?'暂未更新 · 上次获取':'约 30 分钟更新 · 获取于'} ${time} · 热榜 ${result.items.length} 条`;
        $('hotlist-status').title='来源：'+result.source;
      }else $('hotlist-status').textContent='热榜暂时连不上，先聊聊备用问题吧';
      showQuestion();
    }catch{$('hotlist-status').textContent=hotlistInfo?'热榜暂时连不上，保留上次内容':'热榜暂时连不上，先聊聊备用问题吧';}
    finally{loadingHotlist=false;$('refresh-hotlist').disabled=false;}
  }
  const save = () => { state.updatedAt = Date.now(); if (desktop) desktop.save(state).catch(console.error); else { try { localStorage.setItem('kanshan-state', JSON.stringify(state)); } catch {} } };
  function switchMode(mode, persist = true) {
    if (mode === '3d' && !pet3d) { $('mode-note').textContent='当前设备暂时无法显示三维，先用原画 2D 陪你。'; return; }
    viewMode=mode; state.renderMode=mode; document.body.dataset.view=mode;
    pet3d?.setActive(mode==='3d'); pet2d.setActive(mode==='2d');
    $('mode-2d').setAttribute('aria-pressed',String(mode==='2d'));
    $('mode-3d').setAttribute('aria-pressed',String(mode==='3d'));
    $('mode-note').textContent=mode==='2d'?'官方原画动画 · 固定视角，支持拖动和互动':'右键拖动旋转 · 三维配饰与体型变化';
    $('view-controls').hidden=mode==='2d';
    $('wardrobe-note').textContent=mode==='2d'?'2D 保留原画造型，装扮会在切回 3D 后显示。':'三维配饰会跟随角色转身。';
    document.querySelectorAll('[data-outfit]').forEach(button => { button.disabled=mode==='2d'; });
    activePet()?.walk(roaming && !expanded); updateIdleMode(); render(); if(persist) save();
  }
  $('mode-2d').onclick=()=>switchMode('2d');
  $('mode-3d').onclick=()=>switchMode('3d');
  function render() {
    $('pet-name').textContent = state.name;
    $('interest-hint').textContent=`选择方向，还可以告诉${state.name}你喜欢或不想看的内容。`;
    $('shape').textContent = PetModel.shape(state) + (viewMode==='2d'?' · 养成记录':'体型') + (state.fullness>=85?' · 吃饱啦':'');
    for (const key of ['fullness', 'energy', 'bond']) $(key).value = state[key];
    const bondStage=PetModel.bondStage(state);$('bond-stage').textContent=bondStage;$('bond').title=`亲密度 ${Math.round(state.bond)} / 100 · ${bondStage}`;$('bond').setAttribute('aria-label',`亲密度 ${Math.round(state.bond)}，${bondStage}`);
    $('accessory').className = state.outfit;
    pet3d?.update(state);
    pet2d?.update(state);
    document.querySelectorAll('[data-outfit]').forEach(button => button.classList.toggle('selected', button.dataset.outfit === state.outfit));
    renderGifts();
    renderPhotos();
  }
  function renderPhotos(){
    $('photo-count').textContent=`${state.photos.length} / ${PetModel.photos.length}`;
    const list=$('photo-list');list.replaceChildren();
    for(const photo of PetModel.photos){
      const unlocked=state.photos.includes(photo.id), item=document.createElement('div');item.className='photo-item'+(unlocked?'':' locked');
      const picture=document.createElement('div');picture.className='photo-picture';if(unlocked)picture.dataset.photo=photo.id;else picture.textContent='🔒';
      const title=document.createElement('strong');title.textContent=unlocked?photo.title:'等待解锁';
      const note=document.createElement('span');note.textContent=unlocked?photo.note:`亲密度达到 ${photo.threshold} 解锁`;
      item.append(picture,title,note);list.append(item);
    }
  }
  let giftPage=0;
  function renderGifts(){
    $('gift-count').textContent=`${state.gifts.length} / ${PetModel.gifts.length}${state.pendingGift?' · 有新礼物':''}`;
    const list=$('gift-list');list.replaceChildren();
    const owned=PetModel.gifts.filter(gift=>state.gifts.includes(gift.id));const pages=Math.max(1,Math.ceil(owned.length/4));giftPage=Math.min(giftPage,pages-1);
    for(const gift of owned.slice(giftPage*4,giftPage*4+4)){const item=document.createElement('div');item.className='gift-item';const illustration=document.createElement('div');illustration.className='gift-illustration';illustration.dataset.gift=gift.id;illustration.setAttribute('aria-hidden','true');const title=document.createElement('strong');title.textContent=gift.name;const note=document.createElement('span');note.textContent=gift.note;item.append(illustration,title,note);list.append(item);}
    if(!owned.length){const empty=document.createElement('div');empty.className='gift-empty';empty.textContent='🎁 礼物盒还是空的';list.append(empty);}
    $('gift-pagination').hidden=pages<=1;$('gift-page').textContent=`${giftPage+1} / ${pages}`;$('gift-prev').disabled=giftPage===0;$('gift-next').disabled=giftPage===pages-1;
  }
  $('gift-prev').onclick=()=>{if(giftPage>0){giftPage--;renderGifts();}};
  $('gift-next').onclick=()=>{giftPage++;renderGifts();};
  $('gift-box').ontoggle=()=>{if($('gift-box').open&&state.pendingGift){state.pendingGift=null;renderGifts();save();}};
  function giftHeart(){const reaction=$('pet-reaction');reaction.classList.remove('show');void reaction.offsetWidth;reaction.classList.add('show');}
  let suggestedQuestionUrl=null, suggestedQuestion=null;
  function questionUrl(q){return q[2]||'https://www.zhihu.com/search?type=content&q='+encodeURIComponent(q[0]);}
  function openQuestionUrl(url){if(desktop)desktop.open(url);else window.open(url,'_blank','noopener,noreferrer');}
  $('bubble-question').onclick=()=>{
    if(!suggestedQuestion)return;
    const index=questions.findIndex(q=>topicKey(q[2])===topicKey(suggestedQuestion[2]));
    if(index>=0)questionIndex=index;else{questions.push(suggestedQuestion);questionIndex=questions.length-1;}
    setExpanded(true);selectFeature('hotlist');showQuestion();
    $('question-browser').open=true;
    setTimeout(()=>$('question').scrollIntoView({behavior:'smooth',block:'nearest'}),50);
  };
  $('bubble-dismiss').onclick=()=>say('好呀，等你想看时再一起聊。','idle');
  $('bubble-dislike').onclick=()=>{if(suggestedQuestion)recordFeedback({title:suggestedQuestion[0],url:suggestedQuestion[2]},'dislike');say('记住啦，下次换些别的话题。','idle');};
  let moodReplyTimer, reminderTimer;
  function say(text, animation = 'hello', question = null) {
    clearTimeout(moodReplyTimer);
    clearTimeout(reminderTimer);
    activePet()?.act(animation);
    $('bubble-text').textContent = text;
    $('rename-choice').hidden=true;
    $('hunger-choice').hidden=true;
    $('tired-choice').hidden=true;
    $('bubble').classList.toggle('topic-invite',Boolean(question));
    $('bubble-choice').hidden=text!=='要不要一起发现点新鲜事？';
    const moodPrompt=text==='今天心情怎么样呀，过得还开心嘛？';
    $('mood-choice').hidden=!moodPrompt;
    $('bubble').classList.toggle('mood-invite',moodPrompt);
    suggestedQuestion=question;
    suggestedQuestionUrl=question?questionUrl(question):null;
    $('topic-actions').hidden=!suggestedQuestionUrl;
    if(!question && document.body.classList.contains('has-suggestion')) {document.body.classList.remove('has-suggestion');desktop?.suggestion(false);}
    if(moodPrompt&&!expanded){document.body.classList.add('has-suggestion');desktop?.suggestion(true);}
  }
  function autoDismissReminder(text){clearTimeout(reminderTimer);reminderTimer=setTimeout(()=>{if(!expanded&&$('bubble-text').textContent===text&&document.body.classList.contains('has-suggestion')){document.body.classList.remove('has-suggestion');desktop?.suggestion(false);}},15000);}
  function moodReply(text){say(text,'idle');if(!expanded){document.body.classList.add('has-suggestion');desktop?.suggestion(true);moodReplyTimer=setTimeout(()=>{if(!expanded&&document.body.classList.contains('has-suggestion')){document.body.classList.remove('has-suggestion');desktop?.suggestion(false);}},8000);}}
  $('mood-happy').onclick=()=>moodReply('听你这么说，我也跟着开心啦！愿这份好心情陪你久一点。');
  $('mood-tired').onclick=()=>moodReply('辛苦啦，先歇一歇吧。我在这里陪着你，不着急。');
  $('mood-chat').onclick=()=>{setExpanded(true);selectFeature('chat');say('我在听呢，想说什么都可以慢慢说。','idle');setTimeout(()=>$('message').focus(),50);};
  $('bubble-yes').onclick=()=>{setExpanded(true);selectFeature('hotlist');$('bubble-choice').hidden=true;say('好呀，一起看看最近有什么新鲜事！');};
  $('bubble-no').onclick=()=>{say('好呀，那我安静陪着你。','idle');};
  $('rename-yes').onclick=()=>{setExpanded(true);$('settings').hidden=false;$('nickname').value=state.name;$('share-frequency').value=String(state.shareMinutes);$('water-frequency').value=String(state.waterMinutes||0);say('好呀，给我取个你喜欢的名字吧！');setTimeout(()=>{$('nickname').scrollIntoView({block:'center'});$('nickname').focus();},50);};
  $('rename-no').onclick=()=>{say('好呀，我继续叫'+state.name+'，以后想改再告诉我。','idle');};
  $('hunger-later').onclick=()=>say('好呀，我再等一会儿。','idle');
  $('hunger-feed').onclick=()=>{setExpanded(true);selectFeature('pet');say('好耶，饼干在哪里？');setTimeout(()=>document.querySelector('[data-action="feed"]')?.focus(),50);};
  $('tired-later').onclick=()=>say('好呀，我再陪你一会儿。','idle');
  $('tired-rest').onclick=()=>{setExpanded(true);selectFeature('pet');say('让我休息一下吧。');setTimeout(()=>document.querySelector('[data-action="sleep"]')?.focus(),50);};
  function showQuestion() {
    const q=questions[questionIndex];
    $('question-title').textContent=q[0];$('question-intro').textContent=q[1];
    $('question-tag').textContent=q[6]|| (q[2]?`${q[5]?'往期热榜':'知乎热榜 #'+q[4]}${q[3]?' · '+q[3]:''}`:'日常好奇 · 离线备用');
    $('open-question').textContent=q[2]?'去看看大家怎么说 ↗':'去知乎找答案 ↗';
    renderQuestionList();
  }
  function renderQuestionList(){
    const list=$('question-list'),position=list.scrollTop;
    const fragment=document.createDocumentFragment();
    questions.forEach((q,i)=>{
      if(q[5]||q[6])return;
      const row=document.createElement('button');row.type='button';row.className='question-row';row.dataset.questionIndex=String(i);row.setAttribute('aria-pressed',String(i===questionIndex));
      const rank=document.createElement('span');rank.className='question-rank';rank.textContent=q[5]?'存':q[4]||i+1;
      const content=document.createElement('span');content.className='question-row-content';
      const title=document.createElement('span');title.textContent=q[0];
      const meta=document.createElement('small');meta.textContent=q[6]||(q[5]?'往期问题 · 已保留':q[2]?(q[3]?'知乎热榜 · '+q[3]:'知乎热榜'):'日常好奇 · 备用问题');
      content.append(title);if(q[3]||q[5]||q[6]||!q[2])content.append(meta);row.append(rank,content);row.onclick=()=>{questionIndex=i;showQuestion();$('question').scrollIntoView({behavior:'smooth',block:'nearest'});};fragment.append(row);
    });
    list.replaceChildren(fragment);list.scrollTop=position;
    $('question-count').textContent=questions.filter(q=>!q[5]&&!q[6]).length+' 条';
  }
  const petGreetings = () => ['摸摸收到！今天也陪着你。','我在呢，有什么想和我分享的？','嘿嘿，再摸摸我的头吧！','你一来，我就开心了。','要不要一起发现点新鲜事？','今天心情怎么样呀，过得还开心嘛？','忙累了就休息一下，我陪你。','收到一个摸摸，也送你一份好心情。','我在这里，随时可以找我聊天。',`${state.name}收到你的摸摸啦！`, `今天也由${state.name}陪着你。`, `叫我${state.name}就好，我一直在这里。`, `${state.name}想和你一起发现新鲜事！`, `嘿嘿，${state.name}最喜欢和你待在一起。`, `今天的${state.name}也很高兴见到你！`, `${state.name}在听呢，慢慢说就好。`, `不着急，${state.name}陪你慢慢来。`, `${state.name}悄悄冒个泡：记得照顾好自己哦。`, `有什么有趣的事，也讲给${state.name}听听吧。`, `收到！${state.name}的好心情增加了一点点。`, `给你一个${state.name}式的打招呼！`, `${state.name}今天也有好多好奇的问题。`, `摸摸换摸摸，${state.name}把好心情送给你。`];
  const lastActionReplies={};
  function chooseActionReply(key,items){let index=Math.floor(Math.random()*items.length);if(items.length>1&&index===lastActionReplies[key])index=(index+1)%items.length;lastActionReplies[key]=index;return items[index];}
  let lastPetGreeting = -1;
  function interact(action) {
    const refused = (action === 'feed' && state.fullness > 85) || (action === 'play' && state.energy < 18);
    const returning=['pet','feed','play'].includes(action)&&PetModel.bondInteraction(state);
    let reply = PetModel.act(state, action);
    const unlockedPhotos=PetModel.unlockPhotos(state);
    if (action === 'pet') {
      const greetings=petGreetings();
      if(state.bond>=30)greetings.push(`和你越来越熟悉啦，${state.name}很喜欢这样的时光。`,'一看到你，我就知道今天又有人陪我啦。');
      if(state.bond>=70)greetings.push(`我们已经是亲密伙伴啦，${state.name}会一直陪着你。`,'和你待在一起的时光，我都悄悄珍藏着呢。');
      let next = Math.floor(Math.random() * (greetings.length - 1));
      if (next >= lastPetGreeting) next++;
      lastPetGreeting = next;
      reply = greetings[next];
      if(returning)reply='好久不见呀，看到你回来真开心。';
    }
    if(unlockedPhotos.length)reply+=`\n解锁了纪念插画「${unlockedPhotos[unlockedPhotos.length-1].title}」，去陪伴相册看看吧！`;
    if(action==='pet'){
      state.petTouches=(state.petTouches||0)+1;
      if(state.petTouches>=8 && !state.renameInvited){
        state.renameInvited=true;
        say('我们已经熟悉起来啦，要不要给我取个名字？','hello');
        $('rename-choice').hidden=false;
        if(!expanded && !document.body.classList.contains('has-suggestion')){document.body.classList.add('has-suggestion');desktop?.suggestion(true);}
      } else say(reply, refused ? 'nod' : action);
    } else say(reply, refused ? 'nod' : action);
    if (action === 'pet') { const reaction = $('pet-reaction'); reaction.classList.remove('show'); void reaction.offsetWidth; reaction.classList.add('show'); }
    PetModel.updateGifts(state);render(); save();
  }
  document.querySelectorAll('[data-action]').forEach(button => button.onclick = () => interact(button.dataset.action));
  let turnX = 0, turnY = 0;
  document.addEventListener('pointerdown', () => activePet()?.touch(), true);
  document.addEventListener('keydown', () => activePet()?.touch(), true);
  $('pet').oncontextmenu = e => e.preventDefault();
  $('pet').onpointerdown = e => {
    if (e.button === 2 && viewMode==='3d' && pet3d) { clearTimeout(clickTimer); turning = true; updateIdleMode(); turnX = e.clientX; turnY = e.clientY; $('pet').setPointerCapture(e.pointerId); return; }
    if (e.button !== 0) return;
    origin = { x: e.screenX, y: e.screenY, clientX: e.clientX, clientY: e.clientY }; moved = false; dragging = true;
    skipClick = false; updateIdleMode();
    $('pet').setPointerCapture(e.pointerId); desktop?.dragStart();
  };
  $('pet').onpointermove = e => { if (turning) { pet3d.turn((e.clientX - turnX) * .025); pet3d.tilt((e.clientY - turnY) * .015); turnX = e.clientX; turnY = e.clientY; return; } if (!dragging) return; if (Math.hypot(e.screenX - origin.x, e.screenY - origin.y) > 4) { moved = true; clearTimeout(clickTimer); } if (moved) desktop?.drag(); };
  function endDrag() { if (turning) { turning = false; saveView(); updateIdleMode(); return; } if (!dragging) return; dragging = false; desktop?.dragEnd(); skipClick = moved; updateIdleMode(); }
  $('pet').onpointerup = endDrag;
  $('pet').onpointercancel = () => { clearTimeout(clickTimer); skipClick = true; turning = false; dragging = false; desktop?.dragEnd(); updateIdleMode(); };
  $('pet').onclick = e => {
    if (skipClick) { skipClick = false; return; }
    clearTimeout(clickTimer);
    if (e.detail > 1) return;
    clickTimer = setTimeout(() => interact('pet'), 500);
  };
  $('pet').ondblclick = e => { e.preventDefault(); clearTimeout(clickTimer); if (!moved) togglePanel(); };
  $('pet').onkeydown = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); if(viewMode==='3d') pet3d?.turn(e.key === 'ArrowLeft' ? -.35 : .35); else pet2d.face(e.key==='ArrowLeft'?-1:1); } if (viewMode==='3d' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); pet3d?.tilt(e.key === 'ArrowUp' ? .2 : -.2); } if (e.key === 'Enter') { e.preventDefault(); togglePanel(); } if (e.key === ' ') { e.preventDefault(); interact('pet'); } };
  $('pet').addEventListener('keyup',e=>{if(viewMode==='3d' && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))saveView();});
  $('dress').onclick = () => { $('wardrobe').hidden = !$('wardrobe').hidden; $('motion-box').hidden = true; };
  $('motion-toggle').onclick = () => { $('motion-box').hidden = !$('motion-box').hidden; $('wardrobe').hidden = true; };
  document.querySelectorAll('[data-motion]').forEach(button => button.onclick = () => {
    const motion=button.textContent;
    say(chooseActionReply('motion',[`好呀，给你表演一个${motion}！`,`看好啦，这是我的${motion}！`,`收到！来一个${motion}～`,`这个动作我会，看我的${motion}！`]),button.dataset.motion);
  });
  document.querySelectorAll('[data-outfit]').forEach(button => button.onclick = () => { state.outfit = button.dataset.outfit; render(); save(); say(chooseActionReply('outfit',['今天就穿这一身，陪你去发现点新鲜事！','换好啦，你觉得怎么样？','新造型准备完毕，出发！','这一身不错吧？谢谢你帮我挑。']), 'idle'); });
  function selectFeature(name){
    for(const tab of ['pet','hotlist','chat']){
      $(tab+'-view').hidden=name!==tab;
      $('tab-'+tab).setAttribute('aria-selected',String(name===tab));
    }
    $('chat-credit').hidden=name!=='chat';
    if(name==='chat') $('chat-reply').scrollTop=$('chat-reply').scrollHeight;
  }
  $('tab-pet').onclick=()=>selectFeature('pet');
  $('tab-hotlist').onclick=()=>selectFeature('hotlist');
  $('tab-chat').onclick=()=>selectFeature('chat');
  const chatHistory=state.chatHistory || (state.chatHistory=[]);
  let chatTopic=null;
  function renderChatTopic(){
    $('chat-topic').hidden=!chatTopic;
    if(chatTopic){$('chat-topic-title').textContent=chatTopic.title;$('chat-topic-open').textContent=chatTopic.original?'打开知乎原文 ↗':'去知乎搜索 ↗';}
  }
  $('chat-topic-open').onclick=()=>{if(chatTopic)openQuestionUrl(chatTopic.url);};
  $('chat-topic-close').onclick=()=>{chatTopic=null;renderChatTopic();};
  function renderChat(){
    const log=$('chat-reply'); log.replaceChildren();
    for(const message of chatHistory){const row=document.createElement('div');row.className='chat-message '+message.role;const label=document.createElement('strong');label.textContent=message.role==='user'?'你':state.name;const content=document.createElement('span');content.textContent=message.content;row.append(label,content);log.append(row);}
    log.scrollTop=log.scrollHeight;
  }
  renderChat();
  $('clear-chat').onclick=()=>{if(chatHistory.length && confirm('确定清空本机保存的聊天记录吗？')){chatHistory.length=0;renderChat();save();}};
  $('discuss').onclick=()=>{
    selectFeature('chat');
    const input=$('message');
    if(input.disabled){$('chat-status').textContent=`${state.name}正在回答上一条消息，请稍后再试。`;return;}
    if(input.value.trim()){$('chat-status').textContent='输入框里还有未发送的消息，请先处理后再聊这题。';input.focus();return;}
    const q=questions[questionIndex];
    chatTopic={title:q[0],url:questionUrl(q),original:Boolean(q[2])};renderChatTopic();
    input.value='和我聊聊这个话题：'+q[0];
    $('chat').requestSubmit();
  };
  $('chat').onsubmit=async e=>{
    e.preventDefault(); const input=$('message'); const text=input.value.trim(); if(!text)return;
    if(!desktop?.chat){$('chat-status').textContent='AI 聊天请在桌面版使用。';return;}
    const button=$('chat').querySelector('button'); button.disabled=true; input.disabled=true;
    $('chat-status').textContent=`${state.name}正在想…`;
    const messages=[...chatHistory.slice(-8).map(m=>({role:m.role,content:m.content.slice(0,1000)})),{role:'user',content:text}];
    try {
      const result=await desktop.chat(messages,PetModel.bondStage(state));
      if(result?.text){chatHistory.push({role:'user',content:text},{role:'assistant',content:result.text});if(chatHistory.length>40)chatHistory.splice(0,chatHistory.length-40);renderChat();save();input.value='';$('chat-status').textContent='';}
      else $('chat-status').textContent=result?.error==='missing_key'?'未检测到密钥，请从配置密钥的 cmd 窗口启动桌宠。':result?.error==='auth'?'鉴权失败，请检查密钥和接口权限。':result?.error==='network'?'连接失败或请求超时，请检查网络后重试。':`知乎直答未返回有效回复${result?.status?'（HTTP '+result.status+'）':''}${result?.code?'，错误代码：'+result.code:''}。`;
    } catch {$('chat-status').textContent='暂时无法连接，请稍后重试。';}
    finally {button.disabled=false;input.disabled=false;}
  };
  $('settings-toggle').onclick = () => { $('settings').hidden = !$('settings').hidden; $('nickname').value = state.name; $('share-frequency').value=String(state.shareMinutes); $('water-frequency').value=String(state.waterMinutes||0); };
  $('settings').onsubmit = e => { e.preventDefault(); state.name = $('nickname').value.trim().slice(0, 12) || '看山'; const waterMinutes=Number($('water-frequency').value); if(waterMinutes!==(state.waterMinutes||0))state.lastWaterAt=Date.now(); state.waterMinutes=waterMinutes; state.shareMinutes=Number($('share-frequency').value); state.quiet=state.shareMinutes===0; state.lastSharedAt=Date.now(); render(); save(); $('settings').hidden = true; say(`偏好记好了，叫我${state.name}就好！`); };
  function pickQuestion(){
    if(questions.length>1)questionIndex=(questionIndex+1+Math.floor(Math.random()*(questions.length-1)))%questions.length;
    showQuestion();$('question-browser').open=true;
    const row=$('question-list').querySelector(`[data-question-index="${questionIndex}"]`);
    if(row){const list=$('question-list');list.scrollTop+=row.getBoundingClientRect().top-list.getBoundingClientRect().top-8;}
  }
  $('next-question').onclick = pickQuestion;
  const interests=['科技','人工智能','游戏','电影','音乐','读书','动物','旅行','美食','心理','历史','学习','运动','健康','摄影','动漫','艺术','自然','生活','职场','科学','天文','手工','时尚'];
  state.interests ||= [];
  state.topicFeedback ||= []; state.seenTopics ||= [];
  $('interest-details').value=state.interestDetails||'';
  $('topic-exclusions').value=state.topicExclusions||'';
  $('save-interests').onclick=()=>{state.interestDetails=$('interest-details').value.trim().slice(0,300);state.topicExclusions=$('topic-exclusions').value.trim().slice(0,300);discoveryPool=[];pendingDiscovery=[];shownDiscovery.clear();$('discover-results').replaceChildren();save();$('discover-status').textContent='偏好已保存，下次找话题时会参考。';};
  function topicKey(url){try{const u=new URL(url);return u.hostname.replace(/^www\./,'')+u.pathname.replace(/\/$/,'');}catch{return '';}}
  function recordFeedback(item,rating){
    const key=topicKey(item.url);state.topicFeedback=state.topicFeedback.filter(f=>topicKey(f.url)!==key);state.topicFeedback.push({url:item.url,title:item.title,rating});state.topicFeedback=state.topicFeedback.slice(-50);
    if(rating==='dislike')discoveryPool=discoveryPool.filter(q=>topicKey(q[2])!==key);save();
  }
  let interestPage=0;
  function renderInterests(){
    const list=$('interest-list');list.replaceChildren();
    for(const interest of interests.slice(interestPage*10,(interestPage+1)*10)){
    const button=document.createElement('button');button.type='button';button.textContent=interest;button.setAttribute('aria-pressed',String(state.interests.includes(interest)));
    button.onclick=()=>{const index=state.interests.indexOf(interest);if(index<0)state.interests.push(interest);else state.interests.splice(index,1);button.setAttribute('aria-pressed',String(index<0));discoveryPool=[];pendingDiscovery=[];shownDiscovery.clear();save();};
    list.append(button);
    }
    $('interest-page').textContent=`${interestPage+1} / ${Math.ceil(interests.length/10)}`;
    $('interest-prev').disabled=interestPage===0;$('interest-next').disabled=(interestPage+1)*10>=interests.length;
  }
  $('interest-prev').onclick=()=>{if(interestPage>0){interestPage--;renderInterests();}};
  $('interest-next').onclick=()=>{if((interestPage+1)*10<interests.length){interestPage++;renderInterests();}};
  renderInterests();
  let discoveryIndex=0;
  let queryVariation=0;
  const shownDiscovery=new Set();
  let pendingDiscovery=[];
  function nextDiscovery(){
    const blocked=new Set(state.topicFeedback.filter(f=>f.rating==='dislike').map(f=>topicKey(f.url)));
    while(pendingDiscovery.length){const entry=pendingDiscovery.shift(),key=topicKey(entry.item.url);if(!blocked.has(key)&&!shownDiscovery.has(key)){shownDiscovery.add(key);return entry;}}
    return null;
  }
  function discoveryCard(entry){
    const {item,interest}=entry;
    const card=document.createElement('div');card.className='discover-card';
    const label=document.createElement('span');label.className='discover-interest';label.textContent=interest+(Number.isFinite(item.votes)?' · '+item.votes.toLocaleString('zh-CN')+' 赞同':'');
    const row=document.createElement('button');row.type='button';row.className='discover-result';row.textContent=item.title.replace(/\s*[-–—－]\s*知乎\s*$/,'').trim()||item.title;row.onclick=()=>openQuestionUrl(item.url);
    const actions=document.createElement('div');actions.className='discover-feedback';
    const swap=document.createElement('button');swap.type='button';swap.textContent='换一个';swap.onclick=()=>{const next=nextDiscovery();if(next){card.replaceWith(discoveryCard(next));$('discover-status').textContent='';}else $('discover-status').textContent='暂时没有更多已找到的话题，点击“换一批话题”继续寻找。';};actions.append(swap);
    for(const [rating,text] of [['like','喜欢'],['dislike','不感兴趣']]){const control=document.createElement('button');control.type='button';control.textContent=text;control.onclick=()=>{recordFeedback(item,rating);if(rating==='dislike'){const next=nextDiscovery();if(next)card.replaceWith(discoveryCard(next));else card.remove();}else{control.textContent='已喜欢';control.disabled=true;}$('discover-status').textContent='记住啦，下次找话题时会参考你的反馈。';};actions.append(control);}
    card.append(label,row,actions);return card;
  }
  function showDiscoveryBatch(){
    const box=$('discover-results'),batch=[];let next;while(batch.length<3&&(next=nextDiscovery()))batch.push(next);
    box.replaceChildren(...batch.map(discoveryCard));return batch.length;
  }
  $('discover-now').onclick=async()=>{
    if(!state.interests.length){$('discover-status').textContent='先选择一个或多个感兴趣的方向吧。';return;}
    if(!desktop?.discover){$('discover-status').textContent='请在桌面版使用话题搜索。';return;}
    if(state.interestDetails!==$('interest-details').value.trim().slice(0,300)||state.topicExclusions!==$('topic-exclusions').value.trim().slice(0,300)){pendingDiscovery=[];discoveryPool=[];shownDiscovery.clear();}
    if(pendingDiscovery.length){if(showDiscoveryBatch()){$('discover-status').textContent='换了一批已找到的话题。';return;}}
    const selected=Array.from({length:Math.min(3,state.interests.length)},(_,i)=>state.interests[(discoveryIndex+i)%state.interests.length]);
    discoveryIndex=(discoveryIndex+selected.length)%state.interests.length;
    const button=$('discover-now');button.disabled=true;$('discover-status').textContent=`正在寻找${selected.map(x=>'「'+x+'」').join('、')}相关内容…`;
    try{
      state.interestDetails=$('interest-details').value.trim().slice(0,300);state.topicExclusions=$('topic-exclusions').value.trim().slice(0,300);save();
      const variant=queryVariation++;
      const results=await Promise.all(selected.map(async interest=>{try{return {interest,result:await desktop.discover({interest,preferences:state.interestDetails,exclusions:state.topicExclusions,feedback:state.topicFeedback.slice(-20),variant})};}catch{return {interest,result:{error:'network'}};}}));
      const successful=results.filter(x=>!x.result?.error);
      if(!successful.length){const result=results[0].result;$('discover-status').textContent=result.error==='missing_key'?'未检测到密钥，请从配置密钥的窗口启动。':`暂时找不到内容，请检查网络、权限或额度${result.status?'（HTTP '+result.status+'）':''}。`;return;}
      const seen=new Set(shownDiscovery);
      const groups=successful.map(({interest,result})=>({interest,ranked:result.ranked,query:result.query,items:(result.items||[]).filter(item=>!seen.has(topicKey(item.url)))}));
      const mixed=[];let more=true;while(more){more=false;for(const group of groups){while(group.items.length){const item=group.items.shift(),key=topicKey(item.url);if(seen.has(key))continue;seen.add(key);mixed.push({item,interest:group.interest,ranked:group.ranked,query:group.query});more=true;break;}}}
      $('discover-status').textContent=!mixed.length&&successful.some(x=>x.result.filteredUnavailable)?'筛选暂不可用，请稍后再试。':mixed.length?(successful.length<selected.length?'部分方向暂不可用。':successful.some(x=>!x.result.ranked)?'已显示知乎搜索结果。':''):'暂时没有更多没看过的内容，试试其他方向吧。';
      button.textContent='换一批话题';
      const added=mixed.filter(x=>x.ranked).map(({item,interest})=>[item.title,item.summary||'这个内容来自知乎搜索，我们可以一起聊聊。',item.url,'',0,false,'知乎搜索 · '+interest]);discoveryPool=[...discoveryPool,...added].slice(-50);
      pendingDiscovery=mixed;showDiscoveryBatch();
    }catch{$('discover-status').textContent='搜索暂时不可用，请稍后重试。';}finally{button.disabled=false;}
  };
  $('refresh-hotlist').onclick=()=>loadHotlist(true);
  $('open-question').onclick = () => openQuestionUrl(questionUrl(questions[questionIndex]));
  $('roam').onclick = () => { if (!desktop) { say('散步要在桌面版里体验哦，这里先陪你坐一会儿。'); return; } roaming = !roaming; desktop.roam(roaming); activePet()?.walk(roaming && !expanded); $('roam').textContent = '散步：' + (roaming ? '开' : '关'); };
  desktop?.onDirection(direction => { if(viewMode==='3d') { pet3d?.face(direction > 0 ? Math.PI / 2 : -Math.PI / 2); pet3d?.act('walk'); } else { pet2d.face(direction); pet2d.act('march'); } });
  desktop?.onEdgePeek(side=>{edgePeeking=Boolean(side);for(const direction of ['left','right','top','bottom'])document.body.classList.toggle('edge-peek-'+direction,side===direction);if(side){activePet()?.walk(false);if(viewMode==='3d')pet3d?.face(0);activePet()?.act('peek');}else activePet()?.walk(roaming&&!expanded);});
  $('hide').onclick = () => { if (desktop) desktop.hide(); else say('桌面版可以从这里藏进托盘，再从托盘叫我回来。'); };
  if (desktop) document.addEventListener('pointermove', e => desktop.passthrough(!dragging && !turning && !e.target.closest(expanded ? 'header,.scene,.panel' : '#pet,body.has-suggestion #bubble')));
  setInterval(() => {
    const tiredBeforeRecovery=PetModel.shouldRemindTired(state);
    PetModel.decayBond(state);
    const gift=PetModel.updateGifts(state);
    state.fullness = Math.max(0, state.fullness - 1); state.energy = Math.min(100, state.energy + 1); render(); save();
    if(gift&&!dragging&&!turning&&(!roaming||edgePeeking)){if(!expanded&&!document.body.classList.contains('has-suggestion')){const message=`我给你准备了一份礼物：${gift.icon} ${gift.name}！打开礼物收藏看看吧。`;say(message,'hop');document.body.classList.add('has-suggestion');desktop?.suggestion(true);giftHeart();autoDismissReminder(message);}else if(expanded){activePet()?.act('hop');giftHeart();}}
    if(PetModel.shouldRemindHunger(state) && !expanded && !dragging && !turning && (!roaming||edgePeeking) && !document.body.classList.contains('has-suggestion')){
      say('肚子咕咕叫了，我有点饿啦。','look');$('hunger-choice').hidden=false;
      document.body.classList.add('has-suggestion');desktop?.suggestion(true);state.lastHungerAt=Date.now();save();
    }
    if(tiredBeforeRecovery && !expanded && !dragging && !turning && (!roaming||edgePeeking) && !document.body.classList.contains('has-suggestion')){
      say('我有点累了，想眯一小会儿。','doze');$('tired-choice').hidden=false;
      document.body.classList.add('has-suggestion');desktop?.suggestion(true);state.lastTiredAt=Date.now();save();
    }
    if(state.waterMinutes && !expanded && !dragging && !turning && !document.body.classList.contains('has-suggestion') && Date.now()-(state.lastWaterAt||Date.now())>=state.waterMinutes*60000){
      const message='忙了一阵子啦，记得喝口水，休息一下哦。';say(message,'hello');
      document.body.classList.add('has-suggestion');desktop?.suggestion(true);
      autoDismissReminder(message);
      state.lastWaterAt=Date.now();save();
    }
    if (state.shareMinutes && !expanded && !dragging && !turning && !document.body.classList.contains('has-suggestion') && Date.now() - state.lastSharedAt >= state.shareMinutes * 60000) {
      const blocked=new Set(state.topicFeedback.filter(f=>f.rating==='dislike').map(f=>topicKey(f.url)));
      const available=(state.interests.length?discoveryPool:questions.filter(q=>q[2]&&!q[5]));
      const candidates=available.filter(q=>!blocked.has(topicKey(q[2]))&&!state.seenTopics.includes(topicKey(q[2])));
      const q=candidates[Math.floor(Math.random()*candidates.length)];
      if(q){state.seenTopics.push(topicKey(q[2]));state.seenTopics=state.seenTopics.slice(-100);say('发现一个有意思的话题\n'+q[0],'hello',q);document.body.classList.add('has-suggestion');desktop?.suggestion(true);state.lastSharedAt=Date.now();save();}
    }
  }, 60000);
  window.addEventListener('pagehide', save);
  switchMode(pet3d ? state.renderMode : '2d',false); showQuestion(); save();
  loadHotlist();setInterval(()=>loadHotlist(),60*1000);
  window.desktop?.onMode(mode => { if (mode==='2d'||mode==='3d') switchMode(mode); });
  if(sessionStorage.getItem('kanshan-reopen-panel')==='1'){sessionStorage.removeItem('kanshan-reopen-panel');setExpanded(true);}
  window.desktop?.ready();
})();
