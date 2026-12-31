// Each entry maps one rendered MP4 to its poster, chapters and bilingual caption.
// The optional hosted links are maintained separately in video-links.js.
const filmGroups = [
  ['Writing','书写',['valhalla','space','signature','biang','greetings','collection','push']],
  ['Ankles','脚踝',['kick','stairs','ankle']],
  ['Kitchen','厨房',['take','hands','fridge','basket','reel']],
  ['Full sessions','长时记录',['tests','kitchen30','kitchen2h']]
];
const filmInfo = {
 valhalla:['Valhalla','Valhalla','1:24','4.40 m','Right wrist · fix81',
  'The wrist traces a word 4.40 m wide. With the shoulder fixed, its maximum span along any axis would be 83.08 cm. The controller has to move the body as the wrist follows the line.',
  '实测腕迹横跨 4.40 米。固定肩膀时，手腕沿任一轴最多只能跨越 83.08 厘米。要写完整个单词，机器人必须一边移动身体，一边沿笔画运腕。'],
 space:['Paths in 3D','三维空间轨迹','1:31','9','Right wrist · fix81',
  'First, a curved surface carries all 58 strokes of Biang under repeated 50 N pushes. Eight more paths weave through depth. The film compresses simulation time to show each shape from different angles.',
  '先在抛物面上写 58 笔的 Biang，每秒施加一次 50 N 侧推。接着看八条路径在纵深方向上的变化。影片压缩了仿真时间，从多个角度展示腕迹。',
  [[0,'Biang'],[19,'Helix','螺旋线'],[28,'Trefoil','三叶结'],[37,'Figure eight','空间八字'],[46,'Cone','锥形螺旋'],[55,'Seam','球面缝线'],[64,'Wave','波浪'],[73,'Torus knot','环面结'],[82,'Saddle','鞍面']]],
 kick:['Trap and kick','踩停与回踢','0:09','2.74 m','Free · fix89',
  'In one continuous 8.54 s trial, G1 traps a ball rolling at 0.55 m/s, draws the right ankle back and kicks. The ball has travelled 2.74 m forward since contact and is still rolling at the last frame.',
  '来球速度为 0.55 m/s。G1 踩停来球、收回右踝，再向前踢出。整段 8.54 秒没有重置。击球后，球到末帧已前进 2.74 米，仍在滚动。',
  [[0,'Approach','来球'],[2.28,'Trap','踩停'],[3.02,'Draw back','后摆'],[5.36,'Kick','击球']]],
 stairs:['Steps and uneven ground','台阶与起伏地面','1:47','345','Free · fix89',
  'Alternating ankle targets carry G1 up three 8 cm steps in a selected run. Compare the failed climbs, the sideways drift and the extra steps. The script uses the known terrain to set clearance.',
  '左右踝交替接收目标。选中的一轮连续登上三级台阶，每级 8 厘米。片中也有未登顶、横向漂移和补步。脚本按已知地形预设抬脚高度。',
  [[0,'Single','单级'],[11.8,'10–16 cm'],[23.6,'Attempts','未通过'],[29.52,'105 trials','105 组'],[46.88,'3 × 8 cm'],[69.6,'Platform','平台'],[84.2,'Uneven','起伏']]],
 signature:['Gungnir','Gungnir','1:17','3.96 × 1.04 m','Right wrist · fix81',
  'Six strokes form the project name. The inset compares the commanded line with the measured wrist. Look for the offset that accumulates as G1 steps.',
  '六笔写出项目名。右侧小图对照目标路径与实测腕迹，可以看到 G1 在迈步过程中逐渐积累的偏差。'],
 biang:['Biang under lateral pushes','侧推下写 Biang','1:28','50 N','Right wrist · fix81',
  'G1 traces 58 strokes while alternating lateral pushes last 160 ms each, once a second. The measured trace spans 1.18 × 1.03 m. This single run does not establish a force limit.',
  '左右交替侧推，每秒一次，每次持续 160 毫秒。G1 完成 58 个笔画，实测范围 1.18 × 1.03 米。单次试验不能确定抗扰上限。'],
 greetings:['80 ways to say hello','80 种问候语','2:40','80','Right wrist · fix81',
  'Twenty groups of four greetings. Each trace plays over six seconds, then holds for two. The duration shown beside each greeting is its original simulation time.',
  '每屏四种问候语，共 20 组。每条腕迹按各自时长缩放到 6 秒，再定格 2 秒。格内标注原始仿真时长。',
  [[0,'你好 · Hello'],[8,'مرحبا · こんにちは'],[40,'Group 6','第 6 组'],[80,'Group 11','第 11 组'],[120,'Group 16','第 16 组']]],
 collection:['Sixteen paths at 6× speed','16 组书写 · 6 倍速','2:50','16','Right wrist · fix81',
  'Characters, formulas and drawings share the same right-wrist interface. Each of the 16 measured paths spans over a metre in both width and height.',
  '文字、公式和图案都使用同一个右腕接口。16 条实测落笔轨迹的宽度和高度均超过一米。'],
 push:['Writing and disturbances','书写与扰动合集','4:31','65 / 50 N','Right wrist · fix81',
  'The character 永 includes a single 65 N push. Biang uses repeated 50 N pushes in a separate trial. The film labels changes in playback speed.',
  '写“永”时施加一次 65 N 侧推。写 Biang 时重复施加 50 N 侧推。两者来自独立试验，播放倍率见画面。'],
 ankle:['Alternating ankle targets','交替控制左右踝','1:25','2.81 m','Free · fix62',
  'Ten alternating commands move the pelvis forward 2.81 m. The script sets cadence and clearance in advance. Watch the sideways drift on the 8 cm step and the incomplete climb at 12 cm.',
  '十次交替指令使骨盆前进 2.81 米。节拍和抬脚高度由脚本预设。注意登上 8 厘米台阶时的横向漂移，以及 12 厘米台阶上后脚未跟上的情况。',
  [[0,'Level','平地'],[34.4,'8 cm'],[46.2,'3 × 3 cm'],[71.32,'12 cm · Miss','12 厘米 · 未登顶']]],
 take:['One continuous cleanup','连续整理厨房','4:53','4:53','Free · fix62',
  'Three cartons go into the bin, then a shaker goes into the refrigerator. This selected simulation includes a retry and a door that swings back. There are no resets in this run.',
  '连续将三个纸盒放进桶里，再把调味罐送入冰箱。这一回合中途没有重置，保留了空抓重试和冰箱门回摆。'],
 hands:['Cleanup with control inputs','连续整理 · 指令视图','4:53','50 Hz','Free · fix62',
  'The same continuous trial with the operator interface visible. Watch the shift from right-wrist commands to base motion during transport. Only wrist commands are used after 2:21.46.',
  '同一回合叠加操控指令。搬运时从右腕控制切换到基座运动。2 分 21.46 秒后不再发出基座指令。'],
 fridge:['Two hands at the fridge','双手配合操作冰箱','1:30','Free','Free · fix62',
  'Watch the left hand approach the handle while the right gripper carries the object. This is a separate scripted kitchen trial.',
  '右爪持物，左手去够把手。这是单独的厨房脚本试验。'],
 basket:['Picking up groceries','拾取果蔬','1:35','Free','Free · fix62',
  'Compare the external view with the wrist camera during approach, grasp and lift. The film shows individual attempts.',
  '对照外部视角和腕部相机，观察接近、夹取和抬升动作。片中展示的是单次尝试。'],
 reel:['Selected kitchen tasks','厨房任务精选','5:23','5:23','Free · fix62',
  'Selected successful attempts from different trials. The clips illustrate the control interface and cannot be used to estimate a success rate.',
  '从多个试验选出的成功片段，用于展示控制接口，不能据此估计任务成功率。'],
 tests:['30 controller trials','30 组控制测试','5:24','30','Free / Clip · fix62',
  'Twelve Free and eighteen Clip trials show the difference between interactive inputs and timed paths. These are simulation recordings.',
  '12 组 Free 指令和 18 组 Clip 测试，展示交互输入与定时轨迹两种模式。均为仿真记录。'],
 kitchen30:['Kitchen trials · 30 min','厨房尝试 · 30 分钟','30:00','47','Free · fix62',
  'Six batches of independent attempts, including resets and failed grasps. Twenty-two of the 47 rounds ended early after the gripper closed on empty space.',
  '六组独立试验，保留重置和空抓。47 轮中有 22 轮因持续空夹提前结束。',
  [[0,'A'],[300,'B'],[600,'F'],[900,'C'],[1200,'D'],[1500,'E']]],
 kitchen2h:['Kitchen shift · 2 hours','厨房长时记录 · 2 小时','2:00:00','2 h','Free · fix62',
  'Three sessions total two hours of simulation. After two losses of balance, the simulation was restarted and G1 was repositioned in a crouch at 1:21:00 and 1:27:00. Recovery was assisted.',
  '三场仿真合计两小时。两次失衡后人工将 G1 重新摆成深蹲并重启仿真。切点为 1:21:00 和 1:27:00，起身过程有人为辅助。',
  [[0,'Start','开始'],[4860,'Restart 1','重启 1'],[5220,'Restart 2','重启 2']]]
};
const cleanupSteps = [
 [9.96,'First grasp','夹住绿盒'],[112.92,'Retry','空抓重试'],[160.24,'Grip handle','握住把手'],
 [177.24,'Guide door','推动门沿'],[238.84,'Place shaker','送入冰箱'],[281.16,'Close door','关门']
];
filmInfo.take[7]=filmInfo.hands[7]=cleanupSteps;

(() => {
 const video=$('#screen'), stage=$('#projection'), list=$('#film-list');
 const label=(a,b)=>tr(a,b||a);
 const times=t=>[...(t>=3600?[Math.floor(t/3600)]:[]),Math.floor(t/60)%60,Math.floor(t)%60].map((n,i)=>i?String(n).padStart(2,'0'):n).join(':');
 let group=0,key='valhalla';
 const hosted=k=>['youtube','bilibili'].filter(host=>/^https:\/\//.test(videoLinks[k]?.[host]||''));
 const available=k=>!omittedFilms.includes(k)||hosted(k).length;
 function button(text,fn,active){
   const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;
   if(active!==undefined){b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))}
   return b;
 }
 const headings=[
  [english.get($('#films h2')),$('#films h2').dataset.zh,english.get($('#films .lead')),$('#films .lead').dataset.zh],
  ['One ankle at a time','一次控制一只脚踝','Watch G1 trap a ball with its right foot, then climb stairs by switching between ankles. A script times the targets. The policy coordinates the rest of the body without a walking command or inverse kinematics.','停球和回踢只控制右踝。上台阶时，脚本按预设节拍在左右踝之间切换。策略协调其余关节，全程无需额外行走指令或逆运动学求解。'],
  ['A kitchen in motion','厨房里的连续操作','Follow the full cleanup from two camera layouts, then explore separate trials of grasping, carrying and using both hands. All footage is from MuJoCo.','用两种画面布局回看完整的厨房整理过程，再查看抓取、搬运和双手配合的独立试验。所有画面来自 MuJoCo 仿真。'],
  ['Longer recordings','完整试验记录','Watch the inputs, recoveries and failed attempts. The kitchen recordings combine multiple sessions.','回看控制输入、调整和失败尝试。厨房长片由多场仿真记录合成。']
 ];
 function render(){
   $('.plate').hidden=group!==0;
   renderTrials(key);
   const assisted=key==='kitchen2h';
   $('#film-intervention').textContent=assisted
     ?tr('Two assisted restarts','两次人工辅助重启')
     :tr('No human intervention','无人类干预');
   $('#intervention-scope').textContent=assisted
     ?tr('After two losses of balance','两次失衡后由人工介入')
     :tr('During motion execution','动作执行期间');
   stage.dataset.clip=key;
   const [en,cn,lede,zhLede]=headings[group];
   $('#films h2').textContent=label(en,cn);
   $('#films .lead').textContent=label(lede,zhLede);
   const f=filmInfo[key], providers=hosted(key);
   $('#film-tabs').replaceChildren(...filmGroups.map(([en,cn,keys],i)=>{
     const first=keys.find(available);
     if(!first)return null;
     const tab=button('',()=>choose(first,false),group===i);
     const img=new Image();img.src='./media/stills/'+first+'.webp';img.loading='lazy';img.alt='';
     const title=document.createElement('span');
     title.textContent=label(en,cn);
     const detail=document.createElement('small');
     detail.textContent=label(...[
       ['Writing in 3D','平面与立体书写'],['Trap, kick, climb','停球、回踢与登阶'],
       ['Grasp and carry','抓取与搬运'],['Controller trials','控制测试']
     ][i]);
     title.append(detail);tab.append(img,title);return tab;
   }).filter(Boolean));
   list.replaceChildren(...filmGroups[group][2].filter(available).map(k=>{
     const item=filmInfo[k],b=button(label(...item),()=>choose(k,true),key===k);
     const duration=document.createElement('small');duration.textContent=item[2];b.append(duration);
     return b;
   }));
   $('#film-name').textContent=label(...f);
   $('#film-spec').textContent=f[4].replace('Right wrist',tr('Right wrist','右腕'))+' · '+f[2];
   $('#film-description').textContent=label(f[5],f[6]);
   video.setAttribute('aria-label',label(...f));
   $('#film-chapters').replaceChildren(...(providers.length?[]:f[7]||[]).map(([t,en,cn])=>button(times(t)+'  '+label(en,cn),()=>start(t))));
   $('#film-links').replaceChildren(...providers.map(host=>{
     const a=document.createElement('a');a.href=videoLinks[key][host];a.target='_blank';a.rel='noopener noreferrer';
     a.className='pill ink';a.textContent=(host==='youtube'?'YouTube':tr('Bilibili','哔哩哔哩'))+' ↗';return a;
   }));
   $('#screen-play').hidden=providers.length>0||!!video.getAttribute('src');
   $('#screen-play').setAttribute('aria-label',tr('Play ','播放')+label(...f));
   $('#film-links').hidden=!providers.length;
   $$('#route button').forEach((b,i)=>{
     b.querySelector('span').textContent=times(cleanupSteps[i][0])+'  '+label(...cleanupSteps[i].slice(1));
   });
 }
 function start(t){
   if(hosted(key).length)return;
   if(!video.getAttribute('src'))video.src='./media/films/'+key+'.mp4';
   $('#screen-play').hidden=true;video.controls=true;
   if(t!==undefined)video.currentTime=t;
   video.play().catch(()=>{});
 }
 function choose(k,play,t){
   const changed=k!==key;

   if(changed||!video.poster||video.error){
     $('#film-error').hidden=true;
     video.pause();video.controls=false;video.removeAttribute('src');
     video.poster='./media/stills/'+k+'.webp';video.load();
   }
   if(changed && location.protocol!=='file:'){
     const url=new URL(location.href);
     url.searchParams.set('film',k);
     if(k!=='greetings')url.searchParams.delete('group');
     history.replaceState(history.state,'',url);
   }
   key=k;group=filmGroups.findIndex(g=>g[2].includes(k));render();
   if(play&&matchMedia('(max-width:820px)').matches)stage.scrollIntoView({block:'center',behavior:'instant'});
   if(play)start(t);
 }
 $('#screen-play').onclick=()=>start(0);
 $('#route').replaceChildren(...cleanupSteps.map(([t],i)=>{
    const b=button('',()=>{choose('take',true,t);stage.scrollIntoView({block:'center',behavior:'instant'})});
    const img=new Image();img.src='./media/stills/step'+i+'.webp';img.loading='lazy';img.alt='';
    b.append(img,document.createElement('span'));return b;
 }));
 $$('[data-replay]').forEach(b=>b.onclick=()=>{
    choose('hands',true,Number(b.dataset.replay));
    stage.scrollIntoView({block:'center',behavior:'instant'});
 });
 document.addEventListener('translation',render);
 video.onerror=()=>{if(video.getAttribute('src'))$('#film-error').hidden=false};
 video.onplay=()=>{hero.pause();movie.pause()};
 video.onpause=()=>sync();
 document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause()});
 new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)video.pause()}).observe(stage);
 document.addEventListener('click',e=>{if(e.target.closest('.film,[data-launch]'))video.pause()},true);
 const params=new URLSearchParams(location.search);
 const linked=params.get('film');
 choose(linked&&Object.hasOwn(filmInfo,linked)&&available(linked)?linked:key,false);
})();

(() => {
 const section=$('#hello'), pair=$$('#hello video'), toggle=$('#hello-pause');
 const hint=new URLSearchParams(location.search).get('hello');
 const index=helloIndex.findIndex(r=>r[3]===hint);
 let paused=matchMedia('(prefers-reduced-motion: reduce)').matches, visible=false;
 function label(video,i){
   const row=helloIndex[(2*Math.floor(video.currentTime/7)+i)%helloIndex.length];
   const caption=video.nextElementSibling;
   caption.firstElementChild.textContent=row[0];
   caption.lastElementChild.textContent=tr(row[1],row[2]);
 }
 function syncPair(){
   toggle.setAttribute('aria-label',paused?tr('Play','播放'):tr('Pause','暂停'));
   toggle.querySelector('use').setAttribute('href',paused?'#play':'#pause');
   for(const v of pair){
     if(visible&&!paused&&!document.hidden)v.play().catch(()=>{});
     else v.pause();
   }
 }
 pair.forEach((v,i)=>{
   label(v,i);
   v.addEventListener('timeupdate',()=>label(v,i));
   if(index>=0){
     v.preload='metadata';
     v.onloadedmetadata=()=>{v.currentTime=7*Math.floor(index/2)+(paused?6:0)};
   }
 });
 toggle.onclick=()=>{paused=!paused;syncPair()};
 document.addEventListener('translation',()=>{pair.forEach(label);syncPair()});
 document.addEventListener('visibilitychange',syncPair);
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;syncPair()}).observe(section);
})();
