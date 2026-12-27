// Reads the site's own saved files (data/osm/, data/overture/, data/buildings/). In the repository and in a copy you
// run yourself they are plain JSON. The published site holds them compressed, as <name>.json.gz, or it would be larger
// than GitHub Pages allows (1 GB): scripts/pack-site.mjs makes that copy and turns PACKED on in it.
export const PACKED = false;

/** The bytes of a saved file, as text. A server that already unpacked a .gz on the way gives plain JSON: both are fine. */
export async function unpack(buffer) {
  const b = new Uint8Array(buffer);
  if (b[0] !== 0x1f || b[1] !== 0x8b) return new TextDecoder().decode(b);
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}

/** One saved file, read, or null when it is not there. `get`: fetch() or politeFetch(), whatever the caller uses. */
export async function savedJson(url, get = fetch, packed = PACKED) {
  const r = await get(packed ? `${url}.gz` : url);
  if (!r.ok) return null;
  return packed ? JSON.parse(await unpack(await r.arrayBuffer())) : r.json();
}
