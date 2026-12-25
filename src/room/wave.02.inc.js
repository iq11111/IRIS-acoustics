        if(mask[m]&&weight>0){ix.push(m);wt.push(weight);sum+=weight}
      }
      if(!sum)return null;
      for(let i=0;i<wt.length;i++)wt[i]/=sum;
      return {ix,wt};
    }
    const listenerPoint=position(listener);
    if(!listenerPoint)fail('Слушатель не попал в сетку. Уточните сетку или положение.');
    for(const src of sources){
      src.point=position(src.s);
      if(!src.point)fail('Источник '+(src.index+1)+' не попал в сетку. Уточните сетку или положение.');
    }
    if(modal)return eigen({w,d,c,z,quality,cols,rowsN,limitHz,warnings,nx,ny,nz,dx,dy,dz,
      size,sx,sz,cells,A,cx,cy,cz,mask,inside,height,position,listenerPoint,sources,drive,weights});
    if(distances.some(v=>v!=null&&v<2*Math.max(dx,dy,dz)))
      warnings.push('Источник расположен ближе двух ячеек к слушателю. Уровень в ближней зоне зависит от сетки.');
    // (L-k²+i*2*sigma*omega/c²)^(-1) = (Z-B)^(-1)/(2A).
    // For X in [-1,1], D=sqrt(Z²-1), q=1/(Z+D), |q|<1:
    // (Z-X)^(-1) = (1 + 2 sum q^n T_n(X))/D.
    // The complex spectral parameter accounts for decay analytically.
    // There is no finite-time-step dispersion or FFT bin quantization.
    const scale=pi/(A*volume);
    function kernel(f){
      const omega=tau*f, a=1-.5*(omega/c)**2/A, b=sigma*omega/(A*c*c);
      const u=(a-1)*(a+1)-b*b;
      const si=Math.sqrt((Math.hypot(u,2*a*b)-u)/2),sr=a*b/si;
      const inv=1/((a+sr)**2+(b+si)**2),norm=scale/(sr*sr+si*si);
      return {qr:(a+sr)*inv,qi:-(b+si)*inv,sr,si,ar:sr*norm,ai:-si*norm,
        zr:a-1,zi:b,
        logDecay:-.5*Math.log(inv)};
    }
    const mapK=withMap?kernel(mapF):null;
    const smallest=Math.min(...freq,withMap?mapF:Infinity);
    const decayRate=kernel(smallest).logDecay;
    const wanted=Math.ceil(-Math.log(tolerance)/decayRate);
    const maxSteps=Math.min(60000,Math.floor(950e6/(cells*passes)));
    if(wanted>maxSteps&&maxSteps*decayRate<7)
      fail('Расчёт слишком велик для выбранного RT60. Увеличьте шаг сетки.');
    const iterations=Math.min(wanted,maxSteps);
    if(iterations<wanted)warnings.push('Длина разложения ограничена. Проверьте кривую на более крупной сетке.');
    const grid={nx,ny,nz,dx,dy,dz,step:Math.max(dx,dy,dz),cells,iterations,
      volume:cells*volume,tail:Math.exp(-iterations*decayRate)};
