"""Static selection of reviewed products. No downloaded plug-ins or runtime loader."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AUTHOR_SUPPORT_URL = "https://www.donationalerts.com/r/mikhalych_4130"
FEATURES = {"Full": {"room", "car"}, "Car": {"car"}, "Home": {"room"}}
# Native 3A Compact has a separate transitive CJS graph in editions.py.
# These are the roots for the three desktop editors. The trunk planner has
# its own worker with duplicate *uses* of the shared maze and line sources.
TRUNK = ("src/core/line-worker.01.inc.js", "src/core/line-worker.06.inc.js")
SHARED_ROOM_PATHS = {"src/room/environment.01.inc.js", "src/room/profile.02.inc.js"}
CAR = {"src/ui/application.01.inc.js", "src/ui/door-fit.inc.js", "src/ui/selection.inc.js",
       *("src/ui/session.%02d.inc.js" % i for i in range(1, 6))}
ROOM = {"src/modules/axial.cjs"}
REGION = re.compile(rb"/\*@iris:([a-z]+)\*/")
TOKEN = {"Full": "IRIS Full", "Home": "Домашняя акустика", "Car": "Автозвук"}
FILES = {"Full": "IRIS-@IRIS_VERSION@.html", "Home": "IRIS-Home.html",
         "Car": "IRIS-Car.html", "Compact": "IRIS-Compact.html"}


def sources(order, product):
    features = FEATURES[product]
    if any(order.count(path) != 1 for path in TRUNK) or not (CAR | ROOM) <= set(order):
        raise ValueError("Incomplete feature roots")
    plan = []
    in_worker = False
    for name in order:
        if name == TRUNK[0]:
            in_worker = True
        room = name in ROOM or (name.startswith("src/room/") and name not in SHARED_ROOM_PATHS)
        auto = name in CAR or in_worker
        if not ((room and "room" not in features) or (auto and "car" not in features)):
            plan.append(name)
        if name == TRUNK[1]:
            if not in_worker:
                raise ValueError("Worker order")
            in_worker = False
    if in_worker or plan.count("src/core/line.01.inc.js") != (3 if 'car' in features else 2):
        raise ValueError("Broken line source graph")
    return plan


def regions(data, product):
    """A closed set of compile-time regions in mixed legacy host fragments."""
    if b"/*@iris:" not in data:
        return data
    keep = FEATURES[product]
    chunks, start, enabled = [], 0, None
    for token in REGION.finditer(data):
        key = token.group(1).decode("ascii")
        if enabled is not False:
            chunks.append(data[start:token.start()])
        start = token.end()
        if key == "end" and enabled is not None:
            enabled = None
        elif key in ("car", "room") and enabled is None:
            enabled = key in keep
        else:
            raise ValueError("Unbalanced/unknown region " + key)
    chunks.append(data[start:])
    result = b"".join(chunks)
    if enabled is not None or b"/*@iris:" in result:
        raise ValueError("Unclosed feature boundary")
    return result


LOCALE_JS = 'src/ui/locale28.inc.js'
LOCALE_DATA = 'src/ui/locale28.json'


def pack_data(raw):
    # Embed as a quoted JSON string. No pack can terminate the script element.
    json.loads(raw)
    literal = json.dumps(raw.decode("utf-8")).replace("<", "\\u003c")
    return ("\nconst Locales28=createLocales28(" + literal + ");\n").encode()


def locale_files():
    source, data = ROOT/LOCALE_JS, ROOT/LOCALE_DATA
    if any(p.resolve() != p for p in (source, data)):
        raise ValueError("Unexpected locale dependency")
    js = source.read_text(encoding='utf-8')
    if re.search(r"\b(?:require|import|eval|Function|fetch)\s*\(|</script", js, re.I):
        raise ValueError("Unexpected dynamic code in locale registry")
    return {LOCALE_JS: js, LOCALE_DATA: pack_data(data.read_bytes()).decode()}


def render(name, data, product, version):
    if name == LOCALE_JS:
        return b"<script>\n" + data
    if name == LOCALE_DATA:
        return pack_data(data) + b"</script>\n"
    result = regions(data, product)
    result = (result.replace(b"@IRIS_EDITION@", product.encode())
              .replace(b"@IRIS_SUPPORT_URL@", AUTHOR_SUPPORT_URL.encode("ascii"))
              .replace(b"@IRIS_PRODUCT@", TOKEN[product].encode())
              .replace(b"@IRIS_FILENAME@", FILES[product].encode().replace(b"@IRIS_VERSION@", version)))
    return result
