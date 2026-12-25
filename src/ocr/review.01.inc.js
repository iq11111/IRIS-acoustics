let engine24;
function bytes29(s){
 const raw=atob(s),b=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)b[i]=raw.charCodeAt(i);
 return b
}
function worker29(){
 const pack=localOcr29;
 // Entirely worker-local. Tesseract's normal training data requests read the bundled weights.
 const weights=';const irisWeights='+JSON.stringify({eng:pack.eng,rus:pack.rus})+';\n'+
  'self.fetch=async (url)=>{const a=String(url).match(/\\/(eng|rus)\\.traineddata\\.gz$/);if(!a)throw Error("Unknown OCR asset");const raw=atob(irisWeights[a[1]]),v=new Uint8Array(raw.length);for(let i=0;i<v.length;i++)v[i]=raw.charCodeAt(i);return new Response(v)};\n';
 return URL.createObjectURL(new Blob([bytes29(pack.core),'\n',weights,bytes29(pack.worker)],{type:'text/javascript'}))
}
function cardLines29(words){
 const cells=words.map(w=>{
   const b=w.boundingBox||w.bbox;
   if(!b)return null;
   const h=b.height??b.y1-b.y0,width=b.width??b.x1-b.x0;
   return {x:b.x??b.x0,y:(b.y??b.y0)+h/2,h,width,text:String(w.rawValue??w.text??'').trim()}
 }).filter(w=>w?.h>0&&w.width>0&&w.text).sort((a,b)=>a.y-b.y);
 const rows=[];
 for(const a of cells){
  let row=rows.at(-1);
  if(!row||Math.abs(row.y-a.y)>.56*Math.max(row.h,a.h))rows.push(row={y:a.y,h:a.h,items:[]});
  row.h=Math.max(row.h,a.h);row.items.push(a)
 }
 for(const row of rows)row.items.sort((a,b)=>a.x-b.x);
 const lines=[],text=row=>row.items.map(w=>w.text).join(' ');
 // Require actual recognized labels, aligned values and one unambiguous owner per value.
 const tag=w=>/^(?:fs|q[tem]s|vas|re|dcr|sd|le|xmax|pe|b[lℓ]|[mcr]ms|diam|cut|disp|depth)[:=]?$/i.test(w.text);
 for(let i=0;i<rows.length;i++){
  const a=rows[i],b=rows[i+1];
  if(!b||!a.items.every(tag)||b.y-a.y>3.1*Math.max(b.h,a.h)){lines.push(text(a));continue}
  const out=[],labels=a.items,values=b.items;
  let j=0;
  for(const [k,label] of labels.entries()){
   const v=values[j];
   if(!v||!/^[-+±.,]?\d/.test(v.text)||Math.abs(v.x-label.x)>Math.max(v.h*1.6,label.width*.8,v.width*.6))break;
   if(k+1<labels.length&&v.x>=labels[k+1].x)break;
   let token=v.text;j++;
   const unit=values[j];
   if(unit&&/^[\p{L}Ωµ²³/·]+[23]?$/u.test(unit.text)&&unit.x-(v.x+v.width)<1.4*v.h&&(!labels[k+1]||unit.x<labels[k+1].x)){
    token+=' '+unit.text;j++
   }
   out.push(label.text+' '+token)
  }
  if(out.length===labels.length&&j===values.length){lines.push(...out);i++}
  else lines.push(text(a))
 }
 return lines.join('\n')
}
function getOcr24(){
 if(globalThis.Tesseract?.createWorker)return Promise.resolve(globalThis.Tesseract);
 if(!engine24)engine24=new Promise((ok,fail)=>{
   const s=document.createElement('script'),timer=setTimeout(()=>s.onerror(),25000);
   s.src=URL.createObjectURL(new Blob([bytes29(localOcr29.main)],{type:'text/javascript'}));
   s.referrerPolicy='no-referrer';
   const clean=()=>{clearTimeout(timer);URL.revokeObjectURL(s.src);s.remove()};
   s.onload=()=>{if(!globalThis.Tesseract?.createWorker)return s.onerror();clean();ok(globalThis.Tesseract)};
   s.onerror=()=>{clean();engine24=null;fail(Error('Не загрузился модуль распознавания.'))};
   document.head.append(s)
 });
 return engine24
}
async function recognize24(file,job){
 if(!file||!/^image\/(?:png|jpeg|webp|bmp)$/i.test(file.type)||file.size>18*1024*1024)throw Error('Нужен PNG, JPG, WebP или BMP до 18 МБ.');
 const bmp=await createImageBitmap(file);
 if(job.stop){bmp.close();return}
 if(bmp.width*bmp.height>30e6){bmp.close();throw Error('Обрежьте снимок до одного блока параметров.')}
 const cn=document.createElement('canvas'),s=Math.min(2.5,3400/Math.max(bmp.width,bmp.height),Math.sqrt(9e6/(bmp.width*bmp.height)));
 cn.width=Math.max(1,Math.round(s*bmp.width));cn.height=Math.max(1,Math.round(s*bmp.height));
 const c=cn.getContext('2d',{willReadFrequently:true});c.fillStyle='white';c.fillRect(0,0,cn.width,cn.height);c.drawImage(bmp,0,0,cn.width,cn.height);const original27=s>1?document.createElement('canvas'):null;if(original27){original27.width=bmp.width;original27.height=bmp.height;const g27=original27.getContext('2d');g27.fillStyle='white';g27.fillRect(0,0,bmp.width,bmp.height);g27.drawImage(bmp,0,0)}bmp.close();
 // Never mount the OCR buffer. Only the small independent copy can affect the dialog.
 const thumb=document.createElement('canvas'),ratio=Math.min(1,1024/cn.width,264/cn.height);
 thumb.width=Math.max(1,Math.round(cn.width*ratio));thumb.height=Math.max(1,Math.round(cn.height*ratio));
 thumb.setAttribute('role','img');thumb.setAttribute('aria-label','Миниатюра скриншота с параметрами динамика');
 const preview=thumb.getContext('2d');
 if(preview){preview.imageSmoothingQuality='high';preview.drawImage(cn,0,0,thumb.width,thumb.height);job.preview.replaceChildren(thumb);job.show27()}
 // Accumulate reliable pairs across passes. Rescue results even if a later pass fails.
 const records=[];
 function remember(z,boxes){
  if(job.stop)return;
  const words=boxes||z.blocks?.flatMap(b=>b.paragraphs.flatMap(p=>p.lines.flatMap(l=>l.words)))||[];
  const byColumn=words.length?cardLines29(words):'';
  let text=(byColumn&&Object.keys(parse24(byColumn).data).length>=Object.keys(parse24(z.text||'').data).length?byColumn:z.text||'').slice(0,60000);
  // Enhanced labels can make the Russian litre glyph look like n. Require an independent
  // read of the same unique decimal and its unit. Never assign Vas from a bare number.
  const numbers=t=>Array.from(t.matchAll(/(?:^|[^\d.,])(\d+(?:[.,]\d+)?)(?:[ \t]*([a-zа-я]+))?/giu),m=>[m[1].replace(',','.'),m[2]]);
  const recover=(src,other)=>src.replace(/(\bvas[ \t:=-]*(?:\r?\n[ \t]*)?)(\d+(?:[.,]\d+)?)[ \t]*[nп](?=\s|$)/giu,(m,label,value)=>{
    const v=value.replace(',','.'),occ=t=>numbers(t).filter(a=>a[0]===v),candidate=occ(other);
    return occ(src).length===1&&candidate.length===1&&/^[лl]$/iu.test(candidate[0][1]||'')?label+value+' л':m
  });
  for(const record of records){
   text=recover(text,record.text);
   const amended=recover(record.text,text);
   if(amended!==record.text){
    Object.assign(record,{text:amended},parse24(amended));record.n=Object.keys(record.data).length
   }
  }
  const a={text,confidence:z.confidence,...parse24(text)};
  a.n=Object.keys(a.data).length;records.push(a);
  const best=records.reduce((b,c)=>c.n>b.n?c:b);
  const extra=[],noise=[],seen={...best.data};
  for(const next of records)for(const [k,v] of Object.entries(next.data)){
   if(k in seen){
    if(seen[k]!==v)noise.push(spec24(k)[0]);
    continue
   }
   seen[k]=v;extra.push(k+' '+v)
  }
  // An unrecognized unit or a conflicting reading must remain visible for manual review.
  const source=best.text+(extra.length?'\n'+extra.join('\n'):'');
  const conflict=[...new Set(noise)];
  let final=source;
  if(extra.length){
   // A bad unit in the preferred reading should not hide a second legible pass.
   const read=parse24(source).data;
   if(Object.keys(read).length<Object.keys(seen).length)final=Object.entries(seen).map(([k,v])=>k+' '+v).join('\n')
  }
  job.partial={text:final,confidence:conflict.length?60:best.confidence,n:Object.keys(seen).length,
    note:conflict.length?'Результаты чтения различаются. Сверьте '+conflict.join(', ')+' по снимку.':''};
  return a
 }
 if('TextDetector' in window)try{
   const boxes=await new TextDetector().detect(cn);
   const a=remember({text:cardLines29(boxes)},boxes);
   if(a.n>=4)return job.partial
 }catch{}
 if(job.stop)return;
 job.say(job.partial?.n?'Найдено полей — '+job.partial.n+'. Проверяю подписи…':'Подготовка распознавания…');
 const T=await getOcr24();
 if(job.stop)return;
 const pic=c.getImageData(0,0,cn.width,cn.height),a=pic.data;
 let sum=0;for(let i=0;i<a.length;i+=4)sum+=a[i]*.3+a[i+1]*.59+a[i+2]*.11;
 const inverse=sum*4/a.length<124;
 for(let i=0;i<a.length;i+=4){const x=(a[i]*.3+a[i+1]*.59+a[i+2]*.11-128)*1.32;a[i]=a[i+1]=a[i+2]=128+(inverse?-x:x)}
 const input=document.createElement('canvas');input.width=cn.width;input.height=cn.height;input.getContext('2d').putImageData(pic,0,0);
 let w;
 const url=worker29();
 try{
  w=await T.createWorker('rus+eng',1,{
   workerPath:url,corePath:url,workerBlobURL:false,cacheMethod:'none',
   logger:m=>job.say((m.status==='recognizing text'?'Читаю параметры':'Подготовка OCR')+' · '+Math.round(100*(m.progress||0))+' %'),
   errorHandler:()=>job.fail?.(Error('Не удалось запустить модуль распознавания.'))
  })
 }finally{if(url)URL.revokeObjectURL(url)}
 if(job.stop){await w.terminate();return}
 job.worker=w;
 const read=async canvas=>remember((await w.recognize(canvas,{},{text:true,blocks:true})).data);
 await w.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'});
 const baseResult=await read(input);
 if(job.stop||baseResult.n>=4&&!baseResult.hints.length)return job.partial;
 job.say('Проверяю светлые подписи и единицы…');
 const high=c.getImageData(0,0,cn.width,cn.height),pixels=high.data;
 for(let i=0;i<pixels.length;i+=4){
  const y=pixels[i]*.3+pixels[i+1]*.59+pixels[i+2]*.11;
  pixels[i]=pixels[i+1]=pixels[i+2]=255-3.3*(inverse?y:255-y)
 }
 input.getContext('2d').putImageData(high,0,0);
 const contrast=await read(input);
 if(job.stop)return job.partial;
 if((!job.partial.n||job.partial.n<3||job.partial.note||/(?:^|\s)\d+(?:[.,]\d+)?\s*[nп](?=\s|$)/iu.test(job.partial.text))){
  await w.setParameters({tessedit_pageseg_mode:'11',preserve_interword_spaces:'1'});
  await read(input);
  if(!job.stop&&original27&&job.partial.n<3)await read(original27)
 }
 // A superscript 2 can look like '?' on a resampled image.
 // Only recover one ambiguous field when an independent read of
 // the original bitmap agrees on the label, value, and unit prefix.
 if(!job.stop&&original27&&job.partial?.text){
  const first=job.partial.text;
  const line=/^([ \t]*sd[ \t:=]+(\d+(?:[.,]\d+)?)[ \t]*(cm|см))\?[ \t]*$/imu;
  const a=first.match(line);
  if(a&&first.match(/\bsd\b/ig)?.length===1&&!job.partial.note){
   job.say('Проверяю единицы площади Sd…');
   await w.setParameters({tessedit_char_blacklist:'?|' });
   if(job.stop)return job.partial;
   const retry=(await w.recognize(original27,{},{text:true})).data;
   const src=retry.text||'',b=src.match(/^[ \t]*sd[ \t:=]+(\d+(?:[.,]\d+)?)[ \t]*(cm|см)[²2][ \t]*$/imu);
   if(!job.stop&&b&&src.match(/\bsd\b/ig)?.length===1&&b[1].replace(',','.')===a[2].replace(',','.')&&b[2].toLowerCase()===a[3].toLowerCase()){
    const text=first.replace(line,'$1²'),data=parse24(text).data,n=Object.keys(data).length;
    if(data.sd!=null&&n===job.partial.n+1)job.partial={...job.partial,text,n,note:'Единицу площади Sd уточнила по исходному снимку. Проверьте см².'};
   }
  }
 }
 return job.partial
}
function review24(d,onPick,draft29=null){
 const scan=!d;
 if(!d)d={source:'Снимок · сверить',extra24:true,name:'',ref:''};
