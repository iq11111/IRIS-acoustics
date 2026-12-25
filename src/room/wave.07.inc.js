    const sampled=sources.map(()=>new Float64Array(iterations+1));
    const base=sz*(Math.floor(z/dz-.5)+1);
    const mapR=withMap?new Float64Array(2*sz):null,mapI=withMap?new Float64Array(2*sz):null;
