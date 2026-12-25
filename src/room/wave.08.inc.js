          for(let i=0;i<mapR.length;i++){
            const t=a[base+i];
            mapR[i]+=kr*t;mapI[i]+=ki*t;
          }
          const r=kr*mapK.qr-ki*mapK.qi,i=kr*mapK.qi+ki*mapK.qr;
          kr=n?r:2*r;ki=n?i:2*i;
        }
        if(n===iterations)break;
        for(let l=0;l<begin.length;l++){
          const last=end[l];
          if(n){
            for(let i=begin[l];i<last;i++)
              b[i]=diag[i]*a[i]+cx*(a[i-1]+a[i+1])+cy*(a[i-sx]+a[i+sx])+cz*(a[i-sz]+a[i+sz])-b[i];
          }else{
            for(let i=begin[l];i<last;i++)
              b[i]+=.5*(diag[i]*a[i]+cx*(a[i-1]+a[i+1])+cy*(a[i-sx]+a[i+sx])+cz*(a[i-sz]+a[i+sz]));
          }
        }
        const tmp=a;a=b;b=tmp;
      }
    }
    propagate(true,withMap&&sources.length===1);
    if(withMap&&sources.length>1)propagate(false,true);
    function response(f){
      const {ar,ai,qr,qi}=kernel(f);
      let re=0,im=0;
      for(let s=0;s<sources.length;s++){
        const values=sampled[s];
        let x=values[iterations],y=0;
        for(let i=iterations-1;i>=0;i--){
          const r=qr*x-qi*y+values[i];
          y=qi*x+qr*y;x=r;
        }
        x=2*x-values[0];y*=2;
        const a=ar*x-ai*y,b=ar*y+ai*x,[real,imag]=drive(sources[s],f);
        re+=a*real-b*imag;im+=a*imag+b*real;
      }
      const phase=Math.hypot(re,im)<1e-12?0:Math.atan2(im,re)*180/pi;
      return {f,re,im,db:db(re,im),phase};
    }
    const rows=freq.map(response),peaks=[];
    const sorted=rows.slice().sort((a,b)=>a.f-b.f);
    // Driven transfer maxima, NOT the full set of eigenfrequencies.
    // Refine by a local parabolic fit to nonuniformly spaced samples.
    for(let i=1;i<sorted.length-1;i++){
      const l=sorted[i-1],m=sorted[i],r=sorted[i+1];
      if(!(l.f<m.f&&m.f<r.f&&l.db<m.db&&m.db>=r.db))continue;
      const x=m.f-l.f,y=r.f-m.f,a=(m.db-l.db)/x,b=(m.db-r.db)/y;
      const trial=response(m.f+.5*(a*y-b*x)/(a+b));
      const best=trial.db>m.db?trial:m;
      peaks.push({f:best.f,db:best.db});
    }
    let field=null;
    if(withMap){
      const n=cols*rowsN,values=new Float64Array(n).fill(NaN);
      const re=values.slice(),im=values.slice();
      let min=Infinity,max=-Infinity;
      for(let j=0;j<rowsN;j++)for(let i=0;i<cols;i++){
        const x=i*w/(cols-1),y=j*d/(rowsN-1);
        if(!inside(x,y)||z>height(x,y)+eps)continue;
        const point=position({x,y,z});
        if(!point)continue;
        let a=0,b=0;
        for(let t=0;t<point.ix.length;t++){
          const index=point.ix[t]-base;
          a+=mapR[index]*point.wt[t];b+=mapI[index]*point.wt[t];
        }
        const k=i+j*cols;
        re[k]=a;im[k]=b;values[k]=db(a,b);
        min=Math.min(min,values[k]);max=Math.max(max,values[k]);
      }
      if(!Number.isFinite(min)){min=max=null;warnings.push('Срез не пересекает доступные ячейки комнаты.')}
      field={cols,rows:rowsN,nx:cols,ny:rowsN,f:mapF,z,re,im,values,min,max,unit:'дБ'};
