  if(fit)last.tsData=fit.record;
  if(q.qts&&q.qes&&q.qms&&q.qts===Math.min(q.qes,q.qms))last.qts=q.qes*q.qms/(q.qes+q.qms)
 }
 function fill(data){
  for(const k of keys24){input(k).value=data[k]!=null?String(data[k]).replace('.',','):'';input(k).classList.toggle('has24',data[k]!=null)}
  check()
 }
