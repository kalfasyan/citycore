"""Save a city's building footprints and heights, from Overture Maps' public files.

The site uses them twice: the "Buildings by height" map layer (js/buildings-layer.js) colours the
footprints, and the optional 3D view stands them up. Asking OpenStreetMap's Overpass servers live
for thousands of buildings is slow and fails when they are busy, so the footprints are saved with
the site instead, in cells of about 1 km, and each part loads only the cells it shows.

Overture's buildings theme holds OpenStreetMap's buildings (and others where OSM has none), with
`height` and `num_floors` where known. It has no live API: each month it publishes GeoParquet files
on AWS Open Data (no account, no key). This reads only the parts of those files that cover the box,
using the bounding-box statistics in each file.

    python3 -m venv .venv && .venv/bin/pip install pyarrow
    .venv/bin/python scripts/fetch-buildings.py --bounds $(node scripts/overture-gaps.mjs --bounds) --out data/buildings/<id>

Writes <out>/index.json and one <out>/<row>_<col>.json per cell that has buildings. Each building is
[height in decimetres or 0, floors or 0, class number, lat, lon, then the other corners as
differences], with coordinates in 1e-5 degrees (about a metre). Reading them back, and the height rule
(a measured height, else floors, else "not known"; 3D adds a typical height only so a block can stand
up), is lib/buildings.js.

Source: Overture Maps Foundation, buildings theme, s3://overturemaps-us-west-2/release/<release>/.
Licence: ODbL 1.0 (it contains OpenStreetMap data). Guide: https://docs.overturemaps.org/guides/buildings/
Part of the site, not only of the optional 3D view: removing the 3D view leaves it in place.
"""
import argparse
import json
import os
import re
import shutil
import struct
import sys
import time

BUCKET = 'overturemaps-us-west-2'
REGION = 'us-west-2'
CELL_LAT = 0.01   # about 1.1 km
CELL_LON = 0.015  # about 1 km at 50 degrees north
Q = 1e5           # coordinates kept to 1e-5 degrees
MIN_SIZE = 3e-5   # footprints smaller than about 3 m across are left out


def s3():
    from pyarrow import fs
    proxy = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
    return fs.S3FileSystem(anonymous=True, region=REGION, **({'proxy_options': proxy} if proxy else {}))


def latest_release(filesystem):
    from pyarrow import fs
    names = [i.base_name for i in filesystem.get_file_info(fs.FileSelector(f'{BUCKET}/release/'))]
    names = sorted(n for n in names if re.fullmatch(r'\d{4}-\d{2}-\d{2}\.\d+', n))
    if not names:
        sys.exit('no Overture release found in the bucket')
    return names[-1]


def outer_rings(wkb):
    """The outer ring of every polygon in a WKB Polygon or MultiPolygon, as [(lon, lat), ...]."""
    out = []

    def polygon(buf, at, le):
        fmt = '<' if le else '>'
        (nrings,) = struct.unpack_from(fmt + 'I', buf, at); at += 4
        rings = []
        for _ in range(nrings):
            (npts,) = struct.unpack_from(fmt + 'I', buf, at); at += 4
            pts = struct.unpack_from(fmt + 'd' * (2 * npts), buf, at); at += 16 * npts
            rings.append(list(zip(pts[0::2], pts[1::2])))
        return rings, at

    def geom(buf, at):
        le = buf[at] == 1; at += 1
        (kind,) = struct.unpack_from('<I' if le else '>I', buf, at); at += 4
        kind %= 1000  # ISO Z/M variants: the 2D part is the same
        if kind == 3:
            rings, at = polygon(buf, at, le)
            if rings:
                out.append(rings[0])
        elif kind == 6:
            (n,) = struct.unpack_from('<I' if le else '>I', buf, at); at += 4
            for _ in range(n):
                at = geom(buf, at)
        return at

    geom(bytes(wkb), 0)
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--bounds', nargs=4, type=float, metavar=('S', 'W', 'N', 'E'), required=True)
    ap.add_argument('--out', required=True, help='folder to write, data/buildings/<city id>')
    ap.add_argument('--release', help='an Overture release such as 2026-11-18.0 (default: the newest)')
    a = ap.parse_args()
    s, w, n, e = a.bounds
    if not (s < n and w < e) or (n - s) * (e - w) > 4:
        sys.exit('the box looks wrong: give south west north east, and keep it city-sized')

    import pyarrow.compute as pc
    import pyarrow.dataset as ds
    from pyarrow import fs

    filesystem = s3()
    release = a.release or latest_release(filesystem)
    base = f'{BUCKET}/release/{release}/theme=buildings/type=building/'
    files = [i.path for i in filesystem.get_file_info(fs.FileSelector(base)) if i.type == fs.FileType.File]
    if not files:
        sys.exit(f'no building files under s3://{base}')
    t0 = time.time()
    data = ds.dataset(files, filesystem=filesystem, format='parquet')
    box = (pc.field('bbox', 'xmin') <= e) & (pc.field('bbox', 'xmax') >= w) & (pc.field('bbox', 'ymin') <= n) & (pc.field('bbox', 'ymax') >= s)
    table = data.to_table(filter=box, columns=['geometry', 'height', 'num_floors', 'class', 'subtype', 'is_underground'])
    print(f'{table.num_rows} buildings in the box ({time.time() - t0:.0f} s, release {release})', file=sys.stderr)

    classes, cls_index = [], {}
    cells = {}
    kept = with_height = 0
    for r in table.to_pylist():
        if r.get('is_underground'):
            continue
        kind = r.get('class') or r.get('subtype') or 'yes'
        if kind not in cls_index:
            cls_index[kind] = len(classes); classes.append(kind)
        h = r.get('height'); fl = r.get('num_floors')
        h_dm = int(round(h * 10)) if h and 0 < h < 1000 else 0
        floors = int(fl) if fl and 0 < fl < 200 else 0
        for ring in outer_rings(r['geometry']):
            if len(ring) > 1 and ring[0] == ring[-1]:
                ring = ring[:-1]
            if len(ring) < 3:
                continue
            lons = [p[0] for p in ring]; lats = [p[1] for p in ring]
            if max(max(lons) - min(lons), max(lats) - min(lats)) < MIN_SIZE:
                continue
            clat = sum(lats) / len(lats); clon = sum(lons) / len(lons)
            if not (s <= clat <= n and w <= clon <= e):
                continue
            key = f'{int((clat - s) // CELL_LAT)}_{int((clon - w) // CELL_LON)}'
            pts = [(round(lat * Q), round(lon * Q)) for lon, lat in ring]
            flat = [h_dm, floors, cls_index[kind], pts[0][0], pts[0][1]]
            for (la0, lo0), (la1, lo1) in zip(pts, pts[1:]):
                flat += [la1 - la0, lo1 - lo0]
            cells.setdefault(key, []).append(flat)
            kept += 1
            with_height += 1 if (h_dm or floors) else 0

    if os.path.isdir(a.out):
        shutil.rmtree(a.out)  # cells that are now empty must not linger
    os.makedirs(a.out)
    for key, rows in cells.items():
        with open(os.path.join(a.out, f'{key}.json'), 'w') as f:
            json.dump({'v': 1, 'b': rows}, f, separators=(',', ':'))
    index = {
        'v': 1, 'source': 'Overture Maps Foundation, buildings theme (contains OpenStreetMap data)', 'licence': 'ODbL 1.0',
        'release': release, 'origin': [s, w], 'cell': [CELL_LAT, CELL_LON], 'q': Q,
        'classes': classes, 'cells': sorted(cells), 'count': kept, 'withHeight': with_height,
    }
    with open(os.path.join(a.out, 'index.json'), 'w') as f:
        json.dump(index, f, separators=(',', ':'))
    print(f'{kept} footprints in {len(cells)} cells, {with_height} with a height or floors -> {a.out}', file=sys.stderr)


if __name__ == '__main__':
    main()
