(() => {
  const D = Demo, $ = s => document.querySelector(s);
  const SEASON = 2, MAXS = 24, YEAR = D.SEASONS[SEASON];
  const S = { week: 13, sel: null, what: null, games: 0 };
  const bk = b => b === 'High' ? 'high' : b === 'Moderate' ? 'mod' : 'low';
  const G = (k, s = 10) => ({
    low: `<svg width="${s}" height="${s}" viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="4.5" fill="var(--good)"/></svg>`,
    mod: `<svg width="${s}" height="${s}" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 0.5 9.8 9.5H0.2Z" fill="var(--warn)"/></svg>`,
    high: `<svg width="${s}" height="${s}" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 0 10 5 5 10 0 5Z" fill="var(--crit)"/></svg>`
  })[k];
  const ARROW = (dir, cls, s = 12) => `<svg class="arr ${cls}" width="${s}" height="${s}" viewBox="0 0 12 12" aria-hidden="true"><path d="${dir === 'up' ? 'M6 10.5V1.5M2 5.5l4-4 4 4' : dir === 'down' ? 'M6 1.5v9M2 6.5l4 4 4-4' : 'M2 6h8'}"/></svg>`;
  const pill = band => `<span class="pill ${bk(band)}">${G(bk(band))}${band}</span>`;
  const pct = p => (p * 100).toFixed(1) + '%';
  const rec = (a, w = S.week) => D.byAthlete[a.id][SEASON][w - 1];
  const name = a => 'Number ' + a.num + ', ' + a.pos.toLowerCase();
  const plural = (n, one, many) => n === 1 ? one : many;
  const numWord = n => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][n] || String(n);

  function snapshot() {
    const list = D.athletes.map(a => {
      const r = rec(a);
      if (r.status === 'out') return { a, r, out: true };
      const base = D.score(a, r);
      const live = S.what && S.sel === a.id ? D.score(a, { ...r, ...S.what }) : base;
      const pr = S.week > 1 ? rec(a, S.week - 1) : null;
      return { a, r, base, live, prev: pr && pr.status === 'ok' ? pr.score : null };
    });
    return list.sort((p, q) => (p.out ? 1 : 0) - (q.out ? 1 : 0) || (p.out ? p.a.num - q.a.num : q.live.total - p.live.total || p.a.num - q.a.num));
  }

  /* ---------- tooltip ---------- */
  const tip = $('#tip');
  function showTip(html, e) {
    tip.innerHTML = html; tip.classList.add('on');
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = e.clientX + 14, y = e.clientY + 14;
    if (x + w > innerWidth - 8) x = e.clientX - w - 12;
    if (y + h > innerHeight - 8) y = e.clientY - h - 12;
    tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
  }
  const hideTip = () => tip.classList.remove('on');

  /* ---------- lead and week ---------- */
  function renderLead(snap) {
    const ok = snap.filter(x => !x.out), outs = snap.length - ok.length;
    const hi = ok.filter(x => x.live.band === 'High').length, mo = ok.filter(x => x.live.band === 'Moderate').length;
    $('#lead-h').textContent = numWord(hi) + ' ' + plural(hi, 'athlete is', 'athletes are') + ' in the High band this week';
    const avg = ok.reduce((s, x) => s + D.chanceOf(x.live.total), 0) / ok.length;
    $('#lead-p').textContent = `${numWord(mo)} ${plural(mo, 'is', 'are')} Moderate and ${numWord(outs).toLowerCase()} ${plural(outs, 'is', 'are')} out injured. `
      + `Across available athletes, the average chance of a time-loss injury this week is ${pct(avg)}, against ${pct(D.backtest.rate)} over all simulated weeks.`;
    $('#wk-label').textContent = 'Week ' + S.week + ' of ' + D.WEEKS;
    $('#wk-sub').textContent = D.phaseOf(S.week) + ', ' + YEAR;
    $('#ath-week').textContent = 'Week ' + S.week + ' of ' + D.WEEKS + ', ' + D.phaseOf(S.week).toLowerCase();
    $('#wk-prev').disabled = S.week <= 1; $('#wk-next').disabled = S.week >= D.WEEKS;
  }

  /* ---------- the baseline strip ---------- */
  function renderStrip(snap) {
    const box = $('#strip'), Wd = Math.max(280, Math.floor(box.clientWidth));
    const r = Wd < 560 ? 13 : 17, gap = 4, step = 2 * r + gap;
    const outs = snap.filter(x => x.out), ok = snap.filter(x => !x.out);
    const binW = outs.length ? 2 * r + 26 : 0;
    const x0 = r + 6, x1 = Wd - binW - r - 6, zoneEnd = Wd - binW;
    const X = s => x0 + Math.min(s, MAXS) / MAXS * (x1 - x0);
    const placed = [];
    for (const o of ok.slice().sort((p, q) => p.live.total - q.live.total || p.a.num - q.a.num)) {
      o.x = X(o.live.total); let lv = 0;
      while (placed.some(p => p.lv === lv && Math.abs(p.x - o.x) < step)) lv++;
      o.lv = lv; placed.push(o);
    }
    const maxLv = Math.max(0, ...placed.map(p => p.lv), outs.length - 1);
    const top = 28, axisY = top + (maxLv + 1) * step + 8, H = axisY + 26;
    const cy = lv => axisY - 8 - r - lv * step;
    const bM = (X(D.BANDS.moderate - 1) + X(D.BANDS.moderate)) / 2, bH = (X(D.BANDS.high - 1) + X(D.BANDS.high)) / 2;
    const zl = (x, w, k, label) => {
      const fits = w > label.length * 7.4 + 26;
      return `<g transform="translate(${x + 8},8)">${G(k, 10)}</g>` + (fits ? `<text class="zone-label" x="${x + 24}" y="17">${label}</text>` : '');
    };
    const shape = (o, x, y, cls, extra = '') => {
      const sq = o.a.group !== 'Roster';
      const s = sq ? `<rect class="shape" x="${x - r + 1}" y="${y - r + 1}" width="${2 * r - 2}" height="${2 * r - 2}" rx="7"/>` : `<circle class="shape" cx="${x}" cy="${y}" r="${r}"/>`;
      const label = o.out ? `${name(o.a)}, out injured` : `${name(o.a)}, score ${o.live.total}, ${o.live.band}`;
      return `<g class="dot ${cls}${S.sel === o.a.id ? ' sel' : ''}" data-id="${o.a.id}" tabindex="0" role="button" aria-label="${label}"${extra}>${s}<text x="${x}" y="${y + 1}" style="font-size:${r < 15 ? 14 : 17}px">${o.a.num}</text></g>`;
    };
    let h = `<svg width="${Wd}" height="${H}" viewBox="0 0 ${Wd} ${H}" role="group" aria-label="Athletes placed by risk score">`;
    h += `<rect x="0" y="0" width="${bM}" height="${axisY}" fill="var(--good-wash)"/><rect x="${bM}" y="0" width="${bH - bM}" height="${axisY}" fill="var(--warn-wash)"/><rect x="${bH}" y="0" width="${zoneEnd - bH}" height="${axisY}" fill="var(--crit-wash)"/>`;
    h += zl(0, bM, 'low', 'Low') + zl(bM, bH - bM, 'mod', 'Moderate') + zl(bH, zoneEnd - bH, 'high', 'High');
    h += `<line x1="0" x2="${zoneEnd}" y1="${axisY}" y2="${axisY}" stroke="var(--ink)" stroke-width="3"/>`;
    for (let t = 0; t <= MAXS; t += 4) h += `<text class="tick" x="${X(t)}" y="${axisY + 19}">${t}</text>`;
    const sel = placed.find(o => o.a.id === S.sel);
    if (sel && S.what && sel.base.total !== sel.live.total) {
      const gx = X(sel.base.total), y = cy(sel.lv);
      h += `<line x1="${gx}" x2="${sel.x}" y1="${y}" y2="${y}" stroke="var(--ink-2)" stroke-width="2" stroke-dasharray="2 4"/><circle cx="${gx}" cy="${y}" r="${r}" fill="none" stroke="var(--ink-3)" stroke-width="2" stroke-dasharray="3 4"/>`;
    }
    if (sel) h += `<line x1="${sel.x}" x2="${sel.x}" y1="${cy(sel.lv) + r}" y2="${axisY}" stroke="var(--ink)" stroke-width="2"/>`;
    for (const o of placed) if (o.a.id !== S.sel) h += shape(o, o.x, cy(o.lv), bk(o.live.band));
    if (sel) h += shape(sel, sel.x, cy(sel.lv), bk(sel.live.band));
    if (outs.length) {
      const bx = Wd - binW / 2 + 4;
      h += `<text class="zone-label" x="${bx}" y="17" text-anchor="middle">Out</text>`;
      outs.forEach((o, i) => { h += shape(o, bx, cy(i), 'out'); });
    }
    box.innerHTML = h + '</svg>';
  }
  function dotTip(id) {
    const x = S.snap.find(o => o.a.id === id); if (!x) return '';
    if (x.out) return `<b>${name(x.a)}</b><br>Out injured: ${x.r.outType.toLowerCase()}, week ${x.r.outWeek} of ${x.r.outTotal}`;
    const d = x.live.drivers[0];
    return `<b>${name(x.a)}</b><br>Score ${x.live.total}, ${x.live.band}, ${pct(D.chanceOf(x.live.total))} chance` + (d ? `<br>${d.text}` : '');
  }

  /* ---------- roster table ---------- */
  function spark(a) {
    const from = Math.max(1, S.week - 7), pts = [];
    for (let w = from; w <= S.week; w++) { const r = rec(a, w); pts.push(r.status === 'ok' ? r.score : null); }
    const Wd = 88, H = 24, n = 8, x = i => 4 + (i + (n - pts.length)) * (Wd - 8) / (n - 1), y = v => H - 3 - Math.min(v, MAXS) / MAXS * (H - 6);
    let d = '', pen = false;
    pts.forEach((v, i) => { if (v === null) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); pen = true; });
    const last = pts[pts.length - 1];
    const end = last === null ? '' : `<circle cx="${x(pts.length - 1)}" cy="${y(last)}" r="3.5" fill="var(--${{ low: 'good', mod: 'warn', high: 'crit' }[bk(D.bandOf(last))]})" stroke="var(--surface)" stroke-width="1.5"/>`;
    return `<svg width="${Wd}" height="${H}" viewBox="0 0 ${Wd} ${H}" aria-hidden="true"><path d="${d}" fill="none" stroke="var(--ink-3)" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>${end}</svg>`;
  }
  function renderTable(snap) {
    let h = '<thead><tr><th>Athlete</th><th>Band</th><th>Score</th><th>Chance</th><th class="c-delta">Change</th><th class="c-spark">8-week trend</th></tr></thead><tbody>';
    for (const x of snap) {
      const a = x.a, who = `<div class="who"><span class="jersey${a.group === 'Roster' ? '' : ' client'}">${a.num}</span><span>${a.pos}<small>${a.group === 'Roster' ? 'Team roster' : 'Outside client'}</small></span></div>`;
      const cls = (S.sel === a.id ? 'sel ' : '') + (x.out ? 'is-out' : '');
      if (x.out) {
        h += `<tr class="${cls}" data-id="${a.id}" tabindex="0" aria-label="${name(a)}, out injured"><td>${who}</td><td><span class="pill out">Out</span></td><td colspan="3">${x.r.outType}, week ${x.r.outWeek} of ${x.r.outTotal}</td><td class="c-spark">${spark(a)}</td></tr>`;
        continue;
      }
      const s = x.live.total, k = bk(x.live.band), dl = x.prev === null ? null : s - x.prev;
      const delta = dl === null ? '<span class="chg none" aria-label="No score last week">n/a</span>'
        : dl === 0 ? `<span class="chg" aria-label="No change">${ARROW('flat', 'flat')}0</span>`
        : `<span class="chg" aria-label="${dl > 0 ? 'Up ' + dl + ', higher risk' : 'Down ' + -dl + ', lower risk'}">${ARROW(dl > 0 ? 'up' : 'down', dl > 0 ? 'bad' : 'good')}${Math.abs(dl)}</span>`;
      h += `<tr class="${cls}" data-id="${a.id}" tabindex="0" aria-label="${name(a)}, score ${s}, ${x.live.band}"><td>${who}</td><td>${pill(x.live.band)}</td>`
        + `<td><div class="scorecell"><b>${s}</b><span class="meter"><i class="${k}" style="width:${Math.min(s, MAXS) / MAXS * 100}%"></i></span><span class="chg-in">${dl ? delta : ''}</span></div></td>`
        + `<td class="num">${pct(D.chanceOf(s))}</td><td class="c-delta delta">${delta}</td>`
        + `<td class="c-spark">${spark(a)}</td></tr>`;
    }
    $('#roster').innerHTML = h + '</tbody>';
  }

  /* ---------- athlete detail ---------- */
  function renderDetail() {
    const x = S.snap.find(o => o.a.id === S.sel), a = x.a, r = x.r, box = $('#detail');
    const head = `<div class="d-head"><div class="d-num">${a.num}</div><div class="d-id"><h2>${a.pos}, ${a.group === 'Roster' ? 'team roster' : 'outside client'}</h2><p>Age ${a.age}, ${roleOf(a)}, about ${a.mpg} minutes a game</p><a class="linkbtn d-open" href="#athlete-${a.num}">Open her full report</a></div><div id="d-pill"></div></div>`;
    const trend = `<div class="sec"><h3>Risk score this season</h3><div id="trend"></div><div class="keys" style="margin-top:6px"><span><svg width="18" height="10" aria-hidden="true"><line x1="0" x2="18" y1="5" y2="5" stroke="var(--accent)" stroke-width="2"/></svg>Risk score</span><span><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="4.5" fill="var(--crit)"/></svg>Time-loss injury</span><span><svg width="14" height="10" aria-hidden="true"><rect width="14" height="10" fill="var(--line)"/></svg>Out injured</span></div></div>`;
    if (x.out) {
      box.innerHTML = head + `<p class="d-sum">Out injured with a <b>${r.outType.toLowerCase()}</b> problem, week ${r.outWeek} of ${r.outTotal}. She rejoins the board on her return, with the return-to-play factor active for 8 weeks.</p>` + trend;
      $('#d-pill').innerHTML = '<span class="pill out">Out</span>';
      renderTrend(); return;
    }
    S.games = r.games;
    const maxMin = Math.max(160, Math.ceil((r.minutes + 20) / 10) * 10);
    box.innerHTML = head + '<p class="d-sum" id="d-sum"></p>'
      + '<div class="sec"><h3>Key indicators</h3><div class="inds" id="d-ind"></div></div>'
      + '<div class="sec"><h3>Options to discuss</h3><ul class="options" id="d-options"></ul><p class="fine" style="margin-top:8px">Decision support only. The treating clinician makes the call.</p></div>'
      + '<div class="sec"><h3>How this score built up</h3><div id="d-chain"></div></div>'
      + '<div class="sec"><h3>Where the risk sits</h3><div class="types" id="d-types"></div></div>'
      + courtHTML(r)
      + trend
      + `<div class="whatif"><div class="wi-head"><h3>Test a plan for the week</h3><button class="linkbtn" id="wi-reset" disabled>Reset to the schedule</button></div>
          <div class="ctl"><label for="wi-min">Minutes this week</label><input type="range" id="wi-min" min="0" max="${maxMin}" step="1" value="${r.minutes}"><output id="wi-min-o" for="wi-min"></output></div>
          <div class="ctl"><span id="wi-g-l">Games played</span><div class="seg" role="group" aria-labelledby="wi-g-l" id="wi-games">${[0, 1, 2, 3, 4].map(g => `<button type="button" data-g="${g}">${g}</button>`).join('')}</div><span></span></div>
          <div class="ctl"><label for="wi-sleep">Average sleep</label><input type="range" id="wi-sleep" min="5" max="9" step="0.1" value="${r.sleep}"><output id="wi-sleep-o" for="wi-sleep"></output></div>
          <label class="switch"><input type="checkbox" id="wi-b2b"${r.b2b ? ' checked' : ''}>Plays both nights of a back-to-back</label>
          <div class="wi-result" id="wi-result"></div></div>`;
    refreshDetail(); renderTrend();
  }
  function refreshDetail() {
    const x = S.snap.find(o => o.a.id === S.sel); if (!x || x.out) return;
    const sc = x.live, s = sc.total, p = D.chanceOf(s), rel = p / D.backtest.rate;
    $('#d-pill').innerHTML = pill(sc.band);
    $('#d-sum').innerHTML = `Score <b>${s}</b>. About a <b>${pct(p)}</b> chance of a time-loss injury this week, <b>${rel.toFixed(1)} times</b> the all-weeks average.`;
    const wkLive = S.what ? { ...x.r, ...S.what } : x.r;
    $('#d-ind').innerHTML = indicatorsHTML(x, wkLive, sc);
    $('#d-chain').innerHTML = chainHTML(x.a, wkLive, sc);
    $('#d-types').innerHTML = typesHTML(sc);
    const w = S.what || x.r;
    $('#wi-min-o').textContent = w.minutes + ' min'; $('#wi-sleep-o').textContent = (+w.sleep).toFixed(1) + ' h';
    document.querySelectorAll('#wi-games button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.g === S.games)));
    $('#wi-reset').disabled = !S.what;
    const b = x.base;
    $('#wi-result').innerHTML = S.what
      ? `<span>Score <span class="big">${b.total}</span> <span class="muted">to</span> <span class="big">${s}</span></span><span>Chance ${pct(D.chanceOf(b.total))} <span class="muted">to</span> <b>${pct(p)}</b></span>${pill(sc.band)}<span class="muted">Load ${w.load >= 0 ? 'up' : 'down'} ${Math.abs(w.load)}% on her 4-week average</span>`
      : '<span class="muted">Move a control to see how the score responds.</span>';
    $('#d-options').innerHTML = optionsHTML(x.a, wkLive, sc);
  }
  function readControls() {
    const x = S.snap.find(o => o.a.id === S.sel), r = x.r;
    const minutes = +$('#wi-min').value, sleep = +$('#wi-sleep').value, b2b = $('#wi-b2b').checked ? 1 : 0, games = S.games;
    const avg4 = (r.minutes + 25) / Math.max(0.2, 1 + r.load / 100);
    const load = Math.round((minutes + 25 - avg4) / avg4 * 100);
    S.what = minutes !== r.minutes || sleep !== r.sleep || b2b !== r.b2b || games !== r.games ? { minutes, sleep, b2b, games, load, roadGames: Math.min(r.roadGames, games), minUp: r.minAvg4 && games ? (minutes / games - r.minAvg4) / r.minAvg4 : 0 } : null;
    live();
  }

  /* ---------- season trend ---------- */
  function renderTrend() {
    const box = $('#trend'); if (!box) return;
    const a = D.athletes.find(o => o.id === S.sel), Wd = Math.max(260, Math.floor(box.clientWidth)), H = 168;
    const m = { l: 24, r: 78, t: 12, b: 24 }, pw = Wd - m.l - m.r, ph = H - m.t - m.b;
    const X = w => m.l + (w - 1) / (D.WEEKS - 1) * pw, Y = v => m.t + ph - Math.min(v, MAXS) / MAXS * ph;
    const rs = D.byAthlete[a.id][SEASON].slice(0, S.week);
    let h = `<svg width="${Wd}" height="${H}" viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Risk score by week this season for ${name(a)}">`;
    for (const v of [0, 20]) h += `<line x1="${m.l}" x2="${m.l + pw}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text class="tick" x="${m.l - 6}" y="${Y(v) + 4}" style="text-anchor:end">${v}</text>`;
    for (const [v, t] of [[D.BANDS.moderate, 'Moderate'], [D.BANDS.high, 'High']]) h += `<line x1="${m.l}" x2="${m.l + pw}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--axis)"/><text class="tick" x="${m.l + pw + 8}" y="${Y(v) + 4}" style="text-anchor:start">${t} ${v}</text>`;
    for (const w of [1, 5, 10, 15, 20]) h += `<text class="tick" x="${X(w)}" y="${H - 6}">${w === 1 ? 'Week 1' : w}</text>`;
    const half = pw / (D.WEEKS - 1) / 2;
    rs.forEach(r => { if (r.status === 'out') h += `<rect x="${X(r.week) - half}" y="${m.t}" width="${half * 2}" height="${ph}" fill="var(--line)"/>`; });
    let segs = [], cur = [];
    rs.forEach(r => { if (r.status === 'ok') cur.push(r); else if (cur.length) { segs.push(cur); cur = []; } });
    if (cur.length) segs.push(cur);
    for (const sg of segs) {
      const line = sg.map((r, i) => (i ? 'L' : 'M') + X(r.week).toFixed(1) + ' ' + Y(r.score).toFixed(1)).join('');
      if (sg.length > 1) h += `<path d="${line}L${X(sg[sg.length - 1].week).toFixed(1)} ${Y(0)}L${X(sg[0].week).toFixed(1)} ${Y(0)}Z" fill="var(--accent)" opacity="0.10"/><path d="${line}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      else h += `<circle cx="${X(sg[0].week)}" cy="${Y(sg[0].score)}" r="2.5" fill="var(--accent)"/>`;
    }
    rs.forEach(r => { if (r.injured) h += `<circle cx="${X(r.week)}" cy="${Y(r.score)}" r="5" fill="var(--crit)" stroke="var(--surface)" stroke-width="2"/>`; });
    const last = rs[rs.length - 1];
    if (last.status === 'ok' && !last.injured) h += `<circle cx="${X(last.week)}" cy="${Y(last.score)}" r="5" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"/>`;
    h += `<line id="tr-x" y1="${m.t}" y2="${m.t + ph}" stroke="var(--ink-2)" stroke-width="1" visibility="hidden"/><rect id="tr-hit" x="${m.l - half}" y="${m.t}" width="${pw + half * 2}" height="${ph}" fill="transparent"/></svg>`;
    box.innerHTML = h;
    const hit = $('#tr-hit'), xl = $('#tr-x');
    hit.addEventListener('pointermove', e => {
      const bx = box.getBoundingClientRect(), w = Math.round((e.clientX - bx.left - m.l) / pw * (D.WEEKS - 1)) + 1;
      const r = rs[Math.max(1, Math.min(rs.length, w)) - 1];
      xl.setAttribute('x1', X(r.week)); xl.setAttribute('x2', X(r.week)); xl.setAttribute('visibility', 'visible');
      showTip(`<b>Week ${r.week}</b>, ${r.phase.toLowerCase()}<br>` + (r.status === 'out' ? `Out injured (${r.outType.toLowerCase()})` : `Score ${r.score}, ${r.band}` + (r.injured ? `<br>${r.injType} injury, ${r.weeksOut} ${plural(r.weeksOut, 'week', 'weeks')} lost` : '')), e);
    });
    hit.addEventListener('pointerleave', () => { xl.setAttribute('visibility', 'hidden'); hideTip(); });
  }


  /* ---------- how a score builds up ---------- */
  const FACTS = { 'Schedule and travel': ['games', 'minutes', 'play', 'b2b', 'load', 'away', 'tz', 'alt', 'phase'], 'Recovery': ['sleep', 'sleepQ', 'stress'], 'Body signals': ['soreness', 'fatigue', 'pain', 'cmj'] };
  const ALWAYS = new Set(['games', 'minutes', 'play', 'load', 'away', 'sleep', 'sleepQ', 'stress', 'soreness', 'fatigue', 'pain', 'cmj']);
  const SAY = { 'Her history': ['Her history', 'carries', 'adds'], 'Schedule and travel': ['Schedule and travel', 'carry', 'add'], 'Recovery': ['Recovery', 'carries', 'adds'], 'Body signals': ['Body signals', 'carry', 'add'] };
  function chainHTML(a, wk, sc) {
    const by = Object.fromEntries(sc.drivers.map(d => [d.id, d]));
    let run = 0;
    const stages = D.STAGES.map(st => {
      const items = st === 'Her history'
        ? sc.drivers.filter(d => d.scope === st).map(d => ({ text: d.text, pts: d.pts }))
        : FACTS[st].filter(id => by[id] || (ALWAYS.has(id) && !(id === 'play' && !wk.minAvg4))).map(id => ({ text: D.driverText(id, a, wk), pts: by[id] ? by[id].pts : 0 }));
      const sub = items.reduce((s, i) => s + i.pts, 0); run += sub;
      return { st, items, sub, run };
    });
    const T = sc.total, act = stages.filter(s => s.sub > 0).sort((p, q) => q.sub - p.sub);
    let story;
    if (!T) story = 'Nothing is adding points this week.';
    else if (act.length === 1) story = `All ${T} ${plural(T, 'point comes', 'points come')} from ${SAY[act[0].st][0].toLowerCase()}.`;
    else {
      const rest = act.slice(1).map(s => `${SAY[s.st][0].toLowerCase()} ${SAY[s.st][2]} ${s.sub}`);
      story = `${SAY[act[0].st][0]} ${SAY[act[0].st][1]} the biggest share, ${act[0].sub} of ${T} points. ` + (rest.length > 1 ? rest.slice(0, -1).join(', ') + ' and ' + rest[rest.length - 1] : rest[0]).replace(/^./, c => c.toUpperCase()) + '.';
    }
    if ((by.sleep || by.sleepQ) && wk.awayPrev >= 2) story += ` The poor sleep follows ${wk.awayPrev} hotel nights.`;
    if (by.alt) story += ' Altitude brings fatigue on earlier in the game.';
    return `<p class="story">${story}</p><ol class="chain">` + stages.map((s, i) => `<li class="stg${s.sub ? '' : ' zero'}"><span class="stg-n" aria-hidden="true">${i + 1}</span><div class="stg-h"><b>${s.st}</b><span class="stg-sub">${s.sub ? '+' + s.sub : 'no points'}</span><span class="stg-run">running total ${s.run}</span></div><ul class="facts">`
      + (s.items.length ? s.items.map(f => `<li${f.pts ? ' class="on"' : ''}><span>${f.text}</span>${f.pts ? `<b>+${f.pts}</b>` : ''}</li>`).join('') : '<li><span>Nothing flagged in her history</span></li>') + '</ul></li>').join('') + '</ol>';
  }
  function typesHTML(sc) {
    const mx = Math.max(...sc.typeShare);
    return D.TYPES.map((t, i) => `<div class="typ${sc.typeShare[i] === mx ? ' top' : ''}"><span>${t}</span><span class="track"><i style="width:${sc.typeShare[i] / 0.6 * 100}%;max-width:100%"></i></span><span class="v">${Math.round(sc.typeShare[i] * 100)}%</span></div>`).join('');
  }
  function optionsHTML(a, wk, sc) {
    const o = D.advise(a, wk, sc).options.slice(0, 3).map(x => x.text);
    return (o.length ? o : ['Nothing flagged. Keep the current plan.']).map(t => `<li>${t}</li>`).join('');
  }
  const roleOf = a => a.mpg >= 26 ? 'starter' : a.mpg >= 15 ? 'rotation player' : 'bench player';
  const signed = (v, unit) => (Math.round(v) === 0 ? 'level' : (v > 0 ? 'up ' : 'down ') + Math.abs(Math.round(v)) + unit);
  function indicatorsHTML(x, wk, sc) {
    const r = x.r, play = sc.drivers.some(d => d.id === 'play'), fp = v => Math.round(v * 100) + '%';
    const row = (k, label, text, tag, cls) => `<div class="ind${tag ? ' on' : ''}">${G(k, 10)}<b>${label}</b><span class="v">${text}</span>${tag ? `<span class="tag ${cls}">${tag}</span>` : ''}</div>`;
    const per = wk.games ? Math.round(wk.minutes / wk.games) : 0;
    let h = row(play ? 'high' : 'low', 'Playing time', wk.minAvg4 ? `${per} minutes a game, ${signed(wk.minUp * 100, '%')}${Math.round(wk.minUp * 100) === 0 ? ' with' : ' on'} her last 4 weeks` : `${per} minutes a game. Too early in the season to compare.`, play ? 'High-risk indicator' : '', 'risk');
    h += r.prod ? row(r.drop ? 'mod' : 'low', 'Production', `Scoring per minute ${signed(-r.prod.pts * 100, '%')}, shooting ${signed(-r.prod.fg * 100, ' points')}, rebounding per minute ${signed(-r.prod.reb * 100, '%')} against her season`, r.drop ? 'Key alert' : '', 'alert')
      : row('low', 'Production', 'Too early in the season to compare.', '', '');
    h += r.box && r.prior3 !== null ? row(r.shotShift ? 'mod' : 'low', 'Shot mix', `${fp(r.box.share3)} of her shots from three, ${fp(r.prior3)} before this week`, r.shotShift ? 'Watch' : '', 'alert') : '';
    return h;
  }

  /* ---------- try it: build your own week ---------- */
  const BASE = { tl12: 0, rtpOn: false, acl: false, ankleHx: false, surgery: false, laxity: false, landing: false, hip: false, noOff: false, leaf: false,
    games: 2, roadGames: 0, minutes: 60, minUpPct: 0, b2b: false, load: 0, nightsAway: 0, tz: 0, alt: false, phase: 'Mid season',
    sleep: 7.6, sleepQ: 4, stress: 2, soreness: 2, fatigue: 2, pain: 1, cmj: 0 };
  const PRESETS = [
    ['Home week, well rested', {}],
    ['Road trip at altitude', { ankleHx: true, games: 3, roadGames: 3, minutes: 96, b2b: true, load: 14, nightsAway: 5, tz: 2, alt: true, sleep: 6.4, sleepQ: 2, stress: 3, soreness: 3.5, fatigue: 4, pain: 2, cmj: -8 }],
    ['Back from an ankle sprain', { tl12: 1, rtpOn: true, ankleHx: true, games: 3, roadGames: 1, minutes: 72, minUpPct: 25, load: 32, nightsAway: 2, tz: 1, sleep: 7.2, sleepQ: 3, soreness: 3, fatigue: 2.5, pain: 4, cmj: -4 }],
    ['Playoff push', { tl12: 1, noOff: true, hip: true, games: 3, roadGames: 2, minutes: 112, minUpPct: 18, b2b: false, load: 22, nightsAway: 4, tz: 1, phase: 'Playoffs', sleep: 6.8, sleepQ: 3, stress: 4, soreness: 4, fatigue: 4, pain: 3, cmj: -11 }]
  ];
  let V = { ...BASE, ...PRESETS[1][1] }, preset = 1;
  const R_ = (k, label, min, max, step, fmt) => ({ k, t: 'range', label, min, max, step, fmt });
  const SPEC = [
    ['Her history', 'Fixed factors from her records and preseason screen.', [
      { k: 'tl12', t: 'seg', label: 'Time-loss injuries, last 12 months', opts: [[0, '0'], [1, '1'], [2, '2'], [3, '3 or more']] },
      { k: 'rtpOn', t: 'check', label: 'Returned from injury in the last 8 weeks' }, { k: 'acl', t: 'check', label: 'Prior ACL reconstruction' },
      { k: 'ankleHx', t: 'check', label: 'Recurrent ankle sprains' }, { k: 'surgery', t: 'check', label: 'Other lower-limb surgery' },
      { k: 'laxity', t: 'check', label: 'Laxity or knee hyperextension' }, { k: 'landing', t: 'check', label: 'Landing screen flag' },
      { k: 'hip', t: 'check', label: 'Hip strength deficit or asymmetry' }, { k: 'noOff', t: 'check', label: 'No true offseason' },
      { k: 'leaf', t: 'check', label: 'Menstrual irregularity or LEAF-Q flag' }]],
    ['Schedule and travel', 'The week ahead.', [
      { k: 'phase', t: 'select', label: 'Part of the season', opts: ['Preseason', 'Early season', 'Mid season', 'Late season', 'Playoffs'] },
      { k: 'games', t: 'seg', label: 'Games in 7 days', opts: [0, 1, 2, 3, 4].map(n => [n, String(n)]) },
      { k: 'roadGames', t: 'seg', label: 'Of those, away', opts: [0, 1, 2, 3, 4].map(n => [n, String(n)]) },
      R_('minutes', 'Minutes planned', 0, 160, 1, v => v + ' min'),
      R_('minUpPct', 'Minutes per game against her last 4 weeks', -30, 60, 1, v => (v > 0 ? '+' : '') + v + '%'),
      R_('load', 'Load against her 4-week average', -40, 60, 1, v => (v > 0 ? '+' : '') + v + '%'),
      R_('nightsAway', 'Nights away from home', 0, 7, 1, v => String(v)),
      { k: 'tz', t: 'seg', label: 'Time zones crossed', opts: [0, 1, 2, 3].map(n => [n, String(n)]) },
      { k: 'b2b', t: 'check', label: 'Back-to-back games' }, { k: 'alt', t: 'check', label: 'A game at altitude (above 1,200 m)' }]],
    ['Recovery', 'Averages over the last 7 days.', [
      R_('sleep', 'Sleep per night', 5, 9, 0.1, v => (+v).toFixed(1) + ' h'),
      { k: 'sleepQ', t: 'seg', label: 'Sleep quality, 1 poor to 5 great', opts: [1, 2, 3, 4, 5].map(n => [n, String(n)]) },
      R_('stress', 'Stress, 1 to 5', 1, 5, 0.5, v => (+v).toFixed(1))]],
    ['Body signals', 'What her body reported over the last 7 days.', [
      R_('soreness', 'Soreness, 1 to 5', 1, 5, 0.5, v => (+v).toFixed(1)), R_('fatigue', 'Fatigue, 1 to 5', 1, 5, 0.5, v => (+v).toFixed(1)),
      R_('pain', 'Worst pain, 0 to 10', 0, 10, 1, v => String(v)), R_('cmj', 'Jump height against baseline', -20, 10, 1, v => (v > 0 ? '+' : '') + v + '%')]]
  ];
  const SPECBY = {}; SPEC.forEach(g => g[2].forEach(c => { SPECBY[c.k] = c; }));
  function sbScore() {
    const a = { acl: V.acl, ankleHx: V.ankleHx, surgery: V.surgery, laxity: V.laxity, landing: V.landing, hip: V.hip, noOff: V.noOff, leaf: V.leaf };
    const wk = { tl12: V.tl12, rtp: V.rtpOn ? 3 : null, games: V.games, roadGames: Math.min(V.roadGames, V.games), minutes: V.minutes, b2b: V.b2b ? 1 : 0, load: V.load,
      minUp: V.games ? V.minUpPct / 100 : 0, minAvg4: V.games ? V.minutes / V.games / (1 + V.minUpPct / 100) : null,
      nightsAway: V.nightsAway, awayPrev: V.nightsAway, tz: V.tz, alt: V.alt ? 1 : 0, phase: V.phase, sleep: V.sleep, sleepQ: V.sleepQ, stress: V.stress, soreness: V.soreness, fatigue: V.fatigue, pain: V.pain, cmj: V.cmj };
    return { a, wk, sc: D.score(a, wk) };
  }
  function renderSandbox() {
    const ctl = c => {
      const id = 'sb-' + c.k;
      if (c.t === 'check') return `<label class="switch"><input type="checkbox" id="${id}" data-k="${c.k}"${V[c.k] ? ' checked' : ''}>${c.label}</label>`;
      if (c.t === 'range') return `<div class="ctl"><label for="${id}">${c.label}</label><input type="range" id="${id}" data-k="${c.k}" min="${c.min}" max="${c.max}" step="${c.step}" value="${V[c.k]}"><output id="${id}-o" for="${id}">${c.fmt(V[c.k])}</output></div>`;
      if (c.t === 'select') return `<div class="ctl wide"><label for="${id}">${c.label}</label><select id="${id}" data-k="${c.k}">${c.opts.map(o => `<option${o === V[c.k] ? ' selected' : ''}>${o}</option>`).join('')}</select></div>`;
      return `<div class="ctl wide"><span id="${id}-l">${c.label}</span><div class="seg" role="group" aria-labelledby="${id}-l" data-k="${c.k}">${c.opts.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${V[c.k] === v}"${c.k === 'roadGames' && v > V.games ? ' disabled' : ''}>${t}</button>`).join('')}</div></div>`;
    };
    $('#v-try-it').innerHTML = `
      <div class="prose"><h1>Build a week and watch the risk move</h1>
      <p>Set an athlete&rsquo;s history and her week. Every change updates the score and shows where the points come from.</p></div>
      <div class="presets" role="group" aria-label="Starting points">${PRESETS.map((p, i) => `<button type="button" data-p="${i}" aria-pressed="${i === preset}">${p[0]}</button>`).join('')}</div>
      <div class="sandbox">
        <div class="sb-controls">${SPEC.map(([name, hint, cs], i) => `<fieldset class="panel sb-group"><legend><span class="stg-n" aria-hidden="true">${i + 1}</span>${name}</legend><p class="fine">${hint}</p>${cs.some(c => c.t === 'check') ? `<div class="sb-rows">${cs.filter(c => c.t !== 'check').map(ctl).join('')}</div><div class="sb-checks">${cs.filter(c => c.t === 'check').map(ctl).join('')}</div>` : `<div class="sb-rows">${cs.map(ctl).join('')}</div>`}</fieldset>`).join('')}</div>
        <div class="panel detail sb-result" id="sb-result" aria-live="polite"></div>
      </div>`;
    refreshSandbox();
  }
  function refreshSandbox() {
    const { a, wk, sc } = sbScore(), s = sc.total, p = D.chanceOf(s), k = bk(sc.band);
    const zw = [D.BANDS.moderate - 0.5, D.BANDS.high - D.BANDS.moderate, MAXS - D.BANDS.high + 0.5].map(x => x / MAXS * 100);
    $('#sb-result').innerHTML = `<div class="sb-top"><div class="sb-score"><b>${s}</b><span>risk score</span></div><div class="sb-chance"><b>${pct(p)}</b><span>chance of a time-loss injury this week, ${(p / D.backtest.rate).toFixed(1)} times the all-weeks average</span></div>${pill(sc.band)}</div>
      <div><div class="zonebar" role="img" aria-label="Score ${s} on a scale from 0 to ${MAXS}, ${sc.band} band"><i class="z low" style="width:${zw[0]}%"></i><i class="z mod" style="width:${zw[1]}%"></i><i class="z high" style="width:${zw[2]}%"></i><span class="zmark ${k}" style="left:${Math.min(s, MAXS) / MAXS * 100}%"></span></div>
      <div class="zlabels" aria-hidden="true"><span style="left:0">Low</span><span style="left:${zw[0]}%">Moderate</span><span style="left:${zw[0] + zw[1]}%">High</span></div></div>
      <div class="sec"><h3>How this score built up</h3>${chainHTML(a, wk, sc)}</div>
      <div class="sec"><h3>Where the risk sits</h3><div class="types">${typesHTML(sc)}</div></div>
      <div class="sec"><h3>Options to discuss</h3><ul class="options">${optionsHTML(a, wk, sc)}</ul></div>`;
    $('#sb-bar').innerHTML = `<span><b>${s}</b> risk score</span>${pill(sc.band)}<span><b>${pct(p)}</b> chance</span>`;
  }
  function sbSet(k, v) {
    V[k] = v; preset = -1;
    if (k === 'games' && V.roadGames > V.games) V.roadGames = V.games;
    document.querySelectorAll('.presets button').forEach(b => b.setAttribute('aria-pressed', 'false'));
    document.querySelectorAll('#v-try-it .seg').forEach(g => g.querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', String(V[g.dataset.k] === +b.dataset.v)); if (g.dataset.k === 'roadGames') b.disabled = +b.dataset.v > V.games; }));
    refreshSandbox();
  }
  $('#v-try-it').addEventListener('input', e => {
    const k = e.target.dataset.k; if (!k) return; const c = SPECBY[k];
    if (c.t === 'check') sbSet(k, e.target.checked);
    else if (c.t === 'range') { $('#sb-' + k + '-o').textContent = c.fmt(+e.target.value); sbSet(k, +e.target.value); }
    else if (c.t === 'select') sbSet(k, e.target.value);
  });
  $('#v-try-it').addEventListener('click', e => {
    const p = e.target.closest('.presets button');
    if (p) { preset = +p.dataset.p; V = { ...BASE, ...PRESETS[preset][1] }; renderSandbox(); return; }
    const b = e.target.closest('.seg button'); if (b && !b.disabled) sbSet(b.parentElement.dataset.k, +b.dataset.v);
  });


  /* ---------- on-court numbers ---------- */
  function courtHTML(r) {
    const b = r.box, s = r.boxSeason; if (!b) return '';
    const f1 = v => v.toFixed(1), fp = v => Math.round(v * 100) + '%';
    const row = (t, x, y) => `<tr><td>${t}</td><td class="n">${x}</td><td class="n">${y}</td></tr>`;
    const dip = r.drop ? `<p class="watch">${G('mod', 10)}<span><b>Her numbers have dipped.</b> Per minute and against her season so far, scoring is ${signed(-r.drop.pts * 100, '%')}, shooting is ${signed(-r.drop.fg * 100, ' points')} and rebounding is ${signed(-r.drop.reb * 100, '%')}. A drop like this is a key alert. It adds no points to the score.</span></p>` : '';
    const mix = r.shotShift ? `<p class="watch">${G('mod', 10)}<span><b>Her shot mix has moved outside.</b> ${fp(b.share3)} of her shots came from three, against ${fp(r.prior3)} before this week. That can be a sign of avoiding contact. It is a watch signal and adds no points to the score.</span></p>` : '';
    return `<div class="sec"><h3>On court</h3><div class="scroll-x"><table class="plain court"><thead><tr><th></th><th class="n">Last 7 days</th><th class="n">Season so far</th></tr></thead><tbody>`
      + row('Minutes per game', f1(b.mpg), f1(s.mpg)) + row('Points per game', f1(b.ppg), f1(s.ppg)) + row('Rebounds per game', f1(b.rpg), f1(s.rpg)) + row('Field goal percentage', fp(b.fg), fp(s.fg))
      + row('Shots per game', f1(b.fga), f1(s.fga)) + row('Three-point attempts per game', f1(b.tpa), f1(s.tpa)) + row('Share of shots from three', fp(b.share3), fp(s.share3))
      + `</tbody></table></div>${dip}${mix}</div>`;
  }

  /* ---------- today: the daily report ---------- */
  const INJ = { 'Ankle': 'an ankle injury', 'Knee': 'a knee injury', 'Muscle strain': 'a muscle strain', 'Foot and bone stress': 'a foot injury' };
  function lastInjury(a) {
    for (let s = SEASON; s >= 0; s--) { const rs = D.byAthlete[a.id][s]; for (let w = (s === SEASON ? S.week : D.WEEKS) - 1; w >= 0; w--) if (rs[w].injured) return rs[w]; }
    return null;
  }
  function renderHome(snap) {
    const ok = snap.filter(x => !x.out), outs = snap.filter(x => x.out);
    const playUp = x => x.base.drivers.some(d => d.id === 'play');
    const high = ok.filter(x => x.base.band === 'High');
    const keys = ok.filter(x => x.base.band !== 'High' && (playUp(x) || x.r.drop)).sort((p, q) => (q.r.drop ? 1 : 0) - (p.r.drop ? 1 : 0) || q.r.minUp - p.r.minUp);
    const taken = new Set([...high, ...keys].map(x => x.a.id)), healing = [];
    for (const x of ok) {
      const k = x.r.rtp; if (k === null || taken.has(x.a.id)) continue;
      const inj = lastInjury(x.a), back = k > 0 && S.week - k >= 1 ? rec(x.a, S.week - k) : null;
      const drop = back && back.status === 'ok' ? back.score - x.base.total : 0;
      if (k > 0 && drop < 0) continue;
      const after = inj ? ' after ' + INJ[inj.injType] : '';
      healing.push({ x, drop, text: k === 0 ? `Returns to play this week${after}.` : `Back ${k} ${plural(k, 'week', 'weeks')}${after}. Risk score ${drop > 0 ? 'down ' + drop + ' since her return' : 'steady since her return'}. Pain ${x.r.pain} out of 10, jump height ${x.r.cmj >= 0 ? 'at or above' : 'within ' + Math.abs(x.r.cmj) + '% of'} baseline.` });
    }
    for (const x of outs) { const left = x.r.outTotal - x.r.outWeek; healing.push({ x, out: true, text: `Out with ${INJ[x.r.outType]}, week ${x.r.outWeek} of ${x.r.outTotal}. ` + (left ? `${numWord(left)} more ${plural(left, 'week', 'weeks')} planned.` : 'Due back next week.') }); }
    const jersey = a => `<span class="jersey${a.group === 'Roster' ? '' : ' client'}">${a.num}</span>`;
    const who = a => `<span class="rc-who"><b>${a.pos}, ${roleOf(a)}</b>${a.group === 'Roster' ? 'Team roster' : 'Outside client'}, age ${a.age}</span>`;
    const chips = x => {
      const c = [];
      if (playUp(x)) c.push(`<span class="chip">${ARROW('up', 'bad')}Playing time up ${Math.round(x.r.minUp * 100)}%</span>`);
      if (x.r.drop) c.push(`<span class="chip">${ARROW('down', 'warn')}Production down</span>`);
      if (x.r.shotShift) c.push(`<span class="chip">${G('mod', 9)}Shot mix moved outside</span>`);
      return c.length ? `<span class="chips">${c.join('')}</span>` : '';
    };
    const used = new Set();
    const alerts = high.map(x => {
      const sc = x.base, ad = D.advise(x.a, x.r, sc), top = ad.options.slice(0, 3), pick = top.find(o => !used.has(o.id)) || top[0];
      if (pick) used.add(pick.id);
      return `<a class="rcard alert" href="#athlete-${x.a.num}">${jersey(x.a)}<span class="rc-main">${who(x.a)}<span class="rc-sum">${ad.summary}</span>${chips(x)}${pick ? `<span class="rc-do"><b>First step</b>${pick.text}</span>` : ''}</span><span class="rc-side">${pill(sc.band)}<span class="num">Score ${sc.total}, ${pct(D.chanceOf(sc.total))} chance</span></span></a>`;
    }).join('');
    const keyCards = keys.map(x => {
      const sc = x.base, opts = D.advise(x.a, x.r, sc).options, pick = opts.find(o => o.id === (x.r.drop ? 'drop' : 'play')) || opts[0];
      return `<a class="rcard key" href="#athlete-${x.a.num}">${jersey(x.a)}<span class="rc-main">${who(x.a)}${chips(x)}<span class="rc-do">${pick.text}</span></span><span class="rc-side">${pill(sc.band)}<span class="num">Score ${sc.total}</span></span></a>`;
    }).join('');
    const heals = healing.map(h => `<a class="rcard heal" href="#athlete-${h.x.a.num}">${jersey(h.x.a)}<span class="rc-main">${who(h.x.a)}${h.drop > 0 ? `<span class="chips"><span class="chip">${ARROW('down', 'good')}Risk score down ${h.drop}</span></span>` : ''}<span class="rc-sum">${h.text}</span></span><span class="rc-side">${h.out ? '<span class="pill out">Out</span>' : pill(h.x.base.band) + spark(h.x.a)}</span></a>`).join('');
    const nh = high.length, nk = keys.length, ng = healing.length;
    $('#v-today').innerHTML = `
      <div class="prose"><p class="rep-date">Daily report, week ${S.week} of ${D.WEEKS}, ${D.phaseOf(S.week).toLowerCase()}</p>
        <h1>${nh ? numWord(nh) + ' ' + plural(nh, 'athlete is', 'athletes are') + ' at high risk today' : 'No athletes are at high risk today'}</h1>
        <p>${nk ? numWord(nk) + (nh ? ' more ' : ' ') + plural(nk, 'has', 'have') + ' a key alert for playing time or production. ' : ''}${ok.length} of ${snap.length} are available${ng ? ' and ' + numWord(ng).toLowerCase() + ' ' + plural(ng, 'is', 'are') + ' recovering on track' : ''}.</p></div>
      <section class="rep-sec" aria-label="High risk"><h2>${G('high', 12)}High risk</h2>${alerts || '<p class="rep-empty">No athletes are in the High band today.</p>'}</section>
      <section class="rep-sec" aria-label="Key alerts"><h2>${G('mod', 12)}Key alerts</h2><p class="rep-note">A jump in playing time or a drop in production, in athletes outside the High band.</p>${keyCards || '<p class="rep-empty">No playing-time jumps or production drops today.</p>'}</section>
      <section class="rep-sec" aria-label="Recovering on track"><h2>${G('low', 12)}Recovering on track</h2>${heals || '<p class="rep-empty">No athletes are returning from injury right now.</p>'}</section>
      <div class="rep-cta"><a class="btn" href="#this-week">Open the in-depth report</a><a class="linkbtn" href="#try-it">Build your own scenario</a></div>`;
  }

  /* ---------- back-test ---------- */
  function renderBacktest() {
    const b = D.backtest, mx = Math.max(...b.bandStats.map(s => s.injuries / s.weeks)) * 1.5;
    const hi = b.bandStats[2], lo = b.bandStats[0];
    const rows = b.bandStats.map(s => {
      const rate = s.injuries / s.weeks, k = bk(s.band), w = rate / mx * 100;
      return `<div class="hb-row"><span>${pill(s.band)}<small>${s.injuries} injuries in ${s.weeks} weeks</small></span><div class="hb-track" data-tip="<b>${s.band} weeks</b><br>${s.injuries} injuries in ${s.weeks} athlete-weeks<br>${pct(rate)} of weeks"><i class="hb-bar" style="width:${w}%;background:var(--${{ low: 'good', mod: 'warn', high: 'crit' }[k]})"></i><span class="hb-val" style="left:${Math.max(w, b.rate / mx * 100 + 0.6)}%">${pct(rate)}</span><span class="hb-ref" style="left:${b.rate / mx * 100}%"></span></div></div>`;
    }).join('');
    const cap = [['This risk score', b.capture.model, 'var(--accent)'], ['Injury history and minutes only', b.capture.naive, 'var(--ink-3)'], ['Picking weeks at random', b.capture.chance, 'var(--ink-3)']];
    const capRows = cap.map(([t, v, c]) => `<div class="hb-row"><span>${t}</span><div class="hb-track" data-tip="<b>${t}</b><br>${Math.round(v * 100)}% of injuries fell in its top fifth of weeks"><i class="hb-bar" style="width:${v / 0.62 * 100}%;background:${c}"></i><span class="hb-val" style="left:${v / 0.62 * 100}%">${Math.round(v * 100)}%</span></div></div>`).join('');
    const hold = b.holdout.map(h => `<tr><td>${pill(h.band)}</td><td class="n">${h.weeks}</td><td class="n">${h.expected.toFixed(1)}</td><td class="n">${h.actual}</td></tr>`).join('');
    const types = b.byType.map(t => `<tr><td>${t.type}</td><td class="n">${t.n}</td></tr>`).join('');
    $('#v-back-test').innerHTML = `
      <div class="prose"><h1>Would the score have seen the injuries coming?</h1>
      <p>Three simulated seasons were replayed one week at a time. Each athlete was scored using only what was known at the start of that week, then compared with what happened next.</p></div>
      <div class="figs">
        <div class="panel fig"><b>${b.weeks}</b><span>athlete-weeks scored</span></div>
        <div class="panel fig"><b>${b.injuries}</b><span>time-loss injuries</span></div>
        <div class="panel fig"><b>${pct(b.rate)}</b><span>of weeks ended in an injury</span></div>
        <div class="panel fig"><b>${(hi.injuries / hi.weeks / (lo.injuries / lo.weeks)).toFixed(1)}&times;</b><span>injury rate in High weeks compared with Low weeks</span></div>
      </div>
      <div class="grid2">
        <div class="panel card"><h2>Injury rate by risk band</h2><p>Share of athlete-weeks in each band that ended in a time-loss injury.</p>
          <div class="hb">${rows}</div>
          <p class="hb-refnote">The thin marker on each bar shows the rate across all weeks, ${pct(b.rate)}.</p></div>
        <div class="panel card"><h2>Injuries caught in the riskiest fifth of weeks</h2><p>Rank every week by risk and take the top 20%. A useful score puts well over 20% of the injuries there.</p>
          <div class="hb">${capRows}</div>
          <p>Weekly monitoring adds only a little to injury history in this simulation. How much it adds for real athletes is the question a real back-test answers.</p></div>
        <div class="panel card"><h2>Held-out season check</h2><p>The link from score to weekly chance was fitted on ${D.SEASONS[0]} and ${D.SEASONS[1]} only, then tested on ${D.SEASONS[2]}.</p>
          <div class="scroll-x"><table class="plain"><thead><tr><th>Band in ${D.SEASONS[2]}</th><th class="n">Weeks</th><th class="n">Injuries expected</th><th class="n">Injuries seen</th></tr></thead><tbody>${hold}</tbody></table></div></div>
        <div class="panel card"><h2>Injuries by type</h2><p>All three simulated seasons.</p>
          <div class="scroll-x"><table class="plain"><thead><tr><th>Type</th><th class="n">Injuries</th></tr></thead><tbody>${types}</tbody></table></div></div>
      </div>
      <div class="note"><b>These results show the shape of the report. They say nothing yet about real accuracy.</b> The injuries here were generated by a simulation that mixes published risk factors with a large dose of chance, so the score was always going to find some signal. With about ${b.injuries} injuries, the numbers would also shift noticeably with a different draw. Run on your own three seasons, this page would show how well the score works for your athletes.</div>`;
  }

  /* ---------- method ---------- */
  function renderMethod() {
    const rows = D.W.map(w => `<tr><td>${w.name}</td><td class="n">${w.id === 'tl12' ? 'up to ' + w.pts * w.thr : w.pts}</td><td>${w.scope}</td><td>${w.ev}</td></tr>`).join('');
    $('#v-method').innerHTML = `
      <div class="prose"><h1>How the demo works</h1>
      <p>A transparent points score, not a black box. Every point on an athlete&rsquo;s score traces back to a named factor that staff can see and challenge.</p></div>
      <div class="grid2">
        <div class="panel card"><h2>From data to a decision</h2>
          <ol class="method-list">
            <li><b>Her history.</b> Fixed factors from records and screening: prior injuries, surgery, a recent return to play, laxity, landing mechanics, hip strength.</li>
            <li><b>Schedule and travel.</b> The week ahead: games, minutes, minutes per game against her last 4 weeks, back-to-backs, load against her own 4-week average, nights away, time zones, altitude.</li>
            <li><b>Recovery.</b> Sleep hours, sleep quality and stress over the last 7 days.</li>
            <li><b>Body signals.</b> Soreness, fatigue, pain and jump height against her own baseline.</li>
            <li><b>Score, band and chance.</b> Points add up through the four stages. Moderate starts at ${D.BANDS.moderate} and High at ${D.BANDS.high}. A one-variable logistic fit turns the score into a weekly chance of a time-loss injury.</li>
            <li><b>Action.</b> The page shows how the score built up and options to discuss. Staff decide.</li>
          </ol></div>
        <div class="panel card"><h2>How travel, hotels and altitude enter the score</h2>
          <ul class="method-list">
            <li><b>Directly.</b> Four or more nights away, two or more time zones and a game at altitude each add a point for the week ahead.</li>
            <li><b>Through recovery.</b> In the simulation, hotel nights and time zones lower sleep hours and sleep quality over the following days, and poor sleep raises soreness and fatigue. Those then score in their own stages.</li>
            <li><b>Why the points are small.</b> Research links travel to injury and to worse sleep on the road, but findings are mixed. For altitude the evidence covers fatigue and performance, and an injury link is unproven.</li>
            <li><b>Altitude in practice.</b> No current WNBA home arena sits above 1,200 m, so this factor mostly matters for overseas, neutral-site or training-camp locations.</li>
          </ul></div>
        <div class="panel card"><h2>Key indicators on the daily report</h2>
          <ul class="method-list">
            <li><b>Playing time.</b> Minutes per game ${Math.round(D.WBY.play.thr * 100)}% or more above her last 4 weeks. It adds ${D.WBY.play.pts} point to the score and shows as a high-risk indicator.</li>
            <li><b>Production.</b> Scoring, shooting and rebounding against her own season, measured per minute so a change in minutes alone does not trip it. A clear drop in two of the three raises a key alert and adds no points.</li>
            <li><b>Shot mix.</b> A share of shots from three that is ${Math.round(D.SHIFT * 100)} points above her season so far. It is a watch signal for possible contact avoidance and adds no points.</li>
          </ul></div>
        <div class="panel card"><h2>What is simulated</h2>
          <ul class="method-list">
            <li><b>Athletes.</b> ${D.athletes.length} invented players: 12 on a team roster and 3 outside clients on their own schedules. Jersey numbers are arbitrary.</li>
            <li><b>Seasons.</b> ${D.SEASONS.length} seasons of ${D.WEEKS} weeks, from preseason to playoffs, with generated schedules, loads and wellness scores.</li>
            <li><b>Injuries.</b> Drawn at random each week. Risk factors nudge the odds and chance does most of the work, as it does on court.</li>
            <li><b>On-court numbers.</b> Points, rebounds and shooting are generated for each athlete. In the simulation, athletes in pain or just back from injury take more of their shots from three.</li>
            <li><b>Injury-type split.</b> How each factor is shared across ankle, knee, muscle and foot is a working assumption to be replaced by real data.</li>
          </ul></div>
        <div class="panel card"><h2>What real data would change</h2>
          <ul class="method-list">
            <li><b>The weights.</b> Today they are starting estimates from published research and clinical reasoning. A back-test on real seasons retunes them.</li>
            <li><b>The bands.</b> Cut-offs move to match how often staff want to be alerted.</li>
            <li><b>The comparison that matters.</b> Staff rate each athlete before seeing the score, so the tool is judged against clinical judgment.</li>
            <li><b>Privacy.</b> Athletes are coded, health data needs consent, and scores stay with medical and performance staff.</li>
          </ul></div>
        <div class="panel card"><h2>Limits to be clear about</h2>
          <ul class="method-list">
            <li><b>It ranks risk. It does not predict injuries.</b> Most High weeks pass without one, and some injuries arrive in Low weeks.</li>
            <li><b>One squad is a small sample.</b> Expect a verdict of useful, not useful or too early to tell.</li>
            <li><b>Two signals sit outside the score.</b> A drop in production and a move toward outside shots are shown as alerts. They add no points until real data shows they come before injuries.</li>
            <li><b>Contact injuries are largely chance.</b> No monitoring data foresees a landing on another player&rsquo;s foot.</li>
          </ul></div>
      </div>
      <div class="panel card"><h2>Every factor in the score</h2>
        <div class="scroll-x"><table class="plain"><thead><tr><th>Factor</th><th class="n">Points</th><th>When it is measured</th><th>Evidence</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  }

  /* ---------- orchestration ---------- */
  function live() { S.snap = snapshot(); renderLead(S.snap); renderStrip(S.snap); renderTable(S.snap); refreshDetail(); }
  function full() {
    S.snap = snapshot();
    if (!S.sel) S.sel = S.snap[0].a.id;
    renderLead(S.snap); renderStrip(S.snap); renderTable(S.snap); renderDetail(); renderHome(S.snap);
  }
  function select(id, scroll) {
    if (id === S.sel) return;
    S.sel = id; S.what = null; full();
    if (scroll && innerWidth <= 1020) $('#detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function setWeek(w) { S.week = Math.max(1, Math.min(D.WEEKS, w)); S.what = null; full(); }

  $('#wk-prev').addEventListener('click', () => setWeek(S.week - 1));
  $('#wk-next').addEventListener('click', () => setWeek(S.week + 1));
  const pickFrom = e => { const g = e.target.closest('[data-id]'); return g ? g.dataset.id : null; };
  for (const sel of ['#strip', '#roster']) {
    $(sel).addEventListener('click', e => { const id = pickFrom(e); if (id) select(id, true); });
    $(sel).addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const id = pickFrom(e); if (id) { e.preventDefault(); select(id, true); } } });
  }
  $('#strip').addEventListener('pointermove', e => { const id = pickFrom(e); if (id) showTip(dotTip(id), e); else hideTip(); });
  $('#strip').addEventListener('pointerleave', hideTip);
  $('#detail').addEventListener('input', e => { if (e.target.matches('#wi-min, #wi-sleep, #wi-b2b')) readControls(); });
  $('#detail').addEventListener('click', e => {
    const g = e.target.closest('#wi-games button');
    if (g) { // keep minutes per game steady when a game is added or dropped
      const x = S.snap.find(o => o.a.id === S.sel), sl = $('#wi-min'), per = S.games ? +sl.value / S.games : x.r.minutes / x.r.games;
      S.games = +g.dataset.g; sl.value = Math.round(per * S.games); readControls(); return;
    }
    if (e.target.closest('#wi-reset')) { S.what = null; renderDetail(); live(); }
  });
  document.addEventListener('pointermove', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t) showTip(t.dataset.tip, e); else if (!e.target.closest || !e.target.closest('#strip, #trend')) hideTip(); });

  const TABS = ['today', 'this-week', 'try-it', 'back-test', 'method'];
  function route() {
    const h = location.hash.slice(1), m = /^athlete-(\d+)$/.exec(h), ath = m && D.athletes.find(a => a.num === +m[1]);
    const t = ath ? 'athlete' : TABS.includes(h) ? h : 'today';
    if (ath && S.sel !== ath.id) { S.sel = ath.id; S.what = null; full(); }
    // one detail panel, shown either beside the squad table or on its own as the athlete's report
    const panel = $('#detail'), slot = t === 'athlete' ? $('#ath-slot') : $('.board');
    if (panel.parentElement !== slot) slot.appendChild(panel);
    for (const k of [...TABS, 'athlete']) $('#v-' + k).classList.toggle('on', k === t);
    for (const k of TABS) { const a = document.querySelector(`nav.tabs a[data-tab="${k}"]`); if (k === t || (t === 'athlete' && k === 'this-week')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
    document.body.classList.toggle('try', t === 'try-it');
    if (t === 'this-week') renderStrip(S.snap);
    if (t === 'this-week' || t === 'athlete') renderTrend();
    scrollTo(0, 0);
  }
  addEventListener('hashchange', route);

  renderBacktest(); renderMethod(); renderSandbox(); full(); route();
  let raf = 0, lastW = 0, lastD = 0;
  const ro = new ResizeObserver(() => {
    const w = $('#strip').clientWidth, dw = $('#detail').clientWidth;
    if ((!w || w === lastW) && (!dw || dw === lastD)) return;
    lastW = w || lastW; lastD = dw || lastD;
    cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if ($('#strip').clientWidth) renderStrip(S.snap); renderTrend(); });
  });
  ro.observe($('#strip')); ro.observe($('#detail'));
})();
