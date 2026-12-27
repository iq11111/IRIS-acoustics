// SPDX-License-Identifier: AGPL-3.0-only
// Boundary for *existing* IRIS v29 projects. No file reader or UI.
// Raw (cold) -> effective parameters -> SI -> physics -> legacy plot rows.
// Never use a display string as a serialized project field.
const SealedProject=((SI,circuit)=>{
 'use strict';
 function bad(path,code='INVALID_PROJECT'){
   const err=new RangeError(code+' ('+path+')');
   err.path=path;err.code=code;throw err;
 }
 function finite(x,name){
   if(!Number.isFinite(x))bad(name);
   return x;
 }

 // The text importer and standalone API must agree on every IR-169 unit.
 function litreFactor(unit){
 const scales=new Map();
 for(const [factor,labels] of [
  [1,['l','л','liter','liters','litre','litres','литр','литра','литров','dm3','дм3']],
  [1000,['м3','m3']], [.001,['cm3','см3','cc','ml','мл']], [1e-6,['mm3','мм3']],
  [28.316846592,['ft3','cuft']], [.016387064,['in3','cuin']]
 ])for(const k of labels)scales.set(k,factor);
   return scales.get(unit.normalize('NFKC').toLowerCase().replace(/[\s^]/g,''));
 }
 function volumeSI(text){
   if(typeof text!=='string')bad('Vas','VOLUME_TEXT');
   const m=/^\s*([+]?(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:e[+\-]?\d+)?)\s*([a-zа-яё]+(?:\s*\^?\s*\d+)?|cu\s*(?:ft|in))\s*$/i.exec(text.normalize('NFKC'));
   if(!m)bad('Vas','VOLUME_UNIT');
   const factor=litreFactor(m[2]);
   if(!factor)bad('Vas','VOLUME_UNIT');
   const x=Number(m[1].replace(',','.'))*factor/1000;
   if(!Number.isFinite(x)||x<=0)bad('Vas','VOLUME_VALUE');
   return x;
 }

 function accepts(q){
   return !!q&&!q.vent&&!q.activePR25&&!q.fold&&!q.horn&&!q.bp22&&!q.ortho27&&!q.shape29
     &&!q.twin21&&(!q.isobaric||q.isobaric==='single');
 }
 // The historical model stores geometry in mm. Keep its geometrical
 // operations in one place before converting volumes at the SI boundary.
function ribSize(r){return Math.hypot(r.x2-r.x1,r.y2-r.y1)}
function ribLitres(q){return (q.stiffeners||[]).reduce((a,r)=>a+ribSize(r)*r.b*r.h/1e6,0)}

function fillParameters(p) {
  const code=Number(p.fill);
  if(!Number.isInteger(code)||code<1||code>4)return {active:false,gamma:1,qa:null};
  // Keep the calibrated coefficients of each medium and packing level separate.
  const key=(code===1?'empty':p.fillMaterial)+'_'+code;
  const custom=p.fillProfiles?.[key];
  if(custom&&Number.isFinite(custom.gamma)&&Number.isFinite(custom.qa)&&custom.gamma>=1&&custom.gamma<=1.4&&custom.qa>=.1&&custom.qa<=1e6)
    return {active:true,gamma:custom.gamma,qa:custom.qa};
  return {active:true,gamma:[1,1.04,1.08,1.20][code-1],qa:[100,50,10,5][code-1]};
}

function temperatureFactor(q){
 const t0=q.measureTemp??20,t=q.coilTemp??(t0+(q.rise||0));
 const metal=q.coil14?.material,alpha=metal==='cu'?.0038:metal==='al'?.0039:0;
 if(alpha)return (1+alpha*(t-20))/(1+alpha*(t0-20));
 return (234.5+t)/(234.5+t0)
}

function motorPoint(q){
 const baseBl=Math.sqrt((q.tsData?.bulk??(1.204*q.speed*q.speed))*(q.sd/1e4)**2*q.re/(q.vas/1000*2*Math.PI*q.fs*q.qes));
 const t0=q.measureTemp??20,t=q.magTemp??t0, material=q.magMaterial,kind=q.blMode;
 // Material examples from Devantier & Bezzola, AES 161, table 2.
 // Do not use a coercivity coefficient as a flux or BL coefficient!
 const alpha=material==='neo'?-.12:material==='ferrite'?-.20:null;
 let gain=1,reason='',notice='';
 if(kind==='estimate'){
   if(alpha==null)reason='Выберите неодим или феррит для оценки по материалу.';
   else if(Math.min(t,t0)<20||Math.max(t,t0)>100)reason='Оценка по материалу доступна от 20 до 100 °C. Введите измеренный BL или свой коэффициент.';
   else gain=(1+alpha*(t-20)/100)/(1+alpha*(t0-20)/100)
 }else if(kind==='coefficient'){
   gain=1+q.blCoefficient*(t-t0)/100;
 }else if(kind==='measured'){
   if(!(q.blBefore>0&&q.blAfter>0))reason='Укажите оба измеренных BL одной и той же головки.';
   else{
     gain=q.blAfter/q.blBefore;
     if(Math.abs(q.blBefore/baseBl-1)>.05)notice='Исходный BL отличается от расчёта по T/S более чем на 5 %. Проверьте Fs, Vas, Sd, Re и Qes. Использовано только отношение двух замеров.'
   }
 }
 if(!Number.isFinite(gain)||gain<.05||gain>5){
  reason='Изменение BL вне диапазона модели. Проверьте единицы и исходные данные.';gain=1
 }
 return {gain,baseBl,bl:baseBl*gain,alpha,reason,notice,over:q.magLimit>0&&t>q.magLimit&&kind!=='baseline'}
}

 function effective(q,{clearance_mm}={}){
   let factor=1;
   if(q.thermal==='rise')factor=temperatureFactor(q);
   if(q.thermal==='hot'&&q.hotRe>0)factor=q.hotRe/q.re;
   if(q.thermal==='pair'&&q.reA>0&&q.reB>0&&q.gapA!==q.gapB){
     const u=Math.max(0,Math.min(1,(finite(clearance_mm,'clearance_mm')-q.gapA)/(q.gapB-q.gapA)));
     factor=(q.reA+u*(q.reB-q.reA))/q.re;
   }
   const m=motorPoint(q);
   return {...q,re:q.re*factor,qes:q.qes*factor/(m.gain*m.gain),brace:q.brace+((q.fold||q.bp22)?0:ribLitres(q))};
 }

 function slabsSI(layout){
   return layout.slabs.map(({a,l,phi,sigma})=>({area_m2:a,thickness_m:l,porosity:phi,resistivity_Pa_s_m2:sigma}));
 }
 function coil(q){
   if(!q.tsData?.fit)return null;
   const k=q.le/q.tsData.raw?.le;
   if(!Number.isFinite(k)||k<=0||!Array.isArray(q.tsData.fit.branches))bad('tsData.fit');
   return q.tsData.fit.branches.map(b=>({
     r_ohm:k*finite(b?.r,'branch.r'),l_H:k*finite(b?.l,'branch.l')*.001
   }));
 }

 function fromEffective(q,{layout=null,grid=null}={}){
   if(!accepts(q))bad('topology','UNSUPPORTED_PROJECT');
   // A selected shape cannot become a rectangle by losing its descriptor.
   if(q.airShapeLitres29!=null||q.liningAir29!=null||q.apertures29!=null||q.portReach29!=null)bad('shape29','MISSING_GEOMETRY');
   for(const k of ['w','h','d','t','x','y','disp','brace','fs','vas','qes','qms','re','le','sd','speed','volts','rs','hp','lp','angle','dist'])finite(q[k],k);
   if(!['none','0','1','2','3','4'].includes(String(q.fill)))bad('fill');
   const fill=fillParameters(q),branches=coil(q);
   if(q.foam20&&!layout||!q.foam20&&layout)bad('foam20','MISSING_GEOMETRY');
   if(layout&&(!Array.isArray(layout.slabs)||!Number.isFinite(layout.solid)||!Number.isFinite(layout.pores)))bad('slabs','MISSING_GEOMETRY');
   const c=q.speed,bulk=q.tsData?.bulk;
   // Constant density is an explicit assumption of v29, not a measured value.
   const rho=bulk==null?1.204:finite(bulk,'tsData.bulk')/(c*c);
   const probe=q.source13?q.sourceHz13:undefined;
   if(probe!==undefined&&!(Number.isFinite(probe)&&probe>=10&&probe<=1000))bad('sourceHz13','PROBE_FREQUENCY');
   const ribs=ribLitres(q);
   const input={
    schema:SI.schema,
    geometry:{kind:'rectangular-sealed',outer_m:[q.w/1000,q.h/1000,q.d/1000],wall_m:q.t/1000,
      driver_m3:q.disp/1000,brace_m3:(q.brace-ribs)/1000,ribs_m3:ribs/1000,
      face:q.driverWall29??'front',x_m:q.x/1000,y_m:q.y/1000,lining:layout?slabsSI(layout):[]},
    driver:{count:1,fs_Hz:q.fs,vas_m3:q.vas/1000,qes:q.qes,qms:q.qms,re_ohm:q.re,
      sd_m2:q.sd/1e4,le_H:branches?0:q.le/1000,blocked_RL:branches},
    air:{c_m_s:c,rho_kg_m3:rho},losses:{gamma:fill.gamma,ql:fill.active?q.ql:null,qa:fill.qa},
    source:{voltage_Vrms:q.volts,rs_ohm:q.rs,hp_Hz:q.hp,lp_Hz:q.lp},
    listener:{distance_m:q.dist,angle_rad:q.angle*Math.PI/180},
    frequencies_Hz:probe!==undefined?[probe]:grid===null?SI.grid513():grid,
    coupling:q.source13?(q.phasorTrace15?'trace':'mechanical'):'none'
   };
   SI.validate(input);
   if(layout){
     const v=input.geometry.lining.reduce((a,b)=>a+b.area_m2*b.thickness_m*1000,0);
     const pores=input.geometry.lining.reduce((a,b)=>a+b.area_m2*b.thickness_m*b.porosity*1000,0);
     if(Math.abs(v-layout.solid-layout.pores)>1e-8||Math.abs(pores-layout.pores)>1e-8)bad('lining','INCONSISTENT_GEOMETRY');
   }
   return input;
 }

 // Independent public adapter for complete v29 records. The project loader
 // continues to own migrations of older schemas. No heuristic unit changes.
 function fromProject(q,context={}){
   if(!accepts(q)||q.vent!==false||q.isobaric!=='single')bad('topology','UNSUPPORTED_PROJECT');
   if(!['cold','rise','hot','pair'].includes(q.thermal))bad('thermal');
   if(!['baseline','estimate','coefficient','measured'].includes(q.blMode))bad('blMode');
   // A modern caller supplies the complete active mode. Missing measurements
   // cannot be substituted with a legacy screen default or a different preset.
   if(q.thermal==='rise'){
     for(const k of ['measureTemp','coilTemp'])if(finite(q[k],k)<=-273.15)bad(k);
   }
   if(q.thermal==='pair'){
     for(const k of ['reA','reB','gapA','gapB'])finite(q[k],k);
     if(!(q.reA>0&&q.reB>0&&q.gapA>=0&&q.gapB>=0&&q.gapA!==q.gapB))bad('thermal.pair');
   }
   if(q.thermal==='hot'&&!(finite(q.hotRe,'hotRe')>0))bad('hotRe');
   if(q.blMode==='estimate'||q.blMode==='coefficient'){
     for(const k of ['measureTemp','magTemp'])if(finite(q[k],k)<=-273.15)bad(k);
   }
   if(q.blMode==='measured')for(const k of ['blBefore','blAfter'])finite(q[k],k);
   if(q.blMode==='coefficient')finite(q.blCoefficient,'blCoefficient');
   if(Number(q.fill)>0){
     if(Number(q.fill)>1&&(typeof q.fillMaterial!=='string'||!q.fillMaterial))bad('fillMaterial');
     const key=(Number(q.fill)===1?'empty':q.fillMaterial)+'_'+q.fill;
     if(q.fillProfiles&&Object.hasOwn(q.fillProfiles,key)){
       const preset=q.fillProfiles[key];
       if(!preset||!Number.isFinite(preset.gamma)||!Number.isFinite(preset.qa)||
          preset.gamma<1||preset.gamma>1.4||preset.qa<.1||preset.qa>1e6)bad('fillProfiles.'+key);
     }
   }
   if(motorPoint(q).reason)bad('blMode','INVALID_MAGNET_MODEL');
   return fromEffective(effective(q,context),context);
 }

 function diagnostics(q){
   const out=[];
   if(q.tsData?.bulk==null)out.push({severity:'info',code:'V29_REFERENCE_AIR',rho_kg_m3:1.204});
   if(q.contour29)out.push({severity:'info',code:'EQUAL_AREA_CIRCULAR_PISTON'});
   if(motorPoint(q).reason)out.push({severity:'warning',code:'INVALID_MAGNET_MODEL'});
   // Compare *cold* supplied redundant data. Do not edit the source or
   // use the rounded manufacturer's Qts as an additional independent DOF.
   const air=q.tsData?.bulk??(1.204*q.speed*q.speed);
   const m=circuit.motor(q.fs,q.vas/1000,q.qms,q.qes,q.re,air/(q.speed*q.speed),q.speed,q.sd/1e4);
   const check={qts:m.qts,mms:m.M*1000,cms:m.C*1000,rms:m.R,bl:m.bl};
   for(const [field,calculated] of Object.entries(check)){
     const supplied=q.tsData?.raw?.[field]??q[field];
     if(supplied==null)continue;
     if(!Number.isFinite(supplied)||supplied<=0||Math.abs(supplied/calculated-1)>.05)
       out.push({severity:'warning',code:'TS_REDUNDANCY',field,supplied,calculated,relativeThreshold:.05});
   }
   return out;
 }
 function solveProject(q,context={}){
   const r=SI.solve(fromProject(q,context));
   r.diagnostics.push(...diagnostics(q));
   return r;
 }

 // Compatibility with v29 charts, CSV, heat estimates and mechanical ports.
 // Old dB floor and the single-frequency delay sentinel live only here.
 function toLegacy(result,input,layout=null){
   const {motor:m,alignment:a,reference:r,volume:v}=result;
   const deg=180/Math.PI,db=x=>x==null?-240:Math.max(-240,x);
   const rows=result.rows.map(t=>({
     portR:0,f:t.frequency_Hz,db:db(t.relative_dB),
     wallPa:Math.SQRT2*circuit.amp(t.rearPressure_Pa),spl:db(t.spl_dB),
     z:circuit.amp(t.impedance_ohm),zPhase:t.impedancePhase_rad*deg,exc:t.displacementPeak_m*1000,
     xArg29:t.displacementTransferPhase_rad,uArg29:[],
     air:0,airL:0,airMid:0,airR:0,airMean:0,airTurn:0,airGap:0,power:t.coilReLoss_W,
     phase:t.transferPhase_rad*deg,gd:(t.delay_s??0)*1000,...(t.coupling?{source13:t.coupling}:{})
   }));
   return {...(layout?{foamCalc20:layout}:{}),gross:v.gross_m3*1000,net:v.net_m3*1000,
     netEq:v.effective_m3*1000,gamma:input.losses.gamma,qa:input.losses.qa,portLitres:0,eqD:0,leff:0,fb:null,
     fc:a.fc_Hz,qtc:a.qtc,qts:m.qts,f3:a.f3_Hz,rows,mms:m.mms_kg*1000,cms:m.cms_m_N*1000,bl:m.bl_N_A,
     portR:0,portQ:null,portLoss:{enabled:false,length:0,parts:[],deltaMm:null,minRadiusMm:null},
     gap13:null,limitHz:result.applicability.max_Hz,rDriver:r.distanceToPiston_m,rPort:null,refSpl:db(r.spl_dB)};
 }
 function legacy(q,layout=null){
   const input=fromEffective(q,{layout});
   return toLegacy(SI.curve(input),input,layout);
 }
 return Object.freeze({accepts,fromProject,fromEffective,solveProject,toLegacy,legacy,diagnostics,
   volumeSI,litreFactor,slabsSI,fillParameters,temperatureFactor,motorPoint,ribSize,ribLitres,effective});
})(typeof module!=='undefined'&&module.exports?require('./sealed.cjs'):SealedSI,
   typeof module!=='undefined'&&module.exports?require('./transducer.cjs'):TransducerSI);
if(typeof module!=='undefined'&&module.exports)module.exports=SealedProject;
