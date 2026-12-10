import React, { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowDownToLine, Bot, Check, CheckCircle2, ChevronRight, CircleAlert, Clock3, CloudDownload, Code2, Crown, Gamepad2, KeyRound, Layers3, Link2, LoaderCircle, LogOut, Package, Plus, RefreshCw, Search, Server, ShieldCheck, Trash2, X } from 'lucide-react';

const API = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const money = v => `₹${Number(v || 0).toFixed(2)}`;

export default function App() {
  const [token,setToken] = useState(localStorage.getItem('pa_cm_token') || '');
  const [username,setUsername] = useState(localStorage.getItem('pa_cm_user') || '');
  const [login,setLogin] = useState({username:'',password:''});
  const [bots,setBots] = useState([]);
  const [selectedBot,setSelectedBot] = useState(null);
  const [bulkTargets,setBulkTargets] = useState({});
  const [logs,setLogs] = useState([]);
  const [modal,setModal] = useState(false);
  const [connect,setConnect] = useState({name:'',apiUrl:'',secretKey:''});
  const [products,setProducts] = useState([]);
  const [selected,setSelected] = useState({});
  const [search,setSearch] = useState('');
  const [categoryFilter,setCategoryFilter] = useState('All categories');
  const [game,setGame] = useState('Free Fire');
  const [mode,setMode] = useState('selected');
  const [includeGlory,setIncludeGlory] = useState(true);
  const [preview,setPreview] = useState(null);
  const [result,setResult] = useState(null);
  const [busy,setBusy] = useState('');
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');

  async function api(path, options={}) {
    const res = await fetch(`${API}${path}`, { ...options, headers: { 'Content-Type':'application/json', ...(token ? {Authorization:`Bearer ${token}`} : {}), ...(options.headers || {}) } });
    const body = await res.json().catch(()=>({}));
    if (!res.ok || body.ok === false) throw new Error(body.error || `Request failed (${res.status})`);
    return body;
  }
  async function loadAll() {
    setError('');
    try {
      const [b,l] = await Promise.all([api('/api/bots'),api('/api/logs')]);
      setBots(b.bots || []); setLogs(l.logs || []);
      if (selectedBot && !(b.bots || []).some(x=>x.id===selectedBot.id)) setSelectedBot(null);
    } catch(e) { setError(e.message); }
  }
  useEffect(()=>{ if(token) loadAll(); },[token]);

  async function doLogin(e) {
    e.preventDefault(); setBusy('login'); setError('');
    try {
      const res=await fetch(`${API}/api/auth/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(login)});
      const body=await res.json(); if(!res.ok) throw new Error(body.error || 'Login failed');
      localStorage.setItem('pa_cm_token',body.accessToken); localStorage.setItem('pa_cm_user',body.username);
      setUsername(body.username); setToken(body.accessToken);
    } catch(e){setError(e.message);} finally{setBusy('');}
  }
  function logout(){localStorage.removeItem('pa_cm_token');localStorage.removeItem('pa_cm_user');setToken('');setBots([]);setSelectedBot(null);setProducts([]);setPreview(null);}
  async function connectBot(e) {
    e.preventDefault(); setBusy('connect'); setError('');
    try { const r=await api('/api/bots/connect',{method:'POST',body:JSON.stringify(connect)}); setNotice(`${r.bot.name} connected successfully.`); setModal(false); setConnect({name:'',apiUrl:'',secretKey:''}); await loadAll(); setSelectedBot(r.bot); }
    catch(e){setError(e.message);} finally{setBusy('');}
  }
  function toggleAllBots(){const all=bots.every(b=>bulkTargets[b.id]);const next={};if(!all)bots.forEach(b=>next[b.id]=true);setBulkTargets(next);}
  async function testBot(bot) {
    setBusy(`test-${bot.id}`);setError('');
    try {const r=await api(`/api/bots/${bot.id}/test`,{method:'POST'});setNotice(`${bot.name} is reachable${r.data?.username?` (@${r.data.username})`:''}.`);await loadAll();}
    catch(e){setError(e.message);await loadAll();}finally{setBusy('');}
  }
  async function disconnectBot(bot) {
    if(!confirm(`Disconnect ${bot.name}? This only removes it from this manager.`)) return;
    setBusy(`delete-${bot.id}`); setError('');
    try {await api(`/api/bots/${bot.id}`,{method:'DELETE'}); if(selectedBot?.id===bot.id){setSelectedBot(null);setProducts([]);setPreview(null);} await loadAll(); setNotice(`${bot.name} disconnected.`);}
    catch(e){setError(e.message);} finally{setBusy('');}
  }
  async function fetchCatalog() {
    if(!selectedBot) return; setBusy('catalog');setError('');setPreview(null);setResult(null);setSelected({});setCategoryFilter('All categories');setSearch('');
    try {const r=await api(`/api/bots/${selectedBot.id}/catalog`,{method:'POST',body:JSON.stringify({includeGlory})});setProducts(r.products || []);setNotice(`Fetched ${r.products?.length || 0} plan records from ${selectedBot.name}.`);}
    catch(e){setError(e.message);}finally{setBusy('');}
  }
  const groups = useMemo(()=>{
    const m=new Map();
    for(const p of products){const name=String(p.product_name || 'Unnamed product');if(!m.has(name))m.set(name,{name,plans:[],needsGuildId:false});m.get(name).plans.push(p);m.get(name).needsGuildId ||= !!p.needs_guild_id || /GLORY/i.test(name);}
    return [...m.values()].map(g=>({...g,category:(g.needsGuildId||/GLORY/i.test(g.name))?'GUILD GLORY':(/\bIOS\b/i.test(g.name)&&/NONROOT|NON-ROOT|NON ROOT/i.test(g.name))?'NONROOT+ IOS':/NONROOT|NON-ROOT|NON ROOT/i.test(g.name)?'NONROOT':/\bIOS\b/i.test(g.name)?'IOS':/\bROOT\b/i.test(g.name)?'ROOT':'Other Products'})).sort((a,b)=>a.name.localeCompare(b.name));
  },[products]);
  const categories=['All categories',...new Set(groups.map(g=>g.category))];
  const visibleGroups=groups.filter(g=>g.name.toLowerCase().includes(search.toLowerCase())&&(categoryFilter==='All categories'||g.category===categoryFilter));
  const selectedPids=groups.filter(g=>selected[g.name]).flatMap(g=>g.plans.map(p=>String(p.product_id)));
  function toggleGroup(name){setSelected(s=>({...s,[name]:!s[name]}));setPreview(null);setResult(null);}
  function selectAll(){const next={};visibleGroups.forEach(g=>next[g.name]=true);setSelected(s=>({...s,...next}));setPreview(null);}
  async function previewListing(){if(!selectedBot)return;setBusy('preview');setError('');setResult(null);try{const ids=mode==='all'?null:selectedPids;const r=await api(`/api/bots/${selectedBot.id}/preview`,{method:'POST',body:JSON.stringify({selected_product_ids:ids,game,include_glory:includeGlory})});setPreview(r.data);}catch(e){setError(e.message);}finally{setBusy('');}}
  async function applyListing(){if(!selectedBot || !preview)return;const ids=mode==='all'?null:selectedPids;const listing={selected_product_ids:ids,game,include_glory:includeGlory};const targets=Object.keys(bulkTargets).filter(id=>bulkTargets[id]).map(Number);const useBulk=targets.length>1||(targets.length===1&&targets[0]!==selectedBot.id);const label=useBulk?`${targets.length} selected bots`:selectedBot.name;if(!confirm(`Publish ${mode==='all'?'all catalog products':selectedPids.length+' selected plans'} to ${label}? Each target bot checks its own catalog. Existing manual products and stock are protected.`))return;setBusy('apply');setError('');try{if(useBulk){const r=await api('/api/bulk/bots/apply',{method:'POST',body:JSON.stringify({bot_ids:targets,listing})});setResult({bulk:true,outcomes:r.outcomes||[]});setNotice('Bulk listing operation completed.');}else{const targetId=targets.length===1?targets[0]:selectedBot.id;const r=await api(`/api/bots/${targetId}/apply`,{method:'POST',body:JSON.stringify(listing)});setResult(r.data);setNotice('Listing update completed.');}await loadAll();}catch(e){setError(e.message);}finally{setBusy('');}}

  if(!token) return <main className="login-shell"><div className="login-card"><div className="brand-mark"><Crown size={22}/></div><div className="eyebrow">PANEL ARMY</div><h1>Central Manager</h1><p className="muted">Secure control room for your connected Telegram bots.</p><form onSubmit={doLogin} className="stack"><label>Admin username<input required value={login.username} onChange={e=>setLogin({...login,username:e.target.value})} autoComplete="username"/></label><label>Password<input required type="password" value={login.password} onChange={e=>setLogin({...login,password:e.target.value})} autoComplete="current-password"/></label>{error&&<div className="alert error">{error}</div>}<button className="primary full" disabled={busy==='login'}>{busy==='login'?<LoaderCircle className="spin" size={17}/>:<ShieldCheck size={17}/>} Sign in</button></form><small className="muted">Administrator access only</small></div></main>;

  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-mark"><Crown size={20}/></div><div><b>Panel Army</b><small>Central Manager</small></div></div><div className="side-label">WORKSPACE</div><div className="nav active"><Layers3 size={17}/> Overview</div><div className="nav"><Bot size={17}/> Connected Bots <span>{bots.length}</span></div><div className="nav"><Package size={17}/> Product Listing</div><div className="nav"><Activity size={17}/> Activity Logs</div><div className="sidebar-bottom"><div className="admin-chip"><div className="avatar">{(username||'A').slice(0,1).toUpperCase()}</div><div><b>{username}</b><small>Master Admin</small></div></div><button className="ghost full" onClick={logout}><LogOut size={16}/> Sign out</button></div></aside>
    <main className="main-content"><header className="topbar"><div><div className="eyebrow">CONTROL CENTER / OVERVIEW</div><h1>Bot management</h1><p className="muted">Connect independently hosted bots and publish selected catalog products.</p></div><button className="primary" onClick={()=>setModal(true)}><Plus size={17}/> Connect New Bot</button></header>
      {error&&<div className="alert error"><CircleAlert size={17}/>{error}<button onClick={()=>setError('')}><X size={15}/></button></div>}{notice&&<div className="alert success"><CheckCircle2 size={17}/>{notice}<button onClick={()=>setNotice('')}><X size={15}/></button></div>}
      <section className="stats-grid"><div className="stat-card"><div className="stat-icon"><Bot/></div><div className="muted">Connected bots</div><strong>{bots.length}</strong><small>Registered in this manager</small></div><div className="stat-card"><div className="stat-icon green"><CheckCircle2/></div><div className="muted">Online</div><strong>{bots.filter(b=>b.status==='CONNECTED').length}</strong><small>Last known connection status</small></div><div className="stat-card"><div className="stat-icon violet"><Package/></div><div className="muted">Catalog operations</div><strong>{logs.filter(l=>l.action==='LISTING_APPLY'&&l.status==='SUCCESS').length}</strong><small>Successful publish actions</small></div></section>
      <section className="panel"><div className="panel-head"><div><h2>Connected bots</h2><p className="muted">Each bot keeps its own hosting, database and API credentials.</p></div><div className="head-actions"><button className="text-btn" onClick={toggleAllBots}>{bots.length>0&&bots.every(b=>bulkTargets[b.id])?'Clear bulk selection':'Select all for bulk'}</button><button className="outline" onClick={loadAll}><RefreshCw size={15}/> Refresh</button></div></div>
        {bots.length===0?<div className="empty"><Bot size={30}/><b>No bots connected yet</b><p>Connect your first bot using its HTTPS API URL and Secret API Key.</p><button className="primary" onClick={()=>setModal(true)}><Plus size={16}/> Connect New Bot</button></div>:<div className="bot-grid">{bots.map(bot=><div className={`bot-card ${selectedBot?.id===bot.id?'chosen':''}`} key={bot.id}><div className="bot-card-top"><div className="bot-avatar"><Bot/></div><label className="bulk-check"><input type="checkbox" checked={!!bulkTargets[bot.id]} onChange={e=>setBulkTargets(v=>({...v,[bot.id]:e.target.checked}))}/> Bulk target</label><span className={`status ${bot.status==='CONNECTED'?'online':'offline'}`}>{bot.status==='CONNECTED'?'Connected':'Offline'}</span></div><h3>{bot.name}</h3><p className="muted">{bot.bot_username?`@${bot.bot_username}`:bot.api_url}</p><div className="bot-meta"><span><Server size={14}/>{bot.catalog_mode==='game_category_product_plan'?'Game + Category':'Category'}</span><span><Clock3 size={14}/>{bot.last_checked_at?'Checked':'Not checked'}</span></div><div className="bot-actions"><button className="primary small" onClick={()=>{setSelectedBot(bot);setProducts([]);setPreview(null);setResult(null);setError('');}}><Package size={15}/> Manage listing</button><div className="bot-tools"><button className="icon-btn" title="Test connection" disabled={busy===`test-${bot.id}`} onClick={()=>testBot(bot)}><RefreshCw size={15}/></button><button className="icon-btn danger" title="Disconnect" onClick={()=>disconnectBot(bot)}><Trash2 size={15}/></button></div></div></div>)}</div>}
      </section>
      {selectedBot&&<section className="panel listing-panel"><div className="panel-head"><div><div className="eyebrow">SELECTED BOT</div><h2>{selectedBot.name} · Product listing</h2><p className="muted">{selectedBot.api_url}</p></div><button className="outline" onClick={fetchCatalog} disabled={busy==='catalog'}>{busy==='catalog'?<LoaderCircle className="spin" size={15}/>:<CloudDownload size={15}/>} Fetch Catalog</button></div>
        <div className="toolbar"><div className="searchbox"><Search size={16}/><input placeholder="Search product name" value={search} onChange={e=>setSearch(e.target.value)}/></div><select className="category-select" value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select><label className="checkline"><input type="checkbox" checked={includeGlory} onChange={e=>setIncludeGlory(e.target.checked)}/> Include Guild Glory plans</label></div>
        <div className="mode-row"><label><input type="radio" checked={mode==='selected'} onChange={()=>setMode('selected')}/> Select products manually</label><label><input type="radio" checked={mode==='all'} onChange={()=>setMode('all')}/> Fetch all products</label>{selectedBot.catalog_mode==='game_category_product_plan'&&<label className="game-input">Game for this bot<input value={game} onChange={e=>setGame(e.target.value)} placeholder="Free Fire"/></label>}<button className="text-btn" onClick={selectAll}>Select visible</button></div>
        {products.length===0?<div className="empty compact"><CloudDownload size={28}/><b>Catalog not loaded</b><p>Fetch the supplier catalog to view grouped products and plans.</p></div>:<div className="catalog-list">{visibleGroups.map(group=><div className="catalog-product" key={group.name}><label className="catalog-check"><input type="checkbox" checked={!!selected[group.name]} onChange={()=>toggleGroup(group.name)}/><span><b>{group.name}</b><small>{group.category} · {group.plans.length} plan(s) · {group.needsGuildId?'Guild ID required':'Standard key product'}</small></span></label><div className="catalog-plans">{group.plans.map(plan=><div className="plan-row" key={plan.product_id}><span>{plan.duration}</span><code>PID {plan.product_id}</code><span>{money(plan.default_user_price)} user</span><span>{money(plan.price)} seller</span><span>{money(plan.default_reseller_price)} reseller</span></div>)}</div></div>)}</div>}
        {products.length>0&&<div className="listing-footer"><span className="muted">{mode==='all'?`${products.length} plan records will be considered`:`${selectedPids.length} plan records selected`}</span><button className="outline" onClick={previewListing} disabled={busy==='preview'||(mode==='selected'&&selectedPids.length===0)}>{busy==='preview'?<LoaderCircle className="spin" size={15}/>:<Search size={15}/>} Preview Changes</button></div>}
        {preview&&<div className="preview-box"><div className="panel-head"><div><h3>Preview & conflict check</h3><p className="muted">Manual products, plans, PIDs, keys and stock are protected. Existing API-owned plans can refresh INR prices.</p></div><span className="pill">{preview.selected_count} selected plan records</span></div><div className="preview-summary"><span>New products <b>{preview.new_products||0}</b></span><span>New plans <b>{preview.new_plans||0}</b></span><span>API plans to update <b>{preview.updated_plans||0}</b></span><span>Manual products skipped <b>{preview.skipped_manual_products?.length||0}</b></span><span>Manual PIDs skipped <b>{preview.skipped_manual_pids?.length||0}</b></span><span>Duplicate durations skipped <b>{preview.skipped_duplicate_pids?.length||0}</b></span></div><div className="preview-grid">{(preview.products||[]).map(p=><div className="preview-item" key={p.product_name}><b>{p.product_name}</b><span>{p.category} · {p.plans.length} plan records</span>{p.needs_guild_id&&<small>Guild ID required</small>}<small>{p.plans.filter(x=>x.action==='NEW_PLAN').length} new · {p.plans.filter(x=>x.action==='UPDATE_API_PLAN').length} update · {p.plans.filter(x=>x.action.startsWith('SKIP')).length} skip</small></div>)}</div>{(preview.skipped_manual_products||[]).length>0&&<p className="warning-line">Manual products skipped: {preview.skipped_manual_products.join(', ')}</p>}<div className="listing-footer"><span className="muted">Review the counts before publishing.</span><button className="primary" onClick={applyListing} disabled={busy==='apply'}>{busy==='apply'?<LoaderCircle className="spin" size={15}/>:<Check size={16}/>} Confirm & Publish</button></div></div>}
        {result&&<div className="result-box"><h3><CheckCircle2 size={18}/> Listing update result</h3>{result.bulk?<div className="bulk-results">{result.outcomes.map(o=><div className="bulk-result-row" key={o.bot_id}><b>{o.bot_name||`Bot ${o.bot_id}`}</b><span className={`status ${o.status==='SUCCESS'?'online':'offline'}`}>{o.status}</span><small>{o.status==='SUCCESS'?`${o.data?.created_products||0} products · ${o.data?.created_plans||0} new · ${o.data?.updated_plans||0} updated`:o.error||o.reason}</small></div>)}</div>:<><div className="result-stats"><span>New products <b>{result.created_products}</b></span><span>New plans <b>{result.created_plans}</b></span><span>Updated API plans <b>{result.updated_plans||0}</b></span><span>Skipped products <b>{result.skipped_products?.length||0}</b></span><span>Skipped PIDs <b>{result.skipped_pids?.length||0}</b></span></div>{(result.skipped_products||[]).length>0&&<small className="muted">Manual products skipped: {result.skipped_products.join(', ')}</small>}</>}</div>}
      </section>}
      <section className="panel"><div className="panel-head"><div><h2>Recent activity</h2><p className="muted">Connection tests, catalog fetches and listing updates.</p></div></div>{logs.length===0?<p className="muted">No activity yet.</p>:<div className="log-list">{logs.slice(0,12).map(log=><div className="log-row" key={log.id}><div className={`log-icon ${log.status==='SUCCESS'?'ok':'bad'}`}>{log.status==='SUCCESS'?<CheckCircle2 size={16}/>:<CircleAlert size={16}/>}</div><div className="log-copy"><b>{log.action.replaceAll('_',' ')}</b><small>{log.bot_name||'Disconnected bot'} · {new Date(log.created_at).toLocaleString()}</small></div><span className={`status ${log.status==='SUCCESS'?'online':'offline'}`}>{log.status}</span></div>)}</div>}</section>
    </main>
    {modal&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(false);}}><form className="modal" onSubmit={connectBot}><div className="modal-head"><div><div className="eyebrow">NEW CONNECTION</div><h2>Connect a bot</h2><p className="muted">Use the bot's deployed HTTPS API base URL and its Central Manager Secret API Key.</p></div><button type="button" className="icon-btn" onClick={()=>setModal(false)}><X/></button></div><label>Bot display name<input required value={connect.name} onChange={e=>setConnect({...connect,name:e.target.value})} placeholder="Second Bot"/></label><label>Bot API URL<input required type="url" value={connect.apiUrl} onChange={e=>setConnect({...connect,apiUrl:e.target.value})} placeholder="https://secondbot.up.railway.app"/></label><label>Secret API Key<input required type="password" value={connect.secretKey} onChange={e=>setConnect({...connect,secretKey:e.target.value})} placeholder="Paste the bot's CENTRAL_MANAGER_API_KEY"/></label><div className="alert info"><KeyRound size={16}/>The key must already be configured on the target bot server. It is encrypted before being saved.</div>{error&&<div className="alert error">{error}</div>}<div className="modal-actions"><button type="button" className="outline" onClick={()=>setModal(false)}>Cancel</button><button className="primary" disabled={busy==='connect'}>{busy==='connect'?<LoaderCircle className="spin" size={16}/>:<Link2 size={16}/>} Verify & Connect</button></div></form></div>}
  </div>;
}
