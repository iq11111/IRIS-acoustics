    grid.screens=screens.length;grid.missed=missed;grid.bodies=bodies.length;grid.faces=barriers.length;
    const sampled=sources.map(()=>new Float64Array(iterations+1));
    const extra=options.velocity18?1:0;
    const base=sz*(Math.floor(z/dz-.5)+1-extra);
    const mapR=withMap?new Float64Array((2+2*extra)*sz):null,mapI=withMap?new Float64Array((2+2*extra)*sz):null;
