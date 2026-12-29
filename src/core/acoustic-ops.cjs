// SPDX-License-Identifier: AGPL-3.0-only
// Data-only input snapshots, complex power and phase slope. Shared by
// compact and distributed networks, without importing either solver.
const AcousticOpsSI=((math,base)=>{
  'use strict';
  const {amp,arg,mul}=math,{fail}=base,tau=2*Math.PI;
  const scale=(v,k)=>[v[0]*k,v[1]*k];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
  const power=(a,b)=>mul(a,[b[0],-b[1]]);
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
  // Frequency derivative of an interpolating parabola. No phase or delay
  // is defined at an exact transfer null. Adjacent samples must resolve wraps.
  function delays(rows){
    return rows.map((v,i)=>{
      if(rows.length<3)return null;
      const j=Math.min(Math.max(1,i),rows.length-2);
      const A=rows[j-1],B=rows[j],C=rows[j+1];
      if(!amp(A.transfer)||!amp(B.transfer)||!amp(C.transfer))return null;
      const a=B.f-A.f,b=C.f-B.f;
      const slope=(l,h,t)=>arg(power(h.transfer,l.transfer))/t;
      const lo=slope(A,B,a),hi=slope(B,C,b);
      return -(lo*b+hi*a+2*(v.f-B.f)*(hi-lo))/(tau*(a+b));
    });
  }
  return Object.freeze({copy,scale,sub,power,delays});
})(typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI,
   typeof module!=='undefined'&&module.exports?require('./piston.cjs'):PistonSI);
if(typeof module!=='undefined'&&module.exports)module.exports=AcousticOpsSI;
