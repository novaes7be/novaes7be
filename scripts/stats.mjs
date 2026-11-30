// Gera stats.svg (card estilo Claude Code /stats) a partir da API GraphQL do GitHub.
// Uso: GH_TOKEN=... node scripts/stats.mjs   |   STATS_MOCK=1 node scripts/stats.mjs
import { writeFileSync } from 'node:fs';

const LOGIN = process.env.GH_USER || 'novaes7be';
const OUT = process.env.STATS_OUT || 'stats.svg';
const C = { bg: '#2b2d3a', fg: '#e6e6e6', dim: '#8b8fa3', acc: '#e08a5f', line: '#3d4052',
  lv: ['#5a3a2c', '#8f5638', '#c2714a', '#e08a5f'] };
const LEVEL = { FIRST_QUARTILE: 0, SECOND_QUARTILE: 1, THIRD_QUARTILE: 2, FOURTH_QUARTILE: 3 };

const QUERY = `query($login:String!){ user(login:$login){
  contributionsCollection{
    totalCommitContributions totalPullRequestContributions totalIssueContributions
    totalPullRequestReviewContributions restrictedContributionsCount
    commitContributionsByRepository(maxRepositories:1){ repository{ name } contributions{ totalCount } }
    contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount contributionLevel } } }
  }
  repositories(first:100, ownerAffiliations:OWNER, isFork:false){
    nodes{ languages(first:10, orderBy:{field:SIZE, direction:DESC}){ edges{ size node{ name } } } } }
}}`;

async function fetchData() {
  if (process.env.STATS_MOCK) return mock();
  const token = process.env.GH_TOKEN;
  if (!token) throw new Error('GH_TOKEN ausente');
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'stats-card' },
    body: JSON.stringify({ query: QUERY, variables: { login: LOGIN } }),
  });
  const j = await r.json();
  if (!r.ok || j.errors) throw new Error(JSON.stringify(j.errors || j));
  return j.data.user;
}

function mock() {
  const weeks = [], d = new Date(); d.setUTCDate(d.getUTCDate() - 364 - d.getUTCDay());
  for (let w = 0; w < 53; w++) {
    const days = [];
    for (let i = 0; i < 7 && d <= new Date(); i++, d.setUTCDate(d.getUTCDate() + 1)) {
      const n = Math.random() < 0.45 ? 0 : Math.floor(Math.random() ** 2 * 15) + 1;
      days.push({ date: d.toISOString().slice(0, 10), contributionCount: n,
        contributionLevel: n ? ['FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'][Math.min(3, n >> 2)] : 'NONE' });
    }
    weeks.push({ contributionDays: days });
  }
  const total = weeks.flatMap(w => w.contributionDays).reduce((s, x) => s + x.contributionCount, 0);
  return { contributionsCollection: { totalCommitContributions: total - 40, totalPullRequestContributions: 25,
    totalIssueContributions: 10, totalPullRequestReviewContributions: 5, restrictedContributionsCount: 0,
    commitContributionsByRepository: [{ repository: { name: 'RateLimiter' }, contributions: { totalCount: 120 } }],
    contributionCalendar: { totalContributions: total, weeks } },
    repositories: { nodes: [{ languages: { edges: [{ size: 900, node: { name: 'Java' } }, { size: 100, node: { name: 'Dart' } }] } }] } };
}

function compute(u) {
  const cc = u.contributionsCollection, cal = cc.contributionCalendar;
  const days = cal.weeks.flatMap(w => w.contributionDays);
  let longest = 0, run = 0, best = days[0];
  for (const d of days) {
    run = d.contributionCount ? run + 1 : 0;
    longest = Math.max(longest, run);
    if (d.contributionCount > best.contributionCount) best = d;
  }
  let current = 0, i = days.length - 1;
  if (i >= 0 && !days[i].contributionCount) i--; // hoje ainda sem contribuição não quebra a streak
  for (; i >= 0 && days[i].contributionCount; i--) current++;
  const langs = {};
  for (const r of u.repositories.nodes) for (const e of r.languages.edges) langs[e.node.name] = (langs[e.node.name] || 0) + e.size;
  const fav = Object.entries(langs).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
  const top = cc.commitContributionsByRepository[0];
  return { cal, days, longest, current, best, fav,
    active: days.filter(d => d.contributionCount).length,
    top: top ? `${top.repository.name} (${top.contributions.totalCount})` : '—',
    commits: cc.totalCommitContributions + cc.restrictedContributionsCount,
    prs: cc.totalPullRequestContributions, issues: cc.totalIssueContributions, reviews: cc.totalPullRequestReviewContributions };
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmtDate = s => new Date(s + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const days = x => `${x} day${x === 1 ? '' : 's'}`;
const n = x => x.toLocaleString('en-US');

function render(s) {
  const W = 840, CELL = 13, X0 = 56, Y0 = 104, out = [];
  const t = (x, y, txt, fill = C.fg, extra = '') => out.push(`<text x="${x}" y="${y}" fill="${fill}"${extra}>${esc(txt)}</text>`);
  // abas
  ['Overview', 'Models', 'Activity'].reduce((x, tab, k) => {
    const w = tab.length * 8.4 + 20;
    if (!k) out.push(`<rect x="${x}" y="20" width="${w}" height="24" rx="4" fill="${C.acc}"/>`);
    t(x + 10, 37, tab, k ? C.dim : C.bg, k ? '' : ' font-weight="bold"');
    return x + w + 8;
  }, 24);
  out.push(`<line x1="24" y1="56" x2="${W - 24}" y2="56" stroke="${C.line}"/>`);
  t(24, 82, `${LOGIN} · last 12 months`, C.dim);
  // heatmap
  let lastMonth = -1;
  s.cal.weeks.forEach((w, wi) => {
    const x = X0 + wi * CELL, first = w.contributionDays[0];
    const m = new Date(first.date + 'T00:00:00Z').getUTCMonth();
    if (m !== lastMonth && wi < s.cal.weeks.length - 2) {
      if (lastMonth !== -1 || new Date(first.date).getUTCDate() <= 7) t(x, Y0 - 8, new Date(first.date).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }), C.dim, ' font-size="11"');
      lastMonth = m;
    }
    for (const d of w.contributionDays) {
      const y = Y0 + new Date(d.date + 'T00:00:00Z').getUTCDay() * CELL;
      if (!d.contributionCount) t(x + 3, y + 9, '·', C.line, ' font-size="12"');
      else out.push(`<rect x="${x}" y="${y}" width="10" height="10" rx="2" fill="${C.lv[LEVEL[d.contributionLevel] ?? 0]}"><title>${d.date}: ${d.contributionCount}</title></rect>`);
    }
  });
  [['Mon', 1], ['Wed', 3], ['Fri', 5]].forEach(([l, r]) => t(24, Y0 + r * CELL + 9, l, C.dim, ' font-size="11"'));
  // legenda
  const ly = Y0 + 7 * CELL + 14, lx = W - 24 - 140;
  t(lx, ly + 9, 'Less', C.dim, ' font-size="11"');
  C.lv.forEach((c, k) => out.push(`<rect x="${lx + 36 + k * 14}" y="${ly}" width="10" height="10" rx="2" fill="${c}"/>`));
  t(lx + 36 + 4 * 14 + 4, ly + 9, 'More', C.dim, ' font-size="11"');
  // stats
  const sy = ly + 40, col = [24, W / 2 + 12];
  const rows = [
    [['Total contributions', n(s.cal.totalContributions)], ['Longest streak', days(s.longest)]],
    [['Active days', `${s.active}/365`], ['Current streak', days(s.current)]],
    [['Most active day', `${fmtDate(s.best.date)} (${s.best.contributionCount})`], ['Top repo', s.top]],
    [['Favorite language', s.fav], ['Total commits', n(s.commits)]],
  ];
  rows.forEach((r, k) => r.forEach(([label, val], c) => {
    const y = sy + k * 26;
    t(col[c], y, label, C.dim);
    t(c ? W - 24 : W / 2 - 24, y, val, C.acc, ' text-anchor="end" font-weight="bold"');
  }));
  const fy = sy + rows.length * 26 + 10;
  out.push(`<line x1="24" y1="${fy}" x2="${W - 24}" y2="${fy}" stroke="${C.line}"/>`);
  t(24, fy + 26, `Commits ${n(s.commits)} · PRs ${n(s.prs)} · Issues ${n(s.issues)} · Reviews ${n(s.reviews)}`, C.dim);
  const H = fy + 44;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-size="14">
<rect width="${W}" height="${H}" rx="10" fill="${C.bg}"/>
${out.join('\n')}
</svg>\n`;
}

writeFileSync(OUT, render(compute(await fetchData())));
console.log(`${OUT} gerado`);
