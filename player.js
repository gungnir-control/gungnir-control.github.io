// G1 forward kinematics. Coordinates are in metres, quaternions are scalar-first.
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const icon=name=>'<svg><use href="#'+name+'"/></svg>';
let zh=false;
const tr=(en,cn)=>zh?cn:en;
const loads={};
function loadAsset(id){
  if(!loads[id])loads[id]=new Promise((resolve,reject)=>{
    const s=document.createElement('script');s.src='./data/'+id+'.js';
    s.onload=resolve;s.onerror=()=>{delete loads[id];reject(new Error(id))};document.head.append(s);
  });
  return loads[id];
}
function bytes(s){return Uint8Array.from(atob(s),x=>x.charCodeAt(0))}
function rot([w,x,y,z]){
  const s=2/(w*w+x*x+y*y+z*z);
  return [1-s*(y*y+z*z),s*(x*y-z*w),s*(x*z+y*w),s*(x*y+z*w),1-s*(x*x+z*z),s*(y*z-x*w),s*(x*z-y*w),s*(y*z+x*w),1-s*(x*x+y*y)];
}
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mv=(a,[x,y,z])=>[a[0]*x+a[1]*y+a[2]*z,a[3]*x+a[4]*y+a[5]*z,a[6]*x+a[7]*y+a[8]*z];
function mm(a,b){
  let c=[];for(let i=0;i<9;i+=3)for(let j=0;j<3;j++)c.push(a[i]*b[j]+a[i+1]*b[j+3]+a[i+2]*b[j+6]);return c;
}
function frames(q){
  const body=[null,{x:q.slice(0,3),r:rot(q.slice(3,7))}];
  function child(def,angle){
    const p=body[def[0]],x=add(p.x,mv(p.r,def.slice(1,4)));
    let r=mm(p.r,rot(def.slice(4,8)));
    if(angle){let a=angle/2,s=Math.sin(a);r=mm(r,rot([Math.cos(a),def[8]*s,def[9]*s,def[10]*s]))}
    return {r,x};
  }
  rig.bones.forEach((b,i)=>body.push(child(b,q[i+7])));
  const site=k=>{let [i,...x]=rig.sites[k];return add(body[i].x,mv(body[i].r,x))};
  return {body,parts:rig.parts.map(d=>child(d)),site};
}
function studio(canvas){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
  if(!gl)return null;
  const pr=gl.createProgram();
  function shader(type,code){
    const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(pr,s);
  }
  shader(gl.VERTEX_SHADER,`#version 300 es
  layout(location=0) in vec3 point;layout(location=1) in vec3 normal;
  layout(location=2) in vec2 tags;uniform mat4 bones[35];uniform vec2 scale;uniform int slot;
  out vec3 N,P,localPos;flat out float material;
  void main(){mat4 t=bones[int(tags.x)]; localPos=point/60000.;P=(t*vec4(localPos,1.)).xyz;
    gl_Position=vec4(P.x*scale.x,-P.y*scale.y,-P.z*.24,1.);
    N=mat3(t)*normal;material=tags.y;
    if(material>2.5 && slot>0)material=slot==2?3.:7.-material;
  }`);
  shader(gl.FRAGMENT_SHADER,rig.frag);gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr);gl.enable(gl.DEPTH_TEST);
  const index=bytes(rig.f);
  for(const [kind,data] of [[gl.ARRAY_BUFFER,bytes(rig.v)],[gl.ELEMENT_ARRAY_BUFFER,index]]){
    gl.bindBuffer(kind,gl.createBuffer());gl.bufferData(kind,data,gl.STATIC_DRAW);
  }
  function field(i,n,type,offset){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,type,false,12,offset)}
  field(0,3,gl.SHORT,0);field(1,3,gl.BYTE,6);field(2,2,gl.UNSIGNED_BYTE,9);
  const loc=name=>gl.getUniformLocation(pr,name),bones=loc('bones[0]'),scale=loc('scale'),slot=loc('slot'),m=new Float32Array(35*16);
  return (pose,R,origin,s,k)=>{
    pose.parts.forEach(({r,x},i)=>{
      let a=mm(R,r),p=mv(R,x.map((v,j)=>v-origin[j]));
      m.set([a[0],a[3],a[6],0,a[1],a[4],a[7],0,a[2],a[5],a[8],0,...p,1],16*i);
    });
    gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(bones,false,m);gl.uniform2f(scale,2*s/canvas.width,2*s/canvas.height);gl.uniform1i(slot,k);
    gl.drawElements(gl.TRIANGLES,index.length/2,gl.UNSIGNED_SHORT,0);
  };
}
function line(ctx,points,col,width){
  if(!points.length)return;
  ctx.beginPath();points.forEach(([x,y])=>ctx.lineTo(x,y));ctx.strokeStyle=col;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();
}
function toastDot(c,x,y,r){
  const g=c.createRadialGradient(x,y,0,x,y,2*r);
  g.addColorStop(0,'#fffedd');g.addColorStop(.34,'#ffde83');g.addColorStop(.5,'#dd901a');g.addColorStop(.53,'#ffb72b55');g.addColorStop(1,'#f7b12800');
  c.fillStyle=g;c.fillRect(x-2*r,y-2*r,4*r,4*r);
}
const ntime=t=>'0:'+String(Math.floor(t)).padStart(2,'0');
function transport(box,play,seek){
  const b=box.querySelector('.toggle'),input=box.querySelector('input'),clock=box.querySelector('.clock');
  b.onclick=play;input.oninput=()=>seek(+input.value/1000);
  return (u,running,duration)=>{
    const name=running?'pause':'play';
    if(b.dataset.name!==name){b.dataset.name=name;b.innerHTML=icon(name)}
    b.setAttribute('aria-label',running?tr('Pause','暂停'):tr('Play','播放'));
    input.value=Math.round(u*1000);input.style.setProperty('--fill',u*100+'%');
    input.setAttribute('aria-label',tr('Motion timeline','动作时间轴'));
    clock.textContent=ntime(u*duration)+' / '+ntime(duration);
  }
}
function drag(el,change){
  let x=null;
  el.onpointerdown=e=>{x=e.clientX;el.setPointerCapture(e.pointerId)};
  el.onpointermove=e=>{if(x!==null){change((e.clientX-x)*.012);x=e.clientX}};
  el.onlostpointercapture=el.onpointercancel=el.onpointerup=()=>x=null;
  el.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();change(e.key==='ArrowRight'?.13:-.13)}};
}
class Player{
  constructor(id){
    this.el=$(id);this.el.innerHTML='<div class="viewername"><strong></strong><button></button></div><div class="replay-kind" data-zh="离线运动学回放 · 非实机演示">Offline kinematic replay · No hardware footage</div><div class="viewport" tabindex="0"><canvas></canvas><canvas></canvas><canvas></canvas></div><div class="transport"><button class="toggle"></button><input type="range" min="0" max="1000"><span class="clock"></span></div>';
    const find=s=>this.el.querySelector(s);
    this.head=find('strong');this.reset=find('.viewername button');
    this.view=find('.viewport');this.layers=[...this.view.children];
    for(const c of this.layers){c.width=1024;c.height=806}
    this.bg=this.layers[0].getContext('2d');this.fg=this.layers[2].getContext('2d');
    this.reset.onclick=()=>{this.yaw=this.az;this.draw()};
    drag(this.view,dx=>{this.yaw+=dx;this.draw()});
    this.running=!reduced;
    this.update=transport(this.el,()=>{this.running=!this.running;this.refresh()},u=>{this.running=false;this.u=u;this.draw()});
    new IntersectionObserver(([entry])=>{this.visible=entry.isIntersecting;if(this.visible)this.fetch();this.refresh()},{rootMargin:'80px'}).observe(this.el);
  }
  set(key,label,whole=false){
    if(key===this.key&&whole===this.whole){this.head.textContent=label;this.refresh();return}
    this.whole=whole;
    if(!this.summary&&this.el.id==='family'){
      this.summary=document.createElement('div');this.summary.className='clip-summary';
      this.el.append(this.summary);
      this.footBar=document.createElement('div');
      this.footBar.className='swing-bar';
      this.el.insertBefore(this.footBar,this.el.querySelector('.transport'))
    }
    if(this.summary){
      this.summary.hidden=this.footBar.hidden=!whole;
      this.summary.replaceChildren();this.footBar.replaceChildren()
    }
    this.info=null;
    this.key=key;this.head.textContent=label;this.rows=null;
    this.u=whole?(reduced?.59:.18):.52;this.duration=key==='walk'?7:6;
    this.az=this.yaw=whole?-.81:({rw:20,lw:-20,ra:-17,la:17,walk:-68}[key]??26)*Math.PI/180;
    if(this.visible)this.fetch();this.refresh();
  }
  async fetch(){
    if(this.rows||!this.key)return;
    const key=this.key,whole=this.whole,asset=whole?'W'+key:key;
    try{
      await Promise.all([loadAsset('g1'),loadAsset(asset)]);
      if(this.key!==key||whole!==this.whole)return;
      if(this.gl===undefined){try{this.gl=studio(this.layers[1])}catch(err){console.warn(err);this.gl=null}}
      const v=new Int16Array(bytes(clips[asset]).buffer);
      this.rows=Array.from({length:v.length/39},(_,i)=>Array.from(v.subarray(i*39,i*39+39),x=>x/10000));
      this.path=this.rows.map(q=>q.slice(36));
      if(whole){
        this.info=strides[key];this.duration=this.info.duration;
        this.ticks=new Uint16Array(bytes(this.info.timeline).buffer);
        const interval=this.info.steps.find(([,a])=>this.ticks[a]>18000)||this.info.steps[0];
        this.u=(this.ticks[interval[1]]+this.ticks[interval[2]])/131070;
        this.swings=this.info.steps.map(([side,start,end])=>{
          const segment=document.createElement('button');
          segment.style.left=(100*this.ticks[start]/65535)+'%';
          segment.style.width=(100*(this.ticks[end]-this.ticks[start])/65535)+'%';
          segment.className=side?'left-swing':'right-swing';
          segment.onclick=()=>{
            this.running=false;
            this.u=(this.ticks[start]+this.ticks[end])/131070;
            this.refresh();this.draw();
          };
          this.footBar.append(segment);
          const foot=side?'left_foot':'right_foot';
          return {start,end,foot,segment,path:this.rows.slice(start,end+1).map(q=>frames(q).site(foot))};
        })
      }
      if(key==='walk')this.heights=['left_foot','right_foot'].map(k=>this.rows.map(q=>frames(q).site(k)[2]));
      this.draw();this.refresh();
    }catch(err){this.head.textContent=tr('Could not load motion','动作加载失败');console.error(err)}
  }
  refresh(){
    if(this.info){
      const {steps,travel,height}=this.info;
      this.swings.forEach(({foot,segment},i)=>{
        segment.title=tr('Step '+(i+1)+(foot==='left_foot'?' · Left foot':' · Right foot'),'第 '+(i+1)+' 步'+(foot==='left_foot'?' · 左脚':' · 右脚'));
        segment.setAttribute('aria-label',segment.title);
      });
      this.summary.innerHTML=[[steps.length,tr('Steps','完成步数')],[travel.toFixed(2)+' m',tr('Pelvis shift','骨盆水平位移')],[height.toFixed(2)+' m',tr('Pelvis height range','骨盆高度变化')]].map(([v,k])=>'<span><b>'+v+'</b>'+k+'</span>').join('')
    }
    this.reset.textContent=tr('Reset view','重置视角');
    this.view.setAttribute('aria-label',tr('Drag or use arrow keys to rotate','拖动或用方向键旋转'));
    this.update(this.u||0,this.running,this.duration||6);
    cancelAnimationFrame(this.raf);
    if(!(this.visible&&this.running&&this.rows)||document.hidden||$('#cinema').open||$('#lab').open)return;
    let prev=performance.now();
    const loop=now=>{
      const dt=now-prev;
      if(dt>30){this.u+=Math.min(dt,100)/(1000*this.duration);
        if(this.u>=1){this.u%=1;if(this.whole&&!reduced)this.view.animate([{opacity:.12},{opacity:1}],{duration:280})}
        prev=now;this.draw()}
      this.raf=requestAnimationFrame(loop)
    };
    this.raf=requestAnimationFrame(loop)
  }
  timedFrame(){
    if(!this.info)return this.u*(this.rows.length-1);
    const t=this.u*65535, ticks=this.ticks;
    let lo=0,hi=ticks.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(ticks[mid]<=t)lo=mid;else hi=mid}
    return lo+(t-ticks[lo])/(ticks[hi]-ticks[lo])
  }
  draw(){
    if(!this.rows)return;
    const q=this.rows,u=this.u,pos=this.timedFrame(),j=Math.min(q.length-2,Math.floor(pos)),
      pose=frames(q[j].map((v,i)=>v+(q[j+1][i]-v)*(pos-j))),
      key=this.key,walk=key==='walk',ankle=['la','ra'].includes(key),left=key==='la'||key==='lw',
      a=this.yaw,c=Math.cos(a),s=Math.sin(a),e=this.whole?.205:.125,
      R=[-s,c,0,Math.sin(e)*c,Math.sin(e)*s,-Math.cos(e),Math.cos(e)*c,Math.cos(e)*s,Math.sin(e)],
      origin=this.whole?[.53,-.07,.64]:walk?[1.02,0,.71]:[.08,ankle?0:left?.12:-.12,.72],
      scale=this.whole?465:walk?398:Math.min(475,735/Math.max(1.5,...this.path.map(t=>t[2]+.09))),
      xy=p=>{const [x,y]=mv(R,p.map((v,i)=>v-origin[i]));return [512+x*scale,403+y*scale]},
      tip=pose.site((left?'left':'right')+(ankle?'_ankle':'_palm')),hand=xy(tip);
    const b=this.bg,f=this.fg;b.clearRect(0,0,1024,806);f.clearRect(0,0,1024,806);
    if(this.whole){
      for(let i=-2;i<=7;i++){
        line(b,[xy([i*.2,-.57,0]),xy([i*.2,.46,0])],'#7b817e25',1.45)
      }
      for(let i=-2;i<=2;i++){
        line(b,[xy([-.45,i*.2,0]),xy([1.47,i*.2,0])],'#7b817e25',1.45)
      }
      for(const {start,end,foot,path,segment} of this.swings){
        segment.classList.toggle('active',pos>=start&&pos<=end);
        if(pos<start)break;
        const active=pos<=end;
        const trail=active?path.slice(0,j-start+1).concat([pose.site(foot)]):path;
        const gold=foot==='right_foot';
        const col=gold?'#ae7121':'#446678';
        const xyTrail=trail.map(xy),[x,y]=xyTrail.at(-1);
        line(b,xyTrail,col+'a6',3.1);
        if(active){
          const [gx,gy]=xy([...pose.site(foot).slice(0,2),0]);
          line(f,[[gx,gy],[x,y]],col+'a6',2.1)
        }
        const ctx=active?f:b;ctx.beginPath();ctx.arc(x,y,active?8:4.6,0,Math.PI*2);
        ctx.fillStyle=col;ctx.fill();
      }
    }
    for(const k of ['left_foot','right_foot']){
      const [x,y]=xy([...pose.site(k).slice(0,2),0]);b.save();if(this.whole)b.globalAlpha=Math.max(.14,1-11*pose.site(k)[2]);b.translate(x,y);b.scale(1,.2);
      const g=b.createRadialGradient(0,0,0,0,0,125);g.addColorStop(0,'#20252b4f');g.addColorStop(1,'#20252b00');
      b.fillStyle=g;b.fillRect(-125,-125,250,250);b.restore()
    }
    if(this.gl)this.gl(pose,R,origin,scale,ankle?2:left?1:0);
    else {
      for(let i=2;i<pose.body.length;i++)line(b,[xy(pose.body[rig.bones[i-2][0]].x),xy(pose.body[i].x)],'#8b969a',22);
      line(b,[xy(pose.parts[16].x),xy(pose.parts[18].x)],'#364146',54)
    }
    const points=this.path.map(xy);
    if(this.whole){
      const now=xy(this.path[j].map((v,i)=>v+(this.path[j+1][i]-v)*(pos-j)));
      line(b,points,'#b5853d69',3);
      line(b,points.slice(0,j+1).concat([now]),'#bc832f',3.6);
      line(f,points.slice(Math.max(0,j-7),j+1).concat([now]),'#b9781c',4);
    }else{
      line(f,points,'#b5853d55',3);line(f,points.slice(0,j+1).concat([hand]),'#b9781c',4.4);
    }
    toastDot(f,...hand,21);
    this.update(u,this.running,this.duration);
    if(walk)this.chart();
  }
  chart(){
    const b=$('#feet').getContext('2d');b.clearRect(0,0,800,172);b.font='24px Segoe UI, sans-serif';
    this.heights.forEach((z,k)=>{
      const h=Math.min(...z),pts=z.map((v,i)=>[112+i*678/(z.length-1),74+80*k-(v-h)*810]);
      b.fillStyle='#636b70';b.fillText(k?tr('Right','右脚'):tr('Left','左脚'),1,70+k*80);
      line(b,pts,'#d3d5d3',4);line(b,pts.slice(0,1+Math.floor(this.u*(z.length-1))),'#ae7924',4)
    });const x=112+678*this.u;line(b,[[x,5],[x,164]],'#212529',2)
  }
}
