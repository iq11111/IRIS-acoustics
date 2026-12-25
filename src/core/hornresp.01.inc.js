</script><script>/* RIS Box — strict Hornresp-style parameter list; not a reader for native
   project databases or graph exports. Use one key=value per line, e.g.
   S1=200
   S2=800
   L12=100
   Profile=Con
   Vrc=25
   Vtc=1200
   Chamber volumes accept explicit l / л / cm3 / см3 / cm³ / см³.
   The defaults without units are litres for Vrc and cubic cm for Vtc.
   Eg=2.83
   Rg=0
   Input units: Hornresp help, Input Parameters, pp. 2–4.
   https://pearl-hifi.com/06_Lit_Archive/14_Books_Tech_Papers/Kolbrek_Bjorn/Horn_Response_Manual.pdf
   Lrc and Atc have no separate effect in the lumped chamber approximation.
   If a driver block is incomplete, the caller retains the entire current driver.
*/
function parseHorn(text) {
  function fail(msg) {throw new Error(msg)}
  if (typeof text!=='string' || text.length>200000 || text.includes('\0'))
    fail('Нужен текстовый список параметров рупора до 200 КБ.');
  const raw=Object.create(null);
  const known=new Set(('s1 s2 l12 profile flare flare12 con exp vrc vtc eg rg ang nd '+
    'atc lrc f12 cir fta at sd cms mms mmd bl rms re le fs vas qes qms xmax pe').split(' '));
  const zero=/^(?:s[3-9]|[lf](?:23|34|45|56)|ap[l1-9]?|lpt|fr|tal|sp[1-9]?|mmp|cap|rmp|od|th|ch|par|tra|lec|hyp|obl|sph|bes|t|vrc[2-9]|vtc[2-9])$/;
  const rows=text.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
  for (let i=0;i<rows.length;i++) {
    let line=rows[i].trim();
    if (!line || /^(?:#|;|\/\/|\[.*\]$|Hornresp(?:\s+Input)?\s+Parameters$)/i.test(line)) continue;
    const match=/^([a-z][a-z0-9]*)\s*[:=]\s*(.*?)$/i.exec(line);
    if (!match) fail('Строка '+(i+1)+' требует запись вида S1=200.');
    let [,key,value]=match;
    const k=key.toLowerCase();
    if (['version','comment','date','record','title'].includes(k)) continue;
    if (k in raw) fail('Параметр '+key+' указан дважды.');
    if (!known.has(k) && !zero.test(k)) fail('Параметр '+key+' не поддерживается.');
    if (['profile','flare','flare12'].includes(k)) {
      raw[k]=value.toLowerCase().replace(/^conical$/,'con').replace(/^exponential$/,'exp');
      continue;
    }
    if (k==='ang') value=value.replace(/\s*[x×*]?\s*(?:pi|π)$/i,'');
    const chamber=k==='vrc'||k==='vtc';
    let cubicCm=k==='vtc';
    if (chamber) {
      const suffix=/(?:cm[3³]|см[3³]|л|l)$/i.exec(value);
      if (suffix) {
        cubicCm=/[3³]$/.test(suffix[0]);
        value=value.slice(0,suffix.index).trimEnd();
      }
    }
    value=value.replace(',','.').replace('−','-');
    if (!/^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value) || !Number.isFinite(+value))
      fail(chamber ? 'Проверьте '+key+'. Укажите число без единицы или добавьте л, l, см³, cm³, см3 либо cm3.'
                   : 'Проверьте числовое значение '+key+'. Введите число без единиц измерения.');
    // Both chamber volumes are stored in litres from this point on.
    raw[k]=cubicCm ? +value/1000 : +value;
    if (zero.test(k) && +value!==0)
      fail(key+' не поддерживается. Нужен один сегмент, без портов, адаптеров, поглотителя и пассивных излучателей.');
  }
  if ('ang' in raw && raw.ang!==2) fail('Поддерживается только полупространство (Ang=2 x Pi).');
  if ('nd' in raw && raw.nd!==1) fail('Поддерживается один динамик (Nd=1).');
  if (raw.eg===0) fail('В режиме источника напряжения Eg должно быть больше нуля.');
  const profiles=[raw.profile,raw.flare,raw.flare12,raw.con&&'con',raw.exp&&'exp'].filter(Boolean);
  const profile=profiles[0];
  if (!['con','exp'].includes(profile) || profiles.some(p=>p!==profile))
    fail('Задайте один профиль, Profile=Con или Profile=Exp.');
  const len=raw.l12 ?? raw[profile];
  if (!(len>0) || (raw[profile] && raw[profile]!==len)) fail('Укажите длину L12 в сантиметрах.');
  if (!(raw.s1>0 && raw.s2>=raw.s1)) fail('Нужны площади в см², S2 ≥ S1 > 0.');
  if (!(raw.vrc>0)) fail('Нужен закрытый задний объём Vrc > 0 в литрах или см³.');
  if (raw.atc && !raw.vtc) fail('Для площади Atc задайте положительный объём Vtc в см³ или литрах.');
  const out={s1:raw.s1,s2:raw.s2,len,profile,vb:raw.vrc,vtc:raw.vtc||0};
  if ('eg' in raw) out.volts=raw.eg;
  if ('rg' in raw) out.rs=raw.rg;
  const {sd,cms,bl,rms,re,le}=raw;
  if (sd>0 && re>0 && le>=0) {
    if (['fs','vas','qes','qms'].every(k=>raw[k]>0)) {
      for (const k of ['fs','vas','qes','qms']) out[k]=raw[k];
    } else if (cms>0 && bl>0 && rms>0 && (raw.mms>0 || raw.mmd>0)) {
      const area=sd*1e-4,rho=1.2,c=343;
      // Approximate free-air piston load in the low-frequency limit.
      const mass=raw.mms ? raw.mms/1000 : raw.mmd/1000+8*rho/3*(area/Math.PI)**1.5;
      const w=1/Math.sqrt(mass*cms);
      Object.assign(out,{fs:w/(2*Math.PI),vas:1000*rho*c*c*area*area*cms,
        qes:w*mass*re/(bl*bl),qms:w*mass/rms});
      if (!['fs','vas','qes','qms'].every(k=>Number.isFinite(out[k]) && out[k]>0))
        fail('Невозможно вычислить параметры динамика. Проверьте единицы измерения.');
    }
    if (out.fs) {
      Object.assign(out,{sd,re,le});
      if (raw.xmax>0) out.xmax=raw.xmax;
      if (raw.pe>0) out.pe=raw.pe;
    }
  }
  return out;
}
