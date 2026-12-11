CREATE TABLE IF NOT EXISTS connected_bots (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  api_url TEXT NOT NULL,
  bot_username VARCHAR(100),
  telegram_bot_id BIGINT,
  catalog_mode VARCHAR(80) NOT NULL DEFAULT 'category_product_plan',
  secret_ciphertext TEXT NOT NULL,
  secret_iv TEXT NOT NULL,
  secret_tag TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'CONNECTED',
  last_checked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_connected_bots_api_url ON connected_bots (lower(api_url));
CREATE TABLE IF NOT EXISTS manager_logs (
  id BIGSERIAL PRIMARY KEY,
  bot_id BIGINT REFERENCES connected_bots(id) ON DELETE SET NULL,
  action VARCHAR(60) NOT NULL,
  status VARCHAR(20) NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_manager_logs_created_at ON manager_logs(created_at DESC);


-- Additive per-bot capability settings. Existing bot records and data are untouched.
CREATE TABLE IF NOT EXISTS bot_feature_settings (
  bot_id BIGINT PRIMARY KEY REFERENCES connected_bots(id) ON DELETE CASCADE,
  config JSONB NOT NULL DEFAULT '{
    "catalog": {"mode":"category_product_plan","game_selection":false},
    "roles": {"user":true,"seller":true,"reseller":true},
    "features": {"wallet":true,"local_stock":true,"auto_listing":true,"bulk_listing":true},
    "price_sources": {"user":"userprice","seller":"price","reseller":"reseller_price"},
    "price_adjustments": {"user":0,"seller":0,"reseller":0}
  }'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
