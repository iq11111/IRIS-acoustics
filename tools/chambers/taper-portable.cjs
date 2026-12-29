// SPDX-License-Identifier: AGPL-3.0-only
'use strict';
// Acceptance only. The original independent targets come from the verified
// 573dd607 PC kit. No input file is regenerated or updated during preflight.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {hash,digest}=require('../q0/jobs.cjs');
const {comparison}=require('../../tests/taper-acceptance.json');
const parent='573dd607cbae4ab9984581e9ea42c476356e4b91';
const referenceSHA256='0947afb3c88ac33182a3eb7dc6498e382f66d9fdf589f50ef1b50dcfaf175c0a';
const samples={pressure_Pa:'Pa',flow_m3_s:'m3_s',sum_Pa:'Pa',impedance_ohm:'ohm'};
const scale=1e-4; // 10,000 times tighter than the unchanged solver vs ODE budget.
function reference(revision){
  assert.match(revision,/^[a-f0-9]{40}$/);
  const bytes=fs.readFileSync(path.resolve(__dirname,'../../tests/taper-reference.json'));
  assert.equal(hash(bytes),referenceSHA256,'changed 3E-2 reference bytes');
  const old=JSON.parse(bytes);
  assert.equal(old.revision,parent);
  // Only the envelope changes revision. Require the exact original formatting.
  assert(bytes.equals(Buffer.from(JSON.stringify(old,null,2)+'\n')));
  return {...old,revision};
}
function stats(){return {checked:0,different:0,maxFraction:0,worst:null}}
function near(actual,expected,unit,where,s){
  const a=Array.isArray(actual)?actual:[actual],b=Array.isArray(expected)?expected:[expected];
  assert(Array.isArray(actual)===Array.isArray(expected)&&a.length===b.length&&
    a.every(Number.isFinite)&&b.every(Number.isFinite),where+' invalid '+unit);
  const norm=Math.max(Math.hypot(...a),Math.hypot(...b));
  let delta=Math.hypot(...a.map((v,i)=>v-b[i]));
  if(unit==='rad'&&delta>Math.PI)delta=Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)));
  const limit=scale*(comparison.atol[unit]+comparison.relative*norm);
  assert(Number.isFinite(limit)&&delta<=limit,where+' '+unit+' delta='+delta+' limit='+limit);
  s.checked++;
  if(delta!==0)s.different++;
  if(delta/limit>s.maxFraction){s.maxFraction=delta/limit;s.worst=where}
}
// Allow only the four complex, non-null ODE samples. Keep controls, input
// digests, guards, nullable fields, frequency grid and tolerances exact.
function compareTargets(fresh,saved){
  const check=structuredClone(fresh),s=stats();
  for(const name of ['smoke','matrix']){
    for(const [i,job] of saved.packs[name].jobs.entries()){
      for(const [j,goal] of job.samples.entries()){
        const v=check.packs[name].jobs[i].samples[j];
        for(const [field,unit] of Object.entries(samples)){
          if(goal[field]===null)continue;
          const where=[name,job.id,goal.index,goal.f_Hz+'Hz',field].join('/');
          near(v[field],goal[field],unit,where,s);
          v[field]=goal[field]; // private comparison copy only
        }
      }
    }
  }
  assert.deepEqual(check,saved,'independent target structure, constants, identifiers or controls changed');
  return s;
}
function exact(file,expected){
  assert(fs.lstatSync(file).isFile(),path.basename(file)+' must be a regular file');
  const bytes=fs.readFileSync(file);
  assert(bytes.equals(Buffer.from(expected)),path.basename(file)+' byte mismatch');
  return hash(bytes);
}
function verifyPackage(base,manifest,{packs,targets:regenerated}){
  const targets=reference(manifest.revision);
  const targetSHA256=exact(path.join(base,'targets.json'),JSON.stringify(targets,null,2)+'\n');
  assert.deepEqual(fs.readdirSync(path.join(base,'jobs')).sort(),Object.keys(packs).map(k=>k+'.json').sort());
  for(const [name,pack] of Object.entries(packs)){
    exact(path.join(base,'jobs',name+'.json'),JSON.stringify(pack)+'\n');
    assert.equal(digest(pack.jobs),targets.packs[name].jobSHA256,name+' original input pin');
  }
  const regeneration=compareTargets(regenerated,targets);
  // All later checks use the frozen samples, even on a different libm.
  return {packs,targets,verification:{referenceSHA256,targetSHA256,regeneration}};
}

// Number checks happen before serialization. JSON.stringify silently turns
// non-finite numbers into null and can otherwise lose this distinction.
function finite(_,value){
  assert(typeof value!=='number'||Number.isFinite(value),'nonfinite report number');
  return value;
}
function encode(report){
  assert(!Object.hasOwn(report,'reportSHA256'));
  const bytes=JSON.stringify(report,finite);
  return JSON.stringify({...report,reportSHA256:hash(bytes)})+'\n';
}
function decode(bytes){
  const {reportSHA256,...report}=JSON.parse(bytes);
  assert.equal(reportSHA256,hash(JSON.stringify(report,finite)),'report SHA-256 mismatch');
  assert(bytes.equals(Buffer.from(JSON.stringify({...report,reportSHA256})+'\n')),'noncanonical report bytes');
  return report;
}

// New reports can differ in floating-point outputs between hosts. This
// extra parity check uses the same model on the same immutable input.
// It cannot replace the independent ODE checks in duct/accept.cjs.
const measured=new Map();
for(const [unit,keys] of Object.entries({
  Pa:'pressure_Pa closedPressure_Pa rearPressure_Pa front_Pa mouth_Pa sum_Pa transfer_Pa_V reference_Pa_V',
  Pa_s_m3:'terminalZ_Pa_s_m3 tapZ_Pa_s_m3',
  m3_s:'flow_m3_s left_m3_s right_m3_s source_m3_s storage_m3_s flowResidual_m3_s',
  m_s:'left_m_s right_m_s peak_m_s velocity_m_s',
  A:'current_A',V:'applied_V terminal_V',ohm:'impedance_ohm',
  W:'left_W right_W supply_W terminal_W series_W coilRe_W coilExtra_W mechanical_W front_W mouth_W '+
    'selfRadiation_W feed_W termination_W propagation_W lineResidual_W systemResidual_W',
  s:'delay_s',dB:'frontSPL_dB mouthSPL_dB spl_dB relative_dB',
  rad:'impedancePhase_rad frontPhase_rad mouthPhase_rad pressurePhase_rad transferPhase_rad',
  m:'displacement_m displacementPeak_m radiationEquivalent_m radius_m perimeter_m rangeMouth_m rangeFront_m',
  kg:'replacedAir_kg',m2:'area_m2',m3:'airOnAxis_m3',Hz:'cutoff_Hz transition_Hz maxExclusive_Hz',
  unitless:'reflection flowRatio maxWallSlope'
}))for(const key of keys.split(' '))measured.set(key,unit);

// Extend only the point-by-point QW profile. Existing taper fields
// keep their original type, key restrictions and arithmetic budget.
const guideFields=new Map(measured);
for(const [unit,keys] of Object.entries({
  Pa:'p0_Pa p1_Pa incidentFromLeft_Pa incidentFromRight_Pa',m3_s:'u0_m3_s u1_m3_s',
  W:'loss_W',unitless:'terminalRatio mouthReflection'
}))for(const k of keys.split(' '))guideFields.set(k,unit);

function peer(actual,local,where,s,fields,key=''){
  if(actual===local)return;
  const unit=fields.get(key);
  if(unit&&local!==null){
    if(unit==='rad')assert(Number.isFinite(actual)&&Math.abs(actual)<=Math.PI,where+' phase');
    return near(actual,local,unit,where,s);
  }
  if(local!==null&&typeof local==='object'){
    assert(actual!==null&&typeof actual==='object'&&Array.isArray(actual)===Array.isArray(local),where);
    assert.deepEqual(Object.keys(actual),Object.keys(local),where+' shape');
    for(const k of Object.keys(local)){
      // The source object contains the prescribed input flow as well.
      peer(actual[k],local[k],where+'.'+k,s,fields,key==='source'&&k==='flow_m3_s'?'':k);
    }
  }else assert.fail(where+' expected '+String(local));
}
function keys(obj,expected,where){
  assert.deepEqual(Object.keys(obj).filter(k=>obj[k]!==undefined).sort(),expected.split(' ').sort(),where);
}
function verifyReport(name,pack,report,guide=false){
  // Also reject invalid in-memory numbers before digesting a worker row.
  JSON.stringify(report,finite);
  keys(report,'schema producer revision sourceSHA256 jobSHA256 node workers elapsed_ms projects passed '+
    'blocked failed errors frequencyPoints results','report fields');
  assert.equal(report.producer,guide||name==='control'?'IRIS 3E waveguide':'IRIS 3E-2 taper');
  assert.match(report.node,/^v24\.\d+\.\d+$/);
  const result={exact:0,numeric:0,...stats()};
  for(const [i,row] of report.results.entries()){
    if(row.status==='blocked'){
      keys(row,'id ok inputSHA256 status code field message',row.id+' blocked fields');
      if(name==='control')assert.equal(row.field,null);
      continue;
    }
    const body=row.result.result??row.result;
    let fields='id ok status inputSHA256 outputSHA256 schema points heads net_m3 result';
    for(const key of ['fb_Hz','fc_Hz']){
      if(body.alignment?.[key]!==undefined)fields+=' '+key;
      assert.equal(row[key],body.alignment?.[key],row.id+' '+key);
    }
    keys(row,fields,row.id+' fields');
    // The shared gate has already verified the hash of this exact body
    // and required the historical pin on every passing control.
    if(name==='control'){result.exact++;continue}
    const solver=guide?require('../../src/core/waveguide.cjs'):require('../../src/core/taper.cjs');
    const local=solver.solve(pack.jobs[i].input);
    if(row.outputSHA256===digest(local))result.exact++;
    else{
      peer(row.result,local,row.id,result,guide?guideFields:measured);
      result.numeric++;
    }
  }
  return result;
}
module.exports={parent,reference,compareTargets,verifyPackage,encode,decode,verifyReport};
