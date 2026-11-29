"""Cut the Leuven map's area out of ESA WorldCover 2021 into data/worldcover-leuven.tif.

The map reads land cover from this copy because ESA's bucket on AWS sends no CORS headers (a web
page cannot read it) and Terrascope's map service moved. WorldCover 2021 is a fixed map, so this
only needs running again if the map's area (js/worldcover.js BOUNDS) changes.

    python3 -m venv .venv && .venv/bin/pip install rasterio
    .venv/bin/python scripts/clip-worldcover.py

Source: ESA WorldCover 10 m 2021 v200, s3://esa-worldcover (AWS Open Data, no account), CC BY 4.0.
It reads only the needed parts of two 3 x 3 degree tiles with HTTP range requests.
"""
import os
import rasterio
from rasterio.merge import merge
from rasterio.shutil import copy as rio_copy

S, W, N, E = 50.6, 4.2, 51.15, 5.2  # keep in step with js/worldcover.js BOUNDS
BASE = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map'
TILES = ['N48E003', 'N51E003']
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'worldcover-leuven.tif')

sources = [rasterio.open(f'/vsicurl/{BASE}/ESA_WorldCover_10m_2021_v200_{t}_Map.tif') for t in TILES]
data, transform = merge(sources, bounds=(W, S, E, N))
profile = sources[0].profile | {
    'driver': 'GTiff', 'width': data.shape[2], 'height': data.shape[1], 'transform': transform,
    'tiled': True, 'blockxsize': 256, 'blockysize': 256, 'compress': 'deflate',
}
tmp = OUT + '.tmp.tif'
with rasterio.open(tmp, 'w', **profile) as dst:
    dst.write(data)
    dst.write_colormap(1, sources[0].colormap(1))
# A Cloud-Optimised GeoTIFF: 256 px tiles plus overviews (most common class), so the browser reads
# only what is on screen at any zoom.
rio_copy(tmp, OUT, driver='COG', compress='DEFLATE', level=9, blocksize=256, overview_resampling='mode', resampling='nearest')
os.remove(tmp)
print(f'{OUT}: {data.shape[2]} x {data.shape[1]} px, {os.path.getsize(OUT) / 1e6:.1f} MB')
