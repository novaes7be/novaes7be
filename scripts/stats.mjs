// Gera stats.svg (card estilo Claude Code /stats) a partir da API GraphQL do GitHub.
// Uso: GH_TOKEN=... node scripts/stats.mjs   |   STATS_MOCK=1 node scripts/stats.mjs
import { writeFileSync } from 'node:fs';

const LOGIN = process.env.GH_USER || 'novaes7be';
const OUT = process.env.STATS_OUT || 'stats.svg';
const OUT_PROFILE = process.env.PROFILE_OUT || 'profile.svg';

// Conteúdo estático do profile.svg — edite aqui.
const PROFILE = {
  name: 'Bernardo Novaes',
  role: 'Java Backend Developer',
  tagline: 'I build secure, scalable backends with Java and Spring Boot.',
  highlights: [
<<<<<<< Updated upstream
    ['cap', 'Multiplatform Software Development', 'Gradutation - In progress· FATEC Osasco'],
    ['bolt', 'Java & Spring Boot', 'REST APIs · JPA · Hibernate'],
=======
    ['cap', 'Multiplatform Software Development', 'In progress · FATEC Osasco'],
    ['bolt', 'Security-minded backend', 'TOTP · rate limiting · bytecode analysis'],
>>>>>>> Stashed changes
  ],
  whatIDo: ['REST APIs with Java and Spring Boot', 'Application security and authentication', 'Algorithms and data structures', 'Redis, PostgreSQL and Docker'],
  // [sigla, nome, descrição, repo (null = privado)]
  projects: [
    ['ST', 'Studiy', 'PDFs into summaries and flashcards with SM-2 spaced repetition.', null],
    ['JD', 'jardiff', 'Bytecode diff that flags new network, exec and reflection calls.', 'novaes7be/JARDIFF'],
    ['RL', 'RateLimiter', 'Token Bucket rate limiter with Redis and Spring interceptors.', 'novaes7be/RateLimiter'],
    ['OTP', 'OTP Project', 'TOTP (RFC 6238) from scratch: Base32, HMAC-SHA1 and truncation.', 'novaes7be/OTP-Project'],
    ['JQ', 'MiniJobQueue', 'Async job queue with a Redis-backed worker, built with Docker.', 'novaes7be/MiniJobQueue'],
  ],
  stack: ['Java', 'Spring Boot', 'PostgreSQL', 'Redis', 'MongoDB', 'Docker', 'Hibernate', 'Maven', 'Git'],
  callout: ['Open to opportunities', 'Looking to grow as a backend developer'],
};
const C = { bg: '#2b2d3a', fg: '#e6e6e6', dim: '#8b8fa3', acc: '#e08a5f', line: '#3d4052',
  lv: ['#5a3a2c', '#8f5638', '#c2714a', '#e08a5f'] };
const LEVEL = { FIRST_QUARTILE: 0, SECOND_QUARTILE: 1, THIRD_QUARTILE: 2, FOURTH_QUARTILE: 3 };

const QUERY = `query($login:String!){ user(login:$login){
  publicRepos: repositories(privacy:PUBLIC, ownerAffiliations:OWNER){ totalCount }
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
    publicRepos: { totalCount: 18 },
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
  return { publicRepos: u.publicRepos.totalCount, cal, days, longest, current, best, fav,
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
  ['Overview'].reduce((x, tab, k) => {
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

function renderProfile(s) {
  const W = 880, P = 48, R = 464, out = [];
  const SANS = 'Inter,Segoe UI,Helvetica,Arial,sans-serif';
  const t = (x, y, txt, o = {}) => out.push(`<text x="${x}" y="${y}" fill="${o.fill || C.fg}" font-size="${o.size || 15}"${o.sans ? ` font-family="${SANS}"` : ''}${o.bold ? ' font-weight="bold"' : ''}${o.anchor ? ` text-anchor="${o.anchor}"` : ''}${o.ls ? ` letter-spacing="${o.ls}"` : ''}>${esc(txt)}</text>`);
  const wrap = (txt, max) => txt.split(' ').reduce((ls, w) => {
    const l = ls[ls.length - 1];
    (l && (l + ' ' + w).length <= max) ? ls[ls.length - 1] = l + ' ' + w : ls.push(w); return ls; }, []);
  const line = y => out.push(`<line x1="${P}" y1="${y}" x2="${W - P}" y2="${y}" stroke="${C.line}"/>`);
  const label = (x, y, txt) => t(x, y, txt.toUpperCase(), { fill: C.dim, size: 12, ls: 3 });

  // topo esquerdo
  t(P, 96, PROFILE.name, { sans: 1, bold: 1, size: 40 });
  t(P, 130, PROFILE.role, { fill: C.dim, size: 15 });
  let y = 176;
  for (const l of wrap(PROFILE.tagline, 40)) { t(P, y, l, { sans: 1, size: 19 }); y += 28; }
  y += 14;
  for (const [icon, title, sub] of PROFILE.highlights) {
    out.push(icon === 'cap'
      ? `<path d="M${P} ${y - 9} l9 -5 l9 5 l-9 5 z M${P + 4} ${y - 5} v5 q5 3 10 0 v-5" fill="${C.acc}"/>`
      : `<path d="M${P + 10} ${y - 15} l-8 10 h6 l-2 9 l8 -11 h-6 z" fill="${C.acc}"/>`);
    t(P + 28, y, title, { sans: 1, bold: 1, size: 16 });
    t(P + 28, y + 22, sub, { fill: C.dim, size: 13 });
    y += 52;
  }

  // topo direito: heatmap das últimas 26 semanas
  const weeks = s.cal.weeks.slice(-26), CS = 13, hx = W - P - weeks.length * CS + 3, hy = 84;
  let lastM = -1;
  weeks.forEach((w, wi) => {
    const x = hx + wi * CS, d0 = new Date(w.contributionDays[0].date + 'T00:00:00Z');
    if (d0.getUTCMonth() !== lastM && wi < weeks.length - 1) {
      if (lastM !== -1) t(x, hy - 10, d0.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }).toLowerCase(), { fill: C.dim, size: 11 });
      lastM = d0.getUTCMonth();
    }
    for (const d of w.contributionDays) {
      const cy = hy + new Date(d.date + 'T00:00:00Z').getUTCDay() * CS;
      out.push(`<rect x="${x}" y="${cy}" width="10" height="10" rx="2" fill="${d.contributionCount ? C.lv[LEVEL[d.contributionLevel] ?? 0] : '#33364a'}"/>`);
    }
  });
  t(hx, hy + 7 * CS + 46, n(s.cal.totalContributions), { sans: 1, bold: 1, size: 38, fill: C.acc });
  t(hx, hy + 7 * CS + 70, 'contributions in the last 12 months', { sans: 1, size: 14, fill: C.dim });
  C.lv.forEach((c, k) => out.push(`<rect x="${W - P - 4 * 14 + 4 + k * 14}" y="${hy + 7 * CS + 60}" width="10" height="10" rx="2" fill="${c}"/>`));

  // meio
  let my = Math.max(y, 300) + 16;
  line(my); my += 44;
  label(P, my, 'What I do'); label(R, my, 'By the numbers');
  PROFILE.whatIDo.forEach((w, i) => { const ly = my + 40 + i * 38;
    out.push(`<line x1="${P}" y1="${ly - 6}" x2="${P + 14}" y2="${ly - 6}" stroke="${C.acc}" stroke-width="2"/>`);
    t(P + 28, ly, w, { sans: 1, size: 17 }); });
  [[s.publicRepos, 'public repositories'], [s.prs, 'pull requests opened'], [s.active, 'days with contributions'], [s.longest, 'day streak (record)']]
    .forEach(([v, l], i) => { const tx = R + (i % 2) * 190, ty = my + 18 + Math.floor(i / 2) * 82, tw = 178;
      out.push(`<rect x="${tx}" y="${ty}" width="${tw}" height="70" rx="8" fill="#252734" stroke="${C.line}"/>`);
      t(tx + 16, ty + 34, n(v), { sans: 1, bold: 1, size: 26 });
      t(tx + 16, ty + 56, l, { sans: 1, size: 13, fill: C.dim }); });

  // baixo
  let by = my + 18 + 2 * 82 + 30;
  line(by); by += 44;
  label(P, by, 'Featured projects'); label(R, by, 'Everyday stack');
  PROFILE.projects.forEach(([mono, name, desc, repo], i) => { const py = by + 22 + i * 100;
    out.push(`<rect x="${P}" y="${py}" width="96" height="76" rx="8" fill="#252734" stroke="${C.line}"/>`);
    t(P + 48, py + 45, mono, { bold: 1, size: 18, fill: C.acc, anchor: 'middle' });
    t(P + 116, py + 20, name, { sans: 1, bold: 1, size: 18 });
    wrap(desc, 36).slice(0, 2).forEach((l, k) => t(P + 116, py + 42 + k * 19, l, { sans: 1, size: 14, fill: C.dim }));
    t(P + 116, py + 42 + Math.min(2, wrap(desc, 36).length) * 19 + 2, repo ? repo + ' ↗' : 'private repository', { size: 13, fill: repo ? C.acc : C.dim });
    if (i < PROFILE.projects.length - 1) out.push(`<line x1="${P}" y1="${py + 88}" x2="${R - 32}" y2="${py + 88}" stroke="${C.line}" stroke-dasharray="4 4"/>`);
  });
  let cx = R, cy = by + 22;
  for (const chip of PROFILE.stack) {
    const cw = chip.length * 8.6 + 28;
    if (cx + cw > W - P) { cx = R; cy += 42; }
    out.push(`<rect x="${cx}" y="${cy}" width="${cw}" height="32" rx="16" fill="none" stroke="${C.line}"/>`);
    t(cx + cw / 2, cy + 21, chip, { size: 13, anchor: 'middle' });
    cx += cw + 10;
  }
  cy += 56;
  out.push(`<rect x="${R}" y="${cy}" width="${W - P - R}" height="70" rx="8" fill="#33292a" stroke="#6b4433"/>`);
  out.push(`<circle cx="${R + 28}" cy="${cy + 29}" r="5" fill="none" stroke="${C.acc}" stroke-width="2"/><path d="M${R + 19} ${cy + 47} q9 -12 18 0" fill="none" stroke="${C.acc}" stroke-width="2"/>`);
  t(R + 54, cy + 30, PROFILE.callout[0], { sans: 1, bold: 1, size: 16 });
  t(R + 54, cy + 52, PROFILE.callout[1], { sans: 1, size: 13, fill: C.dim });

  const H = by + 22 + PROFILE.projects.length * 100 + 70;
  t(P, H - 30, `updated on ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`, { fill: C.dim, size: 12 });
  t(W - P, H - 30, `github.com/${LOGIN}`, { fill: C.dim, size: 12, anchor: 'end' });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace">
<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="12" fill="${C.bg}" stroke="${C.line}"/>
${out.join('\n')}
</svg>\n`;
}

const stats = compute(await fetchData());
writeFileSync(OUT, render(stats));
writeFileSync(OUT_PROFILE, renderProfile(stats));
console.log(`${OUT} e ${OUT_PROFILE} gerados`);
