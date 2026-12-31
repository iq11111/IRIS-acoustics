"""Optional audit of the published structure. Production validation is JS only."""
# SPDX-License-Identifier: AGPL-3.0-only
import json
from copy import deepcopy
from pathlib import Path
from subprocess import check_output
from jsonschema import Draft202012Validator

root=Path(__file__).resolve().parents[1]
rule=json.loads((root/"contracts/chambers-si.schema.json").read_bytes())
Draft202012Validator.check_schema(rule)
validator=Draft202012Validator(rule)
fixtures=json.loads(check_output(["node","-e",
    "const m=require('./tests/chamber-fixtures.cjs');console.log(JSON.stringify([...m.small(),...m.bands(),...m.pairs()]))"
    ],cwd=root))
pr_cases=json.loads(check_output(["node","-e",
    "const p=require('./tests/passive-fixtures.cjs'); console.log(JSON.stringify([...p.smoke(),...p.matrix()]))"
    ],cwd=root))
fixtures+=pr_cases
for case in fixtures:
    validator.validate(case["input"])
if not __debug__:
    raise RuntimeError("Assertions are required")
a,b,c,d=[m["input"] for m in fixtures[:4]]
bad=[]
slot=deepcopy(a)
slot['ducts'][0]['geometry']=dict(kind='face-slot',width_m=.08,height_m=.045,length_m=.18,end_over_d=.732)
validator.validate(slot)
for bad_key in ['width_m','height_m','length_m']:
    y=deepcopy(slot)
    y['ducts'][0]['geometry'][bad_key]=0
    bad.append(y)
y=deepcopy(b)
y['ducts'][0]=slot['ducts'][0]
validator.validate(y)
y['ducts'][1]['geometry']=deepcopy(slot['ducts'][0]['geometry'])
validator.validate(y)
y['ducts'].reverse()
validator.validate(y)
y['ducts'][0]['from']='front'
bad.append(y)
y=deepcopy(c)
y['ducts'][0]=slot['ducts'][0]
bad.append(y)
for item,key,value in [(a,"schema","v29"),(a,"heads",[]),(b,"ducts",a["ducts"]),
                       (c,"ducts",b["ducts"]),(d,"connection","single"),
                       (d,"heads",a["heads"]),(b,"listener",{}),(d,"version",2)]:
    x=deepcopy(item)
    x[key]=value
    bad.append(x)
pr=pr_cases[0]["input"]
for path,value in [(("heads",0,"positive"),"front"),(("radiator","to"),"rear"),
                   (("radiator","id"),"front"),(("heads",0,"id"),"link"),
                   (("radiator","bl_N_A"),4),(("radiator","addedMass_kg"),-1),
                   (("geometry","kind"),"split-rect"),(("geometry","active","face"),"wrong"),
                   (("connection",),"series"),(("ducts",),a["ducts"])]:
    x=deepcopy(pr)
    slot=x
    for k in path[:-1]:
        slot=slot[k]
    slot[path[-1]]=value
    bad.append(x)
bad.append(dict(a,radiator=pr["radiator"]))
no_pr=deepcopy(pr)
del no_pr["radiator"]
bad.append(no_pr)
alt=deepcopy(a)
g=alt["geometry"]
g["cut_m"]=None
validator.validate(alt)
del g["cut_m"],g["frame_m"]
g["contour"]={"height_m":.24,"depth_m":.32,"cutArea_m2":.0473}
validator.validate(alt)
for item in bad:
    assert not validator.is_valid(item)
print("Draft 2020-12:",len(fixtures)+6,"valid,",len(bad),"invalid. Runtime checks additional physical invariants.")
