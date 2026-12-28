// SPDX-License-Identifier: AGPL-3.0-only
// A projection only. Never feeds values back into a solver.
const CurveView3=(()=>{
  'use strict';
  function axes(lang,model=null){
    const labels=[
      ['АЧХ','Response','dB'],['SPL','SPL','dB'],['Импеданс','Impedance','Ω'],['Ход','Excursion','mm peak'],
      ['Фаза','Phase','°'],['Задержка','Delay','ms'],['Нагрев Re','Re loss','W']];
    return labels.concat((model?.axes||[]).map(x=>x.labels)).map(x=>[x[lang],x[2]]);
  }
  function series(response,index,lang,model=null){
    const extras=model?.traces||[];
    function scaled(v,k){return v==null?null:k*(Array.isArray(v)?Math.hypot(...v):v)}
    const a=response.rows;
    const values=[r=>r.relative_dB,r=>r.spl_dB,r=>Math.hypot(...r.impedance_ohm),
      r=>r.displacementPeak_m*1000,r=>r.transferPhase_rad*180/Math.PI,
      r=>r.delay_s==null?null:r.delay_s*1000,r=>r.coilReLoss_W][index];
    const spec=model?.axes?.[index-7];
    if(!values&&!spec)return null;
    const y=a.map(values||((r)=>scaled(r[spec.key],spec.scale))),f=a.map(x=>x.frequency_Hz);
    const lines=[{id:'total',name:axes(lang,model)[index][0],y,color:'#007e78'}];
    for(const spec of extras||[]){
      if(index!==spec.axis||!Object.hasOwn(a[0],spec.key))continue;
      lines.push({id:spec.key,name:spec.labels[lang],color:spec.color,y:a.map(r=>{
        if(spec.scale)return scaled(r[spec.key],spec.scale);
        const mag=Math.hypot(...r[spec.key]);
        return mag>0?20*Math.log10(mag/response.reference.pressure_Pa):null;
      })});
    }
    const ranges=[Infinity,-Infinity];
    for(const l of lines)for(const y of l.y)if(Number.isFinite(y)){
      ranges[0]=Math.min(y,ranges[0]);ranges[1]=Math.max(y,ranges[1]);
    }
    if(!Number.isFinite(ranges[0]))return null;
    if(ranges[1]-ranges[0]<1e-10){const pad=Math.max(1,Math.abs(ranges[1])*.05);ranges[0]-=pad;ranges[1]+=pad}
    const width=ranges[1]-ranges[0];
    const round=10**Math.floor(Math.log10(width/5));
    const step=[1,2,2.5,5,10].find(i=>i*round>=width/5)*round||width/5;
    let lo=Math.floor(ranges[0]/step)*step,hi=Math.ceil(ranges[1]/step)*step;
    if(hi-lo<step){hi+=step;lo-=step}
    return {f,lines,lo,hi,step};
  }
  function csv(response,model=null){
    const header=['frequency_Hz','response_dB','spl_dB_re_20uPa','z_re_ohm','z_im_ohm','z_phase_rad',
      'x_rms_m','x_peak_m','pressure_re_Pa','pressure_im_Pa','transfer_phase_rad','delay_s',
      'source_W','terminal_W','coil_Re_W','terminal_reactive_var','terminal_apparent_VA','energy_residual_W'];
    const extra=model?.csv||[];
    for(const [k,u] of extra){
      if(!u)header.push(k);
      else {
        const name=k.slice(0,-u.length-1);
        header.push(name+'_re_'+u,name+'_im_'+u);
      }
    }
    const lines=[header.join(',')];
    for(const a of response.rows){
      lines.push([a.frequency_Hz,a.relative_dB,a.spl_dB,...a.impedance_ohm,a.impedancePhase_rad,
        a.displacementRms_m,a.displacementPeak_m,...a.pressure_Pa,a.transferPhase_rad,a.delay_s,
        a.sourceActive_W,a.terminalActive_W,a.coilReLoss_W,a.terminalReactive_var,a.terminalApparent_VA,a.energy.residual_W,
        ...extra.flatMap(([k,u])=>u?a[k]:[a[k]])].join(','));
    }
    return lines.join('\r\n')+'\r\n';
  }
  return Object.freeze({axes,series,csv});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=CurveView3;
