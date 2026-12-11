-- MaGame《荒岛养人鱼》联机权威数据库结构 (SQLite / 兼容 PostgreSQL 迁移)

CREATE TABLE IF NOT EXISTS players (
  player_id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  sleep_title_unlocked INTEGER NOT NULL DEFAULT 0,
  sleep_title TEXT NOT NULL DEFAULT '',
  talent TEXT NOT NULL DEFAULT 'purifier',
  region TEXT NOT NULL DEFAULT 'timber',
  mermaid_stage INTEGER NOT NULL DEFAULT 0,
  fleet_power INTEGER NOT NULL DEFAULT 40,
  crit_charges INTEGER NOT NULL DEFAULT 1,
  last_utc_ms INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS player_credentials (
  player_id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS player_progress (
  player_id TEXT PRIMARY KEY,
  fishing_casts INTEGER NOT NULL DEFAULT 0,
  mermaid_unlocked INTEGER NOT NULL DEFAULT 0,
  purifier_stored REAL NOT NULL DEFAULT 2,
  purifier_level INTEGER NOT NULL DEFAULT 1,
  rod_level INTEGER NOT NULL DEFAULT 1,
  mermaid_speed INTEGER NOT NULL DEFAULT 1,
  mermaid_depth INTEGER NOT NULL DEFAULT 1,
  mermaid_capacity INTEGER NOT NULL DEFAULT 1,
  auto_fish INTEGER NOT NULL DEFAULT 1,
  auto_water INTEGER NOT NULL DEFAULT 1,
  turret_mode TEXT NOT NULL DEFAULT 'standard' CHECK (turret_mode IN ('standard', 'rapid', 'thunder')),
  auto_grill INTEGER NOT NULL DEFAULT 0,
  auto_grill_progress REAL NOT NULL DEFAULT 0,
  fishing_progress_ms REAL NOT NULL DEFAULT 0,
  salvage_progress_ms REAL NOT NULL DEFAULT 0,
  treasure_altar_progress_ms REAL NOT NULL DEFAULT 0,
  crit_progress_ms REAL NOT NULL DEFAULT 0,
  bait_charges INTEGER NOT NULL DEFAULT 0,
  barrier_charge_ms REAL NOT NULL DEFAULT 0,
  heater_charge_ms REAL NOT NULL DEFAULT 0,
  manan_stamina REAL NOT NULL DEFAULT 100,
  last_cast_ms INTEGER NOT NULL DEFAULT 0,
  last_simulated_ms INTEGER NOT NULL,
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS player_commands (
  player_id TEXT NOT NULL,
  command_id TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  response_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (player_id, command_id),
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS mermaid_state (
  player_id TEXT PRIMARY KEY,
  experience INTEGER NOT NULL DEFAULT 0,
  mood REAL NOT NULL DEFAULT 100,
  coral_boost INTEGER NOT NULL DEFAULT 0,
  beach_play_at INTEGER NOT NULL DEFAULT 0,
  dragon_ritual_ms REAL NOT NULL DEFAULT 0,
  form TEXT NOT NULL DEFAULT 'sea' CHECK (form IN ('sea', 'island')),
  salvage_focus TEXT NOT NULL DEFAULT 'balanced' CHECK (salvage_focus IN ('balanced', 'chest', 'tile')),
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS story_state (
  player_id TEXT PRIMARY KEY,
  stage INTEGER NOT NULL DEFAULT 0,
  water_crit INTEGER NOT NULL DEFAULT 0,
  rescue_gift INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS family_state (
  player_id TEXT PRIMARY KEY,
  manan_injury_until INTEGER NOT NULL DEFAULT 0,
  jiangling_injury_until INTEGER NOT NULL DEFAULT 0,
  manan_cold_ms REAL NOT NULL DEFAULT 0,
  jiangling_cold_ms REAL NOT NULL DEFAULT 0,
  manan_frost_ms REAL NOT NULL DEFAULT 0,
  jiangling_frost_ms REAL NOT NULL DEFAULT 0,
  bond_level INTEGER NOT NULL DEFAULT 1,
  bond_experience INTEGER NOT NULL DEFAULT 0,
  nursery INTEGER NOT NULL DEFAULT 0,
  care_remaining_ms REAL NOT NULL DEFAULT 14000,
  pity_bonus INTEGER NOT NULL DEFAULT 0,
  pending_at INTEGER,
  pending_rate REAL NOT NULL DEFAULT 0,
  pending_crit INTEGER NOT NULL DEFAULT 0,
  pending_silk INTEGER NOT NULL DEFAULT 0,
  pending_champagne INTEGER NOT NULL DEFAULT 0,
  pending_tide INTEGER NOT NULL DEFAULT 0,
  pending_robe INTEGER NOT NULL DEFAULT 0,
  pending_rabbit INTEGER NOT NULL DEFAULT 0,
  pending_fox INTEGER NOT NULL DEFAULT 0,
  pending_swan INTEGER NOT NULL DEFAULT 0,
  pending_dancer INTEGER NOT NULL DEFAULT 0,
  dancer_boost_from INTEGER NOT NULL DEFAULT 0,
  dancer_boost_until INTEGER NOT NULL DEFAULT 0,
  celebration_until INTEGER NOT NULL DEFAULT 0,
  wedding_boost_from INTEGER NOT NULL DEFAULT 0,
  wedding_boost_until INTEGER NOT NULL DEFAULT 0,
  wedding_next_from INTEGER NOT NULL DEFAULT 0,
  wedding_next_until INTEGER NOT NULL DEFAULT 0,
  feast_day INTEGER NOT NULL DEFAULT -1,
  late_sleep_pending INTEGER NOT NULL DEFAULT 0,
  wedding_used INTEGER NOT NULL DEFAULT 0,
  pending_wedding INTEGER NOT NULL DEFAULT 0,
  pregnancy_wedding INTEGER NOT NULL DEFAULT 0,
  pending_night_feast INTEGER NOT NULL DEFAULT 0,
  night_feast_wake_pending INTEGER NOT NULL DEFAULT 0,
  dao_boost_from INTEGER NOT NULL DEFAULT 0,
  dao_boost_until INTEGER NOT NULL DEFAULT 0,
  sleep_until INTEGER NOT NULL DEFAULT 0,
  pregnant_at INTEGER,
  pregnancy_quality INTEGER NOT NULL DEFAULT 0,
  pregnancy_wish_seed INTEGER NOT NULL DEFAULT 0,
  pregnancy_wish_slot INTEGER NOT NULL DEFAULT -1,
  pregnancy_listen_slot INTEGER NOT NULL DEFAULT -1,
  pregnancy_crit INTEGER NOT NULL DEFAULT 0,
  pregnancy_silk INTEGER NOT NULL DEFAULT 0,
  pregnancy_tide INTEGER NOT NULL DEFAULT 0,
  pregnancy_rabbit INTEGER NOT NULL DEFAULT 0,
  pregnancy_fox INTEGER NOT NULL DEFAULT 0,
  pregnancy_swan INTEGER NOT NULL DEFAULT 0,
  pregnancy_dancer INTEGER NOT NULL DEFAULT 0,
  pregnancy_night_feast INTEGER NOT NULL DEFAULT 0,
  postpartum_until INTEGER NOT NULL DEFAULT 0,
  nurse_care_until INTEGER NOT NULL DEFAULT 0,
  nurse_wake_pending INTEGER NOT NULL DEFAULT 0,
  onsen_boost_from INTEGER NOT NULL DEFAULT 0,
  onsen_boost_until INTEGER NOT NULL DEFAULT 0,
  jiangling_outfit TEXT NOT NULL DEFAULT 'default',
  manan_outfit TEXT NOT NULL DEFAULT 'default',
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS family_children (
  child_id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  name TEXT NOT NULL,
  trait TEXT NOT NULL,
  second_trait TEXT,
  inherited_talent TEXT NOT NULL DEFAULT 'purifier',
  stage INTEGER NOT NULL DEFAULT 0,
  growth_ms REAL NOT NULL DEFAULT 0,
  crit_remaining_ms REAL NOT NULL DEFAULT 3600000,
  crit_daily_migrated INTEGER NOT NULL DEFAULT 1,
  focus TEXT NOT NULL DEFAULT 'balanced',
  role TEXT NOT NULL DEFAULT 'none',
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS hero_arts (
  player_id TEXT PRIMARY KEY,
  body_level INTEGER NOT NULL DEFAULT 1,
  breath_level INTEGER NOT NULL DEFAULT 1,
  sense_level INTEGER NOT NULL DEFAULT 1,
  rod_tier INTEGER NOT NULL DEFAULT 0,
  bow_tier INTEGER NOT NULL DEFAULT 0,
  harpoon_owned INTEGER NOT NULL DEFAULT 0,
  weapon TEXT NOT NULL DEFAULT 'bow',
  cloak_level INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS mermaid_expedition (
  player_id TEXT PRIMARY KEY,
  stamina REAL NOT NULL DEFAULT 100,
  island_index INTEGER NOT NULL DEFAULT 0,
  return_at INTEGER,
  last_report INTEGER,
  last_loot TEXT,
  pending_loot TEXT NOT NULL DEFAULT '{}',
  target_kind TEXT NOT NULL DEFAULT 'mist',
  public_window INTEGER NOT NULL DEFAULT -1,
  public_power INTEGER NOT NULL DEFAULT 0,
  public_report TEXT,
  public_result TEXT,
  crew_ids TEXT NOT NULL DEFAULT '[]',
  mermaid_crew_ids TEXT NOT NULL DEFAULT '[]',
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS public_island_owners (
  window_id INTEGER NOT NULL,
  island_index INTEGER NOT NULL,
  owner_id TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  power INTEGER NOT NULL,
  captured_at INTEGER NOT NULL,
  PRIMARY KEY (window_id, island_index),
  FOREIGN KEY (owner_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS mermaid_mist (
  player_id TEXT PRIMARY KEY,
  island_index INTEGER NOT NULL DEFAULT 0,
  remaining REAL NOT NULL DEFAULT 90,
  cooldown REAL NOT NULL DEFAULT 0,
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS sea_encounter (
  player_id TEXT PRIMARY KEY,
  kind TEXT CHECK (kind IN ('bottle', 'darkbox', 'goldbox', 'mutation')),
  timer REAL NOT NULL DEFAULT 26,
  treasure_buff_until INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS island_combat (
  player_id TEXT PRIMARY KEY,
  active INTEGER NOT NULL DEFAULT 0 CHECK (active IN (0, 1)),
  kind TEXT NOT NULL DEFAULT 'mimic',
  archetype INTEGER NOT NULL DEFAULT 0,
  last_invasion_day INTEGER NOT NULL DEFAULT 0,
  invasion_day INTEGER NOT NULL DEFAULT 0,
  hp REAL NOT NULL DEFAULT 0,
  max_hp REAL NOT NULL DEFAULT 0,
  durability REAL NOT NULL DEFAULT 100,
  enemy_timer REAL NOT NULL DEFAULT 1.6,
  hero_timer REAL NOT NULL DEFAULT 1.4,
  pirate_timer REAL NOT NULL DEFAULT 1.4,
  mermaid_timer REAL NOT NULL DEFAULT 1,
  turret_timer REAL NOT NULL DEFAULT 0.8,
  enemy_angle REAL NOT NULL DEFAULT 0.6,
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS pending_invasions (
  player_id TEXT NOT NULL,
  day INTEGER NOT NULL,
  archetype INTEGER NOT NULL,
  PRIMARY KEY (player_id, day),
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS world_blood_moon_events (
  player_id TEXT NOT NULL,
  period INTEGER NOT NULL,
  PRIMARY KEY (player_id, period),
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS combat_reward_pending (
  player_id TEXT NOT NULL,
  item_key TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  PRIMARY KEY (player_id, item_key),
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS mermaid_breeding (
  player_id TEXT PRIMARY KEY,
  companion_owned INTEGER NOT NULL DEFAULT 0 CHECK (companion_owned IN (0, 1)),
  pearl_progress REAL NOT NULL DEFAULT 0,
  incubating_item TEXT NOT NULL DEFAULT 'mermaid',
  remaining REAL,
  focus TEXT NOT NULL DEFAULT 'balanced' CHECK (focus IN ('balanced', 'treasure', 'guard', 'spring')),
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS mermaid_offspring (
  offspring_id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id TEXT NOT NULL,
  roles TEXT NOT NULL,
  variant TEXT NOT NULL,
  stage INTEGER NOT NULL DEFAULT 0,
  experience REAL NOT NULL DEFAULT 0,
  ritual_ms REAL NOT NULL DEFAULT 0,
  form TEXT NOT NULL DEFAULT 'sea',
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS pet_state (
  player_id TEXT NOT NULL,
  species TEXT NOT NULL CHECK (species IN ('turtle', 'gull', 'octo')),
  owned INTEGER NOT NULL DEFAULT 0 CHECK (owned IN (0, 1)),
  generation INTEGER NOT NULL DEFAULT 0 CHECK (generation >= 0),
  PRIMARY KEY (player_id, species),
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

-- 统一原子背包表（含资源、地块凭证、六阶未开封宝箱）
CREATE TABLE IF NOT EXISTS inventory (
  player_id TEXT NOT NULL,
  item_key TEXT NOT NULL,
  qty REAL NOT NULL DEFAULT 0 CHECK (qty >= 0),
  PRIMARY KEY (player_id, item_key),
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS offline_storage (
  player_id TEXT NOT NULL,
  item_key TEXT NOT NULL,
  qty REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (player_id, item_key),
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS offline_session (
  player_id TEXT PRIMARY KEY,
  started_ms INTEGER NOT NULL,
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS tonic_origins (
  player_id TEXT NOT NULL,
  item_key TEXT NOT NULL,
  maker_id TEXT NOT NULL,
  qty REAL NOT NULL CHECK (qty > 0),
  PRIMARY KEY (player_id, item_key, maker_id)
);

CREATE TABLE IF NOT EXISTS barter_tonic_origins (
  order_id INTEGER NOT NULL,
  item_key TEXT NOT NULL,
  maker_id TEXT NOT NULL,
  qty REAL NOT NULL CHECK (qty > 0),
  PRIMARY KEY (order_id, item_key, maker_id)
);

CREATE TABLE IF NOT EXISTS passive_inventory (
  player_id TEXT NOT NULL,
  item_key TEXT NOT NULL,
  remainder REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (player_id, item_key),
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS island_tiles (
  player_id TEXT NOT NULL,
  gx INTEGER NOT NULL,
  gz INTEGER NOT NULL,
  tile_type TEXT NOT NULL,
  hp INTEGER NOT NULL,
  max_hp INTEGER NOT NULL,
  is_core INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (player_id, gx, gz),
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS island_buildings (
  building_id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  building_type TEXT NOT NULL,
  level INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL CHECK (status IN ('stored', 'placed', 'damaged')),
  gx INTEGER,
  gz INTEGER,
  rotated INTEGER NOT NULL DEFAULT 0,
  stored_durability REAL,
  rack_items TEXT NOT NULL DEFAULT '[null,null,null]',
  condition REAL NOT NULL DEFAULT 100,
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS farm_crops (
  building_id TEXT PRIMARY KEY,
  crop TEXT NOT NULL CHECK (crop IN ('wheat', 'vegetable', 'cotton', 'herb', 'fruit')),
  FOREIGN KEY (building_id) REFERENCES island_buildings(building_id)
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

CREATE TABLE IF NOT EXISTS barter_order_items (
  order_id INTEGER NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('give', 'want')),
  item_key TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  PRIMARY KEY (order_id, side, item_key),
  FOREIGN KEY (order_id) REFERENCES barter_orders(order_id)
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

CREATE TABLE IF NOT EXISTS temple_rewards (
  temple_id INTEGER PRIMARY KEY CHECK (temple_id = 1),
  last_reward_at INTEGER NOT NULL,
  reward_cycles INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (temple_id) REFERENCES temple_state(temple_id)
);

INSERT OR IGNORE INTO temple_rewards (temple_id, last_reward_at)
SELECT temple_id, captured_at FROM temple_state WHERE temple_id = 1;

CREATE TABLE IF NOT EXISTS pending_trade_receipts (
  receipt_id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id TEXT NOT NULL,
  item_key TEXT NOT NULL,
  qty REAL NOT NULL CHECK (qty > 0),
  origins TEXT NOT NULL DEFAULT '[]',
  available_at INTEGER NOT NULL,
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS temple_pending_history (
  history_id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id TEXT NOT NULL,
  end_at INTEGER NOT NULL,
  last_reward_at INTEGER NOT NULL,
  reward_cycles INTEGER NOT NULL,
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS friendships (
  requester_id TEXT NOT NULL,
  recipient_id TEXT NOT NULL,
  accepted INTEGER NOT NULL DEFAULT 0,
  affection INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (requester_id, recipient_id),
  FOREIGN KEY (requester_id) REFERENCES players(player_id),
  FOREIGN KEY (recipient_id) REFERENCES players(player_id),
  CHECK (requester_id <> recipient_id)
);

CREATE TABLE IF NOT EXISTS shared_breeding_requests (
  request_id TEXT PRIMARY KEY,
  requester_id TEXT NOT NULL,
  recipient_id TEXT NOT NULL,
  parent_id TEXT NOT NULL,
  role TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (requester_id) REFERENCES players(player_id),
  FOREIGN KEY (recipient_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS shared_breeding_pending (
  request_id TEXT PRIMARY KEY,
  accepted_at INTEGER NOT NULL,
  accepted_stage INTEGER NOT NULL,
  accepted_role TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting',
  FOREIGN KEY (request_id) REFERENCES shared_breeding_requests(request_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS pending_child_gifts (
  gift_id INTEGER PRIMARY KEY AUTOINCREMENT,
  sender_id TEXT NOT NULL,
  recipient_id TEXT NOT NULL,
  child_id TEXT NOT NULL,
  item_key TEXT NOT NULL,
  sent_at INTEGER NOT NULL,
  FOREIGN KEY (sender_id) REFERENCES players(player_id),
  FOREIGN KEY (recipient_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS invasion_help_requests (
  player_id TEXT PRIMARY KEY,
  invasion_day INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS invasion_help_attacks (
  player_id TEXT NOT NULL,
  invasion_day INTEGER NOT NULL,
  helper_id TEXT NOT NULL,
  damage INTEGER NOT NULL,
  started_at INTEGER NOT NULL DEFAULT 0,
  ended_at INTEGER DEFAULT 0,
  attack_timer REAL NOT NULL DEFAULT 1,
  PRIMARY KEY (player_id, invasion_day, helper_id),
  FOREIGN KEY (player_id) REFERENCES players(player_id),
  FOREIGN KEY (helper_id) REFERENCES players(player_id)
);

CREATE TABLE IF NOT EXISTS world_event_activation (
  event TEXT PRIMARY KEY,
  starts_at INTEGER NOT NULL
);
