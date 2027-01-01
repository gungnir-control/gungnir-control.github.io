(() => {
 zh=new URLSearchParams(location.search).get('lang')==='zh';
 document.documentElement.lang=zh?'zh-CN':'en';
 if(zh)$$('[data-zh]').forEach(el=>el.textContent=el.dataset.zh);
 const input=$('.input');
 function showForces(open){
  input.classList.toggle('adjusting',open);
  $('#adjust').setAttribute('aria-pressed',open);
  $('#sketch').setAttribute('aria-pressed',!open);
 }
 $('#adjust').onclick=()=>showForces(true);
 $('#sketch').onclick=()=>showForces(false);
 $('#help').setAttribute('aria-label',tr('Drawing guide','画板说明'));
 $('#guide').append($('footer'));
 $('#help').onclick=()=>{
  $('#instructions').textContent=$('#hint').textContent;
  $('#guide').showModal();
 };
 const pad=$('#pad'),pen=pad.getContext('2d'),ink=$('#paths').getContext('2d');
 const status=$('#status'),go=$('#go');
 const push=$('#push'),info=$('#push-info'),defaultInfo=info.textContent;
 const force=$('#force'),power=$('#power'),launch=$('#launch');
 const payload=$('#payload');
 function changePayload(){
  const kg=payload.valueAsNumber;
  $('#mass').value=kg.toFixed(1)+' kg';
  $('#unload').disabled=!kg;
  worker?.postMessage({type:'payload',kg});
 }
 const limit=$('#payload-max');
 function applyLimit(){
  const n=limit.valueAsNumber;
  if(!Number.isFinite(n)||n<.1||!limit.validity.valid){
   limit.value=payload.max;
   return;
  }
  const old=payload.valueAsNumber;
  payload.max=String(n);
  payload.value=String(Math.min(old,n));
  if(old!==payload.valueAsNumber)changePayload();
 }
 limit.onchange=applyLimit;
 limit.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();limit.blur()}};
 payload.oninput=changePayload;
 $('#unload').onclick=()=>{payload.value=0;changePayload()};
 const strength=()=>force.valueAsNumber;
 const mag=n=>n.toLocaleString('en-US',{maximumSignificantDigits:8})+' N';
 function updateForce(){
  const n=strength();
  const valid=Number.isFinite(n)&&n>=1&&n<=200;
  force.setCustomValidity(valid?'':tr('Enter 1–200 N','请输入 1–200 N 的推力'));
  if(valid)power.value=n;
  $$('[data-n]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.n)===n));
  info.textContent=launch.checked?tr('Random direction · 45° upward · 160 ms','随机方向 · 向上 45° · 160 ms'):defaultInfo;
 }
 force.oninput=()=>{
  if(strength()>200)force.value=200;
  updateForce();
 };
 force.onchange=()=>{if(!(strength()>=1))force.value=1;updateForce()};
 launch.onchange=updateForce;
 power.oninput=()=>{force.value=power.value;updateForce()};
 $$('[data-n]').forEach(b=>b.onclick=()=>{force.value=b.dataset.n;updateForce()});
 updateForce();
 const liftoff=$('#liftoff'),recovery=$('#recovery');
 $('#stand').onclick=$('#reset').onclick=()=>{if(worker)reset()};
 liftoff.onclick=()=>{
  liftoff.disabled=push.disabled=true;
  worker.postMessage({type:'liftoff',revision});
 };
 push.onclick=()=>{
  if(!force.reportValidity())return;
  liftoff.disabled=push.disabled=true;
  worker.postMessage({type:'push',revision,newtons:strength(),launch:launch.checked});
 };
 const texts={
  landing:tr('Landing','落地中'),air:tr('Airborne','腾空中'),push:tr('Pushing','正在施力'),recovery:tr('Recovering balance','恢复平衡中'),
  loading:tr('Loading MuJoCo and policy…','正在加载 MuJoCo 与策略…'),
  switching:tr('Switching hands…','正在换手…'),
  ready:tr('Ready','准备就绪'),moving:tr('Moving to stroke','正在移至起笔点'),
  writing:tr('Following your path','正在跟随轨迹'),done:tr('Stroke complete','笔画完成'),
  fall:tr('Lost balance. Select Reset.','失去平衡，请点击复位。'),
  error:tr('Could not start simulation. Reload to retry.','仿真出错，请刷新重试。')
 };
 let live=true,strokes=[],pointer=null,revision=0,actual=[],state=null,frame=0,worker,render;
 let penLift=false,segment=-1;
 let distance=0,samples=0,failed=false;
 let hand='right';
 let boardCenter=-.18;
 const origin=()=>boardCenter;
 const target=([u,v,k])=>[origin()-1+2*u,1.34-v,k];
 $('#hands').setAttribute('aria-label',tr('Drawing hand','绘图用手'));
 for(const side of ['right','left']){
  $('#'+side).onclick=()=>{
   if(hand===side||!worker)return;
   hand=side;
   if(!strokes.length)boardCenter=side==='right'?-.18:.18;
   $('#right').setAttribute('aria-pressed',hand==='right');
   $('#left').setAttribute('aria-pressed',hand==='left');
   $('label[for="payload"]').textContent=hand==='left'?tr('Left wrist payload','左腕负重'):tr('Right wrist payload','右腕负重');
   worker.postMessage({type:'hand',hand,revision});
  };
 }
 let scale=510,center=-.18,peak=0,baseZ=0;
 const project=(y,z)=>[600+scale*(y-center),873.1-scale*(z-baseZ)];
 function refresh(){
  $('#prompt').hidden=!!strokes.length;
  go.disabled=!strokes.length||pointer!==null;
  go.textContent=live?tr('Replay','重画'):tr('Run G1','开始跟随');
  $('#hint').textContent=live
   ?tr('Draw slowly. G1 follows at its own speed. Lift the pen between strokes.','慢慢画，G1 会按自己的速度跟随。松开鼠标或抬手即可另起一笔。')
   :tr('Finish your sketch, then select Run G1. Lift the pen to start another stroke.','先画好图案，再点击「开始跟随」。抬笔可以分段画。');
  $('#live').setAttribute('aria-pressed',live);$('#batch').setAttribute('aria-pressed',!live);
 }
 function forceOverlay({effect,torso}){
  if(!effect||effect.age>=61)return;
  const [vx,vy,vz]=effect.vector,flat=Math.hypot(vx,vy)||1;
  const fx=vx/flat,fy=vy/flat,[x,y]=project(torso[1],torso[2]);
  const color='#d04d12',cx=x>600?135:1065,cy=145;
  ink.save();ink.globalAlpha=effect.applied?1:Math.min(.86,(61-effect.age)/32);
  ink.textAlign='center';ink.font='600 33px "Segoe UI",sans-serif';
  function disk(X,Y,r,fill,stroke){
   ink.beginPath();ink.arc(X,Y,r,0,Math.PI*2);ink.fillStyle=fill;ink.fill();
   ink.lineWidth=4;ink.strokeStyle=stroke;ink.stroke();
  }
  function arrow(X,Y,dx,dy){
   const a=Math.atan2(dy,dx),len=Math.hypot(dx,dy);
   ink.save();ink.translate(X,Y);ink.rotate(a);
   ink.beginPath();ink.moveTo(0,-7);ink.lineTo(len-30,-7);ink.lineTo(len-30,-20);
   ink.lineTo(len,0);ink.lineTo(len-30,20);ink.lineTo(len-30,7);ink.lineTo(0,7);ink.closePath();
   ink.strokeStyle='white';ink.lineWidth=5;ink.stroke();ink.fillStyle=color;ink.fill();ink.restore();
  }
  // Front projection: world +Y is screen right. Dot/cross indicates depth.
  const length=Math.min(295,120+42*Math.log10(1+effect.newtons));
  const dx=vy/effect.newtons*length,dy=-vz/effect.newtons*length;
  if(Math.hypot(dx,dy)>38)arrow(x,y,dx,dy);
  disk(x,y,21,'white',color);
  if(fx>0)disk(x,y,7,color,color);
  else{line(ink,[[x-9,y-9],[x+9,y+9]],color,5);line(ink,[[x-9,y+9],[x+9,y-9]],color,5)}
  // Top view with the camera at the bottom.
  disk(cx,cy,86,'#fffffff5','#efd6c4');
  line(ink,[[cx-78,cy],[cx+78,cy]],'#dec7b9',2);
  line(ink,[[cx,cy-78],[cx,cy+78]],'#dec7b9',2);
  arrow(cx,cy,fy*76,fx*76);
  disk(cx,cy,6,color,color);
  ink.fillStyle='#9c3810';ink.fillText(mag(effect.newtons),cx,43,248);
  ink.font='28px "Segoe UI",sans-serif';ink.fillText(tr('Top view','俯视'),cx,267);
  ink.restore();
 }
 function paint(){
  frame=0;pen.clearRect(0,0,pad.width,pad.height);ink.clearRect(0,0,1200,920);
  const pose=state&&frames(state.pose);
  // Keep the body and all prior strokes in the same world frame as G1 steps sideways.
  if(pose){
   const ys=pose.parts.map(({x})=>x[1]);
   const left=Math.min(...ys)-.20,right=Math.max(...ys)+.20;
   const top=Math.max(...pose.parts.map(({x})=>x[2]))+.24;
   const fit=Math.min(510,Math.max(225,780/top),1060/(right-left));
   scale=Math.min(fit,scale*1.05);
   baseZ=Math.max(0,top-780/scale);
   const preferred=center+((Math.abs(state.pose[1])>1.1||baseZ>0?state.pose[1]:origin())-center)*.35;
   $('#robot').parentElement.classList.toggle('flying',baseZ>0);
   center=Math.max(right-600/scale,Math.min(left+600/scale,preferred));
  }
  ink.setLineDash([12,9]);
  for(const stroke of strokes){
   const points=stroke.map(([u,v])=>[u*pad.width,v*pad.height]);
   line(pen,[points[0],...points],'#167678',8);
   line(ink,stroke.map(([u,v])=>project(...target([u,v]))),'#317574aa',4);
  }
  ink.setLineDash([]);
  for(const stroke of actual)if(stroke)line(ink,stroke.map(([y,z])=>project(y,z)),'#b8730d',6);
  if(!state)return;

  // Place the decorative palm sphere at the simulated wrist joint.
  pose.parts[26].x=state.wrists[1];
  pose.parts[34].x=state.wrists[0];
  render(pose,[0,1,0,0,0,-1,1,0,0],[state.pose[0],center,baseZ+413.1/scale],scale,state.leftShare>0&&state.leftShare<1?2:state.hand==='left'?1:0);
  ink.save();
  state.wrists.forEach((w,i)=>{
   ink.globalAlpha=i?state.leftShare:1-state.leftShare;
   toastDot(ink,...project(w[1],w[2]),12);
  });
  ink.restore();
  if(state.payload){
   const [x,y]=project(state.wrist[1],state.wrist[2]);
   const cx=Math.max(82,Math.min(1118,x+(x<600?-113:113))),cy=Math.max(38,y-68);
   ink.save();
   line(ink,[[x,y-14],[cx,cy]],'#126867',4);
   ink.fillStyle='#126867';ink.beginPath();ink.roundRect(cx-74,cy-28,148,56,20);ink.fill();
   ink.fillStyle='white';ink.font='600 34px sans-serif';ink.textAlign='center';
   ink.fillText(state.payload.toFixed(1)+' kg',cx,cy+11,136);ink.restore();
  }
  forceOverlay(state);
  $('#clock').textContent=(state.tick/50).toFixed(2)+' s';
  $('#error').textContent=samples?tr('Mean 3D error ','平均三维误差 ')+(distance*100/samples).toFixed(1)+' cm':'';
 }
 function redraw(){if(!frame)frame=requestAnimationFrame(paint)}
 function reset(){
  recovery.hidden=true;liftoff.disabled=push.disabled=true;push.classList.remove('active');info.textContent=defaultInfo;
  if(state)state.effect=null;
  boardCenter=hand==='right'?-.18:.18;
  penLift=false;segment=-1;actual=[];scale=510;center=origin();peak=0;updateForce();samples=distance=0;failed=false;
  worker.postMessage({type:'reset',hand,revision:++revision});redraw();
 }
 function send(points){worker.postMessage({type:'points',points:points.map(target),revision})}
 function replay(){reset();send(strokes.flat())}
 function mode(value){
  if(live===value)return;
  live=value;refresh();
  if(live&&strokes.length)replay();else reset();
 }
 $('#live').onclick=()=>mode(true);$('#batch').onclick=()=>mode(false);
 $('#clear').onclick=()=>{strokes=[];pointer=null;reset();refresh()};
 go.onclick=replay;
 function shape(eight){
  pointer=null;
  strokes=[Array.from({length:181},(_,i)=>{
   const a=i*Math.PI/90;
   return eight?[.5+.36*Math.sin(a),.5-.31*Math.sin(2*a),0]:[.5+.175*Math.sin(a),.5-.35*Math.cos(a),0];
  })];reset();refresh();if(live)send(strokes[0]);
 }
 $('#circle').onclick=()=>shape(false);$('#eight').onclick=()=>shape(true);
 function addPoint(e){
  const rect=pad.getBoundingClientRect(),clip=x=>Math.min(1,Math.max(0,x));
  const point=[clip((e.clientX-rect.left)/rect.width),clip((e.clientY-rect.top)/rect.height),strokes.length-1];
  const stroke=strokes.at(-1),last=stroke.at(-1);
  if(last&&Math.hypot(last[0]-point[0],last[1]-point[1])<.004)return;
  stroke.push(point);if(live&&!failed)send([point]);redraw();
 }
 pad.onpointerdown=e=>{
  if(failed||pointer!==null||e.button!==0)return;
  if(!live&&state&&state.tick>0)reset();
  pointer=e.pointerId;pad.setPointerCapture(pointer);strokes.push([]);addPoint(e);refresh();
 };
 pad.onpointermove=e=>{if(pointer===e.pointerId)addPoint(e)};
 pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{
  if(pointer!==e.pointerId)return;
  if(e.type==='pointerup')addPoint(e);
  pointer=null;refresh();
 };
 refresh();
 const gate=$('#entry');
 function enter(e){
  if(e.repeat||!gate.isConnected)return;
  e.preventDefault();
  window.removeEventListener('keydown',enter,true);
  gate.remove();
  $('main').inert=false;
  startSimulation();
 }
 window.addEventListener('keydown',enter,true);
 $('#enter').onclick=enter;
 $('#enter').focus({preventScroll:true});
 function startSimulation(){
 status.textContent=texts.loading;
 try{
  render=studio($('#robot'));
  if(!render)throw Error('WebGL 2 required');
  worker=new Worker('./kitchen/draw-worker.mjs',{type:'module'});
 }catch(e){status.textContent=e.message;return}
 changePayload();
 worker.onerror=()=>status.textContent=texts.error;
 worker.onmessage=({data:m})=>{
  if(m.revision!==revision)return;
  if(status.textContent!==texts[m.status])status.textContent=texts[m.status];
  liftoff.disabled=push.disabled=!!m.cooldown||m.status==='fall'||m.status==='error';
  push.classList.toggle('active',!!m.effect?.applied);
  if(m.effect?.age===0)peak=0;
  if(m.effect){
   peak=Math.max(peak,m.pose[2]);
   const [x,y]=m.effect.vector;
   const direction=[tr('Toward you','朝向你'),tr('Toward you · right','右前方 · 朝向你'),tr('Right','向右'),tr('Away · right','向右远离'),tr('Away','远离你'),tr('Away · left','向左远离'),tr('Left','向左'),tr('Toward you · left','左前方 · 朝向你')];
   info.textContent=(m.effect.applied?'':tr('Last push · ','上次推力 · '))+direction[(Math.round(Math.atan2(y,x)*4/Math.PI)+8)%8]+' · '+mag(m.effect.newtons)+(m.effect.vector[2]?' ↗ 45°':'')+' · 160 ms'+(peak>1.05?tr(' · Peak pelvis height ',' · 骨盆最高 ')+peak.toFixed(2)+' m':'');
  }else if(m.status==='ready')updateForce();
  if(m.status==='error'){failed=true;recovery.hidden=false;console.error(m.message);return}
  if(m.status==='fall'){failed=true;recovery.hidden=false;state=m;redraw();return}
  if(m.changing)penLift=true;
  if(m.ink>=0){
   // Never draw a shortcut between the outgoing and incoming wrists.
   if(segment!==m.ink||penLift)actual.push([]);
   segment=m.ink;penLift=false;
   actual.at(-1).push([m.wrist[1],m.wrist[2]]);
   distance+=Math.hypot(...m.wrist.map((x,i)=>x-m.goal[i]));samples++;
  }
  state=m;redraw();
 };
 document.addEventListener('visibilitychange',()=>worker.postMessage({type:'pause',value:document.hidden}));
 window.addEventListener('pagehide',e=>{if(!e.persisted)worker.terminate()});
 }
})();
