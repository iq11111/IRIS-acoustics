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
V=.784*.384*.338-.0025-pi*.038**2*.156
C=V/(rho*c*c)
M=rho*(.174+.732*.070)/A
wb=1/sqrt(M*C)
G=wb*C/7

def disk(side,px,py):
    # Integrate r dr dθ. In global coordinates the side radiator spans Y,Z,
    # the baffle opening spans X,Y. Use a common front reference of 1 m.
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
            if side:
                radius=sqrt(sd/pi)
                path=hypot(.462-1/sqrt(2),-.039+radius*u,.168+radius*v+1/sqrt(2))
            else:
                path=hypot(px-.410+1/sqrt(2)+.035*u,py-.210+.035*v,1/sqrt(2))
            points.append((weight/path,-1j*(path-1)/c))
    return lambda w:sum(g*exp(t*w) for g,t in points)

def solve(name,loss=True):
    q=json.loads((ui/(name+'.json')).read_bytes())['params']
    filename=name if loss else 'Car-lossless'
    rows=list(csv.reader((ui/(filename+'.csv')).read_text(encoding='utf-8-sig').splitlines(),delimiter=';'))[1:]
    a=q['driverWall29']
    sign=-1 if a=='left' else 1
    assert [q[k] for k in ['w','h','d','t','driverDepth','isoGap','x','y','angle','dist','pd','pl','volts','ql','end']]==[820,420,374,18,145,40,168,171,sign*45,1,70,174,1,7,.732]
    px,py=q['px'],q['py']
    assert (px,py)==((110,340) if name=='Car-offset' else (410,210))
    wire=q['isobaric']
    src=json.loads((waves/f'{a}-{wire}-{px}.json').read_bytes())
    assert len(src)==len(rows)==513
    head=disk(True,0,0)
    tube=disk(False,px/1000,py/1000)
    worst=[0.]*10
    for i,row in enumerate(rows):
        hz,db,spl,z,x,u,power,ang,gd,theta,rp=[float(t.replace(',','.')) for t in row]
        f=10*100**(i/512)
        assert abs(f-hz)<5.1e-7 and abs(src[i][0]-f)<1e-9
        w=2*pi*f
        R=sqrt(rho*1.81e-5*w/2)*2*pi*.035*.174/A**2 if loss else 0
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
        if loss:
            err.extend(abs(p-complex(*data)) for p,data in zip([ph,pp],src[i][1]))
        assert all(e<=tol for e,tol in zip(err,[5.1e-7]*8+[1e-9]*2)),(i,err)
        worst=[max(e,v) for e,v in zip(err,worst)]
    print(filename,worst)
print('Vb L',V*1000,'Fb Hz',wb/(2*pi),'max residuals Z, argZ, X, air, copper, Rp, SPL, phase, head Pa, port Pa')
for name in sys.argv[3:] or ['Car-parallel','Car-series','Full-parallel','Full-series','Car-offset']:
    solve(name)
    if name=='Car-parallel' and not sys.argv[3:]:solve(name,False)
