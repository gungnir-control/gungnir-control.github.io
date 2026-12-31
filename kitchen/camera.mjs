// Onboard optical frames come directly from mjData.cam_xpos and cam_xmat.
// All triangles are in their original body frame, in one immutable interleaved buffer.
import {read,unpack} from './physics.mjs';
const vs='#version 300 es\n'+String.raw`
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in float body;
layout(location=2) in vec3 normal;
layout(location=3) in float layer;
layout(location=4) in vec2 texcoord;
layout(location=5) in vec4 rgba;
uniform highp sampler2D transforms;
uniform mat3 camera;
uniform vec3 eye;
uniform vec2 focal;
uniform int housing;
out vec3 N;out vec3 V;out vec3 UV;out vec4 tint;
void main(){
 int i=int(body);
 if(i==housing){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec4 x=texelFetch(transforms,ivec2(0,i),0),y=texelFetch(transforms,ivec2(1,i),0),z=texelFetch(transforms,ivec2(2,i),0);
 mat3 r=mat3(x.xyz,y.xyz,z.xyz);
 vec3 P=(position/4096.)*r+vec3(x.w,y.w,z.w);
 V=eye-P;N=normal*r;UV=vec3(texcoord,layer);tint=rgba;
 if(i==19)UV.xy*=vec2(3.08,2.0);
 vec3 c=camera*(-V);
 gl_Position=vec4(c.xy*focal,-1.0002*c.z-.004,-c.z);
}`;
const fs='#version 300 es\n'+String.raw`
precision highp float;
uniform highp sampler2DArray maps;
in vec3 N;in vec3 V;in vec3 UV;in vec4 tint;
out vec4 frag;
void main(){
 vec3 n=normalize(N),v=normalize(V);
 if(dot(n,v)<0.) n=-n;
 vec3 col=tint.rgb;
 if(UV.z>.5)col*=texture(maps,UV).rgb;
 vec3 key=normalize(vec3(.45,-.55,.95));
 float k=dot(key,n),l=dot(v,n);
 vec3 light=vec3(.70+.20*max(0.,n.z)+.22*max(k,0.)+.16*l);
 float spec=.10*pow(max(0.,dot(n,normalize(key+v))),30.);
 frag=vec4(col*light+vec3(spec),1.);
}`;
export async function camera(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:false});
 if(!gl)throw Error('WebGL 2 is required');
 const program=gl.createProgram();
 for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(program,s)
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
 const [vertices,tiles]=await Promise.all([read('model/kitchen.gz').then(unpack),read('model/tiles.bin')]);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
 const loc=n=>gl.getUniformLocation(program,n);
 [[3,gl.SHORT,false,0],[1,gl.UNSIGNED_SHORT,false,6],[3,gl.BYTE,true,8],[1,gl.UNSIGNED_BYTE,false,11],[2,gl.HALF_FLOAT,false,12],[4,gl.UNSIGNED_BYTE,true,16]].forEach(([count,t,norm,offset],i)=>{
  gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,count,t,norm,20,offset)
 });
 const td=new DataView(tiles),blobs=[];
 for(let pos=0;pos<td.byteLength;){
  const len=td.getUint32(pos,true);pos+=4;
  blobs.push(new Blob([new Uint8Array(tiles,pos,len)],{type:'image/webp'}));pos+=len
 }
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D_ARRAY,gl.createTexture());
 gl.texStorage3D(gl.TEXTURE_2D_ARRAY,9,gl.RGBA8,384,384,blobs.length+1);
 gl.uniform1i(loc('maps'),1);
 for(let i=0;i<blobs.length;i+=10){
  await Promise.all(blobs.slice(i,i+10).map(async(b,j)=>{
   const image=await createImageBitmap(b);
   gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,1+i+j,384,384,1,gl.RGBA,gl.UNSIGNED_BYTE,image);image.close()
  }))
 }
 gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,3,388);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 gl.uniform1i(loc('transforms'),0);
 const T=new Float32Array(388*12),L=[loc('camera'),loc('eye'),loc('focal'),loc('housing')];
 return (m,d,cam)=>{
  const p=d.xpos,r=d.xmat;
  for(let i=0;i<388*3;i++){T[4*i]=r[3*i];T[4*i+1]=r[3*i+1];T[4*i+2]=r[3*i+2];T[4*i+3]=p[i]}
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,3,388,gl.RGBA,gl.FLOAT,T);
  function paint(index,x,y,width,height){
   gl.viewport(x,y,width,height);
   gl.uniformMatrix3fv(L[0],false,d.cam_xmat.subarray(9*index,9*index+9));
   gl.uniform3fv(L[1],d.cam_xpos.subarray(3*index,3*index+3));
   const focal=1/Math.tan(m.cam_fovy[index]*Math.PI/360);
   gl.uniform2f(L[2],focal*height/width,focal);
   gl.uniform1i(L[3],[-1,376,387][index]);
   gl.clearColor(.96,.96,.96,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   gl.drawArrays(gl.TRIANGLES,0,vertices.byteLength/20)
  }
  paint(cam,0,0,canvas.width,canvas.height);
  if(m.demo&&cam===0){
   const w=416,h=234,x=canvas.width-w-20,y=canvas.height-h-20;
   gl.enable(gl.SCISSOR_TEST);gl.scissor(x-3,y-3,w+6,h+6);
   paint(2,x,y,w,h);
   gl.disable(gl.SCISSOR_TEST)
  }
 }
}
