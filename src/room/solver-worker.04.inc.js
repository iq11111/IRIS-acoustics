          for(let i=Math.max(0,-base),N=Math.min(size-base,mapR.length);i<N;i++){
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
        // Zero both symmetric face fluxes. Preserve the constant Neumann mode.
        for(let l=0;l<left.length;l++){
          const i=left[l],j=right[l],d=(n?1:.5)*coeff[l]*(a[i]-a[j]);
          b[i]+=d;b[j]-=d;
        }
        const tmp=a;a=b;b=tmp;
      }
    }
    propagate(true,withMap&&sources.length===1);
    if(withMap&&sources.length>1)propagate(false,true);
    function response(f){
      const parts=options.velocity18&&f===mapF?[]:null;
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
        if(parts){
          const id=sources[s].index,prev=parts.find(p=>p.id===id);
          if(prev){prev.re+=a*real-b*imag;prev.im+=a*imag+b*real}
          else parts.push({id,re:a*real-b*imag,im:a*imag+b*real});
        }
      }
      const phase=Math.hypot(re,im)<1e-12?0:Math.atan2(im,re)*180/pi;
      return {f,re,im,db:db(re,im),phase,...(parts?{parts}:{})};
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
      const re=values.slice(),im=values.slice(),u=extra?values.slice():null;
      // e^(i wt): v = i grad p/(rho w), with losses placed in the
      // continuity equation. Average opposing face velocities per cell.
      function velocity(point){
        let sum=0;
        for(let k=0;k<3;k++){
          let x=0,y=0;
          for(let l=0;l<point.ix.length;l++){
            const m=point.ix[l],j=m-base,h=stride[k],wt=point.wt[l]/(2*steps[k]);
            const a=mask[m+h]&&!blocked(m,m+h)?j+h:j;
            const b=mask[m-h]&&!blocked(m,m-h)?j-h:j;
            x+=wt*(mapR[a]-mapR[b]);y+=wt*(mapI[a]-mapI[b]);
          }
          sum+=x*x+y*y;
        }
        return Math.sqrt(sum)/(tau*mapF*options.rho18);
      }
      let min=Infinity,max=-Infinity;
      for(let j=0;j<rowsN;j++)for(let i=0;i<cols;i++){
        const x=i*w/(cols-1),y=j*d/(rowsN-1);
        if(!inside(x,y)||z>height(x,y)+eps||(options.solids18||[]).some(o=>contains(o,x,y,z)))continue;
        const point=position({x,y,z});
        if(!point)continue;
        let a=0,b=0;
        for(let t=0;t<point.ix.length;t++){
          const index=point.ix[t]-base;
          a+=mapR[index]*point.wt[t];b+=mapI[index]*point.wt[t];
        }
        const k=i+j*cols;
        re[k]=a;im[k]=b;values[k]=db(a,b);
        if(extra)u[k]=velocity(point);
        min=Math.min(min,values[k]);max=Math.max(max,values[k]);
      }
      if(!Number.isFinite(min)){min=max=null;warnings.push('Срез не пересекает доступные ячейки комнаты.')}
      field={...(extra?{u,listenerU:Math.abs(z-listener.z)<1e-8?velocity(listenerPoint):null}:{}),cols,rows:rowsN,nx:cols,ny:rowsN,f:mapF,z,re,im,values,min,max,unit:'дБ'};
