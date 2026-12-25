    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const x=(i+.5)*dx,y=(j+.5)*dy;
      if(!inside(x,y))continue;
      const high=height(x,y);
      for(let k=0;k<nz&&(k+.5)*dz<=high;k++){
        const m=at(i,j,k);
        mask[m]=1;cells++;
        if(first<0)first=m;
      }
    }
    if(!cells)fail('На сетке нет доступной области. Уменьшите шаг.');
    const queue=new Int32Array(cells),offsets=[1,-1,sx,-sx,sz,-sz];
    queue[0]=first;mask[first]=2;
    let reached=1;
    for(let p=0;p<reached;p++)for(const offset of offsets){
      const m=queue[p]+offset;
      if(mask[m]===1){mask[m]=2;queue[reached++]=m}
    }
    if(reached<cells)fail('Сетка разрывает узкий проход. Уменьшите шаг или расширьте проход.');
    // B = I - L/(2A), L a positive seven-point Neumann Laplacian.
    // The ghost cells stay zero. A missing neighbour contributes its
    // own centre pressure instead, enforcing zero normal flux.
    const A=1/(dx*dx)+1/(dy*dy)+1/(dz*dz);
    const cx=1/(A*dx*dx),cy=1/(A*dy*dy),cz=1/(A*dz*dz);
    const diag=new Float64Array(size),starts=[],ends=[];
    for(let k=0;k<nz;k++)for(let j=0;j<ny;j++){
      const last=at(nx,j,k);
      for(let i=at(0,j,k);i<last;){
        if(!mask[i]){i++;continue}
        starts.push(i);
        while(mask[i]){
          diag[i]=cx*(2-(!!mask[i-1])-(!!mask[i+1]))+cy*(2-(!!mask[i-sx])-(!!mask[i+sx]))+
                  cz*(2-(!!mask[i-sz])-(!!mask[i+sz]));
          i++;
        }
        ends.push(i);
      }
    }
    // Both source injection and receiver interpolation use the very
    // same normalized weights, preserving reciprocity near boundaries.
    function position(p){
      const x=p.x/dx-.5,y=p.y/dy-.5,z=p.z/dz-.5;
      const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);
      const ix=[],wt=[];
      let sum=0;
      for(let k=Z;k<=Z+1;k++)for(let j=Y;j<=Y+1;j++)for(let i=X;i<=X+1;i++){
        const m=at(i,j,k),weight=(1-Math.abs(x-i))*(1-Math.abs(y-j))*(1-Math.abs(z-k));
