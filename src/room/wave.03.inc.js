    const prev=new Float64Array(size),curr=new Float64Array(size);
    const begin=Int32Array.from(starts),end=Int32Array.from(ends);
    function inject(where,point,value){
      for(let t=0;t<point.ix.length;t++)where[point.ix[t]]+=point.wt[t]*value;
    }
    // A real recurrence evaluation. With one source, a single pass also
    // produces the whole horizontal field. With multiple sources, first
    // launch from the receiver (reciprocity), then do one coherent map pass.
    function propagate(record,map){
      let a=curr,b=prev,kr=0,ki=0;
      a.fill(0);b.fill(0);
      if(!record){
        // T_n(B)*u + U_(n-1)(B)*v with U the second-kind polynomials.
        // Its weighted sum (1,2q,2q²,...) is (D*u+v)/(Z-B).
        // Choose real u,v so D*u+v is exactly each complex drive.
        kr=scale;
        let total=0;
        for(const src of sources){
          const [real,imag]=drive(src,mapF),u=imag/mapK.si;
          const v=real-u*mapK.sr;
          inject(a,src.point,u);
          inject(b,src.point,v);
          total+=v;
        }
        // The uniform Neumann mode makes U_(n-1)(1)=n. Remove this
        // one component and restore its closed form at every map point.
        const mean=total/cells;
        for(let i=0;i<cells;i++)b[queue[i]]-=mean;
        const {zr,zi}=mapK,dc=scale*mean/(zr*zr+zi*zi);
        mapR.fill(dc*zr);mapI.fill(-dc*zi);
      }else if(sources.length===1){
        inject(a,sources[0].point,1);
        if(map){
          const [x,y]=drive(sources[0],mapF);
          kr=x*mapK.ar-y*mapK.ai;ki=x*mapK.ai+y*mapK.ar;
        }
      }else inject(a,listenerPoint,1);
      const probes=sources.length===1?[listenerPoint]:sources.map(s=>s.point);
      for(let n=0;n<=iterations;n++){
        if(record)for(let s=0;s<probes.length;s++){
          const {ix,wt}=probes[s];
          let value=0;
          for(let t=0;t<ix.length;t++)value+=a[ix[t]]*wt[t];
          sampled[s][n]=value;
        }
        if(map){
