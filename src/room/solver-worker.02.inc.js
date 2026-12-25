    const bodies=[],screens=[],steps=[dx,dy,dz],dims=[nx,ny,nz],stride=[1,sx,sz];
    const blocks=new Map(),edges=[];
    let missed=0;
    for(const obj of options.solids18||[]){
      const len=steps.map((d,i)=>(obj.hi[i]-obj.lo[i])/d);
      const k=len.indexOf(Math.min(...len));
      if(len[k]>=1){bodies.push(obj);continue}
      if(len.filter(x=>x<1).length>1){missed++;continue}
      const mid=(obj.hi[k]+obj.lo[k])/2;
      const j=Math.round(mid/steps[k]);
      if(j<=0||j>=dims[k]){missed++;continue}
      screens.push({k,j,mid,obj});
      const u=(k+1)%3,v=(k+2)%3;
      const idx=[0,0,0];idx[k]=j-1;
      for(let a=0;a<dims[u];a++)for(let b=0;b<dims[v];b++){
        const x=(a+.5)*steps[u],y=(b+.5)*steps[v];
        if(x<obj.lo[u]||y<obj.lo[v]||x>=obj.hi[u]||y>=obj.hi[v])continue;
        idx[u]=a;idx[v]=b;
        const m=at(...idx),id=3*m+k;
        if(!blocks.has(id)){
          blocks.set(id,true); edges.push([m,m+stride[k],k]);
        }
      }
    }
    function blocked(m,t){
      if(!edges.length)return false;
      const delta=Math.abs(m-t),k=delta===1?0:delta===sx?1:2;
      return blocks.has(3*Math.min(m,t)+k);
    }
    const contains=(o,x,y,z)=>x>=o.lo[0]&&x<o.hi[0]&&y>=o.lo[1]&&y<o.hi[1]&&z>=o.lo[2]&&z<o.hi[2];
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const x=(i+.5)*dx,y=(j+.5)*dy;
      if(!inside(x,y))continue;
      const high=height(x,y);
      for(let k=0;k<nz&&(k+.5)*dz<=high;k++){
        const m=at(i,j,k);
        if(bodies.some(o=>contains(o,x,y,(k+.5)*dz)))continue;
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
      if(mask[m]===1&&!blocked(queue[p],m)){mask[m]=2;queue[reached++]=m}
    }
    if(reached<cells)fail('Сетка разрывает узкий проход. Уменьшите шаг или расширьте проход.');
    // B = I - L/(2A), L a positive seven-point Neumann Laplacian.
    // The ghost cells stay zero. A missing neighbour contributes its
    // own centre pressure instead, enforcing zero normal flux.
    const A=1/(dx*dx)+1/(dy*dy)+1/(dz*dz);
    const cx=1/(A*dx*dx),cy=1/(A*dy*dy),cz=1/(A*dz*dz);
    const diag=new Float64Array(size),starts=[],ends=[];
    const barriers=edges.filter(([m,t])=>mask[m]&&mask[t]).map(([m,t,k])=>[m,t,[cx,cy,cz][k]]);
    const left=Int32Array.from(barriers,e=>e[0]),right=Int32Array.from(barriers,e=>e[1]),coeff=Float64Array.from(barriers,e=>e[2]);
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
      const xyz=[p.x,p.y,p.z];
      const cuts=screens.filter(({k,obj})=>xyz.every((x,a)=>k===a||(x>=obj.lo[a]&&x<=obj.hi[a])));
      let sum=0;
      for(let k=Z;k<=Z+1;k++)for(let j=Y;j<=Y+1;j++)for(let i=X;i<=X+1;i++){
        const m=at(i,j,k),weight=(1-Math.abs(x-i))*(1-Math.abs(y-j))*(1-Math.abs(z-k));
        if(cuts.length&&cuts.some(({k:ax,j:face,mid})=>(xyz[ax]<mid)!==([i,j,k][ax]<face)))continue;
