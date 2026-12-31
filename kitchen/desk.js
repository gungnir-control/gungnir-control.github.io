'use strict';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const conf=window.kitchenConfig||{};
let worker=null,rendering=null,renderer=null,connecting=false,active=false,slow=false,lastMode=1,shift=false,rot=0;
let stats=null,lastFrame=0,seenCam=-1;
let demo='';
let cn=localeSwitch.chinese;
const tr=(a,b)=>cn?b:a;
const state={cam:0,mode:5,left:true,right:false,pause:false,align:0};
const held=new Set(),axes=[[0,0],[0,0]],pads=[$('#pad0'),$('#pad1')],files=['front','left','right'];
const names=()=>cn?['右腕','左腕','右踝','左踝']:['R wrist','L wrist','R ankle','L ankle'];
const keys=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyQ','KeyE','KeyZ','KeyX','KeyR','KeyF','KeyM','KeyC','KeyG','KeyV','Space','Digit1','Digit2','Digit3','Digit4','Digit5','ShiftLeft','ShiftRight'];
const dataLang=all('[data-cn]').map(n=>[n,n.textContent]);
$('#paper').hidden=!conf.paper;

function updateTelemetry(m){
 $('#tele').textContent=m.height.toFixed(2)+' m　·　'+(m.hz>0?(m.hz/50).toFixed(2)+'×':'…')+'　·　'+(m.mode===5?'M':names()[m.mode-1]);
}
function translate(){
 localeSwitch.render(cn);
 if(conf.paper){
   const url=new URL(conf.paper,location.href);
   if(cn)url.searchParams.set('lang','zh');
   $('#paper').href=url.href;
 }
 for(const [el,en] of dataLang)el.textContent=cn?el.dataset.cn:en;
 if(stats)updateTelemetry(stats);
 if(currentNotice.length===2)notice(...currentNotice);
 render()
}
function setMode(n){
 manual();
 if(n!==5)lastMode=n;
 clearInput();state.mode=n;state.align=0;render();send()
}
function toggle(){setMode(state.mode===5?lastMode:5)}
function render(){
 $('#manual').hidden=!demo;
 $('#drawer').hidden=$('#shaker').hidden=!!demo;
 const walk=state.mode===5,hand=state.mode<=2;
 document.body.classList.toggle('live',active);
 $('#start span').textContent=active||connecting?tr('Stop','停止'):tr('Start control','开始操控');
 $('#status').textContent=connecting?tr('Starting…','启动中'):active?(state.pause?tr('Paused','已暂停'):tr('Running','运行中')):tr('Preview','预览');
 $('#spawn').disabled=active||connecting;
 $('#stamp').textContent=active?(state.pause?'PAUSE':seenCam!==state.cam?'…':'LIVE'):connecting?'…':tr('PREVIEW','预览');
 $('#pause').disabled=$('#reset').disabled=!active;
 $('#pauseIcon').setAttribute('d',state.pause?'M7 4 20 12 7 20Z':'M8 5v14m8-14v14');
 $('#cameraName').textContent=['D435','L · DEX','R · DEX'][state.cam];
 for(const el of all('[data-cam]'))el.classList.toggle('selected',+el.dataset.cam===state.cam);
 $('#walk').classList.toggle('selected',walk);$('#reach').classList.toggle('selected',!walk);
 $('#align').hidden=walk;
 $('#focus').replaceChildren();
 if(walk)$('#focus').textContent=tr('Control the base','控制行走方向和速度');
 else names().forEach((name,i)=>{const b=document.createElement('button');b.textContent=name;b.onclick=()=>setMode(i+1);b.classList.toggle('selected',state.mode===i+1);$('#focus').append(b)});
 $('#axis0').textContent=walk?tr('Move','移动'):tr('Move XY','平移 XY');
 $('#axis1').textContent=walk?tr('Turn & height','转向与高度'):hand?tr('Roll & lift','滚转与升降'):tr('Lift','升降');
 $('#hint1').textContent=walk||hand?'Q E  /  R X':'R X';
 $('#turntext').textContent=walk?tr('Turn','转向'):hand?tr('Wrist yaw','腕部偏航'):tr('Height','高度');
 $('#slow').setAttribute('aria-pressed',slow);
 for(const [id,val,label] of [['#gl',state.left,tr('Left','左爪')],['#gr',state.right,tr('Right','右爪')]]){
  $(id).setAttribute('aria-pressed',val);$(id+' span').textContent=label+' · '+(val?tr('Closed','闭合'):tr('Open','张开'))
 }
 $('#hint').textContent=active?tr('M switches modes. Use 1–4 to select a wrist or ankle. Space pauses the simulation.','M 切换模式，1–4 选择腕或踝，空格暂停仿真。'):tr('Runs locally in your browser. The first start downloads about 68 MB.','仿真在浏览器内运行。首次启动需下载约 68 MB，点击键盘图标查看快捷键。');
 if(demo)$('#hint').textContent=tr('Live task · Move a stick to take control. V switches cameras.','在线仿真任务 · 操作摇杆即可接管。按 V 切换相机。')
}
let currentNotice=[];
function notice(...message){
 currentNotice=message;
 $('#notice').hidden=!message[0];
 $('#notice').textContent=message.length===2?tr(...message):message[0]||'';
}
function camera(cam){
 state.cam=cam;
 if(active&&stats&&renderer){renderer(stats,stats.data,cam);seenCam=cam}if(!active)$('#feed').src='./'+files[cam]+'.webp';
 render();send()
}
function clearInput(){
 held.clear();shift=false;rot=0;
 for(let i=0;i<2;i++){axes[i]=[0,0];stick(i,0,0)}
}
function stick(i,x,y){
 const el=pads[i],k=el.clientWidth*.22;el.style.setProperty('--x',k*x+'px');el.style.setProperty('--y',-k*y+'px')
}
function command(){
 const down=(...s)=>+s.some(k=>held.has(k)), walk=state.mode===5;
 const h=shift||down('ShiftLeft','ShiftRight'),gain=slow?.35:1;
 let x=axes[0][0]+down('KeyD')-down('KeyA'),y=axes[0][1]+down('KeyW')-down('KeyS');
 const hor=down('ArrowRight')-down('ArrowLeft'),ver=down('ArrowUp')-down('ArrowDown');
 if(!h){x+=hor;y+=ver}
 const z=axes[1][1]+down('KeyR')-down('KeyX')+(h?ver:0);
 const qe=down('KeyE')-down('KeyQ');
 let r=axes[1][0]+(h?0:qe),yaw=rot+(h?hor+qe:0);
 if(walk)r+=yaw;
 let key='-';
 if(!walk&&state.mode<3){
  if(Math.abs(yaw)>.18)key=yaw>0?'E':'Q';
  else if(Math.abs(r)>.18)key=r>0?'e':'q'
 }
 const len=Math.max(1,Math.hypot(x,y)),clip=v=>Math.min(1,Math.max(-1,v));
 x/=len;y/=len;
 if(!demo){stick(0,x,y);stick(1,clip(r),clip(z))}
 return {...state,x:x*gain*(walk?.45:.55),y:y*gain*(walk?.65:.55),z:clip(z+(!walk&&state.mode>=3?rot:0))*gain*.5,r:clip(r)*gain*.87,key,slow}
}
function send(){
 const m=command();
 if(worker){worker.postMessage({type:'input',value:m});state.align=0}
}
function inputWarn(){if(!active&&!connecting)notice('Preview only. Start control to move G1.','当前为预览，请先启动实时操控。')}
function pause(on){if(!active)return;clearInput();state.pause=on;on?notice('Paused · Space to resume','已暂停 · 空格继续'):notice();render();send()}
function lost(){clearInput();if(active)pause(true);else send()}
window.addEventListener('blur',lost);
document.addEventListener('visibilitychange',()=>{if(document.hidden)lost()});
function grip(side){manual();state[side]=!state[side];inputWarn();render();send()}
function align(){manual();if(state.mode!==5){state.align=1;send()}}
function key(e){
 if($('#box').open||!keys.includes(e.code)||e.metaKey||e.altKey||e.ctrlKey)return;
 if(e.target.tagName==='SELECT'&&['Space','ArrowUp','ArrowDown'].includes(e.code))return;
 e.preventDefault();shift=e.shiftKey;
 if(e.type==='keyup'){held.delete(e.code);send();return}
 if(e.repeat)return;
 const a=e.code;held.add(a);
 if(!['Space','KeyV','ShiftLeft','ShiftRight'].includes(a))manual();
 if(a==='KeyM')toggle();
 else if(a.startsWith('Digit'))setMode(+a.slice(-1));
 else if(a==='KeyC')setMode(state.mode===5?1:state.mode%4+1);
 else if(a==='KeyF')align();
 else if(a==='KeyZ'||a==='KeyG')grip(a==='KeyZ'?'left':'right');
 else if(a==='KeyV')camera((state.cam+1)%3);
 else if(a==='Space')pause(!state.pause);
 else inputWarn();
 send()
}
window.addEventListener('keydown',key);window.addEventListener('keyup',key);
function pointer(el,move,end){
 let ptr=null;
 el.onpointerdown=e=>{if(ptr!==null||e.button!==0)return;e.preventDefault();manual();ptr=e.pointerId;el.setPointerCapture(ptr);inputWarn();move(e);send()};
 el.onpointermove=e=>{if(e.pointerId===ptr){move(e);send()}};
 el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{if(e.pointerId===ptr){ptr=null;end();send()}}
}
pads.forEach((el,i)=>pointer(el,e=>{
 const b=el.getBoundingClientRect(),x=(e.clientX-b.left-b.width*.5)/(b.width*.34),y=(b.top+b.height*.5-e.clientY)/(b.height*.34);
 const d=Math.max(1,Math.hypot(x,y));axes[i]=[x/d,y/d]
},()=>axes[i]=[0,0]));
all('.step').forEach(el=>pointer(el,()=>rot=Number(el.dataset.dir),()=>rot=0));

function finish(note=''){
 demo='';
 worker?.terminate();worker=null;active=connecting=state.pause=false;stats=null;seenCam=-1;
 $('#world').hidden=true;$('#feed').hidden=false;$('#progress')?.remove();
 clearInput();camera(state.cam);notice(note);$('#tele').textContent='RoboCasa9　·　MuJoCo'
}
async function connect(task=''){
 if(worker)finish();
 demo=task;
 connecting=true;state.pause=false;state.align=0;clearInput();render();
 notice('Loading MuJoCo, kitchen and policy…','正在加载 MuJoCo、厨房和控制策略…');
 const bar=document.createElement('div');bar.id='progress';$('#monitor').append(bar);
 let w;
 const fail=e=>{
  if(worker!==w)return;
  console.error(e);
  finish(tr('Unable to start. Use a modern WebGL 2 browser over HTTP or HTTPS. ','启动失败。请通过 HTTP 或 HTTPS 使用支持 WebGL 2 的浏览器。')+(e.message||e))
 };
 try{
  w=worker=new Worker('./worker.mjs',{type:'module'});
  w.onerror=fail;
  if(!rendering)rendering=import('./camera.mjs').then(module=>module.camera($('#world'))).catch(e=>{rendering=null;throw e});
  rendering.catch(fail);
  w.onmessage=async({data:m})=>{
   if(w!==worker)return;
   if(m.type==='complete'){state.right=false;manual();notice('Task inputs finished · Manual control','预设输入结束 · 已切换到手动控制');return}
   if(m.type==='error'){fail(m.reason);return}
   if(m.type!=='state')return;
   try{
    renderer=await rendering;
    if(w!==worker)return;
    renderer(m,m.data,state.cam);
    stats=m;seenCam=state.cam;
    if(!active){active=true;connecting=false;state.pause=document.hidden||$('#box').open;send();$('#progress')?.remove();$('#world').hidden=false;$('#feed').hidden=true;notice();render()}
    if(demo&&m.demo){
     if(m.right!==state.right){state.right=m.right;render()}
     const [x,y,key,z]=m.stick;
     stick(0,x*1.8,y*1.8);stick(1,key==='-'?0:key.toLowerCase()==='e'?1:-1,z*1.8)
    }
    $('#stamp').textContent=state.pause?'PAUSE':'LIVE';
    updateTelemetry(m);
    lastFrame=performance.now();
    if(m.fall&&!state.pause){pause(true);notice('G1 lost balance. Press reset.','G1 失去平衡，请点击重置。')}
    requestAnimationFrame(()=>{if(w===worker)w.postMessage({type:'ack'})})
   }catch(e){fail(e)}
  };
  send();w.postMessage({type:'start',station:$('#spawn').selectedIndex,demo})
 }catch(e){fail(e)}
}
function dialog(id){
 if(active)pause(true);
 $('#box').classList.toggle('wide',id==='movie');
 for(const other of ['guide','movie'])$('#'+other).hidden=other!==id;
 $('#title').textContent=id==='guide'?tr('Controls','操作说明'):tr('Recorded tasks','操作录像');
 $('#guide').replaceChildren();
 for(const str of (cn?['M 切换行走与末端模式。1 右腕，2 左腕，3 右踝，4 左踝，5 行走。C 轮换末端，F 重新对齐。','WASD 或方向键控制平移。R / X 或 Shift + 上下控制高度。','Q / E 控制行走转向或腕部滚转。Shift + Q / E 控制腕部偏航。Z 切换左爪，G 切换右爪。','V 切换机载相机，空格暂停。窗口失焦会暂停。速度倍率为实际控制频率除以 50。']:['M toggles walk and endpoint modes. Select 1 / 2 for wrists, 3 / 4 for ankles or 5 for walk. C cycles endpoints. F realigns.','WASD or arrows move horizontally. R / X or Shift + up/down raises or lowers the target.','Q / E turns or rolls the wrist. Shift + Q / E adjusts wrist yaw. Z and G toggle the left and right grippers.','V cycles cameras. Space pauses. Switching away pauses automatically. Speed shows actual control rate divided by 50 Hz.'])){
  const p=document.createElement('p');p.textContent=str;$('#guide').append(p)
 }
 $('#box').showModal();if(id==='movie')$('#movie').play().catch(()=>{})
}
$('#box').onclose=()=>$('#movie').pause();$('.x').onclick=()=>$('#box').close();
$('#watch').onclick=()=>dialog('movie');$('#setup').onclick=()=>dialog('guide');$('#help').onclick=()=>dialog('guide');
$('#start').onclick=()=>active||connecting?finish():connect();
function manual(){
 if(!demo)return;
 demo='';worker?.postMessage({type:'manual'});stick(0,0,0);stick(1,0,0);render()
}
function task(id){
 if(connecting)finish();
 clearInput();$('#spawn').selectedIndex=id==='fdD3'?1:2;
 Object.assign(state,{mode:1,cam:0,pause:false,left:true,right:false,align:0});
 demo=id;lastMode=1;
 if(active){
  render();notice();send();lastFrame=performance.now();
  worker.postMessage({type:'reset',station:$('#spawn').selectedIndex,demo})
 }else connect(id)
}
$('#manual').onclick=()=>{manual();send()};
$('#drawer').onclick=()=>task('fdD3');
$('#shaker').onclick=()=>task('fpB1');
$('#reset').onclick=()=>{
 if(!worker)return;
 state.left=true;state.right=false;state.pause=false;setMode(5);camera(0);lastFrame=performance.now();
 notice();worker.postMessage({type:'reset',station:$('#spawn').selectedIndex})
};
$('#walk').onclick=()=>setMode(5);$('#reach').onclick=()=>setMode(lastMode);
$('#align').onclick=align;$('#slow').onclick=()=>{slow=!slow;render();send()};
$('#gl').onclick=()=>grip('left');$('#gr').onclick=()=>grip('right');
$('#pause').onclick=()=>pause(!state.pause);
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('#monitor').requestFullscreen?.();
localeSwitch.bind(value=>{cn=value;translate()});
all('[data-cam]').forEach(b=>b.onclick=()=>camera(+b.dataset.cam));
window.addEventListener('pagehide',()=>finish());
setInterval(()=>{if(active||connecting)send();if(active&&!state.pause&&performance.now()-lastFrame>3500)pause(true)},85);
translate();
const launch=new URLSearchParams(location.search).get('launch');
if(window.self!==window.top && launch){
  document.body.classList.add('embedded');
  $('#paper').hidden=true;
  $('.intro').prepend($('#lang'));
  document.querySelector('.brand').removeAttribute('href');
}
if(launch==='free')connect();
if(launch==='drawer')task('fdD3');
if(launch==='shaker')task('fpB1');
