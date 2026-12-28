// SPDX-License-Identifier: AGPL-3.0-only
// Data-only incidence, version 1. No solver, I/O, or user-selectable code here.
// A power port names a conjugate effort and flow, not a scene coordinate.
const EMAGraphSI=((net,base,sealed,vented)=>{
  'use strict';
  const schema='iris.ema.si/1';
  const {record,number,fail}=base;
  function entries(xs,path,min,max){
    if(!Array.isArray(xs)||xs.length<min||xs.length>max)fail('CARDINALITY',path);
    return xs;
  }
  function identifier(x,path){
    if(typeof x!=='string'||!/^[a-z][a-z0-9_.-]{0,63}$/.test(x))fail('IDENTIFIER',path);
    return x;
  }
  // Reject accessors and host objects without invoking supplied functions.
  // Input and result snapshots are disjoint, also for arrays of RL branches.
  function copy(v,path='input',depth=0){
    if(depth>18)fail('DATA_DEPTH',path);
    if(v===null||typeof v==='boolean'||typeof v==='string'||Number.isFinite(v))return v;
    if(!v||typeof v!=='object')fail('DATA_ONLY',path);
    const array=Array.isArray(v),proto=Object.getPrototypeOf(v);
    if(!array&&proto!==null&&Object.getPrototypeOf(proto)!==null)fail('DATA_ONLY',path);
    if(Object.getOwnPropertySymbols(v).length)fail('DATA_ONLY',path);
    const keys=Object.getOwnPropertyNames(v);
    if(array?(v.length>100000||keys.length!==v.length+1):keys.length>100)fail('DATA_SIZE',path);
    const result=array?[]:{};
    for(const k of keys){
      if(array&&k==='length')continue;
      const desc=Object.getOwnPropertyDescriptor(v,k);
      if(!desc.enumerable||!Object.hasOwn(desc,'value')||k==='__proto__'||k==='constructor'||k==='prototype'||
        array&&k!==String(result.length))fail('DATA_ONLY',path+'.'+k);
      result[k]=copy(desc.value,path+'.'+k,depth+1);
    }
    return result;
  }
  function divisor(n,k){
    if(!Number.isInteger(n)||n<1||n>10)fail('HEAD_COUNT','heads');
    if(!Number.isInteger(k)||k<1||n%k!==0)fail('UNBALANCED_STRINGS','wiring');
    return {series:k,parallel:n/k,factor_ohm_ratio:k/(n/k)};
  }
  function mount(g,m,index){
    const path='heads.'+index+'.mount';
    record(m,path,['face','x_m','y_m']);
    if(!['front','back','left','right','top','bottom'].includes(m.face))fail('MOUNT',path+'.face');
    const [w,h,d]=g.outer_m;
    number(m.x_m,path+'.x_m',0,m.face==='left'||m.face==='right'?d:w);
    number(m.y_m,path+'.y_m',0,m.face==='top'||m.face==='bottom'?d:h);
  }
  // Directed strings are canonical from p to n. Winding reversal changes a
  // motor's sign, never the direction of a shared branch current.
  function incidence(s){
    const nodes=new Map(),used=new Map(),owned=new Map(),out=new Map(),inc=new Map();
    function own(id,path){
      identifier(id,path);
      if(owned.has(id))fail('DUPLICATE_ID',path);
      owned.set(id,path);
    }
    for(const [i,x] of entries(s.nodes,'nodes',5,43).entries()){
      const path='nodes.'+i;
      record(x,path,['id','domain','effort','flow']);
      own(x.id,path+'.id');
      const check=net.node(x.id,x.domain);
      if(check.flow!==x.flow||check.effort!==x.effort)fail('PORT_UNITS',path);
      nodes.set(x.id,x.domain);
    }
    function use(id,type,path,unique=false){
      identifier(id,path);
      if(!nodes.has(id))fail('MISSING_NODE',path);
      if(nodes.get(id)!==type)fail('CROSS_DOMAIN',path);
      if(unique&&used.has(id))fail('NODE_ALREADY_BOUND',path);
      used.set(id,true);
    }
    const p=s.source.positive,n=s.source.negative;
    use(p,'electrical','source.positive');use(n,'electrical','source.negative');
    if(p===n)fail('SOURCE_SHORT','source');
    use(s.box.node,'acoustic','box.node',true);
    const models=new Map();
    for(const [i,m] of entries(s.models,'models',1,10).entries()){
      record(m,'models.'+i,['id','ts']);
      own(m.id,'models.'+i+'.id');models.set(m.id,m.ts);
    }
    const heads=entries(s.heads,'heads',1,10);
    const first=identifier(heads[0]?.model,'heads.0.model');
    for(const [i,h] of heads.entries()){
      const key='heads.'+i;
      record(h,key,['id','model','positive','negative','moving','front','rear','polarity','mount']);
      own(h.id,key+'.id');
      if(!models.has(h.model))fail('MISSING_MODEL',key+'.model');
      if(h.model!==first)fail('HETEROGENEOUS_UNVERIFIED',key+'.model');
      if(h.polarity!==1&&h.polarity!==-1)fail('POLARITY',key+'.polarity');
      use(h.moving,'mechanical',key+'.moving',true);
      use(h.front,'acoustic',key+'.front',true);
      use(h.rear,'acoustic',key+'.rear');
      if(h.rear!==s.box.node)fail('UNBOUND_REAR',key+'.rear');
      use(h.positive,'electrical',key+'.positive');
      use(h.negative,'electrical',key+'.negative');
      if(h.positive===h.negative)fail('SHORTED_BRANCH',key);
      if(h.positive===n||h.negative===p)fail('DIRECTION',key);
      if(!out.has(h.positive))out.set(h.positive,[]);
      out.get(h.positive).push(i);
      inc.set(h.negative,(inc.get(h.negative)||0)+1);
    }
    if(models.size!==1)fail('UNUSED_MODEL','models');
    const ducts=entries(s.ducts,'ducts',0,1);
    for(const d of ducts){
      record(d,'ducts.0',['from','to','port']);
      use(d.from,'acoustic','ducts.0.from');
      if(d.from!==s.box.node)fail('UNBOUND_PORT','ducts.0.from');
      use(d.to,'acoustic','ducts.0.to',true);
    }
    for(const [id,domain] of nodes){
      if(!used.has(id))fail('DISCONNECTED_NODE',id);
      if(domain==='electrical'&&id!==p&&id!==n){
        if(!inc.has(id)||!out.has(id))fail('OPEN_BRANCH',id);
        if(inc.get(id)!==1||out.get(id).length!==1)fail('BRIDGE_UNSUPPORTED',id);
      }
    }
    if(!out.has(p)||!inc.has(n))fail('SOURCE_OPEN','source');
    const paths=[],pathOf=[];
    for(const start of out.get(p)){
      const branch=[];
      for(let i=start;;){
        if(pathOf[i]!==undefined)fail('CYCLE','heads.'+i);
        pathOf[i]=paths.length;branch.push(i);
        const end=heads[i].negative;
        if(end===n)break;
        i=out.get(end)[0];
      }
      if(paths.length&&paths[0].length!==branch.length)fail('UNBALANCED_STRINGS','heads');
      paths.push(branch);
    }
    if(paths.flat().length!==heads.length)fail('FLOATING_LOOP','heads');
    const wiring=divisor(heads.length,paths[0].length);
    return {paths,pathOf,wiring,ts:models.get(first)};
  }
  function inspect(input){
    const s=copy(input);
    record(s,'input',['schema','nodes','source','models','heads','box','ducts','air','radiation','listener','frequencies_Hz']);
    if(s.schema!==schema)fail('SCHEMA','schema');
    const {kind,positive,negative,phase_rad,...source}=record(s.source,'source',
      ['kind','positive','negative','phase_rad','voltage_Vrms','rs_ohm','hp_Hz','lp_Hz']);
    if(kind!=='thevenin')fail('SOURCE_TYPE','source.kind');
    number(phase_rad,'source.phase_rad',-Math.PI,Math.PI);
    const {node,losses,geometry}=record(s.box,'box',['node','geometry','losses']);
    const r=record(s.radiation,'radiation',['field','frontLoad','leak']);
    if(r.field!=='piston-2pi'||r.frontLoad!=='in-mms'||r.leak!=='shared-at-heads')
      fail('RADIATION_MODEL','radiation');
    const {paths,pathOf,wiring,ts}=incidence(s);
    const g=record(geometry,'box.geometry',['kind','outer_m','wall_m','driver_m3','brace_m3','ribs_m3','lining']);
    const opened=s.ducts.length>0;
    if(g.kind!==(opened?'rectangular-vented':'rectangular-sealed'))fail('LOAD_MISMATCH','box.geometry.kind');
    const single={schema:opened?vented.schema:sealed.schema,geometry:{...g,...s.heads[0].mount},
      driver:ts,air:s.air,losses,source,listener:s.listener,frequencies_Hz:s.frequencies_Hz,coupling:'none'};
    if(opened)single.port=s.ducts[0].port;
    base.validate(single,single.schema,g.kind,opened?['port']:[]);
    for(const [i,h] of s.heads.entries()){
      mount(g,h.mount,i);
      if(opened&&single.port?.face===h.mount.face&&single.port.x_m===h.mount.x_m&&single.port.y_m===h.mount.y_m)
        fail('COINCIDENT_CENTRES','ducts.0.port');
      for(let j=0;j<i;j++){
        const a=h.mount,b=s.heads[j].mount;
        if(a.face===b.face&&a.x_m===b.x_m&&a.y_m===b.y_m)fail('COINCIDENT_CENTRES','heads.'+i);
      }
    }
    // Driver displacement is per basket. The port and lining are common.
    const n=s.heads.length,scale=wiring.factor_ohm_ratio;
    // A very large graph must be split into frequency bands by its caller.
    if(n*single.frequencies_Hz.length>100000)fail('GRAPH_SAMPLE_LIMIT','frequencies_Hz');
    const eq={...single,geometry:{...single.geometry,driver_m3:n*g.driver_m3},
      driver:{...ts,vas_m3:n*ts.vas_m3,sd_m2:n*ts.sd_m2,re_ohm:scale*ts.re_ohm,le_H:scale*ts.le_H,
        blocked_RL:ts.blocked_RL&&ts.blocked_RL.map(b=>({r_ohm:b.r_ohm*scale,l_H:b.l_H*scale}))}};
    (opened?vented:sealed).validate(eq);
    return {s,paths,pathOf,wiring,single,eq,opened};
  }
  // Conversion from a *single-head* SI description. The first position
  // must be explicit as well. No impedance or capacity comes from the UI.
  function build(template,positions,series,polarities,phase_rad=0){
    const t=copy(template,'template'),ms=entries(copy(positions,'mounts'),'mounts',1,10),n=ms.length;
    const {series:k}=divisor(n,series);
    const signs=polarities===undefined?ms.map(()=>1):entries(copy(polarities),'polarities',n,n);
    number(phase_rad,'source.phase_rad',-Math.PI,Math.PI);
    for(let i=0;i<n;i++)if(signs[i]!==1&&signs[i]!==-1)fail('POLARITY','polarities.'+i);
    if(t?.schema!==sealed.schema&&t?.schema!==vented.schema)fail('SCHEMA','template.schema');
    const opened=t.schema===vented.schema;
    base.validate(t,t.schema,opened?'rectangular-vented':'rectangular-sealed',opened?['port']:[]);
    if(t.coupling!=='none')fail('COUPLING','template.coupling');
    const {face,x_m,y_m,...geometry}=t.geometry;
    if(face!==ms[0]?.face||x_m!==ms[0]?.x_m||y_m!==ms[0]?.y_m)fail('MOUNT_MISMATCH','mounts.0');
    for(const [i,m] of ms.entries())mount(geometry,m,i);
    const nodes=[];
    function add(id,domain){nodes.push(net.node(id,domain));return id}
    add('plus','electrical');add('minus','electrical');add('chamber','acoustic');
    const heads=ms.map((m,i)=>({
      id:'h'+(i+1),model:'unit',positive:i%k?'j'+i:'plus',
      negative:(i+1)%k?add('j'+(i+1),'electrical'):'minus',
      moving:add('mass'+i,'mechanical'),front:add('front'+i,'acoustic'),rear:'chamber',
      polarity:signs[i],mount:m
    }));
    const ducts=opened?[{from:'chamber',to:add('mouth','acoustic'),port:t.port}]:[];
    return {schema,nodes,source:{kind:'thevenin',positive:'plus',negative:'minus',phase_rad,...t.source},
      heads,models:[{id:'unit',ts:t.driver}],box:{node:'chamber',geometry,losses:t.losses},
      ducts,air:t.air,radiation:{field:'piston-2pi',frontLoad:'in-mms',leak:'shared-at-heads'},
      listener:t.listener,frequencies_Hz:t.frequencies_Hz};
  }
  return Object.freeze({schema,divisor,build,inspect});
})(typeof module!=='undefined'&&module.exports?require('./network.cjs'):NetworkSI,
   typeof module!=='undefined'&&module.exports?require('./piston.cjs'):PistonSI,
   typeof module!=='undefined'&&module.exports?require('./sealed.cjs'):SealedSI,
   typeof module!=='undefined'&&module.exports?require('./vented.cjs'):VentedSI);
if(typeof module!=='undefined'&&module.exports)module.exports=EMAGraphSI;
