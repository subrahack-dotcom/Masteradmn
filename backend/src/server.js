import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import jwt from 'jsonwebtoken';
import pg from 'pg';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { Pool } = pg;
const required = ['DATABASE_URL','CENTRAL_ADMIN_USERNAME','CENTRAL_ADMIN_PASSWORD','CENTRAL_JWT_SECRET','BOT_SECRET_ENCRYPTION_KEY'];
for (const key of required) if (!process.env[key]) throw new Error(`${key} is required`);
const encKey = Buffer.from(process.env.BOT_SECRET_ENCRYPTION_KEY, 'hex');
if (encKey.length !== 32) throw new Error('BOT_SECRET_ENCRYPTION_KEY must be exactly 64 hex characters (32 bytes)');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL.includes('localhost') ? false : { rejectUnauthorized: false }, max: 5, idleTimeoutMillis: 30000, connectionTimeoutMillis: 10000 });
const schema = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
await pool.query(schema);

const app = express();
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
const origins = (process.env.CORS_ORIGINS || '').split(',').map(x => x.trim()).filter(Boolean);
app.use(cors({ origin(origin, cb) { if (!origin || !origins.length || origins.includes(origin)) return cb(null, true); cb(new Error('Origin not allowed')); }, credentials: false }));
app.use(express.json({ limit: '1mb' }));

function encryptSecret(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encKey, iv);
  const ciphertext = Buffer.concat([cipher.update(String(value), 'utf8'), cipher.final()]);
  return { ciphertext: ciphertext.toString('base64'), iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64') };
}
function decryptSecret(row) {
  const decipher = crypto.createDecipheriv('aes-256-gcm', encKey, Buffer.from(row.secret_iv, 'base64'));
  decipher.setAuthTag(Buffer.from(row.secret_tag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(row.secret_ciphertext, 'base64')), decipher.final()]).toString('utf8');
}
function tokenFor(req) {
  const header = req.headers.authorization || '';
  return header.toLowerCase().startsWith('bearer ') ? header.slice(7) : '';
}
function auth(req, res, next) {
  try {
    const raw = tokenFor(req);
    if (!raw) return res.status(401).json({ ok: false, error: 'Authentication required' });
    req.admin = jwt.verify(raw, process.env.CENTRAL_JWT_SECRET, { issuer: 'panel-army-central-manager' });
    next();
  } catch { return res.status(401).json({ ok: false, error: 'Session expired. Please sign in again.' }); }
}
function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a,b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80:') || v.startsWith('::ffff:127.') || v.startsWith('::ffff:10.');
  }
  return true;
}
async function validateBotUrl(value) {
  let u;
  try { u = new URL(String(value || '').trim()); } catch { throw new Error('Enter a valid HTTPS API URL.'); }
  if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash) throw new Error('Bot API URL must be a clean HTTPS base URL.');
  const host = u.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) throw new Error('Private/local bot URLs are not allowed.');
  if (net.isIP(host)) { if (isPrivateIp(host)) throw new Error('Private IP addresses are not allowed.'); }
  else {
    const addresses = await dns.lookup(host, { all: true });
    if (!addresses.length || addresses.some(x => isPrivateIp(x.address))) throw new Error('Bot URL resolves to a private or unsupported address.');
  }
  return u.toString().replace(/\/$/, '');
}
async function remoteCall(bot, endpoint, { method = 'GET', body, query = '' } = {}) {
  const base = await validateBotUrl(bot.api_url);
  const secret = decryptSecret(bot);
  const url = `${base}${endpoint}${query}`;
  const response = await fetch(url, {
    method,
    headers: { 'Authorization': `Bearer ${secret}`, 'Accept': 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
    redirect: 'error',
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload?.ok === false) throw new Error(payload?.error || payload?.message || `Connected bot returned HTTP ${response.status}`);
  return payload;
}
async function logAction(botId, action, status, details = {}) {
  await pool.query('INSERT INTO manager_logs(bot_id,action,status,details) VALUES($1,$2,$3,$4::jsonb)', [botId, action, status, JSON.stringify(details)]);
}
async function getBot(id) {
  const { rows } = await pool.query('SELECT * FROM connected_bots WHERE id=$1', [id]);
  return rows[0] || null;
}

app.get('/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ ok: true, service: 'central-manager-api', database: 'ok' }); }
  catch { res.status(503).json({ ok: false, database: 'unavailable' }); }
});
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const a = Buffer.from(String(username || ''));
  const b = Buffer.from(String(process.env.CENTRAL_ADMIN_USERNAME));
  const c = Buffer.from(String(password || ''));
  const d = Buffer.from(String(process.env.CENTRAL_ADMIN_PASSWORD));
  const valid = a.length === b.length && c.length === d.length && crypto.timingSafeEqual(a, b) && crypto.timingSafeEqual(c, d);
  if (!valid) return res.status(401).json({ ok: false, error: 'Invalid username or password.' });
  const accessToken = jwt.sign({ sub: 'central-admin', username: process.env.CENTRAL_ADMIN_USERNAME }, process.env.CENTRAL_JWT_SECRET, { expiresIn: '12h', issuer: 'panel-army-central-manager' });
  res.json({ ok: true, accessToken, username: process.env.CENTRAL_ADMIN_USERNAME });
});

app.get('/api/bots', auth, async (_req, res) => {
  const { rows } = await pool.query('SELECT id,name,api_url,bot_username,telegram_bot_id,catalog_mode,status,last_checked_at,created_at FROM connected_bots ORDER BY created_at DESC');
  res.json({ ok: true, bots: rows });
});
app.post('/api/bots/connect', auth, async (req, res) => {
  const { name, apiUrl, secretKey } = req.body || {};
  if (!String(name || '').trim() || String(name).length > 120 || !String(secretKey || '').trim().length) return res.status(400).json({ ok: false, error: 'Bot name and a Secret API Key is required.' });
  try {
    const cleanUrl = await validateBotUrl(apiUrl);
    // Encrypt once, then verify the remote endpoint before saving credentials.
    const originalEncrypt = encryptSecret(secretKey);
    const secretBot = { api_url: cleanUrl, secret_ciphertext: originalEncrypt.ciphertext, secret_iv: originalEncrypt.iv, secret_tag: originalEncrypt.tag };
    const check = await remoteCall(secretBot, '/central-manager/capabilities');
    const data = check.data || {};
    const { rows } = await pool.query(
      `INSERT INTO connected_bots(name,api_url,bot_username,telegram_bot_id,catalog_mode,secret_ciphertext,secret_iv,secret_tag,status,last_checked_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,'CONNECTED',NOW())
       ON CONFLICT ((lower(api_url))) DO UPDATE SET name=EXCLUDED.name,bot_username=EXCLUDED.bot_username,telegram_bot_id=EXCLUDED.telegram_bot_id,catalog_mode=EXCLUDED.catalog_mode,secret_ciphertext=EXCLUDED.secret_ciphertext,secret_iv=EXCLUDED.secret_iv,secret_tag=EXCLUDED.secret_tag,status='CONNECTED',last_checked_at=NOW(),updated_at=NOW()
       RETURNING id,name,api_url,bot_username,telegram_bot_id,catalog_mode,status,last_checked_at,created_at`,
      [String(name).trim(), cleanUrl, data.username || null, data.bot_id || null, data.catalog_mode || 'category_product_plan', originalEncrypt.ciphertext, originalEncrypt.iv, originalEncrypt.tag]
    );
    await logAction(rows[0].id, 'BOT_CONNECTED', 'SUCCESS', { bot_username: data.username || null, catalog_mode: data.catalog_mode || null });
    res.json({ ok: true, bot: rows[0] });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message || 'Could not connect this bot.' });
  }
});
app.delete('/api/bots/:id', auth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ ok: false, error: 'Invalid bot ID.' });
  await logAction(id, 'BOT_DISCONNECTED', 'SUCCESS', {});
  await pool.query('DELETE FROM connected_bots WHERE id=$1', [id]);
  res.json({ ok: true });
});
app.post('/api/bots/:id/test', auth, async (req, res) => {
  const bot = await getBot(Number(req.params.id));
  if (!bot) return res.status(404).json({ ok: false, error: 'Bot not found.' });
  try {
    const result = await remoteCall(bot, '/central-manager/capabilities');
    await pool.query("UPDATE connected_bots SET status='CONNECTED',last_checked_at=NOW(),updated_at=NOW() WHERE id=$1", [bot.id]);
    await logAction(bot.id, 'CONNECTION_TEST', 'SUCCESS', { username: result.data?.username || null });
    res.json({ ok: true, data: result.data || {} });
  } catch (err) {
    await pool.query("UPDATE connected_bots SET status='OFFLINE',last_checked_at=NOW(),updated_at=NOW() WHERE id=$1", [bot.id]);
    await logAction(bot.id, 'CONNECTION_TEST', 'FAILED', { error: err.message });
    res.status(502).json({ ok: false, error: err.message });
  }
});
app.post('/api/bots/:id/catalog', auth, async (req, res) => {
  const bot = await getBot(Number(req.params.id));
  if (!bot) return res.status(404).json({ ok: false, error: 'Bot not found.' });
  try {
    const includeGlory = req.body?.includeGlory !== false;
    const result = await remoteCall(bot, '/central-manager/catalog', { query: includeGlory ? '?include=glory' : '' });
    const products = result.data?.products || [];
    await logAction(bot.id, 'CATALOG_FETCH', 'SUCCESS', { product_records: products.length, include_glory: includeGlory });
    res.json({ ok: true, currency: result.data?.currency || 'INR', products });
  } catch (err) {
    await logAction(bot.id, 'CATALOG_FETCH', 'FAILED', { error: err.message });
    res.status(502).json({ ok: false, error: err.message });
  }
});
app.post('/api/bots/:id/preview', auth, async (req, res) => {
  const bot = await getBot(Number(req.params.id));
  if (!bot) return res.status(404).json({ ok: false, error: 'Bot not found.' });
  try {
    const settings = await pool.query('SELECT config FROM bot_feature_settings WHERE bot_id=$1', [bot.id]);
    const config = settings.rows[0]?.config || {};
    const body = { ...(req.body || {}), price_sources: config.price_sources || req.body?.price_sources, price_adjustments: config.price_adjustments || req.body?.price_adjustments };
    const result = await remoteCall(bot, '/central-manager/listing/preview', { method: 'POST', body });
    await logAction(bot.id, 'LISTING_PREVIEW', 'SUCCESS', { selected_count: result.data?.selected_count || 0 });
    res.json({ ok: true, data: result.data || {} });
  } catch (err) {
    await logAction(bot.id, 'LISTING_PREVIEW', 'FAILED', { error: err.message });
    res.status(502).json({ ok: false, error: err.message });
  }
});
app.post('/api/bots/:id/apply', auth, async (req, res) => {
  const bot = await getBot(Number(req.params.id));
  if (!bot) return res.status(404).json({ ok: false, error: 'Bot not found.' });
  try {
    const settings = await pool.query('SELECT config FROM bot_feature_settings WHERE bot_id=$1', [bot.id]);
    if (settings.rows[0]?.config?.features?.auto_listing === false) {
      return res.status(403).json({ ok:false, error:'Automatic listing is disabled for this bot in Bot Configuration.' });
    }
    const config = settings.rows[0]?.config || {};
    const body = { ...(req.body || {}), price_sources: config.price_sources || req.body?.price_sources, price_adjustments: config.price_adjustments || req.body?.price_adjustments };
    const result = await remoteCall(bot, '/central-manager/listing/apply', { method: 'POST', body });
    await logAction(bot.id, 'LISTING_APPLY', 'SUCCESS', result.data || {});
    res.json({ ok: true, data: result.data || {} });
  } catch (err) {
    await logAction(bot.id, 'LISTING_APPLY', 'FAILED', { error: err.message });
    res.status(502).json({ ok: false, error: err.message });
  }
});
async function callManage(req, res, path, method='GET') {
  const bot = await getBot(Number(req.params.id));
  if (!bot) return res.status(404).json({ ok:false, error:'Bot not found.' });
  try {
    const result = await remoteCall(bot, path, { method, body: ['POST','PATCH','PUT'].includes(method) ? (req.body || {}) : undefined });
    await logAction(bot.id, `MANAGE_${method}`, 'SUCCESS', { path });
    res.json(result);
  } catch (err) {
    await logAction(bot.id, `MANAGE_${method}`, 'FAILED', { path, error:err.message });
    res.status(502).json({ ok:false, error:err.message });
  }
}
app.get('/api/bots/:id/manage/catalog', auth, (req,res)=>callManage(req,res,'/central-manager/manage/catalog'+(req.query.game?'?game='+encodeURIComponent(req.query.game):'')));
app.post('/api/bots/:id/manage/category/rename', auth, (req,res)=>callManage(req,res,'/central-manager/manage/category/rename','POST'));
app.post('/api/bots/:id/manage/category/delete', auth, (req,res)=>callManage(req,res,'/central-manager/manage/category/delete','POST'));
app.patch('/api/bots/:id/manage/products/:productId', auth, (req,res)=>callManage(req,res,`/central-manager/manage/products/${encodeURIComponent(req.params.productId)}`,'PATCH'));
app.delete('/api/bots/:id/manage/products/:productId', auth, (req,res)=>callManage(req,res,`/central-manager/manage/products/${encodeURIComponent(req.params.productId)}`,'DELETE'));
app.patch('/api/bots/:id/manage/plans/:planId', auth, (req,res)=>callManage(req,res,`/central-manager/manage/plans/${encodeURIComponent(req.params.planId)}`,'PATCH'));
app.post('/api/bots/:id/manage/products/move', auth, (req,res)=>callManage(req,res,'/central-manager/manage/products/move','POST'));
async function requireBotFeature(req, res, feature) {
  const id = Number(req.params.id);
  const bot = await getBot(id);
  if (!bot) { res.status(404).json({ ok:false, error:'Bot not found.' }); return false; }
  const { rows } = await pool.query('SELECT config FROM bot_feature_settings WHERE bot_id=$1', [id]);
  if (rows[0]?.config?.features?.[feature] === false) {
    res.status(403).json({ ok:false, error:`${feature.replaceAll('_',' ')} is disabled for this bot in Bot Configuration.` });
    return false;
  }
  return true;
}
app.get('/api/bots/:id/manage/inventory', auth, async (req,res)=>{ if(await requireBotFeature(req,res,'local_stock')) return callManage(req,res,'/central-manager/manage/inventory?limit=2000'); });
app.get('/api/bots/:id/manage/roles', auth, (req,res)=>callManage(req,res,'/central-manager/manage/roles'));
app.patch('/api/bots/:id/manage/inventory/:keyId', auth, async (req,res)=>{ if(await requireBotFeature(req,res,'local_stock')) return callManage(req,res,`/central-manager/manage/inventory/${encodeURIComponent(req.params.keyId)}`,'PATCH'); });
app.delete('/api/bots/:id/manage/inventory/:keyId', auth, async (req,res)=>{ if(await requireBotFeature(req,res,'local_stock')) return callManage(req,res,`/central-manager/manage/inventory/${encodeURIComponent(req.params.keyId)}`,'DELETE'); });
app.post('/api/bots/:id/manage/inventory', auth, async (req,res)=>{ if(await requireBotFeature(req,res,'local_stock')) return callManage(req,res,'/central-manager/manage/inventory','POST'); });
app.patch('/api/bots/:id/manage/roles/:userId', auth, async (req,res)=>{
  const role = String(req.body?.role || '').toLowerCase();
  if (!['user','seller','reseller'].includes(role)) return res.status(400).json({ok:false,error:'Invalid role.'});
  const { rows } = await pool.query('SELECT config FROM bot_feature_settings WHERE bot_id=$1', [Number(req.params.id)]);
  const roles = rows[0]?.config?.roles;
  if (roles && roles[role] === false) return res.status(403).json({ok:false,error:`The ${role} role is disabled for this bot.`});
  return callManage(req,res,`/central-manager/manage/roles/${encodeURIComponent(req.params.userId)}`,'PATCH');
});

app.post('/api/bulk/bots/apply', auth, async (req, res) => {
  const ids = Array.isArray(req.body?.bot_ids) ? [...new Set(req.body.bot_ids.map(Number).filter(x => Number.isInteger(x) && x > 0))] : [];
  if (!ids.length || ids.length > 30) return res.status(400).json({ ok: false, error: 'Select between 1 and 30 bots.' });
  const outcomes = [];
  for (const id of ids) {
    const bot = await getBot(id);
    if (!bot) { outcomes.push({ bot_id: id, status: 'FAILED', error: 'Bot not found.' }); continue; }
    try {
      const settingsResult = await pool.query('SELECT config FROM bot_feature_settings WHERE bot_id=$1', [id]);
      const config = settingsResult.rows[0]?.config || {
        catalog: { mode: bot.catalog_mode || 'category_product_plan' },
        features: { bulk_listing: true }
      };
      if (config.features?.bulk_listing === false || config.features?.auto_listing === false) {
        const outcome = { bot_id: id, bot_name: bot.name, status: 'SKIPPED', reason: 'Bulk or automatic listing is disabled for this bot.' };
        outcomes.push(outcome); await logAction(id, 'BULK_LISTING_APPLY', 'SKIPPED', outcome); continue;
      }
      // A category-only bot must not receive a game filter copied from another bot.
      const listing = { ...(req.body?.listing || {}), price_sources: config.price_sources || req.body?.listing?.price_sources, price_adjustments: config.price_adjustments || req.body?.listing?.price_adjustments };
      if (config.catalog?.mode !== 'game_category_product_plan') delete listing.game;
      // Preview against each target's own catalog before publishing the same PID selection.
      const preview = await remoteCall(bot, '/central-manager/listing/preview', { method: 'POST', body: listing });
      const selectedCount = Number(preview.data?.selected_count || 0);
      if (!selectedCount) {
        const outcome = { bot_id: id, bot_name: bot.name, status: 'SKIPPED', reason: 'No matching catalog plans on this bot.' };
        outcomes.push(outcome); await logAction(id, 'BULK_LISTING_APPLY', 'SKIPPED', outcome); continue;
      }
      const applied = await remoteCall(bot, '/central-manager/listing/apply', { method: 'POST', body: listing });
      const outcome = { bot_id: id, bot_name: bot.name, status: 'SUCCESS', data: applied.data || {} };
      outcomes.push(outcome); await logAction(id, 'BULK_LISTING_APPLY', 'SUCCESS', outcome.data);
    } catch (err) {
      const outcome = { bot_id: id, bot_name: bot.name, status: 'FAILED', error: err.message };
      outcomes.push(outcome); await logAction(id, 'BULK_LISTING_APPLY', 'FAILED', { error: err.message });
    }
  }
  res.json({ ok: true, outcomes });
});

const DEFAULT_BOT_CONFIG = {
  catalog: { mode: 'category_product_plan', game_selection: false },
  roles: { user: true, seller: true, reseller: true },
  features: { wallet: true, local_stock: true, auto_listing: true, bulk_listing: true },
  price_sources: { user: 'userprice', seller: 'price', reseller: 'reseller_price' },
  price_adjustments: { user: 0, seller: 0, reseller: 0 }
};
function normalizeBotConfig(input = {}) {
  const mode = ['game_category_product_plan', 'category_product_plan'].includes(input?.catalog?.mode)
    ? input.catalog.mode : DEFAULT_BOT_CONFIG.catalog.mode;
  const roles = input?.roles || {};
  const features = input?.features || {};
  const adjustments = input?.price_adjustments || {};
  const user = roles.user !== false;
  const seller = roles.seller === true;
  const reseller = roles.reseller === true;
  return {
    catalog: { mode, game_selection: mode === 'game_category_product_plan' && input?.catalog?.game_selection !== false },
    roles: { user, seller, reseller },
    features: {
      wallet: features.wallet === true,
      local_stock: features.local_stock === true,
      auto_listing: features.auto_listing !== false,
      bulk_listing: features.bulk_listing === true
    },
    price_sources: Object.fromEntries(['user','seller','reseller'].map(role => [role, ['price','userprice','reseller_price'].includes(input?.price_sources?.[role]) ? input.price_sources[role] : DEFAULT_BOT_CONFIG.price_sources[role]])),
    price_adjustments: Object.fromEntries(['user','seller','reseller'].map(role => { const raw = adjustments[role]; const n = raw === '' || raw == null ? 0 : Number(raw); return [role, Math.max(-100000, Math.min(100000, Number.isFinite(n) ? n : 0))]; }))
  };
}
app.get('/api/bots/:id/settings', auth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ ok:false, error:'Invalid bot ID.' });
  const bot = await getBot(id);
  if (!bot) return res.status(404).json({ ok:false, error:'Bot not found.' });
  const { rows } = await pool.query('SELECT config,updated_at FROM bot_feature_settings WHERE bot_id=$1', [id]);
  const config = rows[0]?.config || {
    ...DEFAULT_BOT_CONFIG,
    catalog: { mode: bot.catalog_mode || 'category_product_plan', game_selection: (bot.catalog_mode || 'category_product_plan') === 'game_category_product_plan' }
  };
  res.json({ ok:true, config, updated_at: rows[0]?.updated_at || null });
});
app.put('/api/bots/:id/settings', auth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ ok:false, error:'Invalid bot ID.' });
  const bot = await getBot(id);
  if (!bot) return res.status(404).json({ ok:false, error:'Bot not found.' });
  const config = normalizeBotConfig(req.body || {});
  if (!config.roles.user && !config.roles.seller && !config.roles.reseller)
    return res.status(400).json({ ok:false, error:'At least one user role must remain enabled.' });
  const { rows } = await pool.query(
    `INSERT INTO bot_feature_settings(bot_id,config,updated_at) VALUES($1,$2::jsonb,NOW())
     ON CONFLICT(bot_id) DO UPDATE SET config=EXCLUDED.config,updated_at=NOW()
     RETURNING config,updated_at`,
    [id, JSON.stringify(config)]
  );
  await pool.query('UPDATE connected_bots SET catalog_mode=$2,updated_at=NOW() WHERE id=$1', [id, config.catalog.mode]);
  await logAction(id, 'BOT_FEATURE_SETTINGS_UPDATED', 'SUCCESS', { config: rows[0].config });
  res.json({ ok:true, config: rows[0].config, updated_at: rows[0].updated_at });
});

app.get('/api/logs', auth, async (_req, res) => {
  const { rows } = await pool.query(`SELECT l.id,l.bot_id,b.name AS bot_name,l.action,l.status,l.details,l.created_at FROM manager_logs l LEFT JOIN connected_bots b ON b.id=l.bot_id ORDER BY l.created_at DESC LIMIT 100`);
  res.json({ ok: true, logs: rows });
});

const port = Number(process.env.PORT || 8080);
app.listen(port, '0.0.0.0', () => console.log(`Panel Army Central Manager API listening on ${port}`));
