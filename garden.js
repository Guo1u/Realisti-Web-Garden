import * as THREE from './three.module-ce1fa418de.js';
import { OrbitControls } from './OrbitControls-72dd8a10bb.js';
import { Reflector } from './Reflector-5b2cde84c3.js';

import { EffectComposer } from './EffectComposer-50bbdc8e4a.js';
import { RenderPass } from './RenderPass-9c1ab86f3e.js';
import { SSAOPass } from './SSAOPass-414d2d6514.js';
import { OutputPass } from './OutputPass-cdab9d90ca.js';

import { ShaderPass } from './ShaderPass-179923093a.js';
import { FXAAShader } from './FXAAShader-f9d89e30c6.js';
import { RGBELoader } from './RGBELoader-3f0b5d6f56.js';

// A repeatable, entirely local garden. Dimensions are metres.
const boot=window.gardenBoot;
boot.step('正在初始化 WebGL 2');
const unavailable=[];
const assetRoot='./';
async function optionalAsset(load,name){
 let timer;
 try{
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('下载超时')),30000)});
  return await Promise.race([load(assetRoot+name),timeout]);
 }catch(error){
  unavailable.push(name);
  console.warn('资源不可用，启用默认材质或照明',name,error);
  return null;
 }finally{clearTimeout(timer)}
}
let seed=8743; const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const rand=(a,b)=>a+(b-a)*rnd(), pick=a=>a[Math.floor(rnd()*a.length)];
const clamp=THREE.MathUtils.clamp, lerp=THREE.MathUtils.lerp;
const scene=new THREE.Scene();
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;renderer.outputColorSpace=THREE.SRGBColorSpace;
document.querySelector('#scene').appendChild(renderer.domElement);
const camera=new THREE.PerspectiveCamera(42,innerWidth/innerHeight,.08,180);
camera.position.set(28,21,31);
const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(-.1,1,-1);controls.enableDamping=true;controls.dampingFactor=.065;controls.minDistance=2.5;controls.maxDistance=64;controls.maxPolarAngle=Math.PI*.48;controls.minPolarAngle=.12;controls.zoomSpeed=.7;controls.panSpeed=.6;if(innerWidth/innerHeight<.8){camera.fov=58;camera.position.multiplyScalar(1.3);camera.updateProjectionMatrix();}
boot.step('正在载入天空与材质');
const skyRequest=optionalAsset(async url=>{
 const response=await fetch(url);
 if(!response.ok||response.headers.get('content-type')?.includes('text/html')){
  throw new Error('天空贴图返回了错误内容 · HTTP '+response.status);
 }
 const {data,width,height,type}=new RGBELoader().parse(await response.arrayBuffer());
 const sky=new THREE.DataTexture(data,width,height,THREE.RGBAFormat,type);
 sky.colorSpace=THREE.LinearSRGBColorSpace;
 sky.minFilter=sky.magFilter=THREE.LinearFilter;
 sky.flipY=true;sky.needsUpdate=true;
 return sky;
},'overcast-sky.hdr');
const hemi=new THREE.HemisphereLight(0xd6e4e5,0x4c5840,2.5);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffeed5,3.2);sun.position.set(-15,27,12);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);Object.assign(sun.shadow.camera,{left:-25,right:25,top:22,bottom:-22,near:1,far:80});sun.shadow.normalBias=.035;sun.shadow.bias=-.00015;sun.shadow.radius=4;scene.add(sun);
const fill=new THREE.DirectionalLight(0xc5dbec,.65);fill.position.set(15,13,-15);scene.add(fill);
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;const skyDay=new THREE.Color('#dce3da'),skyNight=new THREE.Color('#142630');scene.background=skyDay.clone();scene.fog=new THREE.FogExp2(skyDay,.007);

// Spatially resolved grain, pores, mortar, moss and weathering feed both PBR
// base colour and independent roughness/bump maps when photo maps are absent.
function textureSet(type,base,size=512){
 const c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d');
 const im=ctx.createImageData(size,size);let rgb;
 // Work directly in sRGB to retain low-contrast material variation.
 const css=new THREE.Color(base).getHexString();rgb=[0,2,4].map(i=>parseInt(css.slice(i,i+2),16));
 const field=new Float32Array(size*size);for(let i=0;i<field.length;i++)field[i]=rnd();
 const noise=(x,y)=>field[((y+size)%size)*size+(x+size)%size];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){let n=noise(x,y),v=0;
  if(type==='wood'){let bend=Math.sin(y*.018)*5+Math.sin(y*.053)*2;v=Math.sin(x*.17+bend+Math.sin(x*.022)*3)*10+Math.sin(x*.8+bend)*4+(n-.5)*13;let k=Math.sin((x+Math.sin(y*.015)*8)*.052);v+=k*7;}
  else if(type==='stone'||type==='rock'){v=(n-.5)*30+Math.sin(x*.041+Math.sin(y*.015)*3)*6+Math.sin(y*.052)*4;if(n>.978)v-=36;}
  else if(type==='plaster'){v=(n-.5)*14+Math.sin(y*.014+x*.009)*5;v-=Math.pow(y/size,8)*20;}
  else if(type==='tile'){v=(n-.5)*19+Math.sin(y*.24)*2+Math.sin(x*.021+y*.015)*8;}
  else if(type==='earth'){v=(n-.5)*30+Math.sin(x*.027)*Math.cos(y*.023)*13;}
  else if(type==='paper'){v=(n-.5)*10+Math.sin(x*1.4)*2;}
  else{v=(n-.5)*15;}
  const i=(y*size+x)*4;im.data[i]=clamp(rgb[0]+v,0,255);im.data[i+1]=clamp(rgb[1]+v,0,255);im.data[i+2]=clamp(rgb[2]+v,0,255);im.data[i+3]=255;
 }ctx.putImageData(im,0,0);
 if(type==='stone'||type==='rock'){for(let i=0;i<45;i++){ctx.strokeStyle='rgba(32,42,29,.11)';ctx.lineWidth=rand(.2,1);ctx.beginPath();let x=rand(0,size),y=rand(0,size);ctx.moveTo(x,y);for(let j=0;j<8;j++){x+=rand(-30,30);y+=rand(3,24);ctx.lineTo(x,y)}ctx.stroke();}for(let i=0;i<280;i++){ctx.fillStyle=`rgba(57,74,32,${rand(.04,.16)})`;ctx.beginPath();ctx.ellipse(rand(0,size),rand(0,size),rand(1,9),rand(1,5),rand(0,6),0,7);ctx.fill();}}
 if(type==='wood'){for(let i=0;i<85;i++){ctx.strokeStyle=`rgba(34,21,12,${rand(.04,.2)})`;ctx.lineWidth=rand(.2,1.2);ctx.beginPath();const x=rand(0,size),y=rand(0,size);ctx.moveTo(x,y);ctx.bezierCurveTo(x+2,y+40,x-3,y+80,x+rand(-3,3),y+rand(100,350));ctx.stroke();}}
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),8);
 const bump=map.clone();bump.colorSpace=THREE.NoColorSpace;
 return {map,bumpMap:bump};
}
function mat(type,color,rough=.7,extra={}){const maps=textureSet(type,color);return new THREE.MeshPhysicalMaterial({...maps,roughness:rough,bumpScale:type==='wood'?.012:.025,...extra});}
const M={
 wood:mat('wood','#5d4030',.47),darkwood:mat('wood','#352c22',.48),beam:mat('wood','#644a35',.58),freshwood:mat('wood','#806447',.48),
 stone:mat('stone','#7a8075',.47),stoneLight:mat('stone','#a1a397',.64),base:mat('stone','#6e7569',.8),rock:mat('rock','#858b7e',.82),rockDark:mat('rock','#5d695a',.8),
 plaster:mat('plaster','#e4e1d1',.89),tile:mat('tile','#464e48',.39),tile2:mat('tile','#59605a',.43),tile3:mat('tile','#363f39',.46),
 earth:mat('earth','#565e3f',.96),soil:mat('earth','#474a35',.96),moss:mat('earth','#687543',.96),
 floor:mat('stone','#85867b',.52),paper:mat('paper','#d3bf8e',.93),linen:mat('paper','#bcbca2',.95),
 ceramic:new THREE.MeshPhysicalMaterial({color:'#9aaea0',roughness:.23,metalness:.04,clearcoat:.35,clearcoatRoughness:.2}),
 porcelain:new THREE.MeshPhysicalMaterial({color:'#c8cdc1',roughness:.22,clearcoat:.45}),
 bronze:mat('stone','#605b3a',.54,{metalness:.68}),ink:new THREE.MeshStandardMaterial({color:'#262c25',roughness:.72}),
 red:new THREE.MeshStandardMaterial({color:'#774334',roughness:.8}),
 paperLight:new THREE.MeshStandardMaterial({color:'#dccc9a',roughness:.8,emissive:'#ffb44e',emissiveIntensity:.2}),
 flame:new THREE.MeshBasicMaterial({color:'#ffdf9a'}),
};
const leaves=['#536c35','#617b42','#3c5c34','#78914d','#465f31','#7c8750'].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.91,side:THREE.DoubleSide}));
const bambooLeaves=['#516a36','#6c8241','#82934d'].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.84,side:THREE.DoubleSide}));
const redLeaves=['#8d5c37','#9d6c3c','#6e6937','#ab8148'].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.88,side:THREE.DoubleSide}));
const loading=new THREE.TextureLoader();
const mapsByName=new Map(), variants=new Map();
let finished=0;
async function textureFor(name,repeat){
 if(!mapsByName.has(name)){
  mapsByName.set(name,optionalAsset(url=>loading.loadAsync(url),name).then(texture=>{
   boot.step('正在载入材质 · '+(++finished)+' / '+mapsByName.size);
   return texture;
  }));
 }
 const source=await mapsByName.get(name);
 if(!source)return null;
 const key=name+':'+repeat;
 if(!variants.has(key)){
  const t=source.clone();
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.repeat.set(repeat,repeat);
  t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  if(name.endsWith('_Diffuse.jpg'))t.colorSpace=THREE.SRGBColorSpace;
  variants.set(key,t);
 }
 return variants.get(key);
}
async function pbr(material,id,tint,repeat=1,wet=false){
 const [diffuse,rough,normal,ao]=await Promise.all(['Diffuse','Rough','nor_gl','AO'].map(k=>textureFor(`${id}_${k}.jpg`,repeat)));
 if(!diffuse)return;
 material.map=diffuse;material.roughnessMap=rough;material.normalMap=normal;
 material.aoMap=ao;material.aoMapIntensity=.6;material.normalScale=new THREE.Vector2(.4,.4);
 if(normal)material.bumpMap=null;
 material.color.set(tint);material.roughness=wet?.53:.95;material.needsUpdate=true;
}
await Promise.all([pbr(M.wood,'wood_table_001','#d3c6ae'),pbr(M.darkwood,'wood_table_001','#948a73'),pbr(M.beam,'wood_table_001','#c4b79f'),pbr(M.freshwood,'wood_table_001','#d2c4a6'),pbr(M.stone,'slate_floor','#8f9990',1,true),pbr(M.floor,'slate_floor','#b8b8a9',1,true),pbr(M.stoneLight,'slate_floor','#ccccbc'),pbr(M.rock,'rock_face','#8b9584'),pbr(M.rockDark,'rock_face','#646e56'),pbr(M.base,'rock_face','#a6ad9e',.3),pbr(M.plaster,'plastered_wall_02','#dddccf',2),pbr(M.earth,'aerial_grass_rock','#b9c5aa',.22),pbr(M.soil,'brown_mud_leaves_01','#797962',4),pbr(M.moss,'aerial_grass_rock','#879357',2)]);
boot.step('正在准备天空光照');
const hdri=await skyRequest;
if(hdri){
 const pmrem=new THREE.PMREMGenerator(renderer);
 scene.environment=pmrem.fromEquirectangular(hdri).texture;
 scene.environmentIntensity=.6;
 hdri.dispose();pmrem.dispose();
}
boot.step('正在营造山水与屋宇');
for(const material of [M.stone,M.floor,M.stoneLight,M.tile,M.tile2,M.tile3]){material.clearcoat=.55;material.clearcoatRoughness=.27;material.roughness*=.86;}for(const material of [M.tile,M.tile2,M.tile3])material.side=THREE.DoubleSide;
M.wood.clearcoat=.1;M.wood.clearcoatRoughness=.50;M.wood.roughness=.75;M.ceramic.roughness=.3;M.ceramic.clearcoat=.25;M.porcelain.roughness=.26;
const unitBox=new THREE.BoxGeometry(1,1,1),unitCylinder=new THREE.CylinderGeometry(1,1,1,14),unitSphere=new THREE.IcosahedronGeometry(1,2),sphereSmooth=new THREE.SphereGeometry(1,24,14);
const batches=new Map(),roofGroup=new THREE.Group();scene.add(roofGroup);let buildingRoof=false;
const dummy=new THREE.Object3D(),quat=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
function instance(geo,material,pos,scale,rot=[0,0,0],group=null){const parent=group||(buildingRoof?roofGroup:scene),key=geo.uuid+material.uuid+parent.uuid;let b=batches.get(key);if(!b){b={geo,material,parent,items:[]};batches.set(key,b);}dummy.position.set(...pos);dummy.scale.set(...scale);dummy.rotation.set(...rot);dummy.updateMatrix();b.items.push(dummy.matrix.clone());}
function box(x,y,z,w,h,d,m=M.wood,rot=0){instance(unitBox,m,[x,y,z],[w,h,d],[0,rot,0]);}
function cyl(x,y,z,r,h,m=M.wood,r2=r){if(Math.abs(r-r2)<.001)instance(unitCylinder,m,[x,y,z],[r,h,r]);else{const g=new THREE.CylinderGeometry(r2/r,1,1,10);instance(g,m,[x,y,z],[r,h,r]);}}
function ball(x,y,z,rx,ry,rz,m=M.rock,rot=[0,0,0],geo=unitSphere){instance(geo,m,[x,y,z],[rx,ry,rz],rot);}
function beam(a,b,r,material=M.beam,square=false,width=r){const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),mid=av.clone().add(bv).multiplyScalar(.5),dir=bv.sub(av),len=dir.length();quat.setFromUnitVectors(up,dir.normalize());dummy.position.copy(mid);dummy.quaternion.copy(quat);dummy.scale.set(square?width:r,len,square?r:r);dummy.updateMatrix();const geo=square?unitBox:unitCylinder,parent=buildingRoof?roofGroup:scene,key=geo.uuid+material.uuid+parent.uuid;let bch=batches.get(key);if(!bch){bch={geo,material,parent,items:[]};batches.set(key,bch);}bch.items.push(dummy.matrix.clone());}
function custom(geo,material,x=0,y=0,z=0,rot=null,parent=null){let mesh=new THREE.Mesh(geo,material);mesh.position.set(x,y,z);if(rot)mesh.rotation.set(...rot);mesh.castShadow=true;mesh.receiveShadow=true;(parent||(buildingRoof?roofGroup:scene)).add(mesh);return mesh;}
function flush(){for(const b of batches.values()){const mesh=new THREE.InstancedMesh(b.geo,b.material,b.items.length);b.items.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.castShadow=true;mesh.receiveShadow=true;b.parent.add(mesh);}batches.clear();}
function curveLine(points,r,material){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));return custom(new THREE.TubeGeometry(curve,Math.max(6,points.length*5),r,6,false),material);}
function flatShape(points){const shape=new THREE.Shape();points.forEach((p,i)=>i?shape.lineTo(...p):shape.moveTo(...p));shape.closePath();return shape;}

// A clipped land section and a deliberately asymmetric, excavated pond.
const pondCenter={x:3.7,z:4.2},pondPoints=[];for(let i=0;i<72;i++){let a=i/72*Math.PI*2,r=1+.07*Math.sin(a*3)+.045*Math.cos(a*5);pondPoints.push([pondCenter.x+8.4*r*Math.cos(a),pondCenter.z+5.5*r*Math.sin(a)]);}
const outline=[[-15,-13],[-5,-14],[7,-13.7],[15,-10.3],[16.3,-2],[15.2,8.4],[8.5,13],[-4,13.6],[-14.5,9.5],[-17,1],[-16,-8]];
const landShape=flatShape(outline.map(([x,z])=>[x,-z]));const hole=new THREE.Path();[...pondPoints].reverse().forEach(([x,z],i)=>i?hole.lineTo(x,-z):hole.moveTo(x,-z));landShape.holes.push(hole);
const land=custom(new THREE.ExtrudeGeometry(landShape,{depth:1.1,bevelEnabled:true,bevelThickness:.06,bevelSize:.22,bevelSegments:2}),[M.earth,M.base],0,-.85,0,[-Math.PI/2,0,0]);
const waterShape=flatShape(pondPoints.map(([x,z])=>[x,-z]));const waterGeo=new THREE.ShapeGeometry(waterShape,48);
const water=new Reflector(waterGeo,{clipBias:.005,textureWidth:Math.min(1024,innerWidth),textureHeight:Math.min(768,innerHeight),color:0x71887a,multisample:0});water.rotation.x=-Math.PI/2;water.position.y=.12;scene.add(water);
const reflectRender=water.onBeforeRender;water.onBeforeRender=function(...args){if(scene.overrideMaterial)return;reflectRender.apply(this,args);};
water.material.uniforms.uRainTime={value:0};water.material.vertexShader='varying vec2 vWaterXZ;'+water.material.vertexShader;water.material.vertexShader=water.material.vertexShader.replace('vUv = textureMatrix','vWaterXZ=(modelMatrix*vec4(position,1.)).xz; vUv = textureMatrix');water.material.fragmentShader='uniform float uRainTime;varying vec2 vWaterXZ;'+water.material.fragmentShader;water.material.fragmentShader=water.material.fragmentShader.replace('vec4 base = texture2DProj( tDiffuse, vUv );','vec4 rippleUV=vUv; rippleUV.xy+=vec2(sin(vWaterXZ.y*11.+uRainTime*.7),cos(vWaterXZ.x*13.-uRainTime*.6))*.0007*vUv.w;vec4 base = texture2DProj( tDiffuse, rippleUV );');
const waterMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime:{value:0},uNight:{value:0}},vertexShader:`varying vec2 vP;void main(){vec4 wp=modelMatrix*vec4(position,1.);vP=wp.xz;gl_Position=projectionMatrix*viewMatrix*wp;}`,fragmentShader:`varying vec2 vP;uniform float uTime;uniform float uNight;void main(){float wave=sin(vP.x*2.1+uTime*.37)*sin(vP.y*2.8-uTime*.29);float fine=sin(vP.x*19.+vP.y*16.+uTime*.5)*.5+.5;vec3 col=mix(vec3(.13,.22,.17),vec3(.025,.09,.10),uNight);gl_FragColor=vec4(col+wave*.013+fine*.008,.52);}`});custom(waterGeo,waterMat,0,.126,0,[-Math.PI/2,0,0]);
// Irregular courses of water-worn shoreline stone.
for(let i=0;i<pondPoints.length;i++){const [x,z]=pondPoints[i],prev=pondPoints[(i+1)%pondPoints.length],angle=Math.atan2(prev[0]-x,prev[1]-z);ball(x,.18,z,rand(.42,.72),rand(.22,.44),rand(.36,.57),i%4?M.stone:M.rockDark,[rand(-.2,.2),angle,rand(-.15,.15)]);if(i%3===0)ball(x,.48,z,.38,.10,.3,M.moss);}
// Fine, individual rectangular pavers and grass-filled joints.
function paving(x0,z0,nx,nz,sx=.75,sz=.5){for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=x0+i*sx,z=z0+j*sz;box(x,.36+rand(-.012,.012),z,sx-.035,.10,sz-.028,pick([M.stone,M.stoneLight,M.floor]));}}
paving(-11.9,-2.05,20,7,.69,.53);paving(-13.2,1.6,6,13,.59,.56);paving(-11,-11,21,3,.75,.7);
// A winding route toward the low bridge, not a centreline.
for(let i=0;i<21;i++){let t=i/20,x=-10.8+15.5*t,z=10.2-1.3*Math.sin(t*3.5);box(x,.35,z,.73,.13,.68,pick([M.stone,M.stoneLight]),Math.sin(t*4)*.25);}
for(let i=0;i<380;i++){const a=rand(0,6.28),r=rand(1,1.17),x=3.7+8.6*r*Math.cos(a),z=4.2+5.65*r*Math.sin(a);if(x<-7&&z<2)continue;ball(x,.33,z,rand(.08,.3),rand(.025,.08),rand(.08,.25),M.moss);}

// Main house: three 4.6 m bays, two structural depths, open front veranda.
const hx=-4,hz=-6.9,HW=14.4,HD=6.8,floorY=.76,eaveY=4.55,ridgeY=6.6;
box(hx,.43,hz,15.2,.62,7.6,M.base);box(hx,.71,hz,15.25,.12,7.65,M.stoneLight);
paving(-10.8,-9.95,28,13,.5,.5);
// Interior floor rests over the masonry plinth.
for(let i=0;i<28;i++)for(let j=0;j<13;j++)box(-10.76+i*.5,.78,-9.9+j*.5,.48,.06,.48,pick([M.floor,M.stone]));
for(let i=0;i<3;i++)box(hx, .28+i*.15,-2.82+i*.2,4.2,.15,.58,M.stoneLight);
// The load paths are explicit: foundation -> column -> transverse beam ->
// raised posts -> upper beam -> purlin -> rafter -> battens -> roof tiles.
for(const x of [-11.05,-6.35,-1.65,3.05])for(const z of [-10.08,-6.9,-3.72]){cyl(x,.91,z,.25,.27,M.stoneLight);cyl(x,2.74,z,.15,3.72,M.beam);cyl(x,1.14,z,.162,.22,M.darkwood);}
for(const z of [-10.08,-6.9,-3.72]){box(hx,4.43,z,14.6,.30,.24,M.beam);box(hx,4.03,z,14.5,.17,.18,M.darkwood);}
for(const x of [-11.05,-6.35,-1.65,3.05]){box(x,4.53,hz,.25,.32,6.62,M.beam);box(x,5.35,hz,.22,.26,3.85,M.beam);box(x,6.05,hz,.19,.24,1.65,M.beam);for(const z of [-8.55,-5.25]){box(x,4.97,z,.19,.75,.19,M.beam);beam([x,4.45,z+(z<hz?-.72:.72)],[x,5.26,z],.105,M.beam,true,.17);}box(x,5.70,hz,.18,.6,.18,M.beam);box(x,6.30,hz,.16,.44,.16,M.beam);
 for(const z of [-10,-3.8]){let sign=z<hz?1:-1;beam([x,3.85,z],[x,4.48,z+sign*.72],.12,M.beam,true,.13);}}
for(const z of [-10.35,-9.3,-8.1,-6.9,-5.7,-4.5,-3.45]){const dy=1.95*(1-Math.abs(z-hz)/3.6);cyl(hx,4.55+Math.max(0,dy),z,.11,14.9,M.beam); // rotated purlins below
 // Correct orientation: purlins run along the length of the house.
 const last=[...batches.values()].findLast(b=>b.material===M.beam&&b.geo===unitCylinder);if(last)last.items.pop();beam([-11.5,4.55+Math.max(0,dy),z],[3.5,4.55+Math.max(0,dy),z],.11,M.beam);}
// White infill walls are between posts and never carry the roof.
box(hx,2.48,-10.15,14.1,3.3,.19,M.plaster);for(const x of [-11.1,3.1]){box(x,1.29,hz,.18,.92,6.4,M.plaster);box(x,3.8,hz,.18,.59,6.4,M.plaster);box(x,2.62,-9.33,.18,1.78,1.56,M.plaster);box(x,2.62,-4.97,.18,1.78,2.58,M.plaster);}
box(hx,1.02,-10.02,14.1,.35,.09,M.darkwood);box(hx,4.29,-10.15,14.1,.38,.19,M.plaster);for(const x of [-11.1,3.1])box(x,4.29,hz,.18,.38,6.4,M.plaster);
// Lattice woodwork: real open members, inset translucent paper only behind
// the closed windows; front doors open around their pivots.
function lattice(x,y,z,w,h,rot=0,paper=true){const transform=(a,b,c)=>[x+a*Math.cos(rot)+c*Math.sin(rot),y+b,z-a*Math.sin(rot)+c*Math.cos(rot)];const B=(a,b,c,ww,hh,dd,m=M.darkwood)=>{const p=transform(a,b,c);box(...p,ww,hh,dd,m,rot);};B(-w/2,0,0,.065,h,.085);B(w/2,0,0,.065,h,.085);B(0,-h/2,0,w,.07,.085);B(0,h/2,0,w,.07,.085);B(0,-h*.18,0,w,.065,.075);
 for(let i=1;i<5;i++)B(-w/2+i*w/5,h*.13,0,.025,h*.69,.07);for(let j=1;j<6;j++)B(0,-h*.18+j*h*.69/6,0,w,.022,.07);B(0,-h*.345,0,w-.08,h*.28,.045,M.wood);if(paper)B(0,h*.15,0,w-.07,h*.66,.013,M.paper);}
// Front screens are arranged in open pairs, leaving each bay traversable.
for(const center of [-8.7,-4,.7]){for(const sign of [-1,1]){const x=center+sign*1.83;lattice(x,2.36,-3.68,.9,3.03,sign*.48,false);lattice(x+sign*.52,2.36,-3.98,.83,3.03,sign*1.12,false);}box(center,3.96,-3.73,4.45,.37,.13,M.darkwood);for(let k=0;k<13;k++)box(center-2+k*.33,3.96,-3.65,.025,.31,.025,M.freshwood);}
// Bay partitions contain broad doorways toward the front and back.
for(const x of [-6.35,-1.65]){box(x,1.27,-8.25,.10,.98,3.45,M.wood);for(let j=0;j<3;j++)lattice(x,2.62,-9.22+j*1.11,1.06,1.72,Math.PI/2,true);box(x,3.86,-7.95,.14,.33,4.1,M.darkwood);box(x,2.23,-5.48,.13,2.85,.12,M.darkwood);}
// Open lattice on gable-side windows; additional frame conveys wall thickness.
for(const x of [-11.205,3.205]){lattice(x,2.6,-7.4,2.3,1.65,Math.PI/2,true);}

// Curved tiled roofs assembled from individually modelled overlapping pans
// and half-round cover tiles, with ceramic end caps and lifted corners.
const panGeometry=(()=>{let g=new THREE.BufferGeometry(),p=[],uv=[],idx=[];for(let i=0;i<=6;i++){let t=i/6,xx=(t-.5);for(let j=0;j<2;j++){p.push(xx,.065*(1-Math.cos((t-.5)*Math.PI)),j-.5);uv.push(t,j);}}for(let i=0;i<6;i++){let a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;})();
const coverGeometry=new THREE.CylinderGeometry(1,1,1,8,1,true,Math.PI/2,Math.PI);coverGeometry.rotateX(Math.PI/2);
function roof(x,z,w,d,eave,ridge,main=false){buildingRoof=true;const half=d/2,sideCount=Math.ceil(w/.265),rows=Math.ceil(half/.34);
 const profile=t=>lerp(eave,ridge,Math.pow(1-t,.77))+.24*Math.pow(t,9);
 for(let side of [-1,1]){
  const pp=[],ii=[],uu=[];for(let j=0;j<=18;j++){const t=j/18;for(const sign of [-1,1]){pp.push(x+sign*w/2,profile(t)-.065,z+side*half*t);uu.push(sign===-1?0:w/2,t*d/2);}if(j<18){let a=j*2;ii.push(a,a+1,a+2,a+1,a+3,a+2);}}const deck=new THREE.BufferGeometry();deck.setAttribute('position',new THREE.Float32BufferAttribute(pp,3));deck.setAttribute('uv',new THREE.Float32BufferAttribute(uu,2));deck.setIndex(ii);deck.computeVertexNormals();const dm=M.darkwood.clone();dm.side=THREE.DoubleSide;custom(deck,dm);
  // Closely spaced rafters under the tiles; their underside stays visible.
  buildingRoof=!main;for(let k=0;k<=Math.ceil(w/.46);k++){let xx=x-w/2+k*w/Math.ceil(w/.46);for(let j=0;j<6;j++){let a=j/6,b=(j+1)/6;beam([xx,profile(a)-.17,z+side*half*a],[xx,profile(b)-.17,z+side*half*b],.057,M.beam,true,.075);}}buildingRoof=true;
  for(let j=0;j<rows;j++){let t=(j+.5)/rows,zz=z+side*half*t,yy=profile(t),slope=(profile(Math.max(0,t-.01))-profile(Math.min(1,t+.01)))/(.02*half),rot=side*Math.atan(slope);
   box(x,yy-.10,zz,w,.045,.065,M.freshwood);
   for(let i=0;i<sideCount;i++){let xx=x-w/2+(i+.5)*w/sideCount,edge=Math.pow(Math.abs((xx-x)/(w/2)),12)*.25*t*t,m=pick([M.tile,M.tile,M.tile,M.tile2,M.tile3]);instance(panGeometry,m,[xx,yy+edge,zz],[.265,1,.49],[rot,0,0]);instance(coverGeometry,m,[xx-.133,yy+.035+edge,zz],[.055,.055,.49],[rot,0,0]);if(j===rows-1){ball(xx,eave+.24+edge,zz+side*.12,.07,.075,.037,M.tile3);}}
  }
  curveLine([[x-w/2,eave+.52,z+side*half],[x-w*.35,eave+.28,z+side*half],[x,eave+.23,z+side*half],[x+w*.35,eave+.28,z+side*half],[x+w/2,eave+.52,z+side*half]],.07,M.tile3);
 }
 beam([x-w/2-.16,ridge+.08,z],[x+w/2+.16,ridge+.08,z],.12,M.tile3);
 for(const sign of [-1,1]){curveLine([[x+sign*w/2,ridge+.1,z],[x+sign*(w/2+.16),ridge+.22,z],[x+sign*(w/2+.21),ridge+.44,z]],.075,M.tile3);}
 // Pediment plaster triangles under each end of the roof.
 for(const sign of [-1,1]){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-d*.41,0,ridge-eave-.15,0,0,0,d*.41],3));g.computeVertexNormals();const pm=M.plaster.clone();pm.side=THREE.DoubleSide;custom(g,pm,x+sign*(w/2-.5),eave-.03,z);}
 buildingRoof=false;
}
roof(hx,hz,16.6,9.15,4.47,6.65,true);
// A modest inscribed plaque under the eaves.
function writing(text,w=512,h=160,bg='#302d23',fg='#c6b88f',font='56px SimSun'){const c=document.createElement('canvas');c.width=w;c.height=h;let ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);ctx.strokeStyle=fg;ctx.strokeRect(9,9,w-18,h-18);ctx.fillStyle=fg;ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,w/2,h/2);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map:t,roughness:.8});}
box(hx,4.04,-3.55,2.05,.59,.10,M.darkwood);custom(new THREE.PlaneGeometry(1.95,.54),writing('听 雨 堂'),hx,4.04,-3.49);

// Ming-inspired furniture is joinery, rails, stretchers and shaped surfaces,
// rather than blocks: clear walkways stay open in front of all three bays.
function table(x,z,w,d,h=.86,material=M.wood){box(x,floorY+h,z,w,.095,d,material);box(x,floorY+h-.12,z,w-.10,.14,d-.12,material);for(const a of [-1,1])for(const b of [-1,1]){box(x+a*(w/2-.105),floorY+h/2,z+b*(d/2-.1),.075,h,.075,material);box(x+a*(w/2-.105),floorY+.18,z,.048,.048,d-.17,material);}for(const b of [-1,1])box(x,floorY+.21,z+b*(d/2-.1),w-.17,.045,.045,material);}
function chair(x,z,rot=0){const pos=(a,b,c)=>[x+a*Math.cos(rot)+c*Math.sin(rot),floorY+b,z-a*Math.sin(rot)+c*Math.cos(rot)];const B=(a,b,c,w,h,d)=>{box(...pos(a,b,c),w,h,d,M.wood,rot);};B(0,.49,0,.58,.075,.51);for(let a of [-1,1])for(let b of [-1,1])B(a*.215,.245,b*.18,.055,.49,.055);B(0,.16,0,.43,.035,.035);for(let a of [-1,1]){B(a*.235,.80,-.20,.045,.66,.045);B(a*.26,.73,.045,.045,.40,.045);B(a*.26,.88,-.015,.075,.055,.47);}B(0,1.12,-.20,.68,.065,.065);B(0,.85,-.20,.14,.47,.045);B(0,.64,-.20,.50,.05,.055);}
function screen(x,z,w=2.6,rot=0){const p=(a,b,c)=>[x+a*Math.cos(rot)+c*Math.sin(rot),floorY+b,z-a*Math.sin(rot)+c*Math.cos(rot)];for(let a of [-1,1]){box(...p(a*w/2,1.05,0),.08,2.1,.08,M.darkwood,rot);box(...p(a*w/2,.08,0),.14,.12,.54,M.darkwood,rot);}box(...p(0,1.2,0),w,1.65,.065,M.wood,rot);box(...p(0,1.2,.045),w-.17,1.42,.012,M.paper,rot);for(let i=0;i<4;i++)box(...p(-w*.4+i*w*.27,1.2,.057),.021,1.42,.025,M.darkwood,rot);box(...p(0,2.08,0),w+.12,.08,.1,M.darkwood,rot);}
function vase(x,y,z,h=.35,m=M.ceramic){const pts=[[.0,0],[.11,0],[.15,.06],[.17,.22],[.125,.35],[.055,.43],[.055,.55],[.075,.57]].map(([a,b])=>new THREE.Vector2(a*h/.57,b*h/.57));custom(new THREE.LatheGeometry(pts,20),m,x,y,z);}
function bowl(x,y,z,r=.11,m=M.ceramic){const pts=[[0,0],[r*.6,.02],[r,.075],[r,.09],[r*.93,.087],[r*.6,.03],[0,.015]].map(p=>new THREE.Vector2(...p));custom(new THREE.LatheGeometry(pts,16),m,x,y,z);}
function book(x,y,z,w=.25,d=.37,h=.05){const m=pick([M.paper,M.paper,M.red,M.linen]);box(x,y,z,w,h,d,m);box(x,y+h*.52,z,w+.01,.012,d+.01,M.ink);for(let i=0;i<3;i++)box(x-w/2+.015,y,z-d*.3+i*d*.3,.012,h+.015,.025,M.paper);}
function scrollPainting(x,y,z,w,h){box(x,y,z,w+.14,h+.14,.05,M.linen);const c=document.createElement('canvas');c.width=512;c.height=800;const cx=c.getContext('2d');cx.fillStyle='#d1c8aa';cx.fillRect(0,0,512,800);for(let i=0;i<9;i++){cx.fillStyle=`rgba(58,70,56,${.06+i*.016})`;cx.beginPath();cx.moveTo(0,600+i*9);for(let j=0;j<12;j++)cx.lineTo(j*52,390+Math.sin(j*.8+i*.7)*115+i*17);cx.lineTo(512,800);cx.lineTo(0,800);cx.fill();}cx.strokeStyle='#4d5741';cx.lineWidth=3;cx.beginPath();cx.moveTo(160,670);cx.bezierCurveTo(220,580,135,480,203,346);cx.stroke();for(let i=0;i<80;i++){let xx=190+rand(-100,100),yy=rand(350,540);cx.fillStyle='rgba(50,62,43,.4)';cx.beginPath();cx.ellipse(xx,yy,rand(4,18),rand(2,8),rand(-2,2),0,7);cx.fill();}cx.font='25px SimSun';cx.fillStyle='#53533f';['山','水','清','音'].forEach((v,i)=>cx.fillText(v,415,90+i*36));cx.fillStyle='#8b4e3e';cx.fillRect(413,257,21,23);const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;custom(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:tx,roughness:1}),x,y,z+.03);beam([x-w*.55,y-h*.55,z+.02],[x+w*.55,y-h*.55,z+.02],.035,M.darkwood);}
// Hall: altar console, central square table, paired official's-hat chairs,
// incense stand, painting, low side seating and restrained everyday objects.
table(-4,-9.43,3.25,.57,.96,M.darkwood);scrollPainting(-4,2.8,-10.025,1.14,1.8);
vase(-5.08,1.79,-9.43,.52);vase(-2.92,1.79,-9.43,.48);
cyl(-4,1.9,-9.4,.18,.16,M.bronze);bowl(-4,1.98,-9.4,.2,M.bronze);for(let i=0;i<3;i++)beam([-4+i*.04,2,-9.4],[-4+i*.04,2.37,-9.4],.006,M.wood);
table(-4,-6.9,1.47,1.47,.85);chair(-5.2,-6.8,Math.PI/2);chair(-2.8,-6.8,-Math.PI/2);chair(-4,-8.05,Math.PI);
bowl(-4.3,1.66,-6.95);bowl(-3.75,1.66,-6.65);vase(-3.85,1.65,-7.1,.19,M.porcelain);box(-4.1,1.63,-6.85,.65,.026,.42,M.darkwood);
table(-5.62,-5.22,.46,.46,1.1,M.darkwood);bowl(-5.62,1.92,-5.22,.12,M.bronze);
// Calligraphy couplets flank the hanging scroll.
for(const [x,text]of[[-5.38,'一庭花影三更月'],[-2.62,'半榻书声万壑风']]){const c=document.createElement('canvas');c.width=96;c.height=640;const ctx=c.getContext('2d');ctx.fillStyle='#c6b997';ctx.fillRect(0,0,96,640);ctx.fillStyle='#3d4133';ctx.font='46px SimSun';ctx.textAlign='center';[...text].forEach((v,i)=>ctx.fillText(v,48,75+i*78));const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;custom(new THREE.PlaneGeometry(.28,1.9),new THREE.MeshStandardMaterial({map:tx,roughness:1}),x,2.8,-10.025);}
// Scholar's bay: working desk, individually bound books, inkstone, brushes,
// porcelain brush pot, a guqin, display shelf and a view toward bamboo.
table(-8.7,-7.4,2.85,1.12,.84);chair(-8.7,-8.35,Math.PI);
box(-8.55,1.68,-7.42,.82,.012,.51,M.paper);box(-8.14,1.7,-7.6,.26,.055,.16,M.ink);
for(let i=0;i<4;i++)beam([-8.87+i*.07,1.71,-7.24],[-8.65+i*.07,1.72,-7.64],.007,M.darkwood);
cyl(-9.64,1.82,-7.56,.086,.26,M.ceramic);for(let i=0;i<7;i++){let xx=-9.64+rand(-.05,.05),zz=-7.56+rand(-.05,.05);beam([xx,1.86,zz],[xx+rand(-.07,.07),2.19,zz],.008,M.wood);}
for(let i=0;i<3;i++)book(-7.76,1.69+i*.06,-7.34,.34,.5);
// Rear shelves, open backed with four horizontal shelves.
for(const x of [-10.05,-7.35])box(x,2.16,-9.58,.09,2.72,.5,M.darkwood);for(let j=0;j<5;j++)box(-8.7,1.0+j*.58,-9.58,2.8,.065,.57,M.darkwood);box(-8.7,2.16,-9.84,2.8,2.72,.045,M.wood);
for(let j=0;j<4;j++)for(let i=0;i<8;i++){let x=-9.85+i*.31,y=1.08+j*.58;if(rnd()>.27){let n=2+Math.floor(rnd()*4);for(let k=0;k<n;k++)book(x,y+k*.055,-9.53,.26,.40,.044);}else if(i%2===0)vase(x,y,-9.5,.31);}
table(-10.3,-5.45,1.28,.48,.63,M.darkwood);box(-10.3,1.46,-5.45,1.14,.045,.23,M.wood);for(let i=0;i<7;i++)box(-10.3,1.489,-5.54+i*.028,1.08,.003,.003,M.bronze);
table(-7.2,-5.1,.38,.38,1.08,M.darkwood);vase(-7.2,1.88,-5.1,.4);
curveLine([[-7.2,2.07,-5.1],[-7.25,2.4,-5.1],[-7.53,2.65,-5.07]],.014,M.darkwood);for(let i=0;i<7;i++)ball(-7.4+rand(-.2,.1),2.45+rand(-.05,.26),-5.07+rand(-.12,.12),.045,.04,.04,M.paper);
// East bay: four-poster bed with woven mat, curtains and accessible front.
table(.65,-8.93,2.7,1.8,.53,M.darkwood);box(.65,1.37,-8.93,2.54,.10,1.67,M.linen);ball(.2,1.47,-9.51,.7,.12,.23,M.linen,[0,0,0],sphereSmooth);const coverG=new THREE.PlaneGeometry(1.18,1.35,30,30);coverG.rotateX(-Math.PI/2);const coverP=coverG.attributes.position;for(let i=0;i<coverP.count;i++){const x=coverP.getX(i),z=coverP.getZ(i);coverP.setY(i,.03+Math.sin(x*21+z*3)*.012+Math.sin(z*7)*.015);}coverG.computeVertexNormals();custom(coverG,M.linen,1.1,1.45,-8.7);
for(const a of [-1,1])for(const b of [-1,1])box(.65+a*1.32,2.16,-8.93+b*.87,.065,2.75,.065,M.darkwood);
box(.65,3.52,-8.93,2.82,.16,1.94,M.darkwood);
const clothMaterial=M.linen.clone();clothMaterial.side=THREE.DoubleSide;
function curtain(x,y,z,w,h,rot=0){const g=new THREE.PlaneGeometry(w,h,36,18),p=g.attributes.position;for(let i=0;i<p.count;i++){let xx=p.getX(i),yy=p.getY(i);p.setZ(i,Math.sin(xx*29)*.035+Math.sin(xx*16+yy*.3)*.018);p.setY(i,yy+Math.cos(xx*18)*.012);}g.computeVertexNormals();return custom(g,clothMaterial,x,y,z,[0,rot,0]);}
for(const x of [-.64,1.94])curtain(x,2.5,-9.3,.96,1.9,Math.PI/2);curtain(.65,3.34,-8.03,2.52,.35);
for(const x of [-.55,1.85]){box(x,1.67,-8.94,.055,.51,1.66,M.darkwood);for(let i=0;i<8;i++)box(x,1.64,-9.62+i*.19,.035,.33,.035,M.darkwood);}
screen(2,-6.6,1.25,-.25);table(-.8,-5.5,.45,.45,.77);vase(-.8,1.59,-5.5,.30,M.porcelain);
box(2.38,1.2,-9.2,.7,.8,1.3,M.wood);for(let i=0;i<3;i++){box(2.38,1.04+i*.25,-8.54,.62,.21,.04,M.darkwood);cyl(2.38,1.04+i*.25,-8.50,.025,.04,M.bronze);}
// Wooden coat rack.
for(const x of [-.8,.1]){box(x,1.9,-7.8,.05,2.2,.05,M.darkwood);box(x,.84,-7.8,.36,.08,.30,M.darkwood);}box(-.35,2.9,-7.8,1.25,.06,.06,M.darkwood);

// Folded west veranda and off-centre waterside pavilion.
box(-12.8,.5,-1.4,2.35,.5,11.4,M.base);box(-12.8,.78,-1.4,2.4,.12,11.5,M.stoneLight);
for(let j=0;j<36;j++)box(-12.8,.87,-6.9+j*.31,2.2,.07,.294,M.wood);
for(let j=0;j<5;j++){let z=-6.6+j*2.58;for(const x of [-13.77,-11.82]){cyl(x,2.45,z,.105,3.3,M.beam);box(x,1.22,z+.98,.055,.64,.055,M.wood);}beam([-13.83,3.97,z],[-11.7,3.97,z],.10,M.beam,true,.16);}
for(const x of [-13.79,-11.8]){box(x,1.52,-.8,.07,.065,10,M.wood);box(x,1.15,-.8,.05,.04,10,M.wood);}
// Veranda roof is rotated as a whole through a temporary local group.
flush();const before=roofGroup.children.length;const savedRoof=new Set(batches.keys());roof(0,0,11.8,3.6,3.97,4.9);for(const [key,b]of batches){if(!savedRoof.has(key)&&b.parent===roofGroup){for(const matrix of b.items){const rotation=new THREE.Matrix4().makeRotationY(Math.PI/2);matrix.premultiply(rotation);matrix.premultiply(new THREE.Matrix4().makeTranslation(-12.8,0,-1.2));}}}for(let i=before;i<roofGroup.children.length;i++){const obj=roofGroup.children[i];obj.position.applyAxisAngle(up,Math.PI/2);obj.position.add(new THREE.Vector3(-12.8,0,-1.2));obj.rotation.y+=Math.PI/2;}
// Pavilion to the east, shaded but open on all sides.
box(10.1,.38,-2.1,4.3,.5,4.4,M.base);box(10.1,.69,-2.1,4.4,.15,4.5,M.stoneLight);
for(let x of [8.35,11.85])for(let z of [-3.85,-.35]){cyl(x,2.3,z,.12,3.25,M.beam);box(x,.83,z,.34,.20,.34,M.stoneLight);}
for(let z of [-3.85,-.35])box(10.1,3.91,z,3.8,.22,.18,M.beam);for(let x of [8.35,11.85])box(x,3.91,-2.1,.18,.22,3.8,M.beam);
roof(10.1,-2.1,5.25,5.25,3.92,5.3);
for(let z of [-3.65,-.58]){box(10.1,1.23,z,3.25,.09,.45,M.darkwood);for(let x of [8.6,11.6])box(x,.98,z,.07,.5,.25,M.darkwood);}
table(10.1,-2.1,.75,.7,.61,M.darkwood);bowl(10.1,1.41,-2.1,.1,M.porcelain);
// A low, gently cambered bridge links the winding stepping-stone route.
for(let i=0;i<18;i++){let t=i/17,x=5.1+t*4.2,z=8.15-.9*t,y=.58+.36*Math.sin(t*Math.PI);box(x,y,z,.28,.16,1.52,M.stoneLight,.21);}
for(let side of [-1,1]){const pts=[];for(let i=0;i<6;i++){let t=i/5,x=5.05+t*4.25,z=8.15-.9*t+side*.77,y=.58+.36*Math.sin(t*Math.PI);box(x,y+.37,z,.10,.8,.1,M.stoneLight);ball(x,y+.8,z,.10,.10,.10,M.stoneLight);pts.push([x,y+.66,z]);}curveLine(pts,.047,M.stoneLight);}
// Garden wall: broken alignment, moon gate, openwork windows and tiled cap.
function wall(x,z,w,angle=0,h=2.65){box(x,h/2+.28,z,w,h,.23,M.plaster,angle);box(x,.5,z,w,.35,.29,M.base,angle);for(let i=0;i<Math.ceil(w/.25);i++){let u=(i+.5)/Math.ceil(w/.25)*w-w/2,xx=x+u*Math.cos(angle),zz=z-u*Math.sin(angle);instance(coverGeometry,M.tile,[xx,h+.35,zz],[.14,.14,.48],[0,-angle,0]);}}
wall(-4,-12.15,20.4);wall(9.35,-10.7,7.2,-.34);wall(14.25,-6.7,5.3,-1.03);wall(-15,-5.5,10.4,Math.PI/2);wall(-14.85,4.1,3.2,1.44);
// Circular opening is actual negative space, built from a ring and infill.
const gx=4.65,gz=-11.25,gr=1.08,gy=1.45;
const gateShape=new THREE.Shape();gateShape.moveTo(-1.5,0);gateShape.lineTo(1.5,0);gateShape.lineTo(1.5,2.85);gateShape.lineTo(-1.5,2.85);gateShape.closePath();const gateHole=new THREE.Path();gateHole.absarc(0,gy,gr,0,Math.PI*2,true);gateShape.holes.push(gateHole);custom(new THREE.ExtrudeGeometry(gateShape,{depth:.3,bevelEnabled:false}),M.plaster,gx,.28,gz);
custom(new THREE.TorusGeometry(gr+.04,.065,8,64),M.stoneLight,gx,.28+gy,gz+.32);
wall(6.9,-11.1,1.5,-.1);paving(3.9,-11.8,3,6,.55,.65);

// Weathered, pierced limestone piles. Small offsets avoid repeated silhouettes.
function scholarRock(x,z,s=1){
 const sh=new THREE.Shape();sh.moveTo(-.8,0);sh.bezierCurveTo(-1.05,.22,-.42,.42,-.60,.73);sh.bezierCurveTo(-.85,1.02,-.62,1.45,-.89,1.67);sh.bezierCurveTo(-1.02,1.92,-.58,2.04,-.49,2.35);sh.bezierCurveTo(-.37,2.68,.14,2.99,.36,2.72);sh.bezierCurveTo(.5,2.57,.2,2.39,.47,2.21);sh.bezierCurveTo(.65,2.07,.95,2.3,1.03,1.98);sh.bezierCurveTo(1.14,1.68,.57,1.47,.71,1.21);sh.bezierCurveTo(.97,.94,.6,.63,.78,.34);sh.bezierCurveTo(.89,.08,.48,-.06,.2,0);sh.closePath();
 for(const [xx,yy,rx,ry]of [[-.18,.72,.25,.24],[.10,1.56,.24,.34],[-.15,2.27,.13,.16]]){const p=new THREE.Path();p.absellipse(xx,yy,rx,ry,0,Math.PI*2,true,.25);sh.holes.push(p);}
 const g=new THREE.ExtrudeGeometry(sh,{depth:.42,bevelEnabled:true,bevelSize:.11,bevelThickness:.1,bevelSegments:3,steps:2,curveSegments:20});const pos=g.attributes.position;for(let i=0;i<pos.count;i++){let xx=pos.getX(i),yy=pos.getY(i),zz=pos.getZ(i);const n=Math.sin(xx*25+yy*14+zz*21)*Math.cos(yy*31-xx*10)*.018;pos.setXYZ(i,xx+n,yy+n*.7,zz+Math.sin(xx*19+yy*17)*.035);}g.computeVertexNormals();const obj=custom(g,M.rock,x,.30,z,[0,rand(-.3,.35),rand(-.08,.08)]);obj.scale.set(s,s,s);for(let i=0;i<7;i++)ball(x+rand(-s*.8,s*.8),.38,z+rand(-s*.45,s*.6),rand(.18,.43)*s,rand(.12,.22)*s,rand(.15,.33)*s,M.rockDark);
}
scholarRock(-4.5,5.65,1.32);scholarRock(12.35,3.0,1.42);scholarRock(-7.6,7.15,.68);scholarRock(5.6,-1.45,.79);

// Botany: curved, tapering limbs with thousands of separately oriented leaves.
const leafGeo=(()=>{const sh=new THREE.Shape();sh.moveTo(0,0);sh.bezierCurveTo(-.19,.12,-.32,.56,0,1);sh.bezierCurveTo(.32,.56,.19,.12,0,0);const g=new THREE.ShapeGeometry(sh,4);const a=g.attributes.position;for(let i=0;i<a.count;i++)a.setZ(i,Math.sin(a.getY(i)*Math.PI)*.05);g.computeVertexNormals();return g;})();
const bambooGeo=leafGeo.clone();bambooGeo.scale(.35,1,1);
const movingFoliage=[];
function leaf(x,y,z,s,materials=leaves,rot=null,narrow=false){instance(narrow?bambooGeo:leafGeo,pick(materials),[x,y,z],[s,s*rand(1.3,2.2),s],rot||[rand(-1.8,1.8),rand(0,6.28),rand(-3,3)]);}
function tree(x,z,h=7,spread=3,autumn=false){const mats=autumn?redLeaves:leaves;const lean=rand(-.6,.6),leanZ=rand(-.3,.3),base=[x,.32,z];let trunk=[base,[x+.12,h*.3,z+.13],[x+lean*.6,h*.56,z+leanZ],[x+lean,h*.76,z+leanZ]];curveLine(trunk,.13+h*.012,M.darkwood);
 for(let j=0;j<11;j++){let a=j*2.399+rand(-.4,.4),level=rand(.42,.79),r=spread*rand(.45,1.05),start=[x+lean*level,h*level,z+leanZ*level],tip=[x+Math.cos(a)*r+lean,h*(level+.17),z+Math.sin(a)*r];const mid=[lerp(start[0],tip[0],.5),start[1]+h*.11,lerp(start[2],tip[2],.5)];curveLine([start,mid,tip],rand(.035,.075),M.darkwood);
  for(let k=0;k<9;k++){let aa=rand(0,6.28),rr=rand(.1,spread*.45),cx=tip[0]+Math.cos(aa)*rr,cy=tip[1]+rand(-.48,.4),cz=tip[2]+Math.sin(aa)*rr;beam([tip[0],tip[1],tip[2]],[cx,cy,cz],.017,M.wood);for(let n=0;n<55;n++){let a2=rand(0,6.28),rr2=rand(.08,spread*.26);leaf(cx+Math.cos(a2)*rr2,cy+rand(-.4,.4),cz+Math.sin(a2)*rr2,rand(.12,.20),mats);}}
 }
 // Root flare spreads into the damp soil.
 for(let j=0;j<5;j++){let a=j*1.25;beam([x,.55,z],[x+Math.cos(a)*.68,.29,z+Math.sin(a)*.68],.09,M.darkwood);}
}
tree(-10.6,5.5,7.8,2.8);tree(6.4,-7.4,7.5,2.5);tree(12.6,6.7,6.7,2.5);tree(-6.9,9.4,5.1,2.0,true);tree(-13.25,-10.1,7.5,2.3);tree(1.9,-11.8,6.1,2);
function shrub(x,z,s=1){for(let j=0;j<8;j++){let a=rand(0,6.28),r=rand(0,s*.6),xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r,hh=rand(.35,.85)*s;beam([xx,.3,zz],[xx+rand(-.2,.2),hh,zz],.018,M.wood);for(let k=0;k<38;k++){let a2=rand(0,6.28),r2=rand(0,s*.4);leaf(xx+Math.cos(a2)*r2,hh+rand(-s*.2,s*.28),zz+Math.sin(a2)*r2,rand(.11,.20)*s);}}}
for(const [x,z,s]of[[-14,6,1],[-9,7.8,.8],[-11,9.1,.9],[-3.6,9.4,1],[.7,10.8,.9],[12.8,8.5,1],[13.4,4.7,.85],[13,-.6,.9],[6.2,-4.7,.9],[5,-9.1,.6],[-14,-3,.8],[-10.6,3.5,.6],[-3.6,4,.65],[10.4,10.1,.6]])shrub(x,z,s);
// Informal planting pockets leave stepping routes free while thickening
// the low, middle and upper vegetation layers along the garden's margins.
for(const [x,z,s]of[[-13.8,8.8,1.1],[-11.9,10.5,.7],[-9.4,10.8,.85],[-4.5,11.5,.9],[-2.5,11.8,.75],[1.6,11.9,.8],[13.4,7.3,.9],[13.8,2.0,.85],[7.4,-9.5,.65]])shrub(x,z,s);
for(const [x,z,r]of[[-13,8,1.7],[-7,11.1,1.5],[-2.5,11.4,2],[12.9,7.9,1.4],[13.7,1.7,1.3],[-5.5,5.3,.95]])for(let i=0;i<230;i++){let a=rand(0,6.28),rr=Math.sqrt(rnd())*r;leaf(x+Math.cos(a)*rr,.31+rand(0,.18),z+Math.sin(a)*rr,rand(.06,.14),leaves,[rand(-.9,.9),rand(0,6),rand(-1,1)]);}
function bamboo(x,z,count=12,h=5){for(let j=0;j<count;j++){let xx=x+rand(-1,1),zz=z+rand(-.8,.8),hh=h*rand(.65,1.1),leanX=rand(-.5,.5),leanZ=rand(-.5,.5);for(let n=0;n<9;n++){let t=n/9,t2=(n+1)/9;beam([xx+leanX*t*t,.3+hh*t,zz+leanZ*t*t],[xx+leanX*t2*t2,.3+hh*t2,zz+leanZ*t2*t2],.032,bambooLeaves[0]);cyl(xx+leanX*t*t,.3+hh*t,zz+leanZ*t*t,.038,.028,M.freshwood);}for(let k=0;k<6;k++){let t=rand(.38,.98),a=rand(0,6.28),cx=xx+leanX*t*t,cy=.3+hh*t,cz=zz+leanZ*t*t,ex=cx+Math.cos(a)*rand(.45,.9),ez=cz+Math.sin(a)*rand(.45,.9);beam([cx,cy,cz],[ex,cy+.16,ez],.012,bambooLeaves[0]);for(let q=0;q<17;q++){let r=q/17;leaf(lerp(cx,ex,r)+rand(-.16,.16),cy+.16*r+rand(-.15,.15),lerp(cz,ez,r)+rand(-.16,.16),rand(.14,.24),bambooLeaves,[rand(-1.2,1.2),a+rand(-1,1),rand(-2.2,2.2)],true);}}}}
bamboo(-14.1,-7.1,17,5.7);bamboo(5,-10.15,15,5.6);bamboo(13.5,-6,10,4.8);bamboo(-13.9,2.1,10,4.5);
// Creeping vine on the east garden wall, and low ferns at stones.
for(let j=0;j<8;j++){let x=8+j*.6;curveLine([[x,.3,-11],[x+rand(-.2,.2),1.4,-10.95],[x+rand(-.4,.4),2.9,-10.8]],.018,M.wood);for(let i=0;i<35;i++)leaf(x+rand(-.35,.35),rand(.5,2.9),-10.7+rand(-.1,.15),rand(.10,.18));}
for(const [x,z]of[[-5,5.1],[-7.2,6.9],[11.7,3.5],[12.9,4],[5.9,-1.1],[-10.5,6.6],[-9.6,8.2]])for(let j=0;j<9;j++){let a=j*.7;for(let k=0;k<7;k++){let t=k/7;leaf(x+Math.cos(a)*t*.7,.32+Math.sin(t*Math.PI)*.6,z+Math.sin(a)*t*.7,.12,leaves,[-.7,a,j*.5],true);}}
// Reeds, lotus leaves and a few faded blossoms at the quiet eastern shallows.
const lilyGeo=new THREE.CircleGeometry(1,22,0,Math.PI*1.88);lilyGeo.rotateX(-Math.PI/2);
for(let i=0;i<32;i++){let x=rand(7.7,10.5),z=rand(4.0,6.3);if((x-3.7)**2/70+(z-4.2)**2/30>.86)continue;let r=rand(.14,.37);instance(lilyGeo,pick(leaves),[x,.15+rand(0,.025),z],[r,1,r],[0,rand(0,6),rand(-.04,.04)]);if(i%9===0){beam([x,.12,z],[x,.75,z],.012,bambooLeaves[0]);for(let j=0;j<7;j++)ball(x+Math.cos(j*.9)*.07,.77,z+Math.sin(j*.9)*.07,.045,.09,.025,M.paper,[0,j*.9,.4]);}}
for(let i=0;i<55;i++){let x=rand(10.1,11.9),z=rand(4.2,6.0),h=rand(.5,1.2);beam([x,.12,z],[x+rand(-.18,.18),h,z+rand(-.18,.18)],.009,bambooLeaves[0]);leaf(x,h*.65,z,.3,bambooLeaves,[.2,rand(0,6),rand(-.7,.7)],true);}

// Traditional lighting fixtures and local pools of light.
const lamps=[],flames=[];
function lantern(x,y,z,size=.44){box(x,y,z,size*.76,size*1.25,size*.76,M.paperLight);for(let a of [-1,1])for(let b of [-1,1])box(x+a*size*.4,y,z+b*size*.4,.023,size*1.37,.023,M.darkwood);for(let yy of [-1,1])box(x,y+yy*size*.68,z,size,.06,size,M.darkwood);for(let i=0;i<3;i++){box(x,y-size*.38+i*size*.38,z+size*.39,size*.78,.013,.018,M.darkwood);box(x+size*.39,y-size*.38+i*size*.38,z,.018,.013,size*.78,M.darkwood);}beam([x,y+size*.72,z],[x,y+size*1.5,z],.012,M.darkwood);beam([x,y-size*.72,z],[x,y-size*1.05,z],.015,M.red);const light=new THREE.PointLight(0xffb357,1,6.5,2);light.position.set(x,y-.12,z);scene.add(light);lamps.push({light,scale:size/.44});}
for(const x of [-8.7,-4,.7])lantern(x,3.42,-3.24,.42);lantern(-12.8,3,-.2,.38);lantern(-12.8,3,3.3,.38);lantern(10.1,3.07,-2.1,.48);
function candle(x,y,z){cyl(x,y+.10,z,.047,.2,M.bronze);bowl(x,y+.21,z,.095,M.bronze);cyl(x,y+.32,z,.029,.22,M.paper);const mesh=custom(sphereSmooth,M.flame,x,y+.48,z);mesh.scale.set(.023,.067,.023);flames.push(mesh);const l=new THREE.PointLight(0xffb46b,1,4,2);l.position.set(x,y+.55,z);scene.add(l);lamps.push({light:l,scale:.5});}
candle(-5.25,1.79,-9.44);candle(-2.75,1.79,-9.44);candle(-9.5,1.66,-7.28);candle(-.8,1.58,-5.5);
const roomLights=[];for(let x of [-8.7,-4,.7]){const l=new THREE.PointLight(0xffc37c,8,7,2);l.position.set(x,3,-7);scene.add(l);roomLights.push(l);}
// Rain chains make the falling droplets architecturally grounded.
for(const [x,z]of[[-11.7,-2.38],[3.7,-2.38],[7.6,.48],[12.6,.48]])for(let j=0;j<18;j++){custom(new THREE.TorusGeometry(.045,.007,4,9),M.bronze,x,.57+j*.2,z,[0,j%2*Math.PI/2,0]);}

flush();
// Slight wind is added in the vertex shader, strongest at free leaf tips.
const windUniform={value:0};for(const material of [...leaves,...bambooLeaves,...redLeaves]){material.onBeforeCompile=shader=>{shader.uniforms.uWind=windUniform;shader.vertexShader='uniform float uWind;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\nvec4 wp=instanceMatrix*vec4(position,1.0);transformed.x+=sin(uWind*.65+wp.x*.65+wp.z*.4)*position.y*.035;transformed.z+=cos(uWind*.46+wp.x*.3)*position.y*.022;`);};}

// Persistent quiet weather: rain, eave droplets, expanding water rings,
// incense curls, and a thin low-lying haze. No flashing or busy motion.
const rainCount=520,rainPos=new Float32Array(rainCount*6),rainSpeeds=[];
for(let i=0;i<rainCount;i++){let x=rand(-17,17),y=rand(.3,15),z=rand(-13,14);rainPos.set([x,y,z,x-.025,y-.17,z+.015],i*6);rainSpeeds.push(rand(2.5,4.5));}
const rainGeo=new THREE.BufferGeometry();rainGeo.setAttribute('position',new THREE.BufferAttribute(rainPos,3));const rainMat=new THREE.LineBasicMaterial({color:'#b8c9c0',transparent:true,opacity:.15,depthWrite:false});const rain=new THREE.LineSegments(rainGeo,rainMat);scene.add(rain);
const dripCount=150,dripPos=new Float32Array(dripCount*3),drips=[];for(let i=0;i<dripCount;i++){const x=rand(-12.1,4.1),y=rand(.5,4.6),z=pick([-2.34,-11.46]);dripPos.set([x,y,z],i*3);drips.push({x,z,speed:rand(1.4,2.8)});}const dripGeo=new THREE.BufferGeometry();dripGeo.setAttribute('position',new THREE.BufferAttribute(dripPos,3));scene.add(new THREE.Points(dripGeo,new THREE.PointsMaterial({color:'#dce7df',size:.025,transparent:true,opacity:.55,depthWrite:false})));
const ringMeshes=[],ringGeo=new THREE.RingGeometry(.94,1,42);ringGeo.rotateX(-Math.PI/2);for(let i=0;i<42;i++){const m=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({color:'#a3b3a1',transparent:true,opacity:.18,depthWrite:false,side:THREE.DoubleSide}));let a=rand(0,6.28),r=Math.sqrt(rnd())*.88;m.position.set(3.7+Math.cos(a)*8*r,.143,4.2+Math.sin(a)*5*r);m.userData.phase=rnd();m.userData.speed=rand(.16,.3);scene.add(m);ringMeshes.push(m);}
const smokePos=new Float32Array(90*3);const smokeGeo=new THREE.BufferGeometry();smokeGeo.setAttribute('position',new THREE.BufferAttribute(smokePos,3));const smoke=new THREE.Points(smokeGeo,new THREE.PointsMaterial({color:'#c6c9b3',size:.038,transparent:true,opacity:.16,depthWrite:false}));scene.add(smoke);
// Distant neutral ground receives the floating terrain's soft contact shadow.
const ground=new THREE.Mesh(new THREE.PlaneGeometry(500,500),new THREE.MeshStandardMaterial({color:'#d8dfd1',roughness:.92}));ground.rotation.x=-Math.PI/2;ground.position.y=-1.19;ground.receiveShadow=true;scene.add(ground);
const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));
const ssao=new SSAOPass(scene,camera,innerWidth,innerHeight,16);ssao.kernelRadius=.28;ssao.minDistance=.0006;ssao.maxDistance=.012;composer.addPass(ssao);composer.addPass(new OutputPass());const fxaa=new ShaderPass(FXAAShader);fxaa.material.uniforms.resolution.value.set(1/(innerWidth*renderer.getPixelRatio()),1/(innerHeight*renderer.getPixelRatio()));composer.addPass(fxaa);

// Camera choreography and grounded first-person navigation.
const views={garden:{pos:[28,21,31],target:[-.3,1,-1],no:'01 / 04',name:'庭院 · 山水相依',copy:'曲水绕石，疏林映瓦。园无中轴，沿水而居，随步成景。'},hall:{pos:[-2.25,2.55,-4.12],target:[-4.4,2.8,-8.4],no:'02 / 04',name:'堂屋 · 一室清和',copy:'明间待客，次间起居。露明梁架承起屋宇，几案之间自有日常。'},study:{pos:[-7.05,2.45,-4.7],target:[-9.1,2.6,-8.3],no:'03 / 04',name:'书房 · 半卷闲书',copy:'竹影入窗，琴书相伴。砚池余墨未干，雨声已落满檐前。'},bedroom:{pos:[-1.1,2.45,-4.8],target:[.65,2.3,-8.7],no:'04 / 04',name:'卧房 · 枕水而眠',copy:'帐幔低垂，素衾一叠。隔扇分出安静居所，檐雨轻叩梦边。'}};
let activeView='garden',transition=null,walking=false,roofOpen=false,roofTarget=0,nightTarget=0,night=0,isDragging=false,lastPointer={x:0,y:0},yaw=0,pitch=0,lastTime=0;
const keys=new Set();const $=s=>document.querySelector(s);const toastText=s=>{const e=$('#toast');e.textContent=s;e.classList.add('show');clearTimeout(e.timer);e.timer=setTimeout(()=>e.classList.remove('show'),3300);};
function updateViewUI(key){activeView=key;document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===key));const v=views[key];$('#place-no').textContent=v.no;$('#place-name').textContent=v.name;$('#place-copy').textContent=v.copy;$('#view-status').textContent=key==='garden'?'庭院环览':v.name;$('#enter-btn').innerHTML=key==='garden'?'步入堂屋 <span>↗</span>':'于此漫游 <span>↗</span>';document.body.classList.toggle('interior-view',key!=='garden');}
function toView(key){if(walking)setWalk(false);const v=views[key];controls.maxPolarAngle=key==='garden'?Math.PI*.48:Math.PI*.95;controls.minDistance=key==='garden'?2.5:.55;const destination=new THREE.Vector3(...v.pos);if(key==='garden'&&camera.aspect<.8)destination.multiplyScalar(1.3);transition={start:performance.now(),duration:1900,from:camera.position.clone(),to:destination,fromT:controls.target.clone(),toT:new THREE.Vector3(...v.target)};controls.enabled=false;updateViewUI(key);}
function setWalk(value){walking=value;keys.clear();transition=null;controls.enabled=!value;document.body.classList.toggle('walk-mode',value);$('#walk-btn').classList.toggle('active',value);$('#walk-hint').classList.toggle('hidden',!value);$('#crosshair').classList.toggle('hidden',!value);$('#mobile-move').classList.toggle('hidden',!value);if(value){if(activeView==='garden'){camera.position.set(-4,2.4,-1.7);controls.target.set(-4,2.3,-8);}const d=controls.target.clone().sub(camera.position).normalize();yaw=Math.atan2(-d.x,-d.z);pitch=Math.asin(d.y);camera.rotation.order='YXZ';toastText('已进入漫游 · WASD 行走，拖动环顾，Esc 返回');}else{const d=new THREE.Vector3();camera.getWorldDirection(d);controls.target.copy(camera.position).addScaledVector(d,4);controls.update();}}
function toggleRoof(){renderer.shadowMap.needsUpdate=true;roofOpen=!roofOpen;roofTarget=roofOpen?1:0;$('#roof-btn').classList.toggle('active',roofOpen);if(roofOpen&&activeView==='garden')toastText('屋顶抬起，显露梁架 · 可继续拖动观察');}
function toggleDay(){nightTarget=nightTarget?0:1;$('#day-btn').classList.toggle('night',!!nightTarget);$('#time-icon').textContent=nightTarget?'☾':'☀';$('#toggle-label').textContent=nightTarget?'夜景':'日景';document.body.classList.toggle('night-mode',!!nightTarget);}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>toView(b.dataset.view));$('#enter-btn').onclick=()=>activeView==='garden'?toView('hall'):setWalk(true);$('.brand').onclick=e=>{e.preventDefault();toView('garden');};$('#walk-btn').onclick=()=>setWalk(!walking);$('#roof-btn').onclick=toggleRoof;$('#day-btn').onclick=toggleDay;$('#help-btn').onclick=()=>$('#help').showModal();$('#close-help').onclick=()=>$('#help').close();$('#help').onclick=e=>{if(e.target===$('#help'))$('#help').close();};
addEventListener('keydown',e=>{if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)){if(walking)e.preventDefault();keys.add(e.code);}if(e.repeat)return;if(e.code==='KeyF')setWalk(!walking);if(e.code==='Escape'&&walking)setWalk(false);if(e.code==='KeyR')toggleRoof();if(e.code==='KeyT')toggleDay();if(e.code==='KeyH')$('#help').showModal();});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();isDragging=false;});
renderer.domElement.addEventListener('pointerdown',e=>{if(!walking)return;isDragging=true;lastPointer={x:e.clientX,y:e.clientY};renderer.domElement.setPointerCapture(e.pointerId);});renderer.domElement.addEventListener('pointermove',e=>{if(!walking||!isDragging)return;yaw-=(e.clientX-lastPointer.x)*.0035;pitch=clamp(pitch-(e.clientY-lastPointer.y)*.0035,-1.25,1.15);lastPointer={x:e.clientX,y:e.clientY};});renderer.domElement.addEventListener('pointerup',()=>isDragging=false);renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
document.querySelectorAll('[data-key]').forEach(b=>{b.onpointerdown=e=>{e.preventDefault();keys.add(b.dataset.key);b.setPointerCapture(e.pointerId);};b.onpointerup=b.onpointercancel=()=>keys.delete(b.dataset.key);});
function blocked(x,z){if(x<-15.4||x>14.8||z<-12.4||z>12)return true;const pond=((x-3.7)/8.55)**2+((z-4.2)/5.55)**2;if(pond<1&&!(x>4.8&&x<9.5&&Math.abs(z-(8.15-(x-5.1)*.214))<.61))return true;
 // Actual infill walls and partition solids. Doorways remain open.
 if(z<-9.82&&x>-11.3&&x<3.3)return true;if(z<-3.4&&z>-10.3&&(Math.abs(x+11.1)<.25||Math.abs(x-3.1)<.25))return true;
 if(z<-6.35&&z>-10.1&&(Math.abs(x+6.35)<.20||Math.abs(x+1.65)<.20))return true;
 // Major furniture, with a modest person radius.
 for(const px of [-11.05,-6.35,-1.65,3.05])for(const pz of [-10.08,-6.9,-3.72])if(Math.hypot(x-px,z-pz)<.29)return true;const objects=[[-4,-6.9,.96,.96],[-4,-9.43,1.85,.46],[-8.7,-7.4,1.64,.76],[-8.7,-9.58,1.6,.46],[.65,-8.93,1.6,1.08]];for(const [a,b,w,d]of objects)if(Math.abs(x-a)<w&&Math.abs(z-b)<d)return true;return false;}
function movePerson(dt){let f=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0),r=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);const len=Math.hypot(f,r)||1,speed=(keys.has('ShiftLeft')?3:1.8)*dt/len,dx=(-Math.sin(yaw)*f+Math.cos(yaw)*r)*speed,dz=(-Math.cos(yaw)*f-Math.sin(yaw)*r)*speed;let x=camera.position.x,z=camera.position.z;if(!blocked(x+dx,z))camera.position.x+=dx;if(!blocked(camera.position.x,z+dz))camera.position.z+=dz;let interior=camera.position.z<-3.18&&camera.position.x>-11.2&&camera.position.x<3.2;let onVeranda=camera.position.x<-11.5&&camera.position.z<4;const y=interior||onVeranda?2.4:2.0;camera.position.y=lerp(camera.position.y,y,Math.min(1,dt*6));camera.rotation.set(pitch,yaw,0,'YXZ');
 if(interior){const key=camera.position.x<-6.35?'study':camera.position.x>-1.65?'bedroom':'hall';if(key!==activeView)updateViewUI(key);}else if(activeView!=='garden')updateViewUI('garden');}
// Optional rain ambience synthesized locally; user gesture starts audio.
let audioCtx=null,audioGain=null,soundOn=false;
$('#sound-btn').onclick=()=>{try{if(!audioCtx){audioCtx=new(window.AudioContext||window.webkitAudioContext)();const b=audioCtx.createBuffer(1,audioCtx.sampleRate*4,audioCtx.sampleRate),d=b.getChannelData(0);let last=0;for(let i=0;i<d.length;i++){last=(last+Math.random()*.12-.06)*.98;d[i]=last;}const n=audioCtx.createBufferSource();n.buffer=b;n.loop=true;const low=audioCtx.createBiquadFilter();low.type='lowpass';low.frequency.value=2900;audioGain=audioCtx.createGain();audioGain.gain.value=0;n.connect(low).connect(audioGain).connect(audioCtx.destination);n.start();}audioCtx.resume();soundOn=!soundOn;audioGain.gain.setTargetAtTime(soundOn?.55:0,audioCtx.currentTime,.5);$('#sound-btn').classList.toggle('sound-on',soundOn);$('#sound-btn').title=soundOn?'关闭雨声':'开启雨声';$('#sound-btn').setAttribute('aria-label',soundOn?'关闭雨声':'开启雨声');toastText(soundOn?'雨声已开启':'雨声已关闭');}catch{toastText('当前浏览器暂不支持音频');}};
$('#capture-btn').onclick=()=>{composer.render();const a=document.createElement('a');a.download=`听雨园-${nightTarget?'夜景':'日景'}.png`;a.href=renderer.domElement.toDataURL('image/png');a.click();toastText('当前画面已保存');};
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.fov=camera.aspect<.8?58:42;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));composer.setSize(innerWidth,innerHeight);fxaa.material.uniforms.resolution.value.set(1/(innerWidth*renderer.getPixelRatio()),1/(innerHeight*renderer.getPixelRatio()));});

const stats={ready:false,frames:0,objects:0,triangles:0};window.garden={camera,scene,renderer,controls,views,toView,setWalk,toggleRoof,toggleDay,blocked,stats,get state(){return{view:activeView,walking,night,nightTarget,roofOpen,position:camera.position.toArray(),yaw,pitch};},setPerson(x,z,angle=0){setWalk(true);camera.position.set(x,2.4,z);yaw=angle;pitch=0;},setKeys(k){keys.clear();k.forEach(v=>keys.add(v));}};
stats.unavailable=unavailable;
function animate(ms){const t=ms*.001,elapsed=lastTime?t-lastTime:.016,dt=Math.min(.04,elapsed);lastTime=t;
 if(Math.abs(night-nightTarget)>.003)renderer.shadowMap.needsUpdate=true;night=lerp(night,nightTarget,1-Math.exp(-elapsed*.9));const n=night*night*(3-2*night);scene.background.copy(skyDay).lerp(skyNight,n);scene.fog.color.copy(scene.background);scene.fog.density=lerp(.007,.018,n);hemi.intensity=lerp(1.65,.42,n);sun.intensity=lerp(2.65,.40,n);sun.color.set(0xffeed5).lerp(new THREE.Color(0x8ab5d6),n);sun.position.set(lerp(-15,9,n),27,12);fill.intensity=lerp(.36,.22,n);scene.environmentIntensity=lerp(.6,.22,n);renderer.toneMappingExposure=lerp(1.15,1.14,n);ground.material.color.set('#d8dfd1').lerp(new THREE.Color('#30403c'),n);M.paperLight.emissiveIntensity=lerp(.22,2.3,n);lamps.forEach(({light,scale},i)=>light.intensity=lerp(2.1,30,n)*scale*(1+Math.sin(t*1.7+i*2)*.018));roomLights.forEach(l=>l.intensity=lerp(6,21,n));flames.forEach((f,i)=>f.scale.y=.067*(1+Math.sin(t*3+i)*.08));rainMat.opacity=lerp(.10,.12,n);water.material.uniforms.uRainTime.value=t;waterMat.uniforms.uTime.value=t;waterMat.uniforms.uNight.value=n;windUniform.value=t;
 $('#time-label').textContent=n>.5?'戌时 · 20:00':'申时 · 16:00';$('#weather-label').textContent=n>.5?'夜雨 · 灯暖':'雨后 · 薄雾';
 if(Math.abs(roofGroup.position.y-roofTarget*9)>.01)renderer.shadowMap.needsUpdate=true;roofGroup.position.y=lerp(roofGroup.position.y,roofTarget*9,1-Math.exp(-elapsed*2.5));roofGroup.visible=roofGroup.position.y<8.95;
 if(transition){let k=clamp((ms-transition.start)/transition.duration,0,1),ease=k*k*(3-2*k);camera.position.lerpVectors(transition.from,transition.to,ease);controls.target.lerpVectors(transition.fromT,transition.toT,ease);camera.lookAt(controls.target);if(k===1){transition=null;controls.enabled=true;controls.update();}}else if(walking)movePerson(dt);else controls.update();
 for(let i=0;i<rainCount;i++){let a=i*6;rainPos[a+1]-=dt*rainSpeeds[i];rainPos[a+4]-=dt*rainSpeeds[i];if(rainPos[a+1]<.3||(rainPos[a]>-12.3&&rainPos[a]<4.3&&rainPos[a+2]>-11.5&&rainPos[a+2]<-2.3&&rainPos[a+1]<6.8)){rainPos[a+1]=rand(11,15);rainPos[a+4]=rainPos[a+1]-.17;}}rainGeo.attributes.position.needsUpdate=true;
 for(let i=0;i<dripCount;i++){let a=i*3;dripPos[a+1]-=dt*drips[i].speed;if(dripPos[a+1]<.4)dripPos[a+1]=4.55;}dripGeo.attributes.position.needsUpdate=true;
 ringMeshes.forEach(m=>{const p=(t*m.userData.speed+m.userData.phase)%1;const s=.03+p*.53;m.scale.set(s,1,s);m.material.opacity=Math.sin(p*Math.PI)*.19;});
 for(let i=0;i<90;i++){let k=i/90,a=t*.28+k*5;smokePos[i*3]=-4+Math.sin(a*2.8+k*3)*k*.12;smokePos[i*3+1]=2.36+k*.95;smokePos[i*3+2]=-9.4+Math.sin(a*1.9)*k*.06;}smokeGeo.attributes.position.needsUpdate=true;
 composer.render();stats.frames++;stats.objects=scene.children.length;stats.triangles=renderer.info.memory.geometries;
 if(!stats.ready&&stats.frames>2){
  stats.ready=true;boot.ready();
  if(unavailable.length)toastText('部分资源未载入，已使用备用材质或光照 · 刷新可重试');
 }
 requestAnimationFrame(animate);
}
boot.step('正在绘制园林首帧');
requestAnimationFrame(animate);
