const cinema=$('#cinema'), movie=$('#movie'),hero=$('#hero-video');
const mobile=$('#menu');
function menu(open){$('#nav').classList.toggle('open',open);mobile.setAttribute('aria-expanded',open)}
mobile.onclick=()=>menu(!$('#nav').classList.contains('open'));
document.addEventListener('click',e=>{if(!e.target.closest('#menu'))menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
const links=$$('nav a');
function track(){
  const id=links.filter(a=>$(a.hash).getBoundingClientRect().top<innerHeight*.38).at(-1);
  links.forEach(a=>a.classList.toggle('on',a===id&&$('#paper').getBoundingClientRect().top>innerHeight*.4))
}
window.addEventListener('scroll',track,{passive:true});track();
if(project.paperURL){
  const link=$('#paper-link'),area=$('#availability');
  link.href=project.paperURL;
  link.target='_blank';
  link.rel='noopener';
  const paper=link.cloneNode(true);
  paper.removeAttribute('id');
  area.removeAttribute('data-zh');
  area.replaceChildren(paper);
  const arxiv=/^https:\/\/arxiv\.org\/abs\/(\d{4}\.\d{4,5})(?:v\d+)?$/.exec(project.paperURL);
  if(arxiv){
    const id=arxiv[1],year='20'+id.slice(0,2);
    const pdf=link.cloneNode(false);
    pdf.removeAttribute('id');
    pdf.href=project.paperURL.replace('/abs/','/pdf/');
    pdf.textContent='PDF';
    const bib=document.createElement('a');
    bib.className=link.className;
    bib.download='Gungnir.bib';
    bib.textContent='BibTeX';
    const entry='@misc{lei'+year+'gungnir,\n  title = {{One Trajectory, Whole-Body Control}},\n  author = {Lei, Zhongxiang and Liu, Jinyan and Li, Xuesong},\n  year = {'+year+'},\n  eprint = {'+id+'},\n  archivePrefix = {arXiv},\n  primaryClass = {cs.RO},\n  doi = {10.48550/arXiv.'+id+'},\n  url = {'+project.paperURL+'}\n}\n';
    bib.href='data:text/plain;charset=utf-8,'+encodeURIComponent(entry);
    area.append(' ',pdf,' ',bib);
  }
}
const effector=new Player('#effector'),family=new Player('#family');
let wantHero=!reduced&&!navigator.connection?.saveData,visibleHero=true;
const heroBar=transport($('.orbit'),()=>{wantHero=hero.paused;sync()},u=>{
  wantHero=false;hero.pause();if(!hero.src)hero.src='./media/orbit.mp4';hero.currentTime=u*6;updateHero()
});
function updateHero(){heroBar(hero.currentTime/6,!hero.paused,6)}
function sync(){
  if(!document.hidden&&!cinema.open&&!$("#lab").open&&$("#screen").paused&&wantHero&&visibleHero){
    hero.muted=true;if(!hero.src)hero.src='./media/orbit.mp4';hero.play().catch(updateHero);
  }else hero.pause();
  updateHero();effector.refresh();family.refresh()
}
for(const event of ['timeupdate','play','pause'])hero.addEventListener(event,updateHero);
new IntersectionObserver(([e])=>{visibleHero=e.isIntersecting;sync()}).observe(hero);
document.addEventListener('visibilitychange',sync);
function caption(){
  for(const t of movie.textTracks)t.mode=zh&&t.language==='zh-CN'?'showing':'disabled'
}
$$('.film').forEach(b=>b.onclick=()=>{
  cinema.showModal();sync();
  const key=b.dataset.film||'draupnir';
  $('#film-title').textContent={draupnir:tr('Data generation','数据生成'),gungnir:'Gungnir',kitchen:tr('Gungnir · Kitchen field notes','Gungnir · 厨房实验剪辑')}[key];
  $('#film-context').textContent=key==='draupnir'
    ?tr('Motion Draupnir · Offline kinematic replay','Motion Draupnir · 离线运动学回放')
    :tr('MuJoCo simulation','MuJoCo 仿真');
  if(movie.dataset.key!==key){
    movie.replaceChildren();movie.dataset.key=key;
    movie.src='./media/'+key+'.mp4';
    if(key==='draupnir'&&location.protocol!=='file:')for(const code of ['en','zh-CN']){
      const t=document.createElement('track');t.kind='subtitles';t.srclang=code;t.label=code==='en'?'English':'中文';t.src='./media/'+code+'.vtt';movie.append(t)
    }
  }
  caption();movie.play().catch(()=>{})
});
$('.dialoghead button').onclick=()=>cinema.close();
cinema.onclick=e=>{if(e.target===cinema)cinema.close()};
cinema.onclose=()=>{movie.pause();sync()};
const keys=$$('#limbs button');
function selectLimb(k){
  const walk=k==='walk',ankle=['la','ra'].includes(k);
  keys.forEach(b=>{const sel=b.dataset.clip===k;b.classList.toggle('active',sel);b.setAttribute('aria-pressed',sel);if(sel)effector.set(k,b.textContent)});
  $('#feet').hidden=!walk;
  $('#explain').textContent=walk?tr('Reference poses guide the reach. The two traces show how high each foot rises as support shifts from one side to the other.','参考姿态引导伸手动作。曲线显示重心转移时，左右足底相对各自最低点的高度。'):ankle?
  tr('The selected ankle follows the gold curve. A separate leg solver coordinates the swing leg and waist while the opposite foot supports the body.','所选脚踝沿金线移动。腿部求解器协调摆动腿和腰部，另一只脚支撑身体。'):
  tr('The gold light marks the palm. The solver adjusts three waist joints and seven arm joints, using the preceding pose and reference poses to guide the reach.','金色光球标记掌心。求解器调整 3 个腰部关节和 7 个手臂关节，并结合上一帧和参考姿态引导伸展动作。')
}
keys.forEach(b=>b.onclick=()=>selectLimb(b.dataset.clip));
let page=0,selected=0;
window.strides={};
function choose(i){
  selected=i;const [key,name]=catalog[i];
  family.set(key,key+' · '+name.replace(/-/g,' ').replace(/^./,s=>s.toUpperCase()),true);
  $$('#paths button').forEach((b,j)=>{let active=j+page*12===i;b.classList.toggle('active',active);b.setAttribute('aria-pressed',active)})
}
function drawPage(n,i=12*n){
  page=n;$('#range').textContent=String(n*12+1).padStart(3,'0')+' – '+String(n*12+12).padStart(3,'0')+' / 108';
  $('#paths').replaceChildren(...catalog.slice(12*n,12*n+12).map(([id,name,pts],j)=>{
    const b=document.createElement('button');b.title=id+' · '+name;b.setAttribute('aria-label',b.title);
    b.innerHTML='<svg viewBox="0 0 64 64"><polyline points="'+pts+'"/></svg>'+id;
    b.onclick=()=>choose(n*12+j);return b
  }));
  $('#prev').disabled=!n;$('#next').disabled=n===8;
  $$('#pages button').forEach((b,j)=>{b.classList.toggle('active',j===n);b.setAttribute('aria-pressed',j===n)});
  choose(i)
}
for(let i=0;i<9;i++){const b=document.createElement('button');b.textContent=i+1;b.onclick=()=>drawPage(i);$('#pages').append(b)}
$('#prev').onclick=()=>drawPage(page-1);$('#next').onclick=()=>drawPage(page+1);
function openMotion(){
  const index=catalog.findIndex(([key])=>key===location.hash.slice(1).toUpperCase());
  if(index<0)return false;
  drawPage(Math.floor(index/12),index);
  requestAnimationFrame(()=>$('#atlas').scrollIntoView({behavior:'instant'}));
  return true;
}
if(!openMotion())drawPage(2,24);
window.addEventListener('hashchange',openMotion);
const cloud=$('#voxels'),ctx=cloud.getContext('2d'),vox=[],flags=bytes(cells);
for(let layer=1;layer<=3;layer++)for(let i=0;i<15660;i++)if(((flags[i>>2]>>((i%4)*2))&3)===layer){
  vox.push([Math.floor(i/783)-9.5,Math.floor(i/29)%27-13,i%29-14])
}
const totals=[6232,11852,12897];
let yaw=.63,step=2,count=0,seen=false,anim;
function displayVolume(n){
  count=n;const c=Math.cos(yaw),s=Math.sin(yaw);
  function project([x,y,z]){return [430+17*(y*c-x*s),345+17*(.27*(x*c+y*s)-.962*z)]}
  ctx.clearRect(0,0,860,690);
  const corners=Array.from({length:8},(_,i)=>project([i&1?10:-10,i&2?13.5:-13.5,i&4?14.5:-14.5]));
  for(let i=0;i<8;i++)for(let j of [1,2,4])if(i&j)line(ctx,[corners[i],corners[i^j]],'#cdc7bd',1.4);
  const colors=['#bd832a5c','#b37a23ab','#a7680aba'];
  for(let i=0;i<n;i++){
    if(i===0||i===6232||i===11852)ctx.fillStyle=colors[i===0?0:i===6232?1:2];
    const [x,y]=project(vox[i]);ctx.fillRect(x-2.4,y-2.4,4.8,4.8)
  }
  $('#percent').textContent=(100*n/15660).toFixed(1)+'%';
  $('#cells').textContent=n.toLocaleString('en-US')+tr(' of 15,660 cells visited',' / 15,660 个网格已访问')
}
function showStep(k,animate=true){
  step=k;cancelAnimationFrame(anim);
  $$('.steps button').forEach((b,i)=>{b.classList.toggle('active',i===k);b.setAttribute('aria-pressed',i===k)});
  const t0=performance.now(),from=count,goal=totals[k];
  if(!animate||reduced)return displayVolume(goal);
  function tick(t){
    const u=Math.min(1,Math.max(0,(t-t0)/(from===0?2400:650)));
    displayVolume(Math.round(from+(goal-from)*u*u*(3-2*u)));
    if(u<1)anim=requestAnimationFrame(tick)
  }anim=requestAnimationFrame(tick)
}
new IntersectionObserver(([e],observer)=>{if(e.isIntersecting){seen=true;showStep(step);observer.disconnect()}},{threshold:.18}).observe(cloud);
drag(cloud,d=>{yaw+=d;displayVolume(count)});
$$('.steps button').forEach((b,i)=>b.onclick=()=>{seen=true;showStep(i)});
const models=['Booster T1','AgiBot X2','AgiBot A3','Unitree G1','Unitree H2','Unitree H1-2','Fourier GR-2'];
$('.lineup').innerHTML=models.map((m,i)=>'<figure><div style="--x:'+i*100/6+'%"></div><figcaption>'+m+'</figcaption></figure>').join('');
function sources(){return ['MotionDecode','AMASS','LAFAN1','BONES',tr('Three-way mix','三路混合')]}
let side=1,ref=0;
function drawLorenz(){
  const rows=lorenz[side],names=sources(),svg=$('#lorenz');
  $$('#sides button').forEach((b,i)=>{
    b.classList.toggle('active',i===side);b.setAttribute('aria-pressed',i===side);b.onclick=()=>{side=i;drawLorenz()}
  });
  $('#gini').replaceChildren(...rows.map(({gini},i)=>{
    const b=document.createElement(i===4?'div':'button');b.innerHTML='<span>'+names[i]+'</span>Gini '+gini.toFixed(3);
    if(i!==4){b.onclick=()=>{ref=i;drawLorenz();$('#gini button.active').focus({preventScroll:true})};b.setAttribute('aria-pressed',i===ref)}
    b.classList.toggle('active',i===ref);return b
  }));
  let html='<text x="54" y="20">'+tr('Share of visits','访问次数累计占比')+'</text>';
  for(let i=0;i<=4;i++){
    const x=54+104*i,y=292-63*i;
    html+='<path stroke="#e7e7e5" stroke-width="1" d="M54 '+y+'H470 M'+x+' 40V292"/><text x="44" y="'+(y+5)+'" text-anchor="end">'+25*i+'%</text><text x="'+x+'" y="318" text-anchor="middle">'+25*i+'%</text>';
  }
  html+='<path stroke="#a4a6a7" d="M54 292L470 40" stroke-dasharray="5 6"/>';
  const points=y=>y.map((d,i)=>[54+416*(i<100?i/100:[.995,.998,.999,.9995,1][i-100]),292-252*d/10000].join(',')).join(' ');
  for(const i of [ref,4])html+='<polyline stroke-width="3.2" stroke="'+(i===4?'#b47a23':'#374651')+'" points="'+points(rows[i].y)+'"/>';
  svg.innerHTML=html
}
const english=new Map($$('[data-zh]').map(el=>[el,el.textContent]));
function language(){

  localeSwitch.render(zh);
  english.forEach((en,el)=>el.textContent=zh?el.dataset.zh:en);
  $('#abstract').textContent=project.abstract[+zh];
  $('#scores').innerHTML=sources().map((key,i)=>'<tr><td>'+key+'</td><td>'+lorenz[0][i].pct.toFixed(1)+'%</td><td>'+lorenz[1][i].pct.toFixed(1)+'%</td></tr>').join('');
  drawLorenz();
  selectLimb(effector.key||'rw');choose(selected);if(seen)showStep(step,false);
  caption();sync();document.dispatchEvent(new Event("translation"))
}
localeSwitch.bind(value=>{zh=value;language()});
zh=localeSwitch.chinese;
language();
