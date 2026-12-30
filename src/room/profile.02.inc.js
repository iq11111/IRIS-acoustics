const Profile15=(()=>{
  'use strict';
  const pi=Math.PI;
  const keys=['d1','d2','d3','h1','h2','h3'];
  function check(condition,message){if(!condition)throw RangeError(message)}
  // Keep the numeric contract independent of the UI. A relationship can point
  // to more than one measured field; labels and rounded text are never inputs.
  function reject(code,fields,ru,en,details={}){
    throw Object.assign(new RangeError(ru),{code,fields,messageEn:en},details);
  }
  function message(error,lang='ru'){
    return lang==='en'&&error.messageEn ? error.messageEn : error.message;
  }
  function missing(fields){
    const names=fields.map(k=>k.toUpperCase()).join(', ');
    reject('PROFILE_INCOMPLETE',fields,'Заполните '+names+' в миллиметрах.',
      'Enter '+names+' in millimetres.');
  }
  function clean(raw){
    if(raw==null)return null;
    if(typeof raw!=='object'||Array.isArray(raw))
      reject('PROFILE_DATA',[],'Проверьте данные профиля.','Check the profile data.');
    const d={};
    for(const k of [...keys,'outer','curve','deff','rest','total']){
      if(raw[k]==null)continue;
      const v=raw[k],limit=k==='rest'||k==='total'?200:1300;
      if(!Number.isFinite(v)||v>limit||v<(k==='curve'?-1300:0))
        reject('PROFILE_NUMBER',[k],'Проверьте числовое значение в отмеченном поле.',
          'Check the numeric value in the highlighted field.');
      d[k]=v;
    }
    if(d.deff!=null&&d.deff<=0)
      reject('EFFECTIVE_DIAMETER',['deff'],'Эффективный диаметр должен быть положительным.',
        'The effective diameter must be positive.');
    if(!keys.some(k=>k in d)&&d.outer==null&&!d.curve&&d.rest==null&&d.total==null)return d.deff?{deff:d.deff}:null;
    const absent=keys.filter(k=>!(k in d));
    if(absent.length)missing(absent);
    const {d1,d2,d3,h1,h2,h3,outer}=d;
    if(d3<=0)reject('CAP_DIAMETER',['d3'],'D3 должен быть больше нуля.','D3 must be greater than zero.');
    if(d1<=d2||d2<=d3){
      const fields=[];
      if(d1<=d2)fields.push('d1');
      fields.push('d2');
      if(d2<=d3)fields.push('d3');
      reject('DIAMETER_ORDER',fields,'Нужны D1 > D2 > D3 > 0.','The diameters must satisfy D1 > D2 > D3 > 0.');
    }
    if(outer!=null&&outer<=d2)
      reject('SURROUND_INNER',['outer','d2'],'Наружный диаметр подвеса должен быть больше D2.',
        'The surround outer diameter must be greater than D2.');
    if(outer!=null&&outer>d1)
      reject('SURROUND_OUTER',['outer','d1'],'Наружный диаметр подвеса не должен превышать D1.',
        'The surround outer diameter must not exceed D1.');
    if(h2<h1)
      reject('CONE_DEPTH_ORDER',['h1','h2'],'Край колпачка H2 должен быть не ближе, чем основание конуса H1.',
        'The cap edge H2 must be at least as deep as the cone base H1.');
    if(Math.abs(h2-h3)>d3/2+1e-8)
      reject('CAP_SEGMENT_HEIGHT',['h2','h3','d3'],'Высота сегмента колпачка |H2 − H3| не должна превышать радиус D3/2.',
        'The cap segment height |H2 − H3| must not exceed the radius D3/2.');
    d.curve??=0;
    // The cone slopes at u=0 and u=1 are (H1-H2) ± 4*curve.
    if(Math.abs(d.curve)*4>h2-h1+1e-8){
      const limitMm=(h2-h1)/4;
      const ru=String(limitMm).replace('.',',');
      reject('CONE_CURVE_LIMIT',['curve'],
        'При этих H1 и H2 допустимый выгиб по модулю — до '+ru+' мм. При большем выгибе наклон меняет знак. Текущая квадратичная модель описывает только монотонный профиль.',
        'For these H1 and H2 values the maximum absolute cone bow is '+limitMm+' mm. Beyond this limit the slope reverses. The current quadratic model supports only monotonic profiles.',
        {limitMm});
    }
    if((d.rest==null)!==(d.total==null)||d.total<d.rest)
      reject('PROFILE_CHAMBER_VOLUME',['rest','total'],'Проверьте ранее учтённый объём камеры.',
        'Check the previously accounted chamber volume.');
    if(raw.example===true)d.example=true;
    return d;
  }
  function forDriver(raw,driver={},{requireProfile=true}={}){
    if(raw==null)return null;
    const d=clean(raw);
    if(!d?.d1){
      if(requireProfile)missing(keys.slice());
      return d; // Cleared measurements or a standalone effective diameter.
    }
    if(driver.diam>0&&d.d1>driver.diam)
      reject('PROFILE_FLANGE',['d1','diam'],'D1 не должен превышать диаметр фланца.',
        'D1 must not exceed the flange diameter.');
    if(driver.dims?.piston&&driver.dims.piston!=='cone')
      reject('PROFILE_PISTON',['piston'],'Для измеренного профиля нужна форма «Конус» в размерах A–G.',
        'A measured profile requires the cone shape in the A–G dimensions.');
    return d;
  }
  function geometry(p){
    let d;
    try{d=forDriver(p?.profile15,p,{requireProfile:false})}catch{return null}
    if(!d?.d1)return null;
    const {d1,d2,d3,h1,h2,h3,outer=null,curve}=d;
    const width=outer==null?null:(outer-d2)/2;
    const waves=width?(p.surround==='double'?2:p.surround==='single'?1:0):0;
    return {d1,d2,d3,h1,h2,h3,outer,curve,width,waves,rise:h2-h3,
      angle:Math.atan2(h2-h1,(d2-d3)/2)*180/pi};
  }
  function atRadius(g,r){
    r=Math.abs(r);
    const a=g.d3/2,b=g.d2/2,h=g.rise;
    if(r<a){
      if(!h)return g.h2;
      const R=(a*a+h*h)/(2*Math.abs(h));
      return g.h3+Math.sign(h)*r*r/(R+Math.sqrt(Math.max(0,R*R-r*r)));
    }
    if(r<=b){
      const u=(r-a)/(b-a);
      return g.h2+(g.h1-g.h2)*u+4*g.curve*u*(1-u);
    }
    if(g.waves&&r<g.outer/2){
      const w=g.width/g.waves,x=(r-b)%w;
      return g.h1-Math.sqrt(Math.max(0,x*(w-x)));
    }
    return g.h1;
  }
  function volume(g){
    if(!g)return null;
    const a=g.d3/2,b=g.d2/2,h=g.rise;
    // Integrate 2πr z(r) dr in mm³, then convert the signed terms to cm³.
    const gasket=pi*g.d1*g.d1*g.h1/4000;
    const cone=pi*(g.h2-g.h1)*(a*a+a*b+b*b)/3000;
    const curve=2*pi*g.curve*(b*b-a*a)/3000;
    const cap=-pi*h*(3*a*a+h*h)/6000;
    const radius=g.waves?g.width/(2*g.waves):0;
    // Sum n identical semi-tori centred on the mean radius of the annulus.
    const roll=-pi*pi*radius*radius*g.waves*(b+(g.width||0)/2)/1000;
    const cc=gasket+cone+curve+cap+roll;
    return {gasket,cone,curve,cap,roll,cc,litres:cc/1000,protrusion:Math.max(0,radius-g.h1)};
  }
  function sdFromDiameter(mm){return Number.isFinite(mm)&&mm>0?pi*mm*mm/400:null}
  function air(sd,x){return sd>0&&Number.isFinite(sd)&&Number.isFinite(x)&&x>=0?sd*x/10:null}
  function movement(sd,xmax,x){
    return {sd:sd>0?sd:null,xmax:xmax>0?xmax:null,x:x>=0&&Number.isFinite(x)?x:null,
      vd:xmax>0?air(sd,xmax):null,atFrequency:air(sd,x)};
  }
  // An explicitly measured remainder is required. Never add anything to
  // an existing Vtc value: it may already include part or all of this pocket.
  function chamber(p,rest){
    check(p.horn&&!p.fold&&!p.vent&&(!p.isobaric||p.isobaric==='single'),'Нужен одиночный динамик с передним рупором.');
    const v=volume(geometry(p));
    check(v&&v.cc>=0,'Проверьте профиль передней полости.');
    check(v.protrusion<=1e-8,'Подвес выступает за плоскость прокладки. Уточните фактический зазор перед переносом.');
    check(Number.isFinite(rest)&&rest>=0,'Укажите остальную часть камеры в литрах, исключая полость перед диффузором.');
    const total=rest+v.litres;
    check(total<=200,'Полный Vtc превышает 200 л.');
    return {vtc:total,profile15:{...clean(p.profile15),rest,total}};
  }
  return {clean,forDriver,message,geometry,atRadius,volume,sdFromDiameter,movement,chamber};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Profile15;

;
