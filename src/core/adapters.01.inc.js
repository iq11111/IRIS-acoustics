 dlg.addEventListener('cancel',e=>{e.preventDefault();exit()});go(0);dlg.showModal()
}

// IRIS 29.1 · BassBox 6.000. Indices below are zero-based. Only the active
// chamber slots are meaningful. Files can keep numbers from other designs.
// No third-party program is invoked, no evaluated fields are fabricated.
function bass23(){
 const fail=msg=>{throw Error('BassBox · '+msg)};
 function read(text){
  if(typeof text!=='string'||text.length>5000000||text.includes('\0'))fail('Нужен текстовый проект BB6 до 5 МБ.');
  const rows=text.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
  if(rows[0].trim()!=='6.000'||rows.length<572||rows.length>575||rows.slice(572).some(r=>r.trim()))fail('Нужен полный проект BB6 формата 6.000 с известной структурой.');
  const num=(i,min=0,max=1e9)=>{
   const s=rows[i].trim().replace(',','.');
   if(s.length>50||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s)||!(+s>=min&&+s<=max))fail('Проверьте число в строке '+(i+1)+' файла BB6.');
   return +s;
  };
  const pos=i=>num(i,1e-14), near=(x,y,t=.06)=>Math.abs(x-y)<=t*Math.max(Math.abs(x),Math.abs(y));
  const kind=({1:'sealed',2:'vented',3:'bp4',4:'bp6'})[num(284)];
  if(!kind)fail('Поддерживаются ЗЯ, ФИ, БП‑4 и параллельный БП‑6. Пассивный излучатель и другие схемы требуют отдельного расчёта.');
  if(num(8)!==1||num(19)!==1||[46,47,51,52,55,56].some(i=>num(i)!==0)||!near(pos(27),pos(28),.0001)||!near(pos(41),pos(42),.0001))fail('Для сверки нужна одна головка с одним набором электрических параметров.');
  const name=[rows[3],rows[1]].map(v=>v.replace(/[\x00-\x1f<>]/g,'').trim().slice(0,90)).filter(Boolean).join(' ')||'Головка BB6';
  const p={kind,name,fs:pos(25),vas:pos(27)*1000,qms:pos(26),qes:pos(45),qts:pos(70),re:pos(50),le:num(54)*1000,sd:pos(41)*10000,xmax:num(35)*1000,pe:num(66),f3:pos(317)};
  if(!near(p.qts,1/(1/p.qms+1/p.qes))||!near(pos(41),Math.PI*pos(39)**2/4)||!near(num(43),num(35)*pos(41))||!near(p.fs,1/(2*Math.PI*Math.sqrt(pos(29)*pos(31)))))fail('Параметры головки противоречат друг другу. Перепроверьте Fs, Sd, Qts и Vd и пересохраните проект.');
  const notes=['Сохранённые поля BB6. Объёмы чистые. Настройки фильтров, внешнее сопротивление и дата пересчёта по этим полям не подтверждены.'];
  if(num(285,-1)!==0)notes.push('Активный вариант. Сверьте фильтры в BassBox, прежде чем сравнивать границы полосы.');
  function chamber(j,vent){
   const fill=num(328+j,1,4);
   if(!Number.isInteger(fill))fail('Неизвестный код заполнения камеры.');
   const v={net:pos(300+j)*1000,ql:pos(314+j),fill:String(fill),gamma:pos(303+j)/pos(300+j)};
   if(vent){
    // One circular tube. Do not equate any rectangular or multi-vent
    // entry to its effective round diameter.
    if([344,350,353].some(i=>num(i+j)!==1)||!near(pos(374+j),Math.PI*pos(356+j)**2/4,.003))fail('Для порта в камере '+(j+1)+' нужна одна круглая труба с одним концом заподлицо.');
    Object.assign(v,{pd:pos(356+j)*1000,pl:pos(359+j)*1000,fb:pos(310+j),qp:pos(377+j)});
   }else v.fc=pos(310+j);
   return v;
  }
  if(kind==='bp4'||kind==='bp6'){
   p.rear=chamber(0,kind==='bp6');
   p.front=chamber(1,true);
   p.net=p.front.net+p.rear.net;
   p.fb=p.front.fb;
   if(kind==='bp6')p.fbRear=p.rear.fb;
   p.hi=pos(318);
   if(p.hi<=p.f3||!near(p.hi-p.f3,pos(327),.005))fail('Полоса бандпасса не согласуется с F3. Обновите расчёт в BassBox и сохраните файл заново.');
   if(p.front.fill===p.rear.fill)p.fill=p.front.fill;
   notes.push('Камера 1 задняя, камера 2 передняя. Границы полосы взяты из файла, без восстановления АЧХ по двум частотам.');
  }else{
   Object.assign(p,chamber(0,kind==='vented'));
   if(kind==='sealed'&&num(313)>0)p.qtc=num(313);
  }
  return {...p,notes};
 }
