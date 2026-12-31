"""Independent SI check of actual saved R45 sealed pair projects."""
from math import pi,sqrt,hypot,cos,sin,log10,degrees
from cmath import exp,phase
from pathlib import Path
import csv,json,sys
assert __debug__
folder=Path(sys.argv[1])
rho,c,S=1.204,343,.033
ws=2*pi*36
M=rho*c*c*S*S/(.038*ws*ws)
B=sqrt(M*ws*3.4/.46)
def disk(dx,dy,z):
    # Independent equal-area radial integration (Gauss in radius).
    terms=[]
    for j in range(10):
        x=cos(pi*(j+.75)/10.5)
        for _ in range(10):
            a,b=1,x
            for n in range(2,11):a,b=b,((2*n-1)*x*b-(n-1)*a)/n
            grad=10*(a-x*b)/(1-x*x)
            x-=b/grad
        r=(1+x)/2
        R=r*sqrt(S/pi)
        for k in range(48):
            d=hypot(dx+R*cos(k*pi/24),dy+R*sin(k*pi/24),z)
            terms.append((2*r/(48*(1-x*x)*grad**2*d),-1j*(d-1)/c))
    return lambda w:sum(a*exp(w*b) for a,b in terms)
for wire in ['parallel','series']:
    file=folder/('Car-'+wire)
    q=json.loads(file.with_suffix('.json').read_bytes())['params']
    assert q['isobaric']==wire and q['shape29']['kind']=='wedge' and not q['vent']
    assert [q[k] for k in ('x','y','w','h','t','driverDepth','disp','cut','flange','isoGap','angle','dist','volts')]==[231,171,490,360,18,145,2.5,228,6,40,0,1,1]
    slope=(338-202.8)/324
    mid=q['d']-180*slope-18*hypot(1,slope)-18
    assert abs(mid-270.4)<1e-8
    V=.454*.324*mid/1000-.0025
    field=disk(-.014,-.009,.948)
    rows=list(csv.reader(file.with_suffix('.csv').read_text(encoding='utf-8-sig').splitlines(),delimiter=';'))[1:]
    assert len(rows)==513
    worst=[0]*7
    for i,row in enumerate(rows):
        f,_,spl,z,x,u,heat,ph,_,theta=[float(v.replace(',','.')) for v in row]
        # CSV rounds only its display. Solve the exact logarithmic grid.
        exact=10*100**(i/512)
        assert abs(f-exact)<5.1e-7
        f=exact
        w=2*pi*f
        mech=2*M*(ws/5+1j*(w-ws*ws/w))+rho*c*c*S*S/(1j*w*V)
        winding=3.4+1j*w*.00055+2*B*B/mech
        Z=winding*(2 if wire=='series' else .5)
        I=(.5 if wire=='series' else 1)/winding
        speed=2*I*B/mech
        P=1j*rho*f*S*speed*field(w)
        errors=[abs(z-abs(Z)),abs(theta-degrees(phase(Z))),abs(x-1000*sqrt(2)*abs(speed)/w),abs(heat-6.8*abs(I)**2),abs(u),abs(spl-20*log10(abs(P)/2e-5)),abs((ph-degrees(phase(P))+180)%360-180)]
        assert max(errors)<5.1e-7,(f,errors)
        worst=list(map(max,worst,errors))
    print('PASS',wire,V*1000,36*sqrt(1+.019/V),len(rows),worst)
