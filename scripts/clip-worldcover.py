"""Cut a city's area out of ESA WorldCover 2021 (10 m land cover) into a small Cloud-Optimised GeoTIFF.

The map reads land cover from this copy because ESA's bucket on AWS sends no CORS headers (a web
page cannot read it). WorldCover 2021 is a fixed map, so this runs once per city.

    python3 -m venv .venv && .venv/bin/pip install rasterio
    .venv/bin/python scripts/clip-worldcover.py --bounds S W N E --out data/worldcover-<id>.tif

`npm run check-city -- <id>` prints the exact command for a city (its box plus a 0.1 degree margin).
Then add to CITY in cities/<id>/city.js the line this script prints:
    worldcover: { file: 'data/worldcover-<id>.tif', bounds: [[S, W], [N, E]] },
Leuven's copy: --bounds 50.6 4.2 51.15 5.2 --out data/worldcover-leuven.tif

Source: ESA WorldCover 10 m 2021 v200, s3://esa-worldcover (AWS Open Data, no account), CC BY 4.0.
It reads only the needed parts of the 3 x 3 degree tiles with HTTP range requests.
"""
import argparse
import math
import os
import sys

BASE = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map'


def tiles_for(s, w, n, e):
    """Names of the 3 x 3 degree WorldCover tiles that cover the box, e.g. N48E003."""
    names = []
    for lat in range(math.floor(s / 3) * 3, math.ceil(n / 3) * 3, 3):
        for lon in range(math.floor(w / 3) * 3, math.ceil(e / 3) * 3, 3):
            names.append(f"{'N' if lat >= 0 else 'S'}{abs(lat):02d}{'E' if lon >= 0 else 'W'}{abs(lon):03d}")
    return names


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--bounds', nargs=4, type=float, metavar=('S', 'W', 'N', 'E'), required=True, help='south west north east, in degrees')
    ap.add_argument('--out', required=True, help='e.g. data/worldcover-porto.tif')
    ap.add_argument('--max-mb', type=float, default=10, help='refuse to keep a bigger file (default 10)')
    a = ap.parse_args()
    s, w, n, e = a.bounds
    if not (s < n and w < e):
        sys.exit(f'--bounds must be S W N E with S < N and W < E (got {a.bounds}); check the order')
    if (n - s) * (e - w) > 1.5:
        sys.exit(f'the box is {n - s:.2f} x {e - w:.2f} degrees: too big for one file. Use the city box plus 0.1 degree.')
    try:
        import rasterio
        from rasterio.merge import merge
        from rasterio.shutil import copy as rio_copy
    except ImportError:
        sys.exit('rasterio is missing: python3 -m venv .venv && .venv/bin/pip install rasterio, then run with .venv/bin/python')

    names = tiles_for(s, w, n, e)
    print(f'reading tiles {", ".join(names)} from AWS Open Data...')
    sources = [rasterio.open(f'/vsicurl/{BASE}/ESA_WorldCover_10m_2021_v200_{t}_Map.tif') for t in names]
    data, transform = merge(sources, bounds=(w, s, e, n))
    profile = sources[0].profile | {
        'driver': 'GTiff', 'width': data.shape[2], 'height': data.shape[1], 'transform': transform,
        'tiled': True, 'blockxsize': 256, 'blockysize': 256, 'compress': 'deflate',
    }
    out = a.out
    os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
    tmp = out + '.tmp.tif'
    with rasterio.open(tmp, 'w', **profile) as dst:
        dst.write(data)
        dst.write_colormap(1, sources[0].colormap(1))
    # A Cloud-Optimised GeoTIFF: 256 px tiles plus overviews (most common class), so the browser reads
    # only what is on screen at any zoom.
    rio_copy(tmp, out, driver='COG', compress='DEFLATE', level=9, blocksize=256, overview_resampling='mode', resampling='nearest')
    os.remove(tmp)
    mb = os.path.getsize(out) / 1e6
    print(f'{out}: {data.shape[2]} x {data.shape[1]} px, {mb:.1f} MB')
    if mb > a.max_mb:
        os.remove(out)
        sys.exit(f'removed: {mb:.1f} MB is more than --max-mb {a.max_mb}. Use a smaller box.')
    print(f"add to CITY:  worldcover: {{ file: '{out}', bounds: [[{s}, {w}], [{n}, {e}]] }},")


if __name__ == '__main__':
    main()
