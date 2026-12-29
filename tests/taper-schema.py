"""Offline structural audit. JS performs geometry and numerical checks too."""
# SPDX-License-Identifier: AGPL-3.0-only
import json
from pathlib import Path
from subprocess import check_output
from jsonschema import Draft202012Validator

root=Path(__file__).resolve().parents[1]
schema=json.loads((root/'contracts/taper-si.schema.json').read_bytes())
Draft202012Validator.check_schema(schema)
v=Draft202012Validator(schema)
valid,blocked=json.loads(check_output(['node','-e',"""
  const f=require('./tests/taper-fixture.cjs');
  console.log(JSON.stringify([[...f.smoke(),...f.matrix()].map(x=>x.input),f.blocked().map(x=>x.input)]));
"""],cwd=root))
valid.extend(json.loads((root/'examples'/k).read_bytes()) for k in ['taper-flow.json','horn-front.json','qw-smooth.json'])
for q in valid:v.validate(q)
assert len(valid)==75 and len(blocked)==8
bad=[*blocked,dict(valid[0],boundary={'kind':'open'}),dict(valid[1],driver=valid[-1]['driver']),
     dict(valid[0],source={'kind':'flow','flow_m3_s':[0,0]}),dict(valid[-1],schema='iris.box-project'),
     dict(valid[-1],end={'kind':'baffled-disk','extension_m':.01}),
     dict(valid[-1],listener=dict(valid[-1]['listener'],quadrature='unknown')),
     dict(valid[-1],driver=dict(valid[-1]['driver'],blocked_RL=[dict(l_H=.001,r_ohm=.4)]))]
for q in bad:assert not v.is_valid(q)
print('PASS taper structural schema',len(valid),'accepted',len(bad),'rejected')
