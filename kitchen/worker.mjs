// Worker owns both WASM instances. The UI can drop pictures, never physics substeps.
import {create,neutral} from './physics.mjs';
let env,cmd={...neutral},reset=0,frame=true,last=0,updated=0,busy=false;
let demo='',runs;
onmessage=({data:m})=>{
 if(m.type==='ack'){frame=true;return}
 if(m.type==='reset'){reset=m.station;demo=m.demo||'';frame=true;return}
 if(m.type==='manual'){demo='';return}
 if(m.type==='input'){
  cmd={...m.value,align:cmd.align||m.value.align};updated=performance.now();return
 }
 if(m.type==='start'&&!busy){
  busy=true;reset=m.station;demo=m.demo||'';
  loop().catch(e=>{console.error(e);postMessage({type:'error',reason:String(e.message||e).slice(0,180)})})
 }
};
const wait=t=>new Promise(resolve=>setTimeout(resolve,t));
async function loop(){
 [env,runs]=await Promise.all([create(),fetch('./model/free.json').then(r=>r.json())]);
 let n=0,base=0,hz=0,target=0;
 for(;;){
  if(reset!==null){env.reset(reset);reset=null;base=target=performance.now();n=hz=0}
  const now=performance.now();
  if(cmd.pause){target=base=now;n=0;await wait(40);continue}
  let c={...cmd};cmd.align=0;
  if(now-updated>400)Object.assign(c,{x:0,y:0,z:0,r:0,key:'-'});
  if(demo){
   const row=runs[demo][env.policy.tick];
   if(row){
    const [x,y,z,key,force]=row;
    c={...neutral,mode:1,x,y,z,key,force,right:force<0}
   }else{demo='';postMessage({type:'complete'})}
  }
  await env.step(c);
  n++;
  const t=performance.now();
  if(t-base>=700){hz=1000*n/(t-base);n=0;base=t}
  if(frame&&t-last>30){
   frame=false;last=t;
   const {d,m,policy}=env;
   const data={xpos:new Float32Array(d.xpos),xmat:new Float32Array(d.xmat),cam_xpos:new Float32Array(d.cam_xpos),cam_xmat:new Float32Array(d.cam_xmat)};
   postMessage({type:'state',data,demo,stick:[c.x,c.y,c.key,c.z],cam_fovy:new Float32Array(m.cam_fovy),height:policy.s.height,mode:c.mode,
    left:c.left,right:c.right,hz,tick:policy.tick,fall:policy.s.gravity[2]>-.48},Object.values(data).map(v=>v.buffer))
  }
  target=Math.max(target+20,t-25);
  await wait(Math.max(0,target-performance.now()))
 }
}
