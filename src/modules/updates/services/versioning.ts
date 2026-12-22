export interface SemVer {
  major: number;
  minor: number;
  patch: number;
  pre: string[];
}

/** Acepta «1.2.3», «v1.2.3», «1.2.3-beta.1» (y extras «+build»). Cualquier otra cosa (p. ej. «build-42») es inválida. */
export function parseVersion(input: string): SemVer | null {
  const m = /^v?(\d{1,6})\.(\d{1,6})\.(\d{1,6})(?:-([0-9A-Za-z.-]{1,40}))?(?:\+[0-9A-Za-z.-]{1,40})?$/.exec(String(input ?? '').trim());
  if (!m) return null;
  return { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] ? m[4].split('.') : [] };
}

/** -1 si a<b, 0 si iguales, 1 si a>b (precedencia de SemVer: una versión final es mayor que su pre-versión). */
export function compareVersions(a: SemVer, b: SemVer): number {
  for (const k of ['major', 'minor', 'patch'] as const) if (a[k] !== b[k]) return a[k] < b[k] ? -1 : 1;
  if (a.pre.length === 0 && b.pre.length === 0) return 0;
  if (a.pre.length === 0) return 1;
  if (b.pre.length === 0) return -1;
  for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i++) {
    const x = a.pre[i];
    const y = b.pre[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const nx = /^\d+$/.test(x);
    const ny = /^\d+$/.test(y);
    if (nx && ny) {
      if (+x !== +y) return +x < +y ? -1 : 1;
    } else if (nx !== ny) return nx ? -1 : 1;
    else if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

export interface ReleaseInfo {
  tag_name?: unknown;
  draft?: unknown;
  prerelease?: unknown;
  published_at?: unknown;
  html_url?: unknown;
}

export interface LatestRelease {
  version: string;
  tag: string;
  publishedAt: string | null;
}

/**
 * Elige la versión estable más reciente: ignora borradores, pre-lanzamientos y las compilaciones de prueba
 * «build-N» (solo cuentan las etiquetas de versión vX.Y.Z).
 */
export function pickLatestStable(releases: unknown): LatestRelease | null {
  if (!Array.isArray(releases)) return null;
  let best: { v: SemVer; r: LatestRelease } | null = null;
  for (const raw of releases.slice(0, 100)) {
    if (!raw || typeof raw !== 'object') continue;
    const rel = raw as ReleaseInfo;
    if (rel.draft === true || rel.prerelease === true || typeof rel.tag_name !== 'string') continue;
    const v = parseVersion(rel.tag_name);
    if (!v || v.pre.length > 0) continue;
    if (!best || compareVersions(v, best.v) > 0) {
      best = {
        v,
        r: {
          version: `${v.major}.${v.minor}.${v.patch}`,
          tag: rel.tag_name,
          publishedAt: typeof rel.published_at === 'string' ? rel.published_at : null,
        },
      };
    }
  }
  return best?.r ?? null;
}

export function isNewer(candidate: string, current: string): boolean {
  const a = parseVersion(candidate);
  const b = parseVersion(current);
  return Boolean(a && b && compareVersions(a, b) > 0);
}
