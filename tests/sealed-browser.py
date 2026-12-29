"""Offline local file. Compare Node, the installed page and its real worker before formatting.
Exercise delayed replies, project replacement, undo and absence of Worker through the editor.
Run python3 tests/sealed-browser.py [chromium|firefox|webkit] [directory]."""
from pathlib import Path
import hashlib, json, math, subprocess, sys
from importlib import import_module
from playwright.sync_api import sync_playwright,expect
from browser import HTML,download,params
from stage2_browser import file_app,launch
ROOT=Path(__file__).resolve().parents[1]
RULES=json.loads((ROOT/'tests/sealed-acceptance.json').read_text())
HOST=r"""async input=>{
 const source=document.getElementById('flexCode13').textContent;
 const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
 const w=new Worker(url);
 let seq=0;
 function task(data){
   const ticket={projectRevision:3,requestId:++seq};
   return new Promise((ok,fail)=>{
    const t=setTimeout(()=>fail(Error('No response from calculation worker')),30000);
    w.onmessage=e=>{
      clearTimeout(t);
      if(e.data.ticket?.requestId!==seq||e.data.ticket.projectRevision!==3)return fail(Error('Ticket'));
      ok(e.data)
    };
    w.onerror=e=>{clearTimeout(t);fail(Error(e.message))};
    w.postMessage({type:'sealed-si/1',...data,ticket})
   });
 }
 try{
  const a=SealedSI.solve(input);
  const c=await task({input});
  const d=await task({input:{...input,driver:{...input.driver,count:2}}});
  const b=await task({input:{...input,source:{...input.source,voltage_Vrms:7}}});
  const e=await task({input});
  if(c.type!=='sealed-response/1'||c.result.rows.length!==513)throw Error(c.message||c.type);
  if(d.type!=='error'||d.code!=='TOPOLOGY'||d.path!=='driver.count')throw Error('Missing error');
  if(b.result.rows[73].spl_dB===c.result.rows[73].spl_dB)throw Error('Missed B');
  if(JSON.stringify(a)!==JSON.stringify(c.result)||JSON.stringify(a)!==JSON.stringify(e.result))
    throw Error('A/B/A differs between main thread and actual worker');
  return JSON.stringify(a)
 }finally{
  w.terminate();URL.revokeObjectURL(url)
 }
}"""
def compare(a,b,r=''):
 if type(a) in (float,int):
  assert type(b) in (float,int)
  tag=next((k for k in ['ohm','Pa','dB','rad','W','m'] if r.endswith('_'+k)),r)
  absolute,relative=RULES['theory'].get(tag,RULES['theory']['default'])
  assert math.isfinite(b) and abs(a-b)<=absolute+relative*max(abs(a),abs(b)),(r,a,b)
  return 1
 if isinstance(a,list):
  assert isinstance(b,list) and len(a)==len(b)
  return sum(compare(v,w,r) for v,w in zip(a,b))
 if isinstance(a,dict):
  assert a.keys()==b.keys()
  return sum(compare(v,b[k],k) for k,v in a.items())
 assert a==b,(r,a,b)
 return 0
def direct(p):
 node="""const x=require('./tests/sealed-oracle.cjs').fixture(.0009);
  console.log(JSON.stringify([x,require('./src/core/sealed.cjs').solve(x)]));"""
 q,want=json.loads(subprocess.check_output(['node','-e',node],cwd=ROOT))
 expect(p.locator('#iwEngineering2')).to_be_visible()
 preview=json.loads((ROOT/'layout.json').read_bytes())['preview']
 title='IRIS Wavecraft · '+preview['release']+' Preview №'+str(preview['build'])+' · IRIS Full · A/B · 3C ducts · 3D BP · 3D-2 PR · 3E-1 QW · 3E-2 Webster · 3E-3 Rogozhin · panel maps · EMA 3B'
 expect(p).to_have_title(title)
 p.click('#iwLang29')
 expect(p.locator('#iwEngineering2')).to_have_text('IRIS Full · Core 3B')
 expect(p.locator('#iwSource8')).to_have_attribute('href','https://github.com/iq11111/IRIS-acoustics/tree/preview/'+preview['release']+'-'+str(preview['build']))
 expect(p.locator('#iwSource8')).to_contain_text('Source code')
 expect(p).to_have_title(title)
 p.click('#iwLang29')
 expect(p.locator('#iwEngineering2')).to_have_text('IRIS Full · Ядро 3B')
 actual=json.loads(p.evaluate(HOST,q))
 print('PASS 513 points, actual SI worker, invalid topology, A/B/A, Node:',compare(want,actual),'quantities',flush=True)
# Buffer only live material overlay replies. Their bodies come from the original application worker.
GATE=r"""()=>{
 const Original=window.Worker, pending=window.pendingReplies=[];
 window.Worker=class extends Original{
   set onmessage(f){this.deliver=f;super.onmessage=e=>{
     if(this.marker&&e.data.ticket){
       pending.push({task:this,job:this.marker,answer:e.data});
     }else f.call(this,e)
   }}
   postMessage(job,...rest){if(job.jobs?.length===1&&job.ticket)this.marker=job;super.postMessage(job,...rest)}
   terminate(){this.stopped=true;super.terminate()}
 };
 window.flushReply=(i,action)=>{
   const {task,answer}=pending[i];
   if(action==='error')return task.onerror({preventDefault(){},message:'OLD_ERROR'});
   if(action==='wrong')return task.deliver({data:{...answer,ticket:{...answer.ticket,requestId:answer.ticket.requestId+1},error:'WRONG_TICKET'}});
   if(action==='late')return task.deliver({data:{...answer,error:'OLD_JOB'}});
   task.deliver({data:answer})
 };
}"""
def entry(p):
 p.click('#iwProject');p.click('#iwClose');p.click('#sealed')
 expect(p.locator('#keyNow')).to_contain_text('ЗЯ ·')
def material(p,k):
 p.click('#viewOptions');p.click('[data-mat31="'+k+'"]')
def delayed(p):
 entry(p)
 p.evaluate(GATE)
 status=p.locator('#panelState31')
 def capture(start,k):
  p.wait_for_function("([n,k])=>pendingReplies.slice(n).some(v=>v.job.jobs[0].params.panel31===k)",arg=[start,k],timeout=80000)
  idx=p.evaluate("k=>pendingReplies.map(x=>x.job.jobs[0].params.panel31).lastIndexOf(k)",k)
  details=p.evaluate("""i=>{const {job,answer}=pendingReplies[i];return [job.ticket,answer.ticket,job.jobs[0].schema,answer.error,answer.rows?.length]}""",idx)
  assert details[0]==details[1] and details[2]=='iris.project-inputs/2' and not details[3] and details[4]>=513,details
  expect(status).to_contain_text('Вычисляю')
  return idx,details[0]
 def flush(i,what):p.evaluate('([i,what])=>flushReply(i,what)',[i,what])
 material(p,'mdf')
 i,a=capture(0,'mdf')
 original=json.loads(download(p));before=download(p,'csv')
 material(p,'birch')
 j,b=capture(i+1,'birch')
 # Newer revision, even when the user returns to the same original parameters.
 p.keyboard.press('Control+z')
 k,c=capture(j+1,'mdf')
 assert params(download(p))==original['params']
 assert a['projectRevision']<b['projectRevision']<c['projectRevision']
 flush(k,'wrong');flush(j,'late');flush(i,'error')
 expect(status).to_contain_text('Вычисляю')
 flush(k,'ok')
 expect(status).to_contain_text('со стенками')
 text=status.inner_text()
 flush(i,'late');flush(j,'ok');flush(j,'error')
 assert text==status.inner_text()
 # Loading a different project must cancel the old task even with matching material.
 changed=json.loads(json.dumps(original));changed['params']['fs']*=1.08
 import_module('driver-shape').opening(p,changed)
 h,d=capture(k+1,'mdf')
 assert d['projectRevision']>c['projectRevision']
 flush(k,'late');flush(j,'error')
 expect(status).to_contain_text('Вычисляю')
 flush(h,'ok')
 expect(status).to_contain_text('со стенками')
 assert download(p,'csv')!=before
 assert params(download(p))['fs']==changed['params']['fs']
 assert p.evaluate('pendingReplies.every(x=>x.task.stopped)')
 print('PASS real material replies, undo, A/B/A, late success, late error, wrong request, project replacement',flush=True)
def unavailable(p):
 entry(p)
 p.evaluate("()=>{window.Worker=undefined}")
 material(p,'mdf')
 expect(p.locator('#panelState31')).to_contain_text('Вклад стенок не рассчитан')
 before=download(p,'csv')
 assert len(before.splitlines())>=513
 material(p,'birch')
 expect(p.locator('#panelState31')).to_contain_text('Вклад стенок не рассчитан')
 assert before==download(p,'csv')
 print('PASS unavailable Worker, visible diagnostic and unchanged basic CSV',flush=True)
if __name__=='__main__':
 engine=sys.argv[1] if len(sys.argv)>1 else 'chromium'
 dist=Path(sys.argv[2]) if len(sys.argv)>2 else ROOT/'dist'
 with sync_playwright() as pw:
  b=launch(pw,engine)
  print(engine,b.version,hashlib.sha256((dist/HTML).read_bytes()).hexdigest(),flush=True)
  expect.set_options(timeout=18000)
  try:
   with file_app(b,dist) as p:direct(p)
   with file_app(b,dist) as p:delayed(p)
   with file_app(b,dist) as p:unavailable(p)
  finally:b.close()
