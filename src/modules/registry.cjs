// SPDX-License-Identifier: AGPL-3.0-only
// Explicit immutable descriptors, exact versions and a directed acyclic execution graph.
const ModuleAPI3=((network)=>{
  'use strict';
  const api=network.api,format='iris.modular-project',schemaVersion=1;
  function fault(code,path){
    const err=new RangeError(code+' ('+path+')');
    err.code=code;err.path=path;throw err;
  }
  function checkID(id){
    if(typeof id!=='string'||!/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/.test(id)||id.length>96)
      fault('MODULE_ID','id');
  }
  function version(v){
    if(typeof v!=='string'||!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(v)||v.length>32)
      fault('VERSION','version');
  }
  // Accept JSON values, not accessors, host objects or executable callbacks.
  // Stop before recursion limits. All solver inputs are independent snapshots.
  function copy(v,depth=0){
    if(depth>40)fault('DEPTH','json');
    if(v===null||typeof v==='string'||typeof v==='boolean'||Number.isFinite(v))return v;
    if(!v||typeof v!=='object')fault('DATA_ONLY','json');
    const arr=Array.isArray(v);
    if(!arr&&![null,Object.prototype].includes(Object.getPrototypeOf(v)))fault('DATA_ONLY','prototype');
    if(arr&&v.length>100000)fault('SIZE','list');
    const z=arr?[]:{};
    const keys=Object.keys(v);
    if(arr&&keys.length!==v.length)fault('DATA_ONLY','array');
    for(const k of keys){
      if(k==='__proto__'||k==='constructor'||k==='prototype'||arr&&String(z.length)!==k)fault('DATA_ONLY',k);
      const d=Object.getOwnPropertyDescriptor(v,k);
      if(!d||!Object.hasOwn(d,'value'))fault('DATA_ONLY',k);
      z[k]=copy(d.value,depth+1);
    }
    return Object.freeze(z);
  }
  function fields(a,keys,path){
    if(!a||typeof a!=='object'||Array.isArray(a)||keys.some(k=>!Object.hasOwn(a,k))||
       Object.keys(a).some(k=>!keys.includes(k)))fault('FORMAT',path);
  }
  // Build-time trust boundary. Only first-party descriptors statically linked
  // by the host reach this constructor. User files have a separate, data-only API.
  function create(available){
    const entries=new Map(),sequence=[],visiting=new Set(),done=new Set();
    if(!Array.isArray(available)||!available.length)fault('EMPTY_REGISTRY','modules');
    for(const {meta,compute} of available){
      const m=copy(meta);checkID(m.id);version(m.version);
      if(entries.has(m.id))fault('DUPLICATE_MODULE',m.id);
      if(m.api!==api)fault('MODULE_API',m.id);
      if(!['geometry','model','environment','measurement','visualization'].includes(m.role)||
         typeof compute!=='function'||![m.requires,m.types,m.inputs,m.outputs,m.features].every(Array.isArray)||
         ![m.types,m.inputs,m.outputs,m.features].every(a=>a.length&&a.every(k=>typeof k==='string'&&k.length)))
        fault('MANIFEST',m.id);
      const ids=new Set();
      for(const r of m.requires){
        fields(r,['id','version'],'dependency');checkID(r.id);version(r.version);
        if(ids.has(r.id))fault('DUPLICATE_DEPENDENCY',r.id);ids.add(r.id);
      }
      entries.set(m.id,Object.freeze({meta:m,compute}));
    }
    function visit(id){
      if(visiting.has(id))fault('DEPENDENCY_CYCLE',id);
      if(done.has(id))return;
      visiting.add(id);
      const m=entries.get(id).meta;
      for(const r of m.requires){
        const dep=entries.get(r.id)?.meta;
        if(!dep||dep.version!==r.version)fault('DEPENDENCY_VERSION',r.id);
        visit(r.id);
        if(['geometry','model'].includes(m.role)&&
          !['geometry','measurement'].includes(dep.role))fault('UPSTREAM_DEPENDENCY',id);
      }
      visiting.delete(id);done.add(id);sequence.push(m);
    }
    for(const id of entries.keys())visit(id);
    const list=Object.freeze(sequence);
    function inspect(raw){
      const doc=copy(raw),issues=[];
      fields(doc,['format','schemaVersion','api','active','modules'],'project');
      if(doc.format!==format||doc.schemaVersion!==schemaVersion)fault('PROJECT_VERSION','format');
      checkID(doc.active);
      if(!Array.isArray(doc.modules)||!doc.modules.length||doc.modules.length>64)fault('FORMAT','modules');
      const map=new Map();
      function issue(id,code,blocks,locked){issues.push({id,code,blocks,locked})}
      if(doc.api!==api)issue('core.api','API_MISMATCH',true,true);
      for(const part of doc.modules){
        fields(part,['id','version','enabled','data'],'module');
        checkID(part.id);version(part.version);
        if(typeof part.enabled!=='boolean'||!part.data||typeof part.data!=='object'||Array.isArray(part.data))
          fault('FORMAT',part.id);
        if(map.has(part.id))fault('DUPLICATE_MODULE',part.id);
        map.set(part.id,part);
        const installed=entries.get(part.id)?.meta;
        if(!installed||installed.version!==part.version)
          issue(part.id,installed?'VERSION_MISMATCH':'NOT_INSTALLED',part.enabled||doc.active===part.id,true);
      }
      const active=entries.get(doc.active)?.meta;
      if(active&&active.role!=='model')fault('NOT_A_MODEL',doc.active);
      const needed=new Set();
      function requirePart(id){
        if(needed.has(id))return;
        needed.add(id);
        const part=map.get(id);
        if(!part)issue(id,'MISSING_DATA',true,true);
        else if(!part.enabled)issue(id,'DISABLED',true,false);
        const m=entries.get(id)?.meta;
        if(m)for(const d of m.requires)requirePart(d.id);
      }
      requirePart(doc.active);
      for(const part of doc.modules){
        const m=entries.get(part.id)?.meta;
        if(part.enabled&&m&&m.role!=='model'&&m.role!=='geometry')requirePart(part.id);
      }
      return {doc,issues,ok:!issues.some(x=>x.blocks),locked:issues.some(x=>x.locked),
        order:list.filter(m=>needed.has(m.id)).map(m=>m.id)};
    }
    function open(text){
      if(typeof text!=='string'||text.length>8000000)fault('SIZE','project');
      const raw=JSON.parse(text.replace(/^\uFEFF/,''));
      const r=inspect(raw);
      // Preserve even whitespace, unknown settings and high-precision tokens
      // when a missing or incompatible descriptor prevents editing.
      return Object.freeze({...r,original:text});
    }
    function save(state){
      if(typeof state?.original==='string'){
        const before=open(state.original);
        if(before.locked||JSON.stringify(before.doc)===JSON.stringify(state.doc))return state.original;
      }
      const parsed=inspect(state.doc);
      if(parsed.locked)fault('READ_ONLY','project');
      return JSON.stringify(parsed.doc,null,2)+'\n';
    }
    function run(raw){
      const review=inspect(raw),output=new Map();
      const {doc,order}=review;
      if(!review.ok)return {...review,result:null,executed:[],extras:{}};
      const index=new Map(doc.modules.map(d=>[d.id,d])),executed=[],extras={};
      for(const id of order){
        const item=entries.get(id),dependencies={};
        for(const d of item.meta.requires)dependencies[d.id]=copy(output.get(d.id));
        const value=item.compute(index.get(id).data,Object.freeze(dependencies));
        output.set(id,value);executed.push(id);
        if(id!==doc.active&&item.meta.role!=='geometry')extras[id]=value;
      }
      return {...review,result:output.get(doc.active),executed,extras};
    }
    function createDocument(active,data){
      const parts=[];
      for(const m of list){
        const v=data[m.id];if(!v)continue;
        parts.push({id:m.id,version:m.version,enabled:v.enabled,data:v.data});
      }
      for(const id of Object.keys(data))if(!entries.has(id))fault('NOT_INSTALLED',id);
      return inspect({format,schemaVersion,api,active,modules:parts}).doc;
    }
    return Object.freeze({list,createDocument,open,inspect,save,run});
  }
  return Object.freeze({api,format,schemaVersion,create});
})(typeof module!=='undefined'&&module.exports?require('../core/network.cjs'):NetworkSI);
if(typeof module!=='undefined'&&module.exports)module.exports=ModuleAPI3;
