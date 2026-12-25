 function check(){
  const raw={},bad=[];
  for(const k of keys24){
   const el=input(k),[label,u,lo,hi]=spec24(k),v=el.value.trim().replace(',','.');
   const invalid=v!==''&&(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v)||!Number.isFinite(+v)||+v<lo||+v>hi);
   el.setAttribute('aria-invalid',String(invalid));
   if(invalid)bad.push(label+' ('+lo+'…'+hi+' '+u+')');else if(v!=='')raw[k]=+v
  }
  const {q,derived,hints}=finish24(raw);
  if(derived&&(!Number.isFinite(q[derived])||q[derived]>spec24(derived)[3]||q[derived]<spec24(derived)[2])){bad.push(spec24(derived)[0]);delete q[derived]}
  if(q.qts&&(!(q.qes&&q.qms)||q.qts>Math.min(q.qes,q.qms))&&((q.qes&&q.qes<=q.qts)||(q.qms&&q.qms<=q.qts)))bad.push('Qts');
  let fit=null;
  try{
   fit=TsBench.solve(Object.fromEntries(Object.entries(raw).filter(([k])=>k in TsBench.fields)),{},p.speed);
   const via=core.filter(k=>q[k]==null&&fit.params[k]!=null);
   if(via.length){hints.push('Вычислено по T/S — '+via.map(k=>spec24(k)[0]+' '+fmt(fit.params[k],3)).join(', ')+'.');for(const k of via)q[k]=fit.params[k]}
   if(fit.record.warning)hints.push(fit.record.warning)
  }catch(e){if(core.every(k=>valid(k,q[k])))hints.push(e.message+' Будут использованы только базовые параметры.')}
  const need=core.filter(k=>!valid(k,q[k])&&k!=='qes'&&k!=='qms').map(k=>spec24(k)[0]);
  if(!q.qms||!q.qes){
   if(q.qts&&!q.qes&&!q.qms)need.push('Qes или Qms');
   else if(!q.qts&&!q.qes&&!q.qms)need.push('двух добротностей из Qts, Qes и Qms');
   else need.push(q.qes?'Qts или Qms':'Qts или Qes')
  }
  $('missing24').textContent=bad.length?'Исправьте значения — '+bad.join(', '):need.length?'Для расчёта не хватает '+need.join(', ')+'.':'Базовый набор для расчёта заполнен.';
  $('warnings24').textContent=hints.join(' ');
