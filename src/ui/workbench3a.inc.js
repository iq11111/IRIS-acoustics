// SPDX-License-Identifier: AGPL-3.0-only
// One presentation layer for the full editor and statically linked small editions.
const Workbench3A=(()=>{
 'use strict';
 function mount(container,modules,options={}){
  const host=container.attachShadow({mode:'open'});
  const {registry:api,start}=ModuleKit3.setup(modules);
  const models=api.list.filter(x=>x.role==='model'),byId=k=>api.list.find(x=>x.id===k);
  let english=!!options.english,lang=+english,session,run=null,axis=0,cursor=0,paint=null;
  let mode='demo',rawFailure=null,fileError='',serial=0,changed=false;
  const drafts=new Map();
  const t=(a,b)=>english?b:a;
  const sel=id=>host.querySelector('#'+id);
  const format=(v,d=2)=>Number.isFinite(v)?v.toLocaleString(t('ru-RU','en-US'),{maximumFractionDigits:d}):'—';
  const unit=()=>t('Гц','Hz');
  const label=m=>m.labels[lang];
  function el(parent,tag,cls='',text){
    const x=document.createElement(tag);if(cls)x.className=cls;
    if(text!==undefined)x.textContent=text;
    parent.append(x);return x;
  }
  function button(parent,what,action,fn,cls=''){
    const b=el(parent,'button',cls,what);b.type='button';b.dataset.act=action;b.onclick=fn;return b;
  }
  function toggle(parent,id,name,on,change,disabled=false,sub=''){
    const row=el(parent,'label','block');
    const div=el(row,'span','',name);
    if(sub)el(div,'span','version',sub);
    const input=el(row,'input','toggle');
    input.type='checkbox';input.setAttribute('role','switch');input.checked=on;input.disabled=disabled;
    input.dataset.toggle=id;input.onchange=()=>change(input.checked);
    return input;
  }
  function emit(name,text,type='application/json'){
    const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');
    a.href=url;a.download='IRIS-3A-'+name;host.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  function part(id){return session?.doc.modules.find(v=>v.id===id)}
  function reset(doc,source,opened=null){
    session=opened||(doc?api.inspect(doc):null);mode=source;rawFailure=null;fileError='';
    changed=false;drafts.clear();cursor=0;axis=0;serial++;draw();
  }
  function loadText(text){
    try{
      const data=api.open(text);
      reset(data.doc,'file',data);
    }catch(err){
      reset(null,'file');
      rawFailure=text;fileError=err.code||'FORMAT';
      try{
        const obj=JSON.parse(text.replace(/^\uFEFF/,''));
        if(typeof obj?.schema==='string'&&obj.schema.startsWith('iris.wizard-draft/'))fileError='WIZARD_DRAFT';
        else if(obj?.format==='iris.box-project'||obj?.app==='IRIS'&&obj.params)fileError='DESKTOP_PROJECT'
      }catch{}
      draw();
    }
  }
  async function loadFile(f){
    if(!f)return;
    const seq=++serial;
    try{
      if(f.size>32000000)throw new RangeError('32 MB');
      const buf=await f.arrayBuffer();
      if(seq!==serial)return;
      const s=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(buf);
      loadText(s);
    }catch(err){
      if(seq!==serial)return;
      reset(null,'file');fileError=err.message;draw();
    }
  }
  function editor(){
    try{reset(start(options.read()),'editor')}
    catch(e){reset(null,'editor');fileError=e.code||'UNSUPPORTED_PROJECT';draw()}
  }
  function update(fn,layout=true){
    if(!session||session.locked)return;
    const d=JSON.parse(JSON.stringify(session.doc));
    fn(d,k=>d.modules.find(x=>x.id===k));
    if(JSON.stringify(d)!==JSON.stringify(session.doc)){
      session=api.inspect(d);changed=true;serial++;
    }
    if(layout)draw();else compute();
  }
  function field(group,k,info,locked){
    const [path,factor]=info,keys=path.split('.');
    const data=part(k).data,get=x=>keys.reduce((a,b)=>a?.[b],x);
    const val=get(data);
    if(val==null||typeof factor==='number'&&!Number.isFinite(val))return;
    const put=v=>update((d,find)=>{
      const target=keys.slice(0,-1).reduce((a,b)=>a[b],find(k).data);
      target[keys.at(-1)]=v;
    },false);
    if(typeof factor!=='number'){
      const opts=Array.isArray(factor)?factor:[false,true];
      toggle(group,path,info[2+lang],val===opts[1],v=>put(opts[v?1:0]),locked);return;
    }
    const l=el(group,'label','field',info[2+lang]);
    const v=el(l,'input');v.type='text';v.inputMode='decimal';v.dataset.field=path;
    v.value=String(Number((val*factor).toPrecision(12))).replace('.',t(',','.'));
    v.disabled=locked;v.autocomplete='off';
    const dk=k+':'+path;
    if(drafts.has(dk)){v.value=drafts.get(dk);v.setAttribute('aria-invalid','true')}
    v.oninput=()=>{
      const cleaned=v.value.trim().replace(',','.');
      const x=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(cleaned)?Number(cleaned):NaN;
      const invalid=!Number.isFinite(x/factor);
      v.setAttribute('aria-invalid',String(invalid));
      if(invalid){serial++;drafts.set(dk,v.value);compute();return}
      drafts.delete(dk);
      put(x/factor);
    };
  }
  function fold(parent,key,name,inputs,open=true){
    const section=el(parent,'details');section.open=open;
    el(section,'summary','',name);
    const group=el(section,'div','fieldset');
    for(const input of inputs)field(group,key,input,session.locked||!part(key).enabled);
    return section;
  }
  const geoFields=[['outer_m.0',1000,'Ширина, мм','Width, mm'],['outer_m.1',1000,'Высота, мм','Height, mm'],
    ['outer_m.2',1000,'Глубина, мм','Depth, mm'],['wall_m',1000,'Панель, мм','Panel, mm'],
    ['driver_m3',1000,'Вытеснение, л','Driver disp., L'],['brace_m3',1000,'Распорки, л','Bracing, L'],
    ['x_m',1000,'Центр X, мм','Centre X, mm'],['y_m',1000,'Центр Y, мм','Centre Y, mm']];
  const driverFields=[['driver.fs_Hz',1,'Fs, Гц','Fs, Hz'],['driver.vas_m3',1000,'Vas, л','Vas, L'],
    ['driver.sd_m2',1e4,'Sd, см²','Sd, cm²'],['driver.re_ohm',1,'Re, Ом','Re, Ω'],
    ['driver.qms',1,'Qms','Qms'],['driver.qes',1,'Qes','Qes'],['driver.le_H',1e3,'Le, мГн','Le, mH'],
    ['source.voltage_Vrms',1,'U, В RMS','U, V RMS'],['source.rs_ohm',1,'Rs, Ом','Rs, Ω'],
    ['listener.distance_m',1,'Расстояние, м','Distance, m'],
    ['listener.angle_rad',180/Math.PI,'Угол, °','Angle, °'],['air.c_m_s',1,'c, м/с','c, m/s'],
    ['air.rho_kg_m3',1,'ρ, кг/м³','ρ, kg/m³'],['losses.ql',1,'Ql','Ql'],['losses.qa',1,'Qa','Qa']];
  function controls(side){
    if(!session)return;
    const current=byId(session.doc.active);
    el(side,'h2','',t('Модули расчёта','Calculation modules'));
    for(const m of api.list){
      const p=part(m.id);if(!p||m.role==='geometry'&&p.enabled)continue;
      toggle(side,m.id,label(m),p.enabled,active=>update((d,f)=>{f(m.id).enabled=active}),session.locked,m.id+' · '+m.version);
    }
    if(session.locked)return;
    if(part('geometry.rect'))fold(side,'geometry.rect',t('Корпус','Enclosure'),geoFields);
    if(current&&part(current.id)){
      const specific=current.controls||[];
      if(specific.length)fold(side,current.id,label(current),specific);
      const sig=fold(side,current.id,t('Динамик и сигнал','Driver and signal'),driverFields,false);
      el(sig,'p','note',t('Правки динамика и сигнала сохраняются для выбранного оформления. Габариты корпуса общие.',
        'Driver and signal settings belong to the selected alignment. Enclosure dimensions are shared.'));
    }
    for(const m of api.list.filter(m=>m.role==='environment'&&part(m.id)?.enabled)){
      const mode=fold(side,m.id,label(m),m.controls);
      el(mode,'p','note',m.detail[lang]);
    }
    const more=el(side,'details');el(more,'summary','',t('Состав сборки','Build contents'));
    for(const m of api.list){
      el(more,'p','note',label(m));el(more,'span','version',m.id+' '+m.version+' · '+m.api);
      el(more,'span','version',m.outputs.join(' · '));
    }
  }

  function message(code){
    const labels={
      F3_OPEN_LOW:["АЧХ уже на пороге или выше у левой границы. Нижний F3 вне подтверждённого диапазона. Повторный подъём после провала его не заменяет.", "The response starts at or above the threshold. The low F3 is unconfirmed. A rise after a dip is a separate band."],
      F3_NOT_REACHED:["В диапазоне расчёта нет восходящего пересечения −3,01 дБ. Проверьте полосу и фильтры.", "No rising −3.01 dB crossing in the calculation range. Check the bandwidth and filters."],
      F3_SPLIT:["Выше порога есть несколько участков. Указан нижний F3 первого участка. Проверьте провалы на АЧХ.", "Several bands exceed the threshold. F3 marks the low edge of the first band. Check the response for dips."],
      F3_OUTSIDE_MODEL:["Пересечение выше оценочной границы модели. Частота приведена для справки.", "The crossing exceeds the estimated model limit. The frequency is indicative only."],
      UNSUPPORTED_PROJECT:['Откройте прямоугольный проект с одним динамиком и поддерживаемым оформлением.','Choose a supported rectangular project with a single driver.'],
      NOT_INSTALLED:['В сборке нет модуля','Module not included'],
      VERSION_MISMATCH:['Требуется другая версия модуля','A different module version is required'],
      API_MISMATCH:['Требуется другая версия ядра','A different core API is required'],
      DISABLED:['Модуль отключён','Module disabled'],
      MISSING_DATA:['В файле нет данных для модуля','Module data missing'],
      PROJECT_VERSION:['Нужен JSON модулей IRIS 3A. Проект редактора можно перенести через снимок в полной версии.','Use a module JSON file. The full editor can take a snapshot of a legacy project.'],
      INVALID_NUMBER:['Проверьте значение и единицы','Check value and units'],
      WIZARD_DRAFT:['Черновик мастера. Продолжите в редакции Full, Car или Home.','Wizard draft. Continue in Full, Car or Home.'],
      DESKTOP_PROJECT:['Файл конструктора. Для него нужен редактор IRIS Full. Для переноса откройте «Модули 3A» → «Копия для Compact».',
                       'Desktop project. Use IRIS Full for this file. For transfer use Modules 3A → Copy for Compact.'],
      FORMAT:['Проверьте формат файла','Check the file format'],
      MOUNT_OUTSIDE:['Отверстие выходит за границу панели','Opening extends beyond the panel'],
      MOUNT_CENTRE_OUTSIDE:['Центр динамика выходит за границу панели','Driver centre is outside the panel'],
      NONPOSITIVE_AIR_VOLUME:['Проверьте внутренний объём и вычеты','Check air volume and deductions'],
      WALL:['Толщина панелей не согласуется с размерами','Panel thickness is incompatible with dimensions'],
      BAD_FIELD:['Введите число в выделенное поле','Enter a number in the highlighted field'],
      ABOVE_FIRST_AXIAL_MODE:['Первая осевая мода корпуса','First enclosure axial mode'],
      NO_EXCITATION:['Напряжение равно нулю. Относительная АЧХ относится к 1 В.','Voltage is zero. Relative response is per volt.'],
      LINER_ALIGNMENT_APPROXIMATION:['Параметры настройки при оклейке приблизительны.','Alignment with a porous lining is approximate.'],
      NO_CABINET_SHADOW:['Экранирование корпусом не моделируется.','Cabinet shadowing is excluded.'],
      NO_DELAY_STENCIL:['Нужно не менее трёх точек для задержки.','Delay requires at least three samples.'],
      BLOCKED_RL_LOSS_EXCLUDED_FROM_DC_HEATING:['Потери ветвей RL показаны отдельно от нагрева Re.','RL branch losses are separate from Re heating.']
    };
    return (labels[code]||byId(session?.doc.active)?.messages?.[code])?.[lang]||code;
  }
  function chart(card,response,model,ambient){
    const axes=CurveView3.axes(lang,model);
    if(axis>=axes.length)axis=0;
    const tabs=el(card,'div','tabs');
    const read=el(card,'div','readout'),canvas=el(card,'canvas');
    const legend=el(card,'div','legend'),empty=el(card,'p','note');
    const room=ambient?.first_Hz||[];
    const limit=Math.min(response.applicability.max_Hz,model.limit?model.limit.reduce((o,k)=>o?.[k],response)??Infinity:Infinity);
    canvas.tabIndex=0;
    canvas.setAttribute('role','slider');
    canvas.setAttribute('aria-valuemin','0');
    canvas.setAttribute('aria-valuemax',String(response.rows.length-1));
    function switchAxis(i){
      axis=i;
      [...tabs.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      canvas.setAttribute('aria-label',axes[i][0]+t(' · стрелки меняют частоту',' · use arrow keys to select frequency'));
      const scale=CurveView3.series(response,i,lang,model);
      const units=axes[i][1];
      read.replaceChildren();legend.replaceChildren();
      canvas.hidden=read.hidden=legend.hidden=!scale;empty.hidden=!!scale;
      if(!scale){empty.textContent=t('Нет определённых значений на этой сетке.','No defined values on this grid.');paint=null;return}
      const {f,lines,lo,hi,step}=scale;
      const n=f.length;
      const min=Math.log(f[0])-(n===1 ? .5 : 0),max=Math.log(f[n-1])+(n===1 ? .5 : 0);
      if(!cursor||cursor<f[0]||cursor>f[n-1])cursor=response.alignment[model.summary[0]]||response.alignment.fc_Hz||f[0];
      function nearest(value){
        let a=0,b=n-1;
        while(a<b){const m=(a+b)>>1;if(f[m]<value)a=m+1;else b=m}
        return a&&value<Math.sqrt(f[a]*f[a-1])?a-1:a;
      }
      let at=nearest(cursor);
      const key=(name,color)=>{const entry=el(legend,'span');el(entry,'i').style.background=color;el(entry,'span','',name)};
      for(const line of lines)key(line.name,line.color);
      if(room.length)key(t('Моды','Modes')+' · '+room.map(v=>format(v,1)).join(' / ')+' '+unit(),'#ab77d7');
      if(f[n-1]>limit)key(t('Вне рабочей оценки','Outside estimate range'),'#dbaf7f');
      let offset=0,width=0;
      function choose(j){at=Math.min(n-1,Math.max(0,j));cursor=f[at];redraw()}
      canvas.onpointermove=e=>{if(e.pointerType!=='touch'||e.buttons)pointer(e)};
      canvas.onpointerdown=pointer;
      function pointer(e){
        const px=e.clientX-canvas.getBoundingClientRect().left;
        if(width)choose(nearest(Math.exp(min+Math.min(1,Math.max(0,(px-offset)/width))*(max-min))));
      }
      canvas.onkeydown=e=>{
        const cmd={ArrowLeft:at-1,ArrowRight:at+1,ArrowUp:at+1,ArrowDown:at-1,Home:0,End:n-1,PageUp:at+10,PageDown:at-10};
        if(Object.hasOwn(cmd,e.key)){e.preventDefault();choose(cmd[e.key])}
      };
      function redraw(){
        const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
        read.replaceChildren();el(read,'strong','',format(f[at],2)+' '+unit());
        for(const line of lines)el(read,'span','',format(line.y[at],3)+' '+units).style.color=line.color;
        if(i===1)el(read,'small','',t('отн. 20 мкПа RMS','re 20 µPa RMS'));
        canvas.setAttribute('aria-valuenow',String(at));
        canvas.setAttribute('aria-valuetext',format(f[at],2)+' '+unit()+', '+lines.map(l=>l.name+' '+format(l.y[at],3)+' '+units).join(', '));
        const d=Math.min(3,Math.max(1,window.devicePixelRatio||1));
        if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
          canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
        }
        const g=canvas.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
        const top=14,bottom=h-28,right=w-17;
        const fmtY=v=>Math.abs(v)>1e5||step<.0001?v.toExponential(1):format(v,Math.max(0,1-Math.floor(Math.log10(step))));
        g.font='11px system-ui';offset=Math.min(w*.35,Math.max(34,g.measureText(fmtY(lo)).width+10,g.measureText(fmtY(hi)).width+10));
        width=right-offset;
        const x=v=>offset+width*(Math.log(v)-min)/(max-min);
        const y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top);
        function line(a,b,c,e,color,dash=[]){
          g.strokeStyle=color;g.lineWidth=1;g.setLineDash(dash);g.beginPath();g.moveTo(a,b);g.lineTo(c,e);g.stroke();
        }
        const cutoff=Math.max(offset,x(limit));
        if(cutoff<right){g.fillStyle='#fff5e9';g.fillRect(cutoff,top,right-cutoff,bottom-top)}
        g.fillStyle='#586d79';g.textAlign='right';g.textBaseline='middle';
        for(let j=0;j<=10&&j*step<=(hi-lo)*1.00001;j++){
          const v=lo+j*step,py=y(v);
          line(offset,py,right,py,Math.abs(v)<step*.00001?'#aabcc5':'#e0e8ed');
          g.fillText(fmtY(Math.abs(v)<step*.00001?0:v),offset-7,py);
        }
        g.textAlign='center';
        let last=-Infinity;
        for(let k=Math.floor(min/Math.LN10);k<=Math.ceil(max/Math.LN10);k++){
          for(const j of [1,1.5,2,3,4,5,7]){
            const a=j*10**k,px=x(a);
            if(px<offset-.0001||px>right+.0001||px-last<Math.max(33,width/15))continue;
            line(px,top,px,bottom,'#e0e8ed');
            const val=a>=1000?format(a/1000,1)+'k':format(a,2);
            g.fillText(val,Math.min(w-15,px),bottom+15);last=px;
          }
        }
        for(const a of room)if(a>=f[0]&&a<=f[n-1])line(x(a),top,x(a),bottom,'#ab77d7',[3,4]);
        for(const l of [...lines].reverse()){
          g.strokeStyle=l.color;g.lineWidth=l.id==='total'?2.4:1.55;g.setLineDash([]);g.beginPath();
          let pen=false;
          l.y.forEach((v,j)=>{
            if(!Number.isFinite(v)){pen=false;return}
            const px=x(f[j]),py=y(v);
            if(i===4&&pen&&Math.abs(v-l.y[j-1])>180)pen=false;
            if(pen)g.lineTo(px,py);else g.moveTo(px,py);pen=true;
          });
          g.stroke();
        }
        const px=x(f[at]);line(px,top,px,bottom,'#486473',[4,3]);
        for(const l of lines){
          if(!Number.isFinite(l.y[at]))continue;
          g.beginPath();g.arc(px,y(l.y[at]),4,0,2*Math.PI);g.fillStyle=l.color;g.fill();
          g.setLineDash([]);g.strokeStyle='white';g.lineWidth=1.5;g.stroke();
        }
      }
      paint=redraw;redraw();
    }
    axes.forEach(([name],i)=>button(tabs,name,'axis-'+i,()=>switchAxis(i)));
    switchAxis(axis);
  }
  function compute(){
    const left=sel('module-output');left.replaceChildren();paint=null;run=null;
    const save=host.querySelector('[data-act=save]');
    const unfinished=[...drafts.keys()].map(k=>k.split(':')[0]);
    const unavailable=unfinished.some(id=>session?.order.includes(id));
    save.disabled=(!session&&rawFailure===null)||unfinished.length>0;
    const lines=[];
    if(fileError)lines.push(message(fileError));
    if(unavailable)lines.push(message('BAD_FIELD'));
    else if(unfinished.length)lines.push(t('Для сохранения завершите ввод в модуле ','Finish editing before saving in ')+unfinished[0]);
    for(const i of session?.issues||[])lines.push(message(i.code)+' · '+i.id);
    if(session?.locked||rawFailure!==null){
      lines.push(t('Только чтение. «Сохранить» вернёт исходный файл целиком.','Read only. Save returns the complete original file.'));
    }
    if(session&&!unavailable){
      try{run=api.run(session.doc)}
      catch(e){
        const id=e.code||e.message;
        lines.push(message(id)+(e.path?' · '+e.path:''));
      }
    }
    const status=sel('module-status');
    status.replaceChildren();status.hidden=!lines.length;
    for(const txt of lines)el(status,'p','',txt);
    const r=run?.result;
    const resume=host.querySelector('[data-act=resume]');
    if(options.persist&&r&&changed&&!session.locked&&!unfinished.length){
      const raw=api.save(session),ok=options.recall()===raw||options.persist(raw);
      if(resume)resume.hidden=!ok&&!options.recall();
      const note=sel('autoStatus');
      if(note)note.textContent=ok?t('Автосохранено в этом браузере','Autosaved in this browser'):t('Нет автосохранения. Скачайте JSON.','Autosave unavailable. Download your JSON.');
    }
    if(options.persist&&changed&&(!r||unfinished.length)){
      const note=sel('autoStatus');
      if(note)note.textContent=t('Текущая правка не сохранена. Предыдущая автокопия не изменена.','Edit not saved. The previous autosave is unchanged.');
    }
    if(!r){
      const empty=el(left,'div','card empty');
      el(empty,'h2','',t('Расчёт приостановлен','Calculation paused'));
      el(empty,'p','',session?.locked?
        t('Откройте сохранённый проект в сборке с нужными версиями модулей.','Reopen the saved project in a build with the required modules.'):
        session?t('Проверьте параметры и включите необходимые модули.','Check the inputs and enable the required modules.'):
        t('Выберите пример или откройте файл модулей 3A.','Try the example or load a 3A module file.'));
      return;
    }
    const m=byId(session.doc.active);
    const data=part(m.id).data;
    const metrics=el(left,'div','metrics');
    const metric=(key,name,value,unit,d=2)=>{
      const box=el(metrics,'div','metric');box.dataset.metric=key;
      el(box,'small','',name);
      const n=el(box,'span','',format(value,d));if(value!=null)el(n,'i','',unit);
    };
    metric('net',t('Чистый объём','Net volume'),r.volume.net_m3*1000,t('л','L'),3);
    const tuning=r.alignment[m.summary[0]]??r.alignment.fc_Hz;
    metric('tuning',r.alignment[m.summary[0]]==null?'Fc':m.summary[1],tuning,unit());
    metric('f3',t('F3 · −3,01 дБ','F3 · −3.01 dB'),r.alignment.f3_Hz,unit());
    const src=data.source;
    if(src.hp_Hz||src.lp_Hz||src.hpOrder||src.lpOrder){
      const describe=(label,f,n)=>label+' '+(f?f+t(' Гц · ',' Hz · ')+6*(n??2)+t(' дБ/окт',' dB/oct'):t('выкл.','off'));
      el(metrics,'p','note',t('Баттерворт, только чтение. ','Butterworth, read only. ')+
        describe(t('ФВЧ','HPF'),src.hp_Hz,src.hpOrder)+' / '+describe(t('ФНЧ','LPF'),src.lp_Hz,src.lpOrder));
    }
    metric('voltage',t('На источнике','Source'),data.source.voltage_Vrms,t('В RMS','V RMS'),3);
    const plot=el(left,'section','card');
    const ambient=Object.values(run.extras).find(x=>x.first_Hz);
    chart(plot,r,m,ambient);
    const dl=el(plot,'div','downloadline');
    el(dl,'div','mini',r.rows.length+t(' точек',' samples')+' · '+format(data.listener.distance_m,2)+t(' м',' m')+' · 2π');
    const downloads=el(dl,'span','downloads');
    button(downloads,'CSV','csv',()=>emit('response.csv',CurveView3.csv(r,m),'text/csv;charset=utf-8'));
    button(downloads,t('Результат SI','SI results'),'si',()=>emit('SI.json',JSON.stringify(r)+'\n'));
    if(options.portable&&!session.locked&&!unfinished.length){
      const doc=options.portable(session.doc);
      if(doc){
        const copy=button(dl,t('Копия для Compact','Copy for Compact'),'portable',
          ()=>emit('Compact.json',api.save(api.inspect(doc))),'small');
        copy.title=t('Сохранить отдельно. В копию не входят только нетронутые настройки выключенной среды.',
                     'Save a separate copy. Only untouched, inactive environment defaults are omitted.');
      }
    }
    const notes=el(left,'div','card notes');
    el(notes,'strong','',t('Границы расчёта','Model limits'));
    el(notes,'p','',t('Малый сигнал, поршень в жёстком экране. Фаза без общей задержки до микрофона. Нагрев учитывает только I²Re.','Small signal, piston in a rigid baffle. Common propagation delay removed. Coil heating covers I²Re only.'));
    el(notes,'p','',t("F3 — первый подъём через −3,01 дБ относительно расчётной полки 0 дБ с учётом ФВЧ и ФНЧ.","F3 is the first upward crossing of −3.01 dB relative to the theoretical 0 dB shelf, including high-pass and low-pass filters."));
    for(const d of r.diagnostics){
      const hz=d.max_Hz??d.quarter_Hz;
      el(notes,'p','note',message(d.code)+(hz?' · '+format(hz,1)+' '+unit():''));
    }
    el(notes,'p','version',run.executed.join('  →  '));
  }
  function canLeave(){
    if(!drafts.size&&(!changed||options.recall?.()===api.save(session)))return true;
    return window.confirm(t('Уйти без сохранения изменений в модулях?', 'Leave without saving module changes?'));
  }
  function proceed(){
    return !changed&&!drafts.size||window.confirm(t('Заменить несохранённые настройки модулей?','Replace unsaved module settings?'));
  }
  function draw(){
    paint=null;
    host.replaceChildren();
    el(host,'style','',":host{all:initial;display:block;font:14px/1.45 system-ui,-apple-system,\"Segoe UI\",sans-serif;--ink:#172e3c;--soft:#516676;--accent:#00766f;--line:#d5e0e6;--surface:#fff;--canvas:#edf2f4;--thin:#f3f7f8;--alert:#a04618;--highlight:#e5f4f0;color:var(--ink);font-variant-numeric:tabular-nums;color-scheme:light}\n*{box-sizing:border-box}button,input,select{font:inherit;color:inherit}button{background:var(--surface);border:1px solid var(--line);border-radius:8px;cursor:pointer;font-size:13px;font-weight:600;min-height:37px;padding:8px 13px}button:hover{background:var(--highlight)}button.primary{background:var(--accent);border-color:transparent;color:white}button.primary:hover{background:#005e58}button:disabled,fieldset:disabled{opacity:.52;cursor:default}input:focus-visible,select:focus-visible,button:focus-visible,canvas:focus-visible{outline:3px solid #ee9a40;outline-offset:1px}\n.app{background:var(--canvas);min-height:100vh;min-height:100dvh}.modal{min-height:0}header{background:#132936;color:#f6fafb}header>div{max-width:1450px;margin:auto;padding:17px 26px;display:flex;align-items:center;gap:14px;flex-wrap:wrap}\n.logo{display:flex;gap:12px;align-items:center;font-size:17px;font-weight:700;letter-spacing:-.3px}.logo b{font-size:21px;letter-spacing:1px}.logo small{font-size:11px;letter-spacing:1px;font-weight:600;text-transform:uppercase;color:#b1cccf}.mark{width:37px;height:37px;border:1px solid #468581;border-radius:11px;background:#1a4148}\n.tools,.bar,.model-tabs,.downloads,.legend,.inline{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.tools{margin-left:auto}header button{background:transparent;border-color:#587181;color:#f3fbfc}header button:hover{background:#28485a}header .primary{background:#00877c}\nmain{max-width:1450px;margin:0 auto;padding:20px 26px 26px}.bar{justify-content:space-between;margin-bottom:15px;gap:12px}h1{font-size:24px;letter-spacing:-.7px;font-weight:715;line-height:1.2;margin:0}h2,h3{font-size:15px;margin:0}p{margin:0}.sub,.mini,small{font-size:12px;color:var(--soft)}.sub{margin-top:5px;font-weight:500}.content{display:grid;grid-template-columns: minmax(0,1fr) 325px;gap:16px;align-items:start}.left{min-width:0;display:grid;gap:14px;align-content:start}\n.card,.metrics{background:var(--surface);border:1px solid var(--line);border-radius:14px;box-shadow:0 2px 6px #19344a05}.metrics{display:grid;grid-template-columns:repeat(4,1fr);padding:16px 0}\n.metric{display:grid;gap:5px;padding:0 17px;border-right:1px solid var(--line)}.metric:last-child{border:0}.metric small{font-weight:550}.metric span{font-size:22px;letter-spacing:-.6px;font-weight:670;line-height:1.25}.metric i{font-size:12px;font-style:normal;color:var(--soft);font-weight:500;margin-left:4px}\n.card{padding:16px}.tabs{display:flex;flex-wrap:wrap;gap:6px;border-bottom:1px solid var(--line);padding-bottom:12px;margin-bottom:12px}.tabs button{border:0;font-size:12px;min-height:32px;padding:6px 9px;color:var(--soft)}\nbutton[aria-pressed=true]{color:var(--accent);background:var(--highlight);border-color:#85bfb7}.readout{display:flex;align-items:baseline;gap:9px;min-height:32px;margin:0 2px 6px;font-size:16px;flex-wrap:wrap}.readout span{font-size:13px}.readout small{margin-left:auto}\ncanvas{display:block;width:100%;height:clamp(235px,34vh,410px);touch-action:pan-y;cursor:crosshair}.legend{min-height:22px;gap:16px}.legend>span{display:inline-flex;align-items:center;gap:5px;font-size:12px}.legend i{width:13px;height:3px;border-radius:2px}.downloadline{border-top:1px solid var(--line);padding-top:13px;margin-top:12px;display:flex;gap:9px;align-items:center;justify-content:space-between;flex-wrap:wrap}.downloads button,.small{min-height:33px;padding:6px 10px;font-size:12px}.notes{font-size:13px;color:var(--soft)}.notes strong{display:block;color:var(--ink);margin-bottom:5px}\n.status{background:#fff3e4;border:1px solid #edc699;border-radius:10px;padding:12px 15px;color:#763e13;overflow-wrap:anywhere;margin:0 0 14px}.empty{padding:32px 22px;min-height:180px}.empty>p{margin-top:10px;color:var(--soft)}.deck{padding:0 16px}.deck h2{padding:15px 0 12px}.block{display:flex;justify-content:space-between;gap:10px;padding:9px 0;align-items:center;cursor:pointer}\n.toggle{appearance:none;flex:none;width:35px;height:21px;background:#80909b;margin:0;border-radius:18px;position:relative;cursor:pointer}.toggle:checked{background:var(--accent)}.toggle:before{content:\"\";position:absolute;left:3px;top:3px;border-radius:50%;width:15px;height:15px;background:#fff}.toggle:checked:before{left:17px}.toggle:disabled{opacity:.55;cursor:default}\nfieldset{border:0;margin:0;padding:0;min-width:0}details,.section{border-top:1px solid var(--line);padding:13px 0}summary{cursor:pointer;font-weight:670;font-size:14px}summary::marker{color:var(--accent)}.fieldset{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 11px;margin-top:12px}\n.field{display:flex;flex-direction:column;justify-content:space-between;gap:5px;line-height:1.25;color:var(--soft);font-size:12px}\n.field input{width:100%;border:1px solid #c5d5df;background:var(--thin);color:var(--ink);min-height:35px;padding:7px 9px;border-radius:7px;font-weight:600;font-size:14px}.field input:invalid,.field input[aria-invalid=true]{border-color:#cb5627;background:#fef2ec}.elect{margin:5px 0}\n.note{font-size:12px;color:var(--soft);margin-top:9px}.version{display:block;font:11px/1.6 ui-monospace,monospace;color:var(--soft);overflow-wrap:anywhere}footer{margin-top:16px;display:flex;gap:12px;flex-wrap:wrap;justify-content:space-between;color:var(--soft);font-size:12px}strong{font-weight:650}[hidden]{display:none!important}\n@media(min-width:950px){.left{position:sticky;top:14px}}\n@media(max-width:1050px){header>div,main{padding:15px}.content{grid-template-columns:minmax(0,1fr) 290px;gap:12px}.metric{padding:0 12px}.metric span{font-size:20px}}\n@media(max-width:860px){.content{grid-template-columns:minmax(0,1fr)}.metric{padding:0 14px}.deck{padding:0 16px}.fieldset{grid-template-columns:repeat(3,minmax(0,1fr))}}\n@media(max-width:570px){header>div,main{padding:12px}.logo small{font-size:10px}.tools{margin-left:0;gap:6px;flex:1 1 100%}.tools button{padding:6px 9px;font-size:12px;min-height:35px}.tools button[data-act=close]{margin-left:auto}h1{font-size:21px}.bar{align-items:flex-start}.metrics{grid-template-columns:1fr 1fr;gap:14px 0;padding:12px 0}.metric:nth-child(even){border:0}.card{padding:12px}.deck{padding:0 13px}.tabs{gap:4px}.tabs button{font-size:12px;padding:5px 8px;min-height:30px}.readout{font-size:14px}.readout small{margin-left:0}.fieldset{grid-template-columns:repeat(2,minmax(0,1fr))}.field input{font-size:16px}.downloadline{gap:8px}.model-tabs{gap:6px}.model-tabs button{font-size:12px;padding:7px 10px}.tools button[data-act=lang]{margin-left:auto}.readout span{font-size:12px}canvas{height:238px}}\n@media(prefers-reduced-motion:no-preference){button,.toggle,.toggle:before{transition:background .12s,left .12s}}\n.actions{padding:14px 0;border-bottom:1px solid var(--line)}.note+.version,.notes>.version{margin-top:7px}.fieldset>.block{align-self:end;min-height:44px;font-size:12px}.app{min-width:0}.content>*{min-width:0}.version{white-space:normal}.tools input[hidden]{display:none}header .tools button{white-space:nowrap} .notes p+p{margin-top:3px} .card .readout span{font-weight:550}" + `
.support{display:inline-flex;align-items:center;justify-content:center;gap:6px;box-sizing:border-box;flex:none;min-width:34px;min-height:34px;padding:4px 9px;border:1px solid #61747e;border-radius:8px;background:#24343b;color:#ffe3dc;text-decoration:none;font:600 12px/1.15 system-ui,sans-serif;letter-spacing:normal}
.support:hover{background:#354a54}
.support:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.support .heart{font-size:18px;line-height:1}
@media(max-width:1000px){
  .support{padding:4px}
  .support .caption{display:none}
  .logo.with-support{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:0 10px}
  .with-support>.mark{grid-row:1/3}
  .with-support>span{grid-column:2;line-height:1.12}
  .with-support>small{grid-column:2;line-height:1.18}
  .with-support>.support{grid-area:1/3/3/4}
}
@media(max-width:570px){.logo.with-support{flex:1 1 100%}}
`);
    const app=el(host,'div','app'+(options.close?' modal':''));
    app.lang=t('ru','en');
    const header=el(el(app,'header'),'div');
    const logo=el(header,'div','logo');
    const mark=el(logo,'div','mark');
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    icon.setAttribute('viewBox','0 0 36 36');icon.setAttribute('aria-hidden','true');
    const path=document.createElementNS(icon.namespaceURI,'path');
    path.setAttribute('d','M5 18H9L12 9L17 27L21 5L25 22L28 18H31');
    path.setAttribute('fill','none');path.setAttribute('stroke','#8ce6d5');path.setAttribute('stroke-width','2.1');path.setAttribute('stroke-linejoin','round');
    icon.append(path);mark.append(icon);
    const title=el(logo,'span');el(title,'b','','IRIS');el(title,'span','',' Wavecraft');
    const compact=options.compact;
    el(logo,'small','',compact?options.compact:options.edition?
      '3A · '+options.edition[lang]:'3A · '+(options.read?t('Полная','Full'):models.length>1?t('Компакт','Compact'):label(models[0])));
    if(compact||options.close){
      const name=t('Помощь автору','Support the author');
      const link=el(logo,'a','support');
      link.setAttribute('data-author-support','');
      link.href='@IRIS_SUPPORT_URL@';
      link.target='_blank';
      link.rel='noopener noreferrer';
      link.setAttribute('aria-label',name);
      link.title=name;
      el(link,'span','heart','♥').setAttribute('aria-hidden','true');
      el(link,'span','caption',name);
      logo.classList.add('with-support');
    }
    const tools=el(header,'div','tools');
    const file=el(tools,'input');file.id='module-file';file.type='file';file.accept='.json,application/json';file.hidden=true;
    file.onchange=()=>{const f=file.files[0];file.value='';if(f&&proceed())loadFile(f)};
    if(compact)button(tools,'‹ '+options.term('start.editions'),'editions',()=>{
      if(canLeave())options.leave()
    });
    button(tools,compact?options.term('action.open'):t('Открыть','Open'),'open',()=>file.click());
    button(tools,compact?options.term('action.save'):t('Сохранить','Save'),'save',()=>{
      emit('modules.json',rawFailure??api.save(session));changed=false;
    },'primary');
    button(tools,t('EN','RU'),'lang',()=>{
      english=!english;lang=+english;options.language?.(english);draw();
    });
    if(compact){
      const picker=options.picker(next=>{
        english=next;lang=+next;draw();
        host.getElementById('compactLocale28')?.focus({preventScroll:true})
      });
      picker.style.cssText='width:auto;max-width:100%;min-height:35px;font:600 12px system-ui;color:#fff;background:#173440;border:1px solid #80939b;border-radius:7px';
      tools.append(picker)
    }
    if(options.close)button(tools,t('Закрыть','Close'),'close',options.close);
    const main=el(app,'main');
    if(compact){
      el(main,'p','note',t('Одна головка, прямоугольный ЗЯ или ФИ с одной прямой трубой. Без 3D и среды. Для переноса из Full выберите «Модули 3A» → «Снимок редактора» → «Копия для Compact».',
         'One driver, rectangular sealed or vented box with a single straight tube. No 3D or environment. In Full use Modules 3A → Editor snapshot → Copy for Compact.'));
    }
    const bar=el(main,'div','bar'),heading=el(bar,'div');
    el(heading,'h1','',session&&byId(session.doc.active)?label(byId(session.doc.active)):t('Модули расчёта','Calculation modules'));
    const desc=mode==='editor'?t('Снимок редактора','Editor snapshot'):
      mode==='file'?t('Проект из файла','Project from file'):t('Учебный пример','Example project');
    el(heading,'p','sub',compact?desc:desc+' · '+t('Изменения остаются в этом окне','Edits stay in this workspace'));
    if(options.persist)el(heading,'p','sub',t('Автокопия хранит последнюю правку с успешным расчётом.','Autosave keeps the latest edit with a successful calculation.')).id='autoStatus';
    const tools2=el(bar,'div','model-tabs');
    for(const m of models){
      if(!part(m.id))continue;
      const b=button(tools2,label(m),'model-'+m.id,()=>{if(session.doc.active!==m.id){cursor=0;update(d=>{d.active=m.id})}});
      b.setAttribute('aria-pressed',String(session.doc.active===m.id));b.disabled=session.locked;
    }
    const status=el(main,'div','status');status.id='module-status';status.setAttribute('role','alert');status.hidden=true;
    const content=el(main,'div','content');
    el(content,'div','left').id='module-output';
    const side=el(content,'aside','card deck');
    const roll=el(side,'div','inline actions');
    if(options.recall){
      const resume=button(roll,t('Автокопия','Autosave'),'resume',()=>{
        const raw=options.recall();if(raw&&proceed())loadText(raw)
      },'small');
      resume.hidden=!options.recall()
    }
    button(roll,t('Пример','Example'),'example',()=>{if(proceed())reset(start(),'demo')},'small');
    if(options.read)button(roll,t('Снимок редактора','Editor snapshot'),'snapshot',()=>{if(proceed())editor()},'small');
    controls(side);
    const footer=el(main,'footer');
    el(footer,'span','','IRIS Wavecraft 3A · By МИХАЛЫЧ · AGPL-3.0-only');
    el(footer,'span','',t('Натурная проверка не завершена','Physical validation is incomplete'));
    if(compact){
      const a=el(footer,'a','',t('Исходный код · AGPL v3','Source · AGPL v3'));
      a.href=options.source;a.rel='noopener noreferrer';a.target='_blank'
    }
    compute();
  }
  const resizer=new ResizeObserver(()=>paint?.());resizer.observe(container);
  if(options.raw!=null)loadText(options.raw);
  else if(options.read&&!options.example)editor();
  else reset(start(),'demo');
  return Object.freeze({
    refresh:()=>paint?.(),load:text=>{if(proceed())loadText(text)},
    canLeave,snapshot:()=>session?api.save(session):rawFailure,dispose:()=>{serial++;resizer.disconnect();host.replaceChildren()}
  });
 }
 return Object.freeze({mount});
})();
