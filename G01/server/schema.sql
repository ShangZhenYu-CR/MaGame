-- MaGame《荒岛养人鱼》联机权威数据库结构 (SQLite / 兼容 PostgreSQL 迁移)

CREATE TABLE IF NOT EXISTS players (
  player_id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  talent TEXT NOT NULL DEFAULT 'purifier',
  region TEXT NOT NULL DEFAULT 'timber',
  mermaid_stage INTEGER NOT NULL DEFAULT 0,
  fleet_power INTEGER NOT NULL DEFAULT 40,
  crit_charges INTEGER NOT NULL DEFAULT 1,
  last_utc_ms INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

-- 统一原子背包表（含资源、地块凭证、六阶未开封宝箱）
CREATE TABLE IF NOT EXISTS inventory (
  player_id TEXT NOT NULL,
  item_key TEXT NOT NULL,
  qty INTEGER NOT NULL DEFAULT 0 CHECK (qty >= 0),
  PRIMARY KEY (player_id, item_key),
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

-- 纯自由以物易物挂单表（无通用货币，支持世界频道实时卡片与大区异步挂单）
CREATE TABLE IF NOT EXISTS barter_orders (
  order_id INTEGER PRIMARY KEY AUTOINCREMENT,
  seller_id TEXT NOT NULL,
  seller_name TEXT NOT NULL,
  region TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'world', -- 'world' | 'market'
  give_item TEXT NOT NULL,
  give_qty INTEGER NOT NULL CHECK (give_qty > 0),
  want_item TEXT NOT NULL,
  want_qty INTEGER NOT NULL CHECK (want_qty > 0),
  status TEXT NOT NULL DEFAULT 'OPEN', -- 'OPEN' | 'FILLED' | 'CANCELLED'
  buyer_id TEXT,
  created_at INTEGER NOT NULL,
  filled_at INTEGER
);

-- 公共海域·古代海神神庙占领状态
CREATE TABLE IF NOT EXISTS temple_state (
  temple_id INTEGER PRIMARY KEY CHECK (temple_id = 1),
  owner_id TEXT,
  owner_name TEXT NOT NULL DEFAULT '海神守卫',
  defense_power INTEGER NOT NULL DEFAULT 120,
  captured_at INTEGER NOT NULL
);

INSERT OR IGNORE INTO temple_state (temple_id, owner_id, owner_name, defense_power, captured_at)
VALUES (1, NULL, '海神守卫', 120, 0);
