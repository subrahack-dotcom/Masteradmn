import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowDownToLine, Bot, Check, CheckCircle2, ChevronRight, CircleAlert, Clock3, CloudDownload, Code2, Crown, Gamepad2, KeyRound, Layers3, Link2, LoaderCircle, LogOut, Package, Plus, RefreshCw, Search, Server, ShieldCheck, Trash2, X } from 'lucide-react';

const API = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const money = v => `₹${Number(v || 0).toFixed(2)}`;
const categoryIcon = name => ({'ROOT':'🛡️','NONROOT':'⚡','NONROOT+ IOS':'📱','IOS':'🍎','PC':'💻','GUILD GLORY':'🏆'}[String(name||'').toUpperCase()] || '📂');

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
  const [manageData,setManageData] = useState(null);
  const [manageSelected,setManageSelected] = useState({});
  const [inventory,setInventory] = useState([]);
  const [inventorySummary,setInventorySummary] = useState([]);
  const [roleUsers,setRoleUsers] = useState([]);
  const [manageTab,setManageTab] = useState('catalog');
  const [manageSearch,setManageSearch] = useState('');
  const [inventorySearch,setInventorySearch] = useState('');
  const [inventoryStatus,setInventoryStatus] = useState('ALL');
  const [roleSearch,setRoleSearch] = useState('');
  const [roleFilter,setRoleFilter] = useState('ALL');
  const [catalogPage,setCatalogPage] = useState(1);
  const [managePage,setManagePage] = useState(1);
  const [inventoryPage,setInventoryPage] = useState(1);
  const [rolePage,setRolePage] = useState(1);
  const [pageSize,setPageSize] = useState(10);
  const [mobileNav,setMobileNav] = useState(false);
  const [confirmDialog,setConfirmDialog] = useState(null);
  const confirmResolver = useRef(null);
  function askConfirm(message){ return new Promise(resolve=>{confirmResolver.current=resolve;setConfirmDialog(message);}); }
  function closeConfirm(value){setConfirmDialog(null);if(confirmResolver.current){confirmResolver.current(value);confirmResolver.current=null;}}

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
    if(!(await askConfirm(`Disconnect ${bot.name}? This only removes it from this manager.`))) return;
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
    return [...m.values()].map(g=>({...g,category:(g.needsGuildId||/GLORY/i.test(g.name))?'GUILD GLORY':/\bPC\b/i.test(g.name)?'PC':/KERNEL|\bROOT\b/i.test(g.name)?'ROOT':/\bIPA\b/i.test(g.name)?'IOS':/APKMOD|PROXY|WIRE|NONROOT|NON-ROOT|NON ROOT/i.test(g.name)?'NONROOT':/\bIOS\b/i.test(g.name)?'IOS':'Other Products'})).sort((a,b)=>a.name.localeCompare(b.name));
  },[products]);
  const categories=['All categories',...new Set(groups.map(g=>g.category))];
  const filteredGroups=groups.filter(g=>g.name.toLowerCase().includes(search.toLowerCase())&&(categoryFilter==='All categories'||g.category===categoryFilter));
  const visibleGroups=filteredGroups.slice((catalogPage-1)*pageSize,catalogPage*pageSize);
  const selectedPids=groups.filter(g=>selected[g.name]).flatMap(g=>g.plans.map(p=>String(p.product_id)));
  const filteredManaged=(manageData?.products||[]).filter(p=>`${p.name} ${p.game} ${p.category} ${p.listing_source}`.toLowerCase().includes(manageSearch.toLowerCase()));
  const visibleManaged=filteredManaged.slice((managePage-1)*pageSize,managePage*pageSize);
  const filteredInventory=inventory.filter(k=>(inventoryStatus==='ALL'||k.status===inventoryStatus)&&`${k.product_name} ${k.duration} ${k.key_text} ${k.pid} ${k.key_id}`.toLowerCase().includes(inventorySearch.toLowerCase()));
  const visibleInventory=filteredInventory.slice((inventoryPage-1)*pageSize,inventoryPage*pageSize);
  const filteredUsers=roleUsers.filter(u=>(roleFilter==='ALL'||u.role===roleFilter)&&`${u.full_name} ${u.username} ${u.user_id} ${u.phone}`.toLowerCase().includes(roleSearch.toLowerCase()));
  const visibleUsers=filteredUsers.slice((rolePage-1)*pageSize,rolePage*pageSize);
  const pager=(page,setPage,total)=> <div className="pagination"><span>Showing {total?((page-1)*pageSize+1):0}–{Math.min(page*pageSize,total)} of {total}</span><div><button className="outline small" disabled={page<=1} onClick={()=>setPage(v=>Math.max(1,v-1))}>Previous</button><b>Page {page} / {Math.max(1,Math.ceil(total/pageSize))}</b><button className="outline small" disabled={page>=Math.ceil(total/pageSize)} onClick={()=>setPage(v=>Math.min(Math.ceil(total/pageSize),v+1))}>Next</button></div></div>;
  function toggleGroup(name){setSelected(s=>({...s,[name]:!s[name]}));setPreview(null);setResult(null);}
  function selectAll(){const next={};visibleGroups.forEach(g=>next[g.name]=true);setSelected(s=>({...s,...next}));setPreview(null);}
  async function previewListing(){if(!selectedBot)return;setBusy('preview');setError('');setResult(null);try{const ids=mode==='all'?null:selectedPids;const r=await api(`/api/bots/${selectedBot.id}/preview`,{method:'POST',body:JSON.stringify({selected_product_ids:ids,game,include_glory:includeGlory})});setPreview(r.data);}catch(e){setError(e.message);}finally{setBusy('');}}
  async function applyListing(){if(!selectedBot || !preview)return;const ids=mode==='all'?null:selectedPids;const listing={selected_product_ids:ids,game,include_glory:includeGlory};const targets=Object.keys(bulkTargets).filter(id=>bulkTargets[id]).map(Number);const useBulk=targets.length>1||(targets.length===1&&targets[0]!==selectedBot.id);const label=useBulk?`${targets.length} selected bots`:selectedBot.name;if(!(await askConfirm(`Publish ${mode==='all'?'all catalog products':selectedPids.length+' selected plans'} to ${label}? Each target bot checks its own catalog. Existing manual products and stock are protected.`)))return;setBusy('apply');setError('');try{if(useBulk){const r=await api('/api/bulk/bots/apply',{method:'POST',body:JSON.stringify({bot_ids:targets,listing})});setResult({bulk:true,outcomes:r.outcomes||[]});setNotice('Bulk listing operation completed.');}else{const targetId=targets.length===1?targets[0]:selectedBot.id;const r=await api(`/api/bots/${targetId}/apply`,{method:'POST',body:JSON.stringify(listing)});setResult(r.data);setNotice('Listing update completed.');}await loadAll();}catch(e){setError(e.message);}finally{setBusy('');}}

  async function loadManagement() {
    if(!selectedBot)return; setBusy('manage');setError('');
    try { const [c,i,r]=await Promise.all([
      api(`/api/bots/${selectedBot.id}/manage/catalog`),
      api(`/api/bots/${selectedBot.id}/manage/inventory`),
      api(`/api/bots/${selectedBot.id}/manage/roles`)
    ]); setManageData(c.data||c);setInventory(i.items||[]);setInventorySummary(i.summary||[]);setRoleUsers(r.users||[]);setManageSelected({}); }
    catch(e){setError(e.message);} finally{setBusy('');}
  }
  async function manageAction(path,method,body,confirmText) {
    if(!selectedBot)return; if(confirmText&&!(await askConfirm(confirmText)))return;
    setBusy('manage-action');setError('');
    try { await api(`/api/bots/${selectedBot.id}/manage/${path}`,{method,body:body?JSON.stringify(body):undefined}); setNotice('Changes saved to the bot database.'); await loadManagement(); }
    catch(e){setError(e.message);} finally{setBusy('');}
  }
  async function renameManagedProduct(p) { const name=prompt('New product name',p.name); if(!name||name===p.name)return; await manageAction(`products/${p.id}`,'PATCH',{name},`Rename ${p.name} to ${name}?`); }
  async function editManagedPlan(p,pl) { const user=prompt('Normal user price (INR)',String(pl.user_price));if(user===null)return;const seller=prompt('Seller price (INR)',String(pl.seller_price));if(seller===null)return;const reseller=prompt('Reseller price (INR)',String(pl.reseller_price));if(reseller===null)return;await manageAction(`plans/${pl.id}`,'PATCH',{user_price:Number(user),seller_price:Number(seller),reseller_price:Number(reseller)},`Update prices for ${p.name} · ${pl.duration}?`); }
  async function deleteSelectedProducts() { const ids=Object.keys(manageSelected).filter(k=>manageSelected[k]); if(!ids.length)return; if(!(await askConfirm(`Permanently delete ${ids.length} products, their plans and local stock? Order/payment history will be retained without product links.`)))return; for(const id of ids){ await api(`/api/bots/${selectedBot.id}/manage/products/${id}`,{method:'DELETE'}); } await loadManagement();setNotice(`${ids.length} products deleted from the bot database.`); }
  async function moveSelectedProducts() { const ids=Object.keys(manageSelected).filter(k=>manageSelected[k]).map(Number); if(!ids.length)return; const games=manageData?.games||[]; const gameChoice=prompt(`Destination game (existing: ${games.join(', ')})`,selectedBot.catalog_mode==='game_category_product_plan'?(games[0]||'Free Fire'):''); if(!gameChoice)return; const category=prompt('Destination category name'); if(!category)return; await manageAction('products/move','POST',{product_ids:ids,game:gameChoice,category},`Move ${ids.length} products to ${gameChoice} → ${category}? Product IDs, plans and stock will be preserved.`); }
  async function renameManagedCategory(game,name) { const next=prompt('New category name',name);if(!next||next===name)return;await manageAction('category/rename','POST',{game,old_name:name,new_name:next},`Rename category ${name} to ${next}?`); }
  async function deleteManagedCategory(game,name) { await manageAction('category/delete','POST',{game,name},`PERMANENTLY delete category ${name}, all its products, plans and local keys? Financial/order history remains, but product links are detached.`); }
  async function updateManagedRole(u,role) { await manageAction(`roles/${u.user_id}`,'PATCH',{role},`Change ${u.username||u.user_id} to ${role}? This directly changes their account role.`); }
  async function updateStockStatus(k,status) { await manageAction(`inventory/${k.key_id}`,'PATCH',{status},`Change key #${k.key_id} status to ${status}?`); }
  async function deleteStockKey(k) { await manageAction(`inventory/${k.key_id}`,'DELETE',null,`Permanently delete local key #${k.key_id}?`); }
  async function addStockKeys() { const plan=prompt('Enter local Plan ID'); if(!plan)return; const raw=prompt('Paste keys, one per line'); if(!raw)return; const keys=raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean); await manageAction('inventory','POST',{plan_id:Number(plan),keys},`Import ${keys.length} keys into plan #${plan}?`); }

  if(!token) return <main className="login-shell"><div className="login-card"><div className="brand-mark"><Crown size={22}/></div><div className="eyebrow">PANEL ARMY</div><h1>Central Manager</h1><p className="muted">Secure control room for your connected Telegram bots.</p><form onSubmit={doLogin} className="stack"><label>Admin username<input required value={login.username} onChange={e=>setLogin({...login,username:e.target.value})} autoComplete="username"/></label><label>Password<input required type="password" value={login.password} onChange={e=>setLogin({...login,password:e.target.value})} autoComplete="current-password"/></label>{error&&<div className="alert error">{error}</div>}<button className="primary full" disabled={busy==='login'}>{busy==='login'?<LoaderCircle className="spin" size={17}/>:<ShieldCheck size={17}/>} Sign in</button></form><small className="muted">Administrator access only</small></div></main>;

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav?'mobile-open':''}`}><div className="brand"><div className="brand-mark"><Crown size={20}/></div><div><b>Panel Army</b><small>Central Manager</small></div></div><div className="side-label">WORKSPACE</div><div className="nav active"><Layers3 size={17}/> Overview</div><div className="nav"><Bot size={17}/> Connected Bots <span>{bots.length}</span></div><div className="nav"><Package size={17}/> Product Listing</div><div className="nav"><Activity size={17}/> Activity Logs</div><div className="sidebar-bottom"><div className="admin-chip"><div className="avatar">{(username||'A').slice(0,1).toUpperCase()}</div><div><b>{username}</b><small>Master Admin</small></div></div><button className="ghost full" onClick={logout}><LogOut size={16}/> Sign out</button></div></aside>
    <main className="main-content"><header className="topbar"><button className="mobile-menu outline" onClick={()=>setMobileNav(v=>!v)}><Layers3 size={17}/></button><div><div className="eyebrow">CONTROL CENTER / OVERVIEW</div><h1>Bot management</h1><p className="muted">Connect independently hosted bots and publish selected catalog products.</p></div><button className="primary" onClick={()=>setModal(true)}><Plus size={17}/> Connect New Bot</button></header>
      {error&&<div className="alert error"><CircleAlert size={17}/>{error}<button onClick={()=>setError('')}><X size={15}/></button></div>}{notice&&<div className="alert success"><CheckCircle2 size={17}/>{notice}<button onClick={()=>setNotice('')}><X size={15}/></button></div>}
      <section className="stats-grid"><div className="stat-card"><div className="stat-icon"><Bot/></div><div className="muted">Connected bots</div><strong>{bots.length}</strong><small>Registered in this manager</small></div><div className="stat-card"><div className="stat-icon green"><CheckCircle2/></div><div className="muted">Online</div><strong>{bots.filter(b=>b.status==='CONNECTED').length}</strong><small>Last known connection status</small></div><div className="stat-card"><div className="stat-icon violet"><Package/></div><div className="muted">Catalog operations</div><strong>{logs.filter(l=>l.action==='LISTING_APPLY'&&l.status==='SUCCESS').length}</strong><small>Successful publish actions</small></div></section>
      <section className="panel"><div className="panel-head"><div><h2>Connected bots</h2><p className="muted">Each bot keeps its own hosting, database and API credentials.</p></div><div className="head-actions"><button className="text-btn" onClick={toggleAllBots}>{bots.length>0&&bots.every(b=>bulkTargets[b.id])?'Clear bulk selection':'Select all for bulk'}</button><button className="outline" onClick={loadAll}><RefreshCw size={15}/> Refresh</button></div></div>
        {bots.length===0?<div className="empty"><Bot size={30}/><b>No bots connected yet</b><p>Connect your first bot using its HTTPS API URL and Secret API Key.</p><button className="primary" onClick={()=>setModal(true)}><Plus size={16}/> Connect New Bot</button></div>:<div className="bot-grid">{bots.map(bot=><div className={`bot-card ${selectedBot?.id===bot.id?'chosen':''}`} key={bot.id}><div className="bot-card-top"><div className="bot-avatar"><Bot/></div><label className="bulk-check"><input type="checkbox" checked={!!bulkTargets[bot.id]} onChange={e=>setBulkTargets(v=>({...v,[bot.id]:e.target.checked}))}/> Bulk target</label><span className={`status ${bot.status==='CONNECTED'?'online':'offline'}`}>{bot.status==='CONNECTED'?'Connected':'Offline'}</span></div><h3>{bot.name}</h3><p className="muted">{bot.bot_username?`@${bot.bot_username}`:bot.api_url}</p><div className="bot-meta"><span><Server size={14}/>{bot.catalog_mode==='game_category_product_plan'?'Game + Category':'Category'}</span><span><Clock3 size={14}/>{bot.last_checked_at?'Checked':'Not checked'}</span></div><div className="bot-actions"><button className="primary small" onClick={()=>{setSelectedBot(bot);setProducts([]);setPreview(null);setResult(null);setManageData(null);setInventory([]);setRoleUsers([]);setError('');}}><Package size={15}/> Manage listing</button><div className="bot-tools"><button className="icon-btn" title="Test connection" disabled={busy===`test-${bot.id}`} onClick={()=>testBot(bot)}><RefreshCw size={15}/></button><button className="icon-btn danger" title="Disconnect" onClick={()=>disconnectBot(bot)}><Trash2 size={15}/></button></div></div></div>)}</div>}
      </section>
      {selectedBot&&<section className="panel listing-panel"><div className="panel-head"><div><div className="eyebrow">SELECTED BOT</div><h2>{selectedBot.name} · Product listing</h2><p className="muted">{selectedBot.api_url}</p></div><button className="outline" onClick={fetchCatalog} disabled={busy==='catalog'}>{busy==='catalog'?<LoaderCircle className="spin" size={15}/>:<CloudDownload size={15}/>} Fetch Catalog</button></div>
        <div className="toolbar"><div className="searchbox"><Search size={16}/><input placeholder="Search product name" value={search} onChange={e=>setSearch(e.target.value)}/></div><select className="category-select" value={categoryFilter} onChange={e=>setCategoryFilter(e.target.value)}>{categories.map(c=><option key={c}>{c==='All categories'?c:`${categoryIcon(c)} ${c}`}</option>)}</select><label className="checkline"><input type="checkbox" checked={includeGlory} onChange={e=>setIncludeGlory(e.target.checked)}/> Include Guild Glory plans</label></div>
        <div className="mode-row"><label><input type="radio" checked={mode==='selected'} onChange={()=>setMode('selected')}/> Select products manually</label><label><input type="radio" checked={mode==='all'} onChange={()=>setMode('all')}/> Fetch all products</label>{selectedBot.catalog_mode==='game_category_product_plan'&&<label className="game-input">Game for this bot<input value={game} onChange={e=>setGame(e.target.value)} placeholder="Free Fire"/></label>}<button className="text-btn" onClick={selectAll}>Select visible</button></div>
        {products.length===0?<div className="empty compact"><CloudDownload size={28}/><b>Catalog not loaded</b><p>Fetch the supplier catalog to view grouped products and plans.</p></div>:<><div className="catalog-list">{visibleGroups.map(group=><div className="catalog-product" key={group.name}><label className="catalog-check"><input type="checkbox" checked={!!selected[group.name]} onChange={()=>toggleGroup(group.name)}/><span><b>{group.name}</b><small>{categoryIcon(group.category)} {group.category} · {group.plans.length} plan(s) · {group.needsGuildId?'Guild ID required':'Standard key product'}</small></span></label><div className="catalog-plans">{group.plans.map(plan=><div className="plan-row" key={plan.product_id}><span>{plan.duration}</span><code>PID {plan.product_id}</code><span>{money(plan.default_user_price)} user</span><span>{money(plan.price)} seller {Number(plan.default_user_price)>Number(plan.price)?`· save ${money(Number(plan.default_user_price)-Number(plan.price))}`:''}</span><span>{money(plan.default_reseller_price)} reseller {Number(plan.default_user_price)>Number(plan.default_reseller_price)?`· save ${money(Number(plan.default_user_price)-Number(plan.default_reseller_price))}`:''}</span></div>)}</div></div>)}</div>{pager(catalogPage,setCatalogPage,filteredGroups.length)}</>}
        {products.length>0&&<div className="listing-footer"><span className="muted">{mode==='all'?`${products.length} plan records will be considered`:`${selectedPids.length} plan records selected`}</span><button className="outline" onClick={previewListing} disabled={busy==='preview'||(mode==='selected'&&selectedPids.length===0)}>{busy==='preview'?<LoaderCircle className="spin" size={15}/>:<Search size={15}/>} Preview Changes</button></div>}
        {preview&&<div className="preview-box"><div className="panel-head"><div><h3>Preview & conflict check</h3><p className="muted">Manual products, plans, PIDs, keys and stock are protected. Existing API-owned plans can refresh INR prices.</p></div><span className="pill">{preview.selected_count} selected plan records</span></div><div className="preview-summary"><span>New products <b>{preview.new_products||0}</b></span><span>New plans <b>{preview.new_plans||0}</b></span><span>API plans to update <b>{preview.updated_plans||0}</b></span><span>Manual products skipped <b>{preview.skipped_manual_products?.length||0}</b></span><span>Manual PIDs skipped <b>{preview.skipped_manual_pids?.length||0}</b></span><span>Duplicate durations skipped <b>{preview.skipped_duplicate_pids?.length||0}</b></span></div><div className="preview-grid">{(preview.products||[]).map(p=><div className="preview-item" key={p.product_name}><b>{p.product_name}</b><span>{p.category} · {p.plans.length} plan records</span>{p.needs_guild_id&&<small>Guild ID required</small>}<small>{p.plans.filter(x=>x.action==='NEW_PLAN').length} new · {p.plans.filter(x=>x.action==='UPDATE_API_PLAN').length} update · {p.plans.filter(x=>x.action.startsWith('SKIP')).length} skip</small></div>)}</div>{(preview.skipped_manual_products||[]).length>0&&<p className="warning-line">Manual products skipped: {preview.skipped_manual_products.join(', ')}</p>}<div className="listing-footer"><span className="muted">Review the counts before publishing.</span><button className="primary" onClick={applyListing} disabled={busy==='apply'}>{busy==='apply'?<LoaderCircle className="spin" size={15}/>:<Check size={16}/>} Confirm & Publish</button></div></div>}
        {result&&<div className="result-box"><h3><CheckCircle2 size={18}/> Listing update result</h3>{result.bulk?<div className="bulk-results">{result.outcomes.map(o=><div className="bulk-result-row" key={o.bot_id}><b>{o.bot_name||`Bot ${o.bot_id}`}</b><span className={`status ${o.status==='SUCCESS'?'online':'offline'}`}>{o.status}</span><small>{o.status==='SUCCESS'?`${o.data?.created_products||0} products · ${o.data?.created_plans||0} new · ${o.data?.updated_plans||0} updated`:o.error||o.reason}</small></div>)}</div>:<><div className="result-stats"><span>New products <b>{result.created_products}</b></span><span>New plans <b>{result.created_plans}</b></span><span>Updated API plans <b>{result.updated_plans||0}</b></span><span>Skipped products <b>{result.skipped_products?.length||0}</b></span><span>Skipped PIDs <b>{result.skipped_pids?.length||0}</b></span></div>{(result.skipped_products||[]).length>0&&<small className="muted">Manual products skipped: {result.skipped_products.join(', ')}</small>}</>}</div>}
      </section>}
      {selectedBot&&<section className="panel manage-panel"><div className="panel-head"><div><div className="eyebrow">LIVE DATABASE CONTROL</div><h2>Manage Catalog, Stock & Roles</h2><p className="muted">Changes are applied directly to {selectedBot.name}'s database.</p></div><button className="outline" onClick={loadManagement} disabled={busy==='manage'}><RefreshCw size={15}/> Load / Refresh</button></div>
        <div className="manage-tabs"><button className={manageTab==='catalog'?'active':''} onClick={()=>setManageTab('catalog')}>Catalog</button><button className={manageTab==='inventory'?'active':''} onClick={()=>setManageTab('inventory')}>Local Key Stock ({inventory.length})</button><button className={manageTab==='roles'?'active':''} onClick={()=>setManageTab('roles')}>User & Role Management ({roleUsers.length})</button></div>
        {!manageData&&manageTab==='catalog'&&<div className="empty compact"><b>Load live catalog</b><p>Fetch current categories and products from the connected bot database.</p></div>}
        {manageData&&manageTab==='catalog'&&<>
          {(manageData.games||[]).map(g=>{const cats=(manageData.categories||[]).filter(c=>c.game===g);return <div className="manage-game" key={g}><h3>🎮 {g}</h3><div className="manage-categories">{cats.map(c=><div className="manage-category" key={`${g}-${c.name}`}><div><b>{categoryIcon(c.name)} {c.name}</b><small>{c.count||0} products</small></div><div className="inline-actions"><button className="outline small" onClick={()=>renameManagedCategory(g,c.name)}>Rename</button><button className="outline small danger-text" onClick={()=>deleteManagedCategory(g,c.name)}>Delete</button></div></div>)}</div></div>})}
          <div className="manage-toolbar"><b>Products ({filteredManaged.length})</b><div className="manage-filters"><div className="searchbox"><Search size={15}/><input placeholder="Search products, game, category…" value={manageSearch} onChange={e=>{setManageSearch(e.target.value);setManagePage(1)}}/></div><select className="category-select" value={pageSize} onChange={e=>{setPageSize(Number(e.target.value));setManagePage(1);setInventoryPage(1);setRolePage(1);setCatalogPage(1)}}><option value={10}>10 / page</option><option value={25}>25 / page</option><option value={50}>50 / page</option></select></div><div className="inline-actions"><button className="outline small" onClick={()=>setManageSelected(Object.fromEntries((manageData.products||[]).map(p=>[p.id,true])))}>Select all</button><button className="outline small" onClick={()=>setManageSelected({})}>Clear</button><button className="outline small" onClick={moveSelectedProducts}>Move selected</button><button className="outline small danger-text" onClick={deleteSelectedProducts}>Delete selected</button></div></div>
          <div className="manage-product-list">{visibleManaged.map(p=><div className="manage-product" key={p.id}><input type="checkbox" checked={!!manageSelected[p.id]} onChange={e=>setManageSelected(v=>({...v,[p.id]:e.target.checked}))}/><div className="manage-product-info"><b>{p.name}</b><small>{p.game} · {categoryIcon(p.category)} {p.category} · ID {p.id} · {p.listing_source||'MANUAL'}</small>{(p.plans||[]).map(pl=><div className="manage-plan" key={pl.id}><span>{pl.duration} · PID {pl.pid||'Manual'}</span><span>User {money(pl.user_price)} · Seller {money(pl.seller_price)} · Reseller {money(pl.reseller_price)}</span><span>Stock: {pl.available} available / {pl.sold} sold / {pl.expired} expired</span><button className="outline small" onClick={()=>editManagedPlan(p,pl)}>Edit prices</button></div>)}</div><button className="outline small" onClick={()=>renameManagedProduct(p)}>Rename</button><button className="outline small danger-text" onClick={()=>manageAction(`products/${p.id}`,'DELETE',null,`Permanently delete ${p.name}, its plans and local keys?`) }>Delete</button></div>)}</div>{pager(managePage,setManagePage,filteredManaged.length)}
        </>}
        {manageTab==='inventory'&&<div className="inventory-wrap"><div className="manage-toolbar"><b>Local keys ({filteredInventory.length} shown · latest {inventory.length} loaded)</b><div className="manage-filters"><div className="searchbox"><Search size={15}/><input placeholder="Search key, product, PID…" value={inventorySearch} onChange={e=>{setInventorySearch(e.target.value);setInventoryPage(1)}}/></div><select className="category-select" value={inventoryStatus} onChange={e=>{setInventoryStatus(e.target.value);setInventoryPage(1)}}><option value="ALL">All statuses</option><option>AVAILABLE</option><option>SOLD</option><option>EXPIRED</option></select></div><div className="inline-actions"><span className="muted">Key values are admin-only</span><button className="primary small" onClick={addStockKeys}>+ Add stock</button></div></div><div className="stock-summary">{['AVAILABLE','SOLD','EXPIRED'].map(st=><span key={st}>{st}<b>{inventorySummary.filter(x=>x.status===st).reduce((n,x)=>n+Number(x.count||0),0)}</b></span>)}</div><div className="inventory-list">{visibleInventory.map(k=><div className="inventory-row" key={k.key_id}><div><b>{k.product_name} · {k.duration}</b><small>{k.game} / {k.category} · Plan #{k.plan_id||'—'} · PID {k.pid||'—'}</small><code>{k.key_text}</code></div><div className="inventory-actions"><small>Key #{k.key_id}</small><select value={k.status} onChange={e=>updateStockStatus(k,e.target.value)}><option>AVAILABLE</option><option>SOLD</option><option>EXPIRED</option></select><button className="outline small danger-text" onClick={()=>deleteStockKey(k)}>Delete</button></div></div>)}</div></div>}
        {manageTab==='roles'&&<div className="role-list"><p className="muted">Promote or downgrade seller/reseller accounts. Role changes apply immediately; registration fees and wallet cashback are not charged from this admin override.</p><div className="manage-toolbar"><div className="searchbox"><Search size={15}/><input placeholder="Search username, name or ID…" value={roleSearch} onChange={e=>{setRoleSearch(e.target.value);setRolePage(1)}}/></div><select className="category-select" value={roleFilter} onChange={e=>{setRoleFilter(e.target.value);setRolePage(1)}}><option value="ALL">All roles</option><option value="user">Normal User</option><option value="seller">Seller</option><option value="reseller">Reseller</option></select></div>{visibleUsers.map(u=><div className="role-row" key={u.user_id}><div><b>{u.full_name||u.username||u.user_id}</b><small>@{u.username||'no-username'} · ID {u.user_id} · Wallet {money(u.wallet_balance)}</small></div><span className="pill">{u.role}</span><select value={u.role} onChange={e=>updateManagedRole(u,e.target.value)}><option value="seller">Seller</option><option value="reseller">Reseller</option><option value="user">Normal User</option></select></div>)}{pager(rolePage,setRolePage,filteredUsers.length)}</div>}
      </section>}
      <section className="panel"><div className="panel-head"><div><h2>Recent activity</h2><p className="muted">Connection tests, catalog fetches and listing updates.</p></div></div>{logs.length===0?<p className="muted">No activity yet.</p>:<div className="log-list">{logs.slice(0,12).map(log=><div className="log-row" key={log.id}><div className={`log-icon ${log.status==='SUCCESS'?'ok':'bad'}`}>{log.status==='SUCCESS'?<CheckCircle2 size={16}/>:<CircleAlert size={16}/>}</div><div className="log-copy"><b>{log.action.replaceAll('_',' ')}</b><small>{log.bot_name||'Disconnected bot'} · {new Date(log.created_at).toLocaleString()}</small></div><span className={`status ${log.status==='SUCCESS'?'online':'offline'}`}>{log.status}</span></div>)}</div>}</section>
    </main>
    {confirmDialog&&<div className="modal-backdrop" role="presentation"><div className="modal confirm-modal" role="alertdialog" aria-modal="true"><div className="modal-head"><div><div className="eyebrow">PLEASE CONFIRM</div><h2>Are you sure?</h2></div><button type="button" className="icon-btn" onClick={()=>closeConfirm(false)}><X/></button></div><p>{confirmDialog}</p><div className="modal-actions"><button className="outline" onClick={()=>closeConfirm(false)}>Cancel</button><button className="danger-button" onClick={()=>closeConfirm(true)}>Confirm action</button></div></div></div>}
    {modal&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(false);}}><form className="modal" onSubmit={connectBot}><div className="modal-head"><div><div className="eyebrow">NEW CONNECTION</div><h2>Connect a bot</h2><p className="muted">Use the bot's deployed HTTPS API base URL and its Central Manager Secret API Key.</p></div><button type="button" className="icon-btn" onClick={()=>setModal(false)}><X/></button></div><label>Bot display name<input required value={connect.name} onChange={e=>setConnect({...connect,name:e.target.value})} placeholder="Second Bot"/></label><label>Bot API URL<input required type="url" value={connect.apiUrl} onChange={e=>setConnect({...connect,apiUrl:e.target.value})} placeholder="https://secondbot.up.railway.app"/></label><label>Secret API Key<input required type="password" value={connect.secretKey} onChange={e=>setConnect({...connect,secretKey:e.target.value})} placeholder="Paste the bot's CENTRAL_MANAGER_API_KEY"/></label><div className="alert info"><KeyRound size={16}/>The key must already be configured on the target bot server. It is encrypted before being saved.</div>{error&&<div className="alert error">{error}</div>}<div className="modal-actions"><button type="button" className="outline" onClick={()=>setModal(false)}>Cancel</button><button className="primary" disabled={busy==='connect'}>{busy==='connect'?<LoaderCircle className="spin" size={16}/>:<Link2 size={16}/>} Verify & Connect</button></div></form></div>}
  </div>;
}
