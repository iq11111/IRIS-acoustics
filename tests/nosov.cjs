// Independent dimensional checks for the inclined baffle. All lengths in mm.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const solver=fs.readFileSync('src/geometry/nosov-fit.inc.js','utf8');
const src=fs.readFileSync('src/ui/radiator.01.inc.js','utf8');
const {fit,geo,edit,clean,replacement,notice}=vm.runInNewContext(
 solver+src.slice(src.indexOf('function noFields26'),src.indexOf('const helpOrtho27'))+
 ';({...NosovFit29,geo:noGeo26,clean:noClean26})',{}, {timeout:1000});
const stock27={w:2440,h:1220,kerf:3,trim:10,rotate:true};
const small={w:194.4,height:388.8,g:194.4,t:8,h:113.4,angle:18.1,c:299.6,f:173.8,ratio:2.4,stock27};
const driver={diam:265,cut:228,driverDepth:145,flange:6,sd:330};
const close=(a,b,tol=1e-8)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<tol,[a,b]);
const same=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
function verify(d,a,p){
 assert.ok(p,JSON.stringify([d,a]));
 assert.ok(p.w>=a.w&&p.height>=a.height&&p.g>=a.g&&p.t===a.t);
 same(clean(p).stock27,stock27);
 const b=p.t,alpha=p.angle*Math.PI/180,u=Math.sin(alpha),v=Math.cos(alpha);
 const inner=p.w-2*b,depth=p.g-b,high=p.height-2*b,upper=p.c*v,lower=p.height-p.f-b;
 const r=(d.dims?.d||d.magnetDiam||.51*d.diam)*(d.dims?.square?Math.SQRT2:1)/2;
 const gaps=[depth-upper*Math.tan(alpha)-b*v,high-upper,lower*u-b*v];
 assert.ok(0<lower&&lower<upper&&p.f>b);
 assert.ok(inner>=d.diam&&inner>2*r);
 assert.ok(p.h-d.diam/2>=0&&p.h+d.diam/2<=p.c);
 assert.ok(p.h-d.cut/2>b*Math.tan(alpha));
 assert.ok((p.h+r)*u+d.driverDepth*v<depth);
 assert.ok((p.h-r)*v>d.driverDepth*u);
 assert.ok((p.h+d.diam/2)*v+d.flange*u<=high);
 assert.ok(Math.min(...gaps)*inner>=Math.max(d.sd*100,d.diam**2/2)-1e-6);
 // A linear section integrates exactly at its midpoint. Sum three prisms.
 const volume=inner*(upper*(depth-b/v-upper*.5*Math.tan(alpha))+
   (high-upper)*(depth-b)+(upper-lower)*((upper+lower)*.5*Math.tan(alpha)-b))/1e6;
 const x=geo(d,p);
 assert.ok(x.mounted&&!x.issues.length&&x.v>0);
 close(x.v,volume);
 gaps.forEach((g,i)=>close(x.gaps[i],g));
 same(fit(d,p),p);
}
assert.equal(geo(driver,small).mounted,false);
const prior=JSON.stringify(small),fixed=fit(driver,small);
verify(driver,small,fixed);
assert.equal(JSON.stringify(small),prior);
same([fixed.w,fixed.height,fixed.g,fixed.angle,fixed.t],[318,636,318,18.1,8]);
assert.equal(fit({...driver,cut:265},small),null);
assert.equal(geo(driver,{...fixed,w:280.9}).mounted,false);
assert.equal(geo(driver,{...fixed,h:132.4}).mounted,false);
assert.equal(geo(driver,{...fixed,h:345}).mounted,false);
assert.equal(geo({...driver,driverDepth:450},fixed).mounted,false);
assert.equal(geo({...driver,dims:{d:215,square:true}},fixed).mounted,false);
for(const d of [{...driver,dims:{d:215,square:true}},{...driver,driverDepth:270,magnetDiam:205}]){
 verify(d,small,fit(d,small));
}
const upright={...small,angle:5};
const adjusted=fit(driver,upright);
assert.ok(adjusted.height<=636.1&&adjusted.angle!==5);
assert.ok(notice(upright,adjusted).includes('5° → '));
const grow=edit(driver,fixed,{height:800},true,false);
assert.ok(grow.c===fixed.c&&grow.f>fixed.f);
verify(driver,fixed,grow);
assert.equal(edit(driver,fixed,{height:800},false,false).f,fixed.f);
assert.equal(edit(driver,fixed,{w:50},true,true).w,281);
assert.equal(edit(driver,fixed,{w:50},true,false).w,50);
const p={...driver,ortho27:true,nosov26:fixed},q={...p,diam:380,driverDepth:195,cut:350,sd:810};
assert.equal(replacement(p,{...q,ortho27:false}),false);
assert.equal(replacement(p,{...p,fs:44}),false);
assert.equal(replacement(p,q),true);
verify(q,fixed,q.nosov26);
let n=0;
for(const D of [100,125,162,200,254,265,300,316,380,450])
for(const piston of [.35,.5,.62])for(const basket of [.35,.58,.77])
for(const angle of [5,10,18.1,23.5,30])for(const t of [5,8,16,30]){
 const d={diam:D,cut:.86*D,driverDepth:basket*D,sd:piston*D*D/100,flange:6};
 const a={...small,angle,t},p=fit(d,a);
 verify(d,a,p);
 assert.ok(p.height<4*p.w);
 n++;
}
console.log('PASS ORTHO mounting and passage checks, volume within 1e-8 L,',n,'synthetic geometries');
