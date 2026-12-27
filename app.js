// ===== GAMES DATABASE =====
let GAMES_DB = {};
let BASE_GAMES = {};

async function loadGamesDB() {
  try {
    const resp = await fetch('games.json');
    if (!resp.ok) throw new Error('Failed to load games.json');
    BASE_GAMES = await resp.json();
  } catch (e) {
    console.warn('Could not load games.json:', e.message);
    BASE_GAMES = {};
  }
  const saved = JSON.parse(localStorage.getItem('kv_games') || '{}');
  GAMES_DB = { ...BASE_GAMES };
  Object.keys(saved).forEach(id => {
    if (saved[id] === null) delete GAMES_DB[id];
    else GAMES_DB[id] = saved[id];
  });
  Object.keys(GAMES_DB).forEach(id => {
    if (GAMES_DB[id]) GAMES_DB[id] = { ...GAMES_DB[id], appid: Number(id) };
  });
}

function getGame(appid) { return GAMES_DB[String(appid)] || null; }
function getAllGames() { return Object.values(GAMES_DB); }
function getGamesByGenre(genre) { return getAllGames().filter(g => g.genres && g.genres.some(rg => rg.toLowerCase() === genre.toLowerCase())); }

function searchGames(q) {
  const lower = q.toLowerCase();
  return getAllGames().filter(g =>
    g.name.toLowerCase().includes(lower) ||
    (g.developer || '').toLowerCase().includes(lower) ||
    (g.publisher || '').toLowerCase().includes(lower) ||
    (g.tags || []).some(t => t.toLowerCase().includes(lower)) ||
    (g.genres || []).some(t => t.toLowerCase().includes(lower))
  );
}

function getSimilarGames(appid, limit = 6) {
  const game = getGame(appid);
  if (!game) return [];
  const similar = (game.similar || []).map(id => getGame(id)).filter(Boolean);
  if (similar.length >= limit) return similar.slice(0, limit);
  const extra = getAllGames()
    .filter(g => String(g.appid) !== String(appid) && !similar.some(s => String(s.appid) === String(g.appid)))
    .filter(g => g.genres && game.genres && g.genres.some(rg => game.genres.includes(rg)));
  return [...similar, ...extra].slice(0, limit);
}

// ===== DATA PERSISTENCE =====
function saveGameToStore(game) {
  const saved = JSON.parse(localStorage.getItem('kv_games') || '{}');
  saved[String(game.appid)] = game;
  localStorage.setItem('kv_games', JSON.stringify(saved));
  GAMES_DB[String(game.appid)] = game;
}

function deleteGameFromStore(appid) {
  const saved = JSON.parse(localStorage.getItem('kv_games') || '{}');
  saved[String(appid)] = null;
  localStorage.setItem('kv_games', JSON.stringify(saved));
  delete GAMES_DB[String(appid)];
}

// ===== IMAGES =====
function getHeaderUrl(appid) {
  return `https://cdn.akamai.steamstatic.com/steam/apps/${appid}/header.jpg`;
}

function getScreenshotUrl(appid, ssUrl) {
  if (!ssUrl) return getHeaderUrl(appid);
  return ssUrl.replace('https://shared.akamai.steamstatic.com', 'https://cdn.akamai.steamstatic.com');
}

function fallbackInitial(name) { return (name || '?')[0].toUpperCase(); }

// ===== ESCAPING =====
function esc(s) { if (!s) return ''; const d = document.createElement('div'); d.textContent = String(s); return d.innerHTML; }

// ===== YOUTUBE =====
function extractYouTubeId(url) {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/
  ];
  for (const p of patterns) { const m = url.match(p); if (m) return m[1]; }
  return null;
}

function getYouTubeThumbnail(id) { return `https://img.youtube.com/vi/${id}/hqdefault.jpg`; }

async function searchYouTube(query) {
  const apiKey = localStorage.getItem('kv_yt_api_key');
  if (!apiKey) return null;
  try {
    const resp = await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(query + ' trailer')}&type=video&maxResults=3&key=${apiKey}`);
    if (!resp.ok) throw new Error('API error');
    const data = await resp.json();
    return (data.items || []).map(item => ({
      id: item.id.videoId,
      label: item.snippet.title,
      type: 'trailer'
    }));
  } catch { return null; }
}

// ===== TOAST =====
function showToast(msg, type = 'success') {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  const icon = type === 'success'
    ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>'
    : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';
  t.innerHTML = `${icon} ${esc(msg)}`;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2500);
}

// ===== CONFETTI =====
function spawnConfetti() {
  const c = document.createElement('div');
  c.className = 'confetti-container';
  document.body.appendChild(c);
  const colors = ['#66c0f4', '#a855f7', '#22c55e', '#f59e0b', '#ef4444', '#ec4899'];
  for (let i = 0; i < 30; i++) {
    const p = document.createElement('div');
    p.className = 'confetti-particle';
    p.style.cssText = `left:${Math.random()*100}%;top:${-10-Math.random()*20}%;background:${colors[Math.floor(Math.random()*colors.length)]};animation-delay:${Math.random()*0.3}s;animation-duration:${0.7+Math.random()*0.6}s;`;
    c.appendChild(p);
  }
  setTimeout(() => c.remove(), 1500);
}

// ===== CART =====
function getCart() { return JSON.parse(localStorage.getItem('kv_cart') || '[]'); }
function saveCart(cart) { localStorage.setItem('kv_cart', JSON.stringify(cart)); updateCartBadge(); }

function addToCart(appid, game) {
  const cart = getCart();
  if (cart.some(c => String(c.appid) === String(appid))) { showToast('Already in cart', 'error'); return false; }
  cart.push({ appid: Number(appid), game: game.name, price: game.price, addedAt: Date.now() });
  saveCart(cart);
  showToast(`"${game.name}" added to cart`);
  spawnConfetti();
  return true;
}

function removeFromCart(appid) { return saveCart(getCart().filter(c => String(c.appid) !== String(appid))); }
function clearCart() { saveCart([]); }
function getCartTotal() { return getCart().reduce((sum, c) => sum + (c.price || 0), 0); }

function updateCartBadge() {
  const count = getCart().length;
  document.querySelectorAll('.cart-badge').forEach(b => {
    b.textContent = count;
    b.style.display = count > 0 ? 'flex' : 'none';
  });
}

// ===== WISHLIST =====
function getWishlist() { return new Set(JSON.parse(localStorage.getItem('kv_wishlist') || '[]')); }
function toggleWishlist(appid) {
  const w = getWishlist(); const id = String(appid);
  if (w.has(id)) { w.delete(id); showToast('Removed from wishlist'); }
  else { w.add(id); showToast('Added to wishlist'); }
  localStorage.setItem('kv_wishlist', JSON.stringify([...w]));
  return w;
}

// ===== FAVORITES =====
function getFavorites() { return new Set(JSON.parse(localStorage.getItem('kv_favorites') || '[]')); }
function toggleFavorite(gameName) {
  const f = getFavorites();
  if (f.has(gameName)) f.delete(gameName); else f.add(gameName);
  localStorage.setItem('kv_favorites', JSON.stringify([...f]));
  return f;
}

// ===== RECENTLY VIEWED =====
function getRecentlyViewed() { return JSON.parse(localStorage.getItem('kv_recent') || '[]'); }
function addRecentlyViewed(appid) {
  let recent = getRecentlyViewed().filter(r => String(r) !== String(appid));
  recent.unshift(Number(appid));
  recent = recent.slice(0, 20);
  localStorage.setItem('kv_recent', JSON.stringify(recent));
}

// ===== KEYS =====
function getKeys() { return JSON.parse(localStorage.getItem('steamKeys') || '[]'); }
function ownsKey(gameName) { return getKeys().some(k => k.game === gameName); }

// ===== CURRENCY =====
const CURRENCY_RATES = { USD: 1, EUR: 0.92, RON: 4.57 };
const CURRENCY_SYMBOLS = { USD: '$', EUR: '€', RON: 'lei' };
function getCurrency() { return localStorage.getItem('kv_currency') || 'USD'; }
function setCurrency(c) { localStorage.setItem('kv_currency', c); }
function formatPrice(price) {
  const cur = getCurrency();
  const rate = CURRENCY_RATES[cur] || 1;
  const symbol = CURRENCY_SYMBOLS[cur] || '$';
  return `${symbol}${(price * rate).toFixed(2)}`;
}

// ===== ONBOARDING =====
function hasSeenOnboarding() { return localStorage.getItem('kv_onboarded') === 'true'; }
function markOnboarded() { localStorage.setItem('kv_onboarded', 'true'); }

function showOnboarding() {
  if (hasSeenOnboarding()) return;
  const steps = [
    { sel: 'nav .logo', title: 'Welcome to KeyVault!', text: 'This is your Steam key organizer. Everything stays local — no servers, no accounts.' },
    { sel: '.genre-pill:first-child', title: 'Filter Games', text: 'Use genre pills to filter the marketplace. Click any card for full details.' },
    { sel: '.card-fav', title: 'Favorite Games', text: 'Heart your favorite games to find them quickly later.' },
    { sel: '.card-price', title: 'Buy Keys', text: 'Add games to your cart and go through the demo checkout flow.' },
  ];

  let current = 0;
  const overlay = document.createElement('div');
  overlay.className = 'tooltip-tour active';
  overlay.innerHTML = '<div class="tooltip-backdrop"></div>';
  document.body.appendChild(overlay);

  function showStep() {
    const step = steps[current];
    const target = document.querySelector(step.sel);
    if (!target || current >= steps.length) { overlay.remove(); markOnboarded(); return; }

    const rect = target.getBoundingClientRect();
    const box = document.createElement('div');
    box.className = 'tooltip-box';
    box.style.top = (rect.bottom + window.scrollY + 12) + 'px';
    box.style.left = Math.max(20, Math.min(rect.left, window.innerWidth - 370)) + 'px';
    box.innerHTML = `
      <h4>${step.title}</h4>
      <p>${step.text}</p>
      <div class="tooltip-nav">
        <span style="font-size:0.8rem;color:var(--text-muted)">${current + 1}/${steps.length}</span>
        <div style="display:flex;gap:0.5rem">
          <button class="btn btn-secondary btn-sm" onclick="this.closest('.tooltip-tour').remove();markOnboarded()">Skip</button>
          <button class="btn btn-primary btn-sm" id="tour-next-btn">${current === steps.length - 1 ? 'Done' : 'Next'}</button>
        </div>
      </div>
    `;
    overlay.querySelectorAll('.tooltip-box').forEach(b => b.remove());
    overlay.appendChild(box);

    document.getElementById('tour-next-btn').onclick = () => {
      current++;
      if (current >= steps.length) { overlay.remove(); markOnboarded(); }
      else showStep();
    };
  }
  showStep();
}

// ===== TOOLS =====
function createSkeletonCard() {
  return `<div class="card" style="pointer-events:none">
    <div class="skeleton" style="width:100%;aspect-ratio:460/215"></div>
    <div class="card-body">
      <div class="skeleton" style="height:18px;width:70%;margin-bottom:8px"></div>
      <div class="skeleton" style="height:14px;width:40%;margin-bottom:16px"></div>
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div class="skeleton" style="height:20px;width:60px"></div>
        <div class="skeleton" style="height:32px;width:80px;border-radius:8px"></div>
      </div>
    </div>
  </div>`;
}

function formatDate(dateStr) {
  if (!dateStr) return 'TBA';
  return new Date(dateStr).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function timeAgo(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr); const now = new Date();
  const days = Math.floor((now - d) / 86400000);
  if (days < 0) return `releases in ${Math.abs(days)} days`;
  if (days === 0) return 'released today';
  if (days === 1) return 'released yesterday';
  if (days < 30) return `released ${days} days ago`;
  if (days < 365) return `released ${Math.floor(days / 30)} months ago`;
  return `released ${Math.floor(days / 365)} years ago`;
}

function generateOrderNumber() {
  return 'KV-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
}

function luhnCheck(num) {
  const digits = num.replace(/\s/g, '');
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0, alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = parseInt(digits[i], 10);
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n; alt = !alt;
  }
  return sum % 10 === 0;
}

function formatCardNumber(val) {
  const digits = val.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(val) {
  const digits = val.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 2) return digits.slice(0, 2) + '/' + digits.slice(2);
  return digits;
}

// ===== SVG ICONS =====
const ICONS = {
  copy: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  trash: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
  search: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
  download: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  upload: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
  star: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  starFill: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  heart: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
  heartFill: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
  cart: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>',
  close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  filter: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>',
  play: '<svg width="48" height="48" viewBox="0 0 24 24" fill="white" stroke="none"><polygon points="5 3 19 12 5 21 5 3"/></svg>',
  share: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>',
  arrowLeft: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>',
  check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
  chevronDown: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
  cpu: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2" ry="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/></svg>',
  monitor: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
  harddrive: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="12" x2="2" y2="12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" y1="16" x2="6.01" y2="16"/><line x1="10" y1="16" x2="10.01" y2="16"/></svg>',
  globe: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
  shield: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  menu: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
  emptyBox: '<svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
  settings: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  keyboard: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><line x1="6" y1="8" x2="6.01" y2="8"/><line x1="10" y1="8" x2="10.01" y2="8"/><line x1="14" y1="8" x2="14.01" y2="8"/><line x1="18" y1="8" x2="18.01" y2="8"/><line x1="8" y1="12" x2="8.01" y2="12"/><line x1="12" y1="12" x2="12.01" y2="12"/><line x1="16" y1="12" x2="16.01" y2="12"/><line x1="7" y1="16" x2="17" y2="16"/></svg>',
};

// ===== KEYBOARD SHORTCUTS =====
document.addEventListener('keydown', e => {
  if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) return;
    const searchInput = document.querySelector('#search, .global-search');
    if (searchInput) { e.preventDefault(); searchInput.focus(); }
  }
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-overlay').forEach(m => {
      m.style.opacity = '0';
      setTimeout(() => { m.style.display = 'none'; m.style.opacity = ''; }, 200);
    });
    const drawer = document.querySelector('.cart-drawer.open');
    if (drawer) drawer.classList.remove('open');
  }
});

// ===== BACK TO TOP =====
function initBackToTop() {
  const btn = document.createElement('button');
  btn.className = 'back-to-top';
  btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="18 15 12 9 6 15"/></svg>';
  btn.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  btn.style.cssText = 'position:fixed;bottom:2rem;right:2rem;width:44px;height:44px;border-radius:50%;background:var(--bg-card);border:1px solid var(--border);color:var(--text);cursor:pointer;display:none;align-items:center;justify-content:center;z-index:90;transition:all 0.25s;box-shadow:var(--shadow)';
  document.body.appendChild(btn);
  window.addEventListener('scroll', () => { btn.style.display = window.scrollY > 400 ? 'flex' : 'none'; });
}

// ===== MOBILE NAV =====
function initMobileNav() {
  const nav = document.querySelector('nav');
  if (!nav) return;
  const links = nav.querySelector('.links');
  if (!links) return;

  const menuBtn = document.createElement('button');
  menuBtn.className = 'mobile-menu-btn';
  menuBtn.innerHTML = ICONS.menu;
  menuBtn.style.cssText = 'display:none;background:transparent;border:none;color:var(--text);cursor:pointer;padding:0.5rem';
  menuBtn.onclick = () => links.classList.toggle('mobile-open');
  nav.appendChild(menuBtn);

  const style = document.createElement('style');
  style.textContent = `@media(max-width:768px){.mobile-menu-btn{display:flex!important}nav .links{position:fixed;top:0;right:-100%;width:260px;height:100vh;background:var(--bg-main);border-left:1px solid var(--border);flex-direction:column;padding:4rem 1.5rem 2rem;gap:0.5rem;transition:right 0.3s ease;z-index:200}nav .links.mobile-open{right:0}nav .links a{padding:0.75rem 1rem;width:100%}}`;
  document.head.appendChild(style);
}

// ===== GLOBAL SEARCH =====
function initGlobalSearch() {
  const overlay = document.createElement('div');
  overlay.className = 'global-search-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.7);backdrop-filter:blur(8px);z-index:300;display:none;align-items:flex-start;justify-content:center;padding-top:15vh';
  overlay.onclick = e => { if (e.target === overlay) overlay.style.display = 'none'; };

  const box = document.createElement('div');
  box.style.cssText = 'width:90%;max-width:600px;background:var(--bg-main);border:1px solid var(--border);border-radius:var(--radius);overflow:hidden;animation:scaleIn 0.2s ease';
  box.innerHTML = `
    <div style="padding:1rem;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:0.75rem">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <input class="input" id="global-search-input" placeholder="Search games, developers..." style="border:none;background:none;padding:0;font-size:1.1rem;box-shadow:none">
      <kbd style="padding:0.2rem 0.5rem;background:var(--bg-card);border:1px solid var(--border);border-radius:4px;font-size:0.7rem;color:var(--text-muted)">ESC</kbd>
    </div>
    <div id="global-search-results" style="max-height:400px;overflow-y:auto;padding:0.5rem"></div>
  `;
  overlay.appendChild(box);
  document.body.appendChild(overlay);

  document.addEventListener('keydown', e => {
    if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
      const active = document.activeElement;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) return;
      e.preventDefault();
      overlay.style.display = 'flex';
      setTimeout(() => document.getElementById('global-search-input')?.focus(), 100);
    }
  });

  document.getElementById('global-search-input')?.addEventListener('input', e => {
    const q = e.target.value.trim();
    const results = document.getElementById('global-search-results');
    if (!q) { results.innerHTML = '<div style="padding:2rem;text-align:center;color:var(--text-muted)">Type to search...</div>'; return; }
    const games = searchGames(q).slice(0, 8);
    if (games.length === 0) { results.innerHTML = '<div style="padding:2rem;text-align:center;color:var(--text-muted)">No games found</div>'; return; }
    results.innerHTML = games.map(g => `
      <a href="game.html?id=${g.appid}" style="display:flex;align-items:center;gap:1rem;padding:0.75rem 1rem;text-decoration:none;color:var(--text);transition:background 0.15s;border-radius:var(--radius-sm);margin:0 0.25rem"
         onmouseenter="this.style.background='var(--bg-card)'" onmouseleave="this.style.background='transparent'">
        <img src="${getHeaderUrl(g.appid)}" style="width:80px;height:37px;object-fit:cover;border-radius:4px;background:var(--bg-input)" onerror="this.style.display='none'">
        <div style="flex:1;min-width:0">
          <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(g.name)}</div>
          <div style="font-size:0.8rem;color:var(--text-muted)">${esc(g.developer || '')}</div>
        </div>
        <span style="font-family:var(--font-display);font-weight:700;color:var(--accent)">${formatPrice(g.price)}</span>
      </a>
    `).join('');
  });
}

// ===== NAV HTML HELPER =====
function renderNav(activePage) {
  const cartCount = getCart().length;
  return `
    <a href="index.html" class="logo">KeyVault</a>
    <div class="links">
      <a href="steam-keys.html" ${activePage === 'keys' ? 'class="active"' : ''}>My Keys</a>
      <a href="market.html" ${activePage === 'market' ? 'class="active"' : ''}>Marketplace</a>
      <a href="admin.html" ${activePage === 'admin' ? 'class="active"' : ''}>Admin</a>
    </div>
    <div class="actions">
      <div class="currency-toggle" style="display:flex;background:var(--bg-card);border:1px solid var(--border);border-radius:var(--radius-sm);overflow:hidden">
        ${['USD', 'EUR', 'RON'].map(c => `<button class="btn-ghost" style="padding:0.35rem 0.6rem;font-size:0.75rem;border-radius:0;${getCurrency() === c ? 'color:var(--accent);background:var(--accent-glow)' : ''}" onclick="setCurrency('${c}');location.reload()">${c}</button>`).join('')}
      </div>
      <a href="checkout.html" class="btn btn-secondary" style="position:relative">
        ${ICONS.cart}
        <span class="cart-badge" style="position:absolute;top:-6px;right:-6px;width:18px;height:18px;background:var(--accent);color:var(--bg-deep);border-radius:50%;font-size:0.7rem;font-weight:700;display:${cartCount > 0 ? 'flex' : 'none'};align-items:center;justify-content:center">${cartCount}</span>
      </a>
    </div>
  `;
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', async () => {
  await loadGamesDB();
  const nav = document.querySelector('nav');
  if (nav) {
    const path = window.location.pathname;
    const active = path.includes('steam-keys') ? 'keys' : path.includes('market') ? 'market' : path.includes('admin') ? 'admin' : path.includes('checkout') ? 'checkout' : path.includes('game') ? 'game' : '';
    nav.innerHTML = renderNav(active);
  }
  initBackToTop();
  initMobileNav();
  initGlobalSearch();
  updateCartBadge();
  if (!window.location.pathname.includes('admin')) showOnboarding();
});