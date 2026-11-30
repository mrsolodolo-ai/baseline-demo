/* Baseline demo model. Everything here is simulated. No DOM access in this block. */
const Demo = (() => {
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const SEED = 99;
  const R = rng(SEED);
  const norm = (m = 0, s = 1) => {
    let u = 0; while (!u) u = R();
    return m + s * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * R());
  };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const chance = p => R() < p;
  const pickW = (items, weights) => {
    const tot = weights.reduce((s, w) => s + w, 0);
    let r = R() * tot;
    for (let i = 0; i < items.length; i++) { r -= weights[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  };

  const TYPES = ['Ankle', 'Knee', 'Muscle strain', 'Foot and bone stress'];
  const BASE_SHARE = [0.9, 0.75, 0.75, 0.6]; // league-style starting mix, as points
  const SEASONS = [2024, 2025, 2026];
  const WEEKS = 22;
  const phaseOf = w => w <= 3 ? 'Preseason' : w <= 9 ? 'Early season' : w <= 15 ? 'Mid season' : w <= 19 ? 'Late season' : 'Playoffs';
  const BANDS = { moderate: 9, high: 13 };
  const bandOf = s => s >= BANDS.high ? 'High' : s >= BANDS.moderate ? 'Moderate' : 'Low';

  /* Same points and thresholds as the Weights tab of the workbook.
     aff = how each factor is shared across injury types [ankle, knee, muscle, foot]. */
  const W = [
    { id: 'tl12', scope: 'Her history', pts: 2, thr: 3, ev: 'Strong', name: 'Time-loss injuries in the last 12 months (each, up to 3)', aff: [.25, .25, .3, .2] },
    { id: 'acl', scope: 'Her history', pts: 2, ev: 'Strong', name: 'Prior ACL reconstruction', aff: [0, .8, .15, .05] },
    { id: 'ankleHx', scope: 'Her history', pts: 1, ev: 'Strong overall, weaker in women', name: 'Recurrent ankle sprains', aff: [.85, .05, .05, .05] },
    { id: 'surgery', scope: 'Her history', pts: 1, ev: 'Moderate', name: 'Other lower-limb surgery', aff: [.2, .4, .2, .2] },
    { id: 'laxity', scope: 'Her history', pts: 1, ev: 'Moderate', name: 'Laxity or knee hyperextension', aff: [.35, .5, .05, .1] },
    { id: 'landing', scope: 'Her history', pts: 1, ev: 'Moderate', name: 'Landing screen flag', aff: [.2, .7, .05, .05] },
    { id: 'hip', scope: 'Her history', pts: 1, ev: 'Moderate', name: 'Hip strength deficit or asymmetry', aff: [.15, .55, .25, .05] },
    { id: 'noOff', scope: 'Her history', pts: 1, ev: 'Plausible', name: 'No true offseason', aff: [.1, .2, .3, .4] },
    { id: 'leaf', scope: 'Her history', pts: 1, ev: 'Moderate', name: 'Menstrual irregularity or LEAF-Q flag', aff: [.05, .1, .15, .7] },
    { id: 'rtp', scope: 'Her history', pts: 3, thr: 8, ev: 'Strong', name: 'Within 8 weeks of return to play', aff: [.25, .25, .4, .1] },
    { id: 'games', scope: 'Schedule and travel', pts: 1, thr: 3, ev: 'Moderate', name: '3 or more games in 7 days', aff: [.3, .25, .3, .15] },
    { id: 'minutes', scope: 'Schedule and travel', pts: 1, thr: 100, ev: 'Moderate', name: '100 or more minutes in 7 days', aff: [.25, .25, .25, .25] },
    { id: 'b2b', scope: 'Schedule and travel', pts: 1, thr: 1, ev: 'Moderate', name: 'Back-to-back games', aff: [.25, .25, .4, .1] },
    { id: 'load', scope: 'Schedule and travel', pts: 2, thr: 20, ev: 'Moderate, contested', name: 'Load up 20% or more on the 4-week average', aff: [.1, .2, .45, .25] },
    { id: 'play', scope: 'Schedule and travel', pts: 1, thr: 0.15, ev: 'Moderate, contested', name: 'Minutes per game up 15% or more on her last 4 weeks', aff: [.15, .25, .4, .2] },
    { id: 'tz', scope: 'Schedule and travel', pts: 1, thr: 2, ev: 'Weak to moderate', name: '2 or more time zones crossed', aff: [.25, .25, .4, .1] },
    { id: 'away', scope: 'Schedule and travel', pts: 1, thr: 4, ev: 'Weak to moderate', name: '4 or more nights away from home', aff: [.25, .25, .4, .1] },
    { id: 'alt', scope: 'Schedule and travel', pts: 1, ev: 'Limited: affects fatigue, injury link unproven', name: 'Game at altitude (above 1,200 m)', aff: [.15, .2, .55, .1] },
    { id: 'phase', scope: 'Schedule and travel', pts: 1, ev: 'Plausible', name: 'Preseason or playoffs', aff: [.25, .25, .3, .2] },
    { id: 'sleep', scope: 'Recovery', pts: 1, thr: 7, ev: 'Weak to moderate', name: 'Sleep averaging under 7 hours', aff: [.2, .2, .5, .1] },
    { id: 'sleepQ', scope: 'Recovery', pts: 1, thr: 2, ev: 'Weak to moderate', name: 'Sleep quality 2 or less out of 5', aff: [.2, .2, .5, .1] },
    { id: 'soreness', scope: 'Body signals', pts: 1, thr: 4, ev: 'Clinical judgment', name: 'Soreness 4 or more out of 5', aff: [.1, .2, .6, .1] },
    { id: 'fatigue', scope: 'Body signals', pts: 1, thr: 4, ev: 'Clinical judgment', name: 'Fatigue 4 or more out of 5', aff: [.2, .3, .4, .1] },
    { id: 'stress', scope: 'Recovery', pts: 1, thr: 4, ev: 'Moderate', name: 'Stress 4 or more out of 5', aff: [.3, .3, .3, .1] },
    { id: 'pain', scope: 'Body signals', pts: 2, thr: 4, ev: 'Clinical judgment', name: 'Pain 4 or more out of 10', aff: [.25, .35, .25, .15] },
    { id: 'cmj', scope: 'Body signals', pts: 1, thr: -10, ev: 'Clinical judgment', name: 'Jump height down 10% or more on baseline', aff: [.15, .3, .5, .05] }
  ];
  const STAGES = ['Her history', 'Schedule and travel', 'Recovery', 'Body signals'];
  const WBY = Object.fromEntries(W.map(w => [w.id, w]));

  const ADVICE = {
    load: 'Hold this week’s load within 10% of her 4-week average.',
    minutes: 'Set a minutes cap for the week.',
    games: 'Plan one lighter night across the three games.',
    b2b: 'Pick the rest or reduced-minutes night on the back-to-back now.',
    tz: 'Protect sleep after travel: later start, no early treatment slot.',
    away: 'Set a hotel sleep routine for the trip: fixed bedtime, cool dark room, own pillow.',
    alt: 'Expect earlier fatigue at altitude. Trim late-game minutes and push fluids.',
    sleepQ: 'Ask what is disturbing her sleep and fix what the room or schedule allows.',
    sleep: 'Protect sleep this week and ask what is disrupting it.',
    rtp: 'Stay on the return-to-play progression. No jump in minutes yet.',
    soreness: 'Swap one high-intensity session for recovery work.',
    fatigue: 'Swap one high-intensity session for recovery work.',
    cmj: 'Retest the jump before the next heavy session.',
    pain: 'Assess the painful site before the next session.',
    stress: 'Check in privately and consider a lighter non-game day.',
    landing: 'Keep landing and neuromuscular work in the weekly plan.',
    hip: 'Keep hip strength work in the weekly plan.',
    acl: 'Keep knee-specific strength and landing work in the weekly plan.',
    ankleHx: 'Brace or tape for games and keep balance work going.',
    leaf: 'Review energy intake against current load.',
    noOff: 'Schedule a true rest block at the next break.',
    tl12: 'Recent injury history raises her baseline. Watch closely.',
    laxity: 'Keep joint-control work in the weekly plan.',
    surgery: 'Keep strength symmetry checks on the operated side.',
    phase: 'Expect higher team-wide risk in this part of the season.'
  };

  /* ---------- scoring ---------- */
  function driverText(id, a, wk) {
    switch (id) {
      case 'tl12': if (!wk.tl12) return 'No time-loss injury in the last 12 months'; return wk.tl12 + ' time-loss ' + (wk.tl12 === 1 ? 'injury' : 'injuries') + ' in the last 12 months';
      case 'rtp': return wk.rtp === 0 ? 'Returning to play this week' : wk.rtp + (wk.rtp === 1 ? ' week' : ' weeks') + ' since return to play';
      case 'games': return wk.games + (wk.games === 1 ? ' game' : ' games') + ' in 7 days' + (wk.roadGames ? ', ' + wk.roadGames + ' away' : '');
      case 'minutes': return wk.minutes + ' minutes planned';
      case 'b2b': return 'Back-to-back games';
      case 'play': if (!wk.minAvg4) return 'Minutes per game: too early in the season to compare'; { const p = Math.round(wk.minUp * 100); return 'Minutes per game ' + (p === 0 ? 'level with' : (p > 0 ? 'up ' : 'down ') + Math.abs(p) + '% on') + ' her last 4 weeks'; }
      case 'load': return 'Load ' + (wk.load >= 0 ? 'up ' : 'down ') + Math.abs(wk.load) + '% on her 4-week average';
      case 'tz': return wk.tz + (wk.tz === 1 ? ' time zone' : ' time zones') + ' crossed';
      case 'away': return wk.nightsAway ? wk.nightsAway + (wk.nightsAway === 1 ? ' night' : ' nights') + ' away from home' : 'Home all week';
      case 'alt': return 'Game at altitude';
      case 'sleepQ': return 'Sleep quality ' + wk.sleepQ + ' out of 5' + (wk.awayPrev >= 2 ? ' after ' + wk.awayPrev + ' hotel nights' : '');
      case 'phase': return wk.phase + ' workload';
      case 'sleep': return 'Sleep averaging ' + wk.sleep.toFixed(1) + ' hours';
      case 'soreness': return 'Soreness ' + wk.soreness.toFixed(1) + ' out of 5';
      case 'fatigue': return 'Fatigue ' + wk.fatigue.toFixed(1) + ' out of 5';
      case 'stress': return 'Stress ' + wk.stress.toFixed(1) + ' out of 5';
      case 'pain': return 'Pain reported at ' + wk.pain + ' out of 10';
      case 'cmj': return 'Jump height ' + (wk.cmj <= 0 ? 'down ' : 'up ') + Math.abs(wk.cmj) + '% on baseline';
      default: return WBY[id].name;
    }
  }
  function score(a, wk) {
    const d = [];
    const add = (id, pts) => { if (pts > 0) d.push({ id, pts, scope: WBY[id].scope, text: driverText(id, a, wk) }); };
    add('tl12', Math.min(wk.tl12, WBY.tl12.thr) * WBY.tl12.pts);
    for (const id of ['acl', 'ankleHx', 'surgery', 'laxity', 'landing', 'hip', 'noOff', 'leaf']) add(id, a[id] === true ? WBY[id].pts : 0);
    add('rtp', wk.rtp !== null && wk.rtp <= WBY.rtp.thr ? WBY.rtp.pts : 0);
    add('games', wk.games >= WBY.games.thr ? WBY.games.pts : 0);
    add('minutes', wk.minutes >= WBY.minutes.thr ? WBY.minutes.pts : 0);
    add('b2b', wk.b2b >= WBY.b2b.thr ? WBY.b2b.pts : 0);
    add('load', wk.load >= WBY.load.thr ? WBY.load.pts : 0);
    add('play', (wk.minUp || 0) >= WBY.play.thr ? WBY.play.pts : 0);
    add('tz', wk.tz >= WBY.tz.thr ? WBY.tz.pts : 0);
    add('away', wk.nightsAway >= WBY.away.thr ? WBY.away.pts : 0);
    add('alt', wk.alt ? WBY.alt.pts : 0);
    add('phase', wk.phase === 'Preseason' || wk.phase === 'Playoffs' ? WBY.phase.pts : 0);
    add('sleep', wk.sleep < WBY.sleep.thr ? WBY.sleep.pts : 0);
    add('sleepQ', wk.sleepQ <= WBY.sleepQ.thr ? WBY.sleepQ.pts : 0);
    add('soreness', wk.soreness >= WBY.soreness.thr ? WBY.soreness.pts : 0);
    add('fatigue', wk.fatigue >= WBY.fatigue.thr ? WBY.fatigue.pts : 0);
    add('stress', wk.stress >= WBY.stress.thr ? WBY.stress.pts : 0);
    add('pain', wk.pain >= WBY.pain.thr ? WBY.pain.pts : 0);
    add('cmj', wk.cmj <= WBY.cmj.thr ? WBY.cmj.pts : 0);
    const total = d.reduce((s, x) => s + x.pts, 0);
    const t = BASE_SHARE.slice();
    for (const x of d) WBY[x.id].aff.forEach((f, i) => { t[i] += f * x.pts; });
    const tt = t.reduce((s, x) => s + x, 0);
    return { total, band: bandOf(total), drivers: d.sort((p, q) => q.pts - p.pts), typeShare: t.map(x => x / tt) };
  }
  const naiveScore = wk => Math.min(wk.tl12, 3) * 2 + (wk.minutes >= 100 ? 1 : 0);

  /* ---------- synthetic roster ---------- */
  const nums = [2, 4, 5, 7, 9, 11, 12, 14, 15, 21, 23, 24, 30, 33, 41];
  const posList = ['Guard', 'Guard', 'Guard', 'Guard', 'Guard', 'Forward', 'Forward', 'Forward', 'Forward', 'Center', 'Center', 'Center', 'Guard', 'Forward', 'Center'];
  const roleMin = [31, 29, 22, 18, 9, 30, 27, 20, 11, 28, 19, 8, 32, 30, 26];
  const athletes = nums.map((num, i) => {
    const leafCollected = chance(0.7);
    return {
      id: 'A' + String(i + 1).padStart(2, '0'), num, pos: posList[i], group: i < 12 ? 'Roster' : 'Outside client',
      age: Math.round(clamp(norm(27, 3.5), 21, 36)), mpg: roleMin[i],
      acl: chance(0.2), ankleHx: chance(0.4), surgery: chance(0.15), laxity: chance(0.25),
      landing: chance(0.3), hip: chance(0.3), noOff: chance(0.5), leaf: leafCollected ? chance(0.2) : null,
      sleepMean: clamp(norm(7.5, 0.35), 6.7, 8.2), stressMean: clamp(norm(2.4, 0.5), 1.5, 3.6),
      frailty: norm(0, 0.45)
    };
  });

  /* ---------- three simulated seasons ---------- */
  const TRUE_INTERCEPT = -3.95;
  const EFFECT = 0.6, NOISE = 0.9; // real injuries are mostly noise; the simulation keeps it that way
  const rows = []; // every athlete-week
  const byAthlete = {};
  for (const a of athletes) {
    byAthlete[a.id] = SEASONS.map(() => []);
    const injuries = []; // absolute weeks of past time-loss injuries
    const pre = pickW([0, 1, 2], [0.5, 0.35, 0.15]);
    for (let k = 0; k < pre; k++) injuries.push(-Math.floor(R() * 45) - 4);
    let outLeft = 0, outType = null, outTotal = 0, rtp = null, carryRtp = false;
    let stress = a.stressMean;
    for (let s = 0; s < SEASONS.length; s++) {
      let hist = [a.mpg * 1.6, a.mpg * 1.8, a.mpg * 2.0, a.mpg * 2.1]; // offseason training load, lower than in season
      let prev = { minutes: a.mpg * 2, load: 0, sleep: a.sleepMean };
      const mh = []; // minutes per game in the weeks she has played this season
      if (outLeft > 0) { outLeft = 0; carryRtp = true; }
      if (carryRtp) { rtp = 0; carryRtp = false; } else if (rtp !== null && s > 0) rtp = null;
      for (let w = 1; w <= WEEKS; w++) {
        const abs = s * 52 + w;
        const phase = phaseOf(w);
        const rec = { athlete: a.id, s, season: SEASONS[s], week: w, phase, status: 'ok' };
        if (outLeft > 0) {
          rec.status = 'out'; rec.outType = outType; rec.outWeek = outTotal - outLeft + 1; rec.outTotal = outTotal;
          outLeft--; if (outLeft === 0) rtp = 0;
          hist = hist.slice(1).concat([a.mpg * 0.6]);
          byAthlete[a.id][s].push(rec); rows.push(rec); continue;
        }
        // coming week schedule
        const games = phase === 'Preseason' ? pickW([1, 2], [0.5, 0.5]) : phase === 'Playoffs' ? pickW([2, 3], [0.45, 0.55]) : pickW([2, 3, 4], [0.38, 0.5, 0.12]);
        const b2b = games >= 3 && chance(0.4) ? 1 : 0;
        const ramp = rtp !== null && rtp <= 3 ? 0.6 + rtp * 0.12 : 1;
        const minutes = Math.round(games * a.mpg * ramp * clamp(norm(1, 0.1), 0.75, 1.25));
        let roadGames = 0; for (let g = 0; g < games; g++) if (chance(0.5)) roadGames++;
        const nightsAway = roadGames === 0 ? 0 : Math.min(7, roadGames + pickW([0, 1, 2], [0.3, 0.45, 0.25]));
        const tz = roadGames === 0 ? 0 : pickW([0, 1, 2, 3], [0.22, 0.33, 0.28, 0.17]);
        const alt = roadGames > 0 && chance(0.1) ? 1 : 0;
        const loadNow = minutes + 25 + norm(0, 6);
        const avg4 = hist.reduce((x, y) => x + y, 0) / hist.length;
        const load = Math.round((loadNow - avg4) / avg4 * 100);
        const lastM = mh.slice(-4), minAvg4 = lastM.length >= 2 ? lastM.reduce((x, y) => x + y, 0) / lastM.length : null;
        const minUp = minAvg4 ? (minutes / games - minAvg4) / minAvg4 : 0;
        mh.push(minutes / games);
        // last 7 days wellness, shaped by the previous week
        const sleep = Math.round(clamp(a.sleepMean - (prev.tz || 0) * 0.1 - (prev.nightsAway || 0) * 0.07 - (prev.b2b ? 0.2 : 0) + norm(0, 0.36), 5.2, 9) * 10) / 10;
        const sleepQ = Math.round(clamp(3.7 + (sleep - 7.3) * 0.7 - (prev.nightsAway || 0) * 0.13 - (prev.alt ? 0.3 : 0) + norm(0, 0.6), 1, 5));
        const strain = prev.minutes / 100 * 0.9 + Math.max(prev.load, 0) * 0.018 + (7.6 - sleep) * 0.45 + (3 - sleepQ) * 0.08 + (prev.alt ? 0.2 : 0);
        const soreness = Math.round(clamp(1.4 + strain + norm(0, 0.55), 1, 5) * 10) / 10;
        const fatigue = Math.round(clamp(1.3 + strain * 1.05 + norm(0, 0.55), 1, 5) * 10) / 10;
        stress = clamp(a.stressMean + (stress - a.stressMean) * 0.6 + norm(0, 0.55), 1, 5);
        const pain = Math.round(clamp(norm(1.1, 1.25) + (rtp !== null && rtp <= 4 ? 1.4 : 0) + (soreness - 2.5) * 0.5, 0, 9));
        const cmj = Math.round(clamp(-3.2 * (strain - 1.1) + norm(0, 3.2), -22, 9));
        const tl12 = injuries.filter(x => abs - x > 0 && abs - x <= 52).length;
        Object.assign(rec, { games, roadGames, nightsAway, alt, awayPrev: prev.nightsAway || 0, minutes, minAvg4, minUp, b2b, tz, load, sleep, sleepQ, soreness, fatigue, stress: Math.round(stress * 10) / 10, pain, cmj, rtp, tl12 });
        // hidden process that decides who gets hurt. Deliberately not the same as the score.
        const logit = TRUE_INTERCEPT + a.frailty + norm(0, NOISE) + EFFECT * (
          0.2 * Math.min(tl12, 3) + 0.22 * a.acl + 0.15 * a.ankleHx + 0.08 * a.surgery + 0.1 * a.laxity + 0.18 * a.landing + 0.15 * a.hip + 0.1 * a.noOff + 0.15 * (a.leaf === true)
          + (rtp !== null && rtp <= 8 ? 0.6 - rtp * 0.05 : 0)
          + 0.15 * (games >= 3) + 0.005 * (minutes - 70) + 0.2 * b2b + 0.009 * Math.max(load, 0) + 0.05 * tz + 0.03 * nightsAway + 0.15 * alt
          + 0.16 * clamp(7.4 - sleep, -0.5, 2) + 0.08 * (3 - sleepQ) + 0.16 * (soreness - 2.5) + 0.1 * (fatigue - 2.5) + 0.1 * (stress - 2.5) + 0.04 * pain - 0.015 * cmj
          + (phase === 'Preseason' || phase === 'Playoffs' ? 0.12 : 0));
        const p = 1 / (1 + Math.exp(-logit));
        const sc = score(a, rec);
        rec.score = sc.total; rec.band = sc.band; rec.naive = naiveScore(rec);
        rec.injured = chance(p);
        if (rec.injured) {
          rec.injType = pickW(TYPES, sc.typeShare);
          injuries.push(abs);
          outTotal = pickW([1, 2, 3, 4, 6, 10], [0.5, 0.24, 0.1, 0.07, 0.05, 0.04]);
          outLeft = outTotal - 1; outType = rec.injType;
          rec.weeksOut = outTotal;
          if (outLeft === 0) rtp = 0;
        } else if (rtp !== null) { rtp = rtp + 1; if (rtp > 12) rtp = null; }
        if (rec.injured && outLeft > 0) rtp = null;
        hist = hist.slice(1).concat([rec.injured ? loadNow * 0.5 : loadNow]);
        prev = { minutes, load, tz, b2b, sleep, nightsAway, alt };
        byAthlete[a.id][s].push(rec); rows.push(rec);
      }
    }
  }

  /* ---------- turn the score into a weekly chance (fitted on the first two seasons only) ---------- */
  function fitLogistic(data) {
    let a = -3, b = 0.1;
    for (let it = 0; it < 60; it++) {
      let ga = 0, gb = 0, haa = 0, hab = 0, hbb = 0;
      for (const r of data) {
        const p = 1 / (1 + Math.exp(-(a + b * r.score)));
        const e = (r.injured ? 1 : 0) - p, w = p * (1 - p);
        ga += e; gb += e * r.score; haa += w; hab += w * r.score; hbb += w * r.score * r.score;
      }
      const det = haa * hbb - hab * hab; if (Math.abs(det) < 1e-9) break;
      a += (hbb * ga - hab * gb) / det; b += (haa * gb - hab * ga) / det;
    }
    return { a, b };
  }
  const played = rows.filter(r => r.status === 'ok');
  const calib = fitLogistic(played.filter(r => r.s < 2));
  const chanceOf = s => 1 / (1 + Math.exp(-(calib.a + calib.b * s)));

  /* ---------- back-test ---------- */
  function capture(key, share) {
    // share of injuries that fell in the top `share` of weeks ranked by `key`, ties split evenly
    const groups = new Map();
    for (const r of played) { const g = groups.get(r[key]) || { n: 0, inj: 0 }; g.n++; g.inj += r.injured ? 1 : 0; groups.set(r[key], g); }
    const keys = [...groups.keys()].sort((x, y) => y - x);
    let left = played.length * share, got = 0;
    for (const k of keys) { const g = groups.get(k); const take = Math.min(left, g.n); got += g.inj * take / g.n; left -= take; if (left <= 0) break; }
    return got / played.filter(r => r.injured).length;
  }
  const bandStats = ['Low', 'Moderate', 'High'].map(b => {
    const rs = played.filter(r => r.band === b);
    return { band: b, weeks: rs.length, injuries: rs.filter(r => r.injured).length };
  });
  const holdout = ['Low', 'Moderate', 'High'].map(b => {
    const rs = played.filter(r => r.s === 2 && r.band === b);
    return { band: b, weeks: rs.length, expected: rs.reduce((s, r) => s + chanceOf(r.score), 0), actual: rs.filter(r => r.injured).length };
  });
  const totalInj = played.filter(r => r.injured).length;
  const backtest = {
    weeks: played.length, injuries: totalInj, rate: totalInj / played.length,
    bandStats, holdout,
    capture: { model: capture('score', 0.2), naive: capture('naive', 0.2), chance: 0.2 },
    byType: TYPES.map(t => ({ type: t, n: played.filter(r => r.injType === t).length }))
  };

  /* ---------- on-court numbers. A separate random stream, so the injury simulation above is untouched. ---------- */
  const SHIFT = 0.10; // shot mix counts as moved when the share from three is 10 points above her season so far
  const R2 = rng(SEED * 7 + 13);
  const n2 = (m, s) => { let u = 0; while (!u) u = R2(); return m + s * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * R2()); };
  for (const a of athletes) {
    const g = a.pos === 'Guard', c = a.pos === 'Center';
    const ppg = a.mpg * clamp(n2(0.5, 0.07), 0.36, 0.66);
    a.box = { ppg, fga: ppg / 1.2, rpg: a.mpg * (g ? 0.11 : c ? 0.27 : 0.2) * clamp(n2(1, 0.12), 0.7, 1.3),
      fg: clamp(n2(g ? 0.42 : c ? 0.52 : 0.45, 0.025), 0.36, 0.6), share3: clamp(n2(g ? 0.42 : c ? 0.1 : 0.32, 0.07), 0.02, 0.6) };
    for (let s = 0; s < SEASONS.length; s++) {
      const sum = { n: 0, ppg: 0, rpg: 0, fg: 0, fga: 0, tpa: 0, mpg: 0 };
      for (const r of byAthlete[a.id][s]) {
        if (r.status !== 'ok') continue;
        // in the simulation, pain, soreness and a recent return push shots outward and cut rebounding
        const guard = clamp((r.pain - 2) * 0.03 + (r.rtp !== null && r.rtp <= 4 ? 0.07 : 0) + (r.soreness - 3) * 0.02, 0, 0.2);
        const mins = r.minutes / r.games / a.mpg;
        const fga = a.box.fga * mins * clamp(n2(1, 0.12), 0.6, 1.4);
        const share3 = clamp(a.box.share3 + guard + n2(0, 0.045), 0, 0.85);
        const fg = clamp(a.box.fg - guard * 0.15 + n2(0, 0.035), 0.25, 0.7);
        const now = { mpg: r.minutes / r.games, ppg: a.box.ppg * (fga / a.box.fga) * (fg / a.box.fg) * (1 - guard * 1.2) * clamp(n2(1, 0.07), 0.8, 1.2), rpg: a.box.rpg * mins * (1 - guard * 0.8) * clamp(n2(1, 0.15), 0.6, 1.4), fg, fga, tpa: fga * share3, share3 };
        const prior3 = sum.fga ? sum.tpa / sum.fga : null;
        // production against her own season so far, per minute so that a change in minutes alone does not trip it
        r.prod = null; r.drop = null;
        if (sum.n >= 3) {
          const pts = 1 - (now.ppg / now.mpg) / (sum.ppg / sum.mpg), reb = 1 - (now.rpg / now.mpg) / (sum.rpg / sum.mpg), fgd = sum.fg / sum.n - fg;
          r.prod = { pts, reb, fg: fgd };
          if ((pts >= 0.2) + (fgd >= 0.04) + (reb >= 0.25) >= 2) r.drop = r.prod;
        }
        sum.n++; for (const k of ['ppg', 'rpg', 'fg', 'fga', 'tpa', 'mpg']) sum[k] += now[k];
        r.box = now;
        r.boxSeason = { mpg: sum.mpg / sum.n, ppg: sum.ppg / sum.n, rpg: sum.rpg / sum.n, fg: sum.fg / sum.n, fga: sum.fga / sum.n, tpa: sum.tpa / sum.n, share3: sum.tpa / sum.fga, weeks: sum.n };
        r.shotShift = sum.n > 3 && prior3 !== null && share3 - prior3 >= SHIFT ? share3 - prior3 : 0;
        r.prior3 = prior3;
      }
    }
  }

  /* ---------- tailored summary and options for one athlete in one week ---------- */
  const INJ = { 'Ankle': 'an ankle injury', 'Knee': 'a knee injury', 'Muscle strain': 'a muscle strain', 'Foot and bone stress': 'a foot injury' };
  const WHERE = { 'Ankle': 'to the ankle', 'Knee': 'to the knee', 'Muscle strain': 'muscle strains', 'Foot and bone stress': 'to the foot' };
  const FOCUS = { 'Ankle': 'balance and ankle stability work', 'Knee': 'landing mechanics and hip strength', 'Muscle strain': 'sprint and eccentric strength work, built up gradually', 'Foot and bone stress': 'a review of energy intake, footwear and jump volume' };
  const RTPCARE = { 'Ankle': 'brace or tape the ankle for every session', 'Knee': 'check the knee for swelling after each game', 'Muscle strain': 'hold full sprints until strength matches the other side', 'Foot and bone stress': 'limit jump volume in practice' };
  const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
  const low1 = t => t.charAt(0).toLowerCase() + t.slice(1);
  const pc = v => Math.round(v * 100) + '%';
  function recentInjuries(a, wk) { // time-loss injuries in the 12 months before this week, newest first
    if (wk.s === undefined) return [];
    const now = wk.s * 52 + wk.week, out = [];
    for (let s = 0; s <= wk.s; s++) for (const r of byAthlete[a.id][s]) if (r.injured) { const t = s * 52 + r.week; if (t < now && now - t <= 52) out.push(r); }
    return out.reverse();
  }
  function advise(a, wk, sc) {
    const by = Object.fromEntries(sc.drivers.map(d => [d.id, d])), hist = recentInjuries(a, wk), last = hist[0], opts = [];
    const add = (id, text) => opts.push({ id, text });
    const perGame = wk.games ? Math.round(wk.minutes / wk.games) : 0;
    const nights = wk.nightsAway + (wk.nightsAway === 1 ? ' night' : ' nights');
    const and = p => p.length > 1 ? p.slice(0, -1).join(', ') + ' and ' + p[p.length - 1] : p[0];
    const cap = wk.minAvg4 ? Math.round(wk.minAvg4 * 1.1) : perGame;
    if (by.rtp) add('rtp', (by.play ? `Hold her return at about ${cap} minutes a game this week, down from the ${perGame} planned, and ` : `Keep her on the return plan${perGame ? ' at about ' + perGame + ' minutes a game' : ''} and `) + (last ? RTPCARE[last.injType] : 'hold off any jump in minutes') + '.');
    if (by.pain) add('pain', `Assess the painful site before her next session. She reported pain at ${wk.pain} out of 10.`);
    if (by.play && !by.rtp) add('play', `Cap her near ${cap} minutes a game this week. The plan has her at ${perGame}, up ${Math.round(wk.minUp * 100)}% on her last 4 weeks.`);
    if (wk.drop) add('drop', `Check for a physical cause before the dip is put down to form. She is ${and([wk.drop.pts >= 0.2 ? `scoring ${Math.round(wk.drop.pts * 100)}% less per minute` : '', wk.drop.fg >= 0.04 ? `shooting ${Math.round(wk.drop.fg * 100)} points lower` : '', wk.drop.reb >= 0.25 ? `rebounding ${Math.round(wk.drop.reb * 100)}% less per minute` : ''].filter(Boolean))} than her season so far.`);
    if (by.load && !by.play) {
      const avg4 = (wk.minutes + 25) / Math.max(0.2, 1 + wk.load / 100), cut = Math.round(wk.minutes - (avg4 * 1.1 - 25));
      add('load', cut > 0 && cut <= wk.minutes * 0.35 ? `Take about ${cut} minutes off her week. Load is up ${wk.load}% on her 4-week average and that brings it back to 10%.`
        : `Trim her practice load this week as well as her minutes. Load is up ${wk.load}% on her 4-week average, more than game minutes alone can absorb.`);
    }
    if (by.b2b) add('b2b', `Decide now which night of the back-to-back she plays reduced minutes.` + (wk.roadGames ? ` ${wk.roadGames} of her ${wk.games} games are away.` : ''));
    if (by.minutes) add('minutes', `Cap her near ${Math.floor(99 / wk.games)} minutes a game. ${wk.minutes} are planned across ${wk.games} games, and the cap keeps the week under 100.`);
    if (by.games && !by.b2b) add('games', `Make the day after the second game a recovery day. She has ${wk.games} games in 7 days.`);
    if (by.away || by.tz) add('travel', `Fix her bedtime for the trip and give her a later start after travel days. She has ${nights} away${wk.tz ? ' across ' + wk.tz + (wk.tz === 1 ? ' time zone' : ' time zones') : ''}.`);
    if (by.alt) add('alt', ADVICE.alt);
    if (by.sleep || by.sleepQ) add('sleep', `Find out what is disturbing her sleep and keep early slots off her schedule. She is averaging ${(+wk.sleep).toFixed(1)} hours at quality ${wk.sleepQ} out of 5.`);
    if (by.cmj) add('cmj', `Retest her jump before the next heavy session. It is down ${Math.abs(wk.cmj)}% on baseline.`);
    if (by.soreness || by.fatigue) add('soreness', `Swap one high-intensity session for recovery work. Soreness is ${(+wk.soreness).toFixed(1)} and fatigue ${(+wk.fatigue).toFixed(1)} out of 5.`);
    if (by.stress) add('stress', `Check in privately and lighten a non-game day. Her stress is at ${(+wk.stress).toFixed(1)} out of 5.`);
    if (wk.shotShift) add('shot', `Ask whether she is protecting something. ${pc(wk.box.share3)} of her shots came from three, up from ${pc(wk.prior3)}.`);
    if (by.tl12) {
      const count = {}; hist.forEach(r => { count[r.injType] = (count[r.injType] || 0) + 1; });
      const top = Object.keys(count).sort((p, q) => count[q] - count[p])[0];
      if (!top) add('tl12', ADVICE.tl12);
      else { const focus = count[top] > 1 ? top : last.injType; add('tl12', `Make ${FOCUS[focus]} a fixed part of her week. She has had ${wk.tl12} time-loss ${wk.tl12 === 1 ? 'injury' : 'injuries'} in 12 months, ` + (count[top] > 1 ? `${count[top]} of them ${WHERE[top]}.` : `the latest ${last.injType === 'Muscle strain' ? 'a muscle strain' : WHERE[last.injType]}.`)); }
    }
    for (const id of ['acl', 'landing', 'hip', 'ankleHx', 'laxity', 'surgery', 'leaf', 'noOff', 'phase']) if (by[id]) add(id, ADVICE[id]);
    // one-line summary: where she is coming from, then what this week adds
    let from;
    if (by.rtp) from = (wk.rtp === 0 ? 'Returning this week' : `Back ${wk.rtp} ${wk.rtp === 1 ? 'week' : 'weeks'}`) + (last ? ' from ' + INJ[last.injType] : '') + (wk.tl12 > 1 && ORD[wk.tl12] ? `, her ${ORD[wk.tl12]} time-loss injury in 12 months` : '');
    else if (by.tl12) from = driverText('tl12', a, wk);
    else { const h = sc.drivers.find(x => x.scope === 'Her history'); from = h ? h.text : 'No injury history flagged'; }
    const week = sc.drivers.filter(x => x.scope !== 'Her history').slice(0, 2).map(x => low1(x.text));
    return { summary: from + '. ' + (week.length ? 'This week: ' + week.join('; ') + '.' : 'Nothing else is flagged this week.'), options: opts };
  }

  return { advise, SHIFT, SEED, athletes, byAthlete, rows, W, WBY, STAGES, ADVICE, TYPES, SEASONS, WEEKS, BANDS, bandOf, phaseOf, score, driverText, chanceOf, calib, backtest, clamp };
})();
if (typeof module !== 'undefined') module.exports = Demo;
