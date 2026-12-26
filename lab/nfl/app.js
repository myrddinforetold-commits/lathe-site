// Lathe Sports: NFL touchdown matchups. Front end (N3).
// Plain ES module, no dependencies. Data comes only from ./data/*.json (built by the pipeline).
'use strict';

/* ------------------------------------------------------------------ strings */
const STRINGS = {
  brand: 'Lathe Sports',
  loading: 'Loading data',
  loadingFile: (name, done, total) => `Loading ${name} (${done} of ${total} files)`,
  loadFailed: (name, why) => `Could not load ${name}: ${why}.`,
  loadFailedHint: 'Reload the page to try again. If it keeps failing, the data build for this file has not finished.',
  missing: '–',
  themeToLight: 'Light theme',
  themeToDark: 'Dark theme',
  reconLabel: 'Reconstruction from charted data, not tracking footage',
  simLabelShort: 'Simulated from his real rates, not footage or tracking',
  simLabel: 'Simulated plays, built from his real rates. Not footage or tracking.',
  play: 'Play', pause: 'Pause', replay: 'Replay', speed: 'Speed', next: 'Next player', prev: 'Previous player',
  fieldUnavailable: 'The field animation engine has not loaded, so this play is shown as text only.',
  // week
  weekTitle: (w) => w ? `Week ${w} anytime touchdown board` : 'Anytime touchdown board',
  weekLede: 'Model chance that each receiver, tight end and running back scores at least one touchdown, with his expected red-zone work and the matchup factors that move the number most.',
  heroOf: (i, n) => `${i} of ${n}`,
  heroRank: (i) => `Number ${i} on the slate`,
  ciText: (lo, hi) => `80% range ${lo} to ${hi}, from uncertainty in his rates`,
  slateTitle: 'The slate',
  slateNote: (s, w) => `Built from data through ${s} week ${w}. Each chance assumes he plays.`,
  showInactive: (n) => `Show ${n} players not on the active roster`,
  heroNoPlay: 'No red-zone touchdown in his charted history yet, so there is no play to redraw.',
  heroLabelTop: 'Highest chance on the slate',
  heroFig: 'anytime TD chance (model)',
  expRz: (t, c) => `Expected red-zone targets ${t}, carries ${c}`,
  openPlayer: 'Player page', openMatchup: 'Matchup and simulator',
  filterGame: 'Game', filterTeam: 'Team', filterPos: 'Position', filterSort: 'Sort by', allGames: 'All games', allTeams: 'All teams', allPos: 'All',
  sortPtd: 'Touchdown chance', sortRzT: 'Expected red-zone targets', sortRzC: 'Expected red-zone carries',
  colPlayer: 'Player', colPtd: 'TD chance', colRzT: 'RZ targets', colRzC: 'RZ carries', colWhy: 'Biggest matchup factors',
  rowsShown: (n, total) => `Showing ${n} of ${total} players`,
  noRows: 'No player matches these filters. Clear a filter to see the full slate.',
  clearFilters: 'Clear filters',
  noWeek: 'This week\'s model output is not available yet, so the board is empty. Player and defence pages still work.',
  vs: 'vs', at: 'at',
  // player
  notFound: 'No player with this id is in the data. Go back to the board and pick a player from the list.',
  backToBoard: 'Back to the board',
  thisWeek: (w, opp) => `Week ${w} vs ${opp}`,
  noGameThisWeek: 'No game for him in the coming week.',
  statusNote: 'Latest 2026 roster status. The model assumes he plays.',
  keyFigures: 'Season to date',
  keyFiguresNote: (as) => `2026 through week ${as}. The tick on each bar is the median for his position: receivers with 30+ targets (RBs 20+) and backs with 50+ carries.`,
  posAvg: (pos) => `${pos} median`,
  posAvgNote: (n) => `Medians are across the players of his position in this app with at least ${n} in 2026.`,
  routesTitle: 'Routes and targets',
  routesNote: 'Route tree from charted targets. Each line is one target, drawn to its depth and side.',
  routes26: '2026 routes and coverages are not published until after the season, so 2026 targets appear on the target map but not the route tree.',
  fSeason: 'Season', fCov: 'Coverage', fMZ: 'Man or zone', fRZ: 'Red zone only', all: 'All', man: 'Man', zone: 'Zone',
  allSeasons: 'All seasons', targetsShown: (n) => `${n} targets`,
  routeTree: 'Route tree',
  rzCarryHeat: 'Red-zone carries by gap',
  targetsCount: (n, r) => `${n} targets match, ${r} with a charted route`,
  noRzTargets: 'No red-zone targets match these filters.',
  noRzCarries: 'No red-zone carries in this season.',
  routeTableTitle: 'Route by route, 2022–2025',
  routeTableNote: 'His targets by the route he ran, most-run first. Pale rows have fewer than 10 targets. The tick in the EPA column is the league average on that route.', targetMap: 'Target map', rzHeat: 'Red-zone targets',
  noTargets: 'No targets match these filters.',
  trendTitle: 'Week by week',
  sepTrend: 'Average separation at the catch point (yards)', yacTrend: 'YAC over expected per reception (yards)',
  ryoeTrend: 'Rush yards over expected per attempt', box8Trend: 'Share of carries against 8+ in the box',
  ngsSource: 'Next Gen Stats',
  ngsMin: 'Below the Next Gen Stats minimum for 2026', noNgs: 'No Next Gen Stats weeks for this season.',
  splitsTitle: 'Against each coverage',
  splitsNote: 'His results by the coverage the defence played, targets in brackets. Bars with fewer than 10 targets are pale: treat them as noise. The tick is the league average for his position against that coverage, 2023–2025.',
  splitPeriodAll: '2023–2025', splitPeriod25: '2025',
  metEpa: 'EPA per target', metCatch: 'Catch rate', metYpt: 'Yards per target', metTd: 'Touchdowns', metRz: 'Red-zone targets',
  smallSample: 'small sample',
  btkTitle: 'Broken tackles',
  rzTitle: 'Red-zone work',
  rzNote: 'How often he gets the ball inside the opponent 20, game by game in 2026.',
  rzNone: 'No 2026 games for him yet.',
  rzGamesT: 'Games with a red-zone target', rzGamesC: 'Games with a red-zone carry', rzGamesTd: 'Games with a touchdown',
  rzExpected: (opp) => `Expected this week vs ${opp}`, rzExpSubT: 'red-zone targets (model)', rzExpSubTC: 'red-zone targets / carries (model)',
  rzByWeekT: 'Red-zone targets by week', rzByWeekC: 'Red-zone carries by week',
  rzColNote: 'Blue columns are games in which he scored.',
  btkNote: 'Broken tackles per game (Pro Football Reference), receiving and rushing combined.',
  playsTitle: 'Every target and carry',
  playsNote: 'Pick a play to redraw it on the field.',
  pfAll: 'All', pfRz: 'Red zone', pfTd: 'Touchdowns', pfTgt: 'Targets', pfCar: 'Carries',
  showMore: (n) => `Show ${n} more`,
  noPlays: 'No plays match this filter.',
  loadingBundle: 'Loading his play history',
  // matchup
  matchupTitle: (name, opp) => `${name} against ${opp}`,
  pickDef: 'Defence', thisWeeksOpp: 'this week\'s opponent',
  schemeTitle: 'The defence\'s scheme',
  schemeNote: (opp, season, n) => `${opp}'s coverage on red-zone dropbacks in ${season}${isNum(n) ? `, ${n} charted plays` : ''}, against his results versus each coverage. Coverage types for 2026 are not public until after the season.`,
  mzTitle: (season) => `Man or zone in the red zone, ${season}`,
  famTitle: 'How the model reads the coverage',
  famNote: 'The model groups coverages into three families. Their share is the model\'s estimate of how often they play each family in the red zone; his target rate is how often he is targeted per route against that family compared with his own average, shrunk toward ×1.00 when his sample is small.',
  famNames: { MAN: 'Man', Z1: 'Single-high zone', Z2: 'Two-high zone' },
  boxNote: (opp) => `${opp} in 2026 to date. Rank 1 is the most allowed or the highest rate.`,
  rzTdPerTgt: (pos) => `Red-zone TD rate on ${pos} targets`,
  epaAllowedPos: (pos) => `EPA allowed per ${pos} target`,
  runBoxTitle: 'His carries by box count, 2022–2026',
  runBoxNote: (opp, box) => `Yards per carry, carries in brackets. ${opp} puts ${box} defenders in the box on runs in 2026.`,
  multOther: 'These are for his real opponent this week, not the defence picked above.',
  multApplied: 'applied', multContext: 'context only, not applied',
  teamVolume: 'Team volume',
  lambdaLine: 'Expected touchdowns:',
  lambdaHow: 'The chance of at least one is 1 minus e to the minus total.',
  defIndexNote: 'Coverage share is from 2025 (2026 coverage is not public yet). Everything else is 2026 to date. Pick a column heading to sort.',
  hcChanged: (a, b) => `New head coach: ${b} (2025: ${a}), so the 2025 coverage mix may not hold.`,
  hcSame: (a) => `Head coach ${a}, same as 2025.`,
  dcUnknown: 'Defensive play-caller changes are not in the data.',
  defCovNote: 'Share of dropbacks in each coverage, where the coverage was charted. The red zone is the opponent 20 and in.',
  passEpa: 'EPA allowed per dropback',
  defTdNote: 'Receiving and rushing touchdowns allowed per game in 2026, by the scorer\'s position. The tick marks the 2026 league average.',
  modelN: (n, seasons, base) => `Tested on ${n.toLocaleString()} player-games from ${seasons}, each predicted using only data from before that game. ${base} of them had a touchdown.`,
  calX: 'Predicted chance', calY: 'Actual rate',
  mModel: 'This model', mStd: 'His season-to-date TD rate', mPos: 'Position average',
  scoreTitle: 'Against simple baselines',
  scoreNote: 'Lower is better for both scores. The baselines are the naive forecasts a bettor might use instead.',
  hisEff: 'His results against it',
  colCov: 'Coverage', colShare: 'Their RZ share', colTg: 'His targets', colEpa: 'His EPA/target', colEdge: 'Edge',
  edgeUp: 'Advantage', edgeDown: 'Disadvantage', edgeEven: 'Even', edgeThin: 'Too few targets',
  edgeHow: 'Advantage or disadvantage compares his EPA per target against that coverage with his EPA per target against all coverages (2023–2025). Fewer than 10 targets is marked as too few.',
  boxTitle: 'Box, pressure and touchdowns allowed',
  boxAvg: 'Defenders in the box', blitz: 'Blitz rate', rushers: 'Pass rushers', rzTrips: 'Red-zone trips allowed per game', rzTd: 'Red-zone TD rate allowed',
  tdAllowedPos: (pos) => `TDs allowed to ${pos}s`,
  rankOf: (r, n) => `rank ${r} of ${n}, 1 = most`,
  runBox: 'His carries by box count',
  light: 'Light box (6 or fewer)', heavy: 'Heavy box (8 or more)', normal: 'Seven in the box',
  ypc: 'yards per carry', carriesN: (n) => `${n} carries`,
  simTitle: 'Simulator',
  simLede: 'Plays his game thousands of times from his real target and carry rates, the defence\'s red-zone coverage mix and his team\'s red-zone trips.',
  runSim: 'Run simulation', runAgain: 'Run again', simRunning: 'Simulating',
  simCount: (i, n) => `${i.toLocaleString()} of ${n.toLocaleString()} games`,
  simFinal: 'Simulated anytime TD chance',
  modelCmp: (w, opp) => `Model figure for week ${w} vs ${opp}`,
  modelOtherOpp: (opp) => `The model figure is for his real opponent, ${opp}. The simulator uses the defence you picked.`,
  distTitle: 'Touchdowns per simulated game',
  convTitle: 'How the estimate settled',
  multTitle: 'What moves his number',
  multNote: 'Each factor multiplies his expected touchdowns. Above 1 helps him, below 1 hurts.',
  simUnavailable: 'The simulator has not loaded yet. The scheme comparison on the left still works.',
  simError: 'The simulation could not run for this player and defence.',
  simLog: (n) => `Simulated game ${n.toLocaleString()}`,
  simLogLabel: 'Simulated games shown on the field',
  simComputing: (i, n) => `Simulating ${i.toLocaleString()} of ${n.toLocaleString()} games`,
  simSetup: (team, trips, t, c, opp) => `Against ${opp}, the model expects ${team} to reach the red zone ${trips} times, with ${t} red-zone targets and ${c} red-zone carries for him.`,
  simAnalytic: (opp) => `Model figure vs ${opp}`,
  simCaption: (what, cov, spot, res) => `Simulated: ${what}${cov ? ` against ${cov}` : ''}${spot ? ` from the ${spot}` : ''}, ${res}.`,
  simAnyRzT: 'Games with at least one red-zone target', simAnyRzC: 'Games with at least one red-zone carry', simTwoPlus: 'Two or more touchdowns',
  simNoRz: 'no red-zone touches',
  simGameLine: (t, c, td) => `${t} red-zone target${t === 1 ? '' : 's'} and ${c} red-zone carr${c === 1 ? 'y' : 'ies'}${td ? `, ${td} touchdown${td > 1 ? 's' : ''}` : ', no touchdown'}`,
  // defences
  defIndexTitle: 'Defences',
  defIndexLede: 'How each defence plays in the red zone and how many touchdowns it gives up to each position in 2026.',
  defTitle: (t) => `${t} defence`,
  defCovTitle: 'Coverage mix by season',
  defCovOverall: 'All pass plays', defCovRz: 'Red zone',
  def26Title: '2026 to date',
  defTdTitle: 'Who scores against them',
  defFacing: (w) => `Facing them in week ${w}`,
  defCoord: 'Defensive play caller changed since 2025',
  defCoordUnknown: 'Play-caller change since 2025: not known',
  defCoordNo: 'Same defensive play caller as 2025',
  tgtAllowed: 'Targets allowed', epaAllowed: 'EPA per target allowed', rushEpa: 'Rush EPA allowed per carry', explosive: 'Explosive play rate allowed',
  // about
  aboutTitle: 'About this app',
  aboutLede: 'Built for one reader: an NFL same-game-parlay bettor who wants to know which receivers and backs are most likely to score, and why.',
  sourcesTitle: 'Data sources',
  modelTitle: 'How well the model is calibrated',
  modelNote: 'Past player-games are grouped into tenths by predicted chance. On the dashed line, predicted and actual rates match; the short vertical lines show the likely range of each actual rate.',
  gapsTitle: 'Known gaps',
  gapsPlain: [
    '2026 routes and coverage types are published only after the season. This season\'s targets appear on the target maps, but route trees and coverage splits use 2022–2025, and each defence\'s coverage mix is from 2025.',
    'A team with a new head coach may no longer play its 2025 coverage mix. Defensive play-caller changes are not in the data, so only head-coach changes are flagged.',
    'Next Gen Stats cover only players above its volume minimums, so some players have no separation or YAC over expected.',
    'Broken tackles come from Pro Football Reference and are missing where it has no record for a player.',
    'Route labels changed in 2023 (outs split into quick and deep, swings added), so route counts before and after 2023 are not strictly comparable.',
    'Every chance assumes he plays. Roster status is the latest weekly roster; players not on the active roster are hidden from the board unless you choose to show them.',
  ],
  gapsLines: (w) => `Betting lines for week ${w} are not posted yet, so those games use team strength without a line.`,
  techNotes: 'Technical notes from the data build',
  estimatesTitle: 'Estimates, not guarantees',
  estimatesText: 'Every probability here is a model estimate built from past play. Injuries, game plans and late news are not in the touchdown estimates; tonight’s forecast wind is in the game simulator. A 40% chance means he does not score six times in ten. Bet only what you can afford to lose.',
  calPred: 'Predicted', calObs: 'Actual', brier: 'Brier score', logloss: 'Log loss', baseline: 'naive baseline',
  // ask
  askTitle: 'Ask about this player',
  askPlaceholder: 'For example: how does he win against Cover 1 in the red zone?',
  askBtn: 'Ask', askStop: 'Stop',
  askNote: 'Answers come from an AI reading only the numbers on this page. Check them against the charts.',
  askBusy: 'Thinking',
  askRate: (s) => `Too many questions in a short time. Try again in ${s} seconds.`,
  askFail: 'The answer could not be produced. Try asking again.',
  askSuggest: ['What is his best route against this defence?', 'How secure is his red-zone role?', 'Which numbers here rest on small samples?'],
  ascLabel: 'Question',
  byCoverage: 'By coverage',
  colActualRange: 'Actual range',
  colAirYds: 'Air yds',
  colBlitz: 'Blitz',
  colBox: 'Box',
  colBrierAll: 'Brier, all',
  colCarries: 'Carries',
  colCaught: 'Caught',
  colCoverage: 'Coverage',
  colDefence: 'Defence',
  colEpaPerTarget: 'EPA per target',
  colFamily: 'Family',
  colForecast: 'Forecast',
  colGame: 'Game',
  colLeague: 'League',
  colLeaguePg: 'League per game',
  colLogAll: 'Log loss, all',
  colOpponent: 'Opponent',
  colPerGame: 'Per game',
  colPlay: 'Play',
  colPlayerGames: 'Player-games',
  colPosition: 'Position',
  colRbTd: 'RB TD/g',
  colRedZone: 'Red zone',
  colResult: 'Result',
  colRoute: 'Route',
  colRzMan: 'RZ man 2025',
  colRzTargets: 'RZ targets',
  colRzTdRate: 'RZ TD rate',
  colRzTrips: 'RZ trips/g',
  colShare2: 'Share',
  colSimGames: 'Simulated games',
  colSituation: 'Situation',
  colSnaps: 'Snaps',
  colTD: 'TD',
  colTDs: 'TDs',
  colTargetRate: 'His target rate',
  colTargets: 'Targets',
  colTeTd: 'TE TD/g',
  colTouchdowns: 'Touchdowns',
  colWeek: 'Week',
  colWrTd: 'WR TD/g',
  defNotFound: 'Defence not found',
  loadingModel: 'Loading model validation',
  manOrZone: 'Man or zone',
  measure: 'Measure',
  noBtk: 'No broken-tackle weeks for this season.',
  noSplits: 'No coverage splits for this period.',
  period: 'Period',
  playerNotFound: 'Player not found',
  playsCtl: 'Plays',
  receiving: 'Receiving',
  rushing: 'Rushing',
  tableView: 'Table view',
  sources: ['Play-by-play 2016–2026, Next Gen Stats (separation, cushion, YAC over expected, rush yards over expected) and Pro Football Reference advanced stats (broken tackles, drops) via nflverse. nflverse code is MIT licensed.', 'FTN Data via nflverse: charting 2022–2026 (box count, blitzers, play action, catchable, contested and created receptions, drops) and participation 2023+ (route, coverage, man or zone), licensed CC-BY-SA 4.0.', 'Participation 2016–2025 via nflverse supplies the targeted receiver\'s route and the defence\'s coverage. 2026 participation is published after the season.', 'Schedules, spreads and totals via nflverse. Implied team totals come from the spread and total.', 'The field animations are reconstructions drawn from these charted fields (route, depth, side, coverage, box, result). They are not tracking data or footage.'],
};

const TEAMS = {ARI:'Arizona Cardinals',ATL:'Atlanta Falcons',BAL:'Baltimore Ravens',BUF:'Buffalo Bills',CAR:'Carolina Panthers',CHI:'Chicago Bears',CIN:'Cincinnati Bengals',CLE:'Cleveland Browns',DAL:'Dallas Cowboys',DEN:'Denver Broncos',DET:'Detroit Lions',GB:'Green Bay Packers',HOU:'Houston Texans',IND:'Indianapolis Colts',JAX:'Jacksonville Jaguars',KC:'Kansas City Chiefs',LA:'Los Angeles Rams',LAC:'Los Angeles Chargers',LV:'Las Vegas Raiders',MIA:'Miami Dolphins',MIN:'Minnesota Vikings',NE:'New England Patriots',NO:'New Orleans Saints',NYG:'New York Giants',NYJ:'New York Jets',PHI:'Philadelphia Eagles',PIT:'Pittsburgh Steelers',SEA:'Seattle Seahawks',SF:'San Francisco 49ers',TB:'Tampa Bay Buccaneers',TEN:'Tennessee Titans',WAS:'Washington Commanders'};
const ROUTE_NAMES = {HITCH:'hitch',OUT:'out',DEEP_OUT:'deep out',SLANT:'slant',IN:'in',CROSS:'crosser',POST:'post',CORNER:'corner',GO:'go',FLAT:'flat',SWING:'swing',SCREEN:'screen',ANGLE:'angle',WHEEL:'wheel',OTHER:'other route'};
const COV_NAMES = {C0:'Cover 0',C1:'Cover 1',C2:'Cover 2',C3:'Cover 3',C4:'Cover 4',C6:'Cover 6',C9:'Cover 9','2M':'2-man',PRE:'Prevent',OTH:'Other'};
const COV_ORDER = ['C0','C1','2M','C2','C3','C4','C6','C9','PRE','OTH'];
const MZ_NAMES = {M:'man', Z:'zone'};
const GAP_NAMES = {LE:'left end',LT:'left tackle',LG:'left guard',M:'middle',RG:'right guard',RT:'right tackle',RE:'right end'};
const PLAYSPEC_COLS = ["s","w","opp","d","tg","yl","k","rt","ay","pl","cv","mz","bx","pr","bl","fm","pe","res","yds","yac","td","epa","ca","ct","cr","dr","gap"];
const SMALL_N = 10;

/* ------------------------------------------------------------------ helpers */
const $ = (sel, root = document) => root.querySelector(sel);
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
    else if (k === 'dataset') Object.assign(e.dataset, v);
    else if (k === 'style') e.style.cssText = v;
    else if (k in e && typeof v !== 'string' && k !== 'list') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  append(e, kids);
  return e;
}
function append(e, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    e.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return e;
}
const SVGNS = 'http://www.w3.org/2000/svg';
function s(tag, attrs, ...kids) {
  const e = document.createElementNS(SVGNS, tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  for (const k of kids.flat(Infinity)) { if (k == null || k === false) continue; e.appendChild(k instanceof Node ? k : document.createTextNode(String(k))); }
  return e;
}
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const fmt = {
  pct: (v, d = 0) => isNum(v) ? `${(v * 100).toFixed(d)}%` : STRINGS.missing,
  num: (v, d = 1) => isNum(v) ? v.toFixed(d) : STRINGS.missing,
  int: (v) => isNum(v) ? Math.round(v).toLocaleString() : STRINGS.missing,
  signed: (v, d = 2) => isNum(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}` : STRINGS.missing,
  mult: (v) => isNum(v) ? `×${v.toFixed(2)}` : STRINGS.missing,
};
function fig(text, cls = '') { return h('span', { class: `fig ${cls}`.trim(), text }); }
function pick(o, keys, dflt = null) { if (!o) return dflt; for (const k of keys) { const v = o[k]; if (v !== undefined && v !== null) return v; } return dflt; }
function teamName(t) { return TEAMS[t] || t || ''; }
function windShort(w) { return `wind ${w.wind} mph${w.gust ? `, gusts ${w.gust}` : ''}`; }
// wind plus the chance of rain or snow, which the engine plays out in that share of simulated games
function wxShort(w) { const p = isNum(+w.precip) ? +w.precip : 0; return `${windShort(w)}${p > 0 ? `, ${/snow/i.test(w.label || '') ? 'snow' : 'rain'} ${Math.round(p)}%` : ''}`; }
function teamShort(t) { const n = teamName(t); return n.split(' ').pop() || t; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function bucketOf(id) { let n = 0; for (const c of String(id)) n += c.charCodeAt(0); return n % 16; }
function asList(x, keys = ['players', 'rows', 'games', 'items', 'data']) {
  if (Array.isArray(x)) return x;
  if (x && typeof x === 'object') { for (const k of keys) if (Array.isArray(x[k])) return x[k]; return Object.values(x).filter((v) => v && typeof v === 'object' && !Array.isArray(v)); }
  return [];
}
function asMap(x, key) { const m = new Map(); for (const r of asList(x)) if (r && r[key] != null) m.set(String(r[key]), r); if (x && !Array.isArray(x) && !m.size) for (const [k, v] of Object.entries(x)) if (v && typeof v === 'object') m.set(k, v); return m; }

const prefs = {
  get(k, d) { try { const v = localStorage.getItem('lathe.nfl.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('lathe.nfl.' + k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};
const reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

/* ------------------------------------------------------------------ data */
const store = { players: null, P: new Map(), week: null, W: new Map(), weekMeta: {}, schedule: [], D: new Map(), O: new Map(), league: null, model: null, errors: {} };
const bundles = new Map();
const CORE = [
  ['players', 'data/players.json', 'players'],
  ['week', 'data/week.json', 'this week\'s model'],
  ['schedule', 'data/schedule.json', 'schedule'],
  ['defenses', 'data/defenses.json', 'defences'],
  ['offenses', 'data/offenses.json', 'offences'],
  ['league', 'data/league.json', 'league averages'],
];

async function fetchJSON(url, onFrac) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const total = Number(r.headers.get('content-length')) || 0;
  if (!r.body || !total || !r.body.getReader) { const j = await r.json(); onFrac && onFrac(1); return j; }
  const reader = r.body.getReader(); const chunks = []; let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length; onFrac && onFrac(Math.min(1, got / total));
  }
  const buf = new Uint8Array(got); let o = 0; for (const c of chunks) { buf.set(c, o); o += c.length; }
  onFrac && onFrac(1);
  return JSON.parse(new TextDecoder().decode(buf));
}

async function loadCore() {
  const fr = new Array(CORE.length).fill(0); let done = 0;
  const bar = $('#boot-progress'); const status = $('#boot-status');
  const paint = (label) => {
    const p = Math.round(fr.reduce((a, b) => a + b, 0) / CORE.length * 100);
    if (bar) { bar.setAttribute('aria-valuenow', p); bar.firstElementChild.style.width = p + '%'; }
    if (status && label) status.textContent = STRINGS.loadingFile(label, done, CORE.length);
  };
  paint(CORE[0][2]);
  await Promise.all(CORE.map(async ([key, url, label], i) => {
    try {
      const j = await fetchJSON(url, (f) => { fr[i] = f; paint(label); });
      ingest(key, j);
    } catch (e) { store.errors[key] = String(e.message || e); fr[i] = 1; }
    done++; paint(label);
  }));
}

function ingest(key, j) {
  if (key === 'players') { store.players = asList(j); for (const p of store.players) store.P.set(String(p.id), p); }
  else if (key === 'week') {
    store.week = asList(j); for (const w of store.week) store.W.set(String(w.id), w);
    if (j && !Array.isArray(j)) store.weekMeta = { season: j.season, week: j.week, generated: j.generated, as_of: j.as_of, note: j.note };
  }
  else if (key === 'schedule') store.schedule = asList(j, ['games', 'rows', 'items']);
  else if (key === 'defenses') store.D = asMap(j, 'team');
  else if (key === 'offenses') store.O = asMap(j, 'team');
  else if (key === 'league') store.league = j;
}
function kickoffDate(g) { const k = g && (g.kickoff_utc || g.kickoff); if (!k) return null; const iso = /T\d\d:\d\dZ$/.test(k) ? k.replace('Z', ':00Z') : k; const d = new Date(iso); return isNaN(d) ? null : d; }

function getBundle(id, onFrac) {
  const b = bucketOf(id);
  if (!bundles.has(b)) bundles.set(b, fetchJSON(`data/p_b/${b}.json`, onFrac).catch((e) => { bundles.delete(b); throw e; }));
  return bundles.get(b).then((j) => {
    const d = j[id]; if (!d) return null;
    if (!d._rows) {
      const cols = j.cols || PLAYSPEC_COLS;
      d._cols = cols;
      d._rows = (d.plays || []).map((r) => { const o = { _raw: r }; cols.forEach((c, i) => { o[c] = r[i]; }); return o; });
    }
    return d;
  });
}
let modelP = null;
function getModel() { if (!modelP) modelP = fetchJSON('data/model.json').catch((e) => { modelP = null; throw e; }); return modelP; }

const asOf = () => {
  const a = (store.league && store.league.as_of) || store.weekMeta.as_of;
  if (a && typeof a === 'object') return { season: a.season || 2026, week: a.week };
  if (isNum(a)) return { season: 2026, week: a };
  return { season: 2026, week: null };
};
function thisWeek() {
  if (isNum(store.weekMeta.week)) return store.weekMeta.week;
  const ws = store.schedule.map((g) => g.week).filter(isNum);
  return ws.length ? Math.min(...ws) : null;
}
function gamesThisWeek() {
  const ids = new Set((store.week || []).map((r) => r.game).filter(Boolean));
  const byId = new Map(store.schedule.map((g) => [g.game_id, g]));
  if (ids.size) return [...ids].map((id) => byId.get(id) || gameFromId(id)).filter(Boolean).sort((a, b) => (kickoffDate(a) || 0) - (kickoffDate(b) || 0));
  const w = thisWeek(); return store.schedule.filter((g) => w == null || g.week === w);
}
function gameFromId(id) { const m = /^(\d{4})_(\d+)_([A-Z]+)_([A-Z]+)(?:_(V\d))?$/.exec(id || ''); return m ? { game_id: id, season: +m[1], week: +m[2], away: m[3], home: m[4], variant: m[5] ? m[5].toLowerCase() : null } : null; }
function gameFor(team) { return gamesThisWeek().find((g) => g.home === team || g.away === team) || null; }
function oppFor(team) { const g = gameFor(team); return g ? (g.home === team ? g.away : g.home) : null; }
// Position medians across the players in this app (2026), with a volume floor so part-timers do not drag them.
const REC_KEYS = ['tgt_share', 'rz_tgt_share', 'rz_targets', 'targets', 'sep', 'yac_oe', 'catch_rate', 'contested_rate', 'created_rate', 'drop_rate', 'epa_per_target', 'adot', 'air_share', 'btk_rec'];
const RUSH_KEYS = ['carries', 'rz_carries', 'gl5_carries', 'rz_carry_share', 'ryoe_pa', 'epa_per_rush', 'btk_rush', 'rush_eff'];
const recFloor = (pos) => (pos === 'RB' ? 20 : 30);
const RUSH_FLOOR = 50, TOUCH_FLOOR = 40;
function computePosMedians() {
  const med = (xs) => { if (!xs.length) return null; const a = xs.slice().sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
  const out = {};
  for (const pos of ['WR', 'TE', 'RB']) {
    const ps = (store.players || []).filter((p) => p.pos === pos);
    const o = {};
    for (const k of REC_KEYS) o[k] = med(ps.filter((p) => (p.targets || 0) >= recFloor(pos)).map((p) => p[k]).filter(isNum));
    for (const k of RUSH_KEYS) o[k] = pos === 'RB' ? med(ps.filter((p) => (p.carries || 0) >= RUSH_FLOOR).map((p) => p[k]).filter(isNum)) : null;
    o.btk_per_touch = med(ps.filter((p) => (p.targets || 0) + (p.carries || 0) >= TOUCH_FLOOR).map((p) => p.btk_per_touch).filter(isNum));
    out[pos] = o;
  }
  store.posMed = out;
}
function posAvg(pos, key) { const v = store.posMed && store.posMed[pos] ? store.posMed[pos][key] : null; return isNum(v) ? v : null; }
const priors = () => (store.league && store.league.priors_2023_2025) || {};
function covPrior(code, pos, metric) { const pr = priors(); const src = code === 'M' || code === 'Z' ? pr.by_mz : pr.by_cov; const v = src && src[code] && src[code][pos] ? src[code][pos][metric] : null; return isNum(v) ? v : null; }
const STATUS_NAMES = { ACT: 'Active', RES: 'Reserve or injured list', INA: 'Inactive last week', DEV: 'Practice squad', CUT: 'Released', NOT_ON_ROSTER: 'Not on a roster' };

/* ------------------------------------------------------------------ modules */
const Mods = { field: null, sim: null, fieldErr: null, simErr: null };
const modsReady = {
  field: import('./js/field.js').then((m) => { Mods.field = m.default && !m.drawField ? m.default : m; return Mods.field; }).catch((e) => { Mods.fieldErr = e; return null; }),
  sim: import('./js/sim.js').then((m) => { Mods.sim = m.default && !m.simulateGame ? m.default : m; return Mods.sim; }).catch((e) => { Mods.simErr = e; return null; }),
};
const theme = () => document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';

const ENGINE_KEYS = ['__lfField', '__lfPlay', '__lfRouteTree', '__lfTargetMap', '__lfHeat'];
const Field = {
  clear(el) { for (const k of ENGINE_KEYS) { const o = el[k]; if (o && typeof o.destroy === 'function') { try { o.destroy(); } catch (e) { reportSoft(e); } } } el.replaceChildren(); },
  call(name, el, ...args) {
    const f = Mods.field; const fn = f && f[name];
    if (typeof fn !== 'function') return null;
    this.clear(el);
    try { return fn(el, ...args); } catch (e) { reportSoft(e); return null; }
  },
  draw(el, opts = {}) { return this.call('drawField', el, { theme: theme(), ...opts }); },
  animate(el, row, o = {}) {
    return this.call('animatePlay', el, row, {
      theme: theme(), focus: o.pos || o.label ? { pos: o.pos, name: o.label } : undefined, sep: isNum(o.sep) ? o.sep : undefined,
      label: o.simulated ? STRINGS.simLabelShort : STRINGS.reconLabel, simulated: !!o.simulated,
      autoplay: o.autoplay !== false, loop: !!o.loop, speed: o.speed || 1, controls: o.controls !== false,
      maxHeight: o.maxHeight, aspect: o.aspect,
      onEnd: o.onEnd ? (ev) => { if (!ev || !ev.loop) o.onEnd(ev); } : undefined,
    });
  },
  routeTree(el, rows, opts = {}) { return this.call('drawRouteTree', el, rows, { theme: theme(), ...opts }); },
  targetMap(el, rows, opts = {}) { return this.call('drawTargetMap', el, rows, { theme: theme(), mode: 'depth', ...opts }); },
  heat(el, rows, opts = {}) { return this.call('drawHeat', el, rows, { theme: theme(), kind: 'targets', ...opts }); },
};
function reportSoft(e) { (window.__lathe.soft || (window.__lathe.soft = [])).push(String(e && e.stack || e)); }

/* ------------------------------------------------------------------ view lifecycle */
let cleanups = [];
const onCleanup = (fn) => cleanups.push(fn);
function runCleanup() { for (const fn of cleanups.splice(0)) { try { fn(); } catch (e) { reportSoft(e); } } }
window.__lathe = { ready: null, soft: [] };

function observeWidth(el, fn) {
  let last = 0, raf = 0;
  const ro = new ResizeObserver((ents) => {
    const w = Math.round(ents[0].contentRect.width);
    if (w && Math.abs(w - last) > 2) { last = w; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => fn(w)); }
  });
  ro.observe(el); onCleanup(() => ro.disconnect());
}

/* ------------------------------------------------------------------ play text */
function rowObj(r, cols = PLAYSPEC_COLS) { if (!Array.isArray(r)) return r; const o = { _raw: r }; cols.forEach((c, i) => { o[c] = r[i]; }); return o; }
function downText(p) { const d = ['', '1st', '2nd', '3rd', '4th'][p.d] || ''; if (!d) return ''; const goal = isNum(p.yl) && isNum(p.tg) && p.tg >= p.yl; return `${d} & ${goal ? 'goal' : p.tg}`; }
function spotText(p) {
  if (!isNum(p.yl)) return '';
  if (p.yl === 50) return 'midfield';
  return p.yl < 50 ? `${p.opp || 'opp'} ${p.yl}` : `own ${100 - p.yl}`;
}
function playWhat(p) {
  if (p.k === 'R') return `Run${p.gap ? `, ${GAP_NAMES[p.gap] || p.gap}` : ''}`;
  const rt = p.rt ? ROUTE_NAMES[p.rt] || p.rt.toLowerCase() : 'target';
  const ay = isNum(p.ay) ? `, ${p.ay} air yd${Math.abs(p.ay) === 1 ? '' : 's'}` : '';
  return `${rt.charAt(0).toUpperCase()}${rt.slice(1)}${ay}`;
}
function playResult(p) {
  const yds = isNum(p.yds) ? `${p.yds} yd${Math.abs(p.yds) === 1 ? '' : 's'}` : '';
  let r;
  if (p.k === 'R' || p.res === 'R') r = yds;
  else if (p.res === 'C') r = `Caught, ${yds}`;
  else if (p.res === 'X') r = 'Intercepted';
  else r = p.dr ? 'Dropped' : 'Incomplete';
  return p.td ? `${r}, touchdown` : r;
}
function covText(p) { if (!p.cv && !p.mz) return ''; return [COV_NAMES[p.cv] || p.cv, p.mz ? MZ_NAMES[p.mz] : null].filter(Boolean).join(', '); }
function playSentence(p) {
  const parts = [`${p.s} week ${p.w} vs ${p.opp}`];
  const sit = [downText(p), spotText(p) && `at the ${spotText(p)}`].filter(Boolean).join(' ');
  if (sit) parts.push(sit);
  let line = `${parts.join(', ')}. ${playWhat(p)}. ${playResult(p)}.`;
  const c = covText(p); if (c) line += ` ${c.charAt(0).toUpperCase()}${c.slice(1)}.`;
  return line;
}

/* ------------------------------------------------------------------ field stage */
function fieldStage({ label = STRINGS.reconLabel, simulated = false, cls = '' } = {}) {
  const stage = h('div', { class: 'field' });
  const tag = h('p', { class: `stage-tag${simulated ? ' is-sim' : ''}`, text: label });
  const cap = h('p', { class: 'stage-cap', 'aria-live': 'polite' });
  const controls = h('div', { class: 'stage-controls', hidden: true });
  const root = h('figure', { class: `stage ${cls}`.trim() }, stage, h('figcaption', { class: 'stage-foot' }, tag, cap));
  let ctrl = null;
  const api = {
    root, stage, cap, controls,
    show(row, opts = {}) {
      api.stop();
      const p = rowObj(row);
      cap.textContent = opts.caption || playSentence(p);
      ctrl = Field.animate(stage, p._raw || row, { ...opts, simulated });
      if (!ctrl) { if (!Mods.field) cap.textContent += ` ${STRINGS.fieldUnavailable}`; return null; }
      return ctrl;
    },
    stop() { if (ctrl) { try { ctrl.destroy && ctrl.destroy(); } catch (e) { reportSoft(e); } } ctrl = null; },
    get controller() { return ctrl; },
  };
  onCleanup(() => api.stop());
  return api;
}

/* ------------------------------------------------------------------ charts (small SVG) */
let tipEl = null;
function tip(show, x, y, lines) {
  if (!tipEl) { tipEl = h('div', { class: 'tip', role: 'status' }); document.body.appendChild(tipEl); }
  if (!show) { tipEl.hidden = true; return; }
  tipEl.replaceChildren(...lines.map((l, i) => h('div', { class: i ? 'tip-l' : 'tip-h', text: l })));
  tipEl.hidden = false;
  const r = tipEl.getBoundingClientRect();
  const left = clamp(x + 12, 4, window.innerWidth - r.width - 4);
  const top = y - r.height - 10 < 4 ? y + 14 : y - r.height - 10;
  tipEl.style.left = `${left + window.scrollX}px`; tipEl.style.top = `${top + window.scrollY}px`;
}
function hoverable(node, lines) {
  node.setAttribute('tabindex', '0'); node.setAttribute('role', 'img'); node.setAttribute('aria-label', lines.join(', '));
  const at = (ev) => { const r = node.getBoundingClientRect(); return ev && ev.clientX != null ? [ev.clientX, ev.clientY] : [r.left + r.width / 2, r.top]; };
  node.addEventListener('pointerenter', (ev) => tip(true, ...at(ev), lines));
  node.addEventListener('pointermove', (ev) => tip(true, ...at(ev), lines));
  node.addEventListener('pointerleave', () => tip(false));
  node.addEventListener('focus', () => tip(true, ...at(), lines));
  node.addEventListener('blur', () => tip(false));
}
function niceTicks(lo, hi, n = 4) {
  if (lo === hi) { hi = lo + 1; }
  const span = hi - lo; const step0 = span / n; const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((st) => span / st <= n) || mag * 10;
  const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) out.push(+v.toFixed(10));
  return out;
}
function tableView(caption, head, rows) {
  return h('details', { class: 'tview' }, h('summary', { text: STRINGS.tableView }),
    h('div', { class: 'scroll' }, h('table', { class: 'tbl' }, h('caption', { class: 'sr', text: caption }),
      h('thead', null, h('tr', null, head.map((c) => h('th', { scope: 'col', text: c })))),
      h('tbody', null, rows.map((r) => h('tr', null, r.map((c) => h('td', { text: c }))))))));
}

// Line chart: points [{x, xl, y, tip:[...]}], one series, optional reference {y, label}
function lineChart(el, { points, fmtY = (v) => fmt.num(v, 1), ref, height = 150, yZero = false, title }) {
  const draw = (W) => {
    el.replaceChildren();
    if (!points.length) return;
    const H = height, m = { l: 36, r: 12, t: 12, b: 24 };
    const ys = points.map((p) => p.y).concat(ref && isNum(ref.y) ? [ref.y] : []);
    let lo = Math.min(...ys), hi = Math.max(...ys); if (yZero) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
    const pad = (hi - lo) * 0.12 || 0.5; lo -= pad; hi += pad;
    const ticks = niceTicks(lo, hi, 3);
    lo = Math.min(lo, ticks[0]); hi = Math.max(hi, ticks[ticks.length - 1]);
    const xs = points.map((p) => p.x); const x0 = Math.min(...xs), x1 = Math.max(...xs);
    const X = (x) => m.l + (x1 === x0 ? 0.5 : (x - x0) / (x1 - x0)) * (W - m.l - m.r);
    const Y = (y) => m.t + (1 - (y - lo) / (hi - lo)) * (H - m.t - m.b);
    const svg = s('svg', { class: 'chart', width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': title || '' });
    for (const t of ticks) {
      svg.appendChild(s('line', { class: 'grid', x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t) }));
      svg.appendChild(s('text', { class: 'tick', x: m.l - 6, y: Y(t) + 4, 'text-anchor': 'end' }, fmtY(t)));
    }
    const lw = Math.max(...points.map((p) => String(p.xl).length)) * 7 + 14;
    const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor((W - m.l - m.r) / lw))));
    const lastI = points.length - 1;
    points.forEach((p, i) => { if (i === lastI || (i % every === 0 && lastI - i >= every)) svg.appendChild(s('text', { class: 'tick', x: X(p.x), y: H - 6, 'text-anchor': 'middle' }, p.xl)); });
    if (ref && isNum(ref.y)) {
      svg.appendChild(s('line', { class: 'refline', x1: m.l, x2: W - m.r, y1: Y(ref.y), y2: Y(ref.y) }));
      svg.appendChild(s('text', { class: 'reflabel', x: m.l + 4, y: Y(ref.y) - 5, 'text-anchor': 'start' }, `${ref.label} ${fmtY(ref.y)}`));
    }
    const d = points.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
    svg.appendChild(s('path', { class: 'line', d }));
    points.forEach((p, i) => {
      const last = i === points.length - 1;
      const g = s('g', { class: 'pt' }, s('circle', { class: 'hit', cx: X(p.x), cy: Y(p.y), r: 12 }), s('circle', { class: last ? 'dot dot-end' : 'dot', cx: X(p.x), cy: Y(p.y), r: last ? 4.5 : 3 }));
      hoverable(g, p.tip || [p.xl, fmtY(p.y)]);
      svg.appendChild(g);
    });
    const lp = points[points.length - 1];
    svg.appendChild(s('text', { class: 'endlabel', x: Math.min(X(lp.x), W - m.r), y: Y(lp.y) - 9, 'text-anchor': 'end' }, fmtY(lp.y)));
    el.appendChild(svg);
  };
  observeWidth(el, draw);
}

// Horizontal bars: rows [{label, value, n, dim, tip, ref}] with zero baseline (handles negatives)
function hbars(el, { rows, fmtV = (v) => fmt.num(v, 2), domain, title, refLabel }) {
  const draw = (W) => {
    el.replaceChildren();
    if (!rows.length) return;
    const lab = Math.min(120, Math.max(78, W * 0.26)), valW = 56, rowH = 30;
    const H = rows.length * rowH + 8;
    const vals = rows.map((r) => r.value).filter(isNum).concat(rows.map((r) => r.ref).filter(isNum));
    let lo = domain ? domain[0] : Math.min(0, ...vals), hi = domain ? domain[1] : Math.max(0, ...vals);
    if (lo === hi) hi = lo + 1;
    const x0 = lab + 8, x1 = W - valW;
    const X = (v) => x0 + (v - lo) / (hi - lo) * (x1 - x0);
    const svg = s('svg', { class: 'chart', width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': title || '' });
    svg.appendChild(s('line', { class: 'axis', x1: X(0), x2: X(0), y1: 2, y2: H - 4 }));
    rows.forEach((r, i) => {
      const y = 4 + i * rowH, cy = y + rowH / 2;
      const g = s('g', { class: r.dim ? 'hb is-dim' : 'hb' });
      g.appendChild(s('rect', { class: 'hit', x: 0, y, width: W, height: rowH, fill: 'transparent' }));
      g.appendChild(s('text', { class: 'rowlabel', x: lab, y: cy + 4, 'text-anchor': 'end' }, r.label));
      if (isNum(r.value)) {
        const a = X(Math.min(0, r.value)), b = X(Math.max(0, r.value)); const w = Math.max(1, b - a);
        const bh = 14, rad = Math.min(4, w / 2);
        // rounded at data end only
        const pos = r.value >= 0; const top = cy - bh / 2;
        const path = pos
          ? `M${a},${top}H${a + w - rad}Q${a + w},${top} ${a + w},${top + rad}V${top + bh - rad}Q${a + w},${top + bh} ${a + w - rad},${top + bh}H${a}Z`
          : `M${b},${top}H${a + rad}Q${a},${top} ${a},${top + rad}V${top + bh - rad}Q${a},${top + bh} ${a + rad},${top + bh}H${b}Z`;
        g.appendChild(s('path', { class: 'bar', d: path }));
        g.appendChild(s('text', { class: 'barval', x: W - 4, y: cy + 4, 'text-anchor': 'end' }, fmtV(r.value)));
      } else g.appendChild(s('text', { class: 'barval', x: W - 4, y: cy + 4, 'text-anchor': 'end' }, STRINGS.missing));
      if (isNum(r.ref)) g.appendChild(s('line', { class: 'reftick', x1: X(r.ref), x2: X(r.ref), y1: cy - 11, y2: cy + 11 }));
      hoverable(g, r.tip || [r.label, fmtV(r.value)]);
      svg.appendChild(g);
    });
    el.appendChild(svg);
  };
  observeWidth(el, draw);
}

// Columns: rows [{label, value, tip}] baseline 0
function columns(el, { rows, fmtV = (v) => fmt.int(v), height = 140, title, labelEvery, integer }) {
  const draw = (W) => {
    el.replaceChildren();
    if (!rows.length) return;
    const H = height, m = { l: 28, r: 6, t: 16, b: 22 };
    const hi = Math.max(1, ...rows.map((r) => r.value || 0));
    let ticks = niceTicks(0, hi, 3); if (integer) { ticks = ticks.filter((t) => Number.isInteger(t)); if (ticks.length < 2) ticks = [0, Math.ceil(hi)]; }
    const top = Math.max(hi, ticks[ticks.length - 1]);
    const band = (W - m.l - m.r) / rows.length; const bw = Math.min(24, Math.max(3, band - 2));
    const Y = (v) => m.t + (1 - v / top) * (H - m.t - m.b);
    const svg = s('svg', { class: 'chart', width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': title || '' });
    for (const t of ticks) { svg.appendChild(s('line', { class: 'grid', x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t) })); svg.appendChild(s('text', { class: 'tick', x: m.l - 5, y: Y(t) + 4, 'text-anchor': 'end' }, fmtV(t))); }
    const every = labelEvery || Math.max(1, Math.ceil(rows.length / Math.max(2, Math.floor((W - 40) / 26))));
    rows.forEach((r, i) => {
      const cx = m.l + band * i + band / 2; const v = r.value || 0; const y = Y(v); const hgt = Y(0) - y;
      const g = s('g', { class: 'col' });
      g.appendChild(s('rect', { class: 'hit', x: cx - band / 2, y: m.t, width: band, height: H - m.t - m.b, fill: 'transparent' }));
      if (hgt > 0.5) {
        const rad = Math.min(4, bw / 2, hgt); const x = cx - bw / 2;
        g.appendChild(s('path', { class: r.accent ? 'bar bar-accent' : 'bar', d: `M${x},${Y(0)}V${y + rad}Q${x},${y} ${x + rad},${y}H${x + bw - rad}Q${x + bw},${y} ${x + bw},${y + rad}V${Y(0)}Z` }));
      }
      if (i % every === 0) g.appendChild(s('text', { class: 'tick', x: cx, y: H - 6, 'text-anchor': 'middle' }, r.label));
      if (r.showValue) g.appendChild(s('text', { class: 'barval', x: cx, y: y - 5, 'text-anchor': 'middle' }, fmtV(v)));
      hoverable(g, r.tip || [r.label, fmtV(v)]);
      svg.appendChild(g);
    });
    svg.appendChild(s('line', { class: 'axis', x1: m.l, x2: W - m.r, y1: Y(0), y2: Y(0) }));
    el.appendChild(svg);
  };
  observeWidth(el, draw);
}

// Segmented bar: parts [{label, value}] sums to ~1
function segBar(parts, { title } = {}) {
  const wrap = h('div', { class: 'seg', role: 'img', 'aria-label': `${title || ''}: ${parts.map((p) => `${p.label} ${fmt.pct(p.value)}`).join(', ')}` });
  const tot = parts.reduce((a, p) => a + (p.value || 0), 0) || 1;
  parts.forEach((p) => {
    if (!p.value) return;
    const part = h('span', { class: `seg-part ${p.cls || ''}`, style: `flex-grow:${p.value / tot}` });
    if (p.value / tot >= 0.09) part.appendChild(h('span', { class: 'seg-lab fig', text: fmt.pct(p.value / tot) }));
    hoverable(part, [p.label, fmt.pct(p.value / tot, 1)]);
    wrap.appendChild(part);
  });
  return wrap;
}
function segLegend(parts) { return h('ul', { class: 'seg-legend' }, parts.filter((p) => p.value).map((p) => h('li', null, h('span', { class: `sw ${p.cls || ''}`, 'aria-hidden': 'true' }), p.label))); }
const covCls = (c) => `cv-${c}`;

/* ------------------------------------------------------------------ shared bits */
function section(title, note, ...kids) {
  const id = 's-' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return h('section', { class: 'sec', 'aria-labelledby': id }, h('div', { class: 'sec-head' }, h('h2', { id, text: title }), note ? h('p', { class: 'sec-note', text: note }) : null), ...kids);
}
function segmented(name, options, value, onChange) {
  const g = h('div', { class: 'segctl', role: 'radiogroup', 'aria-label': name });
  const btns = options.map(([v, label]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(v === value), class: 'segbtn', text: label, dataset: { v: String(v) } }));
  btns.forEach((b, i) => b.addEventListener('click', () => { btns.forEach((x) => x.setAttribute('aria-checked', String(x === b))); onChange(options[i][0]); }));
  g.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const i = btns.findIndex((b) => b.getAttribute('aria-checked') === 'true'); const j = (i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length;
    btns[j].click(); btns[j].focus(); e.preventDefault();
  });
  append(g, btns);
  return g;
}
function selectCtl(label, options, value, onChange, cls = '') {
  const id = 'f-' + Math.random().toString(36).slice(2, 8);
  const sel = h('select', { id, class: 'sel' }, options.map(([v, t]) => h('option', { value: String(v), text: t, selected: String(v) === String(value) })));
  sel.addEventListener('change', () => onChange(sel.value));
  return h('div', { class: `ctl ${cls}`.trim() }, h('label', { for: id, class: 'ctl-label', text: label }), sel);
}
function checkCtl(label, checked, onChange) {
  const id = 'c-' + Math.random().toString(36).slice(2, 8);
  const inp = h('input', { type: 'checkbox', id, checked });
  inp.addEventListener('change', () => onChange(inp.checked));
  return h('label', { class: 'check', for: id }, inp, h('span', { text: label }));
}
function progressNote(text) {
  const bar = h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 0, 'aria-label': text }, h('span'));
  const el = h('div', { class: 'inline-load' }, h('p', { text }), bar);
  return { el, set(f) { const p = Math.round(f * 100); bar.setAttribute('aria-valuenow', p); bar.firstElementChild.style.width = p + '%'; } };
}
function errorBox(msg) { return h('div', { class: 'note note-warn', role: 'alert' }, h('p', { text: msg })); }
function link(href, text, cls) { return h('a', { href, class: cls, text }); }
function ptdBar(v) { return h('span', { class: 'pbar', 'aria-hidden': 'true' }, h('span', { style: `width:${clamp((v || 0) * 100, 0, 100)}%` })); }

// Matchup factors for a week row: applied multipliers (not the global calibration term) plus the team-volume context.
const MULT_NAMES = { scheme_fit: 'Coverage fit', pos_td_allowed: 'Touchdowns allowed to his position', box_rush: 'Box count on runs', blitz_rec: 'Blitz rate', calibration: 'Position calibration', implied_total: 'Team total' };
function multEntries(w) {
  const m = (w && w.multipliers) || {};
  return Object.entries(m).map(([k, v]) => ({ key: k, name: MULT_NAMES[k] || k.replace(/_/g, ' '), value: isNum(v) ? v : pick(v, ['value', 'mult']), used: v && typeof v === 'object' ? v.used !== false : true, applied: v && typeof v === 'object' ? pick(v, ['applied_value']) : null, reason: v && typeof v === 'object' ? pick(v, ['reason', 'why', 'text'], '') : '' }));
}
function topFactors(w, n = 2) {
  if (!w) return [];
  const out = multEntries(w).filter((f) => f.key !== 'calibration' && f.used && isNum(f.value) && Math.abs(Math.log(f.value)) >= 0.01)
    .sort((a, b) => Math.abs(Math.log(b.value)) - Math.abs(Math.log(a.value)));
  const c = w.context;
  if (c && c.reason && isNum(c.itt)) out.push({ key: 'context', name: MULT_NAMES.implied_total, itt: c.itt, value: isNum(c.league_itt) && c.league_itt ? c.itt / c.league_itt : 1, reason: c.reason, ctx: true });
  return out.slice(0, n);
}
function factorLine(f) {
  return h('li', { class: f.value >= 1 ? 'fx up' : 'fx down' },
    h('span', { class: 'fx-m fig', text: f.ctx ? `${fmt.num(f.itt, 1)} pts` : fmt.mult(f.value), title: f.ctx ? 'Implied team total' : f.name }),
    h('span', { class: 'fx-r', text: f.reason || f.name }));
}
const pLabel = (p) => `${p.pos}, ${p.team}`;
function kickoffText(g) {
  const d = kickoffDate(g); if (!d) return '';
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d);
}
function gameLabel(g) { return g ? `${g.away} at ${g.home}` : ''; }

/* ------------------------------------------------------------------ view: week */
function weekRows() {
  return (store.week || []).map((w) => {
    const p = store.P.get(String(w.id)) || null;
    return { w, p, id: String(w.id), name: (p && p.name) || w.name, short: (p && p.short) || w.short || w.name, pos: (p && p.pos) || w.pos, team: (p && p.team) || w.team, status: w.status || (p && p.status) || null };
  }).filter((r) => r.name && r.pos);
}
const isActive = (r) => !r.status || r.status === 'ACT';
function statusTag(r) { return isActive(r) ? null : h('span', { class: 'status-tag', text: STATUS_NAMES[r.status] || r.status }); }
function nameLink(r, cls) { return r.p ? link(`#p-${r.id}`, r.name, cls) : h('span', { class: cls, text: r.name }); }

function viewWeek(main) {
  const W = thisWeek();
  const as = asOf();
  const head = h('header', { class: 'page-head' }, h('h1', { text: STRINGS.weekTitle(W) }), h('p', { class: 'lede', text: STRINGS.weekLede }));
  main.append(head);
  const gcard = weekGameCard(); if (gcard) main.append(gcard);
  if (store.errors.week || !store.week || !store.week.length) {
    main.append(errorBox(STRINGS.noWeek));
    window.__lathe.ready = 'week';
    return;
  }
  const rows = weekRows();
  const ranked = rows.filter(isActive).sort((a, b) => (b.w.p_td || 0) - (a.w.p_td || 0));

  // hero: a real red-zone touchdown of the top players, redrawn
  const hero = h('section', { class: 'hero', 'aria-label': STRINGS.heroLabelTop });
  const stage = fieldStage({ cls: 'stage-hero' });
  const side = h('div', { class: 'hero-side' });
  hero.append(stage.root, side);
  main.append(hero);
  const heroList = ranked.filter((r) => r.p).slice(0, 5);
  let hi = 0, heroToken = 0;
  const showHero = async (i) => {
    if (!heroList.length) { side.replaceChildren(); return; }
    hi = (i + heroList.length) % heroList.length;
    const token = ++heroToken;
    const { w, p } = heroList[hi];
    const opp = w.opp || oppFor(p.team);
    const nav = heroList.length > 1 ? h('div', { class: 'hero-nav' },
      h('button', { class: 'btn btn-quiet', type: 'button', text: STRINGS.prev, on: { click: () => showHero(hi - 1) } }),
      h('span', { class: 'hero-count fig', text: STRINGS.heroOf(hi + 1, heroList.length) }),
      h('button', { class: 'btn btn-quiet', type: 'button', text: STRINGS.next, on: { click: () => showHero(hi + 1) } })) : null;
    side.replaceChildren(
      h('p', { class: 'hero-kicker', text: hi === 0 ? STRINGS.heroLabelTop : STRINGS.heroRank(hi + 1) }),
      h('h2', { class: 'hero-name' }, link(`#p-${p.id}`, p.name)),
      h('p', { class: 'hero-meta', text: `${pLabel(p)} ${w.home === false ? STRINGS.at : STRINGS.vs} ${opp || ''}` }),
      h('p', { class: 'hero-fig' }, fig(fmt.pct(w.p_td), 'fig-xl'), h('span', { class: 'hero-fig-label', text: STRINGS.heroFig }),
        Array.isArray(w.ci) && isNum(w.ci[0]) ? h('span', { class: 'hero-fig-label', text: STRINGS.ciText(fmt.pct(w.ci[0]), fmt.pct(w.ci[1])) }) : null),
      h('p', { class: 'hero-sub', text: STRINGS.expRz(fmt.num(w.exp_rz_tgt, 1), fmt.num(w.exp_rz_car, 1)) }),
      h('ul', { class: 'fxlist' }, topFactors(w).map(factorLine)),
      h('div', { class: 'hero-actions' }, link(`#m-${p.id}-${opp}`, STRINGS.openMatchup, 'btn btn-primary'), link(`#p-${p.id}`, STRINGS.openPlayer, 'btn')),
      nav);
    stage.stop();
    stage.cap.textContent = STRINGS.loadingBundle;
    try {
      const d = await getBundle(p.id);
      if (token !== heroToken || !main.isConnected) return;
      const plays = d ? d._rows : [];
      const play = plays.find((r) => r.td && isNum(r.yl) && r.yl <= 20) || plays.find((r) => r.td);
      if (!play) { Field.draw(stage.stage, { view: 'redzone' }); stage.cap.textContent = STRINGS.heroNoPlay; return; }
      stage.show(play, { sep: isNum(p.sep) ? p.sep : undefined, label: p.short || p.name, pos: p.pos, loop: true, autoplay: true });
    } catch (e) { stage.cap.textContent = STRINGS.loadFailed('his play history', e.message); }
  };
  modsReady.field.then(() => showHero(0));

  // filters + board
  const saved = prefs.get('week', {});
  const st = { game: saved.game || 'all', team: saved.team || 'all', pos: saved.pos || 'all', sort: saved.sort || 'p_td', inactive: !!saved.inactive };
  const games = gamesThisWeek();
  if (st.game !== 'all' && !games.some((g) => g.game_id === st.game)) st.game = 'all';
  const teams = [...new Set(rows.map((r) => r.team))].sort();
  if (st.team !== 'all' && !teams.includes(st.team)) st.team = 'all';
  const list = h('ol', { class: 'board', 'aria-label': STRINGS.weekTitle(W) });
  const count = h('p', { class: 'count', 'aria-live': 'polite' });
  const PAGE = 40; let shown = PAGE;
  const moreBtn = h('button', { class: 'btn btn-more', type: 'button', on: { click: () => { shown += PAGE; render(true); } } });
  const nInactive = rows.filter((r) => !isActive(r)).length;
  const filters = h('div', { class: 'filters' },
    selectCtl(STRINGS.filterGame, [['all', STRINGS.allGames], ...games.map((g) => [g.game_id, `${gameLabel(g)}${kickoffText(g) ? ', ' + kickoffText(g) : ''}`])], st.game, (v) => { st.game = v; render(); }, 'ctl-game'),
    selectCtl(STRINGS.filterTeam, [['all', STRINGS.allTeams], ...teams.map((t) => [t, `${t}  ${teamName(t)}`])], st.team, (v) => { st.team = v; render(); }),
    h('div', { class: 'ctl' }, h('span', { class: 'ctl-label', text: STRINGS.filterPos }), segmented(STRINGS.filterPos, [['all', STRINGS.allPos], ['WR', 'WR'], ['TE', 'TE'], ['RB', 'RB']], st.pos, (v) => { st.pos = v; render(); })),
    selectCtl(STRINGS.filterSort, [['p_td', STRINGS.sortPtd], ['exp_rz_tgt', STRINGS.sortRzT], ['exp_rz_car', STRINGS.sortRzC]], st.sort, (v) => { st.sort = v; render(); }),
    nInactive ? h('div', { class: 'ctl ctl-check' }, checkCtl(STRINGS.showInactive(nInactive), st.inactive, (v) => { st.inactive = v; render(); })) : null);
  const boardHead = h('div', { class: 'board-head', 'aria-hidden': 'true' },
    h('span', { text: STRINGS.colPtd }), h('span', { text: STRINGS.colPlayer }), h('span', { class: 'num', text: STRINGS.colRzT }), h('span', { class: 'num', text: STRINGS.colRzC }), h('span', { text: STRINGS.colWhy }));
  const notes = [store.weekMeta.as_of && store.weekMeta.as_of.note, store.weekMeta.note].filter(Boolean);
  main.append(section(STRINGS.slateTitle, as.week ? STRINGS.slateNote(as.season, as.week) : null, filters, count, boardHead, list, moreBtn,
    notes.length ? h('div', { class: 'fine' }, notes.map((n) => h('p', { text: n }))) : null));

  function render(keepPage) {
    if (!keepPage) shown = PAGE;
    prefs.set('week', st);
    const g = games.find((x) => x.game_id === st.game);
    let rs = rows.filter((r) => (st.inactive || isActive(r)) && (st.pos === 'all' || r.pos === st.pos) && (st.team === 'all' || r.team === st.team) && (!g || r.w.game === g.game_id));
    rs.sort((a, b) => (b.w[st.sort] || 0) - (a.w[st.sort] || 0) || (b.w.p_td || 0) - (a.w.p_td || 0));
    count.textContent = STRINGS.rowsShown(Math.min(shown, rs.length), rs.length);
    moreBtn.hidden = rs.length <= shown;
    moreBtn.textContent = STRINGS.showMore(Math.min(PAGE, rs.length - shown));
    if (!rs.length) {
      list.replaceChildren(h('li', { class: 'empty' }, h('p', { text: STRINGS.noRows }), h('button', { class: 'btn', type: 'button', text: STRINGS.clearFilters, on: { click: () => { Object.assign(st, { game: 'all', team: 'all', pos: 'all' }); prefs.set('week', st); route(); } } })));
      return;
    }
    list.replaceChildren(...rs.slice(0, shown).map((r) => {
      const { w } = r; const opp = w.opp || oppFor(r.team);
      return h('li', { class: `brow${isActive(r) ? '' : ' is-out'}` },
        h('div', { class: 'b-ptd' }, fig(fmt.pct(w.p_td), 'fig-l'), ptdBar(w.p_td)),
        h('div', { class: 'b-who' }, nameLink(r, 'b-name'), h('span', { class: 'b-meta' }, `${r.pos}, ${r.team} ${w.home === false ? STRINGS.at : STRINGS.vs} `, r.p ? link(`#m-${r.id}-${opp}`, opp, 'b-opp') : opp, ' '), statusTag(r)),
        h('div', { class: 'b-num', 'data-label': STRINGS.colRzT }, fig(fmt.num(w.exp_rz_tgt, 1))),
        h('div', { class: 'b-num', 'data-label': STRINGS.colRzC }, fig(fmt.num(w.exp_rz_car, 1))),
        h('ul', { class: 'b-why fxlist' }, topFactors(w).map(factorLine)));
    }));
  }
  render();
  window.__lathe.ready = 'week';
}

/* ------------------------------------------------------------------ view: player */
function keyFigureDefs(p) {
  const recv = [
    ['Target share', 'tgt_share', (v) => fmt.pct(v, 1), `${fmt.int(p.targets)} targets`],
    ['Red-zone target share', 'rz_tgt_share', (v) => fmt.pct(v, 1), `${fmt.int(p.rz_targets)} red-zone targets`],
    ['Separation', 'sep', (v) => `${fmt.num(v, 1)} yds`, 'at the catch point, Next Gen Stats'],
    ['YAC over expected', 'yac_oe', (v) => fmt.signed(v, 1), 'yards per catch, Next Gen Stats'],
    ['Broken-tackle rate', 'btk_per_touch', (v) => fmt.pct(v, 1), `${fmt.int((p.btk_rec || 0) + (p.btk_rush || 0))} broken tackles on ${fmt.int((p.rec || 0) + (p.carries || 0))} touches`],
    ['Catch rate', 'catch_rate', (v) => fmt.pct(v, 0), `${fmt.int(p.rec)} catches`],
    ['Contested targets', 'contested_rate', (v) => fmt.pct(v, 0), 'share of targets, FTN'],
    ['Created receptions', 'created_rate', (v) => fmt.pct(v, 1), 'catches made on a poor ball, FTN'],
    [STRINGS.colEpaPerTarget, 'epa_per_target', (v) => fmt.signed(v, 2), 'expected points added'],
  ];
  const rb = [
    [STRINGS.colCarries, 'carries', (v) => fmt.int(v), `${fmt.int(p.rush_yds)} yds, ${fmt.int(p.rush_td)} TD`],
    ['Red-zone carries', 'rz_carries', (v) => fmt.int(v), `${fmt.pct(p.rz_carry_share, 0)} of team red-zone carries`],
    ['Goal-line carries', 'gl5_carries', (v) => fmt.int(v), 'inside the 5'],
    ['Rush yards over expected', 'ryoe_pa', (v) => fmt.signed(v, 2), 'per attempt, Next Gen Stats'],
    ['Broken tackles', 'btk_rush', (v) => fmt.int(v), `${fmt.pct(p.btk_per_touch, 1)} of touches`],
    ['EPA per rush', 'epa_per_rush', (v) => fmt.signed(v, 2), 'expected points added'],
    ['Target share', 'tgt_share', (v) => fmt.pct(v, 1), `${fmt.int(p.targets)} targets`],
    ['Red-zone targets', 'rz_targets', (v) => fmt.int(v), `${fmt.pct(p.rz_tgt_share, 0)} of team red-zone targets`],
    ['YAC over expected', 'yac_oe', (v) => fmt.signed(v, 1), 'yards per catch, Next Gen Stats'],
  ];
  return p.pos === 'RB' ? rb : recv;
}
function keyFigures(p) {
  const grid = h('div', { class: 'kfig-grid' });
  for (const [label, key, f, sub] of keyFigureDefs(p)) {
    const v = p[key]; const avg = posAvg(p.pos, key);
    const cell = h('div', { class: 'kfig' }, h('p', { class: 'kfig-label', text: label }), h('p', { class: 'kfig-val' }, fig(isNum(v) ? f(v) : STRINGS.missing, 'fig-m')));
    if (isNum(avg) && isNum(v)) {
      const lo = Math.min(0, v, avg), hiV = Math.max(v, avg) * 1.25 || 1; const sc = (x) => clamp((x - lo) / (hiV - lo) * 100, 0, 100);
      cell.append(h('div', { class: 'bullet', 'aria-hidden': 'true' }, h('span', { class: 'bullet-fill', style: `left:${sc(Math.min(0, v))}%;width:${Math.abs(sc(v) - sc(0))}%` }), h('span', { class: 'bullet-avg', style: `left:${sc(avg)}%` })));
      cell.append(h('p', { class: 'kfig-cmp' }, `${STRINGS.posAvg(p.pos)} `, fig(f(avg)), `. ${sub}`));
    } else cell.append(h('p', { class: 'kfig-cmp', text: !isNum(v) && ['sep', 'yac_oe', 'ryoe_pa'].includes(key) ? STRINGS.ngsMin : sub }));
    grid.append(cell);
  }
  return grid;
}

async function viewPlayer(main, id) {
  const p = store.P.get(id);
  if (!p) { main.append(h('header', { class: 'page-head' }, h('h1', { text: STRINGS.playerNotFound })), errorBox(STRINGS.notFound), link('#week', STRINGS.backToBoard, 'btn')); window.__lathe.ready = `p-${id}`; return; }
  const w = store.W.get(id); const opp = (w && w.opp) || oppFor(p.team); const W = thisWeek();
  const head = h('header', { class: 'page-head player-head' },
    h('div', null,
      h('h1', { text: p.name }),
      h('p', { class: 'lede' }, `${p.pos}, ${teamName(p.team)}`, p.jersey != null ? `, #${p.jersey}` : '', isNum(p.age) ? `, age ${Math.floor(p.age)}` : ''),
      p.status && p.status !== 'ACT' ? h('p', { class: 'status-line' }, h('span', { class: 'status-tag', text: STATUS_NAMES[p.status] || p.status }), ` ${STRINGS.statusNote}`) : null),
    h('div', { class: 'wk-box' }, opp && W ? [
      h('p', { class: 'wk-label', text: STRINGS.thisWeek(W, opp) }),
      w ? h('p', { class: 'wk-fig' }, fig(fmt.pct(w.p_td), 'fig-l'), h('span', { text: ` ${STRINGS.heroFig}` })) : null,
      link(`#m-${p.id}-${opp}`, STRINGS.openMatchup, 'btn btn-primary'),
    ] : h('p', { text: STRINGS.noGameThisWeek })));
  main.append(head);
  const as = asOf();
  main.append(section(STRINGS.keyFigures, STRINGS.keyFiguresNote(as.week || ''), keyFigures(p)));
  const loader = progressNote(STRINGS.loadingBundle);
  main.append(loader.el);
  let d;
  try { d = await getBundle(id, (f) => loader.set(f)); } catch (e) { loader.el.replaceWith(errorBox(STRINGS.loadFailed('his play history', e.message))); window.__lathe.ready = `p-${id}`; return; }
  if (!main.isConnected) return;
  loader.el.remove();
  if (!d) { main.append(errorBox(STRINGS.loadFailed('his play history', 'no record in the bundle'))); window.__lathe.ready = `p-${id}`; return; }
  const rows = d._rows;
  main.append(rzSection(p, d, w));
  main.append(routesSection(p, rows, d));
  main.append(trendSection(p, d));
  main.append(splitsSection(p, d));
  main.append(btkSection(p, d));
  main.append(playsSection(p, rows));
  main.append(askPanel(() => contextFor(p, d, w, null)));
  window.__lathe.ready = `p-${id}`;
}

function routesSection(p, rows, d) {
  const rb = p.pos === 'RB';
  const targets = rows.filter((r) => r.k === 'P');
  const runs = rows.filter((r) => r.k === 'R');
  const seasons = [...new Set(rows.map((r) => r.s))].sort((a, b) => b - a);
  const saved = prefs.get('routes', {});
  const st = { season: seasons.includes(Number(saved.season)) ? saved.season : 'all', cov: 'all', mz: 'all', rz: !!saved.rz };
  const box = () => h('div', { class: 'field field-chart' });
  const tree = box(), map = box(), heat = box(), carry = rb ? box() : null;
  const count = h('p', { class: 'count', 'aria-live': 'polite' });
  const covs = COV_ORDER.filter((c) => targets.some((r) => r.cv === c));
  const filt = h('div', { class: 'filters' },
    selectCtl(STRINGS.fSeason, [['all', STRINGS.allSeasons], ...seasons.map((x) => [x, String(x)])], st.season, (v) => { st.season = v; draw(); }),
    selectCtl(STRINGS.fCov, [['all', STRINGS.all], ...covs.map((c) => [c, COV_NAMES[c] || c])], st.cov, (v) => { st.cov = v; draw(); }),
    h('div', { class: 'ctl' }, h('span', { class: 'ctl-label', text: STRINGS.fMZ }), segmented(STRINGS.fMZ, [['all', STRINGS.all], ['M', STRINGS.man], ['Z', STRINGS.zone]], 'all', (v) => { st.mz = v; draw(); })),
    h('div', { class: 'ctl ctl-check' }, checkCtl(STRINGS.fRZ, st.rz, (v) => { st.rz = v; draw(); })));
  const panel = (title, el) => h('div', { class: 'viz-panel' }, h('h3', { text: title }), el);
  const grid = h('div', { class: `viz-grid${rb ? ' viz-grid-rb' : ''}` }, panel(STRINGS.routeTree, tree), panel(STRINGS.targetMap, map), panel(STRINGS.rzHeat, heat), rb ? panel(STRINGS.rzCarryHeat, carry) : null);
  const empty = (el, text) => { Field.clear(el); el.append(h('p', { class: 'field-empty', text })); };
  function draw() {
    prefs.set('routes', { season: st.season, rz: st.rz });
    const inSeason = (r) => st.season === 'all' || String(r.s) === String(st.season);
    const f = targets.filter((r) => inSeason(r) && (st.cov === 'all' || r.cv === st.cov) && (st.mz === 'all' || r.mz === st.mz) && (!st.rz || (isNum(r.yl) && r.yl <= 20)));
    const withRoute = f.filter((r) => r.rt);
    count.textContent = STRINGS.targetsCount(f.length, withRoute.length);
    const raw = (xs) => xs.map((r) => r._raw);
    if (!Mods.field) { for (const el of [tree, map, heat, carry].filter(Boolean)) empty(el, STRINGS.fieldUnavailable); return; }
    if (!withRoute.length) empty(tree, f.length ? STRINGS.routes26 : STRINGS.noTargets); else Field.routeTree(tree, raw(withRoute), {});
    if (!f.length) empty(map, STRINGS.noTargets); else Field.targetMap(map, raw(f), {});
    const rz = f.filter((r) => isNum(r.yl) && r.yl <= 20 && isNum(r.ay));
    if (!rz.length) empty(heat, STRINGS.noRzTargets); else Field.heat(heat, raw(rz), { kind: 'targets' });
    if (carry) {
      const rc = runs.filter((r) => inSeason(r) && isNum(r.yl) && r.yl <= 20 && r.gap);
      if (!rc.length) empty(carry, STRINGS.noRzCarries); else Field.heat(carry, raw(rc), { kind: 'carries' });
    }
  }
  const sec = section(STRINGS.routesTitle, STRINGS.routesNote, filt, count, grid, h('p', { class: 'sec-note', text: STRINGS.routes26 }), routeTable(p, d || {}));
  modsReady.field.then(() => { if (sec.isConnected || !sec.parentNode) draw(); });
  return sec;
}

function trendSection(p, d) {
  const rb = p.pos === 'RB';
  const ngs = (d.ngs || []).filter((r) => r[1] > 0);
  const seasons = [...new Set(ngs.map((r) => r[0]))].sort((a, b) => b - a);
  let season = seasons[0];
  const body = h('div', { class: 'trend-grid' });
  const draw = () => {
    body.replaceChildren();
    const rs = ngs.filter((r) => r[0] === season).sort((a, b) => a[1] - b[1]);
    if (!rs.length) { body.append(h('p', { class: 'sec-note', text: STRINGS.noNgs })); return; }
    const mk = (title, idx, f, refKey, extraTip) => {
      const el = h('div', { class: 'chart-wrap' });
      const pts = rs.filter((r) => isNum(r[idx])).map((r) => ({ x: r[1], xl: `W${r[1]}`, y: r[idx], tip: [`Week ${r[1]}`, `${f(r[idx])}`, extraTip(r)] }));
      const avg = posAvg(p.pos, refKey);
      lineChart(el, { points: pts, fmtY: f, ref: isNum(avg) ? { y: avg, label: STRINGS.posAvg(p.pos) } : null, title, yZero: false });
      return h('div', { class: 'trend' }, h('h3', { text: title }), el,
        tableView(title, [STRINGS.colWeek, title], pts.map((q) => [q.xl, f(q.y)])));
    };
    if (rb) {
      body.append(mk(STRINGS.ryoeTrend, 3, (v) => fmt.signed(v, 2), 'ryoe_pa', (r) => `${fmt.int(r[5])} attempts`));
      body.append(mk(STRINGS.box8Trend, 4, (v) => `${fmt.num(v > 1 ? v : v * 100, 0)}%`, null, (r) => `${fmt.int(r[5])} attempts`));
    } else {
      body.append(mk(STRINGS.sepTrend, 2, (v) => fmt.num(v, 1), 'sep', (r) => `${fmt.int(r[6])} targets`));
      body.append(mk(STRINGS.yacTrend, 5, (v) => fmt.signed(v, 1), 'yac_oe', (r) => `${fmt.int(r[6])} targets`));
    }
  };
  const ctl = seasons.length > 1 ? segmented(STRINGS.fSeason, seasons.map((x) => [x, String(x)]), season, (v) => { season = v; draw(); }) : null;
  draw();
  return section(STRINGS.trendTitle, `${STRINGS.ngsSource}, by week.`, ctl ? h('div', { class: 'filters' }, ctl) : null, body);
}

function splitPeriods(d) {
  const sp = (d && d.splits) || {};
  const keys = Object.keys(sp);
  const all = keys.find((k) => /2023/.test(k) && /2025/.test(k)) || keys.find((k) => /all|comb/i.test(k));
  const y25 = keys.find((k) => k === '2025' || (/2025/.test(k) && k !== all));
  const norm = (x) => { if (!x) return null; if (x.cv || x.mz) return { cv: x.cv || {}, mz: x.mz || {}, all: x.all || null }; const cv = {}, mz = {}; for (const [k, v] of Object.entries(x)) (k === 'M' || k === 'Z' ? mz : cv)[k] = v; return { cv, mz, all: null }; };
  return { all: norm(all ? sp[all] : null), y25: norm(y25 ? sp[y25] : null) };
}
function splitsSection(p, d) {
  const per = splitPeriods(d);
  const st = { period: 'all', metric: 'epa_per_target' };
  const metrics = [['epa_per_target', STRINGS.metEpa, (v) => fmt.signed(v, 2)], ['catch_rate', STRINGS.metCatch, (v) => fmt.pct(v, 0)], ['yds_per_target', STRINGS.metYpt, (v) => fmt.num(v, 1)], ['td', STRINGS.metTd, (v) => fmt.int(v)], ['rz_targets', STRINGS.metRz, (v) => fmt.int(v)]];
  const chartEl = h('div', { class: 'chart-wrap' });
  const mzEl = h('div', { class: 'chart-wrap' });
  const tv = h('div');
  const draw = () => {
    const src = st.period === 'all' ? per.all : per.y25;
    const [mk, ml, mf] = metrics.find((m) => m[0] === st.metric);
    const mkRows = (codes) => codes.filter((c) => src && (src.cv[c] || src.mz[c])).map((c) => {
      const r = src.cv[c] || src.mz[c]; const n = r.targets || 0;
      const ref = ['epa_per_target', 'catch_rate', 'yds_per_target'].includes(mk) ? covPrior(c, p.pos, mk) : null;
      return { label: COV_NAMES[c] || (c === 'M' ? 'Man' : c === 'Z' ? 'Zone' : c), value: r[mk], n, dim: n < SMALL_N, ref: isNum(ref) ? ref : null,
        tip: [COV_NAMES[c] || c, `${ml}: ${mf(r[mk])}`, `${n} targets${n < SMALL_N ? `, ${STRINGS.smallSample}` : ''}`, `${fmt.int(r.td)} TD, ${fmt.int(r.rz_targets)} red-zone targets`] };
    });
    chartEl.replaceChildren(); mzEl.replaceChildren(); tv.replaceChildren();
    if (!src) { chartEl.append(h('p', { class: 'sec-note', text: STRINGS.noSplits })); return; }
    const covRows = mkRows(COV_ORDER); const mzRows = mkRows(['M', 'Z']);
    covRows.forEach((r) => { r.label = `${r.label} (${r.n})`; });
    mzRows.forEach((r) => { r.label = `${r.label} (${r.n})`; });
    hbars(chartEl, { rows: covRows, fmtV: mf, title: `${ml} by coverage` });
    hbars(mzEl, { rows: mzRows, fmtV: mf, title: `${ml}, man vs zone` });
    const at = (c) => src.cv[c] || src.mz[c];
    tv.append(tableView(`${ml} by coverage`, [STRINGS.colCoverage, STRINGS.colTargets, ml, `${p.pos} league, 2023–2025`, STRINGS.colTD, STRINGS.colRzTargets], [...COV_ORDER, 'M', 'Z'].filter((c) => at(c)).map((c) => [COV_NAMES[c] || MZ_NAMES[c] || c, fmt.int(at(c).targets), mf(at(c)[mk]), mf(covPrior(c, p.pos, mk)), fmt.int(at(c).td), fmt.int(at(c).rz_targets)])));
  };
  const ctl = h('div', { class: 'filters' },
    h('div', { class: 'ctl' }, h('span', { class: 'ctl-label', text: STRINGS.fSeason }), segmented(STRINGS.period, [['all', STRINGS.splitPeriodAll], ['y25', STRINGS.splitPeriod25]], 'all', (v) => { st.period = v; draw(); })),
    selectCtl(STRINGS.measure, metrics.map((m) => [m[0], m[1]]), st.metric, (v) => { st.metric = v; draw(); }));
  draw();
  return section(STRINGS.splitsTitle, STRINGS.splitsNote, ctl, h('div', { class: 'split-grid' }, h('div', null, h('h3', { text: STRINGS.byCoverage }), chartEl), h('div', null, h('h3', { text: STRINGS.manOrZone }), mzEl)), tv);
}

function btkSection(p, d) {
  const b = d.btk || [];
  const seasons = [...new Set(b.map((r) => r[0]))].sort((a, b2) => b2 - a);
  let season = seasons[0];
  const el = h('div', { class: 'chart-wrap' });
  const tv = h('div');
  const draw = () => {
    el.replaceChildren(); tv.replaceChildren();
    const rs = b.filter((r) => r[0] === season && r[1] > 0).sort((x, y) => x[1] - y[1]);
    if (!rs.length) { el.append(h('p', { class: 'sec-note', text: STRINGS.noBtk })); return; }
    columns(el, { integer: true, rows: rs.map((r) => ({ label: `W${r[1]}`, value: (r[2] || 0) + (r[3] || 0), tip: [`Week ${r[1]}`, `${(r[2] || 0) + (r[3] || 0)} broken tackles`, `${r[2] || 0} receiving, ${r[3] || 0} rushing`] })), title: STRINGS.btkTitle });
    tv.append(tableView(STRINGS.btkTitle, [STRINGS.colWeek, STRINGS.receiving, STRINGS.rushing], rs.map((r) => [`W${r[1]}`, fmt.int(r[2] || 0), fmt.int(r[3] || 0)])));
  };
  draw();
  return section(STRINGS.btkTitle, STRINGS.btkNote, seasons.length > 1 ? h('div', { class: 'filters' }, segmented(STRINGS.fSeason, seasons.map((x) => [x, String(x)]), season, (v) => { season = v; draw(); })) : null, el, tv);
}

function playsSection(p, rows) {
  const stage = fieldStage({ cls: 'stage-plays' });
  stage.controls.hidden = true;
  stage.cap.textContent = STRINGS.playsNote;
  const PAGE = 40;
  const st = { f: 'all', n: PAGE };
  const listEl = h('ol', { class: 'plays' });
  const more = h('button', { class: 'btn', type: 'button' });
  const filters = { all: () => true, rz: (r) => isNum(r.yl) && r.yl <= 20, td: (r) => r.td, tgt: (r) => r.k === 'P', car: (r) => r.k === 'R' };
  const opts = [['all', STRINGS.pfAll], ['rz', STRINGS.pfRz], ['td', STRINGS.pfTd], ['tgt', STRINGS.pfTgt]].concat(rows.some((r) => r.k === 'R') ? [['car', STRINGS.pfCar]] : []);
  let active = null;
  const draw = () => {
    const f = rows.filter(filters[st.f]);
    const shown = f.slice(0, st.n);
    listEl.replaceChildren(...(shown.length ? shown.map((r) => {
      const btn = h('button', { type: 'button', class: `prow${r.td ? ' is-td' : ''}`, 'aria-label': playSentence(r) },
        h('span', { class: 'pc-g' }, fig(`${r.s} W${r.w}`), ` ${STRINGS.vs} ${r.opp}`),
        h('span', { class: 'pc-s', text: [downText(r), spotText(r)].filter(Boolean).join(', ') }),
        h('span', { class: 'pc-p', text: playWhat(r) }),
        h('span', { class: 'pc-c', text: r.cv ? `${COV_NAMES[r.cv] || r.cv}${r.mz ? ' ' + r.mz : ''}` : STRINGS.missing }),
        h('span', { class: 'pc-r' }, r.td ? h('span', { class: 'td-dot', 'aria-hidden': 'true' }) : null, playResult(r)));
      btn.addEventListener('click', () => {
        if (active) active.removeAttribute('aria-current');
        btn.setAttribute('aria-current', 'true'); active = btn;
        stage.show(r, { sep: p.sep, label: p.short || p.name, pos: p.pos, autoplay: true, maxHeight: 540, aspect: 0.92 });
        if (stage.root.getBoundingClientRect().top < 0) stage.root.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
      });
      return h('li', null, btn);
    }) : [h('li', { class: 'empty' }, h('p', { text: STRINGS.noPlays }))]));
    more.hidden = f.length <= st.n;
    more.textContent = STRINGS.showMore(Math.min(PAGE, f.length - st.n));
  };
  more.addEventListener('click', () => { st.n += PAGE; draw(); });
  draw();
  modsReady.field.then(() => { if (rows[0]) Field.draw(stage.stage, { view: 'full' }); });
  const ctl = h('div', { class: 'filters' }, segmented(STRINGS.playsCtl, opts, 'all', (v) => { st.f = v; st.n = PAGE; draw(); }));
  return section(STRINGS.playsTitle, STRINGS.playsNote, h('div', { class: 'plays-layout' }, h('div', { class: 'plays-stage' }, stage.root), h('div', { class: 'plays-list' }, ctl, h('div', { class: 'scroll plays-scroll' }, h('div', { class: 'plays-head', 'aria-hidden': 'true' }, h('span', { text: STRINGS.colGame }), h('span', { text: STRINGS.colSituation }), h('span', { text: STRINGS.colPlay }), h('span', { text: STRINGS.colCoverage }), h('span', { text: STRINGS.colResult })), listEl), more)));
}

/* ------------------------------------------------------------------ view: matchup */
function defSeasons(def) {
  if (!def) return {};
  if (def.seasons || def.by_season) return def.seasons || def.by_season;
  const o = {}; for (const [k, v] of Object.entries(def)) { const m = /^y(\d{4})$/.exec(k); if (m && v && (v.cov || v.rz_cov)) o[m[1]] = v; } return o;
}
function latestCovSeason(def) {
  const ss = defSeasons(def);
  const ks = Object.keys(ss).filter((k) => ss[k] && (ss[k].rz_cov || ss[k].cov)).sort();
  return ks.length ? { season: ks[ks.length - 1], data: ss[ks[ks.length - 1]] } : null;
}
function def26(def) { return def ? (def.y2026 || def.s2026 || def['2026'] || {}) : {}; }
const rzCov = (d) => d && (d.rz_cov || d.cov_rz);
const rzMz = (d) => d && (d.rz_mz || d.mz_rz);
const tdAllowed = (x, pos) => { const t = x && x.td_allowed && x.td_allowed[pos]; return t == null ? null : (isNum(t) ? { td: t } : t); };
function rankAmong(team, getter, desc = true) {
  const vals = [...store.D.entries()].map(([t, d]) => [t, getter(d)]).filter(([, v]) => isNum(v));
  vals.sort((a, b) => desc ? b[1] - a[1] : a[1] - b[1]);
  const i = vals.findIndex(([t]) => t === team); return i < 0 ? null : { r: i + 1, n: vals.length };
}

async function viewMatchup(main, id, oppIn) {
  const p = store.P.get(id);
  if (!p) { main.append(h('header', { class: 'page-head' }, h('h1', { text: STRINGS.playerNotFound })), errorBox(STRINGS.notFound), link('#week', STRINGS.backToBoard, 'btn')); window.__lathe.ready = `m-${id}`; return; }
  const w = store.W.get(id); const realOpp = (w && w.opp) || oppFor(p.team); const W = thisWeek();
  const opp = oppIn && store.D.has(oppIn) ? oppIn : (realOpp || [...store.D.keys()][0]);
  const def = store.D.get(opp);
  const teams = [...store.D.keys()].filter((t) => t !== p.team).sort();
  const picker = selectCtl(STRINGS.pickDef, teams.map((t) => [t, `${t}${t === realOpp ? ` (${STRINGS.thisWeeksOpp})` : ''}`]), opp, (v) => { location.replace(`#m-${p.id}-${v}`); });
  main.append(h('header', { class: 'page-head mu-head' },
    h('div', null, h('p', { class: 'crumb' }, link(`#p-${p.id}`, p.name), ` ${pLabel(p)}`), h('h1', { text: STRINGS.matchupTitle(p.short || p.name, teamName(opp)) })),
    picker));
  const loader = progressNote(STRINGS.loadingBundle); main.append(loader.el);
  let d;
  try { d = await getBundle(id, (f) => loader.set(f)); } catch (e) { loader.el.replaceWith(errorBox(STRINGS.loadFailed('his play history', e.message))); window.__lathe.ready = `m-${id}-${opp}`; return; }
  if (!main.isConnected) return;
  loader.el.remove();
  const layout = h('div', { class: 'mu-grid' });
  const left = h('div', { class: 'mu-left' }); const right = h('div', { class: 'mu-right' });
  layout.append(left, right); main.append(layout);
  left.append(schemeBlock(p, d, opp, def));
  left.append(boxBlock(p, d, opp, def));
  right.append(simBlock(p, d, opp, def, w, realOpp, W));
  main.append(askPanel(() => contextFor(p, d, w, { opp, def })));
  window.__lathe.ready = `m-${id}-${opp}`;
}

function schemeBlock(p, d, opp, def) {
  const lc = latestCovSeason(def);
  const per = splitPeriods(d); const sp = per.all || { cv: {}, mz: {}, all: null };
  let base = sp.all && isNum(sp.all.epa_per_target) ? sp.all.epa_per_target : null;
  if (base == null) { const t = Object.values(sp.cv).reduce((a, v) => ({ t: a.t + (v.targets || 0), e: a.e + (v.targets || 0) * (v.epa_per_target || 0) }), { t: 0, e: 0 }); base = t.t ? t.e / t.t : null; }
  const n = lc ? pick(lc.data, ['rz_cov_n', 'cov_rz_n']) : null;
  const sec = section(STRINGS.schemeTitle, lc ? STRINGS.schemeNote(opp, lc.season, n) : null);
  if (!lc) { sec.append(errorBox(`No charted coverage for ${opp}.`)); return sec; }
  const mix = rzCov(lc.data) || lc.data.cov || {};
  const lgMixAll = store.league && store.league.league_cov_mix && store.league.league_cov_mix[lc.season];
  const lgMix = (lgMixAll && (lgMixAll.rz_cov || lgMixAll.cov)) || {};
  const codes = COV_ORDER.filter((c) => isNum(mix[c]) && mix[c] > 0).sort((a, b) => mix[b] - mix[a]);
  const maxShare = Math.max(...codes.map((c) => Math.max(mix[c], lgMix[c] || 0)), 0.01);
  const epas = codes.map((c) => sp.cv[c] && sp.cv[c].epa_per_target).filter(isNum);
  const eLo = Math.min(0, ...epas, base ?? 0), eHi = Math.max(0.1, ...epas, base ?? 0);
  const edge = (r) => {
    if (!r || (r.targets || 0) < SMALL_N || !isNum(r.epa_per_target) || !isNum(base)) return ['thin', STRINGS.edgeThin];
    const dlt = r.epa_per_target - base;
    return dlt > 0.1 ? ['up', STRINGS.edgeUp] : dlt < -0.1 ? ['down', STRINGS.edgeDown] : ['even', STRINGS.edgeEven];
  };
  const X = (v) => (v - eLo) / (eHi - eLo) * 100;
  const tbl = h('div', { class: 'mu-table', role: 'table', 'aria-label': STRINGS.schemeTitle },
    h('div', { class: 'mu-row mu-th', role: 'row' }, [STRINGS.colCov, STRINGS.colShare, STRINGS.colTg, STRINGS.colEpa, STRINGS.colEdge].map((t) => h('span', { role: 'columnheader', text: t }))),
    ...codes.map((c) => {
      const r = sp.cv[c]; const [ek, et] = edge(r); const ep = r && r.epa_per_target;
      const row = h('div', { class: `mu-row edge-${ek}`, role: 'row' },
        h('span', { role: 'cell', class: 'mu-cov', text: COV_NAMES[c] || c }),
        h('span', { role: 'cell', class: 'mu-share' }, h('span', { class: 'minibar', 'aria-hidden': 'true' }, h('span', { style: `width:${mix[c] / maxShare * 100}%` }), isNum(lgMix[c]) ? h('i', { style: `left:${lgMix[c] / maxShare * 100}%` }) : null), fig(fmt.pct(mix[c], 0))),
        h('span', { role: 'cell', class: 'mu-n' }, fig(fmt.int(r ? r.targets : 0))),
        h('span', { role: 'cell', class: 'mu-epa' }, h('span', { class: 'epabar', 'aria-hidden': 'true' },
          isNum(ep) ? h('span', { class: 'epa-fill', style: `left:${Math.min(X(0), X(ep))}%;width:${Math.max(1, Math.abs(X(ep) - X(0)))}%` }) : null,
          isNum(base) ? h('span', { class: 'epa-base', style: `left:${X(base)}%` }) : null), fig(isNum(ep) ? fmt.signed(ep, 2) : STRINGS.missing)),
        h('span', { role: 'cell', class: 'mu-edge' }, h('span', { class: 'edge-glyph', 'aria-hidden': 'true', text: ek === 'up' ? '▲' : ek === 'down' ? '▼' : ek === 'even' ? '●' : '○' }), et));
      hoverable(row, [COV_NAMES[c] || c, `${opp} red zone: ${fmt.pct(mix[c], 1)} (league ${fmt.pct(lgMix[c], 1)})`, r ? `His ${fmt.int(r.targets)} targets: ${fmt.signed(ep, 2)} EPA each, ${fmt.int(r.td)} TD, ${fmt.int(r.rz_targets)} in the red zone` : 'No targets against it', `His EPA per target against all coverages: ${fmt.signed(base, 2)}`]);
      row.removeAttribute('role'); row.setAttribute('role', 'row');
      return row;
    }));
  const mz = rzMz(lc.data) || lc.data.mz;
  const lgMz = lgMixAll && (lgMixAll.rz_mz || lgMixAll.mz);
  const mzLine = mz ? h('div', { class: 'mz-line' }, h('h3', { text: STRINGS.mzTitle(lc.season) }),
    segBar([{ label: 'Man', value: mz.M || 0, cls: 'cv-M' }, { label: 'Zone', value: mz.Z || 0, cls: 'cv-Z' }], { title: STRINGS.manOrZone }),
    h('p', { class: 'sec-note small' }, `League ${fmt.pct(lgMz && lgMz.M, 0)} man. His EPA per target against man `, fig(fmt.signed(sp.mz.M && sp.mz.M.epa_per_target, 2)), ` on ${fmt.int(sp.mz.M && sp.mz.M.targets)} targets, against zone `, fig(fmt.signed(sp.mz.Z && sp.mz.Z.epa_per_target, 2)), ` on ${fmt.int(sp.mz.Z && sp.mz.Z.targets)} (2023–2025).`)) : null;
  const famEl = h('div', { class: 'fam' });
  sec.append(h('div', { class: 'scroll' }, tbl), h('p', { class: 'sec-note small', text: `${STRINGS.edgeHow} His overall: ${fmt.signed(base, 2)}. The tick on each share bar is the league red-zone share.` }), mzLine, famEl);
  getModel().then((m) => { if (famEl.isConnected) renderFamilies(famEl, m, p, opp); }).catch(() => {});
  return sec;
}

function boxBlock(p, d, opp, def) {
  const x = def26(def);
  const ta = (store.league && store.league.team_avgs && store.league.team_avgs['2026']) || {};
  const sec = section(STRINGS.boxTitle, STRINGS.boxNote(opp));
  const tdp = tdAllowed(x, p.pos); const vp = x.vs_pos && x.vs_pos[p.pos];
  const items = [
    [STRINGS.tdAllowedPos(p.pos), tdp ? `${fmt.int(tdp.td)}` : STRINGS.missing, tdp ? `${fmt.num(tdp.pg, 2)} per game${isNum(ta.td_allowed_pg && ta.td_allowed_pg[p.pos]) ? `, league ${fmt.num(ta.td_allowed_pg[p.pos], 2)}` : ''}${isNum(tdp.rec_td) ? `. ${tdp.rec_td} receiving, ${tdp.rush_td} rushing` : ''}` : '', rankAmong(opp, (dd) => (tdAllowed(def26(dd), p.pos) || {}).pg)],
    vp ? [STRINGS.rzTdPerTgt(p.pos), fmt.pct(vp.td_per_rz_target, 0), `${fmt.int(vp.rz_td)} TD on ${fmt.int(vp.rz_targets)} red-zone targets to ${p.pos}s`, rankAmong(opp, (dd) => (def26(dd).vs_pos || {})[p.pos]?.td_per_rz_target)] : null,
    vp ? [STRINGS.epaAllowedPos(p.pos), fmt.signed(vp.epa_per_target, 2), `${fmt.int(vp.targets)} targets, ${fmt.pct(vp.catch_rate, 0)} caught`, rankAmong(opp, (dd) => (def26(dd).vs_pos || {})[p.pos]?.epa_per_target)] : null,
    [STRINGS.rzTrips, fmt.num(pick(x, ['rz_trips_pg']), 2), isNum(ta.rz_trips_pg) ? `league ${fmt.num(ta.rz_trips_pg, 2)}` : '', rankAmong(opp, (dd) => pick(def26(dd), ['rz_trips_pg']))],
    [STRINGS.rzTd, fmt.pct(pick(x, ['rz_td_rate']), 0), isNum(ta.rz_td_rate) ? `league ${fmt.pct(ta.rz_td_rate, 0)}` : '', rankAmong(opp, (dd) => pick(def26(dd), ['rz_td_rate']))],
    [STRINGS.boxAvg, fmt.num(pick(x, ['box_avg']), 2), isNum(x.box_run) ? `${fmt.num(x.box_run, 2)} on runs` : '', rankAmong(opp, (dd) => pick(def26(dd), ['box_avg']))],
    [STRINGS.blitz, fmt.pct(pick(x, ['blitz_rate']), 0), isNum(x.rushers_avg) ? `${fmt.num(x.rushers_avg, 1)} pass rushers on average` : '', rankAmong(opp, (dd) => pick(def26(dd), ['blitz_rate']))],
  ];
  if (p.pos === 'RB' && x.rush) items.push([STRINGS.rushEpa, fmt.signed(x.rush.rb_epa_per_rush ?? x.rush.epa_per_rush, 2), `${fmt.num(x.rush.ypc, 2)} yards per carry, ${fmt.int(x.rush.rz_rush_td)} red-zone rushing TDs`, rankAmong(opp, (dd) => (def26(dd).rush || {}).rb_epa_per_rush)]);
  sec.append(h('dl', { class: 'facts' }, items.filter(Boolean).map(([k, v, sub, r]) => h('div', { class: 'fact' }, h('dt', { text: k }), h('dd', null, fig(v)),
    sub || r ? h('dd', { class: 'fact-sub' }, sub || '', r ? `${sub ? '. ' : ''}${STRINGS.rankOf(r.r, r.n)}` : '') : null))));
  if (p.pos === 'RB' && d) {
    const runs = d._rows.filter((r) => r.k === 'R' && isNum(r.bx) && isNum(r.yds));
    const grp = (f) => { const rs = runs.filter(f); return { n: rs.length, ypc: rs.length ? rs.reduce((a, r) => a + r.yds, 0) / rs.length : null, td: rs.filter((r) => r.td).length }; };
    const g = [[STRINGS.light, grp((r) => r.bx <= 6)], [STRINGS.normal, grp((r) => r.bx === 7)], [STRINGS.heavy, grp((r) => r.bx >= 8)]];
    if (runs.length) {
      const el = h('div', { class: 'chart-wrap' });
      hbars(el, { rows: g.map(([l, v]) => ({ label: `${l.replace(/ \(.*\)/, '')} (${v.n})`, value: v.ypc, dim: v.n < 15, tip: [l, `${fmt.num(v.ypc, 1)} ${STRINGS.ypc}`, STRINGS.carriesN(v.n), `${v.td} TD`] })), fmtV: (v) => fmt.num(v, 1), title: STRINGS.runBox });
      sec.append(h('h3', { class: 'sub-h', text: STRINGS.runBoxTitle }), el, h('p', { class: 'sec-note small', text: STRINGS.runBoxNote(opp, fmt.num(pick(x, ['box_run', 'box_avg']), 1)) }));
    }
  }
  return sec;
}

function simBlock(p, d, opp, def, w, realOpp, W) {
  const sec = section(STRINGS.simTitle, STRINGS.simLede);
  const stage = fieldStage({ label: STRINGS.simLabel, simulated: true, cls: 'stage-sim' });
  stage.controls.hidden = true;
  const big = fig(STRINGS.missing, 'fig-xl');
  const prog = h('p', { class: 'sim-prog fig', 'aria-live': 'off' });
  const counter = h('div', { class: 'sim-counter' }, h('p', { class: 'sim-big' }, big), h('p', { class: 'sim-sub', text: STRINGS.simFinal }), prog);
  const runBtn = h('button', { class: 'btn btn-primary btn-run', type: 'button', text: STRINGS.runSim, disabled: true });
  const setup = h('p', { class: 'sec-note small sim-setup' });
  const log = h('ol', { class: 'sim-log', 'aria-label': STRINGS.simLogLabel });
  const results = h('div', { class: 'sim-results' });
  const model = h('div', { class: 'sim-model' });
  const status = h('div');
  if (w) {
    model.append(h('p', { class: 'model-cmp' }, h('span', { text: STRINGS.modelCmp(W, realOpp) }), ' ', fig(fmt.pct(w.p_td, 0), 'fig-m'), Array.isArray(w.ci) && isNum(w.ci[0]) ? h('span', { class: 'ci', text: ` (80% range ${fmt.pct(w.ci[0], 0)} to ${fmt.pct(w.ci[1], 0)})` }) : null));
    if (opp !== realOpp) model.append(h('p', { class: 'sec-note small', text: STRINGS.modelOtherOpp(realOpp) }));
  }
  const mult = multBlock(w, opp === realOpp);
  sec.append(status, h('div', { class: 'sim-top' }, counter, h('div', { class: 'sim-actions' }, runBtn)), setup, stage.root, log, results, model, mult);
  let raf = 0, timer = 0, killed = false, params = null, seed = 1, abort = null;
  onCleanup(() => { killed = true; clearTimeout(timer); cancelAnimationFrame(raf); if (abort) abort.stop = true; });
  modsReady.field.then(() => { if (!killed) Field.draw(stage.stage, { view: 'redzone' }); });

  // build parameters once sim.js and model.json are in
  Promise.all([modsReady.sim, getModel().catch((e) => { throw new Error(`model.json: ${e.message}`); })]).then(([m, model]) => {
    if (killed) return;
    if (!m || typeof m.paramsFor !== 'function') { status.append(errorBox(STRINGS.simUnavailable)); return; }
    try {
      if (typeof m.setModel === 'function' && !Mods.simModelSet) { m.setModel(model); Mods.simModelSet = true; }
      params = m.paramsFor(d || p.id, def || opp, store.O.get(p.team) || p.team, store.league, store.schedule, model);
    } catch (e) { status.append(errorBox(`${STRINGS.simError} ${e.message}`)); return; }
    const x = params.exp || {}; const V = params.team_volume || {};
    const rzT = (x.T1 || 0) + (x.T2 || 0), rzC = (x.C1 || 0) + (x.C2 || 0);
    setup.replaceChildren(STRINGS.simSetup(p.team, fmt.num(V.trips, 1), fmt.num(rzT, 2), fmt.num(rzC, 2), opp), ' ',
      `${STRINGS.simAnalytic(opp)}: `, fig(fmt.pct(params.p_td, 1)), '.');
    runBtn.disabled = false;
  }).catch((e) => { if (!killed) status.append(errorBox(`${STRINGS.simError} ${e.message}`)); });

  runBtn.addEventListener('click', async () => {
    const m = Mods.sim; if (!m || !params) return;
    runBtn.disabled = true; runBtn.textContent = STRINGS.simRunning;
    clearTimeout(timer); cancelAnimationFrame(raf); stage.stop(); log.replaceChildren(); results.replaceChildren();
    big.textContent = STRINGS.missing;
    const N = 10000; let out;
    const token = abort = { stop: false };
    try {
      const run = typeof m.simulateGameAsync === 'function' ? m.simulateGameAsync : m.simulateGame;
      out = await run(params, { n: N, keep: N, mode: 'rz', seed: seed++, chunk: 1000, onProgress: ({ i, n }) => { prog.textContent = STRINGS.simComputing(i, n); } });
    } catch (e) { reportSoft(e); results.append(errorBox(`${STRINGS.simError} ${e.message}`)); runBtn.disabled = false; runBtn.textContent = STRINGS.runSim; return; }
    if (killed || token.stop) return;
    const sims = normaliseSims(out);
    const n = sims.n, every = sims.every;
    const T = reduceMotion.matches ? 0 : 9000; const t0 = performance.now();
    const showable = sims.games.map((g, i) => ({ g, i })).filter(({ g }) => g.rz.length || g.td).slice(0, 60);
    let k = 0;
    const playNext = () => {
      if (killed || token.stop || k >= showable.length || !T || performance.now() - t0 > T + 400) return;
      const { g, i } = showable[k++];
      log.prepend(h('li', { class: g.td ? 'is-td' : '' }, h('span', { class: 'sim-log-n', text: STRINGS.simLog(i + 1) }), h('span', { text: STRINGS.simGameLine(g.rzT, g.rzC, g.td) })));
      while (log.children.length > 4) log.lastChild.remove();
      const play = g.plays.find((r) => r.td) || g.rz[g.rz.length - 1] || g.plays[0];
      if (!play) { timer = setTimeout(playNext, 300); return; }
      stage.show(play._raw, { sep: isNum(p.sep) ? p.sep : undefined, label: p.short || p.name, pos: p.pos, simulated: true, autoplay: true, speed: 1.6, controls: false, maxHeight: 520, aspect: 0.95,
        caption: STRINGS.simCaption(playWhat(play), play.cv ? (COV_NAMES[play.cv] || play.cv) : null, spotText(play), playResult(play).toLowerCase()),
        onEnd: () => { timer = setTimeout(playNext, 200); } });
      stage.controls.hidden = true;
      if (!stage.controller) timer = setTimeout(playNext, 1200);
    };
    const finish = () => {
      big.textContent = fmt.pct(sims.p, 1); prog.textContent = STRINGS.simCount(n, n);
      runBtn.disabled = false; runBtn.textContent = STRINGS.runAgain;
      renderSimResults(results, sims, w, opp, realOpp, params);
      window.__lathe.simDone = (window.__lathe.simDone || 0) + 1;
    };
    const tick = () => {
      if (killed || token.stop) return;
      const f = T ? clamp((performance.now() - t0) / T, 0, 1) : 1;
      const i = Math.max(every, Math.round(n * Math.pow(f, 2.2)));
      const ti = Math.min(sims.trace.length - 1, Math.max(0, Math.floor(i / every) - 1));
      big.textContent = fmt.pct(sims.trace.length ? sims.trace[ti] : sims.p, 1); prog.textContent = STRINGS.simCount(i, n);
      if (f < 1) raf = requestAnimationFrame(tick); else finish();
    };
    playNext();
    tick();
  });
  return sec;
}

function normaliseSims(out) {
  const cols = (out && out.cols) || PLAYSPEC_COLS;
  const games = ((out && (out.sims || out.games)) || []).map((g) => {
    const plays = (Array.isArray(g) ? g : (g.plays || [])).map((r) => rowObj(r, cols));
    const rz = plays.filter((r) => isNum(r.yl) && r.yl <= 20);
    const ntd = isNum(g.n_td) ? g.n_td : plays.filter((r) => r.td).length;
    return { plays, rz, rzT: rz.filter((r) => r.k === 'P').length, rzC: rz.filter((r) => r.k === 'R').length, td: ntd };
  });
  const trace = (out && (out.trace || out.running)) || [];
  const every = (out && out.trace_every) || 1;
  const n = (out && out.n) || games.length;
  const p = isNum(out && out.p_td) ? out.p_td : trace.length ? trace[trace.length - 1] : null;
  return { games, trace, every, n, p, pModel: out && out.p_model };
}

function renderSimResults(el, sims, w, opp, realOpp, params) {
  el.replaceChildren();
  const G = sims.games; const N = G.length;
  if (!N) return;
  const cnt = [0, 0, 0, 0]; let anyT = 0, anyC = 0;
  for (const g of G) { cnt[Math.min(3, g.td)]++; if (g.rzT) anyT++; if (g.rzC) anyC++; }
  const facts = h('dl', { class: 'facts sim-facts' },
    h('div', { class: 'fact' }, h('dt', { text: STRINGS.simAnyRzT }), h('dd', null, fig(fmt.pct(anyT / N, 0)))),
    params && params.pos === 'RB' || anyC / N > 0.05 ? h('div', { class: 'fact' }, h('dt', { text: STRINGS.simAnyRzC }), h('dd', null, fig(fmt.pct(anyC / N, 0)))) : null,
    h('div', { class: 'fact' }, h('dt', { text: STRINGS.simTwoPlus }), h('dd', null, fig(fmt.pct((cnt[2] + cnt[3]) / N, 1)))),
    isNum(sims.pModel) ? h('div', { class: 'fact' }, h('dt', { text: STRINGS.simAnalytic(opp) }), h('dd', null, fig(fmt.pct(sims.pModel, 1)))) : null);
  const dist = h('div', { class: 'chart-wrap' });
  columns(dist, { rows: cnt.map((c, i) => ({ label: i === 3 ? '3+' : String(i), value: c / N, accent: i > 0, showValue: true, tip: [`${i === 3 ? '3 or more' : i} touchdown${i === 1 ? '' : 's'}`, `${fmt.pct(c / N, 1)} of ${N.toLocaleString()} simulated games`] })), fmtV: (v) => fmt.pct(v, 0), height: 160, title: STRINGS.distTitle, labelEvery: 1 });
  const charts = h('div', { class: 'sim-charts' }, h('div', null, h('h3', { text: STRINGS.distTitle }), dist));
  if (sims.trace.length > 20) {
    const conv = h('div', { class: 'chart-wrap' });
    const R = sims.trace; const step = Math.max(1, Math.floor(R.length / 80)); const ev = sims.every;
    const pts = []; for (let i = step - 1; i < R.length; i += step) pts.push({ x: (i + 1) * ev, xl: ((i + 1) * ev).toLocaleString(), y: R[i], tip: [`After ${((i + 1) * ev).toLocaleString()} games`, fmt.pct(R[i], 1)] });
    const ref = isNum(sims.pModel) ? { y: sims.pModel, label: 'Model' } : null;
    lineChart(conv, { points: pts, fmtY: (v) => fmt.pct(v, 0), ref, height: 160, title: STRINGS.convTitle });
    charts.append(h('div', null, h('h3', { text: STRINGS.convTitle }), conv));
  }
  el.append(facts, charts, tableView(STRINGS.distTitle, [STRINGS.colTouchdowns, STRINGS.colSimGames, STRINGS.colShare2], cnt.map((c, i) => [i === 3 ? '3+' : String(i), c.toLocaleString(), fmt.pct(c / N, 1)])));
}

function multBlock(w, sameOpp) {
  const wrap = h('div', { class: 'mult' });
  if (!w || !w.multipliers) return wrap;
  const entries = multEntries(w);
  wrap.append(h('h3', { text: STRINGS.multTitle }), h('p', { class: 'sec-note small', text: sameOpp ? STRINGS.multNote : `${STRINGS.multNote} ${STRINGS.multOther}` }),
    h('ul', { class: 'mult-list' }, entries.map((e) => h('li', { class: `${isNum(e.value) && e.value >= 1 ? 'up' : 'down'}${e.used ? '' : ' is-ctx'}` },
      h('span', { class: 'mult-v fig', text: fmt.mult(e.value) }),
      h('span', { class: 'mult-k' }, e.name, h('span', { class: 'mult-used', text: e.used ? STRINGS.multApplied : STRINGS.multContext })),
      h('span', { class: 'mult-r', text: e.reason }))),
      w.context && w.context.reason ? h('li', { class: 'up is-team' }, h('span', { class: 'mult-v fig', text: `${fmt.num(w.context.itt, 1)}` }), h('span', { class: 'mult-k' }, STRINGS.teamVolume, h('span', { class: 'mult-used', text: STRINGS.multApplied })), h('span', { class: 'mult-r', text: w.context.reason })) : null));
  if (isNum(w.lambda_rec) || isNum(w.lambda_rush)) wrap.append(h('p', { class: 'sec-note small' }, STRINGS.lambdaLine, ' receiving ', fig(fmt.num(w.lambda_rec, 2)), ', rushing ', fig(fmt.num(w.lambda_rush, 2)), isNum(w.lambda_long) ? [', from outside the red zone ', fig(fmt.num(w.lambda_long, 2))] : null, '. ', STRINGS.lambdaHow));
  return wrap;
}

/* ------------------------------------------------------------------ view: defences */
function viewDefences(main) {
  main.append(h('header', { class: 'page-head' }, h('h1', { text: STRINGS.defIndexTitle }), h('p', { class: 'lede', text: STRINGS.defIndexLede })));
  const teams = [...store.D.keys()].sort();
  if (!teams.length) { main.append(errorBox(STRINGS.loadFailed('defences', store.errors.defenses || 'empty'))); window.__lathe.ready = 'defences'; return; }
  const rows = teams.map((t) => { const dd = store.D.get(t); const x = def26(dd); const lc = latestCovSeason(dd); const mz = lc && rzMz(lc.data); return { t, x, man: mz ? mz.M : null, wr: (tdAllowed(x, 'WR') || {}).pg, te: (tdAllowed(x, 'TE') || {}).pg, rb: (tdAllowed(x, 'RB') || {}).pg, box: x.box_avg, blitz: x.blitz_rate, rzt: x.rz_td_rate, trips: x.rz_trips_pg }; });
  const cols = [['t', STRINGS.colDefence, (r) => link(`#d-${r.t}`, `${r.t}  ${teamName(r.t)}`)], ['man', STRINGS.colRzMan, (r) => fig(fmt.pct(r.man, 0))], ['trips', STRINGS.colRzTrips, (r) => fig(fmt.num(r.trips, 2))], ['rzt', STRINGS.colRzTdRate, (r) => fig(fmt.pct(r.rzt, 0))], ['box', STRINGS.colBox, (r) => fig(fmt.num(r.box, 2))], ['blitz', STRINGS.colBlitz, (r) => fig(fmt.pct(r.blitz, 0))], ['wr', STRINGS.colWrTd, (r) => fig(fmt.num(r.wr, 2))], ['te', STRINGS.colTeTd, (r) => fig(fmt.num(r.te, 2))], ['rb', STRINGS.colRbTd, (r) => fig(fmt.num(r.rb, 2))]];
  const st = prefs.get('defsort', { k: 't', dir: 1 });
  const body = h('tbody');
  const ths = cols.map(([k, label], i) => {
    const b = h('button', { type: 'button', class: 'th-sort', text: label, on: { click: () => { st.dir = st.k === k ? -st.dir : (k === 't' ? 1 : -1); st.k = k; prefs.set('defsort', st); draw(); } } });
    return h('th', { scope: 'col', class: i ? 'num' : '', dataset: { k } }, b);
  });
  const draw = () => {
    const rs = rows.slice().sort((a, b) => { const va = a[st.k], vb = b[st.k]; if (st.k === 't') return st.dir * va.localeCompare(vb); return st.dir * ((isNum(va) ? va : -1e9) - (isNum(vb) ? vb : -1e9)); });
    ths.forEach((th) => th.setAttribute('aria-sort', th.dataset.k === st.k ? (st.dir > 0 ? 'ascending' : 'descending') : 'none'));
    body.replaceChildren(...rs.map((r) => h('tr', null, cols.map(([k, , f], i) => (i ? h('td', { class: 'num' }, f(r)) : h('th', { scope: 'row' }, f(r)))))));
  };
  draw();
  main.append(h('p', { class: 'sec-note', text: STRINGS.defIndexNote }), h('div', { class: 'scroll' }, h('table', { class: 'tbl tbl-def' }, h('caption', { class: 'sr', text: STRINGS.defIndexTitle }), h('thead', null, h('tr', null, ths)), body)));
  window.__lathe.ready = 'defences';
}

function viewDefence(main, team) {
  const def = store.D.get(team);
  if (!def) { main.append(h('header', { class: 'page-head' }, h('h1', { text: STRINGS.defNotFound })), errorBox(`No defence called ${team} in the data.`), link('#defences', STRINGS.defIndexTitle, 'btn')); window.__lathe.ready = `d-${team}`; return; }
  const x = def26(def); const W = thisWeek();
  const g = gameFor(team); const opp = g ? (g.home === team ? g.away : g.home) : null;
  const staff = h('p', { class: 'lede' });
  main.append(h('header', { class: 'page-head' }, h('h1', { text: STRINGS.defTitle(teamName(team)) }), staff));
  staff.textContent = opp ? `${STRINGS.thisWeek(W, opp)}${kickoffText(g) ? `, ${kickoffText(g)}` : ''}.` : '';
  getModel().then((m) => { const t = m && m.teams && m.teams[team]; if (!t || !staff.isConnected) return; if (t.hc_2026) staff.append(` ${t.hc_changed ? STRINGS.hcChanged(t.hc_2025, t.hc_2026) : STRINGS.hcSame(t.hc_2026)} ${STRINGS.dcUnknown}`); }).catch(() => {});
  // coverage mix by season
  const ss = defSeasons(def);
  const covSec = section(STRINGS.defCovTitle, STRINGS.defCovNote);
  const seasonsK = Object.keys(ss).sort().reverse();
  const used = new Set();
  for (const k of seasonsK) {
    const sd = ss[k];
    const row = (mix, lab, n) => {
      if (!mix) return null;
      const parts = COV_ORDER.filter((c) => isNum(mix[c]) && mix[c] > 0).map((c) => { used.add(c); return { label: COV_NAMES[c] || c, value: mix[c], cls: covCls(c) }; });
      return h('div', { class: 'covrow' }, h('p', { class: 'covrow-l' }, `${k}, ${lab}`, isNum(n) ? h('span', { class: 'rank', text: `  ${n} plays` }) : null), segBar(parts, { title: `${k} ${lab}` }));
    };
    covSec.append(h('div', { class: 'covpair' }, row(sd.cov, STRINGS.defCovOverall.toLowerCase(), sd.cov_n), row(rzCov(sd), STRINGS.defCovRz.toLowerCase(), sd.rz_cov_n)));
  }
  covSec.append(segLegend(COV_ORDER.filter((c) => used.has(c)).map((c) => ({ label: COV_NAMES[c] || c, value: 1, cls: covCls(c) }))));
  const lc = latestCovSeason(def);
  if (lc) covSec.append(tableView(STRINGS.defCovTitle, [STRINGS.colCoverage, ...seasonsK.map((k) => `${k} red zone`), ...seasonsK.map((k) => `${k} all`)], COV_ORDER.filter((c) => used.has(c)).map((c) => [COV_NAMES[c] || c, ...seasonsK.map((k) => fmt.pct((rzCov(ss[k]) || {})[c], 1)), ...seasonsK.map((k) => fmt.pct((ss[k].cov || {})[c], 1))])));
  main.append(covSec);
  // 2026
  const ta = (store.league && store.league.team_avgs && store.league.team_avgs['2026']) || {};
  const items = [
    [STRINGS.rzTrips, fmt.num(x.rz_trips_pg, 2), isNum(ta.rz_trips_pg) ? `league ${fmt.num(ta.rz_trips_pg, 2)}` : ''], [STRINGS.rzTd, fmt.pct(x.rz_td_rate, 0), isNum(ta.rz_td_rate) ? `league ${fmt.pct(ta.rz_td_rate, 0)}` : ''],
    [STRINGS.boxAvg, fmt.num(x.box_avg, 2), isNum(x.box_run) ? `${fmt.num(x.box_run, 2)} on runs` : ''], [STRINGS.blitz, fmt.pct(x.blitz_rate, 0), isNum(x.rushers_avg) ? `${fmt.num(x.rushers_avg, 1)} pass rushers on average` : ''],
    [STRINGS.passEpa, fmt.signed(x.pass_epa_per_db, 2), isNum(x.sack_rate) ? `sack rate ${fmt.pct(x.sack_rate, 1)}` : ''], [STRINGS.rushEpa, fmt.signed(x.rush && (x.rush.rb_epa_per_rush ?? x.rush.epa_per_rush), 2), x.rush ? `${fmt.num(x.rush.ypc, 2)} yards per carry` : ''],
    [STRINGS.explosive, fmt.pct(x.explosive_rate, 1), isNum(x.explosive_pass_rate) ? `pass ${fmt.pct(x.explosive_pass_rate, 1)}, run ${fmt.pct(x.explosive_run_rate, 1)}` : ''],
  ];
  main.append(section(STRINGS.def26Title, isNum(x.g) ? `${x.g} games.` : null, h('dl', { class: 'facts' }, items.map(([k, v, sub]) => h('div', { class: 'fact' }, h('dt', { text: k }), h('dd', null, fig(v)), sub ? h('dd', { class: 'fact-sub', text: sub }) : null)))));
  // who scores
  const posEl = h('div', { class: 'chart-wrap' });
  const lgPg = ta.td_allowed_pg || {};
  hbars(posEl, { rows: ['WR', 'TE', 'RB'].map((ps) => { const t = tdAllowed(x, ps) || {}; const v = x.vs_pos && x.vs_pos[ps]; return { label: `${ps}s`, value: t.pg, ref: isNum(lgPg[ps]) ? lgPg[ps] : null, tip: [`${ps} touchdowns allowed`, `${fmt.int(t.td)} in ${fmt.int(x.g)} games (${fmt.num(t.pg, 2)} per game, league ${fmt.num(lgPg[ps], 2)})`, isNum(t.rec_td) ? `${t.rec_td} receiving, ${t.rush_td} rushing` : '', v ? `${fmt.int(v.targets)} targets, ${fmt.signed(v.epa_per_target, 2)} EPA per target` : ''] }; }), fmtV: (v) => fmt.num(v, 2), title: 'Touchdowns allowed per game by position' });
  const facing = weekRows().filter((r) => r.w.opp === team && isActive(r)).sort((a, b) => b.w.p_td - a.w.p_td);
  main.append(section(STRINGS.defTdTitle, STRINGS.defTdNote, posEl,
    tableView('Touchdowns allowed by position', [STRINGS.colPosition, STRINGS.colTDs, STRINGS.receiving, STRINGS.rushing, STRINGS.colPerGame, STRINGS.colLeaguePg, STRINGS.colTargets, STRINGS.colEpaPerTarget, 'RZ TD per RZ target'], ['WR', 'TE', 'RB'].map((ps) => { const t = tdAllowed(x, ps) || {}; const v = (x.vs_pos || {})[ps] || {}; return [ps, fmt.int(t.td), fmt.int(t.rec_td), fmt.int(t.rush_td), fmt.num(t.pg, 2), fmt.num(lgPg[ps], 2), fmt.int(v.targets), fmt.signed(v.epa_per_target, 2), fmt.pct(v.td_per_rz_target, 0)]; }))));
  if (facing.length) main.append(section(STRINGS.defFacing(W), null, h('ol', { class: 'board board-compact' }, facing.map((r) => h('li', { class: 'brow' },
    h('div', { class: 'b-ptd' }, fig(fmt.pct(r.w.p_td), 'fig-l'), ptdBar(r.w.p_td)),
    h('div', { class: 'b-who' }, nameLink(r, 'b-name'), h('span', { class: 'b-meta' }, `${r.pos}, ${r.team} `, r.p ? link(`#m-${r.id}-${team}`, STRINGS.openMatchup, 'b-opp') : null)),
    h('ul', { class: 'b-why fxlist' }, topFactors(r.w).map(factorLine)))))));
  window.__lathe.ready = `d-${team}`;
}

/* ------------------------------------------------------------------ view: about */
async function viewAbout(main) {
  main.append(h('header', { class: 'page-head' }, h('h1', { text: STRINGS.aboutTitle }), h('p', { class: 'lede', text: STRINGS.aboutLede })));
  main.append(section(STRINGS.sourcesTitle, null, h('ul', { class: 'prose-list' }, STRINGS.sources.map((t) => h('li', { text: t })))));
  const as = asOf();
  const tech = asList((store.league && store.league.notes) || []).map((n) => typeof n === 'string' ? n : (n.text || n.note || JSON.stringify(n)));
  const gaps = STRINGS.gapsPlain.slice();
  if (store.weekMeta.as_of && store.weekMeta.as_of.note) gaps.unshift(store.weekMeta.as_of.note);
  const noLine = [...new Set(store.schedule.filter((g) => g.spread_line == null).map((g) => g.week))];
  if (noLine.length) gaps.push(STRINGS.gapsLines(noLine.join(' and ')));
  main.append(section(STRINGS.gapsTitle, as.week ? `Data runs through ${as.season} week ${as.week}.` : null, h('ul', { class: 'prose-list' }, gaps.map((g) => h('li', { text: g }))),
    tech.length ? h('details', { class: 'tview' }, h('summary', { text: STRINGS.techNotes }), h('ul', { class: 'prose-list fine-list' }, tech.map((g) => h('li', { text: g })))) : null));
  const modelSec = section(STRINGS.modelTitle, STRINGS.modelNote);
  const load = progressNote(STRINGS.loadingModel); modelSec.append(load.el);
  main.append(modelSec);
  main.append(section(STRINGS.estimatesTitle, null, h('p', { class: 'prose', text: STRINGS.estimatesText })));
  try {
    const m = await getModel(); if (!main.isConnected) return;
    load.el.remove();
    renderModel(modelSec, m);
  } catch (e) { load.el.replaceWith(errorBox(STRINGS.loadFailed('model validation', e.message))); }
  window.__lathe.ready = 'about';
}
function calBins(m) {
  const c = pick(m, ['calibration', 'calib', 'bins']);
  const list = Array.isArray(c) ? c : c && typeof c === 'object' ? (c.bins || c.all || Object.values(c)[0]) : [];
  return asList(list).map((b) => Array.isArray(b) ? { pred: b[0], obs: b[1], n: b[2] } : { pred: pick(b, ['pred', 'predicted', 'mean_pred', 'p']), obs: pick(b, ['obs', 'observed', 'actual', 'rate']), n: pick(b, ['n', 'count']) }).filter((b) => isNum(b.pred) && isNum(b.obs));
}
function renderModel(sec, m) {
  const v = m.validation || m;
  const bins = asList(v.calibration || []).map((b) => ({ pred: pick(b, ['p_mean', 'pred', 'predicted']), obs: pick(b, ['obs', 'observed']), lo: pick(b, ['obs_lo']), hi: pick(b, ['obs_hi']), n: pick(b, ['n']), plo: b.p_lo, phi: b.p_hi })).filter((b) => isNum(b.pred) && isNum(b.obs));
  const el = h('div', { class: 'chart-wrap cal' });
  if (isNum(v.n)) sec.append(h('p', { class: 'sec-note', text: STRINGS.modelN(v.n, (v.seasons || []).join(', '), fmt.pct(v.base_rate, 1)) }));
  sec.append(el);
  if (bins.length) {
    const draw = (Wd) => {
      el.replaceChildren();
      const S = Math.min(Wd, 440), H = S, mg = { l: 44, r: 12, t: 12, b: 40 };
      const hi = Math.max(0.1, ...bins.map((b) => Math.max(b.pred, b.hi ?? b.obs))) * 1.05;
      const ticks = niceTicks(0, hi, 4); const top = Math.max(hi, ticks[ticks.length - 1]);
      const X = (q) => mg.l + q / top * (S - mg.l - mg.r), Y = (q) => mg.t + (1 - q / top) * (H - mg.t - mg.b);
      const svg = s('svg', { class: 'chart', width: S, height: H, viewBox: `0 0 ${S} ${H}`, role: 'group', 'aria-label': STRINGS.modelTitle });
      for (const t of ticks) {
        svg.append(s('line', { class: 'grid', x1: mg.l, x2: S - mg.r, y1: Y(t), y2: Y(t) }), s('text', { class: 'tick', x: mg.l - 6, y: Y(t) + 4, 'text-anchor': 'end' }, fmt.pct(t, 0)));
        svg.append(s('text', { class: 'tick', x: X(t), y: H - 22, 'text-anchor': 'middle' }, fmt.pct(t, 0)));
      }
      svg.append(s('text', { class: 'axlabel', x: (S + mg.l) / 2, y: H - 4, 'text-anchor': 'middle' }, STRINGS.calX));
      svg.append(s('text', { class: 'axlabel', x: mg.l + 4, y: mg.t + 10, 'text-anchor': 'start' }, STRINGS.calY));
      svg.append(s('line', { class: 'refline', x1: X(0), y1: Y(0), x2: X(top), y2: Y(top) }));
      for (const b of bins) if (isNum(b.lo) && isNum(b.hi)) svg.append(s('line', { class: 'errbar', x1: X(b.pred), x2: X(b.pred), y1: Y(b.lo), y2: Y(b.hi) }));
      svg.append(s('path', { class: 'line', d: bins.map((b, i) => `${i ? 'L' : 'M'}${X(b.pred)},${Y(b.obs)}`).join('') }));
      for (const b of bins) { const g = s('g', { class: 'pt' }, s('circle', { class: 'hit', cx: X(b.pred), cy: Y(b.obs), r: 12 }), s('circle', { class: 'dot', cx: X(b.pred), cy: Y(b.obs), r: 4.5 })); hoverable(g, [`${STRINGS.calPred} ${fmt.pct(b.pred, 1)}`, `${STRINGS.calObs} ${fmt.pct(b.obs, 1)}${isNum(b.lo) ? ` (${fmt.pct(b.lo, 1)} to ${fmt.pct(b.hi, 1)})` : ''}`, isNum(b.n) ? `${b.n.toLocaleString()} player-games` : '']); svg.append(g); }
      el.append(svg);
    };
    observeWidth(el, draw);
    sec.append(tableView(STRINGS.modelTitle, [STRINGS.calPred, STRINGS.calObs, STRINGS.colActualRange, STRINGS.colPlayerGames], bins.map((b) => [fmt.pct(b.pred, 1), fmt.pct(b.obs, 1), isNum(b.lo) ? `${fmt.pct(b.lo, 1)} to ${fmt.pct(b.hi, 1)}` : STRINGS.missing, fmt.int(b.n)])));
  }
  const ov = v.overall || {}; const fin = ov[v.final] || ov.model || ov.a;
  const rowsM = [[STRINGS.mModel, fin], [STRINGS.mStd, ov.BL_season_to_date], [STRINGS.mPos, ov.BL_pos_avg]].filter(([, r]) => r);
  const bp = v.by_pos || {};
  if (rowsM.length) {
    const keys = Object.keys(bp); const blKey = ['model', 'season_to_date', 'pos_avg'];
    const head = h('tr', null, h('th', { scope: 'col', text: STRINGS.colForecast }), h('th', { scope: 'col', class: 'num', text: STRINGS.colBrierAll }), h('th', { scope: 'col', class: 'num', text: STRINGS.colLogAll }), keys.map((k) => h('th', { scope: 'col', class: 'num', text: `Brier, ${k}` })));
    const body = rowsM.map(([lab, r], i) => h('tr', null, h('th', { scope: 'row', text: lab }), h('td', { class: 'num' }, fig(fmt.num(r.brier, 4))), h('td', { class: 'num' }, fig(fmt.num(r.logloss, 4))),
      keys.map((k) => { const pr = bp[k][blKey[i]]; return h('td', { class: 'num' }, fig(pr ? fmt.num(pr.brier, 4) : STRINGS.missing)); })));
    const tbl = h('table', { class: 'tbl' }, h('caption', { class: 'sr', text: STRINGS.scoreTitle }), h('thead', null, head), h('tbody', null, body));
    sec.append(h('h3', { class: 'sub-h', text: STRINGS.scoreTitle }), h('p', { class: 'sec-note small', text: STRINGS.scoreNote }), h('div', { class: 'scroll' }, tbl));
  }
  const notes = asList(m.notes || []).filter((n) => typeof n === 'string');
  if (notes.length) sec.append(h('ul', { class: 'prose-list fine-list' }, notes.map((n) => h('li', { text: n }))));
}

function renderFamilies(el, m, p, opp) {
  const lg = m && m.league; const team = m && m.teams && m.teams[opp]; const pl = m && m.players && m.players[p.id];
  if (!lg || !team || !pl || !pl.cov_r || !team.rz_fam_mix) return;
  const fams = lg.families || Object.keys(team.rz_fam_mix);
  const codes = lg.family_codes || {};
  const rows = fams.map((f) => h('tr', null,
    h('th', { scope: 'row', text: `${STRINGS.famNames[f] || f}${codes[f] ? ` (${codes[f].map((c) => COV_NAMES[c] || c).join(', ')})` : ''}` }),
    h('td', { class: 'num' }, fig(fmt.pct(team.rz_fam_mix[f], 0)), team.rz_fam_n && isNum(team.rz_fam_n[f]) ? h('span', { class: 'rank', text: ` ${team.rz_fam_n[f]} plays` }) : null),
    h('td', { class: 'num' }, fig(fmt.pct(lg.rz_fam_mix && lg.rz_fam_mix[f], 0))),
    h('td', { class: 'num' }, fig(fmt.mult(pl.cov_r[f])))));
  const head = h('tr', null, [STRINGS.colFamily, `${opp} red-zone share`, STRINGS.colLeague, STRINGS.colTargetRate].map((c, i) => h('th', { scope: 'col', class: i ? 'num' : '', text: c })));
  const tbl = h('table', { class: 'tbl' }, h('caption', { class: 'sr', text: STRINGS.famTitle }), h('thead', null, head), h('tbody', null, rows));
  el.append(h('h3', { class: 'sub-h', text: STRINGS.famTitle }), h('p', { class: 'sec-note small', text: STRINGS.famNote }), h('div', { class: 'scroll' }, tbl));
}

function rzSection(p, d, w) {
  const games = (d.games || []).filter((g) => g.s === asOf().season).sort((a, b) => a.w - b.w);
  const rb = p.pos === 'RB';
  const sec = section(STRINGS.rzTitle, STRINGS.rzNote);
  if (!games.length) { sec.append(h('p', { class: 'sec-note', text: STRINGS.rzNone })); return sec; }
  const n = games.length; const withT = games.filter((g) => (g.rz_tg || 0) > 0).length; const withC = games.filter((g) => (g.rz_car || 0) > 0).length;
  const sumT = games.reduce((a, g) => a + (g.rz_tg || 0), 0), sumC = games.reduce((a, g) => a + (g.rz_car || 0), 0);
  const last4 = games.slice(-4); const l4T = last4.reduce((a, g) => a + (g.rz_tg || 0), 0), l4C = last4.reduce((a, g) => a + (g.rz_car || 0), 0);
  const tdG = games.filter((g) => (g.td || 0) > 0).length;
  const facts = [
    [STRINGS.rzGamesT, `${withT} of ${n}`, `${fmt.num(sumT / n, 1)} per game, ${l4T} in his last ${last4.length}`],
    rb || sumC ? [STRINGS.rzGamesC, `${withC} of ${n}`, `${fmt.num(sumC / n, 1)} per game, ${l4C} in his last ${last4.length}`] : null,
    [STRINGS.rzGamesTd, `${tdG} of ${n}`, `${fmt.pct(tdG / n, 0)} of his 2026 games`],
    w ? [STRINGS.rzExpected(w.opp), `${fmt.num(w.exp_rz_tgt, 1)}${rb || w.exp_rz_car > 0.2 ? ` / ${fmt.num(w.exp_rz_car, 1)}` : ''}`, rb || w.exp_rz_car > 0.2 ? STRINGS.rzExpSubTC : STRINGS.rzExpSubT] : null,
  ].filter(Boolean);
  sec.append(h('dl', { class: 'facts' }, facts.map(([k, v, sub]) => h('div', { class: 'fact' }, h('dt', { text: k }), h('dd', null, fig(v)), h('dd', { class: 'fact-sub', text: sub })))));
  const mk = (title, key) => {
    const el = h('div', { class: 'chart-wrap' });
    columns(el, { rows: games.map((g) => ({ label: `W${g.w}`, value: g[key] || 0, accent: (g.td || 0) > 0, tip: [`Week ${g.w} vs ${g.opp}`, `${g[key] || 0} ${key === 'rz_tg' ? 'red-zone targets' : 'red-zone carries'}`, `${g.tg || 0} targets, ${g.car || 0} carries in all`, g.td ? `${g.td} touchdown${g.td > 1 ? 's' : ''}` : 'No touchdown', isNum(g.snaps) ? `${g.snaps} snaps` : ''] })), integer: true, height: 130, title });
    return h('div', null, h('h3', { text: title }), el);
  };
  const charts = h('div', { class: 'trend-grid' }, mk(STRINGS.rzByWeekT, 'rz_tg'), rb || sumC ? mk(STRINGS.rzByWeekC, 'rz_car') : null);
  sec.append(charts, h('p', { class: 'sec-note small', text: STRINGS.rzColNote }),
    tableView(STRINGS.rzTitle, [STRINGS.colWeek, STRINGS.colOpponent, STRINGS.colTargets, STRINGS.colRzTargets, STRINGS.colCarries, 'RZ carries', STRINGS.colTD, STRINGS.colSnaps], games.map((g) => [`W${g.w}`, g.opp, fmt.int(g.tg), fmt.int(g.rz_tg), fmt.int(g.car), fmt.int(g.rz_car), fmt.int(g.td), fmt.int(g.snaps)])));
  return sec;
}

function routeTable(p, d) {
  const R = d.routes || {};
  const lg = priors().by_route || {};
  const rows = Object.entries(R).filter(([, v]) => v && v.targets).sort((a, b) => b[1].targets - a[1].targets);
  if (!rows.length) return null;
  const eps = rows.map(([, v]) => v.epa).filter(isNum);
  const lo = Math.min(0, ...eps), hi = Math.max(0.1, ...eps);
  const X = (v) => (v - lo) / (hi - lo) * 100;
  const head = h('tr', null, [STRINGS.colRoute, STRINGS.colTargets, STRINGS.colCaught, STRINGS.colTD, STRINGS.colRedZone, STRINGS.colAirYds, STRINGS.colEpaPerTarget].map((c, i) => h('th', { scope: 'col', class: i ? 'num' : '', text: c })));
  const body = rows.map(([code, v]) => {
    const lr = lg[code];
    return h('tr', { class: v.targets < SMALL_N ? 'is-thin' : '' },
      h('th', { scope: 'row', text: (ROUTE_NAMES[code] || code).replace(/^./, (c) => c.toUpperCase()) }),
      h('td', { class: 'num' }, fig(fmt.int(v.targets))),
      h('td', { class: 'num' }, fig(v.targets ? fmt.pct(v.catches / v.targets, 0) : STRINGS.missing)),
      h('td', { class: 'num' }, fig(fmt.int(v.td))),
      h('td', { class: 'num' }, fig(fmt.int(v.rz_targets))),
      h('td', { class: 'num' }, fig(fmt.num(v.avg_ay, 1))),
      h('td', { class: 'num' }, h('span', { class: 'rt-epa' }, h('span', { class: 'epabar', 'aria-hidden': 'true' },
        isNum(v.epa) ? h('span', { class: 'epa-fill', style: `left:${Math.min(X(0), X(v.epa))}%;width:${Math.max(1, Math.abs(X(v.epa) - X(0)))}%` }) : null,
        lr && isNum(lr.epa_per_target) ? h('span', { class: 'epa-base', title: STRINGS.colLeague, style: `left:${clamp(X(lr.epa_per_target), 0, 100)}%` }) : null), fig(fmt.signed(v.epa, 2)))));
  });
  return h('div', { class: 'route-table' }, h('h3', { class: 'sub-h', text: STRINGS.routeTableTitle }), h('p', { class: 'sec-note small', text: STRINGS.routeTableNote }),
    h('div', { class: 'scroll' }, h('table', { class: 'tbl tbl-routes' }, h('caption', { class: 'sr', text: STRINGS.routeTableTitle }), h('thead', null, head), h('tbody', null, body))));
}

/* ------------------------------------------------------------------ ask panel */
let samplerP = null; let askBlockedUntil = 0; let askBackoff = 15; let askDisabled = false;
function getSampler() {
  if (!samplerP) samplerP = Promise.resolve().then(() => (window.claude && window.claude.use ? window.claude.use('sample') : null)).then((f) => (typeof f === 'function' ? f : null)).catch(() => null);
  return samplerP;
}
function contextFor(p, d, w, mu) {
  const keep = ['name', 'pos', 'team', 'g26', 'targets', 'tgt_share', 'air_share', 'rz_targets', 'rz_tgt_share', 'gl10_targets', 'carries', 'rz_carries', 'rz_carry_share', 'gl5_carries', 'rec', 'rec_yds', 'rec_td', 'rush_yds', 'rush_td', 'yac_oe', 'sep', 'cushion', 'adot', 'ryoe_pa', 'btk_rec', 'btk_rush', 'btk_per_touch', 'epa_per_target', 'epa_per_rush', 'catch_rate', 'contested_rate', 'created_rate', 'drop_rate', 'last4', 'tgt_share25', 'rz_tgt_share25', 'sep25', 'td25'];
  const player = {}; for (const k of keep) if (p[k] != null) player[k] = p[k];
  const pa = {}; for (const k of keep) { const v = posAvg(p.pos, k); if (isNum(v)) pa[k] = v; }
  const ctx = { as_of: asOf(), player, position_average: pa };
  if (d) { ctx.coverage_splits = d.splits; ctx.routes_2022_2025 = d.routes; }
  if (w) ctx.this_week_model = { opp: w.opp, p_td: w.p_td, ci: w.ci, exp_rz_tgt: w.exp_rz_tgt, exp_rz_car: w.exp_rz_car, lambda_rec: w.lambda_rec, lambda_rush: w.lambda_rush, multipliers: w.multipliers };
  if (mu && mu.def) { const lc = latestCovSeason(mu.def); ctx.defence = { team: mu.opp, coverage_season: lc && lc.season, coverage: lc && lc.data, season_2026: def26(mu.def) }; }
  return ctx;
}
function askPanel(getCtx) {
  const wrap = h('section', { class: 'ask', 'aria-labelledby': 'ask-h', hidden: true });
  const id = 'ask-q-' + Math.random().toString(36).slice(2, 7);
  const ta = h('textarea', { id, class: 'ask-in', rows: 2, placeholder: STRINGS.askPlaceholder, maxlength: 500 });
  const btn = h('button', { class: 'btn btn-primary', type: 'submit', text: STRINGS.askBtn });
  const out = h('div', { class: 'ask-out', 'aria-live': 'polite' });
  const chips = h('div', { class: 'chips' }, STRINGS.askSuggest.map((q) => h('button', { type: 'button', class: 'chip', text: q, on: { click: () => { ta.value = q; form.requestSubmit(); } } })));
  const form = h('form', { class: 'ask-form' }, h('label', { for: id, class: 'sr', text: STRINGS.ascLabel }), ta, btn);
  wrap.append(h('h2', { id: 'ask-h', text: STRINGS.askTitle }), h('p', { class: 'sec-note', text: STRINGS.askNote }), chips, form, out);
  let ctl = null;
  onCleanup(() => { if (ctl) ctl.abort(); });
  getSampler().then((f) => { if (f && !askDisabled && wrap.isConnected) wrap.hidden = false; });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (ctl) { ctl.abort(); ctl = null; btn.textContent = STRINGS.askBtn; return; }
    const q = ta.value.trim(); if (!q) { ta.focus(); return; }
    const now = Date.now();
    if (now < askBlockedUntil) { out.replaceChildren(h('p', { class: 'ask-msg', text: STRINGS.askRate(Math.ceil((askBlockedUntil - now) / 1000)) })); return; }
    const sample = await getSampler(); if (!sample) { wrap.hidden = true; return; }
    const ctx = getCtx();
    const prompt = `You are a concise NFL analyst inside a private betting-research app. Answer the question using only the numbers in the JSON below; do not add outside facts, news, injuries or stats that are not in it. Say which numbers you rely on. Flag any figure resting on a small sample (fewer than 10 targets or 15 carries). Rates are fractions (0.25 = 25%). p_td is a model estimate of an anytime touchdown, not a guarantee. Answer in plain text, under 160 words, no tables or markdown headings.\n\nDATA:\n${JSON.stringify(ctx)}\n\nQUESTION: ${q}`;
    const para = h('p', { class: 'ask-a' }); const qEl = h('p', { class: 'ask-q', text: q });
    out.replaceChildren(qEl, para); para.textContent = STRINGS.askBusy;
    ctl = new AbortController(); btn.textContent = STRINGS.askStop;
    let acc = '';
    try {
      const res = await sample([{ role: 'user', content: prompt }], { signal: ctl.signal, cache: false, onText: ({ text }) => { if (typeof text !== 'string') return; acc = text.startsWith(acc) ? text : acc + text; para.textContent = acc; } });
      const final = res && typeof res.text === 'string' ? res.text : acc;
      para.textContent = final || STRINGS.askFail;
      askBackoff = 15;
    } catch (err) {
      const code = err && err.code;
      if (code === 'not_granted') { askDisabled = true; wrap.hidden = true; }
      else if (code === 'rate_limited') { askBlockedUntil = Date.now() + askBackoff * 1000; para.textContent = STRINGS.askRate(askBackoff); askBackoff = Math.min(240, askBackoff * 2); }
      else if (err && err.name === 'AbortError') { para.textContent = acc || ''; }
      else para.textContent = STRINGS.askFail;
    } finally { ctl = null; btn.textContent = STRINGS.askBtn; }
  });
  return wrap;
}

/* ------------------------------------------------------------------ view: game simulator */
// the game on screen (set by the router); week 15's NE at KC stays reachable for links already shared
const FIRST_GAME = '2026_15_NE_KC';
let GAME_ID = FIRST_GAME;
const WEEK_FILE = 'data/games/week16.json';
let WEEK = null; // { season, week, games: [...] } from WEEK_FILE
// 2026_16_CIN_IND -> cin-ind; a model variant 2026_16_CIN_IND_V2 -> cin-ind-v2
const slugOf = (id) => { const m = /^\d{4}_\d{1,2}_([A-Z]{2,3})_([A-Z]{2,3})(?:_(V\d))?$/.exec(id || ''); return m ? `${m[1]}-${m[2]}${m[3] ? '-' + m[3] : ''}`.toLowerCase() : null; };
function gameIdOfSlug(slug) {
  const s = String(slug || '').toLowerCase(); if (s === slugOf(FIRST_GAME)) return FIRST_GAME;
  const g = WEEK && Array.isArray(WEEK.games) ? WEEK.games.find((x) => slugOf(x.id) === s) : null; return g ? g.id : null;
}
// lathesports.com/nfl is the public version: this week's game simulations only (the full lab stays at /lab/nfl/)
const PUBLIC = /^\/nfl(\/|$)/.test(location.pathname);
const SHARE_PAGE = 'https://lathesports.com/nfl/';
// a shared game arrives as /nfl/?game=<away-home>&g=<seed in base 36>&o=<options> (from its card page /nfl/<away-home>);
// read once, then the address is tidied to /nfl/#<away-home>
let urlGame = null;
try {
  const q = new URLSearchParams(location.search); const g = q.get('g'); const o = q.get('o') || ''; const slug = (q.get('game') || '').toLowerCase();
  const seed = g && /^[0-9a-z]{1,8}$/.test(g) ? parseInt(g, 36) : null;
  if (seed != null || /^[a-z]{2,3}-[a-z]{2,3}(-v\d)?$/.test(slug)) urlGame = { slug: /^[a-z]{2,3}-[a-z]{2,3}(-v\d)?$/.test(slug) ? slug : null, seed, flags: seed != null && /^[a-z0-9]{0,8}$/.test(o) ? o : null };
} catch { /* ignore */ }
const TEAM_COLORS = {
  ARI: ['#97233F', '#FFB612'], ATL: ['#A71930', '#A5ACAF'], BAL: ['#241773', '#9E7C0C'], BUF: ['#00338D', '#C60C30'],
  CAR: ['#0085CA', '#BFC0BF'], CHI: ['#0B162A', '#C83803'], CIN: ['#FB4F14', '#000000'], CLE: ['#311D00', '#FF3C00'],
  DAL: ['#003594', '#869397'], DEN: ['#FB4F14', '#002244'], DET: ['#0076B6', '#B0B7BC'], GB: ['#203731', '#FFB612'],
  HOU: ['#03202F', '#A71930'], IND: ['#002C5F', '#A2AAAD'], JAX: ['#006778', '#D7A22A'], KC: ['#E31837', '#FFB81C'],
  LA: ['#003594', '#FFA300'], LAC: ['#0080C6', '#FFC20E'], LV: ['#000000', '#A5ACAF'], MIA: ['#008E97', '#FC4C02'],
  MIN: ['#4F2683', '#FFC62F'], NE: ['#002244', '#B0B7BC'], NO: ['#101820', '#D3BC8D'], NYG: ['#0B2265', '#A71930'],
  NYJ: ['#125740', '#FFFFFF'], PHI: ['#004C54', '#A5ACAF'], PIT: ['#FFB612', '#101820'], SEA: ['#002244', '#69BE28'],
  SF: ['#AA0000', '#B3995D'], TB: ['#D50A0A', '#B1BABF'], TEN: ['#0C2340', '#4B92DB'], WAS: ['#5A1414', '#FFB612'],
};
const lumOf = (hex) => { const n = parseInt(String(hex).slice(1), 16); const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join(''); }
// scoreboard flag: primary with white text, except light or black primaries
const TEAM_FLAT = Object.fromEntries(Object.entries(TEAM_COLORS).map(([t, [p, s2]]) => {
  if (t === 'KC') return [t, { bg: '#C8102E', fg: '#FFFFFF' }];
  if (t === 'NE') return [t, { bg: '#0B2545', fg: '#FFFFFF' }];
  if (t === 'LV') return [t, { bg: s2, fg: '#000000' }];
  return [t, lumOf(p) > 0.45 ? { bg: p, fg: '#101820' } : { bg: p, fg: '#FFFFFF' }];
}));
// players on the field in team colours, per page theme: a dark primary would vanish on the dark field, so the
// secondary colour fills the dots there (NE silver, CHI orange); the kept KC and NE choices came first
const TEAM_DOTS = Object.fromEntries(Object.entries(TEAM_COLORS).map(([t, [p, s2]]) => {
  const darkFill = lumOf(p) < 0.05 ? s2 : p, darkRing = darkFill === p ? s2 : p;
  const lightFill = lumOf(p) > 0.6 ? s2 : p, lightRing = lightFill === p ? s2 : p;
  return [t, { dark: { fill: darkFill, ring: darkRing, ol: shade(darkFill, 0.78) }, light: { fill: lightFill, ring: lightRing, ol: shade(lightFill, 0.78) } }];
}));
TEAM_DOTS.KC = { dark: { fill: '#E31837', ring: '#FFB81C', ol: '#B3142C' }, light: { fill: '#E31837', ring: '#FFB81C', ol: '#B3142C' } };
TEAM_DOTS.NE = { dark: { fill: '#B0B7BC', ring: '#002244', ol: '#8C949B' }, light: { fill: '#002244', ring: '#B0B7BC', ol: '#1F3A5F' } };
// two teams whose dots look alike: the defence switches to its other colour
function rgbDist(a, b) { const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16); const d = [16, 8, 0].map((sh) => ((x >> sh) & 255) - ((y >> sh) & 255)); return Math.sqrt(d[0] * d[0] * 2 + d[1] * d[1] * 4 + d[2] * d[2] * 3); }
// field.js / special.js theme override: offence (team with the ball, or kicking) and defence in their own colours
function teamTheme(off, def) {
  const t = theme(); const o = TEAM_DOTS[off] && TEAM_DOTS[off][t]; let d = TEAM_DOTS[def] && TEAM_DOTS[def][t];
  if (!o || !d) return t;
  if (rgbDist(o.fill, d.fill) < 160) { const alt = { fill: d.ring, ring: d.fill, ol: shade(d.ring, 0.78) }; if (rgbDist(o.fill, alt.fill) > rgbDist(o.fill, d.fill)) d = alt; }
  return { base: t, off: o.fill, offRing: o.ring, ol: o.ol, offTrail: hexA(o.fill, 0.6), def: d.fill, defRing: d.ring, zoneFill: hexA(d.fill, 0.07), zoneStroke: hexA(d.fill, 0.5), manLink: hexA(d.fill, 0.6) };
}
const GSTR = {
  crumb: 'Game Simulation',
  title: (a, h) => `${teamName(a).split(' ').pop()} at ${teamName(h).split(' ').pop()}, simulated snap by snap`,
  lede: 'Every play drawn from both teams\' 2026 rates: play calling, who gets the ball, yards, turnovers, kicks and the clock. Step through it, let it run, or simulate it 10,000 times.',
  simTag: 'Simulated from 2026 rates. Not a broadcast, footage, tracking or a prediction.',
  loading: 'Loading the game engine',
  loadFail: (why) => `The game engine did not load (${why}). The rest of the app still works.`,
  weekCardKicker: 'Game simulator',
  weekCardTitle: (a, h, when) => `${teamName(a)} at ${teamName(h)}${when ? `, ${when}` : ''}`,
  weekCardBody: 'Play through a full simulated game, snap by snap, all four quarters, with the field animation, live box score and win probability. Or run it 10,000 times.',
  weekCardBtn: 'Open the game sim',
  next: 'Next play', auto: 'Auto-play', pause: 'Pause', speed: 'Speed', instant: 'Instant',
  skipScore: 'Next score', skipDrive: 'End of drive', skipQuarter: 'End of quarter', skipFinal: 'Final',
  newGame: 'New game', replaySeed: 'Play this seed', seedLabel: 'Seed', replay: 'Replay play',
  keys: 'Keys: space plays or pauses, right arrow steps one play. The same seed and options always give the same game.',
  optsTitle: 'Engine options', optsNote: 'Changing an option replays the same seed from kickoff.',
  sitQ: (n) => `Sit questionable players (${n})`, sitQNone: 'Sit questionable players',
  neQb: (t) => `${t} quarterback`, anchor: 'Anchor to market', windOn: (w) => `Forecast weather (${w})`, windNote: 'Wind lowers completion rates (more on deep throws), extra-point and field-goal accuracy, and how often teams pass or try long field goals. Sizes fitted on 2016-2025 outdoor games. Untick for calm conditions.',
  anchorNote: (h, a, H, A) => `Anchor to market is off by default. On, it scales both offences so the average simulated score matches the betting market's implied totals${h != null ? ` (${H} ${h}, ${A} ${a})` : ''}; off, it is pure 2026 data.`,
  pregame: 'Pregame', final: 'Final', finalOT: 'Final/OT', half: 'Half',
  kickoff: 'Kickoff', pat: 'Extra point', two: 'Two-point try',
  ballOn: 'Ball on', winProb: (t) => `${t} win`, to: 'Timeouts left',
  logTitle: 'Play by play', logNote: 'Newest first. Select a play to replay it on the field.',
  logEmpty: 'No plays yet. Press Next play or Auto-play to kick off.',
  driveN: (n) => `Drive ${n}`, inProgress: 'in progress',
  driveLine: (pl, yds, t) => `${pl} play${pl === 1 ? '' : 's'}, ${yds} yard${Math.abs(yds) === 1 ? '' : 's'}${t ? `, ${t}` : ''}`,
  qName: (q) => (q <= 4 ? ['1st', '2nd', '3rd', '4th'][q - 1] + ' quarter' : q === 5 ? 'Overtime' : `Overtime ${q - 4}`),
  qShort: (q) => (q <= 4 ? ['1st', '2nd', '3rd', '4th'][q - 1] : 'OT'),
  wpTitle: 'Win probability', wpNote: (h) => `${teamName(h)} chance to win after each play, from the engine's win-probability model. Dots mark scores and turnovers; select one to replay it.`,
  boxTitle: 'Box score', boxNote: 'Live: counts the plays shown so far.',
  passing: 'Passing', rushing: 'Rushing', receiving: 'Receiving', kicking: 'Kicking',
  noStats: 'None yet.',
  manyTitle: 'Simulate 10,000 games', manyNote: 'Runs the same engine 10,000 times with the options above. These are simulations from 2026 rates, not betting advice.',
  manyBtn: 'Simulate 10,000 games', manyRun: (p) => `Simulating, ${p}`, manyAgain: 'Run again',
  shareBtn: 'Share result', shareBoxBtn: 'Share the final box score as an image', shareTitle: 'Share this result',
  shareNative: 'Share image', shareCopy: 'Copy image', shareSave: 'Download image', shareX: 'Post on X', shareLink: 'Copy link', shareClose: 'Close',
  shareMaking: 'Drawing the image…', shareFail: (m) => `The image could not be made: ${m}`,
  shareCopied: 'Image copied.', shareLinkCopied: 'Link copied.', shareSaved: 'Image downloaded.',
  shareXNote: 'Image copied. Paste it into your post on X.', shareXNoCopy: 'Download the image and attach it to your post on X.',
  shareLinkNote: 'The link replays this exact game: same seed, same options.',
  replayTitle: 'Replay a game from this run', replayNote: 'Each game plays snap by snap in the simulator above, with its own box score. The same seed always gives the same game.',
  replayBtn: 'Replay this game',
  avgBoxTitle: 'Average box score', avgBoxNote: (n) => `Each player's average over ${n} simulated games. Anytime TD is the share of games in which he scored a rushing or receiving touchdown.`,
  manyMain: 'Running on this page; it can take up to 20 seconds.',
  manyFail: (w) => `The 10,000-game run failed: ${w}`,
  assumeTitle: 'Assumptions', validTitle: 'How the engine has done',
  replaying: 'Replay',
};
const GS = { p: null, mod: null, params: null, wp: null, sp: null };
// game state survives re-renders (theme switch, leaving and coming back)
const freshGState = () => ({ seed: null, sit: false, qb: null, anchor: false, calm: false, game: null, idx: -1, speed: null, many: null, manyKey: null, names: null });
let GState = freshGState();
const GStates = {};
function setGame(id) {
  if (!id || id === GAME_ID) return;
  GStates[GAME_ID] = GState; GAME_ID = id;
  GState = GStates[id] || freshGState();
  if (GStates[FIRST_GAME] && GStates[FIRST_GAME].speed != null && GState.speed == null) GState.speed = GStates[FIRST_GAME].speed;
  GS.p = null; GS.params = null; // the engine module and win-probability model stay; this game's parameters load next
}

function loadGame() {
  if (!GS.p) {
    GS.p = Promise.all([
      import('./js/game.js'),
      fetchJSON(`data/games/${GAME_ID}.json`),
      fetchJSON('data/wp.json').catch(() => null),
      import('./js/special.js').catch((e) => { reportSoft(e); return null; }),
      modsReady.field,
    ]).then(([m, params, wp, sp]) => {
      const mod = m.default && !m.simulateGame ? m.default : m;
      if (typeof mod.setGameParams === 'function') mod.setGameParams(params, wp);
      Object.assign(GS, { mod, params, wp, sp });
      return GS;
    }).catch((e) => { GS.p = null; throw e; });
  }
  return GS.p;
}
function gameMeta() {
  const baseId = String(GAME_ID).replace(/_V\d$/, ''); // a model variant (v2) shares its game's schedule row
  const g = { ...(store.schedule.find((x) => x.game_id === baseId) || gameFromId(GAME_ID) || {}), game_id: GAME_ID };
  const P = GS.params || {}; const pg = P.game || {}; const mk = P.market || {};
  const str = (v) => (typeof v === 'string' ? v : null);
  return {
    ...g, home: str(pg.home) || str(P.home) || (P.home && P.home.team) || g.home, away: str(pg.away) || str(P.away) || (P.away && P.away.team) || g.away,
    // the game file's market is rebuilt at each refresh, so it is newer than the schedule loaded with the lab
    stadium: g.stadium || pg.stadium, spread_line: isNum(mk.spread_home) ? mk.spread_home : g.spread_line, total_line: isNum(mk.total) ? mk.total : g.total_line,
    home_implied: isNum(mk.home_implied) ? mk.home_implied : g.home_implied, away_implied: isNum(mk.away_implied) ? mk.away_implied : g.away_implied,
    home_ml: isNum(mk.home_ml) ? mk.home_ml : g.home_ml, away_ml: isNum(mk.away_ml) ? mk.away_ml : g.away_ml,
  };
}
const mmss = (c) => { if (!isNum(c)) return ''; c = Math.max(0, Math.round(c)); return `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`; };
const ordD = (d) => ['', '1st', '2nd', '3rd', '4th'][d] || '';
const ptype = (r) => String((r && r.type) || '').toUpperCase();
function spotOf(rec, teams) {
  if (!rec || !isNum(rec.yl) || ['KO', 'ONS', 'XP', '2PT'].includes(ptype(rec))) return '';
  const opp = rec.pos === teams.home ? teams.away : teams.home;
  const y = Math.round(rec.yl);
  return y === 50 ? '50' : y < 50 ? `${opp} ${y}` : `${rec.pos} ${100 - y}`;
}
function ddOf(rec) {
  if (!rec) return '';
  const t = ptype(rec);
  if (t === 'KO' || t === 'ONS') return t === 'ONS' ? 'Onside kick' : GSTR.kickoff;
  if (t === 'XP') return GSTR.pat;
  if (t === '2PT') return GSTR.two;
  if (!isNum(rec.d) || !rec.d) return '';
  const goal = isNum(rec.tg) && isNum(rec.yl) && rec.tg >= rec.yl;
  return `${ordD(rec.d)} & ${goal ? 'Goal' : rec.tg}`;
}
const scoreArr = (r) => (r && Array.isArray(r.score) ? r.score : [0, 0]);
const isScoring = (plays, i) => { const a = scoreArr(plays[i]), b = i ? scoreArr(plays[i - 1]) : [0, 0]; return a[0] !== b[0] || a[1] !== b[1]; };
const elapsedOf = (r) => { if (!r || !isNum(r.q)) return 0; if (r.q <= 4) return (r.q - 1) * 900 + (900 - (isNum(r.clk) ? r.clk : 900)); return 3600 + (r.q - 5) * 600 + (600 - (isNum(r.clk) ? Math.min(600, r.clk) : 600)); };
const DRIVE_RES = { TD: 'Touchdown', FG: 'Field goal', PUNT: 'Punt', 'END HALF': 'End of half', 'END GAME': 'End of game', DOWNS: 'Turnover on downs', FUMBLE: 'Fumble', INT: 'Interception', 'MISSED FG': 'Missed field goal', SAFETY: 'Safety' };
const driveRes = (x) => (x == null ? '' : DRIVE_RES[String(x).toUpperCase()] || String(x).charAt(0) + String(x).slice(1).toLowerCase());
// kickoffs are logged with the drive of the team receiving them
function dispDrives(plays) { return plays.map((r, i) => (['KO', 'ONS'].includes(ptype(r)) && plays[i + 1] ? plays[i + 1].drive : r.drive)); }
const resGood = (r) => { const s = String(r.res || '').toUpperCase(); return /GOOD|MADE/.test(s) && !/NO/.test(s); };

// timeouts left after play idx: 3 per half (2 in overtime); the engine marks each timeout with {team, left}
function timeoutsAt(plays, idx, teams) {
  const nx = plays[idx + 1] || plays[idx];
  const half = (q) => (q <= 2 ? 1 : q <= 4 ? 2 : 3);
  const cur = nx ? half(nx.q) : 1;
  const full = cur === 3 ? 2 : 3;
  const out = { [teams.home]: full, [teams.away]: full };
  for (let i = 0; i <= idx && i < plays.length; i++) {
    const p = plays[i]; if (half(p.q) !== cur) continue;
    const t = p.timeout;
    if (t && t.team in out) out[t.team] = isNum(t.left) ? t.left : Math.max(0, out[t.team] - 1);
  }
  return out;
}
function teamPeople(P) {
  const out = [];
  for (const side of ['home', 'away']) {
    const T = P && P[side]; if (!T || typeof T !== 'object') continue;
    for (const x of [...(T.players || []), ...(T.qbs || []), T.k, T.p].filter(Boolean)) out.push({ ...x, team: T.team });
  }
  return out;
}
function nameMap(game) {
  const m = new Map();
  for (const x of teamPeople(GS.params)) if (x.id) m.set(String(x.id), x.short || x.name);
  const walk = (x, d) => {
    if (!x || typeof x !== 'object' || d > 4) return;
    if (Array.isArray(x)) { x.forEach((y) => walk(y, d + 1)); return; }
    if ((x.id || x.player_id) && (x.short || x.name) && !m.has(String(x.id || x.player_id))) m.set(String(x.id || x.player_id), x.short || x.name);
    for (const v of Object.values(x)) if (v && typeof v === 'object') walk(v, d + 1);
  };
  walk(game && game.box, 0);
  for (const r of (game && game.plays) || []) if (r.player && r.name && !m.has(String(r.player))) m.set(String(r.player), r.name);
  return m;
}

// live box score from the plays shown so far
function liveBox(plays, upto, teams) {
  const B = {};
  for (const t of [teams.home, teams.away]) B[t] = { passing: new Map(), rushing: new Map(), receiving: new Map(), kicking: new Map(), team: { yds: 0, py: 0, ry: 0, to: 0, plays: 0, pen: 0, peny: 0 } };
  const names = GState.names || new Map();
  const nm = (id, fb) => names.get(String(id)) || fb || String(id || '');
  const get = (t, cat, id, name) => { const m = B[t] && B[t][cat]; if (!m) return null; if (!m.has(id)) m.set(id, { id, name: nm(id, name), att: 0, cmp: 0, yds: 0, td: 0, int: 0, sk: 0, sky: 0, car: 0, lng: null, tgt: 0, rec: 0, fga: 0, fgm: 0, fgl: null, xpa: 0, xpm: 0 }); return m.get(id); };
  for (let i = 0; i <= upto && i < plays.length; i++) {
    const r = plays[i]; const t = ptype(r); const T = B[r.pos]; if (!T) continue;
    const y = isNum(r.yds) ? r.yds : 0; const res = String(r.res || '').toUpperCase();
    const pen = r.pen && typeof r.pen === 'object' ? r.pen : null;
    if (pen && isNum(pen.yds) && B[pen.team]) { B[pen.team].team.pen++; B[pen.team].team.peny += Math.abs(pen.yds); }
    if (t === 'P') {
      T.team.plays++;
      const qb = get(r.pos, 'passing', String(r.qb || 'QB'), 'QB'); qb.att++;
      const rc = r.player ? get(r.pos, 'receiving', String(r.player), r.name) : null;
      if (rc) rc.tgt++;
      const caught = res === 'C' || (res === 'FUM' && r.spec && rowObj(r.spec).res === 'C');
      if (caught) {
        qb.cmp++; qb.yds += y; if (r.td) qb.td++;
        if (rc) { rc.rec++; rc.yds += y; rc.lng = Math.max(rc.lng ?? -99, y); if (r.td) rc.td++; }
        T.team.py += y; T.team.yds += y;
      }
      if (res === 'X' || res === 'INT') { qb.int++; T.team.to++; } else if (r.to) T.team.to++;
    } else if (t === 'S') {
      T.team.plays++;
      const qb = get(r.pos, 'passing', String(r.qb || r.player || 'QB'), r.name); qb.sk++; qb.sky += -y;
      T.team.py += y; T.team.yds += y; if (r.to) T.team.to++;
    } else if (t === 'R' || t === 'SC' || t === 'K') {
      T.team.plays++;
      const id = String(r.player || r.qb || 'RB');
      const ru = get(r.pos, 'rushing', id, r.name); ru.car++; ru.yds += y; ru.lng = Math.max(ru.lng ?? -99, y); if (r.td) ru.td++;
      T.team.ry += y; T.team.yds += y; if (r.to) T.team.to++;
    } else if (t === 'FG') {
      const k = get(r.pos, 'kicking', String(r.player || 'K'), r.name); k.fga++;
      if (resGood(r)) { k.fgm++; const d = isNum(r.yl) ? Math.round(r.yl + 17) : null; if (d) k.fgl = Math.max(k.fgl || 0, d); }
    } else if (t === 'XP') {
      const k = get(r.pos, 'kicking', String(r.player || 'K'), r.name); k.xpa++; if (resGood(r)) k.xpm++;
    } else if (t === 'SPK') { T.team.plays++; const qb = get(r.pos, 'passing', String(r.qb || r.player || 'QB'), r.name); qb.att++; }
    else if (t === 'PUNT' && r.to) T.team.to++;
  }
  return B;
}

function viewGame(main, opt = {}) {
  const meta0 = gameMeta();
  const head = h('header', { class: 'page-head g-head' },
    h('div', null, h('p', { class: 'crumb', text: `${GSTR.crumb} · ${meta0.season || 2026} week ${meta0.week || 15}` }),
      h('h1', { text: GSTR.title(meta0.away, meta0.home) }),
      h('p', { class: 'lede', text: GSTR.lede })));
  main.append(head);
  const loading = progressNote(GSTR.loading);
  main.append(loading.el);
  let killed = false; onCleanup(() => { killed = true; });
  return loadGame().then(() => {
    if (killed) return;
    loading.el.remove();
    const m = gameMeta();
    const wx = GS.params && GS.params.weather;
    head.firstChild.append(h('p', { class: 'g-meta' }, [(GS.params && GS.params.game && GS.params.game.variant) ? `${GS.params.game.variant} form model` : null, kickoffText(m), m.stadium, wx && wx.label ? `Forecast ${wxShort(wx)}, ${wx.temp}°F` : null, isNum(m.spread_line) ? `Market ${m.spread_line >= 0 ? m.home : m.away} −${fmt.num(Math.abs(m.spread_line), 1)}, total ${fmt.num(m.total_line, 1)}` : null].filter(Boolean).join(' · ')));
    buildGamePage(main, opt);
  }).catch((e) => {
    if (killed) return;
    loading.el.remove(); reportSoft(e);
    main.append(errorBox(GSTR.loadFail(e.message || e)));
    window.__lathe.ready = 'game';
  });
}
function questionable() { return teamPeople(GS.params).filter((x) => /^Q/i.test(String(x.status || ''))).map((x) => ({ id: String(x.id), name: x.name || x.short, team: x.team, pos: x.pos })); }
function qbChoices() {
  const P = GS.params || {}; const T = P.away && typeof P.away === 'object' ? P.away : null;
  return ((T && T.qbs) || []).map((x) => ({ id: String(x.id), name: x.name || x.short, status: x.status }));
}
function gameOpts() {
  const sit = GState.sit ? questionable().map((q) => q.id) : [];
  const o = { seed: GState.seed, sit, anchor: !!GState.anchor };
  if (GState.calm) o.weather = false;
  if (GState.qb) o.qb = { [gameMeta().away]: GState.qb };
  return o;
}

function buildGamePage(main, opt) {
  const M = GS.mod; const P = GS.params || {};
  const meta = gameMeta();
  const teams = { home: meta.home, away: meta.away };
  if (opt.seed != null && opt.seed !== GState.seed) { GState.seed = opt.seed; GState.game = null; }
  if (GState.seed == null) GState.seed = Math.floor(Math.random() * 900000) + 100000;
  if (GState.speed == null) GState.speed = reduceMotion.matches ? 'instant' : prefs.get('gspeed', 1);
  const qbs = qbChoices();
  if (GState.qb == null && qbs.length) GState.qb = qbs[0].id;
  if (opt.flags != null) { // options carried in the address (#g-ID~seed~flags), so a shared link replays the same game
    const f = String(opt.flags); const qi = /q(\d+)/.exec(f); const qb = qbs.length ? (qbs[qi ? +qi[1] : 0] || qbs[0]).id : GState.qb;
    const next = { anchor: f.includes('a'), sit: f.includes('s'), calm: f.includes('c'), qb };
    if (next.anchor !== GState.anchor || next.sit !== GState.sit || next.calm !== GState.calm || next.qb !== GState.qb) { Object.assign(GState, next); GState.game = null; }
  }
  const simulate = () => {
    GState.game = M.simulateGame(gameOpts());
    GState.idx = -1; GState.names = nameMap(GState.game);
    GState.dd = dispDrives(GState.game.plays || []);
    GState.drv = new Map(((GState.game.drives) || []).map((d) => [d.n ?? d.drive ?? d.id, d]));
  };
  if (GState.game && !GState.dd) { GState.dd = dispDrives(GState.game.plays || []); GState.drv = new Map((GState.game.drives || []).map((d) => [d.n ?? d.drive ?? d.id, d])); }
  if (!GState.game) simulate();

  // ---------------- scoreboard
  const sb = {};
  const teamBlock = (t, side) => {
    const c = TEAM_FLAT[t] || { bg: '#5B616A', fg: '#FFFFFF' };
    const score = h('span', { class: 'sb-score fig' });
    const tos = h('span', { class: 'sb-tos' }, [0, 1, 2].map(() => h('i')));
    const el = h('div', { class: `sb-team sb-${side}`, style: `--tc:${c.bg};--tf:${c.fg}` },
      h('span', { class: 'sb-flag' }, h('span', { class: 'sb-abbr', text: t })),
      h('span', { class: 'sb-name' }, h('span', { class: 'sb-full', text: teamName(t) }), tos),
      h('span', { class: 'sb-poss', 'aria-hidden': 'true' }), score);
    sb[t] = { el, score, tos };
    return el;
  };
  const sbQ = h('span', { class: 'sb-q' }); const sbClk = h('span', { class: 'sb-clk fig' });
  const sbDD = h('span', { class: 'sb-dd' }); const sbSpot = h('span', { class: 'sb-spot' });
  const sbWpBar = h('span', { class: 'sb-wpbar', 'aria-hidden': 'true' }, h('span'));
  const sbWp = h('span', { class: 'sb-wp' });
  const board = h('section', { class: 'sb', 'aria-label': 'Scoreboard' },
    h('div', { class: 'sb-teams' }, teamBlock(teams.away, 'away'), teamBlock(teams.home, 'home')),
    h('div', { class: 'sb-status' }, h('span', { class: 'sb-time' }, sbQ, sbClk), h('span', { class: 'sb-sit' }, sbDD, sbSpot), h('span', { class: 'sb-wpw' }, sbWp, sbWpBar)));
  const sbLive = h('p', { class: 'sr', 'aria-live': 'polite' });
  const stagewrap = h('div', { class: 'g-stagewrap' }, board, sbLive);
  main.append(stagewrap);

  // ---------------- stage, controls, log
  const fieldEl = h('div', { class: 'g-field field' });
  const cap = h('p', { class: 'g-cap' });
  const btn = (text, cls, fn, extra = {}) => h('button', { class: `btn ${cls || ''}`.trim(), type: 'button', text, on: { click: fn }, ...extra });
  const nextBtn = btn(GSTR.next, 'btn-primary g-next', () => { setAuto(false); stepNext(); }, { 'aria-keyshortcuts': 'ArrowRight' });
  const shareBtn = btn(GSTR.shareBtn, 'btn-primary g-next g-share-btn', () => openShare(), { hidden: true, 'aria-haspopup': 'dialog' });
  const autoBtn = btn(GSTR.auto, 'g-auto', () => toggleAuto(), { 'aria-pressed': 'false', 'aria-keyshortcuts': 'Space' });
  const replayBtn = btn(GSTR.replay, 'btn-quiet g-replay', () => { if (shown != null) show(shown, { replay: shown <= GState.idx }); });
  const speedCtl = segmented(GSTR.speed, [[1, '1×'], [2, '2×'], [4, '4×'], ['instant', GSTR.instant]], GState.speed, (v) => { GState.speed = v; prefs.set('gspeed', v); if (ctrlNow && ctrlNow.setSpeed && v !== 'instant') ctrlNow.setSpeed(v); });
  const skips = h('div', { class: 'g-skips', role: 'group', 'aria-label': 'Skip ahead' },
    btn(GSTR.skipScore, '', () => skip('score')), btn(GSTR.skipDrive, '', () => skip('drive')),
    btn(GSTR.skipQuarter, '', () => skip('quarter')), btn(GSTR.skipFinal, '', () => skip('final')));
  const seedIn = h('input', { class: 'sel g-seed-in', type: 'text', inputmode: 'numeric', 'aria-label': GSTR.seedLabel, value: String(GState.seed) });
  seedIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') seedGo(); });
  const seedGo = () => { const v = parseInt(seedIn.value, 10); if (Number.isFinite(v) && v > 0) newGame(v); else seedIn.value = String(GState.seed); };
  const seedRow = h('div', { class: 'g-seed' },
    btn(GSTR.newGame, '', () => newGame(Math.floor(Math.random() * 900000) + 100000)),
    h('label', { class: 'g-seed-l' }, h('span', { class: 'ctl-label', text: GSTR.seedLabel }), seedIn),
    btn(GSTR.replaySeed, 'btn-quiet', seedGo));
  const bar = h('div', { class: 'g-bar', role: 'group', 'aria-label': 'Play controls' }, nextBtn, shareBtn, autoBtn, h('div', { class: 'g-speed' }, speedCtl));
  const controls = h('div', { class: 'g-controls' },
    h('div', { class: 'g-row' }, replayBtn),
    skips, seedRow, h('p', { class: 'g-keys', text: GSTR.keys }));
  const driveEl = h('div', { class: 'g-drive' });
  const qs = questionable();
  const optsBox = h('div', { class: 'g-opts' },
    h('h3', { text: GSTR.optsTitle }),
    h('div', { class: 'g-opts-row' },
      qbs.length > 1 ? selectCtl(GSTR.neQb(teams.away), qbs.map((q) => [q.id, `${q.name}${/^Q/i.test(q.status || '') ? ' (questionable)' : ''}`]), GState.qb, (v) => { GState.qb = v; resim(); }) : null,
      h('div', { class: 'ctl ctl-check' }, checkCtl(qs.length ? GSTR.sitQ(qs.length) : GSTR.sitQNone, GState.sit, (v) => { GState.sit = v; resim(); })),
      h('div', { class: 'ctl ctl-check' }, checkCtl(GSTR.anchor, GState.anchor, (v) => { GState.anchor = v; resim(); })),
      P.weather && P.weather.label ? h('div', { class: 'ctl ctl-check' }, checkCtl(GSTR.windOn(wxShort(P.weather)), !GState.calm, (v) => { GState.calm = !v; resim(); })) : null),
    P.weather && P.weather.label ? h('p', { class: 'sec-note small', text: GSTR.windNote }) : null,
    qs.length ? h('p', { class: 'sec-note small', text: `Questionable, playing unless sat: ${qs.map((q) => `${q.name} (${q.team}${q.pos ? ` ${q.pos}` : ''})`).join(', ')}.` }) : null,
    h('p', { class: 'sec-note small', text: GSTR.anchorNote(meta.home_implied, meta.away_implied, teams.home, teams.away) }),
    h('p', { class: 'sec-note small', text: GSTR.optsNote }));
  const logList = h('ol', { class: 'pbp', 'aria-label': GSTR.logTitle });
  const logEmpty = h('p', { class: 'pbp-empty', text: GSTR.logEmpty });
  const logBox = h('aside', { class: 'g-log', 'aria-labelledby': 'g-log-h' },
    h('div', { class: 'sec-head' }, h('h2', { id: 'g-log-h', text: GSTR.logTitle }), h('p', { class: 'sec-note small', text: GSTR.logNote })),
    h('div', { class: 'pbp-scroll' }, logEmpty, logList));
  const keySw = (t, shape) => { const c = (TEAM_DOTS[t] || {})[theme()] || { fill: '#5B616A', ring: '#A9AEB5' }; return h('span', { class: `g-sw g-sw-${shape}`, style: `--f:${c.fill};--r:${c.ring}`, 'aria-hidden': 'true' }); };
  const colorKey = h('p', { class: 'g-key' },
    ...[teams.away, teams.home].map((t) => h('span', { class: 'g-key-t' }, keySw(t, 'o'), keySw(t, 'd'), h('span', { text: t }))),
    h('span', { class: 'g-key-n', text: 'Circles have the ball, triangles defend; the player with the blue halo is the target or ball carrier.' }));
  const left = h('div', { class: 'g-left' },
    h('figure', { class: 'stage g-stage' }, fieldEl, h('figcaption', { class: 'g-foot' }, cap)),
    bar,
    h('div', { class: 'g-under' }, colorKey, h('p', { class: 'g-tag', text: GSTR.simTag })),
    controls, driveEl);
  stagewrap.append(h('div', { class: 'g-main' }, left, logBox));
  main.append(optsBox);
  // the first play brings the score, field and controls into view together
  let framed = false;
  const frameStage = () => {
    if (framed) return; framed = true;
    const r = stagewrap.getBoundingClientRect(); const hdr = document.querySelector('claude-header');
    const top = hdr && getComputedStyle(hdr).position === 'sticky' ? hdr.offsetHeight : 0;
    if (Math.abs(r.top - top) > 24) window.scrollTo({ top: window.scrollY + r.top - top - 8, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  };
  for (const b of [nextBtn, autoBtn]) b.addEventListener('click', frameStage);

  const wpEl = h('div', { class: 'chart-wrap g-wp' });
  main.append(section(GSTR.wpTitle, GSTR.wpNote(teams.home), wpEl));
  const boxEl = h('div', { class: 'g-box' });
  const boxShare = h('div', { class: 'g-boxshare', hidden: true }, btn(GSTR.shareBoxBtn, '', () => openShare(), { 'aria-haspopup': 'dialog' }));
  main.append(section(GSTR.boxTitle, GSTR.boxNote, boxShare, boxEl));
  const manySec = section(GSTR.manyTitle, GSTR.manyNote);
  main.append(manySec);
  const assumeSec = section(GSTR.assumeTitle, null);
  main.append(assumeSec);

  // ---------------- play state
  let shown = null, ctrlNow = null, auto = false, timer = 0, watchdog = 0, token = 0;
  const plays = () => (GState.game && GState.game.plays) || [];
  const last = () => plays().length - 1;
  onCleanup(() => { token++; clearTimeout(timer); clearTimeout(watchdog); auto = false; stopStage(); closeShare(); });

  // ---------------- address and share link: seed plus options, so a link replays the same game
  function gameFlags() { const qi = qbs.findIndex((q) => q.id === GState.qb); return `${GState.anchor ? 'a' : ''}${GState.sit ? 's' : ''}${GState.calm ? 'c' : ''}${qi > 0 ? `q${qi}` : ''}`; }
  function gameHash() { const f = gameFlags(); return `#g-${GAME_ID}~${GState.seed}${f ? `~${f}` : ''}`; }
  function syncHash() {
    try {
      if (PUBLIC) { const want = `#${slugOf(GAME_ID)}`; if (location.search || location.hash !== want) history.replaceState(null, '', location.pathname + want); return; } // keep the public address short
      if (location.search || decodeURIComponent(location.hash) !== gameHash()) history.replaceState(null, '', location.pathname + gameHash());
    } catch { /* ignore */ }
  }
  function shareUrl() { const f = gameFlags(); return `${SHARE_PAGE}${slugOf(GAME_ID)}?g=${Number(GState.seed).toString(36)}${f ? `&o=${f}` : ''}`; }
  syncHash();

  // ---------------- share the final result as an image (js/share.js draws it)
  function shareData() {
    const ps = plays(); const end = last(); const fin = scoreArr(ps[end]); // [home, away]
    const B = liveBox(ps, end, teams);
    const full = new Map(teamPeople(GS.params).filter((x) => x.id && x.name).map((x) => [String(x.id), x.name]));
    const nm = (p) => full.get(String(p.id)) || p.name;
    const surname = (x) => { x = String(x || '').trim(); if (/^[A-Z][a-z]?\.\S/.test(x)) return x.replace(/^[^.]*\./, ''); const w = x.replace(/\s+(Jr\.?|Sr\.?|II|III|IV|V)$/, '').split(' '); return w.length > 1 ? w.slice(1).join(' ') : x; };
    const side = (t) => {
      const c = TEAM_FLAT[t] || { bg: '#5B616A', fg: '#FFFFFF' }; const T = B[t].team;
      return { abbr: t, name: teamName(t), short: teamShort(t), bg: c.bg, fg: c.fg, score: t === teams.home ? fin[0] : fin[1], yds: fmt.int(T.yds), py: fmt.int(T.py), ry: fmt.int(T.ry), to: T.to };
    };
    const tdTxt = (k) => (k ? `, ${k} TD` : '');
    const leaders = {};
    for (const t of [teams.away, teams.home]) {
      const T = B[t]; const top = (m, k, need) => [...m.values()].filter((p) => p[need]).sort((a, b) => b[k] - a[k])[0] || null;
      const qb = top(T.passing, 'att', 'att'), ru = top(T.rushing, 'yds', 'car'), rc = top(T.receiving, 'yds', 'rec');
      leaders[t] = {
        passing: qb ? { name: nm(qb), line: `${qb.cmp}/${qb.att}, ${fmt.int(qb.yds)} yds${tdTxt(qb.td)}${qb.int ? `, ${qb.int} INT` : ''}` } : null,
        rushing: ru ? { name: nm(ru), line: `${ru.car} car, ${fmt.int(ru.yds)} yds${tdTxt(ru.td)}` } : null,
        receiving: rc ? { name: nm(rc), line: `${rc.rec} rec, ${fmt.int(rc.yds)} yds${tdTxt(rc.td)}` } : null,
      };
    }
    // touchdowns: any play that put 6 on the board; returns name the returner from the play text
    const tdm = { [teams.home]: new Map(), [teams.away]: new Map() };
    let prev = [0, 0];
    for (let i = 0; i <= end; i++) {
      const r = ps[i]; const sc = scoreArr(r);
      [[0, teams.home], [1, teams.away]].forEach(([k, t]) => {
        if (sc[k] - prev[k] < 6) return;
        let who = r.pos === t && r.player && (r.td || r.scoring === 'TD') ? surname(full.get(String(r.player)) || r.name) : null;
        if (!who) { const mm = [...String(r.desc || '').matchAll(/([A-Z][A-Za-z'-]*\.[A-Z][A-Za-z'-]*(?:\.? [A-Z][A-Za-z'-]+)?) (?:for -?\d+ yards?,|returns for a) TOUCHDOWN/g)].pop(); who = mm ? surname(mm[1]) : 'Return'; }
        tdm[t].set(who, (tdm[t].get(who) || 0) + 1);
      });
      prev = sc;
    }
    const tds = {}; for (const t of [teams.away, teams.home]) tds[t] = [...tdm[t]].map(([who, k]) => (k > 1 ? `${who} (${k})` : who));
    // win probability against game time (10-minute overtime)
    const el = (r) => (r.q <= 4 ? (r.q - 1) * 900 + (900 - r.clk) : 3600 + (r.q - 5) * 600 + (600 - Math.min(600, r.clk)));
    const wp = []; const w0 = pregameWP(); if (isNum(w0)) wp.push([0, w0]);
    for (let i = 0; i <= end; i++) { const r = ps[i]; if (isNum(r.wp) && isNum(r.q) && isNum(r.clk)) wp.push([el(r), r.wp]); }
    const tEnd = wp.length ? wp[wp.length - 1][0] : 3600;
    if (fin[0] !== fin[1]) wp.push([tEnd, fin[0] > fin[1] ? 1 : 0]);
    const ot = ps.some((r) => r.q > 4);
    const winner = fin[0] > fin[1] ? teams.home : fin[1] > fin[0] ? teams.away : null;
    const qbName = (qbs.find((q) => q.id === GState.qb) || {}).name;
    const optsTxt = [GState.calm ? 'no wind' : null, GState.anchor ? 'anchored to the market' : null, GState.sit ? 'questionable players sat' : null, qbs.length && GState.qb !== qbs[0].id && qbName ? `${qbName} at QB` : null].filter(Boolean);
    return {
      away: side(teams.away), home: side(teams.home), winner, ot, wp, tEnd,
      status: winner ? (ot ? 'Final, overtime' : 'Final') : 'Final, tie',
      venue: `${(meta.stadium || '').replace(/^GEHA Field at /, '')}${GS.params && GS.params.weather ? (GState.calm ? ', calm' : `, ${wxShort(GS.params.weather)}`) : ''}`, kicker: `NFL ${meta.season || 2026}, week ${meta.week || 15}`,
      leaders, tds, seedLine: `Seed ${GState.seed}${optsTxt.length ? `, ${optsTxt.join(', ')}` : ''}`,
      url: 'lathesports.com/nfl', credit: 'Data: nflverse, FTN Data via nflverse',
    };
  }
  function postText(d) {
    const W = d.winner === d.home.abbr ? d.home : d.away, L = W === d.home ? d.away : d.home;
    const line = d.winner ? `${W.short} ${W.score}, ${L.short} ${L.score}${d.ot ? ' in overtime' : ''}` : `${d.home.short} ${d.home.score}, ${d.away.short} ${d.away.score}, a tie`;
    return `${d.away.short} at ${d.home.short}, simulated snap by snap: ${line}. Replay this game or play your own:`;
  }
  let shareDlg = null, shareUrlObj = null;
  function closeShare() { if (shareDlg) { try { shareDlg.close(); } catch { /* gone */ } shareDlg.remove(); shareDlg = null; } if (shareUrlObj) { URL.revokeObjectURL(shareUrlObj); shareUrlObj = null; } }
  async function openShare() {
    if (GState.idx < last()) return;
    closeShare();
    const d = shareData(); const url = shareUrl(); const text = postText(d);
    const fileName = `lathe-sports-${teams.away}-${teams.home}-${GState.seed}.png`.toLowerCase();
    const msg = h('p', { class: 'g-share-msg', 'aria-live': 'polite', text: GSTR.shareMaking });
    const img = h('img', { class: 'g-share-img', alt: '', width: 1200, height: 1500, hidden: true });
    const say = (t) => { msg.textContent = t; };
    let blob = null, file = null;
    const canClip = !!(navigator.clipboard && navigator.clipboard.write && window.ClipboardItem);
    const copyImg = async () => { if (!blob || !canClip) return false; try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); return true; } catch { return false; } };
    const save = () => { if (!blob) return; const a = h('a', { href: shareUrlObj, download: fileName }); document.body.append(a); a.click(); a.remove(); say(GSTR.shareSaved); };
    const nativeBtn = btn(GSTR.shareNative, 'btn-primary', async () => {
      try { await navigator.share({ files: [file], text: `${text} ${url}` }); } catch (e) { if (e && e.name !== 'AbortError') say(String(e.message || e)); }
    }, { hidden: true, disabled: true });
    const copyBtn = btn(GSTR.shareCopy, '', async () => { say((await copyImg()) ? GSTR.shareCopied : GSTR.shareXNoCopy); }, { hidden: !canClip, disabled: true });
    const saveBtn = btn(GSTR.shareSave, '', save, { disabled: true });
    const xBtn = btn(GSTR.shareX, '', async () => {
      const w = window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank', 'noopener');
      say((await copyImg()) ? GSTR.shareXNote : GSTR.shareXNoCopy);
      if (!w) say(`${msg.textContent} Your browser blocked the X window.`);
    }, { disabled: true });
    const linkIn = h('input', { class: 'sel g-share-url', type: 'text', readonly: true, value: url, 'aria-label': 'Link to this game' });
    const linkBtn = btn(GSTR.shareLink, 'btn-quiet', async () => { try { await navigator.clipboard.writeText(url); say(GSTR.shareLinkCopied); } catch { linkIn.select(); } });
    const closeBtn = btn(GSTR.shareClose, 'btn-quiet g-share-close', () => closeShare());
    shareDlg = h('dialog', { class: 'g-share', 'aria-labelledby': 'g-share-h' },
      h('div', { class: 'g-share-head' }, h('h2', { id: 'g-share-h', text: GSTR.shareTitle }), closeBtn),
      h('div', { class: 'g-share-frame' }, img),
      h('div', { class: 'g-share-actions' }, nativeBtn, copyBtn, saveBtn, xBtn),
      h('div', { class: 'g-share-link' }, linkIn, linkBtn),
      h('p', { class: 'sec-note small', text: GSTR.shareLinkNote }), msg);
    shareDlg.addEventListener('close', () => closeShare());
    shareDlg.addEventListener('click', (e) => { if (e.target === shareDlg) closeShare(); });
    document.body.append(shareDlg);
    try { shareDlg.showModal(); } catch { shareDlg.setAttribute('open', ''); }
    try {
      const S = await import('./js/share.js');
      blob = await S.shareCardBlob(d);
      if (!shareDlg) return;
      shareUrlObj = URL.createObjectURL(blob);
      img.src = shareUrlObj; img.alt = `Share image: ${d.away.name} ${d.away.score}, ${d.home.name} ${d.home.score}, ${d.status.toLowerCase()}, with win probability and game leaders.`; img.hidden = false;
      file = new File([blob], fileName, { type: 'image/png' });
      const canNative = !!(navigator.canShare && navigator.share && navigator.canShare({ files: [file] }));
      nativeBtn.hidden = !canNative;
      for (const b of [nativeBtn, copyBtn, saveBtn, xBtn]) b.disabled = false;
      say('');
      window.__lathe.shareReady = (window.__lathe.shareReady || 0) + 1;
    } catch (e) { reportSoft(e); say(GSTR.shareFail(e.message || e)); }
  }

  function stopStage() {
    if (fieldEl.__lfSpecial) { try { fieldEl.__lfSpecial.destroy(); } catch (e) { reportSoft(e); } }
    Field.clear(fieldEl); ctrlNow = null;
  }
  const cleanDesc = (d) => String(d || '').replace(/^\(\d{1,2}:\d\d\)\s*/, '').replace(/^\d-(?:\d+|G)\s+(?:[A-Z]{2,3}\s)?\d{1,2}:\s*/, '');
  function renderPlay(i, { animate, onEnd }) {
    const ps = plays(); const r = ps[i]; if (!r) return null;
    stopStage();
    const instant = !animate || GState.speed === 'instant';
    const speed = +GState.speed || 1;
    const wide = (fieldEl.clientWidth || 360) >= 700;
    // one frame for the whole game: the away team defends the left end zone (bottom on phones), the home team the right (top)
    const flip = r.pos === teams.home;
    const hdr = document.querySelector('claude-header');
    const pinned = (hdr && getComputedStyle(hdr).position === 'sticky' ? hdr.offsetHeight : 0) + board.offsetHeight + bar.offsetHeight;
    const room = Math.round(window.innerHeight - pinned - (wide ? 84 : 104));
    const look = { theme: teamTheme(r.pos, r.pos === teams.home ? teams.away : teams.home), aspect: wide ? 0.56 : 1.18, maxHeight: Math.max(wide ? 300 : 260, Math.min(wide ? 560 : 520, room)), simulated: true, controls: false, speed: Math.min(4, speed), autoplay: !instant, reducedMotion: instant ? true : undefined, flip };
    const label = `Simulated · ${r.pos} ball`;
    const t = ptype(r);
    let c = null;
    const done = () => { if (onEnd) onEnd(); };
    if (r.spec && Mods.field && !['KO', 'ONS', 'PUNT', 'FG', 'XP', 'S'].includes(t)) {
      const pl = store.P.get(String(r.player));
      const sp = rowObj(r.spec);
      const isQbRun = t === 'SC' || r.ppos === 'QB' || (r.qb && r.player === r.qb);
      const focusPos = ['WR', 'TE', 'RB'].includes(r.ppos) ? r.ppos : pl ? pl.pos : sp.k === 'R' ? 'RB' : 'WR';
      c = Field.call('animatePlay', fieldEl, r.spec, { ...look, label, focus: !isQbRun && r.name ? { pos: focusPos, name: r.name } : undefined, onEnd: (ev) => { if (!ev || !ev.loop) done(); } });
    } else if (GS.sp && GS.sp.animateSpecial) {
      try {
        const sc = GS.sp.sceneFor(r, ps[i - 1], ps[i + 1], [teams.home, teams.away], ps[i - 2]);
        c = GS.sp.animateSpecial(fieldEl, sc, { ...look, label, situation: [ddOf(r), spotOf(r, teams)].filter(Boolean).join(' · '), result: cleanDesc(r.desc), onEnd: done });
      } catch (e) { reportSoft(e); c = null; }
    }
    if (!c) { Field.draw(fieldEl, { view: 'full', yl: r.yl, tg: r.tg, flip }); setTimeout(done, instant ? 0 : 600); return null; }
    ctrlNow = c;
    if (c.reduced) setTimeout(done, 0); // static key frame (instant mode or reduced motion): the play is over at once
    return c;
  }
  function broadcastLine(r) {
    if (!r) return '';
    const d = String(r.desc || '');
    if (/^\(\d{1,2}:\d\d\)/.test(d)) return d;
    const sit = [ddOf(r), spotOf(r, teams)].filter(Boolean).join(' ');
    return `(${mmss(r.clk)}) ${sit ? `${sit}: ` : ''}${d}`;
  }
  function show(i, { replay = false, animate = true } = {}) {
    const my = ++token; clearTimeout(timer); clearTimeout(watchdog);
    shown = i;
    const r = plays()[i]; if (!r) return;
    if (!replay) paintBoard(i - 1, i);
    cap.replaceChildren(...[replay ? h('span', { class: 'g-replay-tag', text: GSTR.replaying }) : null, h('span', { text: broadcastLine(r) })].filter(Boolean));
    markLog();
    let ended = false;
    const finish = () => {
      if (ended || my !== token) return; ended = true; clearTimeout(watchdog);
      if (!replay) commit(i);
      if (auto && !replay) schedule();
    };
    const c = renderPlay(i, { animate, onEnd: finish });
    const sp = GState.speed === 'instant' || !animate ? 0 : (+GState.speed || 1);
    if (c && !c.reduced && sp) watchdog = setTimeout(finish, ((isNum(c.duration) ? c.duration : 6) / Math.min(4, sp)) * 1000 + 1500);
  }
  function commit(i) {
    if (i > GState.idx) { GState.idx = i; repaint(); }
    syncButtons();
  }
  function repaint() { logSync(); paintBoard(GState.idx, null); paintDrive(); paintWP(); paintBox(); }
  function revealTo(k) {
    k = Math.min(k, last());
    if (k > GState.idx) { GState.idx = k; repaint(); }
    syncButtons();
  }
  function stepNext() {
    if (shown != null && shown > GState.idx) commit(shown); // finish the play on the field first
    if (GState.idx >= last()) { syncButtons(); return; }
    show(GState.idx + 1);
  }
  function schedule() {
    clearTimeout(timer);
    if (!auto) return;
    if (GState.idx >= last()) { setAuto(false); syncButtons(); return; }
    const sp = GState.speed;
    const gap = sp === 'instant' ? 70 : sp >= 4 ? 250 : sp >= 2 ? 450 : 800;
    const my = token;
    timer = setTimeout(() => { if (my === token && auto) show(GState.idx + 1); }, gap);
  }
  function setAuto(v) {
    auto = v; autoBtn.setAttribute('aria-pressed', String(v)); autoBtn.textContent = v ? GSTR.pause : GSTR.auto;
    if (!v) clearTimeout(timer);
  }
  function toggleAuto() {
    if (auto) { setAuto(false); if (ctrlNow && ctrlNow.playing && ctrlNow.pause) { clearTimeout(watchdog); ctrlNow.pause(); } return; }
    if (GState.idx >= last()) return;
    setAuto(true);
    if (shown != null && shown > GState.idx) {
      if (ctrlNow && !ctrlNow.playing && ctrlNow.play) { show(shown); return; } // paused mid-play: restart it
      if (ctrlNow && ctrlNow.playing) return; // it will schedule the next one when it ends
    }
    show(GState.idx + 1);
  }
  function skip(kind) {
    const ps = plays(); if (GState.idx >= last()) return;
    setAuto(false);
    if (shown != null && shown > GState.idx) commit(shown);
    if (GState.idx >= last()) return;
    const from = GState.idx + 1;
    let k = last();
    if (kind === 'score') { for (let j = from; j < ps.length; j++) if (isScoring(ps, j) || ps[j].td) { k = j; break; } }
    else if (kind === 'drive') { const DD = GState.dd; const d = DD[from]; k = from; while (k + 1 < ps.length && DD[k + 1] === d) k++; }
    else if (kind === 'quarter') { const q = ps[from].q; k = from; while (k + 1 < ps.length && ps[k + 1].q === q) k++; }
    revealTo(k - 1);
    show(k, { animate: kind !== 'final' });
  }
  function newGame(seed) {
    setAuto(false); token++; stopStage();
    GState.seed = seed; seedIn.value = String(seed);
    simulate(); resetAll();
    syncHash();
  }
  function resim() { setAuto(false); token++; stopStage(); simulate(); resetAll(); renderMany(); syncHash(); }
  function resetAll() {
    shown = null; logList.replaceChildren(); logState.q.clear(); logState.d.clear(); logState.n = 0;
    repaint(); syncButtons();
    if (GState.idx >= 0) show(GState.idx, { replay: true, animate: false });
    else { Field.draw(fieldEl, { view: 'full' }); cap.textContent = `${teams.away} at ${teams.home}. ${GSTR.logEmpty}`; }
  }
  function syncButtons() {
    const over = GState.idx >= last();
    nextBtn.disabled = over; for (const b of skips.querySelectorAll('button')) b.disabled = over;
    nextBtn.hidden = over; shareBtn.hidden = !over; boxShare.hidden = !over;
    if (over) setAuto(false);
    autoBtn.disabled = over;
    logEmpty.hidden = GState.idx >= 0;
  }

  // ---------------- scoreboard: score after play `done`; situation of play `nextI` (or the snap after `done`)
  function paintBoard(done, nextI) {
    const ps = plays(); const n = nextI != null ? nextI : done + 1;
    const sc = done >= 0 ? scoreArr(ps[done]) : [0, 0];
    const nx = ps[n];
    const over = done >= last() && nextI == null && done >= 0;
    sb[teams.home].score.textContent = String(sc[0]); sb[teams.away].score.textContent = String(sc[1]);
    const tos = timeoutsAt(ps, done, teams);
    for (const t of [teams.home, teams.away]) {
      const k = isNum(tos[t]) ? tos[t] : 3; [...sb[t].tos.children].forEach((e, j) => e.classList.toggle('on', j < k));
      sb[t].tos.setAttribute('aria-label', `${GSTR.to}: ${k}`); sb[t].tos.setAttribute('role', 'img');
      sb[t].el.classList.toggle('has-ball', !over && !!nx && nx.pos === t && !['KO', 'ONS'].includes(ptype(nx)));
      sb[t].el.classList.toggle('is-win', over && (t === teams.home ? sc[0] > sc[1] : sc[1] > sc[0]));
    }
    if (over) { const lr = ps[last()]; sbQ.textContent = lr && lr.q > 4 ? GSTR.finalOT : GSTR.final; sbClk.textContent = ''; sbDD.textContent = ''; sbSpot.textContent = ''; }
    else if (!nx || done < 0 && nextI == null) { sbQ.textContent = GSTR.pregame; sbClk.textContent = ''; sbDD.textContent = ''; sbSpot.textContent = ''; }
    else {
      const half = done >= 0 && ps[done] && ps[done].q === 2 && nx.q === 3 && nextI == null;
      sbQ.textContent = half ? GSTR.half : GSTR.qShort(nx.q); sbClk.textContent = half ? '' : mmss(nx.clk);
      sbDD.textContent = ddOf(nx); sbSpot.textContent = isNum(nx.d) && nx.d ? `${GSTR.ballOn} ${spotOf(nx, teams)}` : '';
    }
    board.classList.toggle('is-final', over);
    const wpv = done >= 0 ? ps[done].wp : pregameWP();
    if (isNum(wpv)) {
      const fav = wpv >= 0.5 ? teams.home : teams.away; const v = wpv >= 0.5 ? wpv : 1 - wpv;
      sbWp.textContent = `${GSTR.winProb(fav)} ${fmt.pct(v, v > 0.995 && v < 1 ? 1 : 0)}`;
      sbWpBar.firstChild.style.width = `${(wpv * 100).toFixed(1)}%`;
    } else sbWp.textContent = '';
    sbLive.textContent = `${teams.away} ${sc[1]}, ${teams.home} ${sc[0]}. ${sbQ.textContent} ${sbClk.textContent}. ${sbDD.textContent} ${sbSpot.textContent}`;
  }
  sbWpBar.style.setProperty('--ta', (TEAM_FLAT[teams.away] || {}).bg || '#5B616A'); sbWpBar.style.setProperty('--th', (TEAM_FLAT[teams.home] || {}).bg || '#1E3FAE');
  function pregameWP() {
    const P2 = GS.params || {};
    const v = pick(P2, ['pregame_wp', 'wp0']) ?? pick(P2.market || {}, ['home_wp', 'wp']);
    if (isNum(v)) return v;
    const ml = meta.home_ml, ma = meta.away_ml;
    if (isNum(ml) && isNum(ma)) { const imp = (x) => (x < 0 ? -x / (-x + 100) : 100 / (x + 100)); const ph = imp(ml), pa = imp(ma); return ph / (ph + pa); }
    return null;
  }

  // ---------------- play-by-play log (incremental, newest first)
  const logState = { q: new Map(), d: new Map(), n: 0 };
  function logSync() {
    const ps = plays(); const DD = GState.dd; const drives = GState.drv;
    const touched = new Set();
    for (let i = logState.n; i <= GState.idx; i++) {
      const r = ps[i]; const dn = DD[i]; const dteam = (drives.get(dn) || {}).team || r.pos;
      let qg = logState.q.get(r.q);
      if (!qg) {
        const ol = h('ol', { class: 'pbp-ds' });
        const li = h('li', { class: 'pbp-q' }, h('h3', { class: 'pbp-qh', text: GSTR.qName(r.q) }), ol);
        logList.prepend(li); qg = { li, ol }; logState.q.set(r.q, qg);
      }
      const dkey = `${r.q}|${dn}`;
      let dg = logState.d.get(dkey);
      if (!dg) {
        const sum = h('span', { class: 'pbp-dsum' });
        const ol = h('ol', { class: 'pbp-plays' });
        const li = h('li', { class: 'pbp-d', style: `--tc:${(TEAM_FLAT[dteam] || {}).bg || '#5B616A'}` }, h('p', { class: 'pbp-dh' }, h('span', { class: 'pbp-team', text: dteam }), h('span', { class: 'pbp-dn', text: dn ? GSTR.driveN(dn) : GSTR.kickoff }), sum), ol);
        qg.ol.prepend(li); dg = { li, ol, sum, drive: dn }; logState.d.set(dkey, dg);
      }
      touched.add(dg);
      const scoring = isScoring(ps, i);
      const b = h('button', { type: 'button', class: `pbp-play${scoring ? ' is-score' : ''}${r.to ? ' is-to' : ''}`, dataset: { i: String(i) }, on: { click: () => { setAuto(false); show(i, { replay: true }); } } },
        h('span', { class: 'pbp-sit', text: [isNum(r.clk) ? mmss(r.clk) : '', ddOf(r), spotOf(r, teams)].filter(Boolean).join(' · ') }),
        h('span', { class: 'pbp-desc', text: cleanDesc(r.desc) }),
        scoring ? h('span', { class: 'pbp-score fig', text: `${teams.away} ${scoreArr(r)[1]}, ${teams.home} ${scoreArr(r)[0]}` }) : null);
      dg.ol.prepend(h('li', null, b));
      logState.n = i + 1;
    }
    // drive summaries: the drive in progress and any touched
    if (GState.idx >= 0) for (const dg of logState.d.values()) if (dg.drive === DD[GState.idx]) touched.add(dg);
    for (const dg of touched) {
      const rs = []; let lastI = -1;
      for (let i = 0; i < ps.length; i++) if (DD[i] === dg.drive) { lastI = i; if (i <= GState.idx) rs.push(ps[i]); }
      if (!rs.length) continue;
      const done = lastI <= GState.idx;
      const st = driveSummary(dg.drive, rs, done);
      const res = done ? st.result || driveResult(ps, lastI) : GSTR.inProgress;
      dg.sum.textContent = `${dg.drive ? GSTR.driveLine(st.plays, st.yds, st.time) : ''}${res && dg.drive ? ` · ${res}` : ''}`;
    }
    markLog();
  }
  const SNAPS = ['P', 'R', 'S', 'SC', 'K', 'SPK'];
  function driveStats(rs) {
    const own = rs.filter((r) => r.pos === rs[rs.length - 1].pos || r.pos === (rs.find((x) => SNAPS.includes(ptype(x))) || rs[0]).pos);
    const sn = own.filter((r) => SNAPS.includes(ptype(r)));
    let yds = 0; for (const r of sn) if (isNum(r.yds)) yds += r.yds;
    for (const r of own) if (ptype(r) === 'PEN' && r.pen && isNum(r.pen.yds)) yds += r.pen.team === r.pos ? -Math.abs(r.pen.yds) : Math.abs(r.pen.yds);
    const t0 = elapsedOf(sn[0] || rs[0]), t1 = elapsedOf(rs[rs.length - 1]);
    return { plays: sn.length, yds: Math.round(yds), time: t1 > t0 ? mmss(t1 - t0) : '' };
  }
  function driveSummary(dn, rs, done) {
    const d = GState.drv.get(dn);
    if (done && d) { const own = driveStats(rs); return { plays: own.plays, yds: own.yds, time: isNum(d.top) && d.top >= 1 ? mmss(d.top) : own.time, result: driveRes(d.result) }; }
    return { ...driveStats(rs), result: '' };
  }
  function driveResult(ps, k) {
    const r = ps[k]; if (!r) return '';
    const t = ptype(r);
    for (let j = k; j >= 0 && ps[j].drive === r.drive; j--) if (ps[j].td) return ps[j].pos === r.pos || ['XP', '2PT'].includes(t) ? 'Touchdown' : 'Defensive touchdown';
    if (t === 'FG') return resGood(r) ? 'Field goal' : 'Missed field goal';
    if (t === 'PUNT') return 'Punt';
    if (r.to) return /^(X|INT)$/.test(String(r.res).toUpperCase()) ? 'Interception' : 'Fumble';
    if (t === 'KO' || t === 'ONS') return t === 'ONS' ? 'Onside kick' : 'Kickoff';
    const n = ps[k + 1];
    if (!n) return 'End of game';
    if (n.q !== r.q && r.q === 2) return 'End of half';
    if (n.q !== r.q && r.q >= 4) return 'End of regulation';
    if (isScoring(ps, k)) return 'Safety';
    if (n.pos !== r.pos) return 'Turnover on downs';
    return '';
  }
  function markLog() {
    for (const b of logList.querySelectorAll('.pbp-play[aria-current]')) b.removeAttribute('aria-current');
    const b = shown != null ? logList.querySelector(`.pbp-play[data-i="${shown}"]`) : null;
    if (b) b.setAttribute('aria-current', 'true');
  }

  // ---------------- drive chart strip: current drive, possession team attacking right
  let drW = 0; const drHead = h('p', { class: 'g-drive-h' }); const drSvg = h('div', { class: 'chart-wrap' });
  driveEl.append(drHead, drSvg);
  const drRo = new ResizeObserver((ents) => { const w = Math.round(ents[0].contentRect.width); if (w && Math.abs(w - drW) > 2) { drW = w; paintDrive(); } });
  drRo.observe(drSvg); onCleanup(() => drRo.disconnect());
  function paintDrive() {
    const ps = plays(); const DD = GState.dd;
    const nextR = ps[GState.idx + 1]; const curR = ps[GState.idx];
    const ci = GState.idx, ni = GState.idx + 1;
    let dnum = curR && (!nextR || DD[ni] !== DD[ci]) ? DD[ci] : nextR ? DD[ni] : curR ? DD[ci] : null;
    const rs = []; for (let i = 0; i <= GState.idx; i++) if (DD[i] === dnum) rs.push(ps[i]);
    const dinfo = GState.drv.get(dnum);
    const first = rs.find((r) => SNAPS.includes(ptype(r))) || nextR;
    if (!first || !dnum) { drHead.replaceChildren(h('span', { class: 'g-drive-s', text: GState.idx < 0 ? GSTR.logEmpty : '' })); drSvg.replaceChildren(); return; }
    const team = (dinfo && dinfo.team) || first.pos;
    let k = -1; for (let i = 0; i < ps.length; i++) if (DD[i] === dnum) k = i;
    const complete = k >= 0 && k <= GState.idx;
    const st = rs.length ? driveSummary(dnum, rs, complete) : { plays: 0, yds: 0, time: '' };
    const res = complete ? st.result || driveResult(ps, k) : '';
    const startR = rs.find((r) => SNAPS.includes(ptype(r)) && r.pos === team);
    drHead.replaceChildren(
      h('span', { class: 'pbp-team', style: `--tc:${(TEAM_FLAT[team] || {}).bg || '#5B616A'}`, text: team }), ' ',
      h('span', { class: 'g-drive-n', text: GSTR.driveN(dnum) }),
      startR ? h('span', { class: 'g-drive-s', text: ` · start ${spotOf(startR, teams)}` }) : null,
      rs.length ? h('span', { class: 'g-drive-s', text: ` · ${GSTR.driveLine(st.plays, st.yds, st.time)}` }) : null,
      res ? h('strong', { text: ` · ${res}` }) : rs.length ? h('span', { class: 'g-drive-s', text: ` · ${GSTR.inProgress}` }) : null);
    if (!drW) return;
    const W = drW;
    const rows = rs.filter((r) => r.pos === team && isNum(r.yl) && ['P', 'R', 'S', 'SC', 'K', 'SPK', 'PEN', 'PUNT', 'FG', '2PT'].includes(ptype(r))).slice(-14);
    const RH = 9; const H = 18 + Math.max(2, rows.length) * RH + 16;
    // fixed frame, as on the field: away team defends the left end zone, home team the right
    const ez = W / 12; const fwd = team === teams.away; const X = (yl) => ez + (fwd ? 100 - yl : yl) / 100 * (W - 2 * ez);
    const svg = s('svg', { class: 'chart dchart', width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Drive chart. ${drHead.textContent}` });
    svg.appendChild(s('rect', { class: 'dc-ez', x: 0, y: 0, width: ez, height: H - 14, style: `fill:${(TEAM_FLAT[teams.away] || {}).bg || ''};opacity:.22` }));
    svg.appendChild(s('rect', { class: 'dc-ez dc-ez2', x: W - ez, y: 0, width: ez, height: H - 14, style: `fill:${(TEAM_FLAT[teams.home] || {}).bg || ''};opacity:.22` }));
    svg.appendChild(s('text', { class: 'dc-ezl', x: ez / 2, y: (H - 14) / 2 + 4, 'text-anchor': 'middle' }, teams.away));
    svg.appendChild(s('text', { class: 'dc-ezl', x: W - ez / 2, y: (H - 14) / 2 + 4, 'text-anchor': 'middle' }, teams.home));
    for (let yd = 10; yd <= 90; yd += 10) { const x = X(yd); svg.appendChild(s('line', { class: 'grid', x1: x, x2: x, y1: 0, y2: H - 14 })); if (W > 420 || yd % 20 === 10) svg.appendChild(s('text', { class: 'tick', x, y: H - 2, 'text-anchor': 'middle' }, String(yd <= 50 ? yd : 100 - yd))); }
    if (nextR && nextR.drive === dnum && nextR.pos === team && isNum(nextR.yl)) {
      svg.appendChild(s('line', { class: 'dc-los', x1: X(nextR.yl), x2: X(nextR.yl), y1: 0, y2: H - 14 }));
      if (isNum(nextR.tg) && nextR.d && nextR.tg < nextR.yl) svg.appendChild(s('line', { class: 'dc-fd', x1: X(nextR.yl - nextR.tg), x2: X(nextR.yl - nextR.tg), y1: 0, y2: H - 14 }));
    }
    rows.forEach((r, j) => {
      const t = ptype(r); const y0 = 10 + j * RH + RH / 2;
      let y1 = r.yl - (isNum(r.yds) ? r.yds : 0);
      if (t === 'PEN' && r.pen && isNum(r.pen.yds)) y1 = r.yl + (r.pen.team === team ? Math.abs(r.pen.yds) : -Math.abs(r.pen.yds));
      if (t === 'FG') y1 = -4; else if (t === 'PUNT') y1 = r.yl - (isNum(r.yds) ? r.yds : 40);
      const a = X(r.yl), b = X(clamp(y1, -5, 105));
      const res = String(r.res || '').toUpperCase();
      const cls = r.td ? 'dc-td' : r.to ? 'dc-to' : t === 'P' ? (res === 'C' ? 'dc-p' : 'dc-inc') : t === 'R' || t === 'SC' ? 'dc-r' : t === 'PEN' ? 'dc-pen' : t === 'PUNT' || t === 'FG' ? (t === 'FG' && resGood(r) ? 'dc-td' : 'dc-k') : 'dc-neg';
      const g = s('g', { class: 'dc-row' });
      g.appendChild(s('rect', { class: 'hit', x: 0, y: y0 - RH / 2, width: W, height: RH, fill: 'transparent' }));
      if (Math.abs(b - a) < 3) g.appendChild(s('circle', { class: `dc-m ${cls}`, cx: a, cy: y0, r: 2.6 }));
      else { g.appendChild(s('line', { class: `dc-a ${cls}`, x1: a, x2: b, y1: y0, y2: y0 })); g.appendChild(s('path', { class: `dc-m ${cls}`, d: `M${b},${y0}l${b > a ? -5 : 5},-3.2v6.4z` })); }
      hoverable(g, [broadcastLine(r)]);
      svg.appendChild(g);
    });
    drSvg.replaceChildren(svg);
  }

  // ---------------- win probability chart
  let wpW = 0;
  const wpRo = new ResizeObserver((ents) => { const w = Math.round(ents[0].contentRect.width); if (w && Math.abs(w - wpW) > 2) { wpW = w; paintWP(); } });
  wpRo.observe(wpEl); onCleanup(() => wpRo.disconnect());
  function paintWP() {
    if (!wpW) return;
    const W = wpW; const ps = plays(); const H = 210, m = { l: 40, r: 40, t: 14, b: 24 };
    const T = Math.max(3600, elapsedOf(ps[ps.length - 1]));
    const X = (e) => m.l + e / T * (W - m.l - m.r); const Y = (p) => m.t + (1 - p) * (H - m.t - m.b);
    const svg = s('svg', { class: 'chart wpchart', width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': GSTR.wpTitle });
    for (const p of [0, 0.25, 0.5, 0.75, 1]) { svg.appendChild(s('line', { class: p === 0.5 ? 'axis' : 'grid', x1: m.l, x2: W - m.r, y1: Y(p), y2: Y(p) })); svg.appendChild(s('text', { class: 'tick', x: m.l - 6, y: Y(p) + 4, 'text-anchor': 'end' }, `${p * 100}%`)); }
    const qe = [900, 1800, 2700, 3600]; if (T > 3600) qe.push(T);
    let q0 = 0; qe.forEach((e, i) => { if (e < T) svg.appendChild(s('line', { class: 'grid', x1: X(e), x2: X(e), y1: m.t, y2: H - m.b })); svg.appendChild(s('text', { class: 'tick', x: X((q0 + e) / 2), y: H - 6, 'text-anchor': 'middle' }, i < 4 ? `Q${i + 1}` : 'OT')); q0 = e; });
    svg.appendChild(s('text', { class: 'axlabel', x: W - m.r + 6, y: Y(0.9), 'text-anchor': 'start' }, teams.home));
    svg.appendChild(s('text', { class: 'axlabel', x: W - m.r + 6, y: Y(0.1) + 4, 'text-anchor': 'start' }, teams.away));
    const p0 = pregameWP(); const pts = [];
    if (isNum(p0)) pts.push({ e: 0, p: p0, i: -1 });
    for (let i = 0; i <= GState.idx; i++) if (isNum(ps[i].wp)) pts.push({ e: elapsedOf(ps[i]), p: ps[i].wp, i });
    if (pts.length > 1) {
      const d = pts.map((q, j) => `${j ? 'L' : 'M'}${X(q.e).toFixed(1)},${Y(q.p).toFixed(1)}`).join('');
      svg.appendChild(s('path', { class: 'wp-area', d: `${d}L${X(pts[pts.length - 1].e).toFixed(1)},${Y(0.5)}L${X(pts[0].e).toFixed(1)},${Y(0.5)}Z` }));
      svg.appendChild(s('path', { class: 'line', d }));
    }
    for (const q of pts) {
      if (q.i < 0) continue;
      const sc = isScoring(ps, q.i); if (!sc && !ps[q.i].to) continue;
      const g = s('g', { class: 'pt' }, s('circle', { class: 'hit', cx: X(q.e), cy: Y(q.p), r: 10 }), s('circle', { class: sc ? 'dot' : 'dot wp-to', cx: X(q.e), cy: Y(q.p), r: 3.5 }));
      hoverable(g, [broadcastLine(ps[q.i]), `${teams.home} win ${fmt.pct(q.p, 0)}`]);
      g.style.cursor = 'pointer';
      g.addEventListener('click', () => { setAuto(false); show(q.i, { replay: true }); });
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter') { setAuto(false); show(q.i, { replay: true }); } });
      svg.appendChild(g);
    }
    const lq = pts[pts.length - 1];
    if (lq) {
      svg.appendChild(s('circle', { class: 'dot dot-end', cx: X(lq.e), cy: Y(lq.p), r: 4.5 }));
      const right = X(lq.e) > W - m.r - 70;
      svg.appendChild(s('text', { class: 'endlabel', x: X(lq.e) + (right ? -8 : 8), y: Y(lq.p) + (lq.p > 0.85 ? 18 : -8), 'text-anchor': right ? 'end' : 'start' }, `${teams.home} ${fmt.pct(lq.p, 0)}`));
    }
    wpEl.replaceChildren(svg);
  }

  // ---------------- box score
  function paintBox() {
    const B = liveBox(plays(), GState.idx, teams);
    boxEl.replaceChildren();
    for (const t of [teams.away, teams.home]) {
      const T = B[t]; const tt = T.team;
      const tbl = (cap2, head, rows) => h('div', { class: 'scroll g-tblw' }, h('table', { class: 'tbl g-tbl' }, h('caption', { class: 'g-cap2', text: cap2 }),
        h('thead', null, h('tr', null, head.map((c, i) => h('th', { scope: 'col', class: i ? 'num' : '', text: c })))),
        h('tbody', null, rows.length ? rows.map((r) => h('tr', null, r.map((c, i) => (i ? h('td', { class: 'num fig', text: String(c) }) : h('th', { scope: 'row', text: c }))))) : h('tr', null, h('td', { colspan: head.length, class: 'g-none', text: GSTR.noStats })))));
      const by = (m, k) => [...m.values()].sort((a, b) => b[k] - a[k] || b.yds - a.yds);
      boxEl.append(h('div', { class: 'g-boxteam', style: `--tc:${(TEAM_FLAT[t] || {}).bg || '#5B616A'}` },
        h('h3', { class: 'g-boxh' }, h('span', { class: 'pbp-team', text: t }), ` ${teamName(t)}`),
        h('p', { class: 'g-boxsum' }, `${fmt.int(tt.yds)} total yards (${fmt.int(tt.py)} passing, ${fmt.int(tt.ry)} rushing) · ${tt.to} turnover${tt.to === 1 ? '' : 's'}${tt.pen ? ` · ${tt.pen} penalt${tt.pen === 1 ? 'y' : 'ies'} for ${tt.peny} yards` : ''}`),
        tbl(GSTR.passing, ['Player', 'C/Att', 'Yds', 'TD', 'Int', 'Sacks'], by(T.passing, 'att').filter((p) => p.att || p.sk).map((p) => [p.name, `${p.cmp}/${p.att}`, fmt.int(p.yds), p.td, p.int, p.sk ? `${p.sk} (−${p.sky})` : '0'])),
        tbl(GSTR.rushing, ['Player', 'Car', 'Yds', 'TD', 'Long'], by(T.rushing, 'car').map((p) => [p.name, p.car, fmt.int(p.yds), p.td, p.lng ?? '–'])),
        tbl(GSTR.receiving, ['Player', 'Rec/Tgt', 'Yds', 'TD', 'Long'], by(T.receiving, 'tgt').map((p) => [p.name, `${p.rec}/${p.tgt}`, fmt.int(p.yds), p.td, p.rec ? p.lng : '–'])),
        tbl(GSTR.kicking, ['Player', 'FG', 'Long', 'XP'], [...T.kicking.values()].map((p) => [p.name, `${p.fgm}/${p.fga}`, p.fgl ?? '–', `${p.xpm}/${p.xpa}`]))));
    }
  }

  // ---------------- 10,000 games
  const manyBody = h('div', { class: 'g-many' });
  const manyBtn = btn(GSTR.manyBtn, 'btn-primary g-many-btn', () => runMany());
  const manyProg = progressNote(GSTR.manyRun('0%')); manyProg.el.hidden = true;
  manySec.append(h('div', { class: 'g-many-top' }, manyBtn, manyProg.el), manyBody);
  const manyKey = () => JSON.stringify({ sit: GState.sit, qb: GState.qb, anchor: GState.anchor, calm: GState.calm });
  function renderMany() {
    manyBody.replaceChildren();
    if (GState.many && GState.manyKey === manyKey()) {
      renderManyResults(manyBody, GState.many, meta, teams);
      const extra = [manyReplayEl(GState.many), avgBoxEl(GState.many)].filter(Boolean);
      const facts = manyBody.querySelector('.g-facts');
      if (facts) facts.after(...extra); else manyBody.prepend(...extra);
      manyBtn.textContent = GSTR.manyAgain;
    } else manyBtn.textContent = GSTR.manyBtn;
  }
  function manyReplayEl(R) {
    const ex = Array.isArray(R.examples) ? R.examples.filter((e) => isNum(e.seed)) : [];
    if (!ex.length) return null;
    const favHome = !(isNum(R.away_win) && isNum(R.home_win)) || R.home_win >= R.away_win;
    const fav = favHome ? teams.home : teams.away, dog = favHome ? teams.away : teams.home;
    const lab = { typical: `A typical ${teamShort(fav)} win`, upset: `A ${teamShort(dog)} upset`, close: 'A one-score finish' };
    const note = {
      typical: (e) => `${teamShort(fav)} win ${fmt.pct(e.share, 0)} of the games; this one is near their usual score.`,
      upset: (e) => `${teamShort(dog)} win ${fmt.pct(e.share, 0)} of the games; this one is near their usual winning score.`,
      close: (e) => `${fmt.pct(e.share, 0)} of the games are decided by 3 points or fewer, or in overtime.`,
    };
    return h('div', { class: 'g-replays' },
      h('h3', { class: 'sub-h', text: GSTR.replayTitle }), h('p', { class: 'sec-note small', text: GSTR.replayNote }),
      h('div', { class: 'g-ex-list' }, ex.map((e) => h('div', { class: 'g-ex' },
        h('p', { class: 'g-ex-k', text: lab[e.kind] || 'A game from this run' }),
        h('p', { class: 'g-ex-s fig', text: `${teams.away} ${e.away}, ${teams.home} ${e.home}${e.ot ? ' (OT)' : ''}` }),
        note[e.kind] && isNum(e.share) ? h('p', { class: 'g-ex-n', text: note[e.kind](e) }) : null,
        btn(GSTR.replayBtn, 'btn-primary', () => replayExample(e.seed))))));
  }
  function replayExample(seed) {
    newGame(seed);
    board.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
    setTimeout(() => { if (main.isConnected && !auto && GState.idx < last()) toggleAuto(); }, reduceMotion.matches ? 0 : 450);
  }
  function avgBoxEl(R) {
    const AB = R.avg_box; if (!AB || !AB[teams.home] || !AB[teams.away]) return null;
    const n = pick(R, ['n'], 10000); const TR = R.team_rates || {};
    const full = new Map(teamPeople(GS.params).filter((x) => x.id && x.name).map((x) => [String(x.id), x.name]));
    const nm = (p) => full.get(String(p.id)) || p.name || p.short;
    const f1 = (v) => fmt.num(v, 1);
    const tbl = (cap2, head, rows) => h('div', { class: 'scroll g-tblw' }, h('table', { class: 'tbl g-tbl' }, h('caption', { class: 'g-cap2', text: cap2 }),
      h('thead', null, h('tr', null, head.map((c, i) => h('th', { scope: 'col', class: i ? 'num' : '', text: c })))),
      h('tbody', null, rows.length ? rows.map((r) => h('tr', null, r.map((c, i) => (i ? h('td', { class: 'num fig', text: String(c) }) : h('th', { scope: 'row', text: c }))))) : h('tr', null, h('td', { colspan: head.length, class: 'g-none', text: GSTR.noStats })))));
    const teamEl = (t, side) => {
      const B = AB[t]; const r = TR[side] || {};
      const to = (isNum(r.ints) ? r.ints : 0) + (isNum(r.fum_lost) ? r.fum_lost : 0);
      return h('div', { class: 'g-boxteam', style: `--tc:${(TEAM_FLAT[t] || {}).bg || '#5B616A'}` },
        h('h3', { class: 'g-boxh' }, h('span', { class: 'pbp-team', text: t }), ` ${teamName(t)}`),
        isNum(r.points) ? h('p', { class: 'g-boxsum' }, `Averages ${f1(r.points)} points, ${fmt.int(r.yards)} total yards and ${f1(to)} turnovers a game`) : null,
        tbl(GSTR.passing, ['Player', 'C/Att', 'Yds', 'TD', 'Int', 'Sacks'], B.passing.slice(0, 2).map((p) => [nm(p), `${f1(p.cmp)}/${f1(p.att)}`, fmt.int(p.yds), f1(p.td), f1(p.int), f1(p.sacks)])),
        tbl(GSTR.rushing, ['Player', 'Car', 'Yds', 'TD', 'Anytime TD'], B.rushing.slice(0, 4).map((p) => [nm(p), f1(p.car), fmt.int(p.yds), f1(p.td), isNum(p.any_td) ? fmt.pct(p.any_td, 0) : '–'])),
        tbl(GSTR.receiving, ['Player', 'Rec/Tgt', 'Yds', 'TD', 'Anytime TD'], B.receiving.slice(0, 7).map((p) => [nm(p), `${f1(p.rec)}/${f1(p.tgt)}`, fmt.int(p.yds), f1(p.td), isNum(p.any_td) ? fmt.pct(p.any_td, 0) : '–'])));
    };
    return h('div', { class: 'g-avgbox' },
      h('h3', { class: 'sub-h', text: GSTR.avgBoxTitle }), h('p', { class: 'sec-note small', text: GSTR.avgBoxNote(fmt.int(n)) }),
      h('div', { class: 'g-box' }, teamEl(teams.away, 'away'), teamEl(teams.home, 'home')));
  }
  let manyRunning = false;
  async function runMany() {
    if (manyRunning) return; manyRunning = true;
    manyBtn.disabled = true; manyProg.el.hidden = false; manyProg.set(0);
    const N = 10000; const key = manyKey(); const o = { ...gameOpts(), seed: GState.seed };
    const label = manyProg.el.querySelector('p'); label.textContent = GSTR.manyRun('0%');
    const onP = (a, b) => { const f = progFrac(a, b, N); if (isNum(f)) { manyProg.set(f); label.textContent = GSTR.manyRun(fmt.pct(f, 0)); } };
    let res = null;
    try { res = await manyInWorker(N, o, onP); }
    catch (e) {
      reportSoft(`worker unavailable, main thread: ${e && e.message || e}`);
      label.textContent = GSTR.manyMain;
      await new Promise((r) => setTimeout(r, 80));
      try { res = await manySliced(N, o, onP); } catch (e2) { reportSoft(e2); manyBody.replaceChildren(errorBox(GSTR.manyFail(e2.message || e2))); }
    }
    manyRunning = false;
    if (res) { GState.many = res; GState.manyKey = key; }
    if (!main.isConnected) return;
    manyBtn.disabled = false; manyProg.el.hidden = true;
    if (res) { renderMany(); window.__lathe.manyDone = (window.__lathe.manyDone || 0) + 1; }
  }
  renderMany();

  renderAssumptions(assumeSec, P, M);

  // ---------------- keyboard
  const onKey = (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const tg = e.target; const tag = tg && tg.tagName;
    if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'CANVAS', 'A', 'SUMMARY'].includes(tag) || (tg && tg.isContentEditable) || (tg && tg.closest && tg.closest('[role="radiogroup"],[tabindex]:not(main)'))) return;
    if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); toggleAuto(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setAuto(false); stepNext(); }
  };
  document.addEventListener('keydown', onKey); onCleanup(() => document.removeEventListener('keydown', onKey));

  resetAll();
  window.__lathe.game = { get idx() { return GState.idx; }, get n() { return plays().length; }, get seed() { return GState.seed; }, get final() { return GState.game.final; }, get box() { return GState.game.box; }, get auto() { return auto; }, get plays() { return plays(); }, liveBox: () => liveBox(plays(), GState.idx, teams), goto: (i) => { setAuto(false); if (shown != null && shown > GState.idx) commit(shown); revealTo(i - 1); show(i); } };
  window.__lathe.ready = 'game';
}

function progFrac(a, b, n) {
  if (isNum(a) && isNum(b) && b > 0) return a / b;
  if (isNum(a)) return a <= 1 ? a : a / n;
  if (a && typeof a === 'object') { const i = pick(a, ['i', 'done', 'k']); const nn = pick(a, ['n', 'total'], n); if (isNum(i)) return i / nn; if (isNum(a.frac)) return a.frac; }
  return null;
}
// 10,000 games off the main thread when the browser allows a module worker; else on the page
function manyInWorker(n, opts, onP) {
  return new Promise((resolve, reject) => {
    let w = null, url = null;
    try {
      const gameUrl = new URL('js/game.js', location.href).href;
      const src = `import * as G0 from ${JSON.stringify(gameUrl)};
const G = G0.default && !G0.simulateMany ? G0.default : G0;
self.onmessage = async (e) => {
  try {
    const { params, wp, n, opts } = e.data;
    if (G.setGameParams) G.setGameParams(params, wp);
    let last = 0;
    const r = await G.simulateMany(n, opts, (a, b) => { const t = Date.now(); if (t - last > 100) { last = t; self.postMessage({ p: [a, b] }); } });
    self.postMessage({ r });
  } catch (err) { self.postMessage({ err: String(err && err.stack || err) }); }
};
self.postMessage({ ready: 1 });`;
      url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      w = new Worker(url, { type: 'module' });
    } catch (e) { if (url) URL.revokeObjectURL(url); reject(e); return; }
    let ok = false;
    const end = () => { try { w.terminate(); } catch { /* gone */ } URL.revokeObjectURL(url); };
    const t0 = setTimeout(() => { if (!ok) { end(); reject(new Error('worker did not start')); } }, 6000);
    w.onmessage = (e) => {
      const d = e.data || {};
      if (d.ready) { ok = true; clearTimeout(t0); w.postMessage({ params: GS.params, wp: GS.wp, n, opts }); }
      else if (d.p) { try { onP(...d.p); } catch { /* ignore */ } }
      else if (d.r) { end(); resolve(d.r); }
      else if (d.err) { end(); reject(new Error(d.err)); }
    };
    w.onerror = (e) => { clearTimeout(t0); end(); reject(new Error(e.message || 'worker error')); };
  });
}
async function manySliced(n, opts, onP) {
  // main thread: let the progress bar paint, then run (simulateMany may itself yield)
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  const M = GS.mod;
  return await (typeof M.simulateManyAsync === 'function' ? M.simulateManyAsync(n, opts, onP) : M.simulateMany(n, opts, onP));
}

// histograms: [[v,count]...], [{v,n}...], {bins,counts}, {lo,step,counts}, {x,y} or {v:count}
function histPairs(hst) {
  if (!hst) return [];
  if (Array.isArray(hst)) {
    if (!hst.length) return [];
    if (Array.isArray(hst[0])) return hst.map(([v, c]) => [+v, +c]);
    if (typeof hst[0] === 'object') return hst.map((o) => [+pick(o, ['v', 'x', 'value', 'bin', 'lo']), +pick(o, ['n', 'count', 'c', 'p', 'share'])]);
    return hst.map((c, i) => [i, +c]);
  }
  if (Array.isArray(hst.bins) && Array.isArray(hst.counts)) return hst.bins.map((b, i) => [+(Array.isArray(b) ? b[0] : b), +hst.counts[i]]);
  if (Array.isArray(hst.edges) && Array.isArray(hst.counts)) return hst.counts.map((c, i) => [+hst.edges[i], +c]);
  if (Array.isArray(hst.counts) && isNum(hst.lo ?? hst.min ?? hst.start)) { const lo = hst.lo ?? hst.min ?? hst.start; const st = hst.step || hst.width || 1; return hst.counts.map((c, i) => [lo + i * st, +c]); }
  if (Array.isArray(hst.x) && Array.isArray(hst.y)) return hst.x.map((v, i) => [+v, +hst.y[i]]);
  return Object.entries(hst).filter(([k]) => Number.isFinite(+k)).map(([k, v]) => [+k, +v]).sort((a, b) => a[0] - b[0]);
}
function distChart(el, pairs, { line, lineLabel, fmtX = (v) => String(v), title, leftLabel, rightLabel }) {
  const tot = pairs.reduce((a, p) => a + p[1], 0) || 1;
  const draw = (W) => {
    el.replaceChildren();
    if (!pairs.length) return;
    const H = 180, m = { l: 34, r: 8, t: 26, b: 24 };
    const xs = pairs.map((p) => p[0]); let lo = Math.min(...xs), hi = Math.max(...xs);
    if (isNum(line)) { lo = Math.min(lo, Math.floor(line) - 1); hi = Math.max(hi, Math.ceil(line) + 1); }
    const diffs = pairs.slice(1).map((p, i) => p[0] - pairs[i][0]).filter((d) => d > 0);
    const step = diffs.length ? Math.min(...diffs) : 1;
    const nb = (hi - lo) / step + 1;
    const X = (v) => m.l + (v - lo) / step / nb * (W - m.l - m.r);
    const bw = Math.max(1, (W - m.l - m.r) / nb - (nb > 60 ? 0.5 : 1));
    const ymax = Math.max(...pairs.map((p) => p[1] / tot));
    const ticks = niceTicks(0, ymax, 3); const top = Math.max(ymax, ticks[ticks.length - 1]);
    const Y = (f) => m.t + (1 - f / top) * (H - m.t - m.b);
    const svg = s('svg', { class: 'chart', width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': title || '' });
    for (const t of ticks) { svg.appendChild(s('line', { class: 'grid', x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t) })); svg.appendChild(s('text', { class: 'tick', x: m.l - 5, y: Y(t) + 4, 'text-anchor': 'end' }, fmt.pct(t, 0))); }
    for (const [v, c] of pairs) {
      const f = c / tot; const x = X(v); const y = Y(f);
      const g = s('g', { class: 'col' });
      g.appendChild(s('rect', { class: 'hit', x, y: m.t, width: Math.max(bw, 2), height: H - m.t - m.b, fill: 'transparent' }));
      if (Y(0) - y > 0.3) g.appendChild(s('rect', { class: isNum(line) && v > line ? 'bar bar-accent' : 'bar', x, y, width: bw, height: Y(0) - y }));
      hoverable(g, [fmtX(v), `${fmt.pct(f, 1)} of games`]);
      svg.appendChild(g);
    }
    for (const t of niceTicks(lo, hi, Math.max(3, Math.floor(W / 70)))) if (t >= lo && t <= hi) svg.appendChild(s('text', { class: 'tick', x: X(t) + bw / 2, y: H - 6, 'text-anchor': 'middle' }, fmtX(t)));
    if (isNum(line)) {
      const lx = X(line) + bw / 2; const flip = lx > W * 0.6;
      svg.appendChild(s('line', { class: 'refline', x1: lx, x2: lx, y1: m.t - 8, y2: H - m.b }));
      svg.appendChild(s('text', { class: 'reflabel', x: lx + (flip ? -5 : 5), y: m.t - 2, 'text-anchor': flip ? 'end' : 'start' }, lineLabel));
    }
    if (leftLabel) svg.appendChild(s('text', { class: 'axlabel', x: m.l, y: 11 }, leftLabel));
    if (rightLabel) svg.appendChild(s('text', { class: 'axlabel', x: W - m.r, y: 11, 'text-anchor': 'end' }, rightLabel));
    svg.appendChild(s('line', { class: 'axis', x1: m.l, x2: W - m.r, y1: Y(0), y2: Y(0) }));
    el.appendChild(svg);
  };
  observeWidth(el, draw);
}
function renderManyResults(el, R, meta, teams) {
  const H = teams.home, A = teams.away;
  const n = pick(R, ['n', 'games', 'N'], 10000);
  const side = (o, sd) => { if (o == null) return null; if (isNum(o)) return o; return pick(o, sd === 'home' ? ['home', H, 'h'] : ['away', A, 'a']); };
  const hw = pick(R, ['home_win', 'home_win_pct', 'p_home_win']);
  const tie = pick(R, ['tie', 'ties', 'p_tie']);
  const mean = R.mean || { home: R.mean_home, away: R.mean_away }; const med = R.median || { home: R.median_home, away: R.median_away };
  const sp = isNum(meta.spread_line) ? meta.spread_line : 10.5; const total = isNum(meta.total_line) ? meta.total_line : 36.5;
  const spread = sp === 0 ? '0' : `${sp > 0 ? '−' : '+'}${Math.abs(sp)}`; // spread_line is the home side's: positive means the home team is favoured
  const mk = R.market || {};
  const cover = pick(mk, ['home_cover']) ?? pick(R, ['cover_home', 'home_cover', 'cover']);
  const over = pick(mk, ['over']) ?? pick(R, ['over', 'over_rate', 'p_over']);
  const facts = h('dl', { class: 'facts g-facts' },
    h('div', { class: 'fact fact-big' }, h('dt', { text: `${teamName(H)} win` }), h('dd', null, fig(fmt.pct(hw, 1), 'fig-xl'))),
    h('div', { class: 'fact' }, h('dt', { text: 'Mean score' }), h('dd', null, fig(`${A} ${fmt.num(side(mean, 'away'), 1)}, ${H} ${fmt.num(side(mean, 'home'), 1)}`))),
    h('div', { class: 'fact' }, h('dt', { text: 'Median score' }), h('dd', null, fig(`${A} ${fmt.num(side(med, 'away'), 0)}, ${H} ${fmt.num(side(med, 'home'), 0)}`))),
    h('div', { class: 'fact' }, h('dt', { text: `${H} covers ${spread}` }), h('dd', null, fig(fmt.pct(cover, 1)))),
    h('div', { class: 'fact' }, h('dt', { text: `Over ${total}` }), h('dd', null, fig(fmt.pct(over, 1)))),
    isNum(tie) && tie > 0 ? h('div', { class: 'fact' }, h('dt', { text: 'Tie after overtime' }), h('dd', null, fig(fmt.pct(tie, 1)))) : null);
  const hOf = (x) => (x && !Array.isArray(x) && (x.hist || x.histogram)) || x;
  const mPairs = histPairs(R.margin_hist || (R.hist && R.hist.margin) || hOf(R.margin));
  const tPairs = histPairs(R.total_hist || (R.hist && R.hist.total) || hOf(R.total));
  const mEl = h('div', { class: 'chart-wrap' }), tEl = h('div', { class: 'chart-wrap' });
  el.append(h('p', { class: 'g-many-tag', text: `${fmt.int(n)} simulated games from 2026 rates. Not betting advice.` }), facts,
    h('div', { class: 'sim-charts g-dists' },
      h('div', null, h('h3', { text: `Margin (${H} points minus ${A} points)` }), mEl, h('p', { class: 'sec-note small', text: `Blue: ${H} wins by more than ${spread}, covering the market spread.` })),
      h('div', null, h('h3', { text: 'Total points' }), tEl, h('p', { class: 'sec-note small', text: `Blue: over the market total of ${total}.` }))));
  const TR = R.team_rates;
  if (TR && TR.home && TR.away) {
    const rowsDef = [['points', 'Points', 1], ['plays', 'Offensive plays', 1], ['pass_rate', 'Pass rate', 'pct'], ['yards', 'Total yards', 0], ['first_downs', 'First downs', 1], ['sacks', 'Sacks taken', 1], ['ints', 'Interceptions thrown', 2], ['fum_lost', 'Fumbles lost', 2], ['penalties', 'Penalties', 1], ['punts', 'Punts', 1], ['fga', 'Field-goal attempts', 1], ['rz_trips', 'Red-zone trips', 1], ['third_down_pct', 'Third-down conversion', 'pct'], ['top_min', 'Time of possession (min)', 1]];
    const f = (v, d) => (d === 'pct' ? fmt.pct(v, 0) : fmt.num(v, d));
    const rws = rowsDef.filter(([k]) => isNum(TR.home[k]) || isNum(TR.away[k]));
    if (rws.length) el.append(h('h3', { class: 'sub-h', text: 'The average simulated game' }), h('div', { class: 'scroll' }, h('table', { class: 'tbl g-tr' },
      h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Per game' }), h('th', { scope: 'col', class: 'num', text: A }), h('th', { scope: 'col', class: 'num', text: H }))),
      h('tbody', null, rws.map(([k, l, d]) => h('tr', null, h('th', { scope: 'row', text: l }), h('td', { class: 'num fig', text: f(TR.away[k], d) }), h('td', { class: 'num fig', text: f(TR.home[k], d) })))))));
  }
  if (mPairs.length) distChart(mEl, mPairs, { line: spread, lineLabel: `Market ${H} −${spread}`, fmtX: (v) => (v > 0 ? `+${v}` : String(v)), title: 'Margin distribution', leftLabel: `← ${A} wins`, rightLabel: `${H} wins →` });
  if (tPairs.length) distChart(tEl, tPairs, { line: total, lineLabel: `Market ${total}`, title: 'Total points distribution' });
  const pl = asList(R.players || R.props, ['players', 'rows']);
  if (!pl.length) return;
  const cats = [['pass_yds', 'Passing yards', ['pass_yds', 'passing_yds', 'pass_yards']], ['rush_yds', 'Rushing yards', ['rush_yds', 'rushing_yds', 'rush_yards']], ['rec_yds', 'Receiving yards', ['rec_yds', 'receiving_yds', 'rec_yards']], ['rec', 'Receptions', ['rec', 'receptions']]];
  const qOf = (d) => {
    if (d == null) return null; if (isNum(d)) return { mean: d };
    const q = d.q || d.quantiles || d.qs || d;
    const qa = Array.isArray(q) ? q : null; // [p10,p25,p50,p75,p90]
    return { mean: pick(d, ['mean', 'avg']), p10: qa ? qa[0] : pick(q, ['p10', 'q10', '10', '0.1']), p25: qa ? qa[1] : pick(q, ['p25', 'q25', '25', '0.25']), p50: qa ? qa[2] : pick(q, ['p50', 'q50', 'median', '50', '0.5']), p75: qa ? qa[3] : pick(q, ['p75', 'q75', '75', '0.75']), p90: qa ? qa[4] : pick(q, ['p90', 'q90', '90', '0.9']), pmax: pick(d, ['max']) };
  };
  const rows = pl.map((p) => {
    const id = String(p.id || p.player_id || '');
    const o = { id, name: p.name || p.short || id, team: p.team, pos: p.pos || (store.P.get(id) || {}).pos || '', td: pick(p, ['anytime_td', 'td_any', 'p_td', 'any_td', 'atd', 'td_pct', 'td']) };
    if (isNum(o.td) && o.td > 1) o.td /= 100;
    for (const [k, , keys] of cats) o[k] = qOf(pick(p, keys) ?? (p.dist && pick(p.dist, keys)) ?? (p.stats && pick(p.stats, keys)));
    return o;
  });
  const sel = { cat: 'td' };
  const host = h('div');
  const nameCell = (r) => h('th', { scope: 'row' }, store.P.has(r.id) && !PUBLIC ? link(`#p-${r.id}`, r.name) : r.name, r.pos ? h('span', { class: 'g-pos', text: ` ${r.pos}` }) : null);
  const draw = () => {
    host.replaceChildren();
    if (sel.cat === 'td') {
      const rs = rows.filter((r) => isNum(r.td) && r.td > 0).sort((a, b) => b.td - a.td);
      host.append(h('div', { class: 'scroll' }, h('table', { class: 'tbl g-props' }, h('caption', { class: 'sr', text: 'Share of simulated games with at least one touchdown' }),
        h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Player' }), h('th', { scope: 'col', text: 'Team' }), h('th', { scope: 'col', class: 'num', text: 'Anytime TD' }), h('th', { scope: 'col', class: 'g-barcol' }, h('span', { class: 'sr', text: 'Bar' })))),
        h('tbody', null, rs.map((r) => h('tr', null, nameCell(r), h('td', { text: r.team || '' }), h('td', { class: 'num fig', text: fmt.pct(r.td, 1) }), h('td', { class: 'g-barcol' }, ptdBar(r.td))))))));
    } else {
      const val = (r) => (r[sel.cat] ? r[sel.cat].mean ?? r[sel.cat].p50 : null);
      const rs = rows.filter((r) => isNum(val(r)) && val(r) > 0.05).sort((a, b) => val(b) - val(a));
      const f = (v) => (isNum(v) ? (sel.cat === 'rec' ? fmt.num(v, Number.isInteger(v) ? 0 : 1) : fmt.int(v)) : '–');
      host.append(h('div', { class: 'scroll' }, h('table', { class: 'tbl g-props' }, h('caption', { class: 'sr', text: `${cats.find((c) => c[0] === sel.cat)[1]} across simulated games` }),
        h('thead', null, h('tr', null, ['Player', 'Team', 'Mean', '10th', '25th', 'Median', '75th', '90th'].map((c, i) => h('th', { scope: 'col', class: i > 1 ? 'num' : '', text: c })))),
        h('tbody', null, rs.map((r) => { const d = r[sel.cat]; return h('tr', null, nameCell(r), h('td', { text: r.team || '' }), [d.mean, d.p10, d.p25, d.p50, d.p75, d.p90].map((v, i) => h('td', { class: `num fig${i === 3 ? ' g-med' : ''}`, text: i === 0 ? fmt.num(v, 1) : f(v) }))); })))));
    }
  };
  el.append(h('div', { class: 'g-props-h' }, h('h3', { text: 'Player outcomes across the simulations' }),
    segmented('Player stat', [['td', 'Anytime TD'], ...cats.map(([k, l]) => [k, l])], sel.cat, (v) => { sel.cat = v; draw(); })),
    host, h('p', { class: 'sec-note small', text: 'Percentiles are across the simulated games: he gets more than the 10th-percentile value in 90% of them. Simulations from 2026 rates, not betting advice.' }));
  draw();
}
function renderAssumptions(sec, P, M) {
  const str = (v) => (v == null ? '' : typeof v === 'string' ? v : Array.isArray(v) ? v.map(str).join('; ') : typeof v === 'object' ? (v.text || Object.entries(v).map(([k, x]) => `${k.replace(/_/g, ' ')}: ${typeof x === 'object' ? JSON.stringify(x) : x}`).join('; ')) : String(v));
  const A = P.assumptions;
  const items = Array.isArray(A) ? A.map(str) : A && typeof A === 'object' ? Object.entries(A).map(([k, v]) => `${k.replace(/_/g, ' ')}: ${str(v)}`) : [];
  const ao = P.as_of;
  if (ao) items.push(typeof ao === 'object' ? `Data: ${ao.season || 2026} through week ${ao.through_week ?? ao.week ?? ''}.${ao.note ? ` ${ao.note}` : ''}` : `Data through ${ao}.`);
  const T = (side) => (P[side] && typeof P[side] === 'object' ? P[side] : null);
  const qbLine = [T('away'), T('home')].filter(Boolean).map((t) => `${t.team}: ${((t.qbs || [])[0] || {}).name || '?'}${(t.qbs || [])[0] && /^Q/i.test(t.qbs[0].status || '') ? ' (questionable)' : ''}`).join(', ');
  if (qbLine) items.push(`Starting quarterbacks in the engine: ${qbLine}. Kickers: ${[T('away'), T('home')].filter(Boolean).map((t) => `${t.team} ${(t.k || {}).short || '?'}`).join(', ')}.`);
  sec.append(h('ul', { class: 'prose-list g-assume' }, items.map((x) => h('li', { text: x }))));
  const V = P.validation || (M && (M.validation || M.VALIDATION || (typeof M.getValidation === 'function' ? M.getValidation() : null))) || null;
  if (V) {
    const vs = h('div', { class: 'g-valid' }, h('h3', { text: GSTR.validTitle }));
    if (typeof V === 'string') vs.append(h('p', { class: 'sec-note', text: V }));
    else if (Array.isArray(V)) vs.append(h('ul', { class: 'prose-list' }, V.map((x) => h('li', { text: str(x) }))));
    else {
      if (V.summary || V.text) vs.append(h('p', { class: 'sec-note', text: str(V.summary || V.text) }));
      const flat = Object.entries(V).filter(([k, v]) => !['summary', 'text'].includes(k) && (isNum(v) || typeof v === 'string'));
      if (flat.length) vs.append(h('dl', { class: 'facts g-vfacts' }, flat.map(([k, v]) => h('div', { class: 'fact' }, h('dt', { text: k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) }), h('dd', null, fig(isNum(v) ? fmt.num(v, Math.abs(v) < 10 ? 2 : 1) : v))))));
      for (const [k, v] of Object.entries(V).filter(([, x]) => x && typeof x === 'object')) {
        const ents = Array.isArray(v) ? v : Object.entries(v).map(([kk, vv]) => ({ metric: kk, ...(vv && typeof vv === 'object' ? vv : { value: vv }) }));
        if (!ents.length || typeof ents[0] !== 'object') { vs.append(h('p', { class: 'sec-note small', text: `${k.replace(/_/g, ' ')}: ${str(v)}` })); continue; }
        const cols = [...new Set(ents.flatMap((e) => Object.keys(e)))].slice(0, 7);
        vs.append(h('h3', { class: 'sub-h', text: k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) }), h('div', { class: 'scroll' }, h('table', { class: 'tbl g-vtbl' },
          h('thead', null, h('tr', null, cols.map((c) => h('th', { scope: 'col', text: c.replace(/_/g, ' ') })))),
          h('tbody', null, ents.map((e) => h('tr', null, cols.map((c) => h('td', { class: isNum(e[c]) ? 'num fig' : '', text: isNum(e[c]) ? fmt.num(e[c], Math.abs(e[c]) < 10 ? 2 : 1) : str(e[c]) }))))))));
      }
    }
    sec.append(vs);
  }
  sec.append(h('p', { class: 'fine g-credit', text: P.credit || 'Data: nflverse (play-by-play, rosters, depth charts, injuries, snap counts), FTN Data via nflverse (charting).' }));
}

function weekGameCard() {
  const first = WEEK && WEEK.games && WEEK.games[0];
  const g = first ? { away: first.away, home: first.home } : store.schedule.find((x) => x.game_id === GAME_ID);
  if (!g) return null;
  const c = (t) => (TEAM_FLAT[t] || {}).bg || '#5B616A';
  return h('a', { class: 'gcard', href: '#games' },
    h('span', { class: 'gcard-teams', 'aria-hidden': 'true' },
      h('span', { class: 'gcard-t', style: `--tc:${c(g.away)}`, text: g.away }),
      h('span', { class: 'gcard-t', style: `--tc:${c(g.home)}`, text: g.home })),
    h('span', { class: 'gcard-body' },
      h('span', { class: 'gcard-k', text: GSTR.weekCardKicker }),
      h('span', { class: 'gcard-h', text: WEEK ? `All ${WEEK.games.length} week-${WEEK.week} games, simulated snap by snap` : GSTR.weekCardTitle(g.away, g.home, kickoffText(g)) }),
      h('span', { class: 'gcard-p', text: GSTR.weekCardBody })),
    h('span', { class: 'btn btn-primary gcard-btn', text: GSTR.weekCardBtn }));
}

/* ------------------------------------------------------------------ view: this week's game simulations */
const SSTR = {
  crumb: (w) => `Game Simulation · NFL 2026 week ${w}`,
  title: (w) => `Every week-${w} game, simulated snap by snap`,
  lede: 'Pick a game and play it yourself, one snap at a time, or run it 10,000 times. Every play is drawn from both teams’ 2026 play-by-play, with forecast weather for outdoor games.',
  none: 'This week’s games are not loaded yet. Try again in a minute.',
  play: 'Play this game', indoor: 'Indoors', roofClosed: 'Roof closed', noForecast: 'Forecast to come', notModelled: 'not modelled', started: 'Kicked off',
  win: (t, p) => `${t} win ${p} of 10,000 sims`,
  typical: (a) => `Typical score ${a}`,
  market: (t, sp, tot) => `Market ${t} −${sp}, total ${tot}`,
  fine: 'Simulations from 2026 rates, not predictions or betting advice. Injuries and forecasts are refreshed before each game.',
};
function viewSlate(main) {
  const W = WEEK;
  main.append(h('header', { class: 'page-head g-head' },
    h('div', null, h('p', { class: 'crumb', text: SSTR.crumb(W ? W.week : '') }), h('h1', { text: SSTR.title(W ? W.week : '') }), h('p', { class: 'lede', text: SSTR.lede }))));
  const games = W && Array.isArray(W.games) ? W.games : [];
  if (!games.length) { main.append(errorBox(SSTR.none)); window.__lathe.ready = 'games'; return; }
  const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  const days = new Map();
  for (const g of games) { const d = kickoffDate(g); const k = d ? dayFmt.format(d) : 'Date to be confirmed'; if (!days.has(k)) days.set(k, []); days.get(k).push(g); }
  const flag = (t) => h('span', { class: 'sl-flag', style: `--tc:${(TEAM_FLAT[t] || {}).bg || '#5B616A'};--tf:${(TEAM_FLAT[t] || {}).fg || '#FFFFFF'}`, text: t });
  for (const [day, list] of days) {
    main.append(h('h2', { class: 'sl-day', text: day }));
    main.append(h('div', { class: 'sl-grid' }, list.map((g) => {
      const d = kickoffDate(g); const S = g.sim || {}; const M = g.market || {};
      const favHome = !(isNum(S.away_win) && isNum(S.home_win)) || S.home_win >= S.away_win;
      const fav = favHome ? g.home : g.away; const fp = favHome ? S.home_win : S.away_win;
      const ty = S.typical; const tyTxt = ty && isNum(ty.home) ? (ty.home >= ty.away ? `${g.home} ${ty.home}, ${g.away} ${ty.away}` : `${g.away} ${ty.away}, ${g.home} ${ty.home}`) : null;
      const sp = isNum(M.spread_home) ? M.spread_home : null; // positive: home favoured by sp
      const mk = sp != null && isNum(M.total) ? SSTR.market(sp >= 0 ? g.home : g.away, fmt.num(Math.abs(sp), 1), fmt.num(M.total, 1)) : null;
      const roof = String(g.roof || '').toLowerCase(); const precip = g.weather && /[^,;.]*(rain|snow|sleet)[^,;.]*/i.exec(g.weather.label || '');
      const wx = g.weather && (g.weather.label || isNum(g.weather.wind)) ? `Forecast ${windShort(g.weather)}${isNum(g.weather.temp) ? `, ${g.weather.temp}°F` : ''}${precip || +g.weather.precip > 0 ? `, ${precip ? precip[0].trim() : 'rain'}${+g.weather.precip > 0 ? ` (${Math.round(+g.weather.precip)}%)` : ''}` : ''}`
        : roof === 'dome' || roof === 'closed' ? SSTR.indoor : roof === 'retractable' ? SSTR.roofClosed : roof === 'outdoors' || roof === 'open' ? SSTR.noForecast : null;
      const notes = (g.notes || []).filter((t) => !/^(indoors\.?|forecast:|outdoor game, no forecast|retractable roof|rain and snow are not modelled|rain modelled|snow modelled)/i.test(String(t).trim()));
      const started = d && Date.now() > d.getTime();
      return h('a', { class: 'sl-card', href: `#${slugOf(g.id)}` },
        h('span', { class: 'sl-top' }, flag(g.away), flag(g.home),
          h('span', { class: 'sl-name', text: `${teamShort(g.away)} at ${teamShort(g.home)}${g.variant ? ` · ${g.variant} form model` : ''}` }),
          started ? h('span', { class: 'sl-badge', text: SSTR.started }) : null),
        h('span', { class: 'sl-when', text: [d ? timeFmt.format(d) : null, g.stadium].filter(Boolean).join(' · ') }),
        isNum(fp) ? h('span', { class: 'sl-big', text: SSTR.win(fav, fmt.pct(fp, 0)) }) : null,
        tyTxt ? h('span', { class: 'sl-line', text: SSTR.typical(tyTxt) }) : null,
        h('span', { class: 'sl-meta', text: [mk, wx].filter(Boolean).join(' · ') }),
        notes.length ? h('span', { class: 'sl-note', text: notes.slice(0, 2).join('. ') }) : null,
        h('span', { class: 'btn btn-primary sl-btn', text: SSTR.play }));
    })));
  }
  main.append(h('p', { class: 'fine g-credit', text: SSTR.fine }));
  window.__lathe.ready = 'games';
}

/* ------------------------------------------------------------------ router */
function parseHash() {
  const raw = decodeURIComponent((location.hash || '').replace(/^#/, ''));
  if (urlGame) {
    const u = urlGame; urlGame = null;
    const id = u.slug ? gameIdOfSlug(u.slug) : FIRST_GAME; // a seed without a game is an older NE at KC link
    if (id) return { v: 'game', id, seed: u.seed, flags: u.flags };
  }
  const gm = /^g-([^~]+)(?:~(\d+))?(?:~([a-z0-9]*))?$/.exec(raw);
  if (gm) return { v: 'game', id: gm[1], seed: gm[2] ? +gm[2] : null, flags: gm[2] ? (gm[3] || '') : null };
  const sm = /^([a-z]{2,3}-[a-z]{2,3}(?:-v\d)?)(?:~(\d+)(?:~([a-z0-9]*))?)?$/.exec(raw);
  if (sm && gameIdOfSlug(sm[1])) return { v: 'game', id: gameIdOfSlug(sm[1]), seed: sm[2] ? +sm[2] : null, flags: sm[2] ? (sm[3] || '') : null };
  if (PUBLIC || raw === 'games') return { v: 'games' };
  if (!raw || raw === 'week') return { v: 'week' };
  if (raw === 'about') return { v: 'about' };
  if (raw === 'defences' || raw === 'd-' || raw === 'd') return { v: 'defences' };
  if (raw.startsWith('g-')) { const m = /^g-([^~]+)(?:~(\d+))?(?:~([a-z0-9]*))?$/.exec(raw); return { v: 'game', id: m ? m[1] : raw.slice(2), seed: m && m[2] ? +m[2] : null, flags: m && m[2] ? (m[3] || '') : null }; }
  if (raw.startsWith('p-')) return { v: 'player', id: raw.slice(2) };
  if (raw.startsWith('d-')) return { v: 'defence', team: raw.slice(2).toUpperCase() };
  if (raw.startsWith('m-')) {
    const rest = raw.slice(2); const i = rest.lastIndexOf('-');
    const tail = i > 0 ? rest.slice(i + 1).toUpperCase() : '';
    if (tail && (store.D.has(tail) || TEAMS[tail]) && store.P.has(rest.slice(0, i))) return { v: 'matchup', id: rest.slice(0, i), opp: tail };
    return { v: 'matchup', id: store.P.has(rest) ? rest : rest.slice(0, i > 0 ? i : undefined), opp: null };
  }
  return { v: 'week' };
}
let firstRoute = true;
async function route() {
  runCleanup(); tip(false);
  window.__lathe.ready = null;
  const main = $('#view');
  const r = parseHash();
  document.querySelectorAll('.topnav a').forEach((a) => {
    const on = (a.dataset.nav === 'game' && (r.v === 'game' || r.v === 'games')) || (a.dataset.nav === 'week' && (r.v === 'week')) || (a.dataset.nav === 'd' && (r.v === 'defences' || r.v === 'defence')) || (a.dataset.nav === 'about' && r.v === 'about');
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  main.replaceChildren();
  const box = h('div', { class: 'view-inner' }); main.append(box);
  try {
    if (r.v === 'week') viewWeek(box);
    else if (r.v === 'player') await viewPlayer(box, r.id);
    else if (r.v === 'matchup') await viewMatchup(box, r.id, r.opp);
    else if (r.v === 'defences') viewDefences(box);
    else if (r.v === 'defence') viewDefence(box, r.team);
    else if (r.v === 'about') await viewAbout(box);
    else if (r.v === 'games') viewSlate(box);
    else if (r.v === 'game') { setGame(r.id); await viewGame(box, { seed: r.seed, flags: r.flags }); }
  } catch (e) {
    reportSoft(e);
    box.append(errorBox(`This page failed to draw: ${e.message}`));
    window.__lathe.ready = 'error';
  }
  const t = { week: 'This week', player: store.P.get(r.id)?.name, matchup: store.P.get(r.id)?.name ? `${store.P.get(r.id).name} matchup` : 'Matchup', defences: 'Defences', defence: `${r.team} defence`, about: 'About', game: 'Patriots at Chiefs game simulator' }[r.v];
  const gm = r.v === 'game' ? /_([A-Z]{2,3})_([A-Z]{2,3})(?:_(V\d))?$/.exec(GAME_ID) : null;
  const gTitle = gm ? `${teamShort(gm[1])} at ${teamShort(gm[2])}${gm[3] ? ` (${gm[3].toLowerCase()} form model)` : ''}, simulated snap by snap` : null;
  const sTitle = `NFL week ${(WEEK && WEEK.week) || ''}: every game, simulated snap by snap`;
  document.title = PUBLIC ? `${gTitle || sTitle} | Lathe Sports` : `${gTitle || (r.v === 'games' ? sTitle : t) ? `${gTitle || (r.v === 'games' ? sTitle : t)} | ` : ''}Lathe Sports · NFL touchdown matchups`;
  if (!firstRoute) { main.focus({ preventScroll: true }); window.scrollTo(0, 0); }
  firstRoute = false;
}

/* ------------------------------------------------------------------ theme + boot */
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  const b = $('#theme-toggle'); if (b) b.textContent = t === 'light' ? STRINGS.themeToDark : STRINGS.themeToLight;
}
async function boot() {
  applyTheme(prefs.get('theme', 'dark'));
  $('#theme-toggle').addEventListener('click', () => { const t = theme() === 'light' ? 'dark' : 'light'; prefs.set('theme', t); applyTheme(t); route(); });
  $('#nav-def').setAttribute('href', '#defences');
  if (PUBLIC) { const br = $('.brand'); if (br) { br.setAttribute('href', 'https://lathesports.com/'); br.setAttribute('aria-label', 'Lathe Sports home'); } }
  getSampler();
  await loadCore();
  try { WEEK = await fetchJSON(WEEK_FILE); } catch (e) { reportSoft(e); WEEK = null; }
  computePosMedians();
  const fatal = ['players'].filter((k) => store.errors[k]);
  if (fatal.length) {
    const bootEl = $('#boot');
    bootEl.querySelector('.progress')?.remove();
    $('#boot-status').textContent = `${STRINGS.loadFailed('players', store.errors.players)} ${STRINGS.loadFailedHint}`;
    window.__lathe.ready = 'error';
    return;
  }
  window.addEventListener('hashchange', route);
  await route();
}
boot();
