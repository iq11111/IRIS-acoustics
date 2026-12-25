<script>/* Driver import for RIS Box. Text only. No database or application dependency.
   Input files may be UTF-8 or legacy Windows text, decoded by the caller.
   Blank/unknown parameters are omitted; the UI validates each property. */
function parseDriver(text, filename = '') {
  const err = message => { throw new Error(message); };
  if (typeof text !== 'string' || text.length > 5000000 || text.includes('\0'))
    err('Нужен текстовый файл динамика или проекта размером до 5 МБ.');
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
  const out = {};
  const fallback = String(filename).split(/[\\/]/).pop().replace(/\.[^.]+$/, '');
  const clean = s => String(s || '').trim().replace(/^"(.*)"$/, '$1').replace(/""/g, '"');
  const label = (brand, model) => {
    const s = [clean(brand), clean(model)].filter(Boolean).join(' ') || fallback || 'Динамик';
    out.name = s.replace(/[\x00-\x1f\x7f]/g, ' ').trim().slice(0, 150);
  };
  const n = s => {
    const t = clean(s).replace(',', '.');
    return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(t) ? Number(t) : NaN;
  };
  const put = (key, raw, factor = 1) => {
    const v = n(raw) * factor;
    if (Number.isFinite(v) && (v > 0 || (v === 0 && key === 'le')))
      out[key] = Number(v.toPrecision(10));
  };
  const near = (a,b,tol) => a > 0 && b > 0 && Math.abs(a/b-1) <= tol;
  const header = lines.findIndex(row => /^\s*\[driver(?:\s*1)?\]\s*$/i.test(row));
  if (header >= 0) {
    // WinISD stores SI units. Vd is swept volume; DVol is cabinet displacement.
    const fields = Object.create(null);
    for (let i=header+1; i<lines.length; i++) {
      const row = lines[i].trim();
      if (row.startsWith('[')) break;
      const eq = row.indexOf('=');
      if (eq > 0) fields[row.slice(0,eq).trim().toLowerCase()] = clean(row.slice(eq+1));
    }
    label(fields.brand || fields.manufacturer, fields.model);
    for (const k of ['fs','qes','qms','re','pe']) put(k, fields[k]);
    for (const k of ['vas','le','xmax','depth']) put(k, fields[k], 1000);
    put('diam', fields.outer, 1000);
    put('disp', fields.dvol, 1000);
    put('sd', fields.sd, 10000);
    if (!out.sd && n(fields.dd)>0) put('sd', Math.PI/4*n(fields.dd)**2, 10000);
    const qt = n(fields.qts);
    if (!out.qes && out.qms>qt && qt>0) put('qes', qt*out.qms/(out.qms-qt));
    if (!out.qms && out.qes>qt && qt>0) put('qms', qt*out.qes/(out.qes-qt));
  } else if (clean(lines[1]).toLowerCase() === 'v5.10') {
    // JBL SpeakerShop v5.10. First driver block in the text BDS file.
    // Vas in ft³, Sd in in², Xmax in inches, Le in mH. Validate redundant fields.
    const v = i => n(lines[i]);
    if (lines.length < 37 ||
        !near(v(25), Math.PI/4*v(26)**2, .06) ||
        !near(v(33), 1/(1/v(19)+1/v(27)), .06))
      err('Структура BDS или единицы измерения не совпадают с образцами JBL v5.10.');
    label(lines[12], lines[13]);
    put('fs',lines[18]); put('qms',lines[19]); put('vas',lines[20],28.316846592);
    put('xmax',lines[24],25.4); put('sd',lines[25],6.4516);
    put('qes',lines[27]); put('re',lines[28]); put('le',lines[29]); put('pe',lines[32]);
  } else if (clean(lines[0]) === '6.000') {
    // BassBox 6.000 sample text format. One electrical parameter set only.
    const v = i => n(lines[i]);
    if (lines.length < 98 ||
        !near(v(41), Math.PI/4*v(39)**2, .06) ||
        !near(v(70), 1/(1/v(26)+1/v(45)), .06) ||
        !near(v(43), v(35)*v(41), .06) ||
        !near(v(25), 1/(2*Math.PI*Math.sqrt(v(29)*v(31))), .06) ||
        !(v(46)===0 && v(47)===0))
      err('Нужен BB6 версии 6.000 с одним набором параметров, как в примерах BassBox.');
    label(lines[3],lines[1]);
    put('fs',lines[25]); put('qms',lines[26]); put('vas',lines[27],1000);
    put('xmax',lines[35],1000); put('sd',lines[41],10000);
    put('qes',lines[45]); put('re',lines[50]); put('le',lines[54],1000);
    put('pe',lines[66]); put('diam',lines[86],1000);
    // The round-frame layout alternates diameter and unused second axis through C.
    put('cut',lines[90],1000); put('depth',lines[95],1000);
    put('flange',lines[94],1000); put('mvd',lines[97],1000);
    if([86,88,90,92,93,94,95].every(i=>v(i)>0)&&[87,89,91].every(i=>v(i)===0))
      out.shape=[86,88,90,92,93,94,95].map(i=>Number((v(i)*1000).toPrecision(10)));
  } else {
    err('Поддерживаются WinISD WDR и WPR с секцией [Driver], JBL BDS v5.10 и BassBox BB6 6.000.');
  }
  if (!Object.keys(out).some(k => k !== 'name')) err('В файле нет числовых параметров динамика.');
  return out;
}
