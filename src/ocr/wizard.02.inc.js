   q('Cam24').onclick=()=>review24(null,d=>{
    const prior=state;
    loadDriver(d);
    for(const k of ['volts','watts','rated21',...mountKeys,...coneKeys])if(prior.v[k])state.v[k]=prior.v[k];
    state.watts=prior.watts;state.coil14=prior.coil14;
    if(d.depth>0)state.v.driverDepth=String(d.depth).replace('.',',');
    for(const k of ['diam','cut','disp'])if(d[k]!=null)state.v[k]=String(d[k]).replace('.',',');
    go(0);check29()
   },{...state.v,depth:state.v.driverDepth});
