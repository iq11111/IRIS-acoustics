"""Verify the four original HTML products in memory with the normal offline builder."""
# SPDX-License-Identifier: AGPL-3.0-only
from hashlib import sha256
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]


def verify():
    sys.path.insert(0, str(ROOT/'tools'))
    from build import assemble
    pins = json.loads((ROOT/'tools/q1/pins.json').read_bytes())
    names = ('Full', 'Car', 'Home', 'Compact')
    if pins['schema'] != 'iris.q1.pins/1' or set(pins['products']) != set(names):
        raise ValueError('Q1 needs the four pinned product names')
    files = {}
    for product in names:
        (name, data), = assemble(product=product).items()
        actual = dict(path=name, bytes=len(data), sha256=sha256(data).hexdigest())
        if actual != pins['products'][product]:
            raise ValueError(f'{product} differs from the accepted parent: {actual}')
        files[product] = actual
    return dict(ok=True, parent=pins['parent'], products=files)


if __name__ == '__main__':
    print(json.dumps(verify(), indent=2))
