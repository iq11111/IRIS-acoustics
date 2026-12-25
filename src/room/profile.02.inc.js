const Profile15=(()=>{
  'use strict';
  const pi=Math.PI;
  const keys=['d1','d2','d3','h1','h2','h3'];
  function check(condition,message){if(!condition)throw RangeError(message)}
  function clean(raw){
    if(raw==null)return null;
    check(typeof raw==='object'&&!Array.isArray(raw),'Проверьте данные профиля.');
    const d={};
    for(const k of [...keys,'outer','curve','deff','rest','total']){
      if(raw[k]==null)continue;
      const v=raw[k],limit=k==='rest'||k==='total'?200:1300;
      check(Number.isFinite(v)&&v<=limit&&v>=(k==='curve'?-1300:0),'Проверьте числовые поля профиля и объёма.');
      d[k]=v;
    }
    if(d.deff!=null)check(d.deff>0,'Эффективный диаметр должен быть положительным.');
    if(!keys.some(k=>k in d)&&d.outer==null&&!d.curve&&d.rest==null&&d.total==null)return d.deff?{deff:d.deff}:null;
    check(keys.every(k=>k in d),'Введите шесть размеров D1–D3 и H1–H3 в миллиметрах.');
    const {d1,d2,d3,h1,h2,h3,outer}=d;
    check(d1>d2&&d2>d3&&d3>0,'Нужны D1 > D2 > D3 > 0.');
    check(outer==null||outer>d2&&outer<=d1,'Наружный диаметр подвеса должен быть больше D2 и не больше D1.');
    check(h2>=h1,'Край колпачка H2 должен быть не ближе, чем основание конуса H1.');
    check(Math.abs(h2-h3)<=d3/2+1e-8,'Высота сегмента колпачка не должна превышать радиус D3/2.');
    d.curve??=0;
    check(Math.abs(d.curve)*4<=h2-h1+1e-8,'Для плавного профиля выгиб по модулю не больше (H2 − H1)/4.');
    check((d.rest==null)===(d.total==null)&&!(d.total<d.rest),'Проверьте ранее учтённый объём камеры.');
    if(raw.example===true)d.example=true;
    return d;
  }
  function geometry(p){
    let d;
    try{d=clean(p?.profile15)}catch{return null}
    if(!d?.d1||p.diam>0&&d.d1>p.diam||p.dims?.piston&&p.dims.piston!=='cone')return null;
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
  return {clean,geometry,atRadius,volume,sdFromDiameter,movement,chamber};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Profile15;

;
/* IRIS · room transfer in the bass band, exp(+i omega t).
