import {studioPhysics} from './drawing.mjs';

// Command samples are bounded by simulated distance per tick, independent of pointer frequency.
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let pendingReset=false,env,revision=0,queue=[],head=0,goal,hold=0,paused=false,running=false,stroke=-1;
// 8 ticks = 80 substeps = 160 ms. Simulate recovery even when the pen is idle.
const pushTicks=8,recoveryTicks=65;
let lastInk=null,transfer=null,hand='right',push=null,landed=0,kg=0,settle=0;
function reset(){
 lastInk=transfer=null;push=null;landed=settle=0;env.setPayload(kg);
 env.reset(hand);goal=env.state().wrist;
 queue=[];head=hold=0;stroke=-1;
 postMessage({revision,...env.state(),status:'ready'});
}
function fail(e){postMessage({revision,status:'error',message:String(e)})}
async function run(){
 if(!env||running||paused)return;
 running=true;
 let next=performance.now();
 try{
  while(pendingReset||(!paused&&(head<queue.length||hold||push||landed||settle||transfer||(!landed&&env.state().hand!==hand)))){
   if(pendingReset){
    pendingReset=false;
    const saved=queue;
    reset();queue=saved;
    continue;
   }
   // Switch only between policy ticks. Keep the original world-space pen
   // target and stroke cursor frozen while the incoming wrist catches up.
   const before=env.state();
   if(!landed&&before.hand!==hand){
    env.selectHand(hand);
    const start=env.state().wrist;
    const touching=lastInk!==null&&queue[head]?.[2]===stroke;
    const end=transfer?.end??(touching?lastInk:stroke>=0||head<queue.length?goal:start);
    const distance=Math.hypot(...end.map((v,i)=>v-start[i]));
    transfer={start,end,from:before.leftShare,age:0,ticks:Math.max(20,Math.ceil(distance/.0075))};
   }
   if(transfer){
    const t=Math.min(1,++transfer.age/transfer.ticks),w=t*t*(3-2*t);
    goal=transfer.start.map((v,i)=>v+(transfer.end[i]-v)*w);
    const u=Math.min(1,transfer.age/20);
    env.setPayload(kg,transfer.from+(Number(hand==='left')-transfer.from)*u*u*(3-2*u));
   }else env.setPayload(kg);
   if(settle)settle--;
   const id=revision;
   const point=queue[head];
   let ink=-1;
   // Positive holds settle before contact. Negative holds finish the stroke unless new samples arrive.
   if(transfer){ink=-1}
   else if(hold>0){hold--;if(!hold)ink=stroke}
   else if(hold<0&&(!point||point[2]!==stroke)){ink=stroke;hold++}
   else if(point){
    hold=0;
    const [y,z,k]=point,move=k!==stroke;
    const end=[.37,y,z];
    const dist=Math.hypot(...end.map((x,i)=>x-goal[i]));
    const fraction=Math.min(1,(move ? .009 : .0075)/Math.max(1e-8,dist));
    goal=end.map((x,i)=>goal[i]+fraction*(x-goal[i]));
    if(!move)ink=k;
    if(fraction===1){
     head++;
     if(move){stroke=k;hold=9}
     else if(head===queue.length||queue[head][2]!==k)hold=-5;
    }
   }
   const active=push;
   const force=active&&active.age<pushTicks?active.vector:null;
   const state=await env.step(goal,force);
   if(id!==revision)continue
   if(!state.pose.every(Number.isFinite))throw Error('Unstable simulation');
   // Keep rendering a fall through impact, including the bounce.
   if(active&&state.pose[2]>1.1)active.airborne=true;
   if((state.pose[2]<.32||(active?.airborne&&state.pose[2]<.7))&&!landed){
    landed=1;queue=[];hold=head=0;
   }else if(landed)landed++;
   const fall=landed>65&&(!active||active.age>=pushTicks);
   const changing=!!transfer;
   if(ink>=0)lastInk=state.wrist;
   else if(!changing)lastInk=null;
   if(landed)transfer=null;
   if(transfer&&transfer.age>=transfer.ticks){
    const error=Math.hypot(...state.wrist.map((v,i)=>v-transfer.end[i]));
    if(error<.012||transfer.age>=transfer.ticks+85){
     goal=transfer.end;
     transfer=null;
    }
   }
   const idle=head===queue.length&&!hold&&!changing;
   const effect=active?{vector:active.vector,newtons:active.newtons,age:active.age,applied:!!force}:null;
   if(active){
    const age=++active.age;
    if(state.pose[2]>1.05)active.lastAir=age;
    if(age>=pushTicks+recoveryTicks&&age-(active.lastAir||0)>50)push=null;
   }
   const done=idle&&!push&&!settle;
   postMessage({revision,...state,changing,ink,goal,effect,cooldown:!!push||!!landed,status:fall?'fall':force?'push':landed?'landing':state.pose[2]>1.05?'air':changing?'switching':idle&&(push||settle)?'recovery':done?(stroke<0?'ready':'done'):ink<0?'moving':'writing'});
   if(fall){push=null;queue=[];head=hold=0;break}
   if(done){queue=[];head=0}
   next=Math.max(next+20,performance.now()-15);
   await sleep(Math.max(0,next-performance.now()));
  }
 }catch(e){fail(e)}finally{running=false}
}
onmessage=({data:m})=>{
 if(m.type==='pause'){paused=m.value;if(!paused)run();return}
 if(m.type==='hand'&&m.revision===revision){
  hand=m.hand==='left'?'left':'right';
  if(!landed)run();
  return;
 }
 if(m.type==='payload'){
  if(!Number.isFinite(m.kg)||m.kg<0)return;
  kg=m.kg;
  if(env&&!landed){settle=60;run()}
  return;
 }
 const liftoff=m.type==='liftoff';
 if((liftoff||m.type==='push')&&m.revision===revision&&env&&!pendingReset&&!push&&!landed){
  const angle=Math.random()*2*Math.PI;
  const newtons=liftoff?3000:Math.min(200,m.newtons);
  if(!Number.isFinite(newtons)||newtons<1)return;
  const upward=liftoff||m.launch;
  const horizontal=upward?newtons*Math.SQRT1_2:newtons;
  push={newtons,vector:[horizontal*Math.cos(angle),horizontal*Math.sin(angle),upward?horizontal:0],age:0};
  run();return;
 }
 if(m.type==='reset'){
  hand=m.hand==='left'?'left':'right';
  revision=m.revision;
  queue=[];
  if(running)pendingReset=true;else if(env)reset();
 }else if(m.type==='points'&&m.revision===revision&&(!landed||pendingReset)){
  for(const p of m.points)queue.push(p);
  run();
 }
};
studioPhysics().then(e=>{
 env=e;
 const saved=queue;reset();queue=saved;run();
}).catch(fail);
