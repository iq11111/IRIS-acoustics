// IR-97/98. A temporary bench. No writes to p, the catalogue or undo history.
function driverSelection29(host,getShape){
 const cards=[p,...catalog,...extra24].filter((d,i)=>!i||['fs','vas','qes','qms','re','sd'].every(k=>valid(k,d[k])));
 const field=(id,title,value='')=>'<label>'+title+' <input id="soD'+id+'" type="number" step="any" style="max-width:84px" value="'+value+'"></label>';
 const row=i=>'<fieldset style="min-width:0;margin:6px 0;border:1px solid currentColor;border-radius:6px"><legend>'+String.fromCharCode(65+i)+'</legend><select style="width:100%" id="soDd'+i+'"></select><div class="i18row">'+
  field('v'+i,'Вытеснение, л')+field('c'+i,'Вырез, мм')+field('z'+i,'Глубина, мм')+'</div><div style="white-space:pre-line" id="soDr'+i+'"></div></fieldset>';
 host.insertAdjacentHTML('beforeend','<p class="i18note">Одна головка, холодная катушка, сигнал и фильтры проекта. Крепление и движение стекла проверьте на машине. Задайте свободную глубину до ближайшего препятствия на всём ходе стекла. Если механизмы уже вычтены в САПР, оставьте ноль.</p><div class="i18row">'+
  field('lo','От, Гц',40)+field('hi','До, Гц',150)+field('ql','Утечки Ql',p.ql)+field('mech','Механизмы, л',0)+field('hole','Доступный вырез, мм')+field('gap','До стекла, мм')+'</div>'+
  '<p id="soDcommon" role="status"></p>'+[0,1,2].map(row).join('')+
  '<p class="i18note">Полоса и ход оценены в заданном интервале по Тилю и Смоллу. Вытеснение, вырез и глубину уточните по чертежу. Пустое вытеснение принимается за ноль. Порт, наполнитель и распорки взяты из исходного проекта. Утечки описаны одним Ql. Для сложной ниши нужны замеры. Подбор не меняет проект.</p>');
 const el=id=>host.querySelector('#soD'+id),val=id=>el(id).valueAsNumber;
 const slots=[0,1,2],available=cards.map((v,i)=>i).filter(i=>i&&['НЧ','Мидбас'].includes(cards[i].category));
 function populate(i){
  const d=cards[+el('d'+i).value];
  for(const [k,name] of [['v','disp'],['c','cut'],['z','depth']])el(k+i).value=Number.isFinite(d?.[name])?d[name]:''
 }
 function refresh(){
  if(!host.open)return;
  const {s,mesh}=getShape();
  const common=el('common');
  slots.forEach(i=>el('r'+i).textContent='');
  if(!mesh){common.textContent='Проверьте полость.';return}
  const lo=val('lo'),hi=val('hi'),ql=val('ql'),mech=val('mech'),gap=val('gap'),hole=val('hole');
  if(!(lo>=10&&hi<=1000&&hi>lo&&ql>=.1&&ql<=1000&&mech>=0&&mech<mesh.L)||
    ['hole','gap'].some(k=>el(k).validity.badInput||el(k).value&&!(val(k)>0))){
   common.textContent='Проверьте полосу 10…1000 Гц, объём, зазоры и Ql.';return
  }
  const ceiling=p.speed*500/Math.max(...mesh.span);
  common.textContent=(s.vent?'ФИ':'ЗЯ')+' · '+fmt(mesh.L,3)+' л − '+fmt(mech,3)+' л · '+fmt(p.volts,2)+' В RMS · '+fmt(p.dist,2)+' м'+(hi>ceiling?' · Выше '+fmt(ceiling,0)+' Гц возможны моды полости.':'');
  for(const i of slots){
   const d=cards[+el('d'+i).value],out=el('r'+i);
   if(!d)continue;
   try{
    const disp=val('v'+i),cut=val('c'+i),depth=val('z'+i);
    if(['v','c','z'].some(k=>el(k+i).validity.badInput||el(k+i).value&&!(k==='v'?val(k+i)>=0:val(k+i)>0)))throw Error('Проверьте размеры и вытеснение.');
    const data={};for(const k of ['fs','qes','qms','vas','re','sd','le','xmax','pe'])data[k]=d[k]??0;
    const one={...p,...resetExtra14(p),...motorDefaults(),...data,thermal:'cold',tsData:null,zTrace9:null,
      disp:disp||0,ql,isobaric:'single',twin21:null,duo29:null,rated21:null,shape29:null,horn:false,fold:'',free:false,
      activePR25:false,bp22:null,ortho27:false,vent:s.vent};
    const q=working(one),box=(p.w-2*p.t)*(p.h-2*p.t)*(p.d-2*p.t)/1e6;
    const r=simulate({...q,brace:q.brace+box-mesh.L+mech});
    if(!(r.net>0)||s.vent&&!(r.fb>0))throw Error('Проверьте вычеты и порт.');
    const band=r.rows.filter(a=>a.f>=lo&&a.f<=hi);
    if(band.length<2)throw Error('Расширьте полосу частот.');
    const spl=band.map(x=>x.spl),x=Math.max(...band.map(x=>x.exc)),z=Math.min(...band.map(x=>x.z));
    if(![...spl,x,z].every(Number.isFinite))throw Error('Проверьте исходные данные.');
    const reserve=(a,b)=>a>0&&b>0?fmt(a-b,1)+' мм'+(a<b?' ⚠':''):'—';
    out.textContent=fmt(r.net,3)+' л '+(s.vent?'Fb ':'Fc ')+fmt(r.fb||r.fc,1)+' Гц · SPL '+fmt(Math.min(...spl),1)+'…'+fmt(Math.max(...spl),1)+' дБ · Zmin '+fmt(z,2)+' Ом\n'+
     'Пиковый ход '+fmt(x,2)+' мм · Запас до Xmax '+reserve(d.xmax,x)+'\n'+
     'Запас по вырезу '+reserve(hole,cut)+' · До стекла '+reserve(gap,depth)+
     (!Number.isFinite(disp)?' · Вытеснение неизвестно.':'')+(!d.le&&d.le!==0?' · Le неизвестна.':'')
   }catch(e){out.textContent=e.message}
  }
 }
 for(const i of slots){
  const choice=el('d'+i);choice.add(new Option('—',-1));
  cards.forEach((v,j)=>choice.add(new Option((!j?'Динамик проекта · ':'')+v.name,j)));
  choice.value=i===0?'0':String(available[i-1]??-1);
  populate(i);choice.onchange=()=>{populate(i);refresh()}
 }
 host.addEventListener('input',e=>{if(e.target.tagName==='INPUT')refresh()});
 host.addEventListener('toggle',refresh);
 return refresh
}
