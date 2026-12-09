// mabitsequal release tags: "{region}-v{N}" or rebuilds "{region}-v{N}.{n}".
const TAG = /^([a-z]+)-v(\d+)(?:\.(\d+))?$/;

export function parseTag(tag) {
  const m = TAG.exec(String(tag));
  if (!m) return null;
  return { region: m[1], version: Number(m[2]), rebuild: m[3] === undefined ? 0 : Number(m[3]) };
}

function mustParse(tag) {
  const t = parseTag(tag);
  if (!t) throw new Error(`bad tag: ${tag}`);
  return t;
}

export function compareTags(a, b) {
  const x = mustParse(a);
  const y = mustParse(b);
  if (x.region !== y.region) throw new Error(`cannot compare ${a} with ${b}`);
  return x.version - y.version || x.rebuild - y.rebuild;
}

export function pickLatest(tags, region = 'tw') {
  const mine = tags.filter((t) => parseTag(t)?.region === region);
  if (!mine.length) return null;
  return mine.reduce((best, t) => (compareTags(t, best) > 0 ? t : best));
}

export function dirName(tag, schema) {
  const { region } = mustParse(tag);
  return `v${tag.slice(region.length + 2)}-s${schema}`;
}

export function shouldPublish(candidate, currentTag) {
  if (!candidate) return false;
  if (!currentTag) return true;
  return compareTags(candidate, currentTag) > 0;
}
