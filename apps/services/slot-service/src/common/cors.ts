/**
 * CORS_ORIGIN is a comma-separated list. An entry with "*" matches one sub-domain label,
 * e.g. "https://unibite*.vercel.app" allows https://unibite.vercel.app and https://unibite-git-main-team.vercel.app.
 * Not set: every origin is allowed (local development).
 */
export function corsOrigin(value: string | undefined): true | (string | RegExp)[] {
  if (!value) return true;
  return value
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
    .map((o) => (o.includes('*') ? new RegExp('^' + o.replace(/[.]/g, '\\.').replace(/\*/g, '[a-z0-9-]*') + '$') : o));
}
