// Project a point in the air (mm, from outer left/front) onto the path.
// Call once for each side of a board, offset by +/- t/2 along its normal.
// A 1-D path has no sample for a pocket or a blind branch with no direct
// view. Return -1 there rather than mapping through a solid divider.
function lineIndex13(q,g,x,z,foot=null) {
  const path=g?.path,t=q.t,eps=1e-6;
  if(!path || !Number.isFinite(x+z) || x<t-eps || z<t-eps ||
     x>q.w-t+eps || z>q.d-t+eps)return -1;
  const boards=q.free||!q.walls?.length?q.boards||[]:q.walls.map(({z,gap},i)=>({
    x1:i%2?t+gap:t,x2:i%2?q.w-t:q.w-t-gap,z1:z,z2:z
  }));
  const solids=[];
  for(const a of boards) {
    const dx=a.x2-a.x1,dz=a.z2-a.z1,L=Math.hypot(dx,dz);
    if(!L)continue;
    const u=dx/L,v=dz/L,A=L/2-eps,B=t/2-eps;
    const cx=x-(a.x1+a.x2)/2,cz=z-(a.z1+a.z2)/2;
    const s=cx*u+cz*v,r=cz*u-cx*v;
    if(Math.abs(s)<A&&Math.abs(r)<B)return -1;
    solids.push({u,v,A,B,s,r});
  }
  let best=Infinity,index=-1;
  function candidate(i,dx,dz) {
    const d2=dx*dx+dz*dz;
    if(d2>=best)return;
    // Separating axes of the panel rectangle and the sight line segment.
    for(const {u,v,A,B,s,r} of solids) {
      const a=dx*u+dz*v,b=dz*u-dx*v;
      if(Math.abs(s+a/2)>=A+Math.abs(a)/2 || Math.abs(r+b/2)>=B+Math.abs(b)/2 ||
         Math.abs(s*b-r*a)>=A*Math.abs(b)+B*Math.abs(a))continue;
      return;
    }
    best=d2;index=i;
    if(foot){foot.x=x+dx;foot.z=z+dz}
  }
  // The last free-plan segment only passes through the side sheet.
  const n=path.length-1-(q.free?1:0);
  for(let i=0;i<n;i++) {
    const a=path[i],b=path[i+1],dx=b.x-a.x,dz=b.z-a.z;
    const f=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
    candidate(i,a.x+f*dx-x,a.z+f*dz-z);
    if(f>0)candidate(i,a.x-x,a.z-z);
    if(f<1)candidate(i,b.x-x,b.z-z);
  }
  return index;
}
if(typeof module!=='undefined' && module.exports) {
  module.exports=simulateLine;
  module.exports.lineIndex13=lineIndex13;
}

