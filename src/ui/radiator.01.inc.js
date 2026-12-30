
function prFields24(){return {
 vb:['Чистый Vb','л',.1,10000],n:['Число ПИ','шт.',1,8],sd:['Sd одного ПИ','см²',1,10000],m:['Mms без грузов','г',.01,50000],add:['Груз на каждый','г',0,50000],cms:['Cms','мм/Н',.0001,500],q:['Qms без грузов','',.01,1000],x:['Xmax ПИ ±','мм',0,250],ql:['Утечки Ql','',.1,1000],u:['Сигнал RMS','В',.01,500],r:['Расстояние','м',.25,100]}}
function cleanPr24(o){
 const a={};for(const [k,[label,unit,lo,hi]] of Object.entries(prFields24())){
  if(!Number.isFinite(o?.[k])||o[k]<lo||o[k]>hi||(k==='n'&&!Number.isInteger(o[k])))throw Error(label+' — '+lo+'…'+hi+' '+unit+(k==='n'?' целым числом':''));
  a[k]=o[k]
 }return a
}
function radiator24(t,p,air=1.204){
 const rho=air,c=t.speed,S=t.sd*1e-4,A=p.sd*1e-4,ws=2*Math.PI*t.fs,C=p.vb*.001/(rho*c*c),cd=t.vas*.001/(rho*c*c*S*S),md=1/(ws*ws*cd),rd=ws*md/t.qms,bl=Math.sqrt(t.re*ws*md/t.qes);
 const cp=p.cms*.001,mp=(p.m+p.add)*.001,rp=Math.sqrt(.001*p.m/cp)/p.q,K=1/cp+p.n*A*A/C,wb=Math.sqrt(K/mp),G=wb*C/p.ql,fb=wb/(2*Math.PI),fp=1/(2*Math.PI*Math.sqrt(cp*mp));
 const times=([a,b],[x,y])=>[a*x-b*y,a*y+b*x],sum=([a,b],[x,y])=>[a+x,b+y],mag=([a,b])=>Math.hypot(a,b),scale=([a,b],n)=>[a*n,b*n],over=([a,b],[x,y])=>[(a*x+b*y)/(x*x+y*y),(b*x-a*y)/(x*x+y*y)];
 function point(f,n=p.n){
  const w=Math.PI*2*f,zp=[rp,w*mp-1/(w*cp)],ze=[t.re+t.rs,w*t.le/1000],zd=sum([rd,w*md-1/(w*cd)],over([bl*bl,0],ze));
  const H=sum(times([G,w*C],zp),[n*A*A,0]),D=sum(times(zd,H),scale(zp,S*S)),F=over([bl*p.u,0],ze),k=over(F,D);
  const vd=times(k,H),vp=n?scale(k,-S*A):[0,0],box=scale(times(k,zp),-S);
  const amps=over(sum([p.u,0],scale(vd,-bl)),ze),zin=over([p.u,0],amps),z=sum(zin,[-t.rs,0]);
  const radiation=sum(scale(vd,S),scale(vp,n*A)),pressure=times(radiation,[0,w*rho/(2*Math.PI*p.r)]);
  const excursion=v=>1000*Math.SQRT2*mag(v)/w;
  return {f,db:20*Math.log10(Math.max(1e-16,mag(pressure))/2e-5),xd:excursion(vd),xp:excursion(vp),z:mag(z),zr:z[0],zi:z[1],phase:Math.atan2(pressure[1],pressure[0])*180/Math.PI,box:mag(box),watt:mag(amps)**2*z[0]}
 }
 return {fb,fp,point,G,rp,md,cd,rd,bl,addFor:target=>K*1000/(2*Math.PI*target)**2-p.m}
}


function noFields26(){return {
 t:['Толщина, мм',5,50],ratio:['Высота / D',2,2.4],angle:['Наклон от вертикали, °',5,30],w:['Ширина, мм',50,2000],g:['Глубина, мм',50,2000],f:['Экран, мм',20,2000],c:['Панель, мм',50,3000],h:['До центра по панели, мм',20,2000]
}}
function noClean26(o){
 const a={};
 for(const [k,[name,l,h]] of Object.entries(noFields26())){
  const v=o?.[k];if(!Number.isFinite(v)||v<l||v>h)throw Error(name+' · допустимо от '+l+' до '+h);a[k]=v
 }
 if(o.stock27!==undefined){
 const r=o.stock27;if(!r||!['w','h'].every(k=>Number.isFinite(r[k])&&r[k]>=100&&r[k]<=12500)||!(Number.isFinite(r.kerf)&&r.kerf>=0&&r.kerf<=30&&Number.isFinite(r.trim)&&r.trim>=0&&r.trim<=500&&typeof r.rotate==='boolean'))throw Error('Проверьте параметры раскроя ORTHO.');
 a.stock27={w:r.w,h:r.h,kerf:r.kerf,trim:r.trim,rotate:r.rotate}
 }if(o.height!==undefined){if(!Number.isFinite(o.height)||o.height<95||o.height>3000)throw Error('Проверьте высоту корпуса.');a.height=o.height}return a
}
function noGeo26(t,a){
 const {t:b,ratio,angle,w,g,f,c,h}=a,D=t.diam,H=a.height??D*ratio,B=w-2*b,G=g-b,I=H-2*b,R=angle*Math.PI/180,si=Math.sin(R),co=Math.cos(R);
 const head=t.contour29&&Frame29.inclined(t.contour29);
 const horizontal=head?head.W:D,vertical=head?head.H:D,low=head?head.low:(t.cut||.85*D)/2;
 const Y=c*co,Z=c*si,E=I+b-f,mTop=I-Y,mRear=G-Z-b*co,mLip=E*si-b*co;
 const gaps=[mRear,mTop,mLip],target=Math.max(.5*D*D,t.sd*100),m=Math.min(...gaps),area=B*m,issues=[];
 if(f<=b||B<=0||I<=0||G<=b)issues.push('Проверьте толщину стенок и высоту экрана.');if(D<100||D>450)issues.push('Диаметр вне диапазона статьи 100–450 мм.');
 if(head&&(t.isobaric&&t.isobaric!=='single'||t.twin21||t.mount!=='front'))issues.push('Для ORTHO выберите один динамик и установку снаружи.');
 if(B<horizontal)issues.push('Между боковинами не помещается фланец.');
 if(h<vertical/2||h+vertical/2>c)issues.push('Фланец за краем наклонной панели.');
 if(t.cut&&t.cut>=D)issues.push('Проверьте диаметр выреза.');
 if(E<=0||Y<=E)issues.push('Экран должен перекрывать верхнюю кромку панели.');
 if(m<=0||B<=0)issues.push('Проход закрыт. Измените наклон или габариты.');
 else if(area<target-1e-6)issues.push('Малое сечение. Попробуйте увеличить ширину, высоту или изменить наклон.');
 // Use the very same envelope in the renderer and in the assembly checks.
 const motorSpan=(head?.motor||t.dims?.d||t.magnetDiam||.51*D)*(t.dims?.square?Math.SQRT2:1);
 const mr=motorSpan/2;
 const tight=(h+mr)*si+t.driverDepth*co>=G||(h-mr)*co-t.driverDepth*si<=0||2*mr>=B;
 if(tight)issues.push('Проверьте зазор от магнита до стенок, дна и тыла.');
 if(t.cut&&h-low<=b*si/co)issues.push(head?'Монтажный вырез или крепёж пересекается со скосом панели.':'Монтажный вырез пересекается со скосом панели.');
 if(h*si+t.driverDepth*co>=G||h*co-t.driverDepth*si<=0)issues.push('Магнит не помещается. Измените наклон, высоту центра или глубину.');
 // In side projection the frame is a strip along the inclined baffle.
 // Test its vertical extent and its separation from the screen along both local axes.
 const lip=t.flange||6,frameTop=(h+vertical/2)*co+lip*si;
 const hitsScreen=frameTop>E&&h+vertical/2>E*co&&h-vertical/2<I*co+b*si&&
   (h-vertical/2)*si-lip*co<b&&mLip<lip;
 if(frameTop>I||hitsScreen)issues.push('Фланец упирается в экран или крышку.');
 const mounted=!(head&&(t.isobaric&&t.isobaric!=='single'||t.twin21||t.mount!=='front'))&&B>=horizontal&&h>=vertical/2&&h+vertical/2<=c&&(!t.cut||t.cut<D)&&
   h-low>b*si/co&&!tight&&!hitsScreen&&frameTop<=I&&
   f>b&&E>0&&mRear>0&&mTop>0&&mLip>0;
 if(!mounted&&!issues.some(v=>!v.startsWith('Малое сечение')))issues.push('Проверьте посадку динамика на перегородке.');
 const rear=y=>G-b/co-y*si/co,slot=y=>y*si/co-b;
 const v=B*((rear(0)+rear(Y))*Y/2+(G-b)*mTop+(slot(Y)+slot(E))*(Y-E)/2)/1e6;
 return {b,D,H,w,g,f,c,h,B,G,I,si,co,Y,Z,E,gaps,target,m,area,issues,tight,motorSpan,v,rear,slot,mounted,horizontal,vertical,low}
}
function noDefault26(t,b){
 const d=t.diam,R=x=>Math.round(x*10)/10;
 let best=-Infinity,o;
 for(let j=80;j<=300;j++){
  const a={t:b,ratio:2.4,angle:j/10,w:Math.max(50,R(d*1.2)),g:Math.max(50,R(d*1.2)),f:Math.max(20,R(.9*d)),c:Math.max(50,R(1.8*d)),h:Math.max(20,R(.7*d))};
  const x=noGeo26(t,a);if(x.area>best){o=a;best=x.area}
 }
 return o
}
// Transfer pairs are pressure in Pa and volume flow in m³/s, e^(jωt).
function noWave26(t,x,rho,N=16){
 const {B,G,I,E,Y,m,co,si,h,b,g,w,slot,rear}=x;
 if(x.mounted===false||x.issues.length||!(slot(E)>0&&rear(Y)>0&&t.fs>0&&t.vas>0&&t.qms>0&&t.qes>0&&t.sd>0&&t.re>0&&rho>0&&t.volts>0))return null;
 const c=t.speed,S=t.sd*1e-4,sd=h*co,w0=2*Math.PI*t.fs,C=t.vas*.001/(rho*c*c*S*S),M=1/(C*w0*w0),Rm=w0*M/t.qms,BL=Math.sqrt(t.re*w0*M/t.qes);
 const pieces=(y1,y2,width,n=N)=>Array.from({length:n},(_,i)=>[Math.abs(y2-y1)*.001/n,B*width(y1+(y2-y1)*(i+.5)/n)*1e-6]);
 const up=[...pieces(sd,Y,rear),...pieces(G,b,()=>I-Y,1),...pieces(Y,E,slot)],down=pieces(sd,0,rear);
 const Sm=B*slot(E)*1e-6,r=Math.sqrt(Sm/Math.PI),delta=((h*si-(E*si/co+b)*.5)*co+(E-sd)*si)*.001;
 const limit=Math.min(250,c*1000/(4*Math.max(B,G,I-Y)),.5*c/(2*Math.PI*r));
 if(!(limit>15))return null;
 const add=([a,b],[d,e])=>[a+d,b+e],mul=([a,b],[d,e])=>[a*d-b*e,b*d+a*e],scale=([a,b],n)=>[a*n,b*n],div=([a,b],[d,e])=>[(a*d+b*e)/(d*d+e*e),(b*d-a*e)/(d*d+e*e)];
 function sample(f){
  const w=2*Math.PI*f,k=w/c,Q=k*r;
  const walk=(segs,P,U)=>{
   for(let j=segs.length-1;j>=0;j--){
    const [l,A]=segs[j],z=rho*c/A,s=Math.sin(k*l),co=Math.cos(k*l);
    [P,U]=[add(scale(P,co),mul(U,[0,z*s])),add(scale(U,co),mul(P,[0,s/z]))]
   }return [P,U]
  };
  // Unit outward mouth flow. Closed lower branch has zero flow at the end.
  const [P,U]=walk(up,scale([Q*Q/2,8*Q/(3*Math.PI)],rho*c/Sm),[1,0]),[Pd,Ud]=walk(down,[1,0],[0,0]);
  const den=add(mul(U,Pd),mul(P,Ud)),num=mul(P,Pd);
  const ze=[t.rs+t.re,w*t.le/1000],zm=add([Rm,w*M-1/(w*C)],div([BL*BL,0],ze));
  const k0=div(div([BL*t.volts,0],ze),add(mul(zm,den),scale(num,S*S)));
  const v=mul(k0,den),qa=scale(v,S),qb=scale(mul(k0,Pd),-S);
  const pa=scale(add(qa,mul(qb,[Math.cos(k*delta),Math.sin(k*delta)])),rho*f*.5);
  const db=20*Math.log10(Math.max(1e-15,Math.hypot(...pa))/2e-5),mm=Math.hypot(...v)*Math.SQRT2*1000/w;
  // Current from the terminal equation. Remove the external series
  // resistance from the displayed driver impedance. Power is I²Re.
  const current=div(add([t.volts,0],scale(v,-BL)),ze);
  const z=Math.hypot(...add(div([t.volts,0],current),[-t.rs,0]));
  const power=Math.hypot(...current)**2*t.re;
  // Same mass-controlled normalization as the other IRIS plots (2π, 1 m).
  // Absolute pressure above remains a 4π free-field estimate.
  const ref=rho*S*BL*t.volts/(2*Math.PI*M*(t.re+t.rs));
  const relative=db-20*Math.log10(ref/2e-5);
  if(!Number.isFinite(db+mm+relative+z+power))throw Error('Проверьте T/S и размеры.');
  return {f,db,relative,z,power,mm,phase:Math.atan2(pa[0],-pa[1])*180/Math.PI}
 }
 return {limit,sample}
}

const helpOrtho27='<p>Основа — рис. 1 у В. Носова, «Радио», № 12, 2003. D — наружный диаметр головки в проекте. Для некруглой корзины за D при начальном подборе принимается большая ось фланца. Это ориентир IRIS. Посадка проверяется по обеим осям и углу. Указаны наружные габариты, высота H от 2 до 2,4 D, ширина B и глубина G по 1,2 D. Длина наклонной панели C = 1,8 D, центр на 0,7 D от её низа, высота экрана F = 0,9 D. Сверьте фактический монтажный вырез и толщину, особенно при установке с тыла. Автор рассматривал D от 100 до 450 мм и стенки 8–16 мм.</p>'+
 '<p>По умолчанию взята высота 2,4 D. При автоподборе наклон выбирается в диапазоне 8–30° по наибольшему из минимальных зазоров. Первый зазор — между верхней кромкой наклонной панели и тылом, второй — до крышки, третий — по нормали от края экрана к панели. Сечения оцениваются до установки головки, реек, обтекателей и покрытия. Проверьте мотор и подвес, все стыки, зазоры и проёмы на макете.</p>'+
 '<p>Оценка НЧ по одномерной модели IRIS. К плоскости центра динамика подключены две ветви, глухая снизу и открытая сверху. Переменные сечения переданы цепочкой матриц плоских волн [p,U]. Поворот у крышки заменён горизонтальным отрезком между внутренними поверхностями. На выходе взята низкочастотная нагрузка равноценного по площади круглого поршня в экране. Нагрузка пересчитана на диффузор через Sd², учтены Re, Le, Rs, Fs, Qms, Qes, Vas и Sd. Используется одна головка, без поправок изобарической пары или второго динамика.</p>'+
 '<p>Давление в дальней зоне получено сложением комплексных расходов с учётом разности внешних путей. Прямой и тыльный расходы исходно противоположны. Угол между осями 90° не определяет сдвиг фаз. Предел графика выбран с запасом по поперечному размеру и ka ≤ 0,5 для устья. Затухание в канале, дифракция, взаимное влияние излучателей, точная нагрузка устья и вытеснение корзины не учтены. Пики могут быть завышены. Валидации для вашей конструкции нет. Перед изготовлением проверьте импеданс и АЧХ опытного образца.</p>'+
 '<p><a href="https://ivk-audio.ru/static/doc/0000/0000/0137/137026.ebp071q0y3.pdf#page=19" rel="noopener noreferrer" target="_blank">В. Носов · перепечатка ↗</a> · <a href="https://patentimages.storage.googleapis.com/f0/7a/86/2deafd0a9ce0d3/RU2237981C2.pdf#page=9" rel="noopener noreferrer" target="_blank">Патент RU2237981C2 · рис. 4–5 ↗</a> · <a href="https://doc.comsol.com/6.3/doc/com.comsol.help.aco/aco_ug_pressure.05.174.html" rel="noopener noreferrer" target="_blank">Импеданс устья ↗</a></p>';
let oDesk27=null;
function openNosov26(){return SwitchR2.choose('ortho',firstNosovR2)}
function firstNosovR2(){
 if(p.ortho27)return;
 let source;
 try{source=Isobaric29.single(p)}catch(e){return notify(e.message)}
 const en=document.documentElement.lang==='en';
 if(source.twin21||source.mount!=='front')return notify(en?'ORTHO requires a single front-mounted driver.':'Для ORTHO выберите один динамик и установку снаружи.');
 const a=p.nosov26||noDefault26(p,clamp(Math.floor(p.diam*.05),5,16));
 const original={...a,height:Math.max(95,Math.min(3000,a.height??round(a.ratio*p.diam)))};
 const geom=noGeo26(source,original);
 const fitted=(!geom.mounted||!p.nosov26&&geom.issues.length)?NosovFit29.fit(source,original):null;
 const geometry=fitted?noGeo26(source,fitted):geom;
 if(!geometry.mounted||geometry.issues.length)return notify(en?'The driver or channel does not fit the inclined baffle. Check driver and cabinet dimensions.':geometry.issues.join(' ')||'Проверьте посадку на наклонной панели.');
 const next=SwitchR2.stage({...source,ortho27:true,nosov26:fitted||original});
 remember();p=next;
 render();window.scrollTo(0,0);
 if(fitted)notify(NosovFit29.notice(original,fitted));
 else if(DW29.key(source)!=='front')notify(en?'Driver mounted on the inclined ORTHO baffle.':'Динамик установлен на наклонной перегородке ORTHO.')
}
function orthoExit27(){
 if(!oDesk27)return;
 const d=oDesk27;oDesk27=null;cancelAnimationFrame(d.frame);hearStop27();
 activeScene().setCamera(d.scene.getCamera());d.unmount29?.();d.scene.destroy();d.root.remove();document.body.classList.remove('orthoOn27')
}
function mountOrtho29(d){
 const root=d.root,side=document.createElement('div'),fields=root.querySelector('.os27');
 d.chart=root.querySelector('.och27');document.querySelector('.card.plot').append(d.chart);
 side.id='oside29';d.side=side;side.append(fields);document.querySelector('main>aside').append(side);
 const extra=document.createElement('div');extra.id='oextra29';side.prepend(extra);d.extra=extra;
 const v=document.createElement('div');v.id='oview29';v.hidden=true;
 v.innerHTML=['Объёмный вид','Фасад','Сзади','Слева','Справа','Сверху'].map((t,i)=>'<button data-cam="'+i+'">'+t+'</button>').join('');
 root.prepend(v);
 const ov=[[.88,.19],[0,0],[Math.PI,0],[-Math.PI/2,0],[Math.PI/2,0],[0,Math.PI/2-.01]];
 v.onclick=e=>{let i=e.target.dataset.cam;if(i!=null){d.scene.tool(ov[+i]);v.hidden=true}};
 d.area='box';d.mounted29=true;
 d.prev=[];const buttons=['modelTab','wallsTab','magnet','dims','explode','xray','resetCam','viewOptions'];
 for(let id of buttons){let b=$(id);d.prev.push([b,b.hidden,b.getAttribute('aria-pressed'),b.disabled,b.className,b.innerHTML,b.title]);b.hidden=false;b.disabled=false}
 $('xray').textContent='Разрез';$('magnet').title='Привязка к середине, равным сторонам и углам с шагом 5°. Shift для точного хода.';
 function capture(e){
  if(!p.ortho27||oDesk27!==d)return;
  const btn=e.target.closest('button');
  if(btn?.id==='viewOptions')return; if(!v.contains(e.target))v.hidden=true;
