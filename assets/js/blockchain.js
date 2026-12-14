/* ==========================================================================
   AURUM — Blockchain page (blockchain.html)
   - Live network telemetry (stats, gas tracker, block + transaction feeds)
     comes from AurumAPI (mock by default; your backend/indexer when
     AURUM_CONFIG.api.baseUrl is set).
   - The wallet panel and network switcher are REAL: they talk to the user's
     MetaMask through ethers.js (balance, chain, token balances, switch/add chain).
   ========================================================================== */
(function(){

  const $ = (s, r) => (r || document).querySelector(s);
  const { t, fmt } = AurumUI;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
  const short = a => AurumUI.shortAddr(a);
  const st = { paused:false, stats:null, gas:null, blocks:[], txs:[], seenBlocks:new Set(), seenTxs:new Set() };

  /* ---------- networks ---------- */
  const NETWORKS = [
    { id:1,     name:'Ethereum',        symbol:'ETH', kind:'l1', color:'#627EEA', hex:'0x1' },
    { id:137,   name:'Polygon',         symbol:'POL', kind:'l1', color:'#8247E5', hex:'0x89',   rpc:'https://polygon-rpc.com',             explorer:'https://polygonscan.com',           label:'Polygon Mainnet' },
    { id:42161, name:'Arbitrum One',    symbol:'ETH', kind:'l2', color:'#28A0F0', hex:'0xa4b1', rpc:'https://arb1.arbitrum.io/rpc',        explorer:'https://arbiscan.io',               label:'Arbitrum One' },
    { id:10,    name:'OP Mainnet',      symbol:'ETH', kind:'l2', color:'#FF0420', hex:'0xa',    rpc:'https://mainnet.optimism.io',         explorer:'https://optimistic.etherscan.io',   label:'OP Mainnet' },
    { id:8453,  name:'Base',            symbol:'ETH', kind:'l2', color:'#0052FF', hex:'0x2105', rpc:'https://mainnet.base.org',            explorer:'https://basescan.org',              label:'Base' },
    { id:56,    name:'BNB Smart Chain', symbol:'BNB', kind:'l1', color:'#F0B90B', hex:'0x38',   rpc:'https://bsc-dataseed.binance.org',    explorer:'https://bscscan.com',               label:'BNB Smart Chain' }
  ];
  const byId = id => NETWORKS.find(n => n.id === Number(id));

  /* Ethereum mainnet stablecoins (decimals are fixed, so no extra RPC call) */
  const TOKENS = [
    { symbol:'USDC', address:'0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', decimals:6 },
    { symbol:'USDT', address:'0xdAC17F958D2ee523a2206206994597C13D831ec7', decimals:6 },
    { symbol:'DAI',  address:'0x6B175474E89094C44Da98b954EedeAC495271d0F', decimals:18 }
  ];
  const DEMO = { address:'0x71C7656EC7ab88b098defB751B7401B5f6d89761', network:'Ethereum', balance:2.418, block:null,
                 tokens:{ USDC:5000, USDT:1250, DAI:320.5 } };

  let wallet = { chainId:null, balance:null, block:null, tokens:null };

  /* ---------- live stats ---------- */
  function renderStats(){
    const s = st.stats; if(!s) return;
    $('#lsTx').textContent = fmt.number(s.total_transactions_exact);
    $('#lsWallets').textContent = fmt.number(s.active_wallets);
    $('#lsGas').textContent = fmt.currency(s.avg_gas_price, { minimumFractionDigits:2, maximumFractionDigits:2 });
    $('#lsBlock').textContent = fmt.number(s.avg_block_time_seconds, { minimumFractionDigits:1, maximumFractionDigits:1 }) + 's';
  }
  async function loadStats(){ st.stats = await AurumAPI.get('/network/stats'); renderStats(); }

  /* ---------- gas tracker ---------- */
  function renderGas(){
    const g = st.gas; if(!g) return;
    const cost = gwei => fmt.currency(gwei * 21000 * 1e-9 * g.eth_price_usd, { minimumFractionDigits:2, maximumFractionDigits:2 });
    [['Low', g.low], ['Avg', g.average], ['Fast', g.fast]].forEach(([k, v]) => {
      $('#gas' + k).textContent = fmt.number(v, { minimumFractionDigits:1, maximumFractionDigits:1 });
      $('#gas' + k + 'Cost').textContent = t('gas_cost', { usd: cost(v) });
    });
    const arr = g.history, min = Math.min(...arr), max = Math.max(...arr);
    const pts = arr.map((v, i) => `${(i / (arr.length - 1) * 240).toFixed(1)},${(54 - ((v - min) / ((max - min) || 1)) * 48).toFixed(1)}`).join(' ');
    $('#gasChart polyline').setAttribute('points', pts);
  }
  async function loadGas(){ st.gas = await AurumAPI.get('/network/gas'); renderGas(); }

  /* ---------- feeds ---------- */
  const age = ts => fmt.relative(new Date(ts).getTime());
  function renderBlocks(){
    $('#blockList').innerHTML = st.blocks.map(b => {
      const isNew = !st.seenBlocks.has(b.number); st.seenBlocks.add(b.number);
      return `<li class="${isNew ? 'new' : ''}"><span class="feed-ico">#</span>
        <span class="feed-main"><b>${esc(fmt.number(b.number))}</b><small>${esc(short(b.validator))}</small></span>
        <span class="feed-side"><b>${esc(t('blk_txs', { n: fmt.number(b.tx_count) }))}</b><small class="age" data-ts="${esc(b.timestamp)}">${esc(age(b.timestamp))}</small></span></li>`;
    }).join('');
  }
  function renderTxs(){
    $('#txList').innerHTML = st.txs.map(x => {
      const isNew = !st.seenTxs.has(x.hash); st.seenTxs.add(x.hash);
      const bad = x.status === 'failed';
      return `<li class="${isNew ? 'new' : ''}"><span class="feed-ico tx">↗</span>
        <span class="feed-main"><b>${esc(short(x.hash))}</b><small>${esc(short(x.from))} → ${esc(short(x.to))}</small></span>
        <span class="feed-side"><b class="${bad ? 'neg' : ''}">${esc(fmt.number(x.value_eth, { maximumFractionDigits:4 }))} ETH</b>
        <small class="age" data-ts="${esc(x.timestamp)}">${bad ? esc(t('status_failed')) + ' · ' : ''}${esc(age(x.timestamp))}</small></span></li>`;
    }).join('');
  }
  async function loadFeeds(){
    if(st.paused || document.hidden) return;
    [st.blocks, st.txs] = await Promise.all([AurumAPI.get('/network/blocks?limit=6'), AurumAPI.get('/network/transactions?limit=7')]);
    renderBlocks(); renderTxs();
  }
  function tickAges(){
    document.querySelectorAll('.feed .age').forEach(el => {
      const prefix = el.textContent.indexOf(' · ') > -1 ? el.textContent.split(' · ')[0] + ' · ' : '';
      el.textContent = prefix + age(el.dataset.ts);
    });
  }

  /* ---------- wallet panel (real MetaMask data when connected) ---------- */
  function connected(){ return !!(window.AurumWallet && AurumWallet.address); }

  function renderWallet(){
    const isDemo = !connected();
    const nw = isDemo ? byId(1) : byId(wallet.chainId);
    $('#wAddr').textContent = short(isDemo ? DEMO.address : AurumWallet.address);
    $('#wNet').textContent = isDemo ? DEMO.network : (nw ? nw.name : (wallet.chainId ? 'Chain ' + wallet.chainId : t('w_unknown_net')));
    const bal = isDemo ? DEMO.balance : wallet.balance;
    const sym = nw ? nw.symbol : 'ETH';
    $('#wBal').textContent = bal == null ? '…' : fmt.number(bal, { maximumFractionDigits:4 }) + ' ' + sym;
    $('#wBlock').textContent = isDemo ? (st.stats ? fmt.number(st.stats.latest_block) : '—') : (wallet.block == null ? '…' : fmt.number(wallet.block));

    const onMainnet = isDemo || wallet.chainId === 1;
    const tokens = isDemo ? DEMO.tokens : wallet.tokens;
    $('#tokenList').innerHTML = TOKENS.map(tk => {
      const v = tokens ? tokens[tk.symbol] : null;
      return `<li><span class="tk-sym">${tk.symbol}</span><span class="tk-amt">${onMainnet && v != null ? fmt.number(v, { minimumFractionDigits:2, maximumFractionDigits:2 }) : '—'}</span></li>`;
    }).join('');
    $('#tokNote').textContent = (!isDemo && !onMainnet) ? t('w_tokens_mainnet') : '';
    $('#wNote').textContent = isDemo ? t('w_demo_note') : t('w_live_note');
    $('#wallet .wallet-panel').classList.toggle('is-demo', isDemo);
    const act = $('#wAction');
    act.textContent = isDemo ? t('wallet_connect') : t('w_disconnect');
    act.className = isDemo ? 'btn-primary' : 'btn-secondary';
    renderNetworks();
  }

  async function readWallet(){
    if(!connected() || !AurumWallet.provider) return;
    const p = AurumWallet.provider, addr = AurumWallet.address;
    try{
      const [net, bal, blk] = await Promise.all([p.getNetwork(), p.getBalance(addr), p.getBlockNumber()]);
      wallet.chainId = net.chainId; wallet.balance = parseFloat(ethers.utils.formatEther(bal)); wallet.block = blk;
      wallet.tokens = null;
      renderWallet();
      if(net.chainId === 1){
        const abi = ['function balanceOf(address) view returns (uint256)'];
        const out = {};
        await Promise.all(TOKENS.map(async tk => {
          try{ const c = new ethers.Contract(tk.address, abi, p); const raw = await c.balanceOf(addr); out[tk.symbol] = parseFloat(ethers.utils.formatUnits(raw, tk.decimals)); }
          catch(e){ out[tk.symbol] = null; }
        }));
        wallet.tokens = out; renderWallet();
      }
    }catch(err){ console.warn('Could not read wallet data', err); renderWallet(); }
  }

  /* ---------- networks grid + switching ---------- */
  function renderNetworks(){
    const active = connected() ? wallet.chainId : null;
    $('#netGrid').innerHTML = NETWORKS.map(n => `
      <div class="net-card ${active === n.id ? 'active' : ''}">
        <span class="net-badge" style="--c:${n.color}">${esc(n.name.slice(0, 2).toUpperCase())}</span>
        <div class="net-info"><b>${esc(n.name)}</b><small>ID ${n.id} · ${esc(t(n.kind === 'l2' ? 'net_l2' : 'net_l1'))}</small></div>
        <button type="button" class="mini-btn ${active === n.id ? '' : 'accent'}" data-net="${n.id}" ${active === n.id ? 'disabled' : ''}>${esc(t(active === n.id ? 'net_active' : 'net_switch'))}</button>
      </div>`).join('');
  }
  async function switchNetwork(id){
    const n = byId(id);
    if(!connected() || typeof window.ethereum === 'undefined'){ AurumUI.toast(t('net_need_wallet'), 'error'); return; }
    try{
      await window.ethereum.request({ method:'wallet_switchEthereumChain', params:[{ chainId:n.hex }] });
      AurumUI.toast(t('net_switched'), 'success');
    }catch(err){
      if(err && err.code === 4902 && n.rpc){
        try{
          await window.ethereum.request({ method:'wallet_addEthereumChain', params:[{
            chainId:n.hex, chainName:n.label, nativeCurrency:{ name:n.symbol, symbol:n.symbol, decimals:18 }, rpcUrls:[n.rpc], blockExplorerUrls:[n.explorer] }] });
          AurumUI.toast(t('net_switched'), 'success');
        }catch(e2){ AurumUI.toast(t('net_switch_fail'), 'error'); }
      } else if(!(err && err.code === 4001)){ AurumUI.toast(t('net_switch_fail'), 'error'); }
    }
  }

  /* ---------- wiring ---------- */
  function init(){
    AurumUI.markLive();
    if(AurumAPI.isMock()){ const eb = document.querySelector('#live [data-i18n="live_stats_eyebrow"]'); if(eb){ eb.setAttribute('data-i18n', 'chain_preview_eyebrow'); eb.textContent = t('chain_preview_eyebrow'); } }
    $('#feedToggle').addEventListener('click', e => {
      st.paused = !st.paused;
      e.currentTarget.setAttribute('data-i18n', st.paused ? 'ui_resume' : 'ui_pause');
      e.currentTarget.textContent = t(st.paused ? 'ui_resume' : 'ui_pause');
    });
    $('#wAction').addEventListener('click', () => connected() ? AurumWallet.disconnect() : AurumWallet.connect());
    $('#wCopy').addEventListener('click', async () => { if(connected() && await AurumUI.copy(AurumWallet.address)) AurumUI.toast(t('w_copy_done'), 'success'); });
    $('#netGrid').addEventListener('click', e => { const b = e.target.closest('[data-net]'); if(b) switchNetwork(b.dataset.net); });

    document.addEventListener('aurum:wallet', () => { wallet = { chainId:null, balance:null, block:null, tokens:null }; renderWallet(); readWallet(); });
    document.addEventListener('aurum:languagechange', () => { renderStats(); renderGas(); renderBlocks(); renderTxs(); renderWallet(); });

    renderWallet();
    Promise.all([loadStats(), loadGas(), loadFeeds()]).then(renderWallet).catch(err => console.error('Network data failed', err));
    setInterval(() => loadStats().catch(()=>{}), 4000);
    setInterval(() => loadGas().catch(()=>{}), 6000);
    setInterval(() => loadFeeds().catch(()=>{}), 3000);
    setInterval(tickAges, 1000);
    setInterval(() => { if(connected()) readWallet(); }, 15000);
    if(connected()) readWallet();
  }
  init();
})();
