const GITHUB_HANDLE_RE = /^[a-z0-9](?:[a-z0-9_-]{0,37}[a-z0-9])?$/i;

/**
 * Extracts deduplicated GitHub handles (prefixed with "@") from free-form text
 * or an array of handle strings, supporting spaces, commas, semicolons,
 * newlines and markdown list bullets.
 */
export function parseTeamHandles(input) {
  if (!input) return [];
  const entries = Array.isArray(input) ? input : [input];
  const seen = new Set();
  const handles = [];

  for (const entry of entries) {
    if (!entry) continue;
    const tokens = String(entry)
      .split(/\r?\n/)
      .flatMap((line) => line.replace(/^\s*[-*•]\s*/, "").split(/[\s,;]+/));

    for (const rawToken of tokens) {
      const clean = rawToken
        .replace(/^@+/, "")
        .replace(/[.,;:]+$/, "")
        .trim();
      if (!clean || !GITHUB_HANDLE_RE.test(clean)) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      handles.push(`@${clean}`);
    }
  }

  return handles;
}

/**
 * Combines GitHub issue assignees and handles parsed from the "### Team"
 * section into a single deduplicated list (case-insensitive by login).
 * Assignees come first so their GraphQL metadata (name, avatarUrl, url) is kept.
 */
export function getProjectTeamMembers(project) {
  const members = [];
  const seen = new Set();

  const addMember = (member) => {
    const login = String(member?.login ?? "")
      .replace(/^@+/, "")
      .trim();
    if (!login) return;
    const key = login.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    members.push({
      login,
      name: member?.name || login,
      avatarUrl: member?.avatarUrl || `https://github.com/${login}.png?size=64`,
      url: member?.url || `https://github.com/${login}`,
    });
  };

  for (const user of project?.assignees ?? []) {
    addMember(user);
  }

  for (const handle of parseTeamHandles(project?.teamHandles)) {
    addMember({ login: handle });
  }

  return members;
}
