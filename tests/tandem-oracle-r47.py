# SPDX-License-Identifier: AGPL-3.0-only
"""Independent elimination of the electrical currents, two mechanical DOF.
1 Vrms, exterior phase referred to propagation over 1 m. Python stdlib."""
from pathlib import Path
from math import pi, sqrt, log10, isclose
from cmath import phase
import sys,json

assert __debug__
rho,c,sd,re=1.204,343,.026,3.4
ws=2*pi*36
M=rho*c*c*sd**2/(.038*ws**2)
BL=sqrt(ws*M*re/.46)
def check(folder,edition,wiring):
    key=edition+'-'+wiring
    study=json.loads((folder/(key+'.json')).read_bytes())
    report=json.loads((folder/(key+'-si.json')).read_bytes())
    a=study['design']
    assert a==dict(wiring=wiring,wall_mm=18,bore_mm=300,length_mm=160,clear_mm=10,
                   projection_mm=8,link_L=9.558,rear_L=45.221)
    net=report['network']
    assert net['connection']==wiring and net['geometry']['layout']=='tandem'
    assert [h['polarity'] for h in net['heads']]==[1,1]
    assert len(report['rows'])==129
    worst={}
    def near(label,x,y):
        if isinstance(x,list):x=complex(*x)
        residual=abs(x-y)/max(1,abs(y))
        assert residual<1e-10,(label,i,x,y,residual)
        worst[label]=max(worst.get(label,0),residual)
    for i,row in enumerate(report['rows']):
        f=10*20**(i/128)
        assert isclose(f,row['frequency_Hz'],rel_tol=1e-13) and row['withinCompactLimit']
        jw=2j*pi*f
        Z=re+jw*.00055
        mechanical=M*(ws/5+jw+ws*ws/jw)
        rear=rho*c*c/(jw*.045221)
        link=rho*c*c/(jw*.009558)
        # Parallel: diagonal back EMF. Series: both coils see the sum.
        series=wiring=='series'
        K=BL**2/(Z*(2 if series else 1))
        D=mechanical+link*sd**2+K
        A=D+rear*sd**2
        B=-link*sd**2+(K if series else 0)
        drive=K/BL
        v1=drive*(D-B)/(A*D-B*B)
        v2=drive*(A-B)/(A*D-B*B)
        I=(1-BL*(v1+v2))/(2*Z) if series else (2-BL*(v1+v2))/Z
        p=1j*rho*f*sd*v2
        assert [h['id'] for h in row['radiation']]==['h2']
        near('Z',row['impedance_ohm'],1/I)
        near('argZ',row['impedancePhase_rad'],phase(1/I))
        for h,v in zip(row['heads'],[v1,v2]):
            near(h['id']+'Xmm',[x*1000 for x in h['displacement_m']],1000*v/jw)
            near(h['id']+'Peakmm',1000*h['displacementPeak_m'],sqrt(2)*1000*abs(v/jw))
        near('rearPa',row['chambers'][0]['pressure_Pa'],-sd*v1*rear)
        near('linkPa',row['chambers'][1]['pressure_Pa'],sd*(v1-v2)*link)
        near('outsidePa',row['pressure_Pa'],p)
        near('SPL',row['spl_dB'],20*log10(abs(p)/2e-5))
        near('phase',row['pressurePhase_rad'],phase(p))
    print(key,len(report['rows'])*len(worst),'max |delta| / max(1, |reference|)',max(worst.values()))
for edition in sys.argv[2:] or ['Car','Full','Home']:
    for wire in ['series','parallel']:check(Path(sys.argv[1]),edition,wire)
