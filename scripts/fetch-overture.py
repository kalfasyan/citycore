"""Read the places inside a box from Overture Maps' public files and save them as plain JSON.

The "Add a missing place" form offers places that Overture knows and OpenStreetMap does not
(js/found-core.js). Overture has no live API: each month it publishes GeoParquet files on AWS Open
Data (no account, no key). This reads only the parts of those files that cover the box, using the
bounding-box statistics in each file, and writes the few fields the form needs.

    python3 -m venv .venv && .venv/bin/pip install pyarrow
    .venv/bin/python scripts/fetch-overture.py --bounds S W N E --out /tmp/overture-raw.json
    node scripts/overture-gaps.mjs /tmp/overture-raw.json      (keeps only what OpenStreetMap lacks)

`node scripts/overture-gaps.mjs --bounds` prints the city's box. The monthly GitHub Action
(.github/workflows/overture-snapshot.yml) runs both steps for every city with OpenStreetMap copies.

Source: Overture Maps Foundation, places theme, s3://overturemaps-us-west-2/release/<release>/.
Licence: CDLA Permissive 2.0 (a few sources Apache 2.0 or CC0; each row says which).
Guide: https://docs.overturemaps.org/guides/places/
"""
import argparse
import json
import os
import re
import sys
import time

BUCKET = 'overturemaps-us-west-2'
REGION = 'us-west-2'


def s3():
    from pyarrow import fs
    proxy = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
    return fs.S3FileSystem(anonymous=True, region=REGION, **({'proxy_options': proxy} if proxy else {}))


def latest_release(filesystem):
    """The newest release folder, e.g. 2026-11-18.0 (releases are named by date)."""
    from pyarrow import fs
    names = [i.base_name for i in filesystem.get_file_info(fs.FileSelector(f'{BUCKET}/release/'))]
    names = sorted(n for n in names if re.fullmatch(r'\d{4}-\d{2}-\d{2}\.\d+', n))
    if not names:
        sys.exit('no Overture release found in the bucket')
    return names[-1]


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--bounds', nargs=4, type=float, metavar=('S', 'W', 'N', 'E'), required=True, help='south west north east, in degrees')
    ap.add_argument('--out', required=True, help='where to write the JSON')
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
    base = f'{BUCKET}/release/{release}/theme=places/type=place/'
    files = [i.path for i in filesystem.get_file_info(fs.FileSelector(base)) if i.type == fs.FileType.File]
    if not files:
        sys.exit(f'no place files under s3://{base}')
    t0 = time.time()
    data = ds.dataset(files, filesystem=filesystem, format='parquet')
    box = (pc.field('bbox', 'xmin') <= e) & (pc.field('bbox', 'xmax') >= w) & (pc.field('bbox', 'ymin') <= n) & (pc.field('bbox', 'ymax') >= s)
    cols = ['id', 'names', 'bbox', 'confidence', 'operating_status', 'basic_category', 'taxonomy', 'websites', 'addresses', 'sources']
    table = data.to_table(filter=box, columns=cols)

    rows = []
    for r in table.to_pylist():
        b = r['bbox']
        name = (r.get('names') or {}).get('primary')
        addr = (r.get('addresses') or [None])[0] or {}
        datasets = sorted({x['dataset'] for x in (r.get('sources') or []) if x.get('dataset') and x['dataset'] != 'Overture'})
        rows.append({
            'id': r['id'],
            'name': name,
            'lat': (b['ymin'] + b['ymax']) / 2,
            'lon': (b['xmin'] + b['xmax']) / 2,
            'confidence': r.get('confidence'),
            'status': r.get('operating_status'),
            'basic': r.get('basic_category'),
            'hierarchy': ((r.get('taxonomy') or {}).get('hierarchy')) or [],
            'website': (r.get('websites') or [None])[0],
            'address': addr.get('freeform'),
            'datasets': datasets,
            'licences': sorted({x['license'] for x in (r.get('sources') or []) if x.get('license')}),
        })
    with open(a.out, 'w', encoding='utf-8') as f:
        json.dump({'release': release, 'bounds': [[s, w], [n, e]], 'rows': rows}, f, ensure_ascii=False)
    print(f'Overture {release}: {len(rows)} places in the box, {time.time() - t0:.1f} s -> {a.out}')


if __name__ == '__main__':
    main()
