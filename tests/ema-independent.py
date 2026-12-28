"""Independent nodal reference, SI, RMS exp(+jωt). No IRIS modules in this solver."""
from __future__ import annotations
import sys, math, cmath, subprocess, json, collections, functools
from pathlib import Path
import numpy as np

root=Path(__file__).resolve().parents[1]
RULES=json.loads((root/'tests/ema-acceptance.json').read_text())['comparison']['SI']
PI=math.pi
maxima, counts, worst={},collections.Counter(),{}
def near(kind,found,want,where):
    if isinstance(found,list):found=complex(*found)
    a,b=RULES[kind]
    d=abs(found-want) if kind!='rad' else abs(math.remainder(found-want,math.tau))
    if not math.isfinite(d) or d>a+b*max(abs(found),abs(want)):
        raise AssertionError((where,kind,found,want,d,a,b))
    if maxima.get(kind,-1)<d:
        maxima[kind]=float(d)
        worst[kind]=where
    counts[kind]+=1

@functools.lru_cache(maxsize=600)
def radiator(W,H,D,z,x,y,S,d,a,c,frequencies):
    """Gauss-Legendre in radius, equally spaced angle over the complete circle."""
    mic=np.array([W/2+d*math.sin(a),H/2,-d*math.cos(a)])
    centre,first,second={
        'front':((x,y,0),0,1),'back':((x,y,D),0,1),
        'left':((0,y,x),2,1),'right':((W,y,x),2,1),
        'top':((x,0,y),0,2),'bottom':((x,H,y),0,2)}[z]
    r,weight=np.polynomial.legendre.leggauss(18)
    t=math.tau*np.arange(64)/64
    det=(r+1)*.5*weight
    radii=math.sqrt(S/PI)*(1+r[:,None])/2
    coords=np.zeros((len(r),len(t),3))
    coords[:,:,first]=radii*np.cos(t)
    coords[:,:,second]=radii*np.sin(t)
    ranges=np.linalg.norm(coords+np.array(centre)-mic,axis=-1)
    return np.array([np.sum(det[:,None]*np.exp(-2j*PI*f*(ranges-d)/c)/ranges)/len(t)
                     for f in frequencies])

def components(g):
    dim=g['box']['geometry']
    D=g['models'][0]['ts']
    size=dim['outer_m']
    c,rho=g['air']['c_m_s'],g['air']['rho_kg_m3']
    n=len(g['heads'])
    S=D['sd_m2']
    K=rho*c*c
    mass=K*S*S/D['vas_m3']/(math.tau*D['fs_Hz'])**2
    compliance=1/(mass*(math.tau*D['fs_Hz'])**2)
    B=math.sqrt(mass*math.tau*D['fs_Hz']*D['re_ohm']/D['qes'])
    R=mass*math.tau*D['fs_Hz']/D['qms']
    t=dim['wall_m']
    slabs=dim['lining']
    l=g['box']['losses']
    gross=math.prod(y-2*t for y in size)
    gas=gross-dim['ribs_m3']-dim['brace_m3']-n*dim['driver_m3']
    void=0
    for s in slabs:
        v=s['area_m2']*s['thickness_m']
        gas-=v*(1-s['porosity'])
        void+=v*s['porosity']
    ql,qa=l['ql'],l['qa']
    duct=g['ducts'][0]['port'] if g['ducts'] else None
    if duct:
        diameter,L=duct['bore_m'],duct['length_m']
        ratio=1+2*duct['wall_m']/diameter
        A=PI*(diameter/2)**2
        gas-=A*ratio**2*(L-t)
        mu=duct['dynamicViscosity_Pa_s']
        M0=rho*(L+diameter*duct['end_over_d'])/A
        depth=size[(0 if duct['face'] in ('left','right')
             else 1 if duct['face'] in ('top','bottom') else 2)]
        h=depth-t-L
        if abs(h)<1e-11 or duct['closure']=='plugged':duct=None
    V=gas*l['gamma']
    Cab=V/K
    leak,absorb,damping=0.,0.,0.
    fc=fb=None
    pipe=None
    if duct:
        J=[(math.log(ratio)/math.tau,2),(1/(8*PI),1)]
        clearance=diameter/4
        eff=M0+rho*sum(x[0] for x in J)*max(0,1/h-1/clearance)
        fb=1/(math.tau*math.sqrt(eff*Cab))
        if ql is not None:leak=math.tau*fb*Cab/ql
        if qa is not None:absorb=1/(math.tau*fb*Cab*qa)
        def pipe(w):
            z=1j*w*M0
            if duct['wallFriction']:
                z+=math.sqrt(2*rho*mu*w)*L/(PI*(diameter/2)**3)
            if h<clearance:
                for geom,coef in J:
                    def slit(gap):
                        u=(1+1j)*gap/coef*math.sqrt(rho*w/(2*mu))
                        return (1j*w*rho*geom/gap)/(1-cmath.tanh(u)/u)
                    z+=slit(h)-slit(clearance)
            return z
    else:
        fc=math.sqrt((1/compliance+n*S*S/Cab)/mass)/math.tau
        damping=math.tau*fc*mass*sum(1/q for q in (qa,ql) if q is not None)
    def back(w):
        air=1j*w*(V-void)/K
        for layer in slabs:
            sigma=layer['resistivity_Pa_s_m2']
            u=1j*w*layer['porosity']/K
            z=cmath.sqrt(u*sigma-(w/c)**2)
            air+=layer['area_m2']*u*cmath.tanh(z*layer['thickness_m'])/z
        return air,leak,absorb
    def ze(w):
        return D['re_ohm']+1j*w*D['le_H']+sum(1/(1/b['r_ohm']+1/(1j*w*b['l_H'])) for b in D['blocked_RL'] or [])
    def zm(w):return R+damping+1j*(w*mass-1/(w*compliance))
    return dict(B=B,S=S,R=R,M=mass,C=compliance,Zc=ze,Zm=zm,back=back,pipe=pipe,fb=fb,fc=fc,V=V,gas=gas,
                rho=rho,c=c,Cab=Cab,G=leak,Ra=absorb)

def solve(g,ref,f):
    """MNA with both rails, n winding currents, n velocities, rear
    pressure, source current, cavity flow and a separate outlet branch.
    The wiring is stamped directly from named electrical nodes.
    """
    B,S=ref['B'],ref['S']
    w=math.tau*f
    zc=ref['Zc'](w)
    zm=ref['Zm'](w)
    y,G,Ra=ref['back'](w)
    src=g['source']
    hp,lp=src['hp_Hz'],src['lp_Hz']
    drive=cmath.rect(src['voltage_Vrms'],src['phase_rad'])
    if hp:drive/=1-1j*math.sqrt(2)*hp/f-(hp/f)**2
    if lp:drive/=1+1j*math.sqrt(2)*f/lp-(f/lp)**2
    rail=src['positive']
    ground=src['negative']
    ids=[x['id'] for x in g['nodes'] if x['domain']=='electrical' and x['id']!=ground]
    n=len(g['heads'])
    I=len(ids);V=I+n;R=V+n;A=R+1;U=A+1;F=U+1
    a=np.zeros((F+1,F+1),complex)
    rhs=np.zeros(F+1,complex)
    for j,t in enumerate(g['heads']):
        for node,sgn in [(t['positive'],1),(t['negative'],-1)]:
            if node==ground:continue
            k=ids.index(node)
            a[k,I+j]+=sgn
            a[I+j,k]+=sgn
        a[I+j,I+j]=-zc
        a[I+j,V+j]=-B*t['polarity']
        a[V+j,V+j]=zm
        a[V+j,I+j]=-B*t['polarity']
        a[V+j,R]=-S
        a[R,V+j]=S
    a[R,R]=G
    a[R,U]=a[R,F]=1
    a[U,U]=Ra+1/y;a[U,R]=-1
    a[F,F]=1
    if ref['pipe']:
        a[F,F]=ref['pipe'](w)
        a[F,R]=-1
    a[ids.index(rail),A]=-1
    a[A,A]=src['rs_ohm']
    a[A,ids.index(rail)]=1
    rhs[A]=drive
    x=np.linalg.solve(a,rhs)
    def u(node):return 0 if node==ground else x[ids.index(node)]
    voltage=np.array([u(h['positive'])-u(h['negative']) for h in g['heads']])
    return x[A],x[I:V],x[V:R],voltage,u(rail),x[R],x[F],drive

def observers(g,ref):
    def at(m,size):
        return radiator(*g['box']['geometry']['outer_m'],m['face'],m['x_m'],m['y_m'],size,
                         g['listener']['distance_m'],g['listener']['angle_rad'],ref['c'],tuple(g['frequencies_Hz']))
    disks=np.array([at(h['mount'],ref['S']) for h in g['heads']])
    vent=np.zeros(disks.shape[1],complex)
    if ref['pipe']:
        port=g['ducts'][0]['port']
        vent=at(port,PI*(port['bore_m']/2)**2)
    return disks,vent

def check(record):
    case,g,out=record['key'],record['g'],record['result']
    ref=components(g)
    near('m3',out['volume']['net_m3'],ref['gas'],case+' V')
    near('m3',out['volume']['effective_m3'],ref['V'],case+' Veff')
    if ref['fb']:near('Hz',out['alignment']['fb_Hz'],ref['fb'],case+' Fb')
    if ref['fc']:near('Hz',(out.get('commonModeEstimate') or out['alignment'])['fc_Hz'],ref['fc'],case+' Fc')
    disks,vent=observers(g,ref)
    freq=g['frequencies_Hz']
    phases=[]
    n=len(g['heads'])
    assert len(out['rows'])==len(freq)
    k=out['wiring']['series']
    b=out['wiring']['parallel']
    assert k*b==n and all(len(ids)==k for ids in out['wiring']['paths'])
    x0=g['source']
    src0=cmath.rect(x0['voltage_Vrms'],x0['phase_rad'])
    total_re=g['models'][0]['ts']['re_ohm']*k/b+x0['rs_ohm']
    shelf=ref['rho']*ref['S']*k*ref['B']/(math.tau*ref['M']*g['listener']['distance_m']*total_re)
    near('Pa',out['reference']['pressurePerVolt_Pa_V'],shelf,case+' reference')
    for m,f in enumerate(freq):
        value=out['rows'][m]
        I,amps,vel,volts,term,P,Up,src=solve(g,ref,f)
        mark=case+' @ '+str(f)
        near('ohm',value['impedance_ohm'],term/I,mark)
        near('V',value['terminalVoltage_V'],term,mark)
        near('V',value['sourceVoltage_V'],src,mark)
        near('Pa',value['rearPressure_Pa'],P,mark)
        near('A',value['current_A'],I,mark)
        near('rad',value['impedancePhase_rad'],cmath.phase(term/I),mark)
        near('rad',value['currentPhase_rad'],cmath.phase(I),mark)
        near('W',value['sourceReactive_var'],(src*I.conjugate()).imag,mark)
        near('W',value['sourceApparent_VA'],abs(src)*abs(I),mark)
        near('W',value['terminalReactive_var'],(term*I.conjugate()).imag,mark)
        near('W',value['terminalApparent_VA'],abs(term)*abs(I),mark)
        near('W',value['seriesLoss_W'],x0['rs_ohm']*abs(I)**2,mark)
        near('m3_s',value['volumeFlow_m3_s'],sum(vel)*ref['S'],mark)
        near('m',value['peakMax_m'],max(abs(vel))*math.sqrt(2)/(math.tau*f),mark)
        near('W',value['sourceActive_W'],(src*I.conjugate()).real,mark)
        near('W',value['terminalActive_W'],(term*I.conjugate()).real,mark)
        near('W',value['energy']['residual_W'],0,mark)
        near('W',value['energy']['leak_W'],ref['G']*abs(P)**2,mark)
        near('W',value['energy']['shunt_W'],(P*Up.conjugate()).real,mark)
        if ref['pipe']:near('m3_s',value['portFlow_m3_s'],Up,mark)
        C=1j*ref['rho']*f
        total=0j
        R=g['models'][0]['ts']['re_ohm']
        for i,hd in enumerate(value['heads']):
            here=mark+' '+hd['id']
            near('A',hd['current_A'],amps[i],here)
            near('V',hd['voltage_V'],volts[i],here)
            near('rad',hd['currentPhase_rad'],cmath.phase(amps[i]),here)
            if abs(volts[i])>1e-11:near('rad',hd['voltagePhase_rad'],cmath.phase(volts[i]),here)
            near('W',hd['suspension_W'],ref['R']*abs(vel[i])**2,here)
            near('W',hd['blocked_W'],abs(amps[i])**2*(ref['Zc'](math.tau*f).real-R),here)
            near('m3_s',hd['volumeFlow_m3_s'],vel[i]*ref['S'],here)
            near('m_s',hd['velocity_m_s'],vel[i],here)
            X=vel[i]/(2j*PI*f)
            if abs(X)>1e-14:near('rad',hd['displacementPhase_rad'],cmath.phase(X),here)
            near('m',hd['displacement_m'],X,here)
            near('m',hd['displacementRms_m'],abs(X),here)
            near('m',hd['displacementPeak_m'],abs(X)*math.sqrt(2),here)
            near('W',hd['coilReLoss_W'],abs(amps[i])**2*R,here)
            near('W',hd['terminalActive_W'],(volts[i]*amps[i].conjugate()).real,here)
            near('W',hd['terminalReactive_var'],(volts[i]*amps[i].conjugate()).imag,here)
            pressure=C*ref['S']*vel[i]*disks[i,m]
            near('Pa',hd['pressure_Pa'],pressure,here)
            if abs(pressure)>1e-11:near('rad',hd['pressurePhase_rad'],cmath.phase(pressure),here)
            total+=pressure
        near('Pa',value['conePressure_Pa'],total,mark)
        leak=C*ref['G']*P*disks[:,m].mean()
        near('Pa',value['leakPressure_Pa'],leak,mark)
        if ref['pipe']:near('Pa',value['portPressure_Pa'],C*vent[m]*Up,mark)
        total+=leak+C*vent[m]*Up
        near('Pa',value['pressure_Pa'],total,mark)
        near('Pa',value['pressurePerVolt_Pa_V'],total/src0,mark)
        if abs(total)>1e-11:
            near('rad',value['transferPhase_rad'],cmath.phase(total/src0),mark)
            near('dB',value['relative_dB'],20*math.log10(abs(total/src0)/shelf),mark)
            near('rad',value['pressurePhase_rad'],cmath.phase(total),mark)
            near('dB',value['spl_dB'],20*math.log10(abs(total)/2e-5),mark)
        phases.append(cmath.phase(total) if abs(total)>1e-11 else float('nan'))
    if np.isfinite(phases).all():
        delay=-np.gradient(np.unwrap(phases),np.array(freq)*math.tau,edge_order=2)
        for a,b in zip(out['rows'],delay,strict=True):near('s',a['delay_s'],b,case+' '+str(a['frequency_Hz']))
    return len(freq),n

def main():
    if not __debug__:raise RuntimeError('Use assertions')
    p=subprocess.Popen(['node','tests/ema-cases.cjs',*sys.argv[1:]],cwd=root,stdout=subprocess.PIPE,text=True)
    total=points=heads=0
    kinds=collections.Counter()
    try:
        for line in p.stdout:
            record=json.loads(line)
            a,n=check(record)
            total+=1;points+=a;heads+=a*n
            kinds[record['key'].split('-')[-1]]+=1
        assert p.wait()==0
    finally:
        if p.poll() is None:
            p.terminate();p.wait()
    assert len(kinds)==(len(sys.argv)-1 or 6) and min(kinds.values())==54
    print(json.dumps(dict(passed=True,models=total,points=points,driver_samples=heads,by_mode=kinds,
        assertions=sum(counts.values()),counts=counts,max_abs=maxima,where=worst),indent=2))
if __name__=='__main__':main()
