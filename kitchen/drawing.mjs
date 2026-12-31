import moduleFactory from './vendor/mujoco/mujoco.js';
import {Policy,loadNets} from './policy.mjs';
import {neutral,read,unpack} from './physics.mjs';

// World-assisted target conversion for this demo only. The camera looks along -X.
class DrawingPolicy extends Policy {
 operator(s,c){
  super.operator(s,c);
  const [x,y,z]=c.relative,cs=Math.cos(s.angle),sn=Math.sin(s.angle);
  this.goals[0]=[cs*x+sn*y,cs*y-sn*x,z];
 }
}
export async function studioPhysics(loader=read){
 const decode=b=>new TextDecoder().decode(b);
 const [mj,xml,p,nets]=await Promise.all([moduleFactory(),loader('model/drawing.gz').then(unpack).then(decode),
   loader('model/config.json').then(b=>JSON.parse(decode(b))),loadNets(loader,true)]);
 // A rigid, non-colliding 4 cm radius load centred on the tracked wrist.
 const scene=xml.replace('<body name="right_dex1_base_link"',
  '<body name="drawing_load"><inertial pos="0 0 0" mass="0" diaginertia="0 0 0"/></body><body name="right_dex1_base_link"');
 const model=mj.MjModel.from_xml_string(scene.replace('<compiler ','<compiler usethread="false" '));
 const d=new mj.MjData(model);
 const q=[],v=[];
 for(let j=0;j<31;j++){
  const id=model.actuator_trnid[2*j];
  q.push(model.jnt_qposadr[id]);v.push(model.jnt_dofadr[id]);
 }
 const wrist=mj.mj_name2id(model,mj.mjtObj.mjOBJ_BODY.value,'right_wrist_yaw_link');
 const torso=mj.mj_name2id(model,mj.mjtObj.mjOBJ_BODY.value,'torso_link');
 if(torso<0||wrist<0||model.nq!==40||model.nu!==31)throw Error('Drawing scene mismatch');
 const load=mj.mj_name2id(model,mj.mjtObj.mjOBJ_BODY.value,'drawing_load');
 if(load<0||model.body_parentid[load]!==wrist)throw Error('Missing wrist load');
 const scratch=new mj.MjData(model);
 let payload=0;
 function setPayload(kg){
  if(!Number.isFinite(kg)||kg<0||kg===payload)return;
  model.body_mass[load]=kg;
  model.body_inertia.fill(.4*kg*.04**2,3*load,3*load+3);
  // Recompute model constants without resetting the live pose or policy history.
  mj.mj_setConst(model,scratch);
  mj.mj_forward(model,d);
  payload=kg;
 }
 let policy;
 function reset(){
  mj.mj_resetData(model,d);
  d.qpos.set([0,0,.76,1,0,0,0]);
  p.default_joint_pos.forEach((x,i)=>d.qpos[q[i]]=x);
  mj.mj_forward(model,d);
  policy=new DrawingPolicy(p,nets);
 }
 function state(){
  return {payload,pose:[...d.qpos.slice(0,7),...q.slice(0,29).map(i=>d.qpos[i])],
   torso:Array.from(d.xipos.slice(3*torso,3*torso+3)),
   wrist:Array.from(d.xpos.slice(wrist*3,wrist*3+3)),tick:policy.tick};
 }
 async function step(target,force=null){
  const input={...neutral,mode:1,relative:target.map((x,i)=>x-d.qpos[i])};
  const joints=await policy.step(q.slice(0,29).map(i=>d.qpos[i]),v.slice(0,29).map(i=>d.qvel[i]),
    Array.from(d.qpos.slice(3,7)),Array.from(d.qvel.slice(3,6)),input);
  if(!joints.every(Number.isFinite))throw Error('Nonfinite action');
  // World-frame force at the torso centre of mass, with no applied torque.
  const before=d.time;
  if(force)d.xfrc_applied.set(force,6*torso);
  for(let k=0;k<10;k++){
   const a=d.qpos,b=d.qvel,u=d.ctrl;
   for(let j=0;j<29;j++)u[j]=p.stiffness[j]*(joints[j]-a[q[j]])-p.damping[j]*b[v[j]];
   u[29]=-3-10*b[v[29]];u[30]=5-10*b[v[30]];
   mj.mj_step(model,d);
  }
  if(force)d.xfrc_applied.fill(0,6*torso,6*torso+6);
  if(Math.abs(d.time-before-.02)>1e-6)throw Error('Simulation restarted');
  mj.mj_forward(model,d);
  return state();
 }
 reset();
 return {step,state,reset,setPayload};
}
