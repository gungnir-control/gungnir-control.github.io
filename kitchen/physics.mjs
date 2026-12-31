import mod from './vendor/mujoco/mujoco.js';
import {loadNets,Policy} from './policy.mjs';
export const neutral={mode:5,x:0,y:0,z:0,r:0,left:true,right:false,cam:0,key:'-',pause:false,align:false};
export async function read(path){
 const r=await fetch(new URL(path,import.meta.url));
 if(!r.ok)throw Error(path+' HTTP '+r.status);
 return r.arrayBuffer()
}
export async function unpack(b){
 const a=new Uint8Array(b);
 return a[0]===31&&a[1]===139?new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():b
}
export async function create(loader=read){
 const [mj,p,nets,xml]=await Promise.all([mod(),loader('model/config.json').then(x=>JSON.parse(new TextDecoder().decode(x))),loadNets(loader),loader('model/physics.gz').then(unpack)]);
 const m=mj.MjModel.from_xml_string(new TextDecoder().decode(xml).replace('<compiler ', '<compiler usethread="false" ')),d=new mj.MjData(m);
 if(m.nq!==233||m.nu!==31||m.ncam!==3||m.nbody!==388||m.neq!==2)throw Error('Scene mismatch');
 const q=[],v=[];
 for(let i=0;i<31;i++){let j=m.actuator_trnid[2*i];q.push(m.jnt_qposadr[j]);v.push(m.jnt_dofadr[j])}
 const salt=mj.mj_name2id(m,mj.mjtObj.mjOBJ_JOINT.value,'salt_shaker_front_group_joint0');
 const drawer=mj.mj_name2id(m,mj.mjtObj.mjOBJ_JOINT.value,'stack_3_main_group_3_slidejoint');
 if(salt<0||drawer<0)throw Error('Missing kitchen joints');
 const api={d,m,q,v,drawer:m.jnt_qposadr[drawer],salt:m.jnt_qposadr[salt],
 reset(station){
  mj.mj_resetData(m,d);
  p.default_joint_pos.forEach((x,j)=>d.qpos[q[j]]=x);
  const start=[[3.1,-2],[3.187,-1.46],[3.114,-1.405]][station];
  d.qpos.set([...start,.76,Math.SQRT1_2,0,0,Math.SQRT1_2],193);
  d.qpos.set([3.34,-.555,.971],this.salt);
  this.policy=new Policy(p,nets);
  mj.mj_forward(m,d)
 },
 async step(input){
  const a=d.qpos,b=d.qvel;
  const cmd=await this.policy.step(q.slice(0,29).map(i=>a[i]),v.slice(0,29).map(i=>b[i]),Array.from(a.slice(196,200)),Array.from(b.slice(181,184)),input);
  if(cmd.length!==29||!cmd.every(Number.isFinite))throw Error('Policy output');
  for(let k=0;k<10;k++){
   const ctrl=d.ctrl,pose=d.qpos,vel=d.qvel;
   for(let j=0;j<29;j++)ctrl[j]=p.stiffness[j]*(cmd[j]-pose[q[j]])-p.damping[j]*vel[v[j]];
   ctrl[29]=(input.left?-3:5)-10*vel[v[29]];
   ctrl[30]=(input.force??(input.right?-16:5))-10*vel[v[30]];
   mj.mj_step(m,d)
  }
  return cmd
 }};
 return api
}

