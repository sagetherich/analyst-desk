// app.js — Analyst Desk frontend logic
// All Claude API calls go through /api/claude.js (your serverless backend),
// which holds the real API key server-side.

let imgBase64 = null, imgType = 'image/png';
let liveMarket = null, liveNews = [];
let journal = [];
let filterMode = 'all';
let confThreshold = 70;
let doneCount = 0;
let assetClass = 'crypto';
const TOTAL = 9;
const checks = { session: false, news: false, bars: false, candles: false, volume: false, bias: true };

const ASSET_CONFIGS = {
  crypto: {
    color: '#185FA5',
    instruments: [
      { v: 'bitcoin', l: 'BTC / USD' }, { v: 'ethereum', l: 'ETH / USD' },
      { v: 'solana', l: 'SOL / USD' }, { v: 'binancecoin', l: 'BNB / USD' },
      { v: 'ripple', l: 'XRP / USD' }, { v: 'dogecoin', l: 'DOGE / USD' },
      { v: 'custom', l: 'Custom...' }
    ],
    sessions: [
      { id: 'sydney', name: 'Sydney', time: '00–09 UTC', open: 0, close: 9 },
      { id: 'london', name: 'London', time: '07–16 UTC', open: 7, close: 16 },
      { id: 'ny', name: 'New York', time: '12–21 UTC', open: 12, close: 21 },
      { id: 'asia', name: 'Asia', time: '00–08 UTC', open: 0, close: 8 }
    ],
    uploadSub: '15m · 80–120 candles · standard candlesticks',
    riskNote: '$20 account — survival first. Crypto trades 24/7.',
    label4: 'Market cap'
  },
  stocks: {
    color: '#1D9E75',
    instruments: [
      { v: 'AAPL', l: 'AAPL — Apple' }, { v: 'TSLA', l: 'TSLA — Tesla' },
      { v: 'SPY', l: 'SPY — S&P 500 ETF' }, { v: 'QQQ', l: 'QQQ — Nasdaq ETF' },
      { v: 'NVDA', l: 'NVDA — Nvidia' }, { v: 'MSFT', l: 'MSFT — Microsoft' },
      { v: 'AMZN', l: 'AMZN — Amazon' }, { v: 'custom', l: 'Custom ticker...' }
    ],
    sessions: [
      { id: 'premarket', name: 'Pre-market', time: '4–9:30 ET', open: 8, close: 13.5 },
      { id: 'regular', name: 'Regular', time: '9:30–4pm ET', open: 13.5, close: 21 },
      { id: 'afterhours', name: 'After-hours', time: '4–8pm ET', open: 21, close: 24 },
      { id: 'overnight', name: 'Overnight', time: '8pm–4am ET', open: 0, close: 8 }
    ],
    uploadSub: '15m or 1h · 80–120 candles · US market hours preferred',
    riskNote: 'Stocks: avoid 30 min around open/close. Watch for earnings.',
    label4: 'Market cap'
  },
  forex: {
    color: '#854F0B',
    instruments: [
      { v: 'EUR/USD', l: 'EUR / USD' }, { v: 'GBP/USD', l: 'GBP / USD' },
      { v: 'USD/JPY', l: 'USD / JPY' }, { v: 'AUD/USD', l: 'AUD / USD' },
      { v: 'USD/CHF', l: 'USD / CHF' }, { v: 'GBP/JPY', l: 'GBP / JPY' },
      { v: 'USD/CAD', l: 'USD / CAD' }, { v: 'custom', l: 'Custom pair...' }
    ],
    sessions: [
      { id: 'sydney', name: 'Sydney', time: '21–06 UTC', open: 21, close: 24 },
      { id: 'tokyo', name: 'Tokyo', time: '00–09 UTC', open: 0, close: 9 },
      { id: 'london', name: 'London', time: '07–16 UTC', open: 7, close: 16 },
      { id: 'ny', name: 'New York', time: '12–21 UTC', open: 12, close: 21 }
    ],
    uploadSub: '15m · 80–120 candles · London/NY overlap preferred',
    riskNote: 'Forex: London/NY overlap has the best liquidity. Avoid central bank speeches.',
    label4: 'Daily range'
  },
  futures: {
    color: '#534AB7',
    instruments: [
      { v: 'ES1!', l: 'ES — E-mini S&P 500' }, { v: 'NQ1!', l: 'NQ — E-mini Nasdaq' },
      { v: 'RTY1!', l: 'RTY — E-mini Russell' }, { v: 'CL1!', l: 'CL — Crude Oil' },
      { v: 'GC1!', l: 'GC — Gold' }, { v: 'SI1!', l: 'SI — Silver' },
      { v: 'ZB1!', l: 'ZB — 30yr T-Bond' }, { v: 'custom', l: 'Custom contract...' }
    ],
    sessions: [
      { id: 'asia', name: 'Asia', time: '23–08 UTC', open: 23, close: 24 },
      { id: 'london', name: 'London', time: '07–16 UTC', open: 7, close: 16 },
      { id: 'cme', name: 'CME Open', time: '13:30 UTC', open: 13.5, close: 14.5 },
      { id: 'ny', name: 'New York', time: '12–21 UTC', open: 12, close: 21 }
    ],
    uploadSub: '15m or 1h · 80–120 candles · watch contract rollover',
    riskNote: 'Futures: respect rollover dates. Margin requirements are higher than spot.',
    label4: 'Open interest'
  }
};

// ---------- DOM ready ----------
document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  setAssetClass('crypto');
  loadJournal();
  renderMemoryBox();
  checkSessions();
  fetchMarketData();
  setInterval(checkSessions, 60000);
  updateChecklistScore();
});

function bindEvents() {
  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => switchTab(t.dataset.tab)));
  document.querySelectorAll('.asset-btn').forEach(b => b.addEventListener('click', () => setAssetClass(b.dataset.asset)));
  document.getElementById('instrument-select').addEventListener('change', onInstrumentChange);
  document.getElementById('conf-slider').addEventListener('input', e => updateConf(e.target.value));
  document.getElementById('conf-slider-2').addEventListener('input', e => syncConf(e.target.value));
  document.getElementById('chart-file').addEventListener('change', handleFile);
  document.getElementById('remove-file-btn').addEventListener('click', clearFile);
  document.getElementById('run-btn').addEventListener('click', runAgents);
  document.getElementById('clear-journal-btn').addEventListener('click', clearJournal);
  document.querySelectorAll('.jf-btn').forEach(b => b.addEventListener('click', () => filterJournal(b.dataset.filter, b)));
  document.querySelectorAll('.check-icon[data-check]').forEach(c => c.addEventListener('click', () => toggleCheck(c.dataset.check)));

  const dz = document.getElementById('drop-zone');
  dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('dragover'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
  dz.addEventListener('drop', e => {
    e.preventDefault(); dz.classList.remove('dragover');
    if (e.dataTransfer.files[0]) {
      document.getElementById('chart-file').files = e.dataTransfer.files;
      handleFile({ target: { files: e.dataTransfer.files } });
    }
  });
}

function switchTab(t) {
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.getElementById('panel-' + t).classList.add('active');
  if (t === 'journal') renderJournal();
}

function setAssetClass(cls) {
  assetClass = cls;
  document.querySelectorAll('.asset-btn').forEach(b => b.classList.toggle('active', b.dataset.asset === cls));
  document.getElementById('asset-badge').textContent = cls.toUpperCase();
  document.getElementById('run-btn').style.background = ASSET_CONFIGS[cls].color;

  const cfg = ASSET_CONFIGS[cls];
  const sel = document.getElementById('instrument-select');
  sel.innerHTML = cfg.instruments.map(i => `<option value="${i.v}">${i.l}</option>`).join('');
  document.getElementById('inst-label').textContent = cls === 'forex' ? 'Pair' : cls === 'futures' ? 'Contract' : cls === 'stocks' ? 'Ticker' : 'Symbol';
  document.getElementById('upload-sub').textContent = cfg.uploadSub;
  document.getElementById('lc-label4').textContent = cfg.label4;

  renderSessions();
  onInstrumentChange();
  fetchMarketData();
}

function onInstrumentChange() {
  const val = document.getElementById('instrument-select').value;
  document.getElementById('custom-row').style.display = val === 'custom' ? 'block' : 'none';
  if (val !== 'custom') fetchMarketData();
}

function getCurrentSymbol() {
  const sel = document.getElementById('instrument-select');
  if (sel.value === 'custom') {
    return document.getElementById('custom-input').value.trim() || 'Custom asset';
  }
  return sel.options[sel.selectedIndex].text;
}

function renderSessions() {
  const cfg = ASSET_CONFIGS[assetClass];
  const bar = document.getElementById('session-bar');
  bar.innerHTML = cfg.sessions.map(s => `
    <div class="session-card" id="sess-${s.id}">
      <div class="sc-name">${s.name}</div>
      <div class="sc-time">${s.time}</div>
      <div class="sc-status sc-closed" id="ss-${s.id}">—</div>
    </div>`).join('');
}

function checkSessions() {
  const utcH = new Date().getUTCHours() + new Date().getUTCMinutes() / 60;
  const cfg = ASSET_CONFIGS[assetClass];
  let active = [];
  cfg.sessions.forEach(s => {
    let on;
    if (s.close < s.open) { on = utcH >= s.open || utcH < s.close; } // wraps midnight
    else { on = utcH >= s.open && utcH < s.close; }
    const card = document.getElementById('sess-' + s.id);
    const status = document.getElementById('ss-' + s.id);
    if (!card || !status) return;
    card.className = 'session-card' + (on ? ' active-session' : '');
    status.className = 'sc-status ' + (on ? 'sc-open' : 'sc-closed');
    status.textContent = on ? 'open' : 'closed';
    if (on) active.push(s.name);
  });

  const isGood = assetClass === 'crypto' ? true : active.length > 0;
  setCheckAuto('session', isGood, active.length ? active.join(' + ') + ' active' : 'No major session open — higher choppiness risk');
  document.getElementById('session-badge').textContent = active.length ? active.join('+') + ' open' : (assetClass === 'crypto' ? '24/7 market' : 'off-hours');
  document.getElementById('session-badge').className = 'badge ' + (isGood ? 'bg-green' : 'bg-red');
}

function setCheckAuto(id, pass, msg) {
  checks[id] = pass;
  const icon = document.getElementById('ci-' + id);
  const sub = document.getElementById('cs-' + id);
  if (icon) { icon.className = 'check-icon ' + (pass ? 'auto-pass' : 'auto-warn'); icon.textContent = pass ? '✓' : '!'; }
  if (sub && msg) sub.textContent = msg;
  updateChecklistScore();
}

function toggleCheck(id) {
  checks[id] = !checks[id];
  const icon = document.getElementById('ci-' + id);
  icon.className = 'check-icon ' + (checks[id] ? 'checked' : '');
  icon.textContent = checks[id] ? '✓' : '?';
  updateChecklistScore();
}

function updateChecklistScore() {
  const vals = Object.values(checks);
  const done = vals.filter(Boolean).length, total = vals.length;
  document.getElementById('cl-score-val').textContent = done + ' / ' + total;
  const verd = document.getElementById('cl-verdict');
  if (done === total) { verd.textContent = 'All systems go'; verd.style.color = '#5FD9AE'; }
  else if (done >= 4) { verd.textContent = 'Almost ready'; verd.style.color = '#F0B95C'; }
  else { verd.textContent = 'Complete checklist before running'; verd.style.color = 'var(--text-secondary)'; }
}

function updateConf(v) {
  confThreshold = parseInt(v);
  document.getElementById('conf-display').textContent = v + '%';
  document.getElementById('conf-slider-2').value = v;
  document.getElementById('conf-display-2').textContent = v + '%';
  const hints = { 50:'Loose — more trades, lower quality.',55:'Relaxed — some marginal setups pass.',60:'Moderate — still permissive.',65:'Above average — filtering weak setups.',70:'Standard — good balance.',75:'Strict — high-probability only.',80:'Very strict — clearest setups only.',85:'Elite — near-perfect confluence.',90:'Ultra strict — mostly NO TRADE.',95:'Maximum — almost nothing passes.' };
  const h = hints[parseInt(v)] || '';
  document.getElementById('conf-hint').textContent = h;
  document.getElementById('conf-hint-2').textContent = h;
}
function syncConf(v) { document.getElementById('conf-slider').value = v; updateConf(v); }

// ---------- Market data ----------
async function fetchMarketData() {
  document.getElementById('feed-status').textContent = 'fetching...';
  document.getElementById('feed-status').className = 'badge bg-blue';
  liveMarket = null;

  try {
    if (assetClass === 'crypto') {
      const coin = document.getElementById('instrument-select').value;
      if (coin === 'custom') throw new Error('custom');
      const r = await fetch(`https://api.coingecko.com/api/v3/coins/${coin}?localization=false&tickers=false&community_data=false&developer_data=false`);
      if (!r.ok) throw new Error('rate');
      const d = await r.json(); const m = d.market_data;
      liveMarket = { price: m.current_price.usd, change: m.price_change_percentage_24h, high: m.high_24h.usd, low: m.low_24h.usd, volume: m.total_volume.usd, extra: 'Rank #' + d.market_cap_rank, mcap: m.market_cap.usd };
    } else if (assetClass === 'forex') {
      const pair = document.getElementById('instrument-select').value;
      if (pair === 'custom') throw new Error('custom');
      const [base, quote] = pair.split('/');
      const r = await fetch(`https://api.frankfurter.app/latest?from=${base}&to=${quote}`);
      if (!r.ok) throw new Error('rate');
      const d = await r.json();
      liveMarket = { price: d.rates[quote], change: null, high: null, low: null, volume: null, extra: 'Rate as of ' + d.date };
    } else {
      // Stocks & futures: no reliable free no-key API for live quotes in-browser.
      liveMarket = null;
      throw new Error('no-free-api');
    }

    renderLiveBar();
    document.getElementById('feed-status').textContent = 'live';
    document.getElementById('feed-status').className = 'badge bg-green';
  } catch (e) {
    document.getElementById('feed-status').textContent = assetClass === 'stocks' || assetClass === 'futures' ? 'agent-fetched' : 'limited';
    document.getElementById('feed-status').className = 'badge bg-amber';
    clearLiveBar();
  }

  await fetchNews();
}

function renderLiveBar() {
  if (!liveMarket) { clearLiveBar(); return; }
  const chg = liveMarket.change;
  document.getElementById('lc-price').textContent = liveMarket.price != null ? formatPrice(liveMarket.price) : '—';
  if (chg != null) {
    const cls = chg >= 0 ? 'up' : 'down';
    document.getElementById('lc-change').textContent = (chg >= 0 ? '+' : '') + chg.toFixed(2) + '%';
    document.getElementById('lc-change').className = 'lc-val ' + cls;
    document.getElementById('lc-price').className = 'lc-val ' + cls;
  } else {
    document.getElementById('lc-change').textContent = '—';
    document.getElementById('lc-change').className = 'lc-val';
  }
  document.getElementById('lc-high').textContent = liveMarket.high != null ? 'H: ' + formatPrice(liveMarket.high) : '—';
  document.getElementById('lc-low').textContent = liveMarket.low != null ? 'L: ' + formatPrice(liveMarket.low) : '—';
  document.getElementById('lc-vol').textContent = liveMarket.volume != null ? '$' + abbr(liveMarket.volume) : '—';
  document.getElementById('lc-mcap').textContent = liveMarket.mcap != null ? '$' + abbr(liveMarket.mcap) : (liveMarket.extra || '—');
  document.getElementById('lc-rank').textContent = liveMarket.extra || '—';
  document.getElementById('lc-updated').textContent = 'Updated ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function clearLiveBar() {
  ['lc-price','lc-change','lc-vol','lc-mcap'].forEach(id => { document.getElementById(id).textContent = '—'; document.getElementById(id).className = 'lc-val'; });
  document.getElementById('lc-high').textContent = '—';
  document.getElementById('lc-low').textContent = '—';
  document.getElementById('lc-rank').textContent = (assetClass === 'stocks' || assetClass === 'futures') ? 'Live data via Macro agent' : '—';
  document.getElementById('lc-updated').textContent = 'Not available for this asset class';
}

function formatPrice(p) {
  if (p >= 1000) return '$' + p.toLocaleString(undefined, { maximumFractionDigits: 2 });
  if (p >= 1) return '$' + p.toFixed(4);
  return '$' + p.toFixed(6);
}
function abbr(n) { if (n >= 1e12) return (n/1e12).toFixed(2)+'T'; if (n >= 1e9) return (n/1e9).toFixed(2)+'B'; if (n >= 1e6) return (n/1e6).toFixed(2)+'M'; return n.toLocaleString(); }

async function fetchNews() {
  if (assetClass !== 'crypto') { liveNews = []; renderNews(); return; }
  const sym = document.getElementById('instrument-select').value === 'custom' ? 'BTC' : document.getElementById('instrument-select').options[document.getElementById('instrument-select').selectedIndex].text.split(' ')[0];
  try {
    const r = await fetch(`https://cryptopanic.com/api/v1/posts/?auth_token=demo&currencies=${sym}&kind=news&public=true`);
    const d = await r.json();
    liveNews = (d.results || []).slice(0, 6).map(n => ({ title: n.title, time: new Date(n.published_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), votes: n.votes || {} }));
    document.getElementById('news-src').textContent = 'CryptoPanic · ' + sym;
  } catch (e) { liveNews = []; }
  renderNews();
}

function renderNews() {
  const list = document.getElementById('news-list');
  if (!liveNews.length) { list.innerHTML = '<div class="news-item"><div class="ac-detail muted">Macro agent will web-search live news for this asset.</div></div>'; return; }
  list.innerHTML = liveNews.map(n => {
    const pos = n.votes.positive || 0, neg = n.votes.negative || 0;
    const s = pos > neg ? 'pos' : neg > pos ? 'neg' : 'neut';
    const l = pos > neg ? 'bullish' : neg > pos ? 'bearish' : 'neutral';
    return `<div class="news-item"><div class="ns-dot ns-${s}"></div><div style="flex:1;"><div class="news-text">${escapeHtml(n.title)}</div><span class="ns-tag ns-${s === 'pos' ? 'p' : s === 'neg' ? 'n' : 'u'}">${l}</span></div><div class="news-time">${n.time}</div></div>`;
  }).join('');
}

function escapeHtml(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

// ---------- File handling ----------
function handleFile(e) {
  const file = e.target.files[0]; if (!file) return;
  imgType = file.type || 'image/png';
  document.getElementById('file-name').textContent = file.name;
  const reader = new FileReader();
  reader.onload = ev => {
    imgBase64 = ev.target.result.split(',')[1];
    document.getElementById('preview-img').src = ev.target.result;
    document.getElementById('preview-wrap').style.display = 'block';
    document.getElementById('drop-zone').style.display = 'none';
    document.getElementById('run-btn').disabled = false;
    document.getElementById('cs-bars').textContent = 'Chart uploaded — QA agent will verify candle count';
    document.getElementById('cs-candles').textContent = 'Chart uploaded — QA agent will detect candle type';
    document.getElementById('cs-volume').textContent = 'Chart uploaded — QA agent will check volume bars';
  };
  reader.readAsDataURL(file);
}

function clearFile() {
  imgBase64 = null;
  document.getElementById('preview-wrap').style.display = 'none';
  document.getElementById('drop-zone').style.display = 'block';
  document.getElementById('chart-file').value = '';
  document.getElementById('run-btn').disabled = true;
}

// ---------- Agent UI helpers ----------
function setStatus(id, type, text) { const el = document.getElementById('s-' + id); el.className = 'ac-status st-' + type; el.innerHTML = type === 'run' ? '<span class="spinner-sm"></span>' + text : text; }
function setBody(id, html) { document.getElementById('b-' + id).innerHTML = html; }
function sigBadge(sig) { if (!sig) return ''; const s = sig.toLowerCase(); const cls = s.includes('bull')||s.includes('long')||s.includes('risk-on') ? 'sig-bull' : s.includes('bear')||s.includes('short')||s.includes('risk-off') ? 'sig-bear' : 'sig-neut'; return `<span class="ac-signal ${cls}">${escapeHtml(sig)}</span>`; }
function tickProgress() { doneCount++; const pct = Math.round((doneCount/TOTAL)*100); document.getElementById('progress-fill').style.width = pct + '%'; document.getElementById('progress-count').textContent = doneCount + ' / ' + TOTAL; }

// ---------- Backend call ----------
async function callAgent(system, includeImage = true, useWebSearch = false) {
  const content = [];
  if (includeImage && imgBase64) content.push({ type: 'image', source: { type: 'base64', media_type: imgType, data: imgBase64 } });
  content.push({ type: 'text', text: 'Respond ONLY with valid JSON, no markdown fences, no extra text.' });

  const payload = { system, messages: [{ role: 'user', content }], max_tokens: 1000 };
  if (useWebSearch) payload.tools = [{ type: 'web_search_20250305', name: 'web_search' }];

  const res = await fetch('/api/claude', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.error?.error?.message || errBody.error || 'API request failed');
  }

  const data = await res.json();
  const raw = data.content.filter(i => i.type === 'text').map(i => i.text || '').join('');
  return JSON.parse(raw.replace(/```json|```/g, '').trim());
}

// ---------- Journal memory ----------
function buildMemoryContext() {
  if (!journal.length) return 'No trade history yet.';
  const trades = journal.filter(e => e.outcome === 'win' || e.outcome === 'loss');
  const wins = trades.filter(e => e.outcome === 'win').length;
  const losses = trades.filter(e => e.outcome === 'loss').length;
  const wr = trades.length ? Math.round((wins/trades.length)*100) : 0;
  const recent = journal.slice(0, 8);
  const longWins = journal.filter(e => e.direction === 'LONG' && e.outcome === 'win').length;
  const longLoss = journal.filter(e => e.direction === 'LONG' && e.outcome === 'loss').length;
  const shortWins = journal.filter(e => e.direction === 'SHORT' && e.outcome === 'win').length;
  const shortLoss = journal.filter(e => e.direction === 'SHORT' && e.outcome === 'loss').length;
  return `TRADER JOURNAL MEMORY (use to calibrate your verdict):
Total analyses: ${journal.length} | Marked trades: ${trades.length} | Win rate: ${wr}% (${wins}W/${losses}L)
LONG: ${longWins}W/${longLoss}L | SHORT: ${shortWins}W/${shortLoss}L
Recent (newest first): ${recent.map(e => `[${e.date}] ${e.assetClass} ${e.pair} ${e.direction} conf:${e.confidence}% outcome:${e.outcome}`).join(' | ')}
INSTRUCTIONS: Factor history into confidence. Lower confidence on setup types with poor track record. Flag concerning patterns.`;
}

function renderMemoryBox() {
  const wrap = document.getElementById('memory-box-wrap'); const box = document.getElementById('memory-box');
  if (!journal.length) { wrap.style.display = 'none'; return; }
  wrap.style.display = 'block';
  const trades = journal.filter(e => e.outcome === 'win' || e.outcome === 'loss');
  const wins = trades.filter(e => e.outcome === 'win').length;
  const losses = trades.filter(e => e.outcome === 'loss').length;
  const wr = trades.length ? Math.round((wins/trades.length)*100) : 0;
  const longWins = journal.filter(e => e.direction === 'LONG' && e.outcome === 'win').length;
  const longLoss = journal.filter(e => e.direction === 'LONG' && e.outcome === 'loss').length;
  const shortWins = journal.filter(e => e.direction === 'SHORT' && e.outcome === 'win').length;
  const shortLoss = journal.filter(e => e.direction === 'SHORT' && e.outcome === 'loss').length;
  document.getElementById('memory-badge').textContent = `memory: ${journal.length}`;
  box.innerHTML = `<div class="mb-hdr">🧠 What the desk remembers</div>
    <div class="memory-item">Overall win rate: <strong>${wr}%</strong> (${wins}W / ${losses}L from ${trades.length} marked)</div>
    <div class="memory-item">Long: <strong>${longWins}W/${longLoss}L</strong> — Short: <strong>${shortWins}W/${shortLoss}L</strong></div>
    <div class="memory-item">Total analyses logged: <strong>${journal.length}</strong></div>
    ${trades.length < 3 ? '<div class="memory-item" style="color:#F0B95C;">⚠ Mark 3+ outcomes to activate full learning</div>' : ''}`;
}

// ---------- Run full agent pipeline ----------
async function runAgents() {
  if (!imgBase64) return;
  doneCount = 0;
  document.getElementById('run-btn').disabled = true;
  document.getElementById('verdict-panel').style.display = 'none';
  document.getElementById('verdict-panel').innerHTML = '';
  document.getElementById('threshold-block').style.display = 'none';
  document.getElementById('progress-row').style.display = 'flex';
  document.getElementById('agents-label').style.display = 'block';
  document.getElementById('progress-fill').style.width = '0%';
  document.getElementById('progress-count').textContent = '0 / ' + TOTAL;

  const symbol = getCurrentSymbol();
  const cfg = ASSET_CONFIGS[assetClass];
  const tf = document.getElementById('tf-select').value;

  const mCtx = liveMarket
    ? `Live data for ${symbol}: Price ${formatPrice(liveMarket.price)}${liveMarket.change != null ? `, change ${liveMarket.change.toFixed(2)}%` : ''}${liveMarket.high != null ? `, High ${formatPrice(liveMarket.high)}, Low ${formatPrice(liveMarket.low)}` : ''}${liveMarket.volume != null ? `, Volume $${abbr(liveMarket.volume)}` : ''}. ${liveMarket.extra || ''}`
    : `No direct live data feed for ${symbol} (${assetClass}) — Macro agent will web-search current price/context.`;
  const nCtx = liveNews.length ? `Recent headlines: ${liveNews.map(n => n.title).join(' | ')}` : '';
  const memCtx = buildMemoryContext();
  const assetCtx = `Asset class: ${assetClass}. Instrument: ${symbol}. Timeframe: ${tf}. ${cfg.riskNote}`;
  const results = {};

  // 1. Chart QA agent
  setStatus('chart-qa', 'run', 'verifying');
  setBody('chart-qa', '<div class="ac-detail pulse">Inspecting chart quality...</div>');
  try {
    const qa = await callAgent(`You are the Chart QA Agent. ${assetCtx}\nInspect this screenshot. Check: (1) candle type — standard Japanese, Heikin Ashi, or line chart? (2) approximate candle count visible (3) are volume bars visible at bottom?\nReturn ONLY JSON: {"candleType":"Standard Japanese"|"Heikin Ashi"|"Line chart"|"Unknown","candleCount":number,"volumeVisible":true|false,"qualityPass":true|false,"issues":["problems"],"verdict":"one sentence"}`, true, false);
    results['chart-qa'] = qa; tickProgress();
    const isStd = qa.candleType === 'Standard Japanese';
    const goodCount = qa.candleCount >= 60 && qa.candleCount <= 150;
    setCheckAuto('bars', goodCount, `~${qa.candleCount} candles — ${goodCount ? 'good range' : 'outside ideal 80–120'}`);
    setCheckAuto('candles', isStd, `Detected: ${qa.candleType}`);
    setCheckAuto('volume', qa.volumeVisible, qa.volumeVisible ? 'Volume bars confirmed' : 'Volume bars not detected');
    setStatus('chart-qa', qa.qualityPass ? 'done' : 'warn', qa.qualityPass ? 'pass' : 'issues');
    const issueHtml = qa.issues && qa.issues.length ? `<div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:4px;">${qa.issues.map(i => `<span class="ac-signal sig-bear">${escapeHtml(i)}</span>`).join('')}</div>` : '';
    setBody('chart-qa', `<div class="ac-verdict">${escapeHtml(qa.verdict||'')}</div><div class="ac-detail">${qa.candleType} · ~${qa.candleCount} candles · Volume: ${qa.volumeVisible?'yes':'no'}</div>${issueHtml}`);
  } catch (e) { results['chart-qa'] = null; tickProgress(); setStatus('chart-qa','warn','error'); setBody('chart-qa','<div class="ac-detail">QA error.</div>'); }

  // 2. Chart-reading agents (parallel)
  const chartAgents = [
    { id: 'trend', system: `You are the Trend Analyst. ${assetCtx} ${mCtx}\nAnalyze price structure.\nReturn ONLY JSON: {"verdict":"one sentence","detail":"2 sentences","signal":"Bullish"|"Bearish"|"Sideways","strength":"Strong"|"Moderate"|"Weak"}` },
    { id: 'momentum', system: `You are the Momentum Desk. ${assetCtx} ${mCtx}\nAssess candle velocity, wicks, oscillators.\nReturn ONLY JSON: {"verdict":"one sentence","detail":"2 sentences","signal":"Bullish"|"Bearish"|"Neutral","divergence":true|false,"divergenceNote":"string or null"}` },
    { id: 'sr', system: `You are the S/R Mapper. ${assetCtx} ${mCtx}\nIdentify key levels and zones.\nReturn ONLY JSON: {"verdict":"one sentence","detail":"2 sentences","signal":"Near resistance"|"Near support"|"In no-man's land","levels":["up to 3"]}` },
    { id: 'risk', system: `You are the Risk Manager. ${assetCtx} ${mCtx}\nEvaluate SL placement and R:R.\nReturn ONLY JSON: {"verdict":"one sentence","detail":"2 sentences","signal":"Favorable R:R"|"Poor R:R"|"Too risky","stopZone":"area","rr":"ratio","flags":["warnings"]}` },
    { id: 'pattern', system: `You are the Pattern Recognition specialist. ${assetCtx} ${mCtx}\nIdentify chart patterns.\nReturn ONLY JSON: {"verdict":"pattern or 'none'","detail":"2 sentences","signal":"Bullish"|"Bearish"|"Neutral","pattern":"name or null","completion":"Complete"|"Forming"|"None"}` },
    { id: 'volume', system: `You are the Volume Specialist. ${assetCtx} ${mCtx}\nAnalyze volume bars.\nReturn ONLY JSON: {"verdict":"one sentence","detail":"2 sentences","signal":"Confirming bullish"|"Confirming bearish"|"Diverging"|"Unclear","climax":true|false,"dryUp":true|false}` }
  ];

  await Promise.all(chartAgents.map(async agent => {
    setStatus(agent.id, 'run', 'analyzing');
    setBody(agent.id, '<div class="ac-detail pulse">Reading chart...</div>');
    try {
      const res = await callAgent(agent.system, true, false);
      results[agent.id] = res; tickProgress();
      let extra = '';
      if (agent.id === 'pattern' && res.pattern) extra = `<div class="ac-detail" style="margin-top:4px;">${escapeHtml(res.pattern)} · ${res.completion||''}</div>`;
      if (agent.id === 'volume') { const t=[]; if(res.climax) t.push('<span class="ac-signal sig-bear">Climax</span>'); if(res.dryUp) t.push('<span class="ac-signal sig-bull">Dry-up</span>'); if(t.length) extra = `<div style="display:flex;gap:4px;margin-top:4px;">${t.join('')}</div>`; }
      if (agent.id === 'risk' && res.flags && res.flags.length) extra = `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;">${res.flags.map(f=>`<span class="ac-signal sig-bear">${escapeHtml(f)}</span>`).join('')}</div>`;
      const st = res.signal && (res.signal.toLowerCase().includes('bear')||res.signal.toLowerCase().includes('risk-off')) ? 'red' : res.signal && (res.signal.toLowerCase().includes('bull')||res.signal.toLowerCase().includes('long')) ? 'done' : 'warn';
      setStatus(agent.id, st, 'done');
      setBody(agent.id, `<div class="ac-verdict">${escapeHtml(res.verdict||'')}</div><div class="ac-detail">${escapeHtml(res.detail||'')}</div>${sigBadge(res.signal)}${extra}`);
    } catch (e) { results[agent.id] = null; tickProgress(); setStatus(agent.id,'warn','error'); setBody(agent.id,'<div class="ac-detail">Parse error.</div>'); }
  }));

  // 3. Macro + News + Calendar (web search)
  setStatus('macro', 'run', 'searching web');
  setBody('macro', '<div class="ac-detail pulse">Searching live news and economic calendar...</div>');
  try {
    const todayStr = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const macroRes = await callAgent(`You are the Macro + News + Economic Calendar Agent. ${assetCtx} Today is ${todayStr}. You have web search — USE IT.\n\nSTEP 1: Search for current price/news on "${symbol}" if no live data was provided: ${mCtx}\nSTEP 2: Search "${assetClass} market news today" for relevant headlines.\nSTEP 3: Search "economic calendar high impact events today" for FOMC, CPI, NFP, earnings, or central bank events relevant to ${assetClass}.\nSTEP 4: Synthesize. ${nCtx}\n\nReturn ONLY JSON:\n{"verdict":"one sentence macro read","detail":"2 sentences","signal":"Risk-on"|"Risk-off"|"Uncertain","sentiment":"Greed"|"Fear"|"Neutral","highImpactEventToday":true|false,"eventDetails":"describe event or none","nextEventIn":"hours or N/A","newsHeadlines":["top 3"],"bullishHeadlines":0,"bearishHeadlines":0,"currentPriceFound":"price if searched, else null"}`, false, true);
    results['macro'] = macroRes; tickProgress();

    const noRisk = !macroRes.highImpactEventToday || (macroRes.nextEventIn && parseFloat(macroRes.nextEventIn) > 1);
    setCheckAuto('news', noRisk, macroRes.highImpactEventToday ? `⚠ ${macroRes.eventDetails||'High-impact event today'}` : 'No high-impact events found');

    const econList = document.getElementById('econ-list');
    document.getElementById('econ-status').textContent = 'web-searched · ' + new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
    econList.innerHTML = macroRes.highImpactEventToday
      ? `<div class="econ-item"><span class="ei-badge ei-high">HIGH</span><span style="flex:1;">${escapeHtml(macroRes.eventDetails||'High impact event')}</span><span style="color:var(--text-secondary);">${escapeHtml(macroRes.nextEventIn||'today')}</span></div>`
      : `<div class="econ-item" style="color:var(--text-secondary);">No high-impact events found — calendar clear</div>`;

    if (macroRes.newsHeadlines && macroRes.newsHeadlines.length && liveNews.length === 0) {
      document.getElementById('news-list').innerHTML = macroRes.newsHeadlines.map(h => `<div class="news-item"><div class="ns-dot ns-neut"></div><div style="flex:1;"><div class="news-text">${escapeHtml(h)}</div><span class="ns-tag ns-u">web search</span></div></div>`).join('');
      document.getElementById('news-src').textContent = 'Web search (live)';
    }
    const st = macroRes.signal === 'Risk-on' ? 'done' : macroRes.signal === 'Risk-off' ? 'red' : 'warn';
    setStatus('macro', st, 'done');
    setBody('macro', `<div class="ac-verdict">${escapeHtml(macroRes.verdict||'')}</div><div class="ac-detail">${escapeHtml(macroRes.detail||'')}</div>${sigBadge(macroRes.signal)}<div class="ac-detail" style="margin-top:4px;">Event risk: ${macroRes.highImpactEventToday?'⚠ HIGH':'✓ clear'} · Sentiment: ${macroRes.sentiment||'—'}</div>`);
  } catch (e) { results['macro'] = null; tickProgress(); setStatus('macro','warn','error'); setBody('macro','<div class="ac-detail">Web search failed.</div>'); }

  // 4. Head of Trading — final synthesis with journal memory
  setStatus('exec', 'run', 'deliberating');
  setBody('exec', '<div class="ac-detail pulse">Applying journal memory and synthesizing all agents...</div>');
  try {
    const execRes = await callAgent(`You are the Head of Trading at a top-tier multi-asset hedge fund. ${assetCtx}\n\n${mCtx}\n\n${memCtx}\n\nAgent reports:\n${JSON.stringify(results,null,2)}\n\nRULES:\n- Only LONG or SHORT at ${confThreshold}%+ confidence\n- Sideways/conflicting signals = NO TRADE\n- High-impact economic event within 1hr = NO TRADE\n- Small account — survival above all\n- Scalp mindset for the given timeframe\n- Adjust confidence based on trader's historical performance\n- Include memoryInsight about what journal history suggests\n\nReturn ONLY JSON:\n{"direction":"LONG"|"SHORT"|"NO TRADE","entry":"price or condition","stopLoss":"level","takeProfit":"level","rr":"e.g. 1:2","confidence":0-100,"thesis":"2-3 sentences","keyRisk":"biggest risk","newsImpact":"Positive"|"Negative"|"Neutral","memoryInsight":"one sentence","consensus":{"bullish":0-9,"bearish":0-9,"neutral":0-9}}`, true, false);

    results['exec'] = execRes;
    const dir = (execRes.direction || 'NO TRADE').toUpperCase();
    const conf = parseInt(execRes.confidence) || 0;

    if ((dir === 'LONG' || dir === 'SHORT') && conf < confThreshold) {
      const bl = document.getElementById('threshold-block');
      bl.style.display = 'block';
      bl.innerHTML = `🚫 <strong>Trade blocked by confidence filter.</strong> Desk called ${dir} at ${conf}% — below your ${confThreshold}% threshold. ${escapeHtml(execRes.memoryInsight||'')}`;
      setStatus('exec', 'warn', 'blocked');
      setBody('exec', `<div class="ac-verdict">Wanted ${dir} at ${conf}% — blocked by ${confThreshold}% threshold</div><div class="ac-detail">${escapeHtml(execRes.thesis||'')}</div>`);
      saveToJournal({ ...execRes, direction: 'NO TRADE (filtered)', conf, blocked: true, pair: symbol });
    } else {
      const est = dir === 'LONG' ? 'done' : dir === 'SHORT' ? 'red' : 'warn';
      setStatus('exec', est, dir);
      setBody('exec', `<div class="ac-verdict">${escapeHtml(execRes.thesis||'')}</div>${execRes.memoryInsight ? `<div class="ac-detail" style="margin-top:4px;color:#B0A8F0;">🧠 ${escapeHtml(execRes.memoryInsight)}</div>` : ''}`);
      renderVerdict(execRes, dir);
      saveToJournal({ ...execRes, direction: dir, conf, blocked: false, pair: symbol });
    }
    renderMemoryBox();
  } catch (e) { setStatus('exec','warn','error'); setBody('exec','<div class="ac-detail">Verdict synthesis failed: ' + escapeHtml(e.message||'') + '</div>'); }

  document.getElementById('run-btn').disabled = false;
  document.getElementById('progress-row').style.display = 'none';
}

// ---------- Verdict rendering ----------
function renderVerdict(v, dir) {
  const panel = document.getElementById('verdict-panel'); panel.style.display = 'block';
  const conf = parseInt(v.confidence) || 0;
  const cc = conf >= 75 ? '#5FD9AE' : conf >= 55 ? '#F0B95C' : '#F08886';
  const dc = dir === 'LONG' ? 'dir-long' : dir === 'SHORT' ? 'dir-short' : 'dir-no';
  const cons = v.consensus || { bullish:0, bearish:0, neutral:0 };
  let segs = '';
  for (let i=0;i<(cons.bullish||0);i++) segs += '<div class="cb-seg cb-bull"></div>';
  for (let i=0;i<(cons.bearish||0);i++) segs += '<div class="cb-seg cb-bear"></div>';
  for (let i=0;i<(cons.neutral||0);i++) segs += '<div class="cb-seg cb-neut"></div>';
  const ni = v.newsImpact ? `<div style="font-size:11px;margin-bottom:10px;color:var(--text-secondary);">News impact: <strong style="color:${v.newsImpact==='Positive'?'#5FD9AE':v.newsImpact==='Negative'?'#F08886':'var(--text-primary)'};">${escapeHtml(v.newsImpact)}</strong></div>` : '';
  const mi = v.memoryInsight ? `<div class="memory-insight">🧠 ${escapeHtml(v.memoryInsight)}</div>` : '';
  const rk = v.keyRisk ? `<div class="risk-box">⚠ ${escapeHtml(v.keyRisk)}</div>` : '';

  if (dir === 'NO TRADE') {
    panel.innerHTML = `<div class="vp-head"><span class="vp-label">Head of Trading · final ruling</span><span class="vp-dir dir-no">NO TRADE</span></div>
    <div class="vp-body"><div class="consensus-bar">${segs}</div>
    <div class="cb-legend"><div class="cb-leg-item"><div class="cb-dot" style="background:#1D9E75"></div>${cons.bullish||0} bull</div><div class="cb-leg-item"><div class="cb-dot" style="background:#E24B4A"></div>${cons.bearish||0} bear</div><div class="cb-leg-item"><div class="cb-dot" style="background:var(--border-light)"></div>${cons.neutral||0} neut</div></div>
    ${ni}${mi}
    <div class="no-trade-wall"><div class="nt-icon">🚫</div><div class="nt-big">No trade authorized</div><div class="nt-small">${escapeHtml(v.thesis||'')}</div></div>
    ${rk}<button class="reset-btn" id="reset-btn-1">↩ Upload a new chart</button></div>`;
  } else {
    panel.innerHTML = `<div class="vp-head"><span class="vp-label">Head of Trading · final ruling</span><span class="vp-dir ${dc}">${dir}</span></div>
    <div class="vp-body"><div class="consensus-bar">${segs}</div>
    <div class="cb-legend"><div class="cb-leg-item"><div class="cb-dot" style="background:#1D9E75"></div>${cons.bullish||0} bull</div><div class="cb-leg-item"><div class="cb-dot" style="background:#E24B4A"></div>${cons.bearish||0} bear</div><div class="cb-leg-item"><div class="cb-dot" style="background:var(--border-light)"></div>${cons.neutral||0} neut</div></div>
    ${ni}
    <div class="trade-row"><div class="ts"><div class="ts-l">Entry</div><div class="ts-v entry">${escapeHtml(v.entry||'—')}</div></div><div class="ts"><div class="ts-l">Stop</div><div class="ts-v sl">${escapeHtml(v.stopLoss||'—')}</div></div><div class="ts"><div class="ts-l">Target</div><div class="ts-v tp">${escapeHtml(v.takeProfit||'—')}</div></div><div class="ts"><div class="ts-l">R:R</div><div class="ts-v">${escapeHtml(v.rr||'—')}</div></div></div>
    <div class="conf-wrap"><div class="conf-row-v"><span>Confidence</span><strong style="color:${cc}">${conf}%</strong></div><div class="bar-bg"><div class="bar-fill-verdict" id="conf-bar" style="background:${cc}"></div></div></div>
    <div class="thesis-box">${escapeHtml(v.thesis||'')}</div>${mi}${rk}
    <button class="reset-btn" id="reset-btn-1">↩ Upload a new chart</button></div>`;
    setTimeout(() => { const b = document.getElementById('conf-bar'); if (b) b.style.width = conf + '%'; }, 150);
  }
  document.getElementById('reset-btn-1').addEventListener('click', newAnalysis);
}

function newAnalysis() {
  clearFile(); doneCount = 0;
  document.getElementById('verdict-panel').style.display = 'none';
  document.getElementById('threshold-block').style.display = 'none';
  document.getElementById('progress-row').style.display = 'none';
  ['chart-qa','trend','momentum','sr','risk','pattern','volume','macro','exec'].forEach(id => {
    setStatus(id, 'idle', 'idle');
    const def = id === 'exec' ? 'Waits for all agents + journal learning...' : id === 'macro' ? 'Will web-search live events...' : 'Awaiting chart...';
    setBody(id, `<div class="ac-detail muted">${def}</div>`);
  });
  setCheckAuto('bars', false, 'Upload chart to auto-verify');
  setCheckAuto('candles', false, 'Upload chart to auto-detect');
  setCheckAuto('volume', false, 'Upload chart to auto-check');
  document.getElementById('cs-news').textContent = 'Macro agent will scan economic calendar automatically';
}

// ---------- Journal persistence ----------
function saveToJournal(v) {
  journal.unshift({
    id: Date.now(), assetClass, pair: v.pair, direction: v.direction,
    entry: v.entry||'—', sl: v.stopLoss||'—', tp: v.takeProfit||'—', rr: v.rr||'—',
    confidence: v.conf || parseInt(v.confidence) || 0, thesis: v.thesis||'', keyRisk: v.keyRisk||'',
    newsImpact: v.newsImpact||'', memoryInsight: v.memoryInsight||'',
    date: new Date().toLocaleDateString(), time: new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' }),
    outcome: 'pending', blocked: v.blocked || false
  });
  try { localStorage.setItem('analyst_desk_journal', JSON.stringify(journal)); } catch (e) {}
}

function loadJournal() { try { const s = localStorage.getItem('analyst_desk_journal'); if (s) journal = JSON.parse(s); } catch (e) { journal = []; } }

function clearJournal() {
  if (!confirm('Clear all journal entries? This cannot be undone.')) return;
  journal = [];
  try { localStorage.removeItem('analyst_desk_journal'); } catch (e) {}
  renderJournal(); renderMemoryBox();
}

function filterJournal(mode, btn) { filterMode = mode; document.querySelectorAll('.jf-btn').forEach(b => b.classList.remove('active')); btn.classList.add('active'); renderJournal(); }

function setOutcome(id, o) {
  const e = journal.find(j => j.id === id);
  if (e) { e.outcome = o; try { localStorage.setItem('analyst_desk_journal', JSON.stringify(journal)); } catch (err) {} renderJournal(); renderMemoryBox(); }
}
window.setOutcome = setOutcome; // exposed for inline onclick in dynamically rendered HTML

function renderJournal() {
  const wins = journal.filter(e => e.outcome === 'win').length;
  const losses = journal.filter(e => e.outcome === 'loss').length;
  const trades = journal.filter(e => e.outcome === 'win' || e.outcome === 'loss').length;
  const wr = trades ? Math.round((wins/trades)*100) : 0;
  document.getElementById('journal-stats').innerHTML = `
    <div class="jstat"><div class="jstat-l">Analyses</div><div class="jstat-v">${journal.length}</div></div>
    <div class="jstat"><div class="jstat-l">Win rate</div><div class="jstat-v" style="color:${wr>=50?'#5FD9AE':'#F08886'}">${wr}%</div></div>
    <div class="jstat"><div class="jstat-l">W / L</div><div class="jstat-v">${wins} / ${losses}</div></div>
    <div class="jstat"><div class="jstat-l">Pending</div><div class="jstat-v">${journal.filter(e=>e.outcome==='pending').length}</div></div>`;

  let filtered = journal;
  if (filterMode === 'win') filtered = journal.filter(e => e.outcome === 'win');
  else if (filterMode === 'loss') filtered = journal.filter(e => e.outcome === 'loss');
  else if (['crypto','stocks','forex','futures'].includes(filterMode)) filtered = journal.filter(e => e.assetClass === filterMode);
  else if (filterMode !== 'all') filtered = journal.filter(e => e.direction === filterMode || e.direction.includes(filterMode));

  const list = document.getElementById('journal-list');
  if (!filtered.length) { list.innerHTML = '<div class="journal-empty">📓 No entries yet. Run an analysis to start logging.</div>'; return; }

  const dc = d => d === 'LONG' ? 'dir-long' : d === 'SHORT' ? 'dir-short' : 'dir-no';
  const cc = c => `cls-${c}`;
  list.innerHTML = filtered.map(e => `<div class="jentry">
    <div class="je-top"><div class="je-meta"><span class="je-pair">${escapeHtml(e.pair)}</span><span class="je-class ${cc(e.assetClass)}">${e.assetClass}</span><span class="je-dir ${dc(e.direction)}">${e.direction}</span>${e.blocked?'<span class="je-class" style="background:rgba(240,185,92,.2);color:#F0B95C;">filtered</span>':''}</div><span class="je-date">${e.date} · ${e.time}</span></div>
    <div class="je-mid"><div class="je-cell">Entry<span>${escapeHtml(e.entry)}</span></div><div class="je-cell">Stop<span style="color:#F08886;">${escapeHtml(e.sl)}</span></div><div class="je-cell">Target<span style="color:#7CB3E8;">${escapeHtml(e.tp)}</span></div><div class="je-cell">R:R<span>${escapeHtml(e.rr)}</span></div></div>
    <div class="je-bottom"><span class="je-conf">Conf: <strong>${e.confidence}%</strong>${e.newsImpact?' · News: '+escapeHtml(e.newsImpact):''}</span><div class="je-outcome"><button class="outcome-btn ${e.outcome==='win'?'win':''}" onclick="setOutcome(${e.id},'win')">Win</button><button class="outcome-btn ${e.outcome==='loss'?'loss':''}" onclick="setOutcome(${e.id},'loss')">Loss</button><button class="outcome-btn" onclick="setOutcome(${e.id},'skip')">Skip</button></div></div>
    ${e.memoryInsight?`<div class="je-extra">🧠 ${escapeHtml(e.memoryInsight)}</div>`:''}
    ${e.keyRisk?`<div class="je-extra">⚠ ${escapeHtml(e.keyRisk)}</div>`:''}
  </div>`).join('');
}
