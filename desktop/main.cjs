const { app, BrowserWindow, ipcMain, screen, shell, Tray, Menu, nativeImage } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const {createHotlist}=require('./hotlist.cjs');
const {discover}=require('./recommend.cjs');
const {edgePeek,snapDraggedToEdge}=require('./edge-peek.cjs');
const {createRemoteApi}=require('./remote-api.cjs');
const {apiUrl}=require('./service-config.cjs');
const remoteApi=createRemoteApi(process.env.KANSHAN_API_URL || apiUrl);
let hotlist;
ipcMain.handle('discover:search',async(event,request)=>{
  if(event.sender!==win?.webContents || !request || typeof request!=='object')return {error:'invalid'};
  if(remoteApi)return remoteApi.discover(request);
  return discover({interest:request.interest,preferences:request.preferences,exclusions:request.exclusions,feedback:request.feedback,variant:request.variant,secret:process.env.ZHIHU_ACCESS_SECRET});
});
ipcMain.handle('hotlist:load',(event,force)=>{
  if(event.sender!==win?.webContents)return null;
  if(remoteApi)return remoteApi.hotlist();
  hotlist ||= createHotlist({file:path.join(app.getPath('userData'),'zhihu-hotlist.json')});
  return hotlist.load(force===true);
});
ipcMain.handle('app:restart', event => {
  if(event.sender!==win?.webContents)return false;
  app.relaunch();
  app.exit(0);
  return true;
});
let chatBusy=false;
ipcMain.handle('chat:send', async (event, messages, bondStage) => {
  if(event.sender!==win?.webContents || chatBusy) return {error:'busy'};
  if(remoteApi){chatBusy=true;try{return await remoteApi.chat(messages,bondStage);}finally{chatBusy=false;}}
  const secret=process.env.ZHIHU_ACCESS_SECRET;
  if(!secret) return {error:'missing_key'};
  if(!Array.isArray(messages) || messages.length<1 || messages.length>10 || messages.some(m=>!m || !['user','assistant'].includes(m.role) || typeof m.content!=='string' || m.content.length>1000) || messages[messages.length-1].role!=='user') return {error:'invalid'};
  chatBusy=true;
  try {
    const response=await fetch('https://developer.zhihu.com/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+secret,'X-Request-Timestamp':String(Math.floor(Date.now()/1000)),'Content-Type':'application/json'},body:JSON.stringify({model:'zhida-fast-1p5',messages:[{role:'system',content:'你是刘看山桌面伙伴，亲切自然地陪用户聊天和探索问题。默认简洁回应，通常用两三句话、约100字以内，先直接回应用户最关心的内容；避免长篇铺垫、罗列和重复。用户明确要求详细解释或问题确实需要更多信息时，可以适当展开，保证回答完整。不要为了简短省略关键事实，也不要每次都反问。'},...messages],stream:false}),signal:AbortSignal.timeout(45000),redirect:'error'});
    if(!response.ok) return {error:response.status===401||response.status===403?'auth':'request',status:response.status};
    const data=await response.json(); const content=data.choices?.[0]?.message?.content;
    if(typeof content!=='string'||!content.trim()) return {error:'request',status:response.status,code:typeof data.error?.code==='string'?data.error.code.slice(0,80):undefined};
    return {text:content.trim().slice(0,4000)};
  } catch {return {error:'network'};} finally {chatBusy=false;}
});
let win, tray, roaming = false, dragOrigin, expanded = false, suggestionVisible=false, edgeActive=false, edgeReturn=null, lastEdgePeek=0, returnToEdge=null, compactAnchor=null, suggestionAnchor=null;
function moveWindow(x,y){
  const area=screen.getDisplayNearestPoint({x:Math.round(x),y:Math.round(y)}).workArea;
  const width=expanded||suggestionVisible?410:210;
  const height=expanded?Math.min(760,area.height):suggestionVisible?300:220;
  win.setBounds({x:Math.round(x),y:Math.round(y),width,height});
}
function traceEdge(action,extra={}){
  const file=process.env.KANSHAN_EDGE_DEBUG;
  if(!file||!win||win.isDestroyed())return;
  try{const bounds=win.getBounds(),area=screen.getDisplayMatching(bounds).workArea;fs.appendFileSync(file,JSON.stringify({action,bounds,area,expanded,suggestionVisible,edgeActive,...extra})+'\n');}catch{}
}
function stopEdgePeek(){
  if(!edgeActive)return;
  edgeActive=false;
  if(win&&!win.isDestroyed()){moveWindow(edgeReturn.x,edgeReturn.y);win.webContents.send('pet:edge-peek',null);}
  traceEdge('stop-peek');
  edgeReturn=null;
}
function tryEdgePeek(force=false){
  if(!win||win.isDestroyed()||expanded||suggestionVisible||dragOrigin||edgeActive||(!force&&Date.now()-lastEdgePeek<8000))return;
  const bounds=win.getBounds(),area=screen.getDisplayMatching(bounds).workArea,peek=edgePeek(bounds,area);
  if(!peek)return;
  lastEdgePeek=Date.now();edgeReturn={x:peek.returnX,y:peek.returnY};edgeActive=true;
  win.webContents.send('pet:edge-peek',peek.side);
  moveWindow(peek.hiddenX,peek.hiddenY);
  traceEdge('start-peek',{side:peek.side});
}
const requestedMode=process.argv.includes('--2d')?'2d':process.argv.includes('--3d')?'3d':null;
const primaryInstance=app.requestSingleInstanceLock();
let rendererReady=false, pendingMode=null;
if (!primaryInstance) app.quit();
app.on('second-instance', (_, argv) => {
  pendingMode=argv.includes('--2d')?'2d':argv.includes('--3d')?'3d':null;
  if (win) { win.show(); win.focus(); }
  if (rendererReady && pendingMode) { win.webContents.send('pet:mode',pendingMode); pendingMode=null; }
});
ipcMain.on('pet:ready', event => {
  if (event.sender !== win?.webContents) return;
  rendererReady=true;
  traceEdge('ready');
  if (pendingMode) { win.webContents.send('pet:mode',pendingMode); pendingMode=null; }
});
const statePath = () => path.join(app.getPath('userData'), 'companion.json');
function readState() { try { return JSON.parse(fs.readFileSync(statePath(), 'utf8')); } catch { return null; } }
function clampPosition(x, y) {
  const area = screen.getDisplayNearestPoint({ x: Math.round(x), y: Math.round(y) }).workArea;
  const [w, h] = win.getSize();
  return [Math.round(Math.max(area.x, Math.min(x, area.x + area.width - w))), Math.round(Math.max(area.y, Math.min(y, area.y + area.height - h)))];
}
if (primaryInstance) app.whenReady().then(() => {
  const area = screen.getPrimaryDisplay().workArea;
  win = new BrowserWindow({ width: 210, height: 220, x: area.x + area.width - 230, y: area.y + Math.max(0, area.height - 240), transparent: true, frame: false, resizable: false, alwaysOnTop: true, skipTaskbar: true, webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  win.loadFile(path.join(__dirname, '../app/index.html'),requestedMode?{query:{mode:requestedMode}}:{});
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, '../assets/tray.png')));
  tray.setToolTip('看山串门');
  tray.setContextMenu(Menu.buildFromTemplate([{ label: '显示看山', click: () => win.show() }, { label: '隐藏看山', click: () => win.hide() }, { label: '退出', click: () => app.quit() }]));
  tray.on('double-click', () => win.show());
  setInterval(() => {
    if (!roaming || expanded || dragOrigin || edgeActive || suggestionVisible || !win.isVisible()) return;
    const [x, y] = win.getPosition();
    const next = clampPosition(x + (Math.random() > .5 ? 26 : -26), y);
    moveWindow(...next);
    if (next[0] !== x) win.webContents.send('pet:direction', Math.sign(next[0] - x));
    tryEdgePeek();
  }, 2500);
});
ipcMain.handle('state:load', () => readState());
ipcMain.handle('state:save', (_, state) => {
  if (!state || typeof state !== 'object' || JSON.stringify(state).length > 100000) return false;
  const temporary = statePath() + '.tmp';
  fs.writeFileSync(temporary, JSON.stringify(state), 'utf8'); fs.renameSync(temporary, statePath()); return true;
});
ipcMain.on('pet:drag-start', () => { returnToEdge=null;dragOrigin = { cursor: screen.getCursorScreenPoint(), position: win.getPosition(), moved:false,wasPeeking:edgeActive };traceEdge('drag-start',{cursor:dragOrigin.cursor}); });
ipcMain.on('pet:drag', () => {
  if (!dragOrigin) return;
  if(edgeActive)stopEdgePeek();
  dragOrigin.moved=true;
  const cursor = screen.getCursorScreenPoint();
  moveWindow(...clampPosition(dragOrigin.position[0] + cursor.x - dragOrigin.cursor.x, dragOrigin.position[1] + cursor.y - dragOrigin.cursor.y));
});
ipcMain.on('pet:drag-end', () => { if(!dragOrigin)return;const {moved,position,wasPeeking}=dragOrigin;const cursor=screen.getCursorScreenPoint();let snapped=null;if(moved&&!expanded&&!suggestionVisible){const bounds=win.getBounds(),area=screen.getDisplayMatching(bounds).workArea;snapped=snapDraggedToEdge(bounds,area,cursor);if(snapped)moveWindow(snapped.x,snapped.y);}if(moved){const [x,y]=win.getPosition(),dx=x-position[0],dy=y-position[1];if(expanded&&compactAnchor){compactAnchor.x+=dx;compactAnchor.y+=dy;}if(suggestionVisible&&suggestionAnchor){suggestionAnchor.x+=dx;suggestionAnchor.y+=dy;}}dragOrigin = null;traceEdge('drag-end',{cursor,moved,wasPeeking,snapped});if(moved)tryEdgePeek(true);else if(wasPeeking)stopEdgePeek(); });
ipcMain.on('pet:suggestion', (event, value) => {
  if(event.sender!==win?.webContents || expanded) return;
  if(Boolean(value)===suggestionVisible)return;
  if(value&&edgeActive)returnToEdge={...edgeReturn};
  stopEdgePeek();suggestionVisible=Boolean(value);
  const bounds=win.getBounds(), area=screen.getDisplayMatching(bounds).workArea;
  if(value)suggestionAnchor={x:bounds.x,y:bounds.y};
  const width=value?410:210, height=value?300:220;
  const x=value?bounds.x-100:(suggestionAnchor?.x??bounds.x+100), y=value?bounds.y-80:(suggestionAnchor?.y??bounds.y+80);
  win.setBounds({x:Math.round(Math.max(area.x,Math.min(x,area.x+area.width-width))),y:Math.round(Math.max(area.y,Math.min(y,area.y+area.height-height))),width,height});
  traceEdge(value?'suggestion-open':'suggestion-close');
  if(!value)suggestionAnchor=null;
  if(!value&&returnToEdge){const saved=returnToEdge;returnToEdge=null;setTimeout(()=>{if(!expanded&&!suggestionVisible&&!dragOrigin&&win&&!win.isDestroyed()){moveWindow(saved.x,saved.y);tryEdgePeek(true);}},150);}
});
ipcMain.on('pet:expand', (_, value) => {
  const next = Boolean(value);
  if (next === expanded) return;
  stopEdgePeek();suggestionVisible=false;returnToEdge=null;
  const bounds = win.getBounds();
  if(next)compactAnchor={x:bounds.x,y:bounds.y};
  const area = !next&&compactAnchor?screen.getDisplayNearestPoint({x:Math.round(compactAnchor.x),y:Math.round(compactAnchor.y)}).workArea:screen.getDisplayMatching(bounds).workArea;
  const width = next ? 410 : 210;
  const height = next ? Math.min(760, area.height) : 220;
  const x = next?bounds.x-100:(compactAnchor?.x??bounds.x+100);
  const y = next?bounds.y-115:(compactAnchor?.y??bounds.y+115);
  win.setIgnoreMouseEvents(false);
  win.setBounds({ x: Math.round(Math.max(area.x, Math.min(x, area.x + area.width - width))), y: Math.round(Math.max(area.y, Math.min(y, area.y + area.height - height))), width, height });
  expanded = next;
  traceEdge(next?'expand':'collapse');
  if(!next)compactAnchor=null;
});
ipcMain.on('pet:roam', (_, value) => { roaming = Boolean(value); });
ipcMain.on('pet:passthrough', (_, value) => win.setIgnoreMouseEvents(Boolean(value), { forward: true }));
ipcMain.on('pet:hide', () => win.hide());
ipcMain.handle('link:open', (_, value) => {
  try { const url = new URL(value); if (url.protocol === 'https:' && ['www.zhihu.com', 'zhihu.com','zhuanlan.zhihu.com'].includes(url.hostname)) return shell.openExternal(url.href); } catch {}
  return false;
});
app.on('window-all-closed', () => app.quit());
