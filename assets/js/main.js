/* ==========================================================================
   AURUM — Shared behavior (wallet, nav, starfield, animations)
   ========================================================================== */

/* ---------- Web3 wallet connect ----------
   Central wallet state (window.AurumWallet). Every wallet-related UI element
   (navbar button, hero/CTA buttons, mobile-menu entry) is painted from this one
   place, and other modules (blockchain page, dashboard...) listen for the
   'aurum:wallet' event instead of talking to MetaMask separately. */
function initWallet(){
  const walletBtn = document.getElementById('walletBtn');
  if(!walletBtn) return;

  const wallet = { address:null, provider:null };
  window.AurumWallet = wallet;

  const tr = key => (window.AurumUI ? AurumUI.t(key) : ((typeof translations !== 'undefined' && translations[currentLang] && translations[currentLang][key]) || key));
  const short = a => a.slice(0,6) + '…' + a.slice(-4);

  function paint(){
    const L = document.getElementById('walletLabel');
    const mobile = document.getElementById('walletBtnMobile');
    const mLabel = mobile && mobile.querySelector('span:last-child');
    const heroBtns = document.querySelectorAll('.btn-wallet-hero');
    if(wallet.address){
      const s = short(wallet.address);
      if(L) L.textContent = s;
      walletBtn.classList.add('connected');
      if(mLabel) mLabel.textContent = s;
      if(mobile) mobile.classList.add('connected');
      heroBtns.forEach(b => { b.textContent = s; });
    } else {
      if(L) L.textContent = tr('wallet_connect');
      walletBtn.classList.remove('connected');
      if(mLabel) mLabel.textContent = tr('wallet_connect');
      if(mobile) mobile.classList.remove('connected');
      heroBtns.forEach(b => { b.textContent = tr(b.getAttribute('data-i18n') || 'wallet_connect'); });
    }
  }
  function announce(){
    document.dispatchEvent(new CustomEvent('aurum:wallet', { detail:{ address: wallet.address, provider: wallet.provider } }));
  }
  function setAccount(addr, provider){
    wallet.address = addr; wallet.provider = provider || wallet.provider;
    paint(); announce();
  }
  function flash(text){
    const L = document.getElementById('walletLabel');
    if(L) L.textContent = text;
    setTimeout(paint, 2200);
  }
  function makeProvider(){ return new ethers.providers.Web3Provider(window.ethereum, 'any'); }

  async function connect(){
    if(typeof window.ethereum === 'undefined'){ flash(tr('wallet_install')); return false; }
    try{
      const provider = makeProvider();
      const accounts = await provider.send('eth_requestAccounts', []);
      setAccount(accounts[0], provider);
      try{ localStorage.setItem('aurum_wallet', '1'); }catch(e){}
      return true;
    }catch(err){ console.warn('Wallet connection cancelled', err); return false; }
  }
  function disconnect(){
    wallet.address = null; wallet.provider = null;
    try{ localStorage.removeItem('aurum_wallet'); }catch(e){}
    paint(); announce();
  }
  wallet.connect = connect;
  wallet.disconnect = disconnect;

  walletBtn.addEventListener('click', connect);

  // keep the label correct after a language switch (applyLanguage overwrites it)
  document.addEventListener('aurum:languagechange', paint);

  // restore a previous session silently (eth_accounts never opens a popup)
  if(typeof window.ethereum !== 'undefined'){
    let remembered = false; try{ remembered = localStorage.getItem('aurum_wallet') === '1'; }catch(e){}
    if(remembered){
      window.ethereum.request({ method:'eth_accounts' }).then(accs => {
        if(accs && accs.length) setAccount(accs[0], makeProvider());
      }).catch(()=>{});
    }
    if(window.ethereum.on){
      window.ethereum.on('accountsChanged', accs => { (accs && accs.length) ? setAccount(accs[0], wallet.provider || makeProvider()) : disconnect(); });
      window.ethereum.on('chainChanged', () => { if(wallet.address) announce(); });
    }
  }
}

/* ---------- mobile menu ---------- */
function initMobileMenu(){
  const toggle = document.getElementById('menuToggle');
  if(!toggle) return;
  const nav = document.querySelector('.nav-links');

  // one class drives the panel; CSS in style.css does the layout
  function setMenu(open){
    nav.classList.toggle('open', open);
    toggle.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  function closeMenu(){ setMenu(false); }
  toggle.setAttribute('aria-expanded', 'false');
  toggle.addEventListener('click', ()=> setMenu(!nav.classList.contains('open')));
  document.addEventListener('click', e=>{
    if(nav.classList.contains('open') && !nav.contains(e.target) && !toggle.contains(e.target)) closeMenu();
  });
  document.addEventListener('keydown', e=>{
    if(e.key === 'Escape' && nav.classList.contains('open')){ closeMenu(); toggle.focus(); }
  });
  nav.addEventListener('click', e=>{
    const link = e.target.closest('a');
    if(link && link.parentElement.id !== 'navMore') closeMenu();
  });
  window.addEventListener('resize', ()=>{ if(window.innerWidth > 992) closeMenu(); });

  // mobile wallet link reuses the exact same connect flow as the real
  // #walletBtn in the top bar; the label is painted centrally by initWallet()
  const walletMobile = document.getElementById('walletBtnMobile');
  if(walletMobile){
    walletMobile.addEventListener('click', (e)=>{
      e.preventDefault();
      const realBtn = document.getElementById('walletBtn');
      if(realBtn) realBtn.click();
      closeMenu();
    });
  }
}

/* ---------- nav "More" dropdown (keeps navbar from overcrowding) ---------- */
function initNavMore(){
  const more = document.getElementById('navMore');
  if(!more) return;
  const link = more.querySelector('a');
  link.addEventListener('click', (e)=>{
    e.preventDefault();
    more.classList.toggle('open');
  });
  document.addEventListener('click', (e)=>{
    if(!more.contains(e.target)) more.classList.remove('open');
  });
}

/* ---------- starfield background ---------- */
function initStarfield(){
  const canvas = document.getElementById('bg-stars');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  let stars = [];
  function resize(){
    canvas.width = window.innerWidth;
    canvas.height = document.body.scrollHeight;
    stars = Array.from({length: Math.floor(canvas.width/8)}, ()=>({
      x: Math.random()*canvas.width, y: Math.random()*canvas.height,
      r: Math.random()*1.3+0.2, a: Math.random()*0.6+0.15, s: Math.random()*0.015
    }));
  }
  function draw(){
    ctx.clearRect(0,0,canvas.width,canvas.height);
    stars.forEach(st=>{
      st.a += st.s;
      const alpha = (Math.sin(st.a)+1)/2*0.7+0.15;
      ctx.beginPath();
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.arc(st.x, st.y, st.r, 0, Math.PI*2);
      ctx.fill();
    });
    requestAnimationFrame(draw);
  }
  window.addEventListener('resize', resize);
  resize(); draw();
}

/* ---------- Three.js blockchain "node network" globe (signature visual) ---------- */
function initGlobe(canvasId){
  const canvas = document.getElementById(canvasId || 'globe-canvas');
  if(!canvas || typeof THREE === 'undefined') return;
  const width = canvas.clientWidth || 600, height = canvas.clientHeight || 640;

  const renderer = new THREE.WebGLRenderer({ canvas, alpha:true, antialias:true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, width/height, 0.1, 100);
  camera.position.z = 6.2;

  const group = new THREE.Group();
  scene.add(group);

  const geo = new THREE.IcosahedronGeometry(2.3, 1);
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x00D4FF, wireframe:true, transparent:true, opacity:0.35 });
  const wireMesh = new THREE.Mesh(geo, wireMat);
  group.add(wireMesh);

  const positions = geo.attributes.position;
  const nodeGeo = new THREE.SphereGeometry(0.035, 8, 8);
  const nodeMat = new THREE.MeshBasicMaterial({ color: 0xFFD700 });
  const seen = new Set();
  for(let i=0;i<positions.count;i+=3){
    const key = `${positions.getX(i).toFixed(2)}_${positions.getY(i).toFixed(2)}_${positions.getZ(i).toFixed(2)}`;
    if(seen.has(key)) continue;
    seen.add(key);
    const node = new THREE.Mesh(nodeGeo, nodeMat);
    node.position.set(positions.getX(i), positions.getY(i), positions.getZ(i));
    group.add(node);
  }

  function animate(){
    group.rotation.y += 0.0022;
    group.rotation.x += 0.0008;
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }
  animate();

  window.addEventListener('resize', ()=>{
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if(!w || !h) return;
    camera.aspect = w/h; camera.updateProjectionMatrix();
    renderer.setSize(w,h);
  });
}

/* ---------- lightweight motion (CSS transitions via the Web Animations API) ----------
   fill:'backwards' only applies the start state during the delay, so content is
   never left hidden if a script or observer fails. */
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function enter(el, from, delay = 0, duration = 600){
  if(reducedMotion() || !el.animate) return;
  el.animate([Object.assign({ opacity:0 }, from), { opacity:getComputedStyle(el).opacity, transform:'none' }],
    { duration, delay, easing:'cubic-bezier(.22,.61,.36,1)', fill:'backwards' });
}
function onView(el, fn){
  if(!('IntersectionObserver' in window)){ fn(); return; }
  const io = new IntersectionObserver(entries => {
    if(entries.some(e => e.isIntersecting)){ io.disconnect(); fn(); }
  }, { rootMargin:'0px 0px -8% 0px' });
  io.observe(el);
}
function countUp(el, to, format, duration){
  if(reducedMotion()){ el.textContent = format(to); return; }
  const start = performance.now();
  (function step(now){
    const k = Math.min(1, Math.max(0, (now - start) / duration));
    el.textContent = format(to * (1 - Math.pow(1 - k, 2)));
    if(k < 1) requestAnimationFrame(step);
  })(start);
}

/* ---------- animated stat counters ---------- */
function initCounters(){
  document.querySelectorAll('[data-count]').forEach(el=>{
    const target = parseFloat(el.getAttribute('data-count'));
    const explicit = el.hasAttribute('data-prefix');
    const prefix = explicit ? el.getAttribute('data-prefix') : (el.textContent.match(/^[^\d]+/) || [''])[0];
    const suffix = explicit ? '' : (el.textContent.match(/[^\d.]+$/) || [''])[0];
    const decimals = el.hasAttribute('data-decimals') ? parseInt(el.getAttribute('data-decimals'), 10) : (target % 1 !== 0 ? 1 : 0);
    const format = v => prefix + (explicit
      ? v.toLocaleString(undefined,{minimumFractionDigits:decimals, maximumFractionDigits:decimals})
      : v.toFixed(decimals)) + suffix;
    onView(el, ()=> countUp(el, target, format, 1600));
  });
}

/* ---------- programmatic counter (used by API-driven numbers) ----------
   initCounters() above handles static [data-count] markup. Numbers that arrive
   from the API after page load call this instead:
       AurumCounters.run(el, { value, prefix, suffix, decimals })           */
window.AurumCounters = {
  run(el, o){
    const decimals = o.decimals || 0, prefix = o.prefix || '', suffix = o.suffix || '';
    const fmt = v => prefix + (window.AurumUI
      ? AurumUI.fmt.number(v, { minimumFractionDigits:decimals, maximumFractionDigits:decimals })
      : v.toFixed(decimals)) + suffix;
    countUp(el, o.value, fmt, 1400);
  }
};

/* ---------- generic entrance + scroll reveal animations ---------- */
function initAnimations(){
  const all = sel => Array.from(document.querySelectorAll(sel));
  if(document.querySelector('.hero')){
    initKineticHero(true);
    [['.badge',0],['.hero p.subtitle',150],['.hero-ctas a, .hero-ctas button',300],['.hero-stats .stat',450]]
      .forEach(([sel,d]) => all(sel).forEach((el,i) => enter(el, { transform:'translateY(18px)' }, d + i*90)));
    all('.hero-visual .mockup-panel, .hero-visual img').forEach(el => enter(el, { transform:'scale(.93)' }, 350, 800));
    all('.float-badge').forEach((el,i) => enter(el, { transform:'scale(.7)' }, 800 + i*120, 450));
  }
  all('.page-header .breadcrumb, .page-header .eyebrow, .page-header h1, .page-header p')
    .forEach((el,i) => enter(el, { transform:'translateY(22px)' }, i*100));

  const reveal = (el, from, delay) => {
    if(reducedMotion() || el.getBoundingClientRect().top < window.innerHeight){ enter(el, from, delay, 700); return; }
    onView(el, ()=> enter(el, from, delay, 700));
  };
  all('.feature-card, .step-card, .stat-box').forEach((el,i) => reveal(el, { transform:'translateY(32px)' }, (i%4)*60));
  all('.split').forEach(sp => {
    const dir = sp.classList.contains('reverse') ? 1 : -1;
    [['.split-media',dir],['.split-copy',-dir]].forEach(([sel,d]) => {
      const el = sp.querySelector(sel); if(el) reveal(el, { transform:`translateX(${d*28}px)` }, 0);
    });
  });
  all('.cta-section').forEach(el => reveal(el, { transform:'translateY(30px)' }, 0));

  initCounters();
}

/* ---------- FAQ accordion (shared across any page using .faq-item) ---------- */
function initFAQ(){
  document.querySelectorAll('.faq-q').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const item = btn.closest('.faq-item');
      const wasOpen = item.classList.contains('open');
      document.querySelectorAll('.faq-item.open').forEach(i=> i.classList.remove('open'));
      if(!wasOpen) item.classList.add('open');
    });
  });
}

/* ---------- kinetic typography (hero headline) ----------
   Splits hero h1 lines into word-level spans and reveals them with a
   staggered slide-up. Deliberately word-level, not letter-level: splitting
   Arabic or Devanagari text into individual characters would break their
   letter-joining/conjunct shaping. Re-runs after every language switch
   since translated text replaces the element's content each time.

   Timing note: the very first call (fired via the initial applyLanguage()
   on DOMContentLoaded) only wraps the words and leaves them visible —
   it does NOT animate yet, because the rest of the hero entrance
   (badge/subtitle/ctas) is timed off window 'load' via initAnimations().
   initAnimations() calls this again with forceAnimate=true so the headline
   animates in sync with everything else on first load. Every language
   switch AFTER that first real entrance re-wraps AND re-animates normally. */
let heroKineticAnimatedOnce = false;

function wrapWordsForKinetic(el){
  const text = el.textContent.trim();
  const words = text.split(/\s+/).filter(Boolean);
  el.innerHTML = words
    .map(w => `<span class="kinetic-word"><span class="kinetic-word-inner">${w}</span></span>`)
    .join(' ');
}

function initKineticHero(forceAnimate){
  const lines = document.querySelectorAll('.hero h1 .line1, .hero h1 .line2');
  if(!lines.length) return;
  lines.forEach(wrapWordsForKinetic);
  // the first pass (initial translation) only wraps the words
  if(!heroKineticAnimatedOnce && !forceAnimate) return;
  document.querySelectorAll('.hero h1 .kinetic-word-inner')
    .forEach((el,i) => enter(el, { transform:'translateY(110%)' }, 150 + i*60, 900));
  heroKineticAnimatedOnce = true;
}

document.addEventListener('aurum:languagechange', ()=> initKineticHero(false));

document.addEventListener('DOMContentLoaded', ()=>{
  initWallet();
  initMobileMenu();
  initNavMore();
  initStarfield();
  initFAQ();
});
window.addEventListener('load', initAnimations);
