const vehicleBridge19=(()=>{
 const match=location.protocol==='http:'&&location.hostname==='127.0.0.1'&&location.hash.match(/^#iris19=([a-zA-Z0-9_-]{43})$/);
 const enabled=!!match;
 if(enabled)history.replaceState(null,'',location.pathname);
 let latest=null,interval=0,error='',listeners=new Set();
 const update=()=>{for(const fn of listeners)fn(latest,error)};
 async function api(route,body){
  if(!enabled)throw Error('Откройте сеанс из MCP-клиента.');
  const headers={Authorization:'Bearer '+match[1]};if(body)headers['Content-Type']='application/json';
  const r=await fetch('/api/'+route,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(25000)});
  if(r.status===204)return;
  const data=await r.json();if(!r.ok)throw Error(data.error||'Ошибка обмена '+r.status);
  if(route!=='export'&&!route.startsWith('compare')&&(!latest||data.revision>=latest.revision)){latest=data;error='';update()}
  return data
 }
 async function poll(force=false){
  if(!enabled||(!force&&document.hidden))return;
  try{await api('state'+(!force&&!error&&latest?'?since='+latest.revision:''))}
  catch(e){error='Нет связи с локальным MCP. Откройте свежую ссылку из iris_open_editor.';update()}
 }
 return {enabled,get latest(){return latest},get error(){return error},api,poll,
   subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)},
   start(){if(enabled&&!interval){poll(true);interval=setInterval(poll,2300)}}
 }
})();
