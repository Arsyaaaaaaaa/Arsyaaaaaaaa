// ---------------------------------------------------------------------------
//  bunny.mjs  -  Generates a "white bunny hopping" GitHub contribution graph
//  Output: dist/bunny.svg (light) + dist/bunny-dark.svg (dark)
//
//  Fetch real contributions :  GITHUB_TOKEN=<token> GITHUB_LOGIN=<user> node scripts/bunny.mjs
//  Preview with sample data :  SAMPLE=1 node scripts/bunny.mjs
// ---------------------------------------------------------------------------
import fs from "node:fs";
import path from "node:path";

const LOGIN = process.env.GITHUB_LOGIN || "Arsyaaaaaaaa";
const TOKEN = process.env.GITHUB_TOKEN || "";
const SAMPLE = process.env.SAMPLE === "1";
const OUT_DIR = process.env.OUT_DIR || "dist";

// ---- layout ---------------------------------------------------------------
const WEEKS = 53;
const ROWS = 7;
const CELL = 11;
const GAP = 4;
const STEP = CELL + GAP;
const M = 18; // outer margin (room for the double shadow)
const PAD_X = 26;
const PAD_TOP = 92;
const PAD_BOTTOM = 54;

const GRID_W = WEEKS * STEP - GAP;
const GRID_H = ROWS * STEP - GAP;
const SVG_W = GRID_W + PAD_X * 2 + M * 2;
const SVG_H = GRID_H + PAD_TOP + PAD_BOTTOM + M * 2;

const X0 = M + PAD_X; // grid origin x
const Y0 = M + PAD_TOP; // grid origin y
const HOP_DT = 0.085; // seconds per hop

const SANS = "'Segoe UI','Helvetica Neue',Arial,sans-serif";
const SCRIPT = "'Segoe Script','Brush Script MT','Bradley Hand',cursive";

// ---- coquette palettes ----------------------------------------------------
const THEMES = {
  light: {
    card: "#ffffff",
    cardStroke: "#ffd9ea",
    innerFrom: "#fffbfd",
    innerTo: "#ffeaf4",
    lace: "#ffd3e6",
    levels: ["#ffe3ef", "#ffc6de", "#ff9ec7", "#ff74ad", "#ff4d97"],
    title: "#d6337f",
    footer: "#c98aab",
    heart: "#ff7ab0",
    bunny: "#ffffff",
    bunnyStroke: "#e79dc0",
    bunnyInner: "#ffc2dd",
    bunnyEye: "#7a5566",
    bunnyNose: "#ff8fbf",
    ground: "#ff8fbf",
    groundOp: "0.16",
    ribbon: ["#ffc2dd", "#ff8fbf"],
    shadowColor: "#ff8fbf",
    shadowOp1: "0.32",
    shadowOp2: "0.24",
  },
  dark: {
    card: "#241a22",
    cardStroke: "#4a2f42",
    innerFrom: "#1e151c",
    innerTo: "#2b1b26",
    lace: "#4a2f42",
    levels: ["#3a2734", "#6d3a58", "#a84f81", "#e06aa8", "#ff8fc6"],
    title: "#ffb6d9",
    footer: "#c79bb4",
    heart: "#ff9ec9",
    bunny: "#f9f1f5",
    bunnyStroke: "#c98ab0",
    bunnyInner: "#ffbcd9",
    bunnyEye: "#3a2a33",
    bunnyNose: "#ff9ec9",
    ground: "#000000",
    groundOp: "0.4",
    ribbon: ["#e083b6", "#c25f93"],
    shadowColor: "#000000",
    shadowOp1: "0.6",
    shadowOp2: "0.45",
  },
};

function level(count) {
  if (!count || count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 9) return 3;
  return 4;
}

// ---- contribution data ----------------------------------------------------
async function fetchCalendar() {
  if (SAMPLE) return sampleCalendar();

  const query = `
    query($login:String!){
      user(login:$login){
        contributionsCollection{
          contributionCalendar{
            weeks{ contributionDays{ date contributionCount } }
          }
        }
      }
    }`;

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `bearer ${TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "bunny-contribution-graph",
    },
    body: JSON.stringify({ query, variables: { login: LOGIN } }),
  });

  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data.user.contributionsCollection.contributionCalendar.weeks;
}

function sampleCalendar() {
  // deterministic pseudo-random preview data
  let seed = 2417052007 % 2147483647;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const start = new Date();
  start.setDate(start.getDate() - (WEEKS - 1) * 7 - start.getDay());
  const weeks = [];
  for (let w = 0; w < WEEKS; w++) {
    const days = [];
    for (let d = 0; d < ROWS; d++) {
      const r = rnd();
      let count = 0;
      if (r > 0.45) count = r < 0.65 ? 1 : r < 0.8 ? 2 : r < 0.93 ? 5 : 11;
      const dt = new Date(start);
      dt.setDate(start.getDate() + w * 7 + d);
      days.push({ date: dt.toISOString().slice(0, 10), contributionCount: count });
    }
    weeks.push({ contributionDays: days });
  }
  return weeks;
}

// ---- geometry / path ------------------------------------------------------
const cellCenter = (c, r) => [X0 + c * STEP + CELL / 2, Y0 + r * STEP + CELL / 2];

function buildPath() {
  const points = [];
  for (let c = 0; c < WEEKS; c++) {
    if (c % 2 === 0) {
      for (let r = 0; r < ROWS; r++) points.push([c, r]);
    } else {
      for (let r = ROWS - 1; r >= 0; r--) points.push([c, r]);
    }
  }
  const hop = CELL * 0.95;
  let d = "";
  let prev = null;
  points.forEach(([c, r], i) => {
    const [x, y] = cellCenter(c, r);
    if (i === 0) {
      d += `M ${x.toFixed(1)} ${y.toFixed(1)} `;
    } else {
      const [px, py] = prev;
      const cx = ((px + x) / 2).toFixed(1);
      const cy = (Math.min(py, y) - hop).toFixed(1);
      d += `Q ${cx} ${cy} ${x.toFixed(1)} ${y.toFixed(1)} `;
    }
    prev = [x, y];
  });
  return { d: d.trim(), points };
}

// a little heart that pops when the bunny lands on an active day
function sparkle(x, y, begin, loop, color) {
  return (
    `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">` +
    `<g opacity="0">` +
    `<animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;0.02;0.05;0.08;1" begin="${begin.toFixed(2)}s" dur="${loop.toFixed(2)}s" repeatCount="indefinite"/>` +
    `<animateTransform attributeName="transform" type="translate" values="0 0;0 -10;0 -10" keyTimes="0;0.08;1" begin="${begin.toFixed(2)}s" dur="${loop.toFixed(2)}s" repeatCount="indefinite"/>` +
    `<path d="M0 3.2 C0 0.6 -5 -1.7 -5 -5.1 C-5 -8.7 0 -8.9 0 -5.5 C0 -8.9 5 -8.7 5 -5.1 C5 -1.7 0 0.6 0 3.2 Z" fill="${color}"/>` +
    `</g></g>`
  );
}

// ---- the bunny sprite -----------------------------------------------------
function bunnyArt(t) {
  return `
    <ellipse cx="0" cy="1.5" rx="10" ry="3" fill="${t.ground}" opacity="${t.groundOp}"/>
    <ellipse cx="-1" cy="-9" rx="11" ry="8.5" fill="${t.bunny}" stroke="${t.bunnyStroke}" stroke-width="1.3"/>
    <circle cx="-11" cy="-7" r="4.3" fill="${t.bunny}" stroke="${t.bunnyStroke}" stroke-width="1.2"/>
    <ellipse cx="5" cy="-3.5" rx="3.6" ry="2.5" fill="${t.bunny}" stroke="${t.bunnyStroke}" stroke-width="1.1"/>
    <circle cx="7" cy="-20" r="7.2" fill="${t.bunny}" stroke="${t.bunnyStroke}" stroke-width="1.3"/>
    <circle cx="4.2" cy="-17" r="2.1" fill="${t.bunnyNose}" opacity="0.35"/>
    <g>
      <animateTransform attributeName="transform" type="rotate" values="0 7 -27;4 7 -27;-3 7 -27;0 7 -27" dur="0.5s" repeatCount="indefinite"/>
      <ellipse cx="4" cy="-35" rx="3.1" ry="9.6" transform="rotate(-9 4 -35)" fill="${t.bunny}" stroke="${t.bunnyStroke}" stroke-width="1.2"/>
      <ellipse cx="4" cy="-35" rx="1.3" ry="6" transform="rotate(-9 4 -35)" fill="${t.bunnyInner}"/>
      <ellipse cx="10.5" cy="-35" rx="3.1" ry="9.6" transform="rotate(10 10.5 -35)" fill="${t.bunny}" stroke="${t.bunnyStroke}" stroke-width="1.2"/>
      <ellipse cx="10.5" cy="-35" rx="1.3" ry="6" transform="rotate(10 10.5 -35)" fill="${t.bunnyInner}"/>
      <g transform="translate(2,-45) scale(0.4)">
        <path d="M -2 -2 C -22 -16 -40 -6 -34 8 C -29 20 -8 16 -2 2 Z" fill="url(#bunnyRibbon)" stroke="#ff7fb4" stroke-width="2.4"/>
        <path d="M 2 -2 C 22 -16 40 -6 34 8 C 29 20 8 16 2 2 Z" fill="url(#bunnyRibbon)" stroke="#ff7fb4" stroke-width="2.4"/>
        <circle cx="0" cy="3" r="5.5" fill="#ff74ad"/>
      </g>
    </g>
    <circle cx="9.5" cy="-21.5" r="1.5" fill="${t.bunnyEye}"/>
    <circle cx="13" cy="-18.5" r="1.3" fill="${t.bunnyNose}"/>
  `;
}

// ---- render ---------------------------------------------------------------
function render(weeks, themeName) {
  const t = THEMES[themeName];
  const { d, points } = buildPath();
  const loop = points.length * HOP_DT;

  const idx = new Map();
  points.forEach(([c, r], i) => idx.set(`${c},${r}`, i));

  let cells = "";
  let hearts = "";
  for (let c = 0; c < WEEKS; c++) {
    const days = (weeks[c] && weeks[c].contributionDays) || [];
    for (let r = 0; r < ROWS; r++) {
      const day = days[r];
      const count = day ? day.contributionCount : 0;
      const lv = level(count);
      const x = X0 + c * STEP;
      const y = Y0 + r * STEP;
      cells += `<rect x="${x}" y="${y}" width="${CELL}" height="${CELL}" rx="3.4" fill="${t.levels[lv]}"/>`;
      if (lv > 0) {
        const i = idx.get(`${c},${r}`);
        hearts += sparkle(x + CELL / 2, y + CELL / 2, i * HOP_DT, loop, t.heart);
      }
    }
  }

  const titleY = M + 46;
  const legendY = Y0 + GRID_H + 22;
  const rw = 11;
  const rg = 4;
  const n = 5;
  let lg = "";
  let lx = SVG_W - M - PAD_X;
  lg += `<text x="${lx}" y="${legendY + rw - 1}" text-anchor="end" font-family="${SANS}" font-size="11" fill="${t.footer}">More</text>`;
  lx -= 34;
  for (let k = n - 1; k >= 0; k--) {
    lx -= rw;
    lg += `<rect x="${lx}" y="${legendY}" width="${rw}" height="${rw}" rx="3" fill="${t.levels[k]}"/>`;
    if (k > 0) lx -= rg;
  }
  lx -= 8;
  lg += `<text x="${lx}" y="${legendY + rw - 1}" text-anchor="end" font-family="${SANS}" font-size="11" fill="${t.footer}">Less</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${SVG_W} ${SVG_H}" width="${SVG_W}" height="${SVG_H}" role="img" aria-label="Contribution graph with a hopping bunny">
  <defs>
    <linearGradient id="inner" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${t.innerFrom}"/>
      <stop offset="1" stop-color="${t.innerTo}"/>
    </linearGradient>
    <linearGradient id="bunnyRibbon" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${t.ribbon[0]}"/>
      <stop offset="1" stop-color="${t.ribbon[1]}"/>
    </linearGradient>
    <linearGradient id="ribbonGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${t.ribbon[0]}"/>
      <stop offset="1" stop-color="${t.ribbon[1]}"/>
    </linearGradient>
    <filter id="cardShadow" x="-30%" y="-40%" width="160%" height="200%">
      <feDropShadow dx="0" dy="11" stdDeviation="13" flood-color="${t.shadowColor}" flood-opacity="${t.shadowOp1}"/>
      <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="${t.shadowColor}" flood-opacity="${t.shadowOp2}"/>
    </filter>
    <clipPath id="cardClip"><rect x="${M}" y="${M}" width="${SVG_W - M * 2}" height="${SVG_H - M * 2}" rx="26"/></clipPath>
    <path id="hop" d="${d}"/>
    <g id="bow">
      <path d="M -2 -2 C -22 -16 -40 -6 -34 8 C -29 20 -8 16 -2 2 Z" fill="url(#ribbonGrad)" stroke="${t.cardStroke}" stroke-width="1.2"/>
      <path d="M 2 -2 C 22 -16 40 -6 34 8 C 29 20 8 16 2 2 Z" fill="url(#ribbonGrad)" stroke="${t.cardStroke}" stroke-width="1.2"/>
      <circle cx="0" cy="3" r="5.5" fill="${t.heart}"/>
    </g>
  </defs>

  <rect x="${M}" y="${M}" width="${SVG_W - M * 2}" height="${SVG_H - M * 2}" rx="26" fill="${t.card}" stroke="${t.cardStroke}" stroke-width="1.5" filter="url(#cardShadow)"/>
  <g clip-path="url(#cardClip)">
    <rect x="${M}" y="${M}" width="${SVG_W - M * 2}" height="${SVG_H - M * 2}" fill="url(#inner)"/>
  </g>
  <rect x="${M + 9}" y="${M + 9}" width="${SVG_W - M * 2 - 18}" height="${SVG_H - M * 2 - 18}" rx="19" fill="none" stroke="${t.lace}" stroke-width="2" stroke-dasharray="1 9" stroke-linecap="round"/>

  <use xlink:href="#bow" href="#bow" transform="translate(${M + 62},${titleY - 6}) scale(0.55)"/>
  <use xlink:href="#bow" href="#bow" transform="translate(${SVG_W - M - 62},${titleY - 6}) scale(0.55)"/>
  <text x="${SVG_W / 2}" y="${titleY + 2}" text-anchor="middle" font-family="${SCRIPT}" font-size="27" fill="${t.title}">my contribution garden</text>

  <g>${cells}</g>
  <g>${hearts}</g>

  <g>
    <animateMotion dur="${loop.toFixed(2)}s" repeatCount="indefinite" rotate="0">
      <mpath xlink:href="#hop" href="#hop"/>
    </animateMotion>
    <g>
      <animateTransform attributeName="transform" type="scale" values="1 1;1.08 0.9;0.94 1.07;1 1" keyTimes="0;0.3;0.65;1" dur="0.17s" repeatCount="indefinite"/>
      ${bunnyArt(t)}
    </g>
  </g>

  <text x="${M + PAD_X}" y="${legendY + rw - 1}" font-family="${SANS}" font-size="11" font-style="italic" fill="${t.footer}">a little white bunny hopping through my year</text>
  ${lg}
</svg>
`;
}

// ---- activity chart -------------------------------------------------------
const A_PAD_TOP = 84;
const A_PLOT_H = 130;
const A_PAD_BOTTOM = 54;
const A_SVG_H = A_PLOT_H + A_PAD_TOP + A_PAD_BOTTOM + M * 2;
const A_Y0 = M + A_PAD_TOP;
const A_BASE = A_Y0 + A_PLOT_H;
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function weeklyTotals(weeks) {
  return weeks.map((w) =>
    (w.contributionDays || []).reduce((s, d) => s + (d.contributionCount || 0), 0)
  );
}

function smoothLine(pts) {
  if (!pts.length) return "";
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1];
    const [x, y] = pts[i];
    const mx = (px + x) / 2;
    d += ` C ${mx.toFixed(1)} ${py.toFixed(1)} ${mx.toFixed(1)} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

function renderActivity(weeks, themeName) {
  const t = THEMES[themeName];
  const dark = themeName === "dark";
  const totals = weeklyTotals(weeks);
  const n = totals.length || 1;
  const ymax = Math.max(1, ...totals);
  const grid = dark ? "#3a2734" : "#ffe3ef";
  const line = dark ? "#ff8fc6" : "#ff4d97";
  const cap = t.footer;

  const pts = totals.map((v, i) => {
    const x = X0 + (n <= 1 ? 0 : (i / (n - 1)) * GRID_W);
    const y = A_BASE - (v / (ymax * 1.15)) * A_PLOT_H;
    return [x, y];
  });

  let gridlines = "";
  [0.25, 0.5, 0.75, 1].forEach((f) => {
    const y = A_BASE - f * A_PLOT_H;
    gridlines += `<line x1="${X0}" y1="${y.toFixed(1)}" x2="${(X0 + GRID_W).toFixed(1)}" y2="${y.toFixed(1)}" stroke="${grid}" stroke-width="1" stroke-dasharray="3 6"/>`;
  });

  const linePath = smoothLine(pts);
  const first = pts[0];
  const last = pts[pts.length - 1];
  const areaPath = `${linePath} L ${last[0].toFixed(1)} ${A_BASE} L ${first[0].toFixed(1)} ${A_BASE} Z`;

  let dots = "";
  pts.forEach(([x, y]) => {
    dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2" fill="${line}"/>`;
  });

  let monthLabels = "";
  let lastMonth = -1;
  weeks.forEach((w, i) => {
    const d = (w.contributionDays || []).find((x) => x && x.date);
    if (!d) return;
    const m = Number(d.date.slice(5, 7)) - 1;
    if (m !== lastMonth && m >= 0 && m < 12) {
      lastMonth = m;
      const x = pts[i] ? pts[i][0] : X0;
      monthLabels += `<text x="${x.toFixed(1)}" y="${(A_BASE + 17).toFixed(1)}" text-anchor="middle" font-family="${SANS}" font-size="10" fill="${cap}">${MONTHS[m]}</text>`;
    }
  });

  const total = totals.reduce((a, b) => a + b, 0);
  const titleY = M + 46;
  const sum = total;

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${SVG_W} ${A_SVG_H}" width="${SVG_W}" height="${A_SVG_H}" role="img" aria-label="My contribution activity">
  <defs>
    <linearGradient id="inner" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${t.innerFrom}"/>
      <stop offset="1" stop-color="${t.innerTo}"/>
    </linearGradient>
    <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${line}" stop-opacity="${dark ? 0.5 : 0.4}"/>
      <stop offset="1" stop-color="${line}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="ribbonGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${t.ribbon[0]}"/>
      <stop offset="1" stop-color="${t.ribbon[1]}"/>
    </linearGradient>
    <filter id="cardShadow" x="-30%" y="-40%" width="160%" height="200%">
      <feDropShadow dx="0" dy="11" stdDeviation="13" flood-color="${t.shadowColor}" flood-opacity="${t.shadowOp1}"/>
      <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="${t.shadowColor}" flood-opacity="${t.shadowOp2}"/>
    </filter>
    <clipPath id="cardClip"><rect x="${M}" y="${M}" width="${SVG_W - M * 2}" height="${A_SVG_H - M * 2}" rx="26"/></clipPath>
    <g id="bow">
      <path d="M -2 -2 C -22 -16 -40 -6 -34 8 C -29 20 -8 16 -2 2 Z" fill="url(#ribbonGrad)" stroke="${t.cardStroke}" stroke-width="1.2"/>
      <path d="M 2 -2 C 22 -16 40 -6 34 8 C 29 20 8 16 2 2 Z" fill="url(#ribbonGrad)" stroke="${t.cardStroke}" stroke-width="1.2"/>
      <circle cx="0" cy="3" r="5.5" fill="${t.heart}"/>
    </g>
  </defs>

  <rect x="${M}" y="${M}" width="${SVG_W - M * 2}" height="${A_SVG_H - M * 2}" rx="26" fill="${t.card}" stroke="${t.cardStroke}" stroke-width="1.5" filter="url(#cardShadow)"/>
  <g clip-path="url(#cardClip)">
    <rect x="${M}" y="${M}" width="${SVG_W - M * 2}" height="${A_SVG_H - M * 2}" fill="url(#inner)"/>
  </g>
  <rect x="${M + 9}" y="${M + 9}" width="${SVG_W - M * 2 - 18}" height="${A_SVG_H - M * 2 - 18}" rx="19" fill="none" stroke="${t.lace}" stroke-width="2" stroke-dasharray="1 9" stroke-linecap="round"/>

  <use xlink:href="#bow" href="#bow" transform="translate(${M + 62},${titleY - 6}) scale(0.55)"/>
  <use xlink:href="#bow" href="#bow" transform="translate(${SVG_W - M - 62},${titleY - 6}) scale(0.55)"/>
  <text x="${SVG_W / 2}" y="${titleY + 2}" text-anchor="middle" font-family="${SCRIPT}" font-size="27" fill="${t.title}">my contribution activity</text>

  ${gridlines}
  <path d="${areaPath}" fill="url(#area)"/>
  <path d="${linePath}" fill="none" stroke="${line}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  ${dots}
  ${monthLabels}

  <text x="${M + PAD_X}" y="${(A_BASE + 37).toFixed(1)}" font-family="${SANS}" font-size="11" font-style="italic" fill="${cap}">weekly contributions &#183; ${sum} in total this year</text>
</svg>
`;
}

// ---- main -----------------------------------------------------------------
async function main() {
  const weeks = await fetchCalendar();
  const out = {
    "bunny.svg": render(weeks, "light"),
    "bunny-dark.svg": render(weeks, "dark"),
    "activity.svg": renderActivity(weeks, "light"),
    "activity-dark.svg": renderActivity(weeks, "dark"),
  };
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const [name, svg] of Object.entries(out)) {
    fs.writeFileSync(path.join(OUT_DIR, name), svg);
    console.log(`wrote ${path.join(OUT_DIR, name)} (${svg.length} bytes)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
