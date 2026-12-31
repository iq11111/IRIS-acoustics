/* IRIS 19. Stereo bass preview. The model path carries only complex pressure H(f).
   Only Original selects the latency-aligned full-band recording. Sample rates are Hz, phase uses exp(+jωt).
   A split-rate FIR can morph with a full input history at any music position. */
class PreviewKernel19 {
 constructor(plan,channels,vol,protect=true){
  this.D=plan.D;this.sr=plan.sr;this.dry=plan.samples;this.h=plan.h;
  this.raw=this.rawNext=plan.dry?1:0;this.k=plan.taps.slice();this.fade=null;this.phase=0;this.blend=0;
  this.vol=this.goal=vol;this.vstep=0;this.vrate=0;
  this.protect=protect;this.peak=0;this.stopped=false;
  this.head=0;this.down=0;this.span=1;
  while(this.span<=this.dry+1)this.span*=2;
  this.state=Array.from({length:channels},()=>({
   x:new Float32Array(this.span*2),lo:new Float32Array(16384),z:new Float32Array(16384)
  }));
 }
 receive(o){
  if(o.stop){this.stopped=true;return}
  if(o.reset)this.peak=0;
  if(o.volume!=null){
   this.goal=o.volume;this.vstep=Math.ceil(.022*this.sr);this.vrate=(this.goal-this.vol)/this.vstep
  }
  if(o.taps){
   if(this.fade){
    const t=.5-.5*Math.cos(Math.PI*this.blend);
    this.raw+=(this.rawNext-this.raw)*t;
    for(let i=0;i<this.k.length;i++)this.k[i]+=(this.fade[i]-this.k[i])*t
   }
   this.rawNext=o.dry?1:0;this.fade=o.taps.slice();this.blend=0
  }
 }
 static ceiling(x){
  const u=Math.abs(x);
  return u<=.90?x:Math.sign(x)*(.90+.09*Math.tanh((u-.90)/.09))
 }
 process(ins,outs){
  if(this.stopped)return false;
  const {state,h,D,dry,span}=this;
  const count=outs[0].length;
  for(let n=0;n<count;n++){
   const ix=this.head=(this.head-1)&(span-1);
   const p=this.phase;
   if(p===0)this.down=(this.down-1)&8191;
   const slot=this.down,t=this.fade?(.5-.5*Math.cos(Math.PI*this.blend)):0;
   const mix=this.raw+(this.rawNext-this.raw)*t;
   if(this.vstep){this.vol+=this.vrate;if(!--this.vstep)this.vol=this.goal}
   for(let c=0;c<state.length;c++){
    const a=state[c],x=a.x,lo=a.lo,z=a.z,input=ins[c]||ins[0];
    const sample=input?input[n]:0;
    x[ix]=x[ix+span]=Number.isFinite(sample)?sample:0;
    if(p===0){
     let y=0;
     for(let i=0;i<h.length;i++)y+=h[i]*x[ix+i];
     lo[slot]=lo[slot+8192]=y;
     let v=0;
     const k=this.k;
     if(this.raw!==1)for(let i=0;i<k.length;i++)v+=k[i]*lo[slot+i];
     if(this.fade){
      let r=0;
      const next=this.fade;
      if(this.rawNext!==1)for(let i=0;i<next.length;i++)r+=next[i]*lo[slot+i];
      v+=t*(r-v)
     }
     z[slot]=z[slot+8192]=v;
    }
    let y=0;
    for(let i=p,j=slot;i<h.length;i+=D,j++)y+=h[i]*z[j];
    const r=(mix*x[ix+dry]+D*y)*this.vol;
    this.peak=Math.max(this.peak,Math.abs(r));
    outs[c][n]=this.protect?PreviewKernel19.ceiling(r):r
   }
   if(!p&&this.fade){
    this.blend+=D/(.06*this.sr);
    if(this.blend>=1){this.raw=this.rawNext;this.k=this.fade;this.fade=null;this.blend=0}
   }
   this.phase=p+1===D?0:p+1
  }
  return true
 }
}
class AudioDSP19 {
 static design(spec,sr=48000){
  if(!Number.isFinite(sr)||sr<8000||sr>192000)throw Error('Нужна частота дискретизации 8–192 кГц.');
  const D=Math.floor(sr/3000),fd=sr/D,n0=Math.round(.260*fd);
  const N=16384,taps=new Float32Array(4608);
  // Identical periodic Blackman antialias and reconstruction filters. The
  // integer delay in baseband samples is compensated on the wideband path.
  const h=new Float32Array(14*D+1);
  let u=0;
  for(let i=0;i<h.length;i++){
   const a=Math.PI*(i-7*D)/D,b=Math.PI*2*i/(h.length-1);
   u+=h[i]=(i===7*D?1:Math.sin(a)/a)*(.42-.5*Math.cos(b)+.08*Math.cos(2*b))
  }
  for(let i=0;i<h.length;i++)h[i]/=u;
  const samples=D*(n0+14);
  const base={stock22:null,D,sr,samples,delay:samples/sr,taps,h,lo:0,hi:0,start:0,lowEdge:0,
    matchDb:0,guardDb:0,peakDb:0,peakOutDb:0,bassDb:0,bassOutDb:0,limited:false,tailFraction:0,dry:!spec};
  if(!spec)return base;
  if(!Array.isArray(spec.rows)||spec.rows.length<2||!Number.isFinite(spec.refDb))throw Error('Для прослушивания нужны АЧХ, фаза и опорный уровень.');
  const rad=Math.PI/180,tau=2*Math.PI;
  const points=[];
  for(const row of spec.rows){
   const f=row.f;
   if(!Number.isFinite(f)||!(f>0))throw Error('Некорректная частота отклика.');
   if(f>1010)continue;
   if(!Number.isFinite(row.spl)&&row.spl!==-Infinity||!Number.isFinite(row.phase))throw Error('В басовой полосе нет уровня или фазы.');
   const v=row.spl===-Infinity?-240:row.spl-spec.refDb;
   if(!Number.isFinite(v)||v>200)throw Error('Проверьте опорный уровень звука.');
   points.push({f,v:Math.max(-240,v),p:row.phase*rad})
  }
  points.sort((a,b)=>a.f-b.f);
  const pts=points.filter((p,i)=>!i||p.f!==points[i-1].f);
  if(pts.length<2)throw Error('Недостаточно данных в полосе баса.');
  const hi=Math.min(spec.maxHz??1000,1000,pts[pts.length-1].f),lowEdge=Math.max(10,pts[0].f);
  const start=hi-Math.max(8,Math.min(24,.05*hi)),lo=Math.max(20,lowEdge+Math.min(6,(start-lowEdge)/2));
  if(!(start>lo+3))throw Error('Расчётная полоса слишком узкая для прослушивания.');
  // Unwrap each phase increment. Interpolate complex pressure to conserve
  // cancellation in a null, choosing a continuous angular branch along it.
  for(let i=1;i<pts.length;i++){
   const a=pts[i],b=pts[i-1];
   a.p+=tau*Math.round((b.p-a.p)/tau)
  }
  for(const a of pts){a.r=10**(a.v/20)*Math.cos(a.p);a.i=10**(a.v/20)*Math.sin(a.p)}
  function at(f){
   let a=0,b=pts.length-1;
   while(b-a>1){const m=(a+b)>>1;if(pts[m].f>f)b=m;else a=m}
   const x=pts[a],y=pts[b],t=Math.min(1,Math.max(0,(f-x.f)/(y.f-x.f)));
   const r=x.r+t*(y.r-x.r),i=x.i+t*(y.i-x.i),p=Math.atan2(i,r);
   return {g:Math.hypot(r,i),p:p+tau*Math.round((x.p+t*(y.p-x.p)-p)/tau)}
  }
  const db=v=>20*Math.log10(Math.max(1e-12,v));
  const matchTop=Math.min(start,120);
  let power=0,peak=0;
  for(let j=0;j<320;j++)power+=at(lo*(matchTop/lo)**((j+.5)/320)).g**2/320;
  for(const a of pts)if(a.f>=lowEdge&&a.f<=hi)peak=Math.max(peak,Math.hypot(a.r,a.i));
  peak=Math.max(peak,at(lowEdge).g,at(hi).g);
  if(peak<1e-10)throw Error('Расчёт почти бесшумен. Проверьте сигнал и источник.');
  const bassDb=db(Math.sqrt(power)),peakDb=db(peak),want=spec.match?-bassDb:0;
  const eq=Math.min(18,Math.max(-18,want)),guardDb=Math.min(0,24-peakDb-eq);
  const matchDb=eq+guardDb,scale=10**(matchDb/20);
  const r=new Float64Array(N),im=new Float64Array(N);
  const cosRamp=t=>.5-.5*Math.cos(Math.PI*t);
  // The solve already contains both complex Butterworth sections. Roll the
  // model off at its validity limits, never back to the unfiltered track.
  for(let j=1;j<N/2;j++){
   const f=j*fd/N;if(f<=lowEdge)continue;if(f>=hi)break;
   const x=at(f),w=f<lo?cosRamp((f-lowEdge)/(lo-lowEdge)):f>start?cosRamp((hi-f)/(hi-start)):1;
   const v=w*x.g*scale,angle=x.p;
   r[j]=r[N-j]=v*Math.cos(angle);
   im[j]=v*Math.sin(angle);im[N-j]=-im[j]
  }
  // Inverse radix-2 FFT. The taper leaves the entire early response intact.
  for(let i=1,j=0;i<N;i++){
   let bit=N>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;
   if(i<j){const t=r[i],s=im[i];r[i]=r[j];r[j]=t;im[i]=im[j];im[j]=s}
  }
  for(let size=2;size<=N;size*=2){
   const a=Math.cos(tau/size),b=Math.sin(tau/size);
   for(let ix=0;ix<N;ix+=size){
    let u=1,v=0;
    for(let i=ix;i<ix+size/2;i++){
     const j=i+size/2,x=r[j]*u-im[j]*v,y=r[j]*v+im[j]*u;
     r[j]=r[i]-x;r[i]+=x;im[j]=im[i]-y;im[i]+=y;
     const d=u*a-v*b;v=u*b+v*a;u=d
    }
   }
  }
  let raw=0,loss=0;
  for(let j=0;j<N;j++){
   const lag=j>N/2?j-N:j,i=lag+n0,v=r[j]/N;
   const w=i<0||i>=taps.length?0:i<.27*n0?cosRamp(i/(.27*n0)):i>.71*taps.length?cosRamp((taps.length-i)/(.29*taps.length)):1;
   if(i>=0&&i<taps.length)taps[i]=v*w;
   raw+=v*v;loss+=(v*(1-w))**2
  }
  return {...base,lo,hi,start,lowEdge,matchDb,guardDb,peakDb,peakOutDb:peakDb+matchDb,bassDb,bassOutDb:bassDb+matchDb,limited:Math.abs(want-matchDb)>1e-8,tailFraction:raw<1e-12?0:loss/raw,dry:false}
 }
 static async _install(ctx){
  if(!ctx.audioWorklet||typeof AudioWorkletNode==='undefined')return false;
  const src=PreviewKernel19.toString()+'\n'+
   'class PreviewWorklet19 extends AudioWorkletProcessor{'+
   'constructor(o){super();const {plan,ch,vol,protect}=o.processorOptions;this.core=new PreviewKernel19(plan,ch,vol,protect);this.port.onmessage=e=>this.core.receive(e.data);this.timer=0;this.last=0}'+
   'process(inputs,outputs){const k=this.core,ok=k.process(inputs[0],outputs[0]);if(k.protect&&++this.timer>=24){this.timer=0;if(this.last!==k.peak){this.last=k.peak;this.port.postMessage(k.peak)}}return ok}}'+
   'registerProcessor("iris-preview19",PreviewWorklet19)';
  const local=typeof location!=='undefined'&&location.protocol==='file:';const url=local?'data:text/javascript;charset=utf-8,'+encodeURIComponent(src):URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
  try{await ctx.audioWorklet.addModule(url);return true}catch{return false}finally{if(!local)URL.revokeObjectURL(url)}
 }
 static _node(ctx,plan,ch,vol,protect,meter,useWorklet){
  const init={plan,ch,vol,protect};
  if(useWorklet){
   const node=new AudioWorkletNode(ctx,'iris-preview19',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[ch],channelCount:ch,channelCountMode:'explicit',channelInterpretation:'speakers',processorOptions:init});
   if(meter)node.port.onmessage=e=>meter(e.data);
   return {node,post:o=>node.port.postMessage(o),off:()=>{node.port.postMessage({stop:true});node.port.onmessage=null;node.disconnect();node.port.close()}}
  }
  // file:// fallback for engines without Worklet in local documents.
  const node=ctx.createScriptProcessor(4096,ch,ch),core=new PreviewKernel19(plan,ch,vol,protect);
  node.onaudioprocess=e=>{
   const ins=[],outs=[];
   for(let c=0;c<ch;c++){ins.push(e.inputBuffer.getChannelData(c));outs.push(e.outputBuffer.getChannelData(c))}
   core.process(ins,outs);if(meter)meter(core.peak)
  };
  return {node,post:o=>core.receive(o),off:()=>{node.onaudioprocess=null;node.disconnect()}}
 }
 constructor(){
  this._sampleRate=48000;this._plan=AudioDSP19.design(null,this._sampleRate);
  this._vol=.2;this._a=0;this._b=0;this._pos=0;this._song=null;this._live=null;
  this._ctx=null;this._ready=null;this._action=0;this._decode=0;this._busy=false;this._jump=0;
  this.reductionDb=0;this.exportReductionDb=0;this.onended=null;this._destroyed=false
 }
 get buffer(){return this._song}
 get duration(){return this._song?.duration||0}
 get playing(){return !!(this._live||this._jump)}
 get latency(){return this._plan.delay}
 get position(){
  const o=this._live;
  if(!o)return this._pos;
  const x=o.start+Math.max(0,this._ctx.currentTime-o.at-this.latency);
  if(this._b&&x>=this._b)return this._a+(x-this._a)%(this._b-this._a);
  return Math.min(this.duration,x)
 }
 set(spec){
  const plan=AudioDSP19.design(spec,this._sampleRate);
  this._plan=plan;this.reductionDb=0;
  if(this._live)this._live.fx.post({taps:plan.taps,dry:plan.dry,reset:true});
  return plan
 }
 volume(x){
  if(x==null)return this._vol;
  if(!Number.isFinite(x))throw Error('Проверьте громкость.');
  this._vol=Math.min(1,Math.max(0,x));
  if(this._live)this._live.fx.post({volume:this._vol});
  return this._vol
 }
 async load(file){
  if(!file?.size||typeof file.arrayBuffer!=='function')throw Error('Выберите непустой аудиофайл.');
  if(file.size>220*1024*1024)throw Error('Для загрузки выберите файл до 220 МБ.');
  const id=++this._decode;
  const Context=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  if(!Context)throw Error('В этом браузере нет поддержки Web Audio.');
  const c=new Context(1,1,this._sampleRate);
  let b;
  try{b=await c.decodeAudioData(await file.arrayBuffer())}
  catch{throw Error('Не удалось декодировать файл. Попробуйте WAV, MP3 или FLAC с поддержкой в браузере.')}
  if(this._destroyed||id!==this._decode)throw Error('Загрузка отменена.');
  if(!b.length||!b.duration||b.numberOfChannels>2)throw Error('Нужна запись с одним или двумя каналами.');
  if(b.duration>1200)throw Error('Выберите фрагмент до 20 минут.');
  this.pause();this._song=b;this._pos=0;this._a=0;this._b=0;
  this.reductionDb=0;this.exportReductionDb=0;
  return b
 }
 _halt(){
  const o=this._live;
  this._live=null;
  if(!o)return;
  clearTimeout(o.timer);o.src.onended=null;
  const now=this._ctx.currentTime;
  const g=o.gate.gain;
  if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(now);else{const v=g.value;g.cancelScheduledValues(now);g.setValueAtTime(v,now)}
  g.linearRampToValueAtTime(0,now+.012);
  try{o.src.stop(now+.015)}catch{}
  setTimeout(()=>{o.fx.off();o.src.disconnect();o.gate.disconnect()},60)
 }
 _begin(){
  const ctx=this._ctx;
  let p=this._pos;
  if(this._b&&(p<this._a||p>=this._b))p=this._a;
  else if(p>=this.duration)p=0;
  const src=ctx.createBufferSource(),gate=ctx.createGain();
  src.buffer=this._song;src.loop=!!this._b;
  if(src.loop){src.loopStart=this._a;src.loopEnd=this._b}
  this.reductionDb=0;
  const fx=AudioDSP19._node(ctx,this._plan,2,this._vol,true,peak=>{
   if(this._live?.src===src)this.reductionDb=AudioDSP19._reduction(peak)
  },this._worklet);
  const at=ctx.currentTime+.006;
  const o={src,fx,at,start:p,gate,timer:null};
  this._live=o;
  gate.gain.setValueAtTime(0,at);
  gate.gain.linearRampToValueAtTime(1,at+.01);
  src.connect(fx.node);fx.node.connect(gate);gate.connect(ctx.destination);
  src.onended=()=>{
   const done=()=>{
    if(this._live!==o)return;
    const left=at+this.duration-p+this.latency-ctx.currentTime;
    if(left>.001){o.timer=setTimeout(done,Math.max(4,left*1000));return}
    this._halt();this._pos=this.duration;this.onended?.()
   };done()
  };
  src.start(at,p)
 }
 async play(){
  if(!this._song)throw Error('Сначала загрузите запись.');
  if(this._destroyed)throw Error('Проигрыватель закрыт.');
  if(this.playing){await this._ctx.resume();return}
  const action=++this._action;
  if(!this._ctx){
   const Context=window.AudioContext||window.webkitAudioContext;
   if(!Context)throw Error('Нет поддержки Web Audio.');
   const c=this._ctx=new Context({sampleRate:this._sampleRate,latencyHint:'interactive'});
   this._ready=AudioDSP19._install(c)
  }
  const [worklet]=await Promise.all([this._ready,this._ctx.resume()]);
  if(this._destroyed||action!==this._action)return;
  this._worklet=worklet;this._begin()
 }
 pause(){++this._action;clearTimeout(this._jump);this._jump=0;this._pos=this.position;this._halt();return this._pos}
 seek(x){
  if(!Number.isFinite(x))return;
  const running=this.playing;
  clearTimeout(this._jump);this._jump=0;this._halt();
  this._pos=this._b?Math.min(this._b,Math.max(this._a,x)):Math.min(this.duration,Math.max(0,x));
  if(this._b&&this._pos>=this._b)this._pos=this._a;
  if(running){
   if(this._pos<this.duration)this._jump=setTimeout(()=>{this._jump=0;if(!this._destroyed)this._begin()},50);
   else this.onended?.()
  }
  return this._pos
 }
 loop(a,b){
  const active=a!=null||b!=null;
  if(active&&(!Number.isFinite(a)||!Number.isFinite(b)||a<0||b>this.duration+.0001||b-a<.1-1e-7))throw Error('Выберите участок записи длиной хотя бы 0,1 с.');
  if(!active&&!this._b||active&&this._a===a&&this._b===b)return;
  const p=this.position;
  this._a=active?a:0;this._b=active?Math.min(this.duration,b):0;
  this.seek(p)
 }
 static _reduction(peak){return peak>.90?20*Math.log10(peak/PreviewKernel19.ceiling(peak)):0}
 async wav(a=0,b=this.duration){
  if(this._busy)throw Error('Предыдущий экспорт ещё идёт.');
  const song=this._song;
  if(!song)throw Error('Загрузите музыку для экспорта.');
  if(!Number.isFinite(a)||!Number.isFinite(b)||a<0||b>song.duration+.0001||b-a<.001)throw Error('Проверьте границы записи.');
  if(b-a>600.00001)throw Error('Экспорт WAV ограничен 10 минутами. Выберите более короткий участок.');
  this._busy=true;
  const plan=this._plan,volume=this._vol,sr=song.sampleRate,ch=song.numberOfChannels;
  const start=Math.round(a*sr),n=Math.min(song.length,Math.round(b*sr))-start,total=n+plan.samples;
  try{
   const Context=window.OfflineAudioContext||window.webkitOfflineAudioContext;
   const ctx=new Context(ch,total,sr);
   let buf;
   if(await AudioDSP19._install(ctx)){
    const src=ctx.createBufferSource(),fx=AudioDSP19._node(ctx,plan,ch,volume,false,null,true);
    src.buffer=song;src.connect(fx.node);fx.node.connect(ctx.destination);
    src.start(0,start/sr,n/sr);
    buf=await ctx.startRendering();fx.off();src.disconnect()
   }else{
    // Same resampler, kernel and interleaving when Offline Worklets are unavailable.
    buf=ctx.createBuffer(ch,total,sr);
    const core=new PreviewKernel19(plan,ch,volume,false);
    const src=Array.from({length:ch},(_,i)=>song.getChannelData(i).subarray(start,start+n));
    const dst=Array.from({length:ch},(_,i)=>buf.getChannelData(i));
    for(let i=0;i<total;i+=32768){
     core.process(src.map(v=>v.subarray(i,i+32768)),dst.map(v=>v.subarray(i,i+32768)));
     if(i%262144===0)await new Promise(r=>setTimeout(r,0))
    }
   }
   const dataBytes=n*ch*2,bytes=new ArrayBuffer(44+dataBytes),out=new DataView(bytes);
   const id=(at,s)=>{for(let i=0;i<s.length;i++)out.setUint8(at+i,s.charCodeAt(i))};
   const u16=(a,v)=>out.setUint16(a,v,true),u32=(a,v)=>out.setUint32(a,v,true);
   id(0,'RIFF');u32(4,dataBytes+36);id(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,ch);u32(24,sr);
   u32(28,sr*ch*2);u16(32,2*ch);u16(34,16);id(36,'data');u32(40,dataBytes);
   const v=Array.from({length:ch},(_,i)=>buf.getChannelData(i));
   let peak=0,k=44;
   for(let i=plan.samples;i<total;i++){
    for(let c=0;c<ch;c++){
     const x=v[c][i];peak=Math.max(peak,Math.abs(x));
     out.setInt16(k,Math.round(32767*PreviewKernel19.ceiling(x)),true);k+=2
    }
    if(i%1048576===0)await new Promise(r=>setTimeout(r,0))
   }
   this.exportReductionDb=AudioDSP19._reduction(peak);
   return new Blob([bytes],{type:'audio/wav'})
  }finally{this._busy=false}
 }
 destroy(){
  this._destroyed=true;++this._decode;this.pause();this._song=null;
  const c=this._ctx;this._ctx=null;if(c)c.close().catch(()=>{});
 }
}

// Auralization in the project editor. RMS phasors and 1 m calibration.
function listenSource19(mode,where){
 if(mode==='dry')return {title:'Исходная запись',spec:null};
 if(DW29.sidePair(p))throw Error('Для боковой пары нет фронтального эталона прослушивания / No frontal playback reference for a side pair.');
 const piPoint=!!(p.activePR25&&!where);let q={...p,dist:piPoint?p.dist:1,angle:piPoint?p.angle:0},preset=false;
 if(q.bp22&&mode!=='live')q.bp22=null;
 if(mode==='live')mode=q.activePR25?'pr25':q.bp22?'bp22':q.fold||(q.horn?'horn':q.vent?'vent':'sealed');
 q.activePR25=mode==='pr25';if(q.activePR25&&(!q.pr25||PR25.fault(q)))throw Error(q.pr25?PR25.fault(q):'Сначала выберите ПИ в разделе «Корпус».');
 if(mode==='qw'||mode==='bh'){
  if(q.fold!==mode){
   if(lastMaze[mode])for(const k of shapeKeys)q[k]=lastMaze[mode][k];
   else{q=Maze.preset({...q,free:false,fold:mode,stiffeners:[],walls:[],goal:38,ratio:1.5,flare:'flat'},3);preset=true}
  }
  Object.assign(q,{fold:mode,horn:false,vent:false})
 }else{
  if(q.fold){for(const k of shapeKeys)q[k]=plainShape[k];preset=true}
  Object.assign(q,{fold:'',free:false,horn:mode==='horn'||mode==='hr',vent:mode==='vent'})
 }
 for(const k of ['hpOrder','lpOrder']){
  if(Object.hasOwn(p,k))q[k]=p[k];else delete q[k]
 }
 q.hp=p.hp;q.lp=p.lp; // Keep Signal settings even when a maze preset is used.
 if(q.horn&&isPair(q))throw Error('Для рупора выберите один динамик.');
 if(q.vent&&(!fitPort(q)||portGeometry(q).gap13?.blocked))throw Error('Откройте ФИ и проверьте геометрию канала.');
 const fix=[];if(q.vent&&clearance(q)<0)fix.push('Проверьте пересечение порта с динамиком.');
 const w=working(q),g=projectLine(q);
 let r,caption=({pr25:'ПИ',sealed:'ЗЯ',vent:'ФИ',lt:'ЗЯ + LT',horn:'Рупор',hr:'Рупор из опыта',qw:'ЧВ',bh:'Складной рупор'})[mode];
 if(mode==='lt'){
  const o=cleanLt18(p.lt18);o.voltage=q.volts;
  const u=ltStudy18(q,o);r={...u.closed,rows:u.series[1].rows};
  caption+=' · '+n18(o.ft)+' Гц'+(o.lr!=='none'?' · LR4 '+n18(o.fx)+' Гц':'')
 }else if(mode==='hr'){
  if(!p.horn18)throw Error('Сначала сохраните опыт с рупором.');
  r=solveHorn18(w,p.horn18);caption=r.rear?'Задний рупор':'Передний рупор'
 }else if(!where&&result&&q.bp22===p.bp22&&q.fold===p.fold&&q.vent===p.vent&&q.horn===p.horn&&!!q.activePR25===!!p.activePR25&&q.dist===p.dist&&q.angle===p.angle)r=result;
 else r=solveModel(w,g);
 if(!r?.rows?.length)throw Error('Нет расчётной АЧХ. Проверьте проект.');
 if(q.fold)caption+=' · ¼ '+n18(r.quarter)+' Гц';
 if(q.vent)caption+=' · '+n18(q.pl)+' мм · Fb '+n18(r.fb)+' Гц';
 if(q.bp22)caption=bp22Name(q);
 if(DW29.on(q))caption+=' · '+PR25.names[q.driverWall29];
 if(q.activePR25){caption+=' × '+q.pr25.n+' · +'+n18(q.pr25.add,1)+' г · Fb '+n18(r.fb,1)+' Гц';if(q.pr25.example)fix.push('Пример ПИ. Сверьте паспорт.');if(q.pr25.x&&r.rows.some(t=>t.prExc>q.pr25.x))fix.push('Расчётный синус превышает Xmax ПИ.')}
 if(!q.vent&&!q.fold&&!q.horn)caption+=' · '+n18(r.net)+' л';
 if(q.horn)caption+=' · '+n18(mode==='hr'?p.horn18.len:q.len)+' см';
 if(preset)caption+=q.fold?' · пример':' · обычный корпус';
 const maxHz=Math.min(1000,r.limit||r.limitHz||1000,where?.limitHz||1000,r.rows.at(-1).f),refDb=90+20*Math.log10(q.volts/2.83);
 function mix(a,b,x){
  const k=(x-a.f)/(b.f-a.f),m=10**(a.spl/20)*(1-k),n=10**(b.spl/20)*k;
  const z=a.phase*Math.PI/180,u=b.phase*Math.PI/180,rx=m*Math.cos(z)+n*Math.cos(u),ix=m*Math.sin(z)+n*Math.sin(u);
  return [20*Math.log10(Math.max(1e-14,Math.hypot(rx,ix))),Math.atan2(ix,rx)*180/Math.PI]
 }
 let rows=r.rows.filter(t=>t.f<=maxHz*1.02).map(({f,spl,phase})=>({f,spl,phase}));
 if(where){
  let j=0;
  rows=where.rows.filter(t=>t.f<=maxHz*1.02&&t.f<=r.rows.at(-1).f).map(t=>{
   while(j<r.rows.length-2&&r.rows[j+1].f<t.f)j++;
   const [spl,phase]=mix(r.rows[j],r.rows[j+1],t.f);
   return {f:t.f,spl:spl+20*Math.log10(Math.max(1e-10,Math.hypot(t.re,t.im))),phase:phase+t.phase+360*t.f*where.align}
  });
  caption+=' · '+where.caption
 }
 if(!rows.every(t=>Number.isFinite(t.spl+t.phase))||!Number.isFinite(refDb)||!(maxHz>=35))throw Error('Недостаточно достоверных точек для прослушивания.');
 return {title:caption,fix:fix.join(' '),spec:{rows,refDb,maxHz,hp:q.hp,lp:q.lp}}
}
/*@iris:room*/function listenRoom19(mode){
 const f=mode==='furn'?cleanFurniture18(p.furniture18):null;
 if(mode==='furn'&&!f?.items.length)throw Error('Добавьте и сохраните мебель через «Настройки → Комната и мебель».');
 let r,solids=[],caption;
 if(f){
  const geo=furnitureGeometry18().analyze(f,roomBox9(p)),loss=decayFurniture18(f,geo);
  if(!loss.valid||geo.errors.length)throw Error(geo.errors[0]||'Проверьте время затухания в комнате.');
  r={...f.room,rt60:loss.b};solids=geo.solids;caption='с мебелью'
 }else if(p.furniture18){r=cleanFurniture18(p.furniture18).room;caption='без мебели'}
 else if(p.space14){r=validateSpace14(p.space14);r.rt60=Floor14.rt(r,r.floor).rt60;caption='контур'}
 else{
  const v=p.roomState;
  if(v&&!v.sources.some(s=>s.enabled))throw Error('Включите источник в комнате.');
  r=shapeFrom9(v,roomBox9(p));
  if(v)r.rt60=v.rt60??Modes11.rt60(v);
  caption=v?'комната':'учебная комната'
 }
 const ref=r.listener;
 const align=Math.min(...r.sources.filter(s=>s.enabled!==false).map(s=>Math.hypot(s.x-ref.x,s.y-ref.y,s.z-ref.z)/r.speed));
 return {key:JSON.stringify([r,mode,solids]),job:{furniture18:true,room:r,solids,options:{quality:r.quality,f:r.f,z:r.z,field:false}},align,caption:caption+' '+n18(r.w)+' × '+n18(r.d)+' м'}
}
/*@iris:end*/