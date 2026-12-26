export function modelHTML(p,summary){
 const {w,h,d,t,diam,cut,flange,depth,x,y,twin21,vent,px,py,pd,pl}=p
 const model={W:w,H:h,D:d,T:t,diam,cut,flange,depth,drivers:[{x,y}],port:vent?{px,py,pd,pl}:null}
 if(twin21)model.drivers.push({x:twin21.x,y:twin21.y})
 const data=JSON.stringify(model).replaceAll('<','\\u003c')
 const name=String(p.name).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})
 return `<!doctype html>
<html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>IRIS · ${name} · 3D</title>
<style>
:root{color-scheme:light dark;font:16px system-ui;background:light-dark(#f7f6f2,#202325);color:light-dark(#252928,#f7f6f2)}
body{margin:0 auto;width:min(94%,1050px);padding:3vh 0;text-align:center}
strong{font-size:clamp(18px,3vw,26px);font-weight:600;overflow-wrap:anywhere}
.viz-controls{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
button{color:inherit;background:none;border:1px solid #8888;border-radius:20px;padding:10px 16px;font:inherit;cursor:pointer}
button[aria-pressed=true]{background:#176859;color:white;border-color:transparent}
small{display:block;margin-top:8px;opacity:.8}
</style>
<main id="iris-twin">
  <strong>${model.drivers.length} × ${name}</strong>
  <div>${fmt(summary.netLitres)} л · ${vent?'Фазоинвертор · '+fmt(summary.fbHz)+' Гц':'Закрытый ящик'}</div>
  <canvas aria-label="Корпус IRIS. Вращение перетаскиванием." style="width:100%;display:block;touch-action:none;cursor:grab"></canvas>
  <div class="viz-controls">
    <button class="btn" aria-pressed="true">Общий вид</button>
    <button class="btn">Фасад</button>
    <button class="btn">Без задней стенки</button>
  </div>
  <div style="margin-top:10px" aria-live="polite" class="text-small"></div>
</main>
<small>Перетащите для вращения · Форма динамиков и отделка условные</small>
<script>
(()=>{
const root=document.getElementById('iris-twin'),canvas=root.querySelector('canvas'),c=canvas.getContext('2d'),buttons=[...root.querySelectorAll('button')]
const {W,H,D,T,diam,cut,flange,depth,drivers,port}=${data}
const PI=Math.PI,TAU=PI*2,{sin,cos}=Math
let a=.49,b=.29,mode=0,drag,scale,X,Y
const wood=document.createElement('canvas')
wood.width=1300;wood.height=1040
const g=wood.getContext('2d')
let seed=21
function rand(){return (seed=seed*16807%2147483647)/2147483647}
g.fillStyle='#deb482';g.fillRect(0,0,1300,1040)
for(let i=0;i<3200;i++){
 let y=rand()*1100-30
 g.strokeStyle=rand()<.52?'rgba(112,58,27,.085)':'rgba(255,244,195,.15)'
 g.lineWidth=rand()*2.2;g.beginPath()
 for(let x=0;x<=1310;x+=10)g.lineTo(x,y+7*sin(x/170+y/60)+12*sin(x/340+y/80)+rand())
 g.stroke()
}
function P(x,y,z){
 x-=W/2;y-=H/2;z-=D/2
 const v=z*cos(a)-x*sin(a)
 return [X+scale*(x*cos(a)+z*sin(a)),Y+scale*(y*cos(b)-v*sin(b)),v*cos(b)+y*sin(b)]
}
function plane(o,u,v,f){
 const p=P(...o),q=P(...u),r=P(...v)
 c.save();c.transform(q[0]-p[0],q[1]-p[1],r[0]-p[0],r[1]-p[1],p[0],p[1]);f();c.restore()
}
function panel(w,h,shade,inside=false){
 c.drawImage(wood,0,0,w,h)
 c.fillStyle='rgba(48,22,10,'+shade+')';c.fillRect(0,0,w,h)
 if(inside){
  for(let i=0;i<40;i++){c.strokeStyle='rgba(31,15,4,.028)';c.lineWidth=2;c.strokeRect(i,i,w-2*i,h-2*i)}
 }
 c.strokeStyle='#92643f';c.lineWidth=1;c.strokeRect(0,0,w,h)
}
function circle(x,y,r,color){
 c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()
}
function radial(x,y,r,stops,dx=0,dy=0){
 let fill=c.createRadialGradient(x+dx,y+dy,0,x,y,r)
 stops.forEach(([p,s])=>fill.addColorStop(p,s));circle(x,y,r,fill)
}
function speaker(x,y){
 c.save();c.translate(x,y);c.scale(diam/316,diam/316)
 circle(2,3,158,'#84552e')
 radial(0,0,158,[[0,'#1c1e21'],[.89,'#181a1c'],[.93,'#36383b'],[.98,'#292a2b'],[.991,'#626568'],[1,'#111214']])
 for(let i=0;i<8;i++){
  c.rotate(PI/4);circle(0,149,5.3,'#101113');circle(0,148.5,3.8,'#77797a');circle(0,148.5,2.1,'#141517')
 }
 radial(0,0,140,[[0,'#141517'],[.72,'#101113'],[.76,'#24262a'],[.85,'#494c50'],[.93,'#242529'],[1,'#0c0d0f']],-2,-3)
 radial(0,0,106,[[0,'#08090a'],[.46,'#111215'],[.94,'#393c41'],[1,'#17191c']],-18,-25)
 for(let i=53;i<105;i+=2){c.strokeStyle='rgba(180,184,190,.08)';c.lineWidth=.6;c.beginPath();c.arc(0,0,i,0,TAU);c.stroke()}
 circle(0,1,51,'#0a0b0c')
 radial(0,0,48,[[0,'#55585c'],[.45,'#303236'],[1,'#111215']],-18,-21)
 c.restore()
}
function face(z,fn){plane([0,0,z],[1,0,z],[0,1,z],fn)}
function side(x,z,w,h,shade,inner){
 plane([x,0,z],[x,0,z+1],[x,1,z],()=>panel(w,h,shade,inner))
}
function lid(y,z,shade,inner){
 plane([0,y,z],[1,y,z],[0,y,z+1],()=>panel(W,D-2*T,shade,inner))
}
function tube(x,y,z,z2,r,r2,color,spokes=false){
 let parts=[]
 for(let i=0;i<96;i++){
  if(spokes&&i%12>3)continue
  let t=i*TAU/96,s=(i+1)*TAU/96
  const pts=[[t,r,z],[s,r,z],[s,r2,z2],[t,r2,z2]].map(([k,R,Z])=>P(x+R*cos(k),y+R*sin(k),Z))
  parts.push({pts,v:pts.reduce((n,p)=>n+p[2],0),light:Math.round(color*(1-.38*sin(t)-.24*cos(t)))})
 }
 for(const {pts,light:l} of parts.sort((p,q)=>q.v-p.v)){
  c.fillStyle=c.strokeStyle='rgb('+l+','+(l+2)+','+(l+5)+')';c.lineWidth=.7
  c.beginPath();pts.forEach(p=>c.lineTo(p[0],p[1]));c.closePath();c.fill();c.stroke()
 }
}
function draw(){
 const width=root.clientWidth,height=Math.min(720,Math.round(width*.94),Math.max(300,innerHeight*.65)),ratio=Math.min(devicePixelRatio,2.5)
 canvas.style.height=height+'px';canvas.width=width*ratio;canvas.height=height*ratio;c.scale(ratio,ratio)
 X=width/2;Y=height*.49
 const w=W*Math.abs(cos(a))+D*Math.abs(sin(a)),h=H*cos(b)+(W*Math.abs(sin(a))+D*Math.abs(cos(a)))*Math.abs(sin(b))
 scale=Math.min(width*.91/w,height*.88/h)
 c.save();c.translate(X,Y+h*scale*.43);c.scale(w*scale*.62,h*scale*.092)
 radial(0,0,1,[[0,'rgba(39,26,13,.25)'],[1,'rgba(39,26,13,0)']]);c.restore()
 const front=cos(a)>0,right=sin(a)>0,open=mode===2&&!front
 if(open){
  c.save();c.beginPath()
  for(const [x,y] of [[0,0],[W,0],[W,H],[0,H]]){const p=P(x,y,D-T);c.lineTo(p[0],p[1])}
  c.closePath();c.clip()
  face(T,()=>panel(W,H,.26,true))
  side(right?T:W-T,T,D-2*T,H,.39,true)
  lid(b>0?H-T:T,T,.19,true)
  const parts=drivers.map(({x,y})=>({x,y,z:depth}))
  if(port)parts.push({x:port.px,y:port.py,z:port.pl,pipe:true})
  const dist=p=>P(p.x,p.y,(T+p.z)/2)[2]
  for(const part of parts.sort((u,v)=>dist(v)-dist(u))){
   const {x,y,z}=part
   if(part.pipe){
    const r=port.pd/2
    tube(x,y,T,z,r+2,r+2,47)
    face(z,()=>{circle(x,y,r+2,'#55575a');circle(x,y,r,'#111214')})
    continue
   }
   const R=cut/2,Z=f=>T+(depth-T)*f
   tube(x,y,T,Z(.47),R*.97,R*.35,29)
   tube(x,y,T,Z(.59),R,R*.5,76,true)
   tube(x,y,Z(.56),Z(.64),R*.63,R*.63,112)
   tube(x,y,Z(.64),Z(.95),R*.61,R*.61,42)
   tube(x,y,Z(.95),depth,R*.62,R*.62,105)
   face(depth,()=>{radial(x,y,R*.62,[[0,'#40444a'],[.86,'#57595c'],[.89,'#94989b'],[1,'#626468']]);circle(x,y,R*.15,'#2d3034');circle(x,y,R*.12,'#111315')})
  }
 }
 if(open)c.restore()
 side(right?W:0,0,open?D-T:D,H,.31)
 const top=b>=0?0:H
 plane([0,top,0],[1,top,0],[0,top,1],()=>{
  panel(W,open?D-T:D,.025)
  c.strokeStyle='#966b47';c.lineWidth=.9
  for(const x of [T,W-T]){c.beginPath();c.moveTo(x,T);c.lineTo(x,D-T);c.stroke()}
  for(const z of [T,D-T]){c.beginPath();c.moveTo(0,z);c.lineTo(W,z);c.stroke()}
 })
 if(open)face(D-T,()=>{
  c.fillStyle='#d5a674'
  for(const x of [0,W-T])c.fillRect(x,0,T,H)
  for(const y of [0,H-T])c.fillRect(0,y,W,T)
 })
 else if(!front)face(D,()=>panel(W,H,.12))
 else{
  face(0,()=>{
   panel(W,H,.08)
   if(port)radial(port.px,port.py,port.pd/2,[[0,'#090a0b'],[.74,'#101113'],[.95,'#313336'],[1,'#0c0d0f']],-port.pd*.1,-port.pd*.08)
  })
  for(const {x,y} of right?drivers:drivers.slice().reverse()){
   tube(x,y,0,-flange,diam/2,diam/2,35)
   face(-flange,()=>speaker(x,y))
  }
 }
 buttons.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===mode)))
 root.lastElementChild.textContent=[
  [W,H,D].join(' × ')+' мм · стенки '+T+' мм',
  'Фланец Ø'+diam+' мм · вырез Ø'+cut+' мм'+(port?' · порт Ø'+port.pd+' мм':''),
  'Глубина динамика '+depth+' мм'+(port?' · длина порта '+port.pl+' мм':'')
 ][mode].replaceAll('.',',')
}
buttons.forEach((el,i)=>el.onclick=()=>{mode=i;a=[.49,0,PI-.18][i];b=[.29,0,.13][i];draw()})
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,a,b]}
canvas.onpointermove=e=>{if(!drag)return;a=drag[2]-(e.clientX-drag[0])*.009;b=Math.max(-1.26,Math.min(1.26,drag[3]+(e.clientY-drag[1])*.008));if(mode===1)mode=0;if(mode===2){a=Math.max(PI-.68,Math.min(PI+.68,a));b=Math.max(-.55,Math.min(.55,b))}draw()}
canvas.onlostpointercapture=()=>{drag=null}
new ResizeObserver(draw).observe(root)
window.addEventListener("resize",draw)
draw()
})()
</script></html>`
}
