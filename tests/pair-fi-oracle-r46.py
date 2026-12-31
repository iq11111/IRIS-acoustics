# SPDX-License-Identifier: AGPL-3.0-only
"""Independent two identical coils, one piston and a front tube, SI."""
from math import pi, sin, cos, hypot, sqrt, degrees, log10
from cmath import exp, phase
from pathlib import Path
import sys, csv, json

assert __debug__
ui, waves = map(Path,sys.argv[1:3])
rho,c,sd,fs,re=1.204,343,.033,36,3.4
ws=2*pi*fs
mass=rho*c*c*sd**2/(.038*ws**2)
bl=sqrt(mass*ws*re/.46)
A=pi*.035**2
def disk(px,py,R,depth):
    # Two parallel disks in the same world. Listener at (0,0,-1).
    points=[]
    n=10
    for i in range(n):
        x=cos(pi*(i+.75)/(n+.5))
        for _ in range(10):
            a,b=1,x
            for j in range(2,n+1):
                a,b=b,((2*j-1)*x*b-(j-1)*a)/j
            grad=n*(a-x*b)/(1-x*x)
            x-=b/grad
        r=(1+x)/2
        weight=2*r/((1-x*x)*grad**2)/48
        for k in range(48):
            u=r*cos(k*pi/24)
            v=r*sin(k*pi/24)
            path=hypot(px-.310+R*u,py-.180+R*v,1-depth)
            points.append((weight/path,-1j*(path-1)/c))
    return lambda w:sum(g*exp(t*w) for g,t in points)

def solve(name):
    q=json.loads((ui/(name+'.json')).read_bytes())['params']
    rows=list(csv.reader((ui/(name+'.csv')).read_text(encoding='utf-8-sig').splitlines(),delimiter=';'))[1:]
    assert [q[k] for k in ['w','h','t','driverDepth','isoGap','x','y','angle','dist','pd','volts','ql','end']]==[620,360,18,145,40,201,171,0,1,70,1,7,.732]
    assert q['portFriction'] and q['vent'] and q['shape29']['kind']=='wedge'
    length=q['pl']/1000
    a=q['shape29']['a']/100
    k=.338*(1-a)/.324
    assert abs(q['d']/1000-.356-.018*(hypot(1,k)+k))<1e-10
    V=.584*.324*.338*(1+a)/2-.0025-pi*.038**2*(length-.018)
    C=V/(rho*c*c)
    M=rho*(length+.732*.070)/A
    wb=1/sqrt(M*C)
    G=wb*C/7
    wire=q['isobaric']
    src=json.loads((waves/(name+'.json')).read_bytes())
    assert len(src)==len(rows)==513
    head=disk(.201,.171,sqrt(sd/pi),.052)
    tube=disk(q['px']/1000,q['py']/1000,.035,0)
    worst=[0.]*10
    for i,row in enumerate(rows):
        hz,db,spl,z,x,u,power,ang,gd,theta,rp=[float(t.replace(',','.')) for t in row]
        f=10*100**(i/512)
        assert abs(f-hz)<5.1e-7 and abs(src[i][0]-f)<1e-9
        w=2*pi*f
        R=sqrt(rho*1.81e-5*w/2)*2*pi*.035*length/A**2
        yp=1/(R+1j*w*M)
        zb=1/(G+yp+1j*w*C)
        # Rigid pair, restoring force of the box shared by two motors.
        mech=mass*(ws/5+1j*(w-ws**2/w))+.5*zb*sd**2
        coil=re+1j*w*.00055+bl**2/mech
        series=wire=='series'
        Ze=coil*(2 if series else .5)
        current=(.5 if series else 1)/coil
        speed=bl*current/mech
        pressure=speed*sd*zb
        U=-pressure*yp
        ph=1j*rho*f*(speed*sd-G*pressure)*head(w)
        pp=1j*rho*f*U*tube(w)
        P=ph+pp
        err=[abs(z-abs(Ze)),abs(theta-degrees(phase(Ze))),abs(x-1000*sqrt(2)*abs(speed)/w),
             abs(u-sqrt(2)*abs(U)/A),abs(power-2*re*abs(current)**2),abs(rp-R),
             abs(spl-20*log10(abs(P)/2e-5)),abs((ang-degrees(phase(P))+180)%360-180)]
        err.extend(abs(p-complex(*data)) for p,data in zip([ph,pp],src[i][1]))
        assert all(e<=tol for e,tol in zip(err,[5.1e-7]*8+[1e-9]*2)),(i,err)
        worst=[max(e,v) for e,v in zip(err,worst)]
    print(name,'Vb L',V*1000,'Fb Hz',wb/(2*pi),'max residuals',worst)
print('Z, argZ, X, air, copper, Rp, SPL, phase, head Pa, port Pa')
for name in sys.argv[3:] or sorted(p.stem for p in ui.glob('*.csv')):
    solve(name)
