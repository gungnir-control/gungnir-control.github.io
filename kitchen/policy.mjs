// Browser port of the deployment's Free and M branches. wxyz quaternions.
// No world pose, contact, object or camera data enter Policy.step.
import * as ort from './vendor/ort/dist/ort.wasm.min.mjs';
const {sin,cos,min,max,hypot,abs,atan2,PI}=Math,clamp=(x,a=0,b=1)=>min(b,max(a,x));
const mix=(a,b,t)=>a+(b-a)*t,add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
const unit=a=>{let d=hypot(...a)||1;return a.map(v=>v/d)};
const conj=([w,x,y,z])=>[w,-x,-y,-z],yaw=a=>[cos(a/2),0,0,sin(a/2)];
const mul=([a,b,c,d],[w,x,y,z])=>[a*w-b*x-c*y-d*z,a*x+b*w+c*z-d*y,a*y+c*w+d*x-b*z,a*z+d*w+b*y-c*x];
const rot=(q,p)=>mul(mul(q,[0,...p]),conj(q)).slice(1);
const wrap=x=>atan2(sin(x),cos(x));
function slerp(a,b,t){
 if(!t)return a;
 let dot=a.reduce((r,v,i)=>r+v*b[i],0);
 if(dot<0){b=b.map(x=>-x);dot=-dot}
 let h=Math.acos(clamp(dot)),s=sin(h);
 return unit(a.map((x,i)=>s<1e-6?mix(x,b[i],t):(sin((1-t)*h)*x+sin(t*h)*b[i])/s))
}
function sense(g,q,imu){
 const [w,x,y,z]=imu,angle=atan2(2*(w*z+x*y),1-2*(y*y+z*z));
 const gravity=rot(conj(imu),[0,0,-1]),p=[[0,0,0]],u=[imu];
 for(let i=1;i<30;i++){
  const j=g.body_parent[i],a=q[g.body_joint[i]]*.5;
  p.push(add(p[j],rot(u[j],g.body_pos[i])));
  u.push(mul(mul(u[j],g.body_quat[i]),[cos(a),...g.body_joint_axis[i].map(x=>x*sin(a))]))
 }
 const ee=g.ee_body_local.map(i=>rot(yaw(-angle),p[i])),sole=[];
 for(const i of g.ee_body_local.slice(2))for(const x of [-.05,.12])for(const y of (x>0?[.03,-.03]:[.025,-.025]))
  sole.push(add(p[i],rot(u[i],[x,y,-.03])));
 let height=0;
 g.clr_index.forEach((i,k)=>{
   const j=g.geom_body[i],r=mul(u[j],g.geom_quat[i]),coef=g.clr_coef[k];
   const center=p[j][2]+rot(u[j],g.geom_pos[i])[2]+rot(r,g.clr_centre[k])[2];
   const n=rot(conj(r),[0,0,1]);
   height=max(height,coef[3]-center+coef[0]*abs(n[0])+coef[1]*abs(n[1])+coef[2]*abs(n[2]))
 });
 return {ee,angle,height,gravity,sole,floor:min(...sole.map(x=>x[2]))}
}
const smooth=t=>(t=clamp(t),t*t*(3-2*t));
function zFor(h,t){
 const k=h<t.twist_root_z[0]?'ladder':'twist',v=t[k+'_root_z'],z=t[k+'_z_tiers'];
 let i=0;while(i<v.length-2&&h>=v[i+1])i++;
 return mix(z[i],z[i+1],clamp((h-v[i])/max(v[i+1]-v[i],1e-9)))
}
class Reference{
 constructor(bank,angle,z){
  Object.assign(this,{bank,angle,z,speed:0,phase:0,mode:0,prev:0,blend:0,desired:0})
 }
 bankAt(k){
  const a=this.bank,v=a[k+'_v'],L=a[k+'_L'],q=a[k+'_q'],t=this.phase*64,j=Math.floor(t);
  let i=0;while(i<v.length-2&&this.speed>v[i+1])i++;
  const w=clamp((this.speed-v[i])/max(v[i+1]-v[i],1e-6));
  const get=(s,f)=>q.slice((s*64+f)*4,(s*64+f+1)*4);
  const at=s=>slerp(get(s,j),get(s,(j+1)%64),t-j);
  return [slerp(at(i),at(i+1),w),mix(v[i],v[i+1],w)/max(1e-5,mix(L[i],L[i+1],w))]
 }
 sample(md){
  const a=this.bank,v=this.speed,f=this.z*100,k=min(99,Math.floor(f)),i=md*101+k;
  let q=slerp(a.path_q.slice(4*i,4*i+4),a.path_q.slice(4*i+4,4*i+8),f-k);
  const p=mix(a.path_pz[i],a.path_pz[i+1],f-k);
  const weights=[smooth((p-.3)/.12)*(1-smooth((p-.58)/.12))*smooth(v/.12),smooth((p-.6)/.12)*smooth(v/.1),
   (1-smooth((p-.22)/.1))*smooth(v/.15)*(md===0)];
  let rate=0,dom=-1;
  for(let n=0;n<3;n++){
   if(!weights[n]&&n)continue;
   const [b,r]=this.bankAt(['crouch','stand','crawl'][n]);
   q=slerp(q,b,weights[n]);if(weights[n]>dom){dom=weights[n];rate=r}
  }
  return [q,v>0?rate:0]
 }
 vmax(){let low=this.mode===0?.54:.40;return mix(low,2.5,this.z)}
 advance([x,y,r,z],first){
  if(z<this.z-1e-6)this.desired=x<0?(y<0?1:2):(y<0?3:0);
  if(!first){
    this.z+=clamp(z-this.z,-.006,.006);
    this.angle=wrap(this.angle+.02*r);
    this.speed+=clamp(min(this.vmax(),hypot(x,y))-this.speed,-.04,.04);
    if(this.z>=.5&&!this.blend&&this.desired!==this.mode){
     this.prev=this.mode;this.mode=this.desired;this.blend=1
    }
  }
  let [q,rate]=this.sample(this.mode);
  if(this.blend){q=slerp(q,this.sample(this.prev)[0],smooth(this.blend));this.blend=max(0,this.blend-.08)}
  if(!first)this.phase=(this.phase+.02*rate)%1;
  return mul(yaw(this.angle),q)
 }
}
export async function loadNets(read,eeOnly=false){
 ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
 const keys=['actor','roc_root_prior','roc_dof_prior','ee_root_prior','ee_predictor'];
 if(eeOnly)keys.splice(1,2);
 const files=await Promise.all(keys.map(k=>read('model/'+k+'.onnx')));
 const nets={};
 for(const [i,k] of keys.entries()){
  const net=await ort.InferenceSession.create(new Uint8Array(files[i]),{executionProviders:['wasm']});
  const meta=net.inputMetadata[0];
  nets[k]=async v=>{
   const tensor=new ort.Tensor('float32',Float32Array.from(v),[1,v.length]);
   const out=await net.run({[meta.name]:tensor});
   return Array.from(out[net.outputNames[0]].data)
  }
 }
 return nets
}
class PropHistory {
 constructor(){this.data=new Float32Array(2325);this.reset=true}
 push(feature,count){
  if(this.reset){for(let i=0;i<24;i++)this.data.set(feature,i*93);this.reset=false}
  if(count%10===0){this.data.copyWithin(0,93,2232);this.data.set(feature,2139)}
  this.data.set(feature,2232);return this.data
 }
}
export class Policy{
 constructor(p,nets){
  Object.assign(this,{p,nets,tick:0,st:0,limb:0,tw:false,last:Array(29).fill(0),wr:[.5,.5,.5,.5],
   hist:new Float32Array(720),roc:new PropHistory(),eeRoot:new PropHistory()})
 }
 operator(s,c){
  const {angle,ee,sole,height}=s,tw=c.mode===5;
  if(!this.tick){this.goals=ee.slice();this.z0=height;this.angle=angle}
  if(!this.tw){
    let goal=rot(yaw(this.angle-angle),this.goals[this.limb]);
    if(this.prev){
      const d=[0,0,height-this.prev.height];let w=0;
      sole.forEach((v,i)=>{
       const p=this.prev.sole[i],g=max(p[2]-this.prev.floor,v[2]-s.floor),b=Math.exp(-g/.002);
       w+=b;d[0]+=(p[0]-v[0])*b;d[1]+=(p[1]-v[1])*b
      });
      if(w>1e-5){d[0]/=w;d[1]/=w}
      goal=sub(goal,rot(yaw(-angle),d))
    }
    this.goals[this.limb]=goal;this.prev=s
  }else this.prev=null;
  this.angle=angle;
  const dz=v=>abs(v)<.05?0:v;
  if(tw){
   const entering=!this.tw;
   if(entering){
    this.z=zFor(height,this.p.z_tables);this.ref=new Reference(this.p.bank,angle,this.z);
    this.wristHold=this.z>.2;this.handTargets=ee.slice(0,2);this.roc.reset=true
   }
   this.z=clamp(this.z+.006*c.z);
   this.cmd=[dz(c.y),-dz(c.x),-.7*dz(c.r),this.z];
   this.anchor=this.ref.advance(this.cmd,entering);
   this.wristHold=this.wristHold&&this.ref.z>.2
  }else{
   if(this.tw||c.align){this.eeRoot.reset=true;this.goals=ee.slice();this.z0=height}
   const l=this.limb=c.mode-1;
   this.goals[l]=add(this.goals[l],[.01*dz(c.y),-.01*dz(c.x),.01*dz(c.z)]);
   if(l<2&&c.key&&c.key!=='-'&&(!c.slow||this.tick%3===0)){
    const roll=c.key===c.key.toLowerCase(),i=l+(roll?0:2);
    const limits=this.p.wrist[roll?'wrist_roll_pos':'wrist_yaw_pos'];
    this.wr[i]=clamp(this.wr[i]+(c.key.toLowerCase()==='e'?1:-1)*PI/180/(limits.soft_hi[l]-limits.soft_lo[l]))
   }
  }
  this.tw=tw
 }
 async step(q,v,imu,gyro,c){
  imu=unit(imu);
  const s=this.s=sense(this.p.g,q,imu),{ee,angle,height,gravity}=s;
  this.operator(s,c);
  const {tw,goals,wr,last,p,nets}=this,rel=sub(q,p.default_joint_pos),base=[...rel,...v,...gyro,...last];
  const prop=[...base,...gravity],mask=[0,1,2,3].map(i=>+(i===this.limb));
  let pose,prior,orient;
  if(tw){
   const f=this.ref;
   pose=await nets.roc_dof_prior([...base,f.z,f.speed/f.vmax(),f.angle/PI]);
   prior=await nets.roc_root_prior(this.roc.push(prop,this.tick+1));orient=this.anchor
  }else{
   prior=await nets.ee_root_prior(this.eeRoot.push(prop,++this.st));
   const toBody=mul(conj(imu),yaw(angle));
   pose=await nets.ee_predictor([...q,...v,...gyro,...gravity,...last,...mask,...goals.flatMap(e=>rot(toBody,e))]);
   orient=unit(pose.slice(29,33))
  }
  const [w,x,y,z]=unit(mul(conj(imu),orient));
  const r6=[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*y+w*z),1-2*(x*x+z*z),2*(x*z-w*y),2*(y*z+w*x)];
  const a=new Float32Array(1239),h=new Float32Array(60);
  const joints=pose.slice(0,29);
  a.set(prior.slice(0,3),337);a[350]=prior[3];a.set(wr,351);
  if(tw){
    a.set(prop,215);a.set(joints,308);a.set(this.cmd,340);a.set(r6,344);a[355]=a[356]=1;
  }else{
    a.set([...gravity,...gyro,...rel,...v,...last,...joints,...mask]);a[150]=height;
    a[204]=this.z0;a.set(r6,205);a.set(wr,211);
    if(this.prevEE)a.set(sub(ee.flat(),this.prevEE).map(x=>x*50),507)
  }
  for(let i=0;i<(tw?(this.wristHold?2:0):4);i++){
   const g=tw?this.handTargets[i]:goals[i];
   a.set(ee[i],126+3*i);a.set(g,138+3*i);
   const err=sub(g,ee[i]);
   a.set(err.map(x=>clamp(x/.25,-1,1)),180+3*i);a.set(err.map(x=>clamp(x/.02,-1,1)),192+3*i)
  }
  this.prevEE=tw?null:ee.flat();
  if(!tw){
   for(let i=0;i<12;i++)h[i]=a[138+i]-a[126+i];
   h.set(a.subarray(507,519),12);h.set(gyro,24);h.set(last,27);h.set(mask,56)
  }
  if(!this.tick)for(let i=0;i<12;i++)this.hist.set(h,i*60);
  else{this.hist.copyWithin(0,60);this.hist.set(h,660)}
  if(!tw)a.set(this.hist,519);
  this.tick++;this.obs=a;
  this.last=await nets.actor(a);
  return this.last.map((f,i)=>p.default_joint_pos[i]+f*p.action_scale[i])
 }
}

