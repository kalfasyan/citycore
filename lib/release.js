// Version arithmetic for releases (scripts/release.mjs, .github/workflows/release.yml).
// Semantic versioning: MAJOR.MINOR.PATCH, tags written vMAJOR.MINOR.PATCH.

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

/** [major, minor, patch] from "1.2.3" or "v1.2.3"; null when it is not a plain version. */
export function parse(v) {
  const m = SEMVER.exec(String(v).replace(/^v/, ''));
  return m ? m.slice(1).map(Number) : null;
}

/** Sorts versions oldest first (numbers, not text: 0.10.0 comes after 0.9.0). */
export const compare = (a, b) => {
  const [x, y] = [parse(a), parse(b)];
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};

/** The version after `current` for a bump: 'patch', 'minor', 'major', or 'current' (release it as is). */
export function bump(current, kind) {
  const v = parse(current);
  if (!v) throw new Error(`package.json version "${current}" is not MAJOR.MINOR.PATCH`);
  const [ma, mi, pa] = v;
  switch (kind) {
    case 'major': return `${ma + 1}.0.0`;
    case 'minor': return `${ma}.${mi + 1}.0`;
    case 'patch': return `${ma}.${mi}.${pa + 1}`;
    case 'current': return `${ma}.${mi}.${pa}`;
    default: throw new Error(`bump must be patch, minor, major or current, not "${kind}"`);
  }
}

/**
 * The release to make: `{ version, tag, previous }`, where `previous` is the newest existing version tag
 * (or null). Refuses a tag that already exists, or a version that is not newer than the newest tag.
 */
export function plan(current, kind, tags) {
  const version = bump(current, kind);
  const known = tags.filter((t) => /^v/.test(t) && parse(t)).sort(compare);
  const previous = known.at(-1) || null;
  const tag = `v${version}`;
  if (known.includes(tag)) throw new Error(`${tag} is already released`);
  if (previous && compare(tag, previous) <= 0) throw new Error(`${tag} is not newer than ${previous}`);
  return { version, tag, previous };
}

/** CHANGELOG.md with a new section on top (under the file's own heading), for `tag` on `date`. */
export function addToChangelog(changelog, tag, date, notes) {
  const head = '# Changelog\n\nEvery release of CityCore, newest first. The notes come from the merged pull requests.\n';
  const body = changelog && changelog.startsWith('# Changelog') ? changelog.slice(changelog.indexOf('\n## ') + 1 || changelog.length) : '';
  const section = `## ${tag} (${date})\n\n${notes.trim()}\n`;
  return `${head}\n${section}${body ? `\n${body.replace(/^\n+/, '')}` : ''}`;
}
