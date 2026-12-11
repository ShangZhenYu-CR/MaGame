'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');
const { WebSocketServer } = require('ws');

const port = process.env.PORT || 8787;
const dbPath = process.env.DB_PATH || path.join(__dirname, 'mermaid_island.db');
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
db.prepare('INSERT OR IGNORE INTO world_event_activation (event, starts_at) VALUES (?, ?)').run('tsunami', Math.ceil(Date.now() / 3600000) * 3600000);
const tsunamiStartsAt = db.prepare('SELECT starts_at FROM world_event_activation WHERE event = ?').get('tsunami').starts_at;
if (!db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'sea_encounter'").get().sql.includes("'mutation'")) {
  db.transaction(() => {
    db.exec(`CREATE TABLE sea_encounter_new (
      player_id TEXT PRIMARY KEY,
      kind TEXT CHECK (kind IN ('bottle', 'darkbox', 'goldbox', 'mutation')),
      timer REAL NOT NULL DEFAULT 26,
      treasure_buff_until INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (player_id) REFERENCES players(player_id)
    )`);
    db.exec('INSERT INTO sea_encounter_new SELECT player_id, kind, timer, treasure_buff_until FROM sea_encounter');
    db.exec('DROP TABLE sea_encounter');
    db.exec('ALTER TABLE sea_encounter_new RENAME TO sea_encounter');
  }).immediate();
}

if (!db.prepare('PRAGMA table_info(mermaid_breeding)').all().some((column) => column.name === 'incubating_item')) db.exec("ALTER TABLE mermaid_breeding ADD COLUMN incubating_item TEXT NOT NULL DEFAULT 'mermaid'");

if (!db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'farm_crops'").get().sql.includes("'fruit'")) {
  db.transaction(() => {
    db.exec(`CREATE TABLE farm_crops_new (
      building_id TEXT PRIMARY KEY,
      crop TEXT NOT NULL CHECK (crop IN ('wheat', 'vegetable', 'cotton', 'herb', 'fruit')),
      FOREIGN KEY (building_id) REFERENCES island_buildings(building_id)
    )`);
    db.exec('INSERT INTO farm_crops_new SELECT building_id, crop FROM farm_crops');
    db.exec('DROP TABLE farm_crops');
    db.exec('ALTER TABLE farm_crops_new RENAME TO farm_crops');
  }).immediate();
}

const assistColumns = db.prepare('PRAGMA table_info(invasion_help_attacks)').all().map((column) => column.name);
if (!assistColumns.includes('started_at')) db.exec('ALTER TABLE invasion_help_attacks ADD COLUMN started_at INTEGER NOT NULL DEFAULT 0');
if (!assistColumns.includes('ended_at')) db.exec('ALTER TABLE invasion_help_attacks ADD COLUMN ended_at INTEGER DEFAULT 0');
if (!assistColumns.includes('attack_timer')) db.exec('ALTER TABLE invasion_help_attacks ADD COLUMN attack_timer REAL NOT NULL DEFAULT 1');

if (!db.prepare('PRAGMA table_info(hero_arts)').all().some((column) => column.name === 'harpoon_owned')) db.exec('ALTER TABLE hero_arts ADD COLUMN harpoon_owned INTEGER NOT NULL DEFAULT 0');
if (!db.prepare('PRAGMA table_info(hero_arts)').all().some((column) => column.name === 'weapon')) db.exec("ALTER TABLE hero_arts ADD COLUMN weapon TEXT NOT NULL DEFAULT 'bow'");
if (!db.prepare('PRAGMA table_info(hero_arts)').all().some((column) => column.name === 'bow_tier')) db.exec('ALTER TABLE hero_arts ADD COLUMN bow_tier INTEGER NOT NULL DEFAULT 0');
if (!db.prepare('PRAGMA table_info(story_state)').all().some((column) => column.name === 'rescue_gift')) db.exec('ALTER TABLE story_state ADD COLUMN rescue_gift INTEGER NOT NULL DEFAULT 0');
if (!db.prepare('PRAGMA table_info(island_buildings)').all().some((column) => column.name === 'stored_durability')) db.exec('ALTER TABLE island_buildings ADD COLUMN stored_durability REAL');
if (!db.prepare('PRAGMA table_info(island_buildings)').all().some((column) => column.name === 'rack_items')) db.exec("ALTER TABLE island_buildings ADD COLUMN rack_items TEXT NOT NULL DEFAULT '[null,null,null]'");
if (!db.prepare('PRAGMA table_info(island_buildings)').all().some((column) => column.name === 'condition')) db.exec('ALTER TABLE island_buildings ADD COLUMN condition REAL NOT NULL DEFAULT 100');
if (!db.prepare('PRAGMA table_info(player_progress)').all().some((column) => column.name === 'treasure_altar_progress_ms')) db.exec('ALTER TABLE player_progress ADD COLUMN treasure_altar_progress_ms REAL NOT NULL DEFAULT 0');
if (!db.prepare('PRAGMA table_info(player_progress)').all().some((column) => column.name === 'barrier_charge_ms')) db.exec('ALTER TABLE player_progress ADD COLUMN barrier_charge_ms REAL NOT NULL DEFAULT 0');
if (!db.prepare('PRAGMA table_info(player_progress)').all().some((column) => column.name === 'heater_charge_ms')) db.exec('ALTER TABLE player_progress ADD COLUMN heater_charge_ms REAL NOT NULL DEFAULT 0');
if (!db.prepare('PRAGMA table_info(player_progress)').all().some((column) => column.name === 'turret_mode')) db.exec("ALTER TABLE player_progress ADD COLUMN turret_mode TEXT NOT NULL DEFAULT 'standard' CHECK (turret_mode IN ('standard', 'rapid', 'thunder'))");
if (!db.prepare('PRAGMA table_info(player_progress)').all().some((column) => column.name === 'manan_stamina')) db.exec('ALTER TABLE player_progress ADD COLUMN manan_stamina REAL NOT NULL DEFAULT 100');
if (!db.prepare('PRAGMA table_info(player_progress)').all().some((column) => column.name === 'auto_grill')) db.exec('ALTER TABLE player_progress ADD COLUMN auto_grill INTEGER NOT NULL DEFAULT 0');
if (!db.prepare('PRAGMA table_info(player_progress)').all().some((column) => column.name === 'auto_grill_progress')) db.exec('ALTER TABLE player_progress ADD COLUMN auto_grill_progress REAL NOT NULL DEFAULT 0');
if (!db.prepare('PRAGMA table_info(player_progress)').all().some((column) => column.name === 'bait_charges')) db.exec('ALTER TABLE player_progress ADD COLUMN bait_charges INTEGER NOT NULL DEFAULT 0');
const combatColumns = db.prepare('PRAGMA table_info(island_combat)').all().map((column) => column.name);
if (!combatColumns.includes('pirate_timer')) db.exec('ALTER TABLE island_combat ADD COLUMN pirate_timer REAL NOT NULL DEFAULT 1.4');
if (!combatColumns.includes('kind')) db.exec("ALTER TABLE island_combat ADD COLUMN kind TEXT NOT NULL DEFAULT 'mimic'");
if (!combatColumns.includes('archetype')) db.exec('ALTER TABLE island_combat ADD COLUMN archetype INTEGER NOT NULL DEFAULT 0');
if (!combatColumns.includes('last_invasion_day')) db.exec('ALTER TABLE island_combat ADD COLUMN last_invasion_day INTEGER NOT NULL DEFAULT 0');
if (!combatColumns.includes('invasion_day')) {
  db.exec('ALTER TABLE island_combat ADD COLUMN invasion_day INTEGER NOT NULL DEFAULT 0');
  db.exec("UPDATE island_combat SET invasion_day = last_invasion_day WHERE active = 1 AND kind = 'invasion'");
}

if (!combatColumns.includes('enemy_angle')) db.exec('ALTER TABLE island_combat ADD COLUMN enemy_angle REAL NOT NULL DEFAULT 0.6');
const heroColumns = db.prepare('PRAGMA table_info(hero_arts)').all().map((column) => column.name);
if (!heroColumns.includes('rod_tier')) db.exec('ALTER TABLE hero_arts ADD COLUMN rod_tier INTEGER NOT NULL DEFAULT 0');
if (!heroColumns.includes('cloak_level')) db.exec('ALTER TABLE hero_arts ADD COLUMN cloak_level INTEGER NOT NULL DEFAULT 0');
if (!db.prepare('PRAGMA table_info(temple_rewards)').all().some((column) => column.name === 'reward_cycles')) db.exec('ALTER TABLE temple_rewards ADD COLUMN reward_cycles INTEGER NOT NULL DEFAULT 0');
if (!db.prepare('PRAGMA table_info(mermaid_state)').all().some((column) => column.name === 'beach_play_at')) db.exec('ALTER TABLE mermaid_state ADD COLUMN beach_play_at INTEGER NOT NULL DEFAULT 0');
for (const [column, definition] of Object.entries({ stage: 'INTEGER NOT NULL DEFAULT 3', experience: 'REAL NOT NULL DEFAULT 0', ritual_ms: 'REAL NOT NULL DEFAULT 0', form: "TEXT NOT NULL DEFAULT 'sea'" })) {
  if (!db.prepare('PRAGMA table_info(mermaid_offspring)').all().some((item) => item.name === column)) db.exec(`ALTER TABLE mermaid_offspring ADD COLUMN ${column} ${definition}`);
}
if (!db.prepare('PRAGMA table_info(mermaid_state)').all().some((column) => column.name === 'coral_boost')) db.exec('ALTER TABLE mermaid_state ADD COLUMN coral_boost INTEGER NOT NULL DEFAULT 0');
if (!db.prepare('PRAGMA table_info(mermaid_state)').all().some((column) => column.name === 'mood')) db.exec('ALTER TABLE mermaid_state ADD COLUMN mood REAL NOT NULL DEFAULT 100');
if (!db.prepare('PRAGMA table_info(mermaid_state)').all().some((column) => column.name === 'dragon_ritual_ms')) db.exec('ALTER TABLE mermaid_state ADD COLUMN dragon_ritual_ms REAL NOT NULL DEFAULT 0');
if (!db.prepare('PRAGMA table_info(family_children)').all().some((column) => column.name === 'second_trait')) db.exec('ALTER TABLE family_children ADD COLUMN second_trait TEXT');
const hasChildCritTimer = db.prepare('PRAGMA table_info(family_children)').all().some((column) => column.name === 'crit_remaining_ms');
if (!db.prepare('PRAGMA table_info(family_children)').all().some((column) => column.name === 'inherited_talent')) {
  db.transaction(() => {
    db.exec("ALTER TABLE family_children ADD COLUMN inherited_talent TEXT NOT NULL DEFAULT 'purifier'");
    db.exec('UPDATE family_children SET inherited_talent = (SELECT talent FROM players WHERE players.player_id = family_children.player_id)');
  }).immediate();
}
if (!hasChildCritTimer) db.exec('ALTER TABLE family_children ADD COLUMN crit_remaining_ms REAL NOT NULL DEFAULT 3600000');
if (!db.prepare('PRAGMA table_info(family_children)').all().some((column) => column.name === 'crit_daily_migrated')) {
  db.transaction(() => {
    db.exec('ALTER TABLE family_children ADD COLUMN crit_daily_migrated INTEGER NOT NULL DEFAULT 0');
    db.exec(`UPDATE family_children SET crit_remaining_ms = crit_remaining_ms * ${hasChildCritTimer ? 80 : 1}, crit_daily_migrated = 1`);
  }).immediate();
}
const expeditionColumns = db.prepare('PRAGMA table_info(mermaid_expedition)').all().map((column) => column.name);
if (!expeditionColumns.includes('last_loot')) db.exec('ALTER TABLE mermaid_expedition ADD COLUMN last_loot TEXT');
if (!expeditionColumns.includes('pending_loot')) db.exec("ALTER TABLE mermaid_expedition ADD COLUMN pending_loot TEXT NOT NULL DEFAULT '{}'");
for (const [column, definition] of Object.entries({ target_kind: "TEXT NOT NULL DEFAULT 'mist'", public_window: 'INTEGER NOT NULL DEFAULT -1', public_power: 'INTEGER NOT NULL DEFAULT 0', public_report: 'TEXT', public_result: 'TEXT', crew_ids: "TEXT NOT NULL DEFAULT '[]'", mermaid_crew_ids: "TEXT NOT NULL DEFAULT '[]'" })) {
  if (!expeditionColumns.includes(column)) db.exec(`ALTER TABLE mermaid_expedition ADD COLUMN ${column} ${definition}`);
}
if (!expeditionColumns.includes('mermaid_crew_ids')) {
  const pending = db.prepare("SELECT player_id FROM mermaid_expedition WHERE return_at IS NOT NULL AND target_kind = 'public'").all();
  for (const { player_id: playerId } of pending) {
    const crew = db.prepare('SELECT offspring_id FROM mermaid_offspring WHERE player_id = ? AND ritual_ms = 0').all(playerId).map((row) => row.offspring_id);
    if (db.prepare('SELECT companion_owned FROM mermaid_breeding WHERE player_id = ?').get(playerId).companion_owned) crew.unshift(0);
    db.prepare('UPDATE mermaid_expedition SET mermaid_crew_ids = ? WHERE player_id = ?').run(JSON.stringify(crew), playerId);
  }
}
for (const [column, definition] of Object.entries({ sleep_title_unlocked: 'INTEGER NOT NULL DEFAULT 0', sleep_title: "TEXT NOT NULL DEFAULT ''" })) {
  if (!db.prepare('PRAGMA table_info(players)').all().some((item) => item.name === column)) db.exec(`ALTER TABLE players ADD COLUMN ${column} ${definition}`);
}
const familyColumns = db.prepare('PRAGMA table_info(family_state)').all().map((column) => column.name);
for (const column of ['manan_injury_until', 'jiangling_injury_until', 'manan_cold_ms', 'jiangling_cold_ms', 'manan_frost_ms', 'jiangling_frost_ms']) {
  if (!familyColumns.includes(column)) db.exec(`ALTER TABLE family_state ADD COLUMN ${column} REAL NOT NULL DEFAULT 0`);
}
for (const [column, definition] of Object.entries({ feast_day: 'INTEGER NOT NULL DEFAULT -1', late_sleep_pending: 'INTEGER NOT NULL DEFAULT 0', wedding_boost_from: 'INTEGER NOT NULL DEFAULT 0', wedding_boost_until: 'INTEGER NOT NULL DEFAULT 0', wedding_next_from: 'INTEGER NOT NULL DEFAULT 0', wedding_next_until: 'INTEGER NOT NULL DEFAULT 0', celebration_until: 'INTEGER NOT NULL DEFAULT 0', wedding_used: 'INTEGER NOT NULL DEFAULT 0', pending_wedding: 'INTEGER NOT NULL DEFAULT 0', pregnancy_wedding: 'INTEGER NOT NULL DEFAULT 0', pity_bonus: 'INTEGER NOT NULL DEFAULT 0', pending_at: 'INTEGER', pending_rate: 'REAL NOT NULL DEFAULT 0', pending_crit: 'INTEGER NOT NULL DEFAULT 0', pending_silk: 'INTEGER NOT NULL DEFAULT 0', pending_champagne: 'INTEGER NOT NULL DEFAULT 0', pending_tide: 'INTEGER NOT NULL DEFAULT 0', pending_robe: 'INTEGER NOT NULL DEFAULT 0', pending_rabbit: 'INTEGER NOT NULL DEFAULT 0', pending_fox: 'INTEGER NOT NULL DEFAULT 0', pending_swan: 'INTEGER NOT NULL DEFAULT 0', pending_dancer: 'INTEGER NOT NULL DEFAULT 0', pregnancy_dancer: 'INTEGER NOT NULL DEFAULT 0', dancer_boost_from: 'INTEGER NOT NULL DEFAULT 0', dancer_boost_until: 'INTEGER NOT NULL DEFAULT 0', pending_night_feast: 'INTEGER NOT NULL DEFAULT 0', night_feast_wake_pending: 'INTEGER NOT NULL DEFAULT 0', pregnancy_night_feast: 'INTEGER NOT NULL DEFAULT 0', pregnancy_swan: 'INTEGER NOT NULL DEFAULT 0', dao_boost_from: 'INTEGER NOT NULL DEFAULT 0', dao_boost_until: 'INTEGER NOT NULL DEFAULT 0', pregnancy_fox: 'INTEGER NOT NULL DEFAULT 0', sleep_until: 'INTEGER NOT NULL DEFAULT 0', pregnant_at: 'INTEGER', pregnancy_quality: 'INTEGER NOT NULL DEFAULT 0', pregnancy_wish_seed: 'INTEGER NOT NULL DEFAULT 0', pregnancy_wish_slot: 'INTEGER NOT NULL DEFAULT -1', pregnancy_listen_slot: 'INTEGER NOT NULL DEFAULT -1', pregnancy_crit: 'INTEGER NOT NULL DEFAULT 0', pregnancy_silk: 'INTEGER NOT NULL DEFAULT 0', pregnancy_tide: 'INTEGER NOT NULL DEFAULT 0', pregnancy_rabbit: 'INTEGER NOT NULL DEFAULT 0', postpartum_until: 'INTEGER NOT NULL DEFAULT 0', nurse_care_until: 'INTEGER NOT NULL DEFAULT 0', nurse_wake_pending: 'INTEGER NOT NULL DEFAULT 0', onsen_boost_from: 'INTEGER NOT NULL DEFAULT 0', onsen_boost_until: 'INTEGER NOT NULL DEFAULT 0', jiangling_outfit: "TEXT NOT NULL DEFAULT 'default'", manan_outfit: "TEXT NOT NULL DEFAULT 'default'" })) {
  if (!familyColumns.includes(column)) db.exec(`ALTER TABLE family_state ADD COLUMN ${column} ${definition}`);
}
db.prepare('INSERT OR IGNORE INTO player_progress (player_id, last_simulated_ms) SELECT player_id, last_utc_ms FROM players').run();
db.prepare('INSERT OR IGNORE INTO mermaid_state (player_id) SELECT player_id FROM players').run();
db.prepare('INSERT OR IGNORE INTO family_state (player_id) SELECT player_id FROM players').run();
db.prepare('INSERT OR IGNORE INTO story_state (player_id) SELECT player_id FROM players').run();
db.prepare('INSERT OR IGNORE INTO hero_arts (player_id) SELECT player_id FROM players').run();
if (!db.prepare('PRAGMA table_info(hero_arts)').all().some((column) => column.name === 'cloak_wardrobe_migrated')) {
  db.transaction(() => {
    db.exec('ALTER TABLE hero_arts ADD COLUMN cloak_wardrobe_migrated INTEGER NOT NULL DEFAULT 1');
    db.exec("UPDATE family_state SET manan_outfit = 'cloak' WHERE manan_outfit = 'default' AND player_id IN (SELECT player_id FROM hero_arts WHERE cloak_level > 0)");
  }).immediate();
}
if (!db.prepare('PRAGMA table_info(hero_arts)').all().some((column) => column.name === 'cloak_inventory_migrated')) {
  db.transaction(() => {
    db.exec('ALTER TABLE hero_arts ADD COLUMN cloak_inventory_migrated INTEGER NOT NULL DEFAULT 1');
    db.exec("INSERT INTO inventory (player_id, item_key, qty) SELECT hero_arts.player_id, 'outfit_cloak', 1 FROM hero_arts JOIN family_state ON family_state.player_id = hero_arts.player_id WHERE hero_arts.cloak_level > 0 AND family_state.manan_outfit <> 'cloak' ON CONFLICT(player_id, item_key) DO UPDATE SET qty = qty + 1");
  }).immediate();
}
db.prepare('INSERT OR IGNORE INTO mermaid_expedition (player_id) SELECT player_id FROM players').run();
db.prepare(`INSERT OR IGNORE INTO mermaid_mist (player_id, island_index, remaining, cooldown)
  SELECT player_id, CASE WHEN return_at IS NULL THEN island_index ELSE (island_index + 1) % 3 END,
  CASE WHEN return_at IS NULL THEN 90 ELSE 0 END, CASE WHEN return_at IS NULL THEN 0 ELSE 60 END FROM mermaid_expedition`).run();
if (!db.prepare('PRAGMA table_info(mermaid_breeding)').all().some((column) => column.name === 'inherited_roles')) db.exec("ALTER TABLE mermaid_breeding ADD COLUMN inherited_roles TEXT NOT NULL DEFAULT '[]'");
if (!db.prepare('PRAGMA table_info(mermaid_breeding)').all().some((column) => column.name === 'pearl_progress')) db.exec('ALTER TABLE mermaid_breeding ADD COLUMN pearl_progress REAL NOT NULL DEFAULT 0');
db.prepare('INSERT OR IGNORE INTO mermaid_breeding (player_id) SELECT player_id FROM players').run();
db.prepare('INSERT OR IGNORE INTO sea_encounter (player_id) SELECT player_id FROM players').run();
db.prepare('INSERT OR IGNORE INTO island_combat (player_id) SELECT player_id FROM players').run();
for (const [x, z] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
  db.prepare(`INSERT OR IGNORE INTO island_tiles (player_id, gx, gz, tile_type, hp, max_hp, is_core)
    SELECT player_id, ?, ?, 'driftwood', 60, 60, 1 FROM players`).run(x, z);
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '16kb' }));
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
const itemKeys = new Set([
  'coal', 'charcoal', 'heater_blueprint', 'farm_blueprint', 'art_fragment', 'art_manual', 'fine_rod', 'turret_blueprint', 'forge_blueprint',
  'quality_spring', 'quality_wheat', 'quality_vegetable', 'quality_cotton', 'quality_herb', 'quality_fruit', 'fruit', 'fruit_seed',
  'wood', 'scrap', 'water', 'fish', 'pearl', 'spring', 'sea_shell', 'blueprint', 'tonic', 'premium_tonic', 'fish_soup', 'premium_fish_soup', 'fruit_puree', 'premium_fruit_puree', 'sweet_vegetable', 'premium_sweet_vegetable', 'grilled_silverfish', 'premium_grilled_silverfish', 'seafood', 'premium_seafood', 'wheat', 'vegetable', 'cotton', 'herb', 'family_meal', 'premium_family_meal', 'cloth',
  'mermaid_essence_basic', 'mermaid_essence_epic', 'mermaid_essence_gold', 'dragon_relic',
  'iron_ingot', 'ore_fragment', 'iron_plate', 'steel_rebar', 'learning_book', 'wood_carving', 'mini_rod', 'watering_can', 'shell_chime', 'outfit_warm', 'outfit_coral', 'outfit_apron', 'outfit_shirt', 'outfit_maid', 'pattern_nurse', 'outfit_nurse', 'pattern_bikini', 'outfit_bikini', 'pattern_denim', 'outfit_denim', 'pattern_onsen', 'outfit_onsen', 'pattern_secretary', 'outfit_secretary', 'pattern_qipao', 'outfit_qipao', 'pattern_champagne', 'outfit_champagne', 'pattern_tennis', 'outfit_tennis', 'pattern_pirate', 'outfit_pirate', 'pattern_firefly', 'outfit_firefly', 'pattern_tide', 'outfit_tide', 'pattern_fox', 'outfit_fox', 'pattern_swan', 'outfit_swan', 'pattern_dancer', 'outfit_dancer', 'pattern_sport', 'outfit_sport', 'pattern_techwear', 'outfit_techwear', 'pattern_wedding', 'outfit_wedding', 'pattern_groom', 'outfit_groom', 'pattern_hawaiian', 'outfit_hawaiian', 'pattern_silk', 'outfit_silk', 'pattern_rabbit', 'outfit_rabbit', 'pattern_shirt', 'outfit_warrior', 'outfit_jacket', 'outfit_fisher', 'outfit_polar', 'outfit_cloak', 'outfit_chef', 'pattern_warrior', 'sea_silk', 'artifact_fragment', 'artifact_blueprint',
  'mermaid_potion', 'pearl_pendant', 'flower_tea', 'anchor_blueprint', 'tow_anchor', 'wood_bow', 'recurve_bow', 'harpoon_gun', 'stone', 'rope', 'vegetable_seed', 'herb_seed', 'bait_basic', 'crit_bait', 'dragon_rod_blueprint', 'mermaid_contract',
  'volcanic_crystal', 'coral_essence', 'acid_extract', 'relic_radio', 'coral_lantern_kit', 'rain_roof_kit',
  'pattern_dao', 'outfit_dao', 'pattern_nightrobe', 'outfit_nightrobe', 'pattern_robe', 'outfit_robe', 'pattern_captain', 'outfit_captain', 'egg_mermaid', 'egg_mutation', 'egg_shared_guard_guard', 'egg_shared_guard_spring', 'egg_shared_guard_treasure', 'egg_shared_spring_spring', 'egg_shared_spring_treasure', 'egg_shared_treasure_treasure', 'egg_pet_basic', 'egg_pet', 'egg_pet_turtle', 'egg_pet_gull', 'egg_pet_octo', 'tile_driftwood', 'tile_soil', 'tile_sand',
  'tile_blacksoil', 'tile_volcano', 'tile_coral', 'tile_springwell', 'tile_altar',
  'box_wood', 'box_iron', 'box_copper', 'box_gold', 'box_abyss', 'box_temple'
]);
const talents = new Set(['purifier', 'salvage', 'builder']);
const regions = new Set(['timber', 'volcano', 'coral']);
const tileHealth = { driftwood: 60, soil: 90, sand: 95, blacksoil: 100, volcano: 220, coral: 150, springwell: 260, altar: 999 };
const rodTiers = [
  { name: '简陋竹竿', speed: 0, rare: 0, cost: { scrap: 4, water: 2 } },
  { name: '加固铁钩竿', speed: 0.35, rare: 0.12, cost: { scrap: 8, water: 5 } },
  { name: '碳纤维海钓竿', speed: 0.7, rare: 0.24, cost: { scrap: 14, blueprint: 1 } },
  { name: '深海秘银竿', speed: 1.05, rare: 0.38, cost: { pearl: 3, blueprint: 2, dragon_rod_blueprint: 1 } },
  { name: '仙龙神竿', speed: 1.45, rare: 0.55, cost: null }
];
function fishingChest(depth, roll, multiplier, treasureBuff, minimum = 0) {
  const value = 1 - (1 - roll) / multiplier + (treasureBuff ? 0.18 : 0);
  let tier = minimum;
  if (depth >= 3 && value > 0.88) tier = Math.max(tier, 4);
  else if (depth >= 3 && value > 0.65) tier = Math.max(tier, 3);
  else if (depth >= 2 && value > 0.58) tier = Math.max(tier, 2);
  else if (value > 0.42) tier = Math.max(tier, 1);
  return ['box_wood', 'box_iron', 'box_copper', 'box_gold', 'box_abyss'][tier];
}
function fishingTile(depth, region, roll, multiplier) {
  const value = 1 - (1 - roll) / multiplier;
  return depth >= 3 && value > 0.85 ? 'tile_coral' : depth >= 2 && value > 0.70 ? (region === 'volcano' ? 'tile_volcano' : 'tile_blacksoil') : value > 0.45 ? 'tile_sand' : value > 0.22 ? 'tile_soil' : 'tile_driftwood';
}
const productionRecipes = {
  charcoal: { station: 'grill', cost: { wood: 2 }, path: '/api/game/make-charcoal' },
  seafood: { station: 'grill', cost: { fish: 4, water: 3 }, path: '/api/game/cook-seafood' },
  family_meal: { station: 'grill', cost: { wheat: 2, vegetable: 2, fish: 1, water: 1 }, path: '/api/game/cook-family-meal' },
  cloth: { station: 'workbench', cost: { cotton: 3 }, path: '/api/game/weave-cloth' },
  learning_book: { station: 'workbench', cost: { wood: 2, cotton: 1 }, path: '/api/game/craft-learning-item' },
  wood_carving: { station: 'workbench', cost: { wood: 3, scrap: 1 }, path: '/api/game/craft-learning-item' },
  mini_rod: { station: 'workbench', cost: { wood: 2, scrap: 2 }, path: '/api/game/craft-learning-item' },
  watering_can: { station: 'workbench', cost: { wood: 2, scrap: 1 }, path: '/api/game/craft-learning-item' },
  shell_chime: { station: 'workbench', cost: { wood: 1, pearl: 1 }, path: '/api/game/craft-learning-item' },
  iron_ingot: { station: 'workbench', cost: { ore_fragment: 4 }, path: '/api/game/forge-ore' },
  rain_roof_kit: { station: 'workbench', cost: { wood: 4, iron_plate: 2 }, path: '/api/game/forge-material' },
  iron_plate: { station: 'workbench', cost: { scrap: 4 }, path: '/api/game/forge-material' },
  steel_rebar: { station: 'workbench', cost: { iron_plate: 4, scrap: 4 }, path: '/api/game/forge-material' },
  fish_soup: { station: 'grill', cost: { fish: 2, water: 1 }, path: '/api/game/cook-fish-soup' },
  fruit_puree: { station: 'grill', cost: { vegetable: 2, water: 1 }, path: '/api/game/cook-fruit-puree' },
  tonic: { station: 'grill', cost: { fish: 2, water: 3, spring: 1, herb: 1 }, path: '/api/game/cook-tonic' },
  mermaid_essence_basic: { station: 'alchemy', cost: { pearl: 1, herb: 1, water: 1 }, path: '/api/game/refine-essence' },
  mermaid_essence_epic: { station: 'alchemy', cost: { mermaid_essence_basic: 2, pearl: 2, herb: 2, spring: 1 }, path: '/api/game/refine-essence' },
  mermaid_essence_gold: { station: 'alchemy', cost: { mermaid_essence_epic: 2, pearl: 3, herb: 2, spring: 2 }, path: '/api/game/refine-essence' },
  mermaid_potion: { station: 'alchemy', cost: { pearl: 1, herb: 2, spring: 1 }, path: '/api/game/refine-essence' },
  crit_bait: { station: 'alchemy', cost: { fish: 2, herb: 1, pearl: 1 }, path: '/api/game/refine-essence' }
};
const buildingTypes = {
  rain_roof: { size: [1, 1], cost: { rain_roof_kit: 1 } },
  heater: { size: [1, 1], cost: { wood: 4, scrap: 6, heater_blueprint: 1 } },
  rain_collector: { size: [1, 1], cost: { wood: 5, scrap: 2 } },
  farm_box: { size: [1, 1], terrain: ['blacksoil'], cost: { wood: 6, water: 3, farm_blueprint: 1 } },
  workbench: { size: [2, 1], terrain: ['soil', 'volcano'], cost: { wood: 8, scrap: 5 } },
  alchemy: { size: [2, 1], cost: { scrap: 6, pearl: 1 } },
  spirit_pool: { size: [3, 3], center: 'springwell', cost: { wood: 8, pearl: 2, water: 6 } },
  auto_feeder: { size: [1, 1], edge: true, cost: { wood: 6, fish: 4 } },
  pet_nest: { size: [2, 1], cost: { wood: 8, fish: 3 } },
  lighthouse: { size: [2, 2], edge: true, cost: { scrap: 8, blueprint: 1 } },
  warehouse: { size: [2, 2], cost: { wood: 12, scrap: 4 } },
  chest_rack: { size: [3, 1], cost: { wood: 8, scrap: 4 } },
  coral_lantern: { size: [1, 1], cost: { coral_lantern_kit: 1 } },
  treasure_altar: { size: [3, 3], center: 'altar', cost: { blueprint: 2, spring: 2, pearl: 3, artifact_blueprint: 1, artifact_fragment: 3 } },
  fence: { size: [1, 1], edge: true, unique: true, cost: { wood: 12, scrap: 4 } },
  turret: { size: [1, 1], unique: true, cost: { scrap: 8, blueprint: 1, turret_blueprint: 1 } },
  pool: { size: [3, 3], terrain: ['sand', 'coral'], unique: true, cost: { wood: 10, water: 8, pearl: 2 } },
  grill: { size: [1, 1], unique: true, cost: { wood: 6, scrap: 2 } },
  shelter: { size: [2, 2], terrain: ['soil', 'sand'], unique: true, cost: { wood: 10, scrap: 4 } },
  net: { size: [2, 1], edge: true, unique: true, cost: { wood: 8, scrap: 3 } },
  tower: { size: [1, 1], unique: true, cost: { scrap: 6, blueprint: 1 } },
  barrier: { size: [3, 3], center: 'altar', unique: true, cost: { blueprint: 2, spring: 2, pearl: 3, artifact_blueprint: 1, artifact_fragment: 3 } },
  coralNest: { size: [3, 2], terrain: ['sand', 'coral'], unique: true, cost: { wood: 10, pearl: 2 } }
};

function broadcast(payload) {
  const raw = JSON.stringify(payload);
  wss.clients.forEach((client) => {
    if (client.readyState === 1 && client.player) client.send(raw);
  });
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function rollQuantityCrit() {
  return crypto.randomInt(1000) === 0 ? 100 : crypto.randomInt(2, 11);
}

function authenticate(req, res, next) {
  const match = /^Bearer ([A-Za-z0-9_-]+)$/.exec(req.get('authorization') || '');
  if (!match) return res.status(401).json({ error: 'AUTH_REQUIRED' });
  const credential = db.prepare('SELECT player_id FROM player_credentials WHERE token_hash = ?').get(hashToken(match[1]));
  if (!credential) return res.status(401).json({ error: 'AUTH_INVALID' });
  req.playerId = credential.player_id;
  next();
}

function warehouseLevels(playerId) {
  return db.prepare("SELECT COALESCE(SUM(level), 0) AS levels FROM island_buildings WHERE player_id = ? AND building_type = 'warehouse' AND status = 'placed'").get(playerId).levels;
}

function inventoryCapacity(playerId) {
  return 5000 + warehouseLevels(playerId) * 5000;
}

function addItem(playerId, itemKey, delta, origins = []) {
  const row = db.prepare('SELECT qty FROM inventory WHERE player_id = ? AND item_key = ?').get(playerId, itemKey);
  const qty = Math.round(((row ? row.qty : 0) + delta) * 100) / 100;
  if (!Number.isFinite(qty) || qty < 0 || qty > Number.MAX_SAFE_INTEGER) throw new Error(`INSUFFICIENT_ITEM:${itemKey}`);
  if (delta > 0 && qty > inventoryCapacity(playerId)) throw new Error(`INVENTORY_FULL:${itemKey}`);
  const tracked = ['tonic', 'premium_tonic'].includes(itemKey);
  const removed = [];
  if (tracked && delta < 0) {
    let remaining = -delta;
    const rows = db.prepare('SELECT maker_id, qty FROM tonic_origins WHERE player_id = ? AND item_key = ? ORDER BY (maker_id = ?) DESC, maker_id').all(playerId, itemKey, playerId);
    for (const origin of rows) {
      const amount = Math.min(remaining, origin.qty);
      if (!amount) break;
      if (amount === origin.qty) db.prepare('DELETE FROM tonic_origins WHERE player_id = ? AND item_key = ? AND maker_id = ?').run(playerId, itemKey, origin.maker_id);
      else db.prepare('UPDATE tonic_origins SET qty = qty - ? WHERE player_id = ? AND item_key = ? AND maker_id = ?').run(amount, playerId, itemKey, origin.maker_id);
      removed.push({ maker: origin.maker_id, qty: amount });
      remaining -= amount;
    }
  }
  db.prepare(`INSERT INTO inventory (player_id, item_key, qty) VALUES (?, ?, ?)
    ON CONFLICT(player_id, item_key) DO UPDATE SET qty = excluded.qty`).run(playerId, itemKey, qty);
  if (tracked && delta > 0) {
    for (const origin of origins) db.prepare(`INSERT INTO tonic_origins (player_id, item_key, maker_id, qty) VALUES (?, ?, ?, ?)
      ON CONFLICT(player_id, item_key, maker_id) DO UPDATE SET qty = qty + excluded.qty`).run(playerId, itemKey, origin.maker, origin.qty);
  }
  return removed;
}

function deliverPendingTradeReceipts(playerId, now) {
  const rows = db.prepare('SELECT * FROM pending_trade_receipts WHERE player_id = ? AND available_at <= ? ORDER BY available_at, receipt_id').all(playerId, now);
  for (const receipt of rows) {
    const stored = db.prepare('SELECT qty FROM inventory WHERE player_id = ? AND item_key = ?').get(playerId, receipt.item_key)?.qty || 0;
    const accepted = Math.min(receipt.qty, Math.max(0, inventoryCapacity(playerId) - stored));
    if (accepted <= 0) continue;
    let remaining = accepted;
    const origins = [];
    const pendingOrigins = [];
    for (const origin of JSON.parse(receipt.origins)) {
      const amount = Math.min(origin.qty, remaining);
      if (amount > 0) origins.push({ maker: origin.maker, qty: amount });
      if (origin.qty > amount) pendingOrigins.push({ maker: origin.maker, qty: origin.qty - amount });
      remaining -= amount;
    }
    addItem(playerId, receipt.item_key, accepted, origins);
    if (accepted >= receipt.qty) db.prepare('DELETE FROM pending_trade_receipts WHERE receipt_id = ?').run(receipt.receipt_id);
    else db.prepare('UPDATE pending_trade_receipts SET qty = ?, origins = ? WHERE receipt_id = ?').run(receipt.qty - accepted, JSON.stringify(pendingOrigins), receipt.receipt_id);
  }
}

function inventoryOf(playerId) {
  const rows = db.prepare('SELECT item_key, qty FROM inventory WHERE player_id = ?').all(playerId);
  return Object.fromEntries(rows.map((row) => [row.item_key, row.qty]));
}

function worldWeatherAt(time) {
  const period = Math.floor(time / 3600000);
  if (period * 3600000 >= tsunamiStartsAt && crypto.createHash('sha256').update(`world-tsunami:${period}`).digest()[0] < 43) return 'tsunami';
  return ['clear', 'rain', 'drought', 'acid', 'freeze'][crypto.createHash('sha256').update(`world-weather:${period}`).digest()[0] % 5];
}

function worldBloodMoonAt(time) {
  const period = Math.floor(time / 3600000);
  return { period, active: period % 7 === 0, startsAt: period * 3600000, nextAt: (Math.floor(period / 7) + 1) * 7 * 3600000 };
}

function publicOceanAt(time) {
  const window = Math.floor(time / 1800000);
  const start = window * 1800000;
  return { window, open: time < start + 1200000, nextChange: time < start + 1200000 ? start + 1200000 : start + 1800000 };
}

function playerWeatherAt(createdAt, time) {
  return time < createdAt + 3 * 3600000 ? 'clear' : worldWeatherAt(time);
}

function waterMultiplier(playerId, now) {
  const player = db.prepare('SELECT created_at FROM players WHERE player_id = ?').get(playerId);
  const charge = db.prepare('SELECT barrier_charge_ms FROM player_progress WHERE player_id = ?').get(playerId).barrier_charge_ms;
  const barrier = charge > 0 && db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'barrier' AND status = 'placed'").get(playerId);
  return playerWeatherAt(player.created_at, now) === 'drought' && !barrier ? 2 : 1;
}

function productionPrice(playerId, item, now) {
  const cost = { ...productionRecipes[item].cost };
  if (cost.water) cost.water *= waterMultiplier(playerId, now);
  return cost;
}

function startPendingInvasion(playerId) {
  const combat = db.prepare('SELECT active FROM island_combat WHERE player_id = ?').get(playerId);
  if (combat.active) return;
  const pending = db.prepare('SELECT day, archetype FROM pending_invasions WHERE player_id = ? ORDER BY rowid LIMIT 1').get(playerId);
  if (!pending) return;
  const eventAt = pending.day < 0 ? (-pending.day - 1) * 3600000 : 0;
  const createdAt = db.prepare('SELECT created_at FROM players WHERE player_id = ?').get(playerId).created_at;
  const strengthDay = pending.day < 0 ? Math.floor(Math.max(0, eventAt - createdAt) / 3600000) + 1 : pending.day;
  const hp = Math.round((80 + strengthDay * 15) * [1, 1.15, 1.3][pending.archetype]);
  db.prepare("UPDATE island_combat SET active = 1, kind = 'invasion', archetype = ?, hp = ?, max_hp = ?, invasion_day = ?, enemy_timer = 1.6, hero_timer = 1.4, pirate_timer = 1.4, mermaid_timer = 1, turret_timer = 0.8, enemy_angle = 0.6 WHERE player_id = ?")
    .run(pending.archetype, hp, hp, pending.day, playerId);
  db.prepare('DELETE FROM pending_invasions WHERE player_id = ? AND day = ?').run(playerId, pending.day);
}

const childFocusRoles = { balanced: 'none', fishing: 'salvage', farm: 'farm', craft: 'craft', ocean: 'water' };

function advanceChild(child, elapsed) {
  let stage = child.stage;
  let growth = child.growth_ms + elapsed;
  let role = child.role;
  while (stage < 3 && growth >= 180 * 60000) {
    growth -= 180 * 60000;
    stage += 1;
    if (stage === 3) role = childFocusRoles[child.focus];
  }
  if (stage === 3) growth = 0;
  db.prepare('UPDATE family_children SET stage = ?, growth_ms = ?, role = ? WHERE child_id = ?').run(stage, growth, role, child.child_id);
}

function childTraitCount(playerId, trait) {
  const expedition = db.prepare('SELECT return_at, crew_ids FROM mermaid_expedition WHERE player_id = ?').get(playerId);
  const away = expedition.return_at === null ? [] : JSON.parse(expedition.crew_ids);
  const role = trait === '灵泉圣体' ? 'farm' : 'salvage';
  return db.prepare('SELECT child_id, stage, role FROM family_children WHERE player_id = ? AND (trait = ? OR second_trait = ?)').all(playerId, trait, trait).filter((child) => !away.includes(child.child_id) && (child.stage === 2 || (child.stage >= 3 && child.role === role))).length;
}

function childTalentCount(playerId, talent) {
  const expedition = db.prepare('SELECT return_at, crew_ids FROM mermaid_expedition WHERE player_id = ?').get(playerId);
  const away = expedition.return_at === null ? [] : JSON.parse(expedition.crew_ids);
  return db.prepare('SELECT child_id FROM family_children WHERE player_id = ? AND inherited_talent = ?').all(playerId, talent).filter((child) => !away.includes(child.child_id)).length;
}

const specialJianglingOutfits = new Set(['shirt', 'maid', 'bikini', 'nurse', 'tennis', 'denim', 'onsen', 'secretary', 'silk', 'tide', 'qipao', 'rabbit', 'pirate', 'champagne', 'firefly', 'fox', 'swan', 'dancer', 'sport', 'wedding']);

function settleFamily(playerId, now) {
  const family = db.prepare('SELECT * FROM family_state WHERE player_id = ?').get(playerId);
  if (family.pending_at === null || family.pending_at > now) return;
  if (crypto.randomInt(10000) < family.pending_rate * 100) {
    db.prepare('UPDATE family_state SET pending_at = NULL, pending_silk = 0, pending_champagne = 0, pending_tide = 0, pending_robe = 0, pending_rabbit = 0, pending_fox = 0, pending_swan = 0, pending_dancer = 0, pending_night_feast = 0, pregnancy_wedding = pending_wedding, pending_wedding = 0, pregnancy_dancer = ?, pregnancy_night_feast = ?, pregnancy_swan = ?, pregnancy_fox = ?, pregnant_at = ?, pregnancy_quality = ?, pregnancy_crit = ?, pregnancy_silk = ?, pregnancy_tide = ?, pregnancy_rabbit = ?, pregnancy_wish_seed = ?, pregnancy_wish_slot = -1, pregnancy_listen_slot = -1, pity_bonus = 0 WHERE player_id = ?')
      .run(family.pending_dancer, family.pending_night_feast, family.pending_swan, family.pending_fox, family.pending_at, family.pending_crit ? 50 : 10, family.pending_crit, family.pending_silk, family.pending_tide, family.pending_rabbit, crypto.randomInt(10000), playerId);
  } else {
    let experience = family.bond_experience + 15 * (family.pending_robe ? 2 : 1);
    let level = family.bond_level;
    while (experience >= 40 + level * 30) {
      experience -= 40 + level * 30;
      level += 1;
    }
    db.prepare('UPDATE family_state SET pending_at = NULL, pending_silk = 0, pending_champagne = 0, pending_tide = 0, pending_robe = 0, pending_rabbit = 0, pending_fox = 0, pending_swan = 0, pending_dancer = 0, pending_night_feast = 0, pending_wedding = 0, pity_bonus = MIN(80, pity_bonus + ?), bond_level = ?, bond_experience = ? WHERE player_id = ?').run((family.pending_silk || family.pending_champagne ? 40 : 20) + (family.pending_robe ? 15 : 0), level, experience, playerId);
  }
}

function weddingBoostActive(family, now) {
  return family.wedding_boost_from <= now && now < family.wedding_boost_until || family.wedding_next_from <= now && now < family.wedding_next_until;
}

function mananAttributeBoost(player, family, now) {
  return (weddingBoostActive(family, now) ? 1.2 : 1) * (family.manan_outfit === 'hawaiian' && playerWeatherAt(player.created_at, now) === 'drought' ? 1.2 : 1);
}

function bodyStaminaBonus(level) {
  return Math.min(0.5, Math.max(0, level - 1) * 0.05);
}

function mananActionCost(playerId, amount, now) {
  const player = db.prepare('SELECT created_at FROM players WHERE player_id = ?').get(playerId);
  const family = db.prepare('SELECT * FROM family_state WHERE player_id = ?').get(playerId);
  const outfit = family.manan_outfit;
  const progress = db.prepare('SELECT barrier_charge_ms, heater_charge_ms FROM player_progress WHERE player_id = ?').get(playerId);
  const warm = db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND status = 'placed' AND ((building_type = 'barrier' AND ? > 0) OR (building_type = 'heater' AND ? > 0) OR (building_type = 'grill' AND level >= 3))").get(playerId, progress.barrier_charge_ms, progress.heater_charge_ms);
  const bodyLevel = db.prepare('SELECT body_level FROM hero_arts WHERE player_id = ?').get(playerId).body_level;
  return amount * (playerWeatherAt(player.created_at, now) === 'freeze' && outfit !== 'polar' && !warm ? 1 + 0.5 * (1 - bodyStaminaBonus(bodyLevel)) : 1) / mananAttributeBoost(player, family, now);
}

function consumeMananStamina(playerId, amount) {
  const progress = db.prepare('SELECT manan_stamina FROM player_progress WHERE player_id = ?').get(playerId);
  if (progress.manan_stamina < amount) throw new Error('MANAN_STAMINA_LOW');
  db.prepare('UPDATE player_progress SET manan_stamina = manan_stamina - ? WHERE player_id = ?').run(amount, playerId);
}

function requireAwake(playerId, now) {
  const family = db.prepare('SELECT sleep_until FROM family_state WHERE player_id = ?').get(playerId);
  if (family.sleep_until > now) throw new Error('MANAN_SLEEPING');
}

function claimPublicIsland(playerId, expedition) {
  const owner = db.prepare('SELECT power FROM public_island_owners WHERE window_id = ? AND island_index = ?').get(expedition.public_window, expedition.island_index);
  const captured = !owner || expedition.public_power > owner.power;
  if (captured) {
    const player = db.prepare('SELECT nickname FROM players WHERE player_id = ?').get(playerId);
    db.prepare(`INSERT INTO public_island_owners (window_id, island_index, owner_id, owner_name, power, captured_at) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(window_id, island_index) DO UPDATE SET owner_id = excluded.owner_id, owner_name = excluded.owner_name, power = excluded.power, captured_at = excluded.captured_at`)
      .run(expedition.public_window, expedition.island_index, playerId, player.nickname, expedition.public_power, expedition.return_at);
  }
  return captured;
}

function settleDuePublicExpeditions(now) {
  const due = db.prepare("SELECT * FROM mermaid_expedition WHERE target_kind = 'public' AND return_at IS NOT NULL AND return_at <= ? ORDER BY return_at, player_id").all(now);
  const settled = new Map();
  for (const expedition of due) {
    const result = settlePlayer(expedition.player_id, now);
    settled.set(expedition.player_id, result);
    if (result.awaitingReveal && !expedition.public_result) {
      const captured = claimPublicIsland(expedition.player_id, expedition);
      db.prepare('UPDATE mermaid_expedition SET public_result = ? WHERE player_id = ?').run(captured ? 'captured' : 'defended', expedition.player_id);
    }
  }
  return settled;
}

function chargeBarrier(playerId) {
  const placed = db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'barrier' AND status = 'placed'").get(playerId);
  if (!placed) return 0;
  let charge = db.prepare('SELECT barrier_charge_ms FROM player_progress WHERE player_id = ?').get(playerId).barrier_charge_ms;
  if (charge <= 0 && (inventoryOf(playerId).spring || 0) >= 1) {
    addItem(playerId, 'spring', -1);
    charge = 60000;
    db.prepare('UPDATE player_progress SET barrier_charge_ms = ? WHERE player_id = ?').run(charge, playerId);
  }
  return charge;
}

function settleNightFeastWake(playerId, now) {
  const family = db.prepare('SELECT sleep_until, night_feast_wake_pending FROM family_state WHERE player_id = ?').get(playerId);
  if (!family.night_feast_wake_pending || family.sleep_until > now) return;
  db.prepare('UPDATE family_state SET night_feast_wake_pending = 0 WHERE player_id = ?').run(playerId);
  db.prepare('UPDATE players SET crit_charges = MIN(3, crit_charges + 1) WHERE player_id = ?').run(playerId);
  if (db.prepare('SELECT crit_charges FROM players WHERE player_id = ?').get(playerId).crit_charges === 3) db.prepare('UPDATE player_progress SET crit_progress_ms = 0 WHERE player_id = ?').run(playerId);
}

function settleNurseWake(playerId, now) {
  const family = db.prepare('SELECT sleep_until, nurse_wake_pending FROM family_state WHERE player_id = ?').get(playerId);
  if (!family.nurse_wake_pending || family.sleep_until > now) return;
  db.prepare('UPDATE family_state SET nurse_wake_pending = 0, manan_injury_until = 0, manan_cold_ms = 0, manan_frost_ms = 0 WHERE player_id = ?').run(playerId);
}

function settleLateSleepWake(playerId, now) {
  const family = db.prepare('SELECT sleep_until, late_sleep_pending FROM family_state WHERE player_id = ?').get(playerId);
  if (!family.late_sleep_pending || family.sleep_until > now) return;
  db.prepare('UPDATE family_state SET late_sleep_pending = 0 WHERE player_id = ?').run(playerId);
  db.prepare("UPDATE players SET sleep_title = CASE WHEN sleep_title_unlocked = 0 THEN '海岛时间管理大师' ELSE sleep_title END, sleep_title_unlocked = 1 WHERE player_id = ?").run(playerId);
}

function settlePlayer(playerId, now, resolveAssistance = true) {
  let waitingForAssist = false;
  if (resolveAssistance) {
    const assignment = db.prepare('SELECT player_id FROM invasion_help_attacks WHERE helper_id = ? AND ended_at IS NULL').get(playerId);
    if (assignment) {
      const target = settlePlayer(assignment.player_id, now, false);
      const active = db.prepare('SELECT 1 FROM invasion_help_attacks WHERE helper_id = ? AND ended_at IS NULL').get(playerId);
      if (target.awaitingReveal && active) {
        now = Math.min(now, target.simulatedAt);
        waitingForAssist = true;
      }
    }
  }
  const player = db.prepare('SELECT created_at FROM players WHERE player_id = ?').get(playerId);
  const progress = db.prepare('SELECT last_simulated_ms FROM player_progress WHERE player_id = ?').get(playerId);
  db.prepare('INSERT OR IGNORE INTO offline_session (player_id, started_ms) VALUES (?, ?)').run(playerId, progress.last_simulated_ms);
  const offlineStart = db.prepare('SELECT started_ms FROM offline_session WHERE player_id = ?').get(playerId).started_ms;
  const shelter = db.prepare("SELECT level FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(playerId);
  const offlineLimit = (8 + Math.min(3, shelter ? shelter.level : 0) * 2) * 3600000;
  let current = progress.last_simulated_ms;
  const rewardEnd = Math.min(now, offlineStart + offlineLimit);
  const elapsedSec = Math.max(0, rewardEnd - current) / 1000;
  const gains = {};
  const stored = Object.fromEntries(db.prepare('SELECT item_key, qty FROM offline_storage WHERE player_id = ?').all(playerId).map((item) => [item.item_key, item.qty]));
  while (current < now) {
    const pendingReveal = db.prepare('SELECT pending_at FROM family_state WHERE player_id = ?').get(playerId).pending_at;
    if (pendingReveal !== null && pendingReveal <= current) break;
    resolvePendingSharedBreeding(playerId, current);
    resolvePendingChildGifts(playerId, current);
    deliverPendingTradeReceipts(playerId, current);
    const day = Math.floor(Math.max(0, current - player.created_at) / 3600000) + 1;
    const combat = db.prepare('SELECT active, last_invasion_day FROM island_combat WHERE player_id = ?').get(playerId);
    if (day % 7 === 0 && combat.last_invasion_day < day) {
      db.prepare('INSERT INTO pending_invasions (player_id, day, archetype) VALUES (?, ?, ?)').run(playerId, day, crypto.randomInt(3));
      db.prepare('UPDATE island_combat SET last_invasion_day = ? WHERE player_id = ?').run(day, playerId);
    }
    const bloodMoon = worldBloodMoonAt(current);
    if (bloodMoon.active && player.created_at + 3 * 3600000 <= bloodMoon.startsAt) {
      const inserted = db.prepare('INSERT OR IGNORE INTO world_blood_moon_events (player_id, period) VALUES (?, ?)').run(playerId, bloodMoon.period);
      if (inserted.changes) db.prepare('INSERT INTO pending_invasions (player_id, day, archetype) VALUES (?, ?, ?)').run(playerId, -bloodMoon.period - 1, bloodMoon.period % 3);
    }
    if (current < rewardEnd) startPendingInvasion(playerId);
    const weather = playerWeatherAt(player.created_at, current);
    const tiles = db.prepare('SELECT * FROM island_tiles WHERE player_id = ?').all(playerId);
    const tileMap = new Set(tiles.map((tile) => `${tile.gx},${tile.gz}`));
    const buildings = db.prepare("SELECT * FROM island_buildings WHERE player_id = ? AND status = 'placed'").all(playerId);
    const ritual = db.prepare('SELECT dragon_ritual_ms FROM mermaid_state WHERE player_id = ?').get(playerId).dragon_ritual_ms;
    const ritualActive = ritual > 0 && buildings.some((building) => building.building_type === 'pool' && building.level >= 3) && buildings.some((building) => building.building_type === 'spirit_pool');
    const fence = buildings.find((building) => building.building_type === 'fence');
    const shelter = buildings.find((building) => building.building_type === 'shelter');
    const hero = db.prepare('SELECT * FROM hero_arts WHERE player_id = ?').get(playerId);
    const barrierPlaced = buildings.some((building) => building.building_type === 'barrier');
    const barrierCharge = barrierPlaced ? chargeBarrier(playerId) : 0;
    const barrier = barrierCharge > 0;
    const heaterRunning = weather === 'freeze' && !barrier && !buildings.some((building) => building.building_type === 'grill' && building.level >= 3) && buildings.some((building) => building.building_type === 'heater');
    let heaterCharge = db.prepare('SELECT heater_charge_ms FROM player_progress WHERE player_id = ?').get(playerId).heater_charge_ms;
    if (heaterRunning && heaterCharge <= 0) {
      const stock = inventoryOf(playerId);
      const fuel = stock.charcoal >= 1 ? 'charcoal' : stock.coal >= 1 ? 'coal' : null;
      if (fuel) {
        addItem(playerId, fuel, -1);
        heaterCharge = 300000;
        db.prepare('UPDATE player_progress SET heater_charge_ms = ? WHERE player_id = ?').run(heaterCharge, playerId);
      }
    }
    const weatherFactor = { clear: 1, rain: 1, drought: 1, acid: 2.2, freeze: 0.8, tsunami: 4 }[weather];
    const rate = day > 3 ? 0.22 * (barrier ? 0.15 : weatherFactor) * [1, 0.5, 0.35, 0.2][fence ? fence.level : 0] * (1 - Math.min(0.6, (shelter ? shelter.level : 0) * 0.2)) * (1 - Math.min(0.5, Math.max(0, hero.body_level - 1) * 0.05 * mananAttributeBoost(player, db.prepare('SELECT * FROM family_state WHERE player_id = ?').get(playerId), current))) : 0;
    const multipliers = { driftwood: 1, soil: 1, sand: 1, blacksoil: 1, volcano: 0.5, coral: 0.8, springwell: 0.5, altar: 0 };
    const exposed = tiles.filter((tile) => !tile.is_core && multipliers[tile.tile_type] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => !tileMap.has(`${tile.gx + dx},${tile.gz + dz}`)));
    const untilSink = rate ? exposed.reduce((min, tile) => Math.min(min, Math.ceil(Math.max(0, tile.hp) / (rate * 2.2 * multipliers[tile.tile_type]) * 1000)), Infinity) : Infinity;
    const acidDamage = weather === 'acid' && !barrier ? 0.02 : 0;
    const durabilityFactor = (building) => ['turret', 'fence'].includes(building.building_type) && tiles.some((tile) => tile.gx === building.gx && tile.gz === building.gz && tile.tile_type === 'volcano') ? 1.25 : 1;
    const roofs = buildings.filter((building) => building.building_type === 'rain_roof');
    const roofProtected = (building) => building.building_type !== 'rain_roof' && roofs.some((roof) => Math.abs(roof.gx - building.gx) <= 1 && Math.abs(roof.gz - building.gz) <= 1);
    const untilAcidBreak = acidDamage ? buildings.filter((building) => !roofProtected(building)).reduce((min, building) => Math.min(min, Math.max(1, Math.ceil(building.condition * durabilityFactor(building) / acidDamage * 1000))), Infinity) : Infinity;
    const nextDay = player.created_at + day * 3600000;
    const dusk = player.created_at + (day - 1) * 3600000 + 35 * 60000;
    const untilDusk = dusk > current ? dusk - current : Infinity;
    const familyTiming = db.prepare('SELECT sleep_until, pending_at, pregnant_at, postpartum_until, jiangling_outfit, onsen_boost_from, onsen_boost_until, dancer_boost_from, dancer_boost_until, celebration_until, wedding_boost_from, wedding_boost_until, wedding_next_from, wedding_next_until FROM family_state WHERE player_id = ?').get(playerId);
    const untilWake = familyTiming.sleep_until > current ? familyTiming.sleep_until - current : Infinity;
    const untilCelebrationEnd = familyTiming.celebration_until > current ? familyTiming.celebration_until - current : Infinity;
    const untilWeddingBoundary = Math.min(...[familyTiming.wedding_boost_from, familyTiming.wedding_boost_until, familyTiming.wedding_next_from, familyTiming.wedding_next_until].filter((time) => time > current).map((time) => time - current), Infinity);
    const untilConception = familyTiming.pending_at !== null && familyTiming.pending_at > current ? familyTiming.pending_at - current : Infinity;
    const restAt = familyTiming.pregnant_at === null ? null : familyTiming.pregnant_at + 180 * 60000;
    const untilPregnancyRest = restAt !== null && restAt > current ? restAt - current : Infinity;
    const untilPostpartumEnd = familyTiming.postpartum_until > current ? familyTiming.postpartum_until - current : Infinity;
    const nextWeather = (Math.floor(current / 3600000) + 1) * 3600000;
    const rewardRemaining = current < rewardEnd ? rewardEnd - current : Infinity;
    const pending = db.prepare('SELECT 1 FROM pending_invasions WHERE player_id = ? LIMIT 1').get(playerId);
    const fighting = db.prepare('SELECT active FROM island_combat WHERE player_id = ?').get(playerId).active;
    const growing = db.prepare('SELECT * FROM family_children WHERE player_id = ? AND stage < 3').all(playerId);
    const untilGrowth = growing.reduce((min, child) => Math.min(min, Math.max(1, Math.ceil((180 * 60000 - child.growth_ms) / (familyTiming.jiangling_outfit === 'qipao' && child.stage >= 1 ? 1.3 : 1)))), Infinity);
    const voyage = db.prepare('SELECT return_at, mermaid_crew_ids FROM mermaid_expedition WHERE player_id = ?').get(playerId);
    const untilReturn = voyage.return_at !== null && voyage.return_at > current ? voyage.return_at - current : Infinity;
    const springMultiplier = 1 + childTraitCount(playerId, '灵泉圣体') * 0.35;
    const springBoost = current >= familyTiming.onsen_boost_from && current < familyTiming.onsen_boost_until ? 1.2 : 1;
    const poolRate = buildings.filter((building) => building.building_type === 'spirit_pool').length * 0.025 * springMultiplier * springBoost;
    const ordinarySpringRate = tiles.filter((tile) => tile.tile_type === 'springwell').length * 0.018 * springBoost + (springMultiplier > 1 ? 0 : poolRate);
    const qualitySpringRate = springMultiplier > 1 ? poolRate : 0;
    const springRemainder = db.prepare("SELECT remainder FROM passive_inventory WHERE player_id = ? AND item_key = 'spring'").get(playerId)?.remainder || 0;
    const qualityRemainder = db.prepare("SELECT remainder FROM passive_inventory WHERE player_id = ? AND item_key = 'quality_progress_spring'").get(playerId)?.remainder || 0;
    const untilSpringProduction = Math.min(ordinarySpringRate ? Math.max(1, Math.ceil((1 - springRemainder) / ordinarySpringRate * 1000)) : Infinity, qualitySpringRate ? Math.max(1, Math.ceil((1 - qualityRemainder) / qualitySpringRate * 1000)) : Infinity);
    let untilSpring = Infinity;
    if (barrierPlaced && !barrier && current < rewardEnd) {
      untilSpring = untilSpringProduction;
      const temple = db.prepare('SELECT owner_id FROM temple_state WHERE temple_id = 1').get();
      if (temple.owner_id === playerId) {
        const reward = db.prepare('SELECT last_reward_at FROM temple_rewards WHERE temple_id = 1').get();
        untilSpring = Math.min(untilSpring, Math.max(1, reward.last_reward_at + 25000 - current));
      }
      const expedition = db.prepare('SELECT return_at FROM mermaid_expedition WHERE player_id = ?').get(playerId);
      if (expedition.return_at !== null && expedition.return_at > current) untilSpring = Math.min(untilSpring, expedition.return_at - current);
    }
    const offspringRitual = buildings.some((building) => building.building_type === 'pool' && building.level >= 3) && buildings.some((building) => building.building_type === 'spirit_pool') ? db.prepare('SELECT MIN(ritual_ms) AS remaining FROM mermaid_offspring WHERE player_id = ? AND ritual_ms > 0').get(playerId).remaining : null;
    let untilPearlSpring = Infinity;
    const nestPlaced = buildings.some((building) => building.building_type === 'coralNest');
    const springQty = db.prepare("SELECT qty FROM inventory WHERE player_id = ? AND item_key = 'spring'").get(playerId)?.qty || 0;
    const pearlQty = db.prepare("SELECT qty FROM inventory WHERE player_id = ? AND item_key = 'pearl'").get(playerId)?.qty || 0;
    if (nestPlaced && current < rewardEnd && (springQty < 1 || pearlQty < 2)) {
      if (springQty < 1) untilPearlSpring = untilSpringProduction;
      const temple = db.prepare('SELECT owner_id FROM temple_state WHERE temple_id = 1').get();
      if (temple.owner_id === playerId) {
        const reward = db.prepare('SELECT last_reward_at FROM temple_rewards WHERE temple_id = 1').get();
        untilPearlSpring = Math.min(untilPearlSpring, Math.max(1, reward.last_reward_at + 25000 - current));
      }
      const progress = db.prepare('SELECT mermaid_unlocked, mermaid_speed, salvage_progress_ms FROM player_progress WHERE player_id = ?').get(playerId);
      const mermaid = db.prepare('SELECT form, mood, dragon_ritual_ms FROM mermaid_state WHERE player_id = ?').get(playerId);
      const expedition = db.prepare('SELECT return_at FROM mermaid_expedition WHERE player_id = ?').get(playerId);
      if (progress.mermaid_unlocked && expedition.return_at === null && mermaid.form === 'sea' && !mermaid.dragon_ritual_ms && !db.prepare('SELECT 1 FROM invasion_help_attacks WHERE helper_id = ? AND started_at <= ? AND (ended_at IS NULL OR ended_at > ?)').get(playerId, current, current)) {
        const stage = db.prepare('SELECT mermaid_stage, created_at FROM players WHERE player_id = ?').get(playerId).mermaid_stage;
        const poolLevel = (buildings.find((building) => building.building_type === 'pool') || {}).level || 0;
        const grill = buildings.find((building) => building.building_type === 'grill');
        const weatherSpeed = barrier || (weather === 'freeze' && grill && grill.level >= 3) ? 1 : { clear: 1, rain: 1, drought: 1, acid: 0.9, freeze: 0.6, tsunami: 0.6 }[weather];
        const speed = (familyTiming.postpartum_until > current ? 1.1 : 1) * (1 + (progress.mermaid_speed - 1) * 0.22) * (1 + buildings.filter((building) => building.building_type === 'auto_feeder').length * 0.15) * (1 + nearbyMermaidCoralCount(tiles, buildings) * 0.12) * (poolLevel >= 3 ? 1.2 : 1) * weatherSpeed * (0.8 + mermaid.mood * 0.002) * (familyTiming.dancer_boost_from <= current && familyTiming.dancer_boost_until > current ? 1.3 : 1);
        const cycle = [180000, 120000, 75000, 45000][stage];
        untilPearlSpring = Math.min(untilPearlSpring, Math.max(1, Math.ceil((cycle - progress.salvage_progress_ms) / speed)));
      }
    }
    let untilPearlComplete = Infinity;
    if (nestPlaced && current < rewardEnd && springQty >= 1 && pearlQty >= 2) {
      const breeding = db.prepare('SELECT * FROM mermaid_breeding WHERE player_id = ?').get(playerId);
      const playerProgress = db.prepare('SELECT mermaid_unlocked FROM player_progress WHERE player_id = ?').get(playerId);
      const stage = db.prepare('SELECT mermaid_stage FROM players WHERE player_id = ?').get(playerId).mermaid_stage;
      const roles = [];
      const absent = voyage.return_at === null ? [] : JSON.parse(voyage.mermaid_crew_ids);
      const assisting = db.prepare('SELECT 1 FROM invasion_help_attacks WHERE helper_id = ? AND started_at <= ? AND (ended_at IS NULL OR ended_at > ?)').get(playerId, current, current);
      if (playerProgress.mermaid_unlocked && voyage.return_at === null && !ritual && !assisting) roles.push(['treasure']);
      if (breeding.companion_owned && !absent.includes(0)) roles.push(['guard']);
      for (const child of db.prepare('SELECT offspring_id, roles FROM mermaid_offspring WHERE player_id = ? AND ritual_ms = 0').all(playerId)) if (!absent.includes(child.offspring_id)) roles.push(JSON.parse(child.roles));
      const pair = roles.some((first, index) => roles.slice(index + 1).some((second) => first.some((role) => second.some((other) => role !== other))));
      const eggs = db.prepare("SELECT qty FROM inventory WHERE player_id = ? AND item_key = 'egg_mermaid'").get(playerId)?.qty || 0;
      const pendingEggs = (stored.egg_mermaid || 0) + (gains.egg_mermaid || 0);
      if (((playerProgress.mermaid_unlocked && voyage.return_at === null && !ritual && !assisting && stage >= 2) || pair) && eggs < inventoryCapacity(playerId) && pendingEggs < 1000 + warehouseLevels(playerId) * 1000) {
        untilPearlComplete = Math.max(1, Math.ceil((300 - breeding.pearl_progress) * 1000));
      }
    }
    const assistBoundaries = db.prepare('SELECT started_at, ended_at FROM invasion_help_attacks WHERE (helper_id = ? OR player_id = ?) AND (ended_at IS NULL OR ended_at > ?)').all(playerId, playerId, current);
    const untilAssistBoundary = assistBoundaries.reduce((earliest, assignment) => Math.min(earliest, assignment.started_at > current ? assignment.started_at - current : Infinity, assignment.ended_at !== null && assignment.ended_at > current ? assignment.ended_at - current : Infinity), Infinity);
    const templeHistory = db.prepare('SELECT MIN(end_at) AS end_at FROM temple_pending_history WHERE player_id = ? AND end_at > ?').get(playerId, current).end_at;
    const untilTempleHistory = templeHistory === null ? Infinity : templeHistory - current;
    const nextReceipt = db.prepare('SELECT MIN(available_at) AS at FROM pending_trade_receipts WHERE player_id = ? AND available_at > ?').get(playerId, current).at;
    const untilReceipt = nextReceipt === null ? Infinity : nextReceipt - current;
    const nextShared = db.prepare("SELECT MIN(p.accepted_at) AS at FROM shared_breeding_pending p JOIN shared_breeding_requests r ON r.request_id = p.request_id WHERE r.requester_id = ? AND p.status = 'waiting' AND p.accepted_at > ?").get(playerId, current).at;
    const untilShared = nextShared === null ? Infinity : nextShared - current;
    const nextGift = db.prepare('SELECT MIN(sent_at) AS at FROM pending_child_gifts WHERE recipient_id = ? AND sent_at > ?').get(playerId, current).at;
    const untilGift = nextGift === null ? Infinity : nextGift - current;
    let untilFeederCatch = Infinity;
    const feederResting = familyTiming.postpartum_until > current || (familyTiming.pregnant_at !== null && current >= familyTiming.pregnant_at + 180 * 60000);
    const feederAvailable = current < rewardEnd && !feederResting && (voyage.return_at === null || voyage.return_at <= current) && buildings.some((building) => building.building_type === 'auto_feeder') && db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(playerId).stage === 5 && !db.prepare('SELECT 1 FROM invasion_help_attacks WHERE helper_id = ? AND started_at <= ? AND (ended_at IS NULL OR ended_at > ?)').get(playerId, current, current);
    if (feederAvailable) {
      const fishing = db.prepare('SELECT mermaid_unlocked, auto_fish, rod_level, fishing_progress_ms FROM player_progress WHERE player_id = ?').get(playerId);
      const mermaid = db.prepare('SELECT mood, dragon_ritual_ms FROM mermaid_state WHERE player_id = ?').get(playerId);
      const stamina = db.prepare('SELECT stamina FROM mermaid_expedition WHERE player_id = ?').get(playerId).stamina;
      const feedAmount = familyTiming.jiangling_outfit === 'coral' ? 26 : 20;
      if (fishing.mermaid_unlocked && fishing.auto_fish && !mermaid.dragon_ritual_ms && (stamina <= 100 - feedAmount || mermaid.mood <= mermaidMoodCap(playerId) - feedAmount)) {
        const outfit = db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(playerId).manan_outfit;
        const heatSpeed = weather === 'drought' && !barrier && outfit !== 'fisher' ? 0.8 : 1;
        const sand = tiles.filter((tile) => tile.tile_type === 'sand').length;
        const castTime = Math.max(1100, 3600 - (fishing.rod_level - 1) * 300 - rodTiers[hero.rod_tier].speed * 1000 - sand * 120) / heatSpeed;
        untilFeederCatch = Math.max(1, Math.ceil(castTime - fishing.fishing_progress_ms));
      }
    }
    const step = Math.min(untilFeederCatch, untilGift, untilShared, untilReceipt, untilTempleHistory, untilAssistBoundary, offspringRitual || Infinity, now - current, Math.max(1, nextDay - current), nextWeather - current, untilDusk, untilWake, untilCelebrationEnd, untilWeddingBoundary, untilConception, untilPregnancyRest, untilPostpartumEnd, Math.max(1, untilSink), untilAcidBreak, untilGrowth, rewardRemaining, ritualActive ? ritual : Infinity, pending && fighting && current < rewardEnd ? 1000 : Infinity, barrier ? barrierCharge : untilSpring, heaterRunning && heaterCharge > 0 ? heaterCharge : Infinity, untilReturn, untilPearlSpring, untilPearlComplete);
    const accumulated = { ...stored };
    for (const [item, qty] of Object.entries(gains)) accumulated[item] = (accumulated[item] || 0) + qty;
    const settled = settlePlayerInterval(playerId, current + step, current < rewardEnd, accumulated);
    settleNightFeastWake(playerId, current + step);
    settleNurseWake(playerId, current + step);
    settleLateSleepWake(playerId, current + step);
    if (familyTiming.pregnant_at !== null && familyTiming.jiangling_outfit === 'warm') {
      const earlyEnd = familyTiming.pregnant_at + 360 * 60000;
      const duration = Math.max(0, Math.min(current + step, earlyEnd) - Math.max(current, familyTiming.pregnant_at));
      if (duration) db.prepare('UPDATE family_state SET pregnancy_quality = pregnancy_quality + ? WHERE player_id = ?').run(duration / 720000, playerId);
    }
    if (barrier) db.prepare('UPDATE player_progress SET barrier_charge_ms = ? WHERE player_id = ?').run(Math.max(0, barrierCharge - step), playerId);
    if (heaterRunning && heaterCharge > 0) db.prepare('UPDATE player_progress SET heater_charge_ms = ? WHERE player_id = ?').run(Math.max(0, heaterCharge - step), playerId);
    if (buildings.some((building) => building.building_type === 'pool' && building.level >= 3) && buildings.some((building) => building.building_type === 'spirit_pool')) {
      db.prepare('UPDATE mermaid_offspring SET ritual_ms = MAX(0, ritual_ms - ?), stage = CASE WHEN ritual_ms <= ? THEN 3 ELSE stage END WHERE player_id = ? AND ritual_ms > 0').run(step, step, playerId);
    }
    if (ritualActive) {
      const remaining = Math.max(0, ritual - step);
      db.prepare('UPDATE mermaid_state SET dragon_ritual_ms = ? WHERE player_id = ?').run(remaining, playerId);
      if (!remaining) db.prepare('UPDATE players SET mermaid_stage = 3 WHERE player_id = ? AND mermaid_stage = 2').run(playerId);
    }
    for (const child of growing) advanceChild(child, step * (familyTiming.jiangling_outfit === 'qipao' && child.stage >= 1 ? 1.3 : 1));
    for (const [item, qty] of Object.entries(settled.gains)) gains[item] = (gains[item] || 0) + qty;
    if ((step === untilFeederCatch && (settled.gains.fish || 0) > 0) || step === untilPostpartumEnd || (ritualActive && step === ritual)) {
      const atCatch = settlePlayerInterval(playerId, current + step, false, accumulated);
      for (const [item, qty] of Object.entries(atCatch.gains)) gains[item] = (gains[item] || 0) + qty;
    }
    if (rate) {
      db.prepare('UPDATE island_combat SET durability = MAX(MIN(10, durability), durability - ?) WHERE player_id = ?').run(rate * step / 1000, playerId);
      const sunk = [];
      for (const tile of exposed) {
        const hp = tile.hp - rate * 2.2 * multipliers[tile.tile_type] * step / 1000;
        if (hp <= 0) sunk.push(tile);
        else db.prepare('UPDATE island_tiles SET hp = ? WHERE player_id = ? AND gx = ? AND gz = ?').run(hp, playerId, tile.gx, tile.gz);
      }
      if (sunk.length) {
        const previousLimit = islandDurabilityLimit(playerId);
        for (const building of buildings) {
          const cells = footprint(building.building_type, building.level, building.gx, building.gz, !!building.rotated).cells;
          if (!sunk.some((tile) => cells.some(([gx, gz]) => gx === tile.gx && gz === tile.gz))) continue;
          db.prepare("UPDATE island_buildings SET status = 'damaged', gx = NULL, gz = NULL WHERE building_id = ?").run(building.building_id);
        }
        for (const tile of sunk) db.prepare('DELETE FROM island_tiles WHERE player_id = ? AND gx = ? AND gz = ?').run(playerId, tile.gx, tile.gz);
        adjustIslandDurability(playerId, previousLimit);
      }
    }
    if (acidDamage) {
      const previousLimit = islandDurabilityLimit(playerId);
      const damage = acidDamage * step / 1000;
      for (const building of buildings) {
        if (roofProtected(building)) continue;
        const condition = Math.max(0, building.condition - damage / durabilityFactor(building));
        if (condition <= 0.000001) db.prepare("UPDATE island_buildings SET condition = 0, status = 'damaged', gx = NULL, gz = NULL WHERE building_id = ? AND status = 'placed'").run(building.building_id);
        else db.prepare("UPDATE island_buildings SET condition = ? WHERE building_id = ? AND status = 'placed'").run(condition, building.building_id);
      }
      adjustIslandDurability(playerId, previousLimit);
    }
    current += step;
  }
  const pendingAt = db.prepare('SELECT pending_at FROM family_state WHERE player_id = ?').get(playerId).pending_at;
  const awaitingReveal = pendingAt !== null && pendingAt <= current;
  if (!elapsedSec && !awaitingReveal && !waitingForAssist) {
    chargeBarrier(playerId);
    settlePlayerInterval(playerId, now);
  }
  chargeBarrier(playerId);
  if (!awaitingReveal && !waitingForAssist) {
    resolvePendingSharedBreeding(playerId, now);
    resolvePendingChildGifts(playerId, now);
    deliverPendingTradeReceipts(playerId, now);
    startPendingInvasion(playerId);
    settleNightFeastWake(playerId, now);
    settleNurseWake(playerId, now);
    settleLateSleepWake(playerId, now);
  }
  for (const [item, qty] of Object.entries(gains)) {
    if (qty > 0) db.prepare('INSERT INTO offline_storage (player_id, item_key, qty) VALUES (?, ?, ?) ON CONFLICT(player_id, item_key) DO UPDATE SET qty = qty + excluded.qty').run(playerId, item, qty);
  }
  return { gains, elapsedSec: Math.max(0, Math.min(current, rewardEnd) - offlineStart) / 1000, awaitingReveal, waitingForAssist, simulatedAt: current };
}

function acknowledgeOfflineStorage(playerId, now) {
  const gains = Object.fromEntries(db.prepare('SELECT item_key, qty FROM offline_storage WHERE player_id = ?').all(playerId).map((item) => [item.item_key, item.qty]));
  db.prepare('DELETE FROM offline_storage WHERE player_id = ?').run(playerId);
  db.prepare('INSERT INTO offline_session (player_id, started_ms) VALUES (?, ?) ON CONFLICT(player_id) DO UPDATE SET started_ms = excluded.started_ms').run(playerId, now);
  return gains;
}

function mermaidMoodCap(playerId) {
  return db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'pool' AND status = 'placed' AND level >= 3").get(playerId) ? 120 : 100;
}

function turretRangeWait(turret, tileMap, angle) {
  const layout = footprint('turret', turret.level, turret.gx, turret.gz, !!turret.rotated);
  const x = (turret.gx - 0.5 + (layout.width - 1) / 2) * 1.76;
  const z = (turret.gz - 0.5 + (layout.depth - 1) / 2) * 1.76;
  const range = tileMap.get(`${turret.gx},${turret.gz}`) === 'volcano' ? 8 : 6;
  const radius = 5.2;
  const distance = Math.hypot(x, z);
  if (Math.hypot(Math.cos(angle) * radius - x, Math.sin(angle) * radius - z) <= range + 0.000001) return 0;
  if (!distance) return Infinity;
  const threshold = (radius * radius + distance * distance - range * range) / (2 * radius * distance);
  if (threshold >= 1) return Infinity;
  const entry = Math.atan2(z, x) - Math.acos(Math.max(-1, threshold));
  return (((entry - angle) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)) / 0.35 + 0.00001;
}

function settlePlayerInterval(playerId, now, rewardActive = true, accumulatedGains = {}) {
  const player = db.prepare('SELECT * FROM players WHERE player_id = ?').get(playerId);
  const hero = db.prepare('SELECT * FROM hero_arts WHERE player_id = ?').get(playerId);
  const story = db.prepare('SELECT * FROM story_state WHERE player_id = ?').get(playerId);
  const family = db.prepare('SELECT * FROM family_state WHERE player_id = ?').get(playerId);
  const voyage = db.prepare('SELECT return_at, crew_ids FROM mermaid_expedition WHERE player_id = ?').get(playerId);
  const away = voyage.return_at === null ? [] : JSON.parse(voyage.crew_ids);
  const children = db.prepare('SELECT * FROM family_children WHERE player_id = ?').all(playerId).filter((child) => !away.includes(child.child_id));
  const familyAura = children.some((child) => child.stage === 0) ? 2 : 1;
  const moodCap = mermaidMoodCap(playerId);
  db.prepare('UPDATE mermaid_state SET mood = ? WHERE player_id = ?').run(familyAura > 1 ? moodCap : Math.min(moodCap, db.prepare('SELECT mood FROM mermaid_state WHERE player_id = ?').get(playerId).mood), playerId);
  const farmMultiplier = 1 + children.filter((child) => (child.stage === 2 || (child.stage >= 3 && child.role === 'farm')) && (child.trait === '灵泉圣体' || child.second_trait === '灵泉圣体')).length * 0.35;
  const chestMultiplier = (1 + children.filter((child) => (child.stage === 2 || (child.stage >= 3 && child.role === 'salvage')) && (child.trait === '海风之子' || child.second_trait === '海风之子')).length * 0.2) * (1 + children.filter((child) => child.inherited_talent === 'salvage').length * 0.1) * (player.talent === 'salvage' ? 1.5 : 1);
  const inheritedBondMultiplier = 1 + children.length * 0.05;
  const progress = db.prepare('SELECT * FROM player_progress WHERE player_id = ?').get(playerId);
  const recoverySeconds = Math.max(0, now - progress.last_simulated_ms) / 1000;
  const mermaid = db.prepare('SELECT * FROM mermaid_state WHERE player_id = ?').get(playerId);
  const expedition = db.prepare('SELECT * FROM mermaid_expedition WHERE player_id = ?').get(playerId);
  const shelter = db.prepare("SELECT level FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(playerId);
  const offlineLimit = (8 + Math.min(3, shelter ? shelter.level : 0) * 2) * 3600000;
  const elapsed = rewardActive ? Math.min(offlineLimit, Math.max(0, now - progress.last_simulated_ms)) : 0;
  const start = now - elapsed;
  const assisting = !!db.prepare('SELECT 1 FROM invasion_help_attacks WHERE helper_id = ? AND started_at <= ? AND (ended_at IS NULL OR ended_at > ?)').get(playerId, start, start);
  const gains = {};
  const storageCapacity = 1000 + warehouseLevels(playerId) * 1000;
  const backpackCapacity = inventoryCapacity(playerId);
  function grantAvailable(item) {
    const existing = db.prepare('SELECT qty FROM inventory WHERE player_id = ? AND item_key = ?').get(playerId, item)?.qty || 0;
    return Math.max(0, Math.min(storageCapacity - (accumulatedGains[item] || 0), backpackCapacity - existing) - (gains[item] || 0));
  }
  function grant(item, qty) {
    if (qty < 1) return;
    gains[item] = (gains[item] || 0) + Math.min(qty, grantAvailable(item));
  }
  function grantCombatReward(item, qty) {
    const accepted = Math.floor(Math.min(qty, grantAvailable(item)));
    if (accepted > 0) grant(item, accepted);
    if (accepted < qty) db.prepare('INSERT INTO combat_reward_pending (player_id, item_key, qty) VALUES (?, ?, ?) ON CONFLICT(player_id, item_key) DO UPDATE SET qty = qty + excluded.qty').run(playerId, item, qty - accepted);
  }
  const temple = db.prepare('SELECT owner_id FROM temple_state WHERE temple_id = 1').get();
  if (rewardActive && temple.owner_id === playerId) {
    const reward = db.prepare('SELECT last_reward_at, reward_cycles FROM temple_rewards WHERE temple_id = 1').get();
    const rewardStart = Math.max(now - offlineLimit, reward.last_reward_at);
    const cycles = Math.floor((now - rewardStart) / 25000);
    grant('spring', cycles);
    grant('pearl', cycles);
    grant('artifact_fragment', Math.floor((reward.reward_cycles + cycles) / 5) - Math.floor(reward.reward_cycles / 5));
    grant('tile_altar', Math.floor((reward.reward_cycles + cycles) / 20));
    db.prepare('UPDATE temple_rewards SET last_reward_at = ?, reward_cycles = ? WHERE temple_id = 1').run(rewardStart + cycles * 25000, (reward.reward_cycles + cycles) % 20);
  } else if (!rewardActive && temple.owner_id === playerId) {
    db.prepare('UPDATE temple_rewards SET last_reward_at = ? WHERE temple_id = 1').run(now);
  }
  const historicalTemples = db.prepare('SELECT * FROM temple_pending_history WHERE player_id = ? ORDER BY history_id').all(playerId);
  for (const history of historicalTemples) {
    const end = Math.min(now, history.end_at);
    if (end <= history.last_reward_at) {
      if (now >= history.end_at) db.prepare('DELETE FROM temple_pending_history WHERE history_id = ?').run(history.history_id);
      continue;
    }
    if (rewardActive) {
      const rewardStart = Math.max(now - offlineLimit, history.last_reward_at);
      const cycles = Math.max(0, Math.floor((end - rewardStart) / 25000));
      grant('spring', cycles);
      grant('pearl', cycles);
      grant('artifact_fragment', Math.floor((history.reward_cycles + cycles) / 5) - Math.floor(history.reward_cycles / 5));
      grant('tile_altar', Math.floor((history.reward_cycles + cycles) / 20));
      db.prepare('UPDATE temple_pending_history SET last_reward_at = ?, reward_cycles = ? WHERE history_id = ?').run(rewardStart + cycles * 25000, (history.reward_cycles + cycles) % 20, history.history_id);
    } else db.prepare('UPDATE temple_pending_history SET last_reward_at = ? WHERE history_id = ?').run(end, history.history_id);
    if (now >= history.end_at) db.prepare('DELETE FROM temple_pending_history WHERE history_id = ?').run(history.history_id);
  }
  const tiles = db.prepare('SELECT gx, gz, tile_type FROM island_tiles WHERE player_id = ?').all(playerId);
  const tileMap = new Map(tiles.map((tile) => [`${tile.gx},${tile.gz}`, tile.tile_type]));
  const buildings = db.prepare("SELECT * FROM island_buildings WHERE player_id = ? AND status = 'placed'").all(playerId);
  const weather = playerWeatherAt(player.created_at, start);
  const barrier = buildings.some((building) => building.building_type === 'barrier') && progress.barrier_charge_ms > 0;
  const intervalStart = progress.last_simulated_ms;
  const night = (Math.max(0, intervalStart - player.created_at) % 3600000) >= 35 * 60000;
  const onsenActive = intervalStart >= family.onsen_boost_from && intervalStart < family.onsen_boost_until;
  const celebration = intervalStart < family.celebration_until ? 1.1 : 1;
  const weddingBoost = mananAttributeBoost(player, family, intervalStart);
  const jacket = family.manan_outfit === 'jacket';
  const exposureWeather = playerWeatherAt(player.created_at, intervalStart);
  const rain = !barrier && ((exposureWeather === 'rain' && !jacket) || (exposureWeather === 'acid' && !jacket && family.manan_outfit !== 'cloak'));
  const warm = barrier || buildings.some((building) => building.building_type === 'grill' && building.level >= 3) || progress.heater_charge_ms > 0 && buildings.some((building) => building.building_type === 'heater');
  const cold = exposureWeather === 'freeze' && !warm && family.manan_outfit !== 'polar';
  const exposed = family.sleep_until <= intervalStart && ((night && !jacket) || rain || cold);
  const freezing = exposureWeather === 'freeze' && !warm;
  const updateCold = (exposure, frost, susceptible) => {
    if (!susceptible) return { exposure: 0, frost: Math.max(0, frost - recoverySeconds * 1000) };
    const nextExposure = Math.min(300000, exposure + recoverySeconds * 1000);
    return { exposure: nextExposure, frost: nextExposure >= 300000 ? 300000 : frost };
  };
  const mananCold = updateCold(family.manan_cold_ms, family.manan_frost_ms, freezing && family.manan_outfit !== 'polar' && family.sleep_until <= intervalStart);
  const jianglingCold = updateCold(family.jiangling_cold_ms, family.jiangling_frost_ms, freezing && family.jiangling_outfit !== 'warm' && story.stage === 5 && family.postpartum_until <= intervalStart);
  db.prepare('UPDATE family_state SET manan_cold_ms = ?, manan_frost_ms = ?, jiangling_cold_ms = ?, jiangling_frost_ms = ? WHERE player_id = ?').run(mananCold.exposure, mananCold.frost, jianglingCold.exposure, jianglingCold.frost, playerId);
  const postpartum = family.postpartum_until > intervalStart;
  const staminaRate = 0.1 * (1 + (shelter ? shelter.level : 0) * 0.1) * familyAura * (postpartum ? 1.1 : 1) * (family.sleep_until <= intervalStart && intervalStart < family.nurse_care_until ? 1.5 : 1) * (onsenActive ? 1.4 : 1) * weddingBoost * (1 + bodyStaminaBonus(hero.body_level)) - (exposed ? 0.15 : 0);
  db.prepare('UPDATE player_progress SET manan_stamina = MAX(0, MIN(100, manan_stamina + ?)) WHERE player_id = ?').run(recoverySeconds * staminaRate, playerId);
  const grill = buildings.find((building) => building.building_type === 'grill');
  const crops = new Map(db.prepare('SELECT farm_crops.building_id, farm_crops.crop FROM farm_crops JOIN island_buildings ON island_buildings.building_id = farm_crops.building_id WHERE island_buildings.player_id = ?').all(playerId).map((row) => [row.building_id, row.crop]));
  const mist = db.prepare('SELECT * FROM mermaid_mist WHERE player_id = ?').get(playerId);
  let mistTime = Math.max(0, now - progress.last_simulated_ms) / 1000;
  let mistRemaining = mist.remaining;
  let mistCooldown = mist.cooldown;
  let mistIndex = mist.island_index;
  const mistSpeed = 1 + buildings.filter((building) => building.building_type === 'lighthouse').length * 0.45;
  while (mistTime > 0.000001) {
    if (mistCooldown === 0 && mistRemaining === 90) {
      const cycle = 90 + 60 / mistSpeed;
      const cycles = Math.floor(mistTime / cycle);
      if (cycles > 0) {
        mistIndex = (mistIndex + cycles) % 3;
        mistTime -= cycles * cycle;
        if (mistTime <= 0.000001) break;
      }
    }
    if (mistCooldown > 0) {
      const step = Math.min(mistTime, mistCooldown / mistSpeed);
      mistCooldown = Math.max(0, mistCooldown - step * mistSpeed);
      mistTime -= step;
      if (mistCooldown <= 0.000001) { mistCooldown = 0; mistRemaining = 90; }
    } else {
      const step = Math.min(mistTime, mistRemaining);
      mistRemaining = Math.max(0, mistRemaining - step);
      mistTime -= step;
      if (mistRemaining <= 0.000001) { mistRemaining = 0; mistIndex = (mistIndex + 1) % 3; mistCooldown = 60; }
    }
  }
  db.prepare('UPDATE mermaid_mist SET island_index = ?, remaining = ?, cooldown = ? WHERE player_id = ?')
    .run(mistIndex, mistRemaining, mistCooldown, playerId);
  const pets = Object.fromEntries(db.prepare('SELECT * FROM pet_state WHERE player_id = ?').all(playerId).map((pet) => [pet.species, pet]));
  const encounter = db.prepare('SELECT * FROM sea_encounter WHERE player_id = ?').get(playerId);
  if (!encounter.kind) {
    const nestMultiplier = buildings.some((building) => building.building_type === 'pet_nest') ? 2 : 0;
    const gullSpeed = pets.gull && pets.gull.owned ? 0.45 * (1 + pets.gull.generation * 0.1) * nestMultiplier : 0;
    const lighthouseSpeed = 0.35 * buildings.filter((building) => building.building_type === 'lighthouse').length;
    const timer = encounter.timer - elapsed / 1000 * ((1 + hero.sense_level * 0.1) * weddingBoost + gullSpeed + lighthouseSpeed);
    if (timer <= 0) {
      const roll = crypto.randomInt(10000) / 10000;
      const mutationChance = 0.05 * (1 + rodTiers[hero.rod_tier].rare);
      const kind = roll < 0.1 ? 'goldbox' : roll < 0.1 + mutationChance ? 'mutation' : roll < 0.1 + mutationChance + (0.9 - mutationChance) * 0.62 ? 'bottle' : 'darkbox';
      db.prepare('UPDATE sea_encounter SET kind = ?, timer = ? WHERE player_id = ?').run(kind, 38 + crypto.randomInt(20001) / 1000, playerId);
    } else db.prepare('UPDATE sea_encounter SET timer = ? WHERE player_id = ?').run(timer, playerId);
  }
  const absentMermaids = expedition.return_at === null ? [] : JSON.parse(expedition.mermaid_crew_ids);
  const offspring = db.prepare('SELECT offspring_id, roles, stage, ritual_ms, form FROM mermaid_offspring WHERE player_id = ?').all(playerId).filter((child) => !absentMermaids.includes(child.offspring_id));
  const roleCount = (role) => offspring.filter((child) => !child.ritual_ms && JSON.parse(child.roles).includes(role)).length;
  const islandDragon = progress.mermaid_unlocked && expedition.return_at === null && !assisting && player.mermaid_stage >= 3 && mermaid.form === 'island' && !mermaid.dragon_ritual_ms || offspring.some((child) => child.stage >= 3 && child.form === 'island' && !child.ritual_ms);
  const dragonFarmMultiplier = islandDragon ? 1.25 : 1;
  const daoBonus = family.dao_boost_from <= intervalStart && family.dao_boost_until > intervalStart ? 1.25 : 1;
  const denimBonus = story.stage === 5 && !night && family.jiangling_outfit === 'denim' && !(family.pregnant_at !== null && intervalStart >= family.pregnant_at + 180 * 60000) && !postpartum ? 1.15 : 1;
  const jianglingResting = (family.pregnant_at !== null && intervalStart >= family.pregnant_at + 180 * 60000) || postpartum;
  const maidDuty = story.stage === 5 && !jianglingResting && !night && family.jiangling_outfit === 'maid' ? 1.25 : 1;
  const canWorkFarm = !jianglingResting || family.sleep_until <= intervalStart || dragonFarmMultiplier > 1 || children.some((child) => child.stage === 2 || (child.stage >= 3 && child.role === 'farm'));
  const canCollectWater = !jianglingResting || family.sleep_until <= intervalStart || dragonFarmMultiplier > 1 || children.some((child) => child.stage === 2 || (child.stage >= 3 && child.role === 'water'));
  const combat = db.prepare('SELECT * FROM island_combat WHERE player_id = ?').get(playerId);
  if (combat.active) {
    const turret = buildings.find((building) => building.building_type === 'turret');
    const fence = buildings.some((building) => building.building_type === 'fence');
    const barrier = buildings.some((building) => building.building_type === 'barrier') && progress.barrier_charge_ms > 0;
    const companion = db.prepare('SELECT companion_owned FROM mermaid_breeding WHERE player_id = ?').get(playerId).companion_owned;
    const allies = combat.kind === 'invasion' ? db.prepare('SELECT * FROM invasion_help_attacks WHERE player_id = ? AND invasion_day = ? AND started_at <= ? AND (ended_at IS NULL OR ended_at > ?)').all(playerId, combat.invasion_day, start, start) : [];
    let current = start;
    let remainingCombat = elapsed / 1000;
    while (remainingCombat > 0.000001 && combat.hp > 0) {
      const mermaidReady = progress.mermaid_unlocked && !assisting && !mermaid.dragon_ritual_ms && (expedition.return_at === null || current >= expedition.return_at);
      const guardian = mermaidReady && combat.kind === 'invasion' ? 1 + (companion + roleCount('guard')) * 0.45 : 1;
      const untilReturn = progress.mermaid_unlocked && expedition.return_at !== null && current < expedition.return_at ? (expedition.return_at - current) / 1000 : Infinity;
      const pirateReady = combat.kind === 'invasion' && story.stage === 5 && family.jiangling_outfit === 'pirate' && !jianglingResting;
      const heroAwake = current >= family.sleep_until;
      const untilWake = heroAwake ? Infinity : (family.sleep_until - current) / 1000;
      const turretWait = turret ? Math.max(0, combat.turret_timer, turretRangeWait(turret, tileMap, combat.enemy_angle)) : Infinity;
      const step = Math.min(remainingCombat, combat.enemy_timer, heroAwake ? combat.hero_timer : Infinity, pirateReady ? combat.pirate_timer : Infinity, mermaidReady ? combat.mermaid_timer : Infinity, turretWait, untilReturn, untilWake, ...allies.map((ally) => ally.attack_timer));
      allies.forEach((ally) => { ally.attack_timer -= step; });
      combat.enemy_timer -= step;
      if (heroAwake) combat.hero_timer -= step;
      if (pirateReady) combat.pirate_timer -= step;
      if (mermaidReady) combat.mermaid_timer -= step;
      if (turret) combat.turret_timer = Math.max(0, combat.turret_timer - step);
      combat.enemy_angle = (combat.enemy_angle + step * 0.35) % (2 * Math.PI);
      current += step * 1000;
      remainingCombat -= step;
      if (combat.enemy_timer <= 0.000001) {
        combat.durability = Math.max(Math.min(5, combat.durability), combat.durability - Math.max(1, Math.round((fence ? 4 : 7) * (barrier ? 0.4 : 1))));
        if (combat.durability <= islandDurabilityLimit(playerId) * 0.2) {
          db.prepare('UPDATE family_state SET manan_injury_until = MAX(manan_injury_until, ?), jiangling_injury_until = CASE WHEN ? THEN MAX(jiangling_injury_until, ?) ELSE jiangling_injury_until END WHERE player_id = ?').run(Math.round(current + 600000), story.stage === 5 ? 1 : 0, Math.round(current + 600000), playerId);
        }
        combat.enemy_timer = 2.6;
      }
      if (heroAwake && combat.hero_timer <= 0.000001) { combat.hp -= (6 + hero.body_level * 6) * (hero.weapon === 'harpoon' ? 2 : 1 + hero.bow_tier * 0.5) * (family.manan_outfit === 'warrior' ? 1.5 : 1) * (postpartum ? 1.1 : 1) * weddingBoost * guardian; combat.hero_timer = hero.weapon === 'harpoon' ? 2.4 : 1.65; }
      if (pirateReady && combat.pirate_timer <= 0.000001) { combat.hp -= 20 * guardian; combat.pirate_timer = 2.4; }
      if (mermaidReady && combat.mermaid_timer <= 0.000001) {
        combat.hp -= Math.round((10 + player.mermaid_stage * 12 + progress.mermaid_speed * 2) * guardian);
        combat.mermaid_timer = 1.15 / (combat.kind === 'invasion' && family.manan_outfit === 'captain' ? 1.15 : 1);
      }
      allies.forEach((ally) => {
        if (ally.attack_timer <= 0.000001 && combat.hp > 0) {
          combat.hp -= ally.damage;
          ally.attack_timer = 1.15;
        }
      });
      if (turret && combat.turret_timer <= 0.000001 && turretRangeWait(turret, tileMap, combat.enemy_angle) === 0) {
        const guards = children.filter((child) => child.stage >= 3 && child.role === 'turret').length;
        combat.hp -= Math.round(14 * (1 + (turret.level - 1) * 0.5) * (turret.level >= 3 && progress.turret_mode === 'thunder' ? 1.5 : 1) * (player.talent === 'builder' ? 1.35 : 1) * (1 + guards * 0.25) * guardian);
        combat.turret_timer = 1.35 / ((turret.level >= 3 && progress.turret_mode === 'rapid' ? 1.35 : 1) * (pirateReady ? 1.2 : 1) * (combat.kind === 'invasion' && family.manan_outfit === 'captain' ? 1.15 : 1));
      }
    }
    for (const ally of allies) db.prepare('UPDATE invasion_help_attacks SET attack_timer = ? WHERE player_id = ? AND invasion_day = ? AND helper_id = ?').run(ally.attack_timer, playerId, combat.invasion_day, ally.helper_id);
    if (combat.hp <= 0) {
      db.prepare('UPDATE invasion_help_attacks SET ended_at = ? WHERE player_id = ? AND invasion_day = ? AND (ended_at IS NULL OR ended_at > ?)').run(Math.round(current), playerId, combat.invasion_day, Math.round(current));
      combat.active = 0;
      combat.hp = 0;
      if (combat.kind === 'invasion') grantCombatReward('box_temple', 1);
      if (combat.kind === 'invasion' && family.manan_outfit === 'captain' && crypto.randomInt(100) < 20) grantCombatReward('box_gold', 1);
      grantCombatReward('box_gold', 1);
      grantCombatReward('spring', 1);
      grantCombatReward('pearl', 2);
      if (combat.kind === 'invasion') grantCombatReward(['tile_blacksoil', 'tile_volcano', 'tile_coral', 'tile_springwell'][crypto.randomInt(4)], 1);
    }
    db.prepare(`UPDATE island_combat SET active = ?, hp = ?, durability = ?, enemy_timer = ?, hero_timer = ?, pirate_timer = ?, mermaid_timer = ?, turret_timer = ?, enemy_angle = ? WHERE player_id = ?`)
      .run(combat.active, combat.hp, combat.durability, combat.enemy_timer, combat.hero_timer, combat.pirate_timer, combat.mermaid_timer, combat.turret_timer, combat.enemy_angle, playerId);
  }
  const hasSpring = (gx, gz) => {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if ((dx || dz) && tileMap.get(`${gx + dx},${gz + dz}`) === 'springwell') return true;
      }
    }
    return false;
  };
  const rates = { wood: 0, scrap: 0, ore_fragment: 0, water: 0, fish: 0, spring: 0, wheat: 0, vegetable: 0, cotton: 0, herb: 0, fruit: 0, box_wood: 0, acid_extract: 0 };
  const qualityRates = { spring: 0, wheat: 0, vegetable: 0, cotton: 0, herb: 0, fruit: 0 };
  for (const tile of tiles) {
    if (tile.tile_type === 'springwell') rates.spring += 0.018 * (onsenActive ? 1.2 : 1);
  }
  for (const building of buildings) {
    if (building.building_type === 'rain_collector') {
      if (weather === 'rain') rates.water += 0.08;
      if (weather === 'acid' && building.level >= 2) rates.acid_extract += 0.02;
    }
    if (building.building_type === 'farm_box' && canWorkFarm) {
      const springFarm = hasSpring(building.gx, building.gz);
      const rate = (springFarm ? 0.3 * dragonFarmMultiplier * farmMultiplier : 0.1) * (1 + roleCount('spring') * 0.25) * (story.stage === 5 && !jianglingResting ? 1 + family.bond_level * 0.15 * familyAura * inheritedBondMultiplier : 1);
      const farmers = children.filter((child) => child.stage >= 3 && child.role === 'farm').length;
      const agileFarmers = children.filter((child) => (child.stage === 2 || (child.stage >= 3 && child.role === 'farm')) && (child.trait === '身轻如燕' || child.second_trait === '身轻如燕')).length;
      const item = crops.get(building.building_id) || 'wheat';
      if (item === 'fruit' && tileMap.get(`${building.gx},${building.gz}`) !== 'blacksoil') continue;
      const output = rate * (tileMap.get(`${building.gx},${building.gz}`) === 'blacksoil' ? 1.5 : 1) * celebration * maidDuty * (1 + farmers * 0.25) * (1 + agileFarmers * 0.15) * (springFarm && story.stage === 5 && !jianglingResting && family.jiangling_outfit === 'apron' ? 1.2 : 1) * (story.stage === 5 && !jianglingResting && family.jiangling_outfit === 'sport' ? (family.manan_outfit === 'techwear' ? 1.4 : 1.2) : 1);
      rates[item] += output;
      if (farmMultiplier > 1 && springFarm) qualityRates[item] += output;
    }
    if (building.building_type === 'spirit_pool') {
      const output = 0.025 * farmMultiplier * (onsenActive ? 1.2 : 1);
      rates.spring += output;
      if (farmMultiplier > 1) qualityRates.spring += output;
    }
    if (building.building_type === 'net') {
      const coral = new Set();
      for (const [gx, gz] of footprint('net', building.level, building.gx, building.gz, !!building.rotated).cells) {
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            const key = `${gx + dx},${gz + dz}`;
            if (tileMap.get(key) === 'coral') coral.add(key);
          }
        }
      }
      rates.wood += 0.18 * (1 + coral.size * 0.12);
      rates.scrap += 0.08 * (1 + coral.size * 0.12);
      rates.box_wood += (1 + coral.size * 0.12) * chestMultiplier * daoBonus / 180;
    }
  }
  for (const child of children) {
    if (child.stage >= 2) rates.wood += 0.08;
    if (child.stage >= 3 && child.role === 'water') rates.water += 0.16;
    if (child.stage >= 3 && child.role === 'salvage') rates.scrap += 0.12;
  }
  const breeding = db.prepare('SELECT * FROM mermaid_breeding WHERE player_id = ?').get(playerId);
  const nest = buildings.find((building) => building.building_type === 'coralNest');
  if (breeding.remaining !== null && breeding.remaining > 0 && nest) {
    const accelerated = footprint('coralNest', nest.level, nest.gx, nest.gz, !!nest.rotated).cells.some(([gx, gz]) => hasSpring(gx, gz));
    db.prepare('UPDATE mermaid_breeding SET remaining = ? WHERE player_id = ?')
      .run(Math.max(0, breeding.remaining - recoverySeconds * (accelerated ? 2 : 1)), playerId);
  }
  if (rewardActive && nest) {
    const roles = [];
    if (progress.mermaid_unlocked && expedition.return_at === null && !assisting && !mermaid.dragon_ritual_ms) roles.push(['treasure']);
    if (breeding.companion_owned && !absentMermaids.includes(0)) roles.push(['guard']);
    for (const child of offspring.filter((entry) => !entry.ritual_ms)) roles.push(JSON.parse(child.roles));
    const pair = roles.some((first, index) => roles.slice(index + 1).some((second) => first.some((role) => second.some((other) => role !== other))));
    if ((progress.mermaid_unlocked && expedition.return_at === null && !assisting && !mermaid.dragon_ritual_ms && player.mermaid_stage >= 2) || pair) {
      const available = (item) => db.prepare('SELECT qty FROM inventory WHERE player_id = ? AND item_key = ?').get(playerId, item)?.qty || 0;
      const possible = Math.max(0, Math.min(Math.floor(available('spring')), Math.floor(available('pearl') / 2), Math.floor(grantAvailable('egg_mermaid'))));
      if (possible > 0) {
        const amount = breeding.pearl_progress + elapsed / 1000;
        const count = Math.min(possible, Math.floor(amount / 300));
        if (count > 0) {
          addItem(playerId, 'spring', -count);
          addItem(playerId, 'pearl', -count * 2);
        }
        grant('egg_mermaid', count);
        db.prepare('UPDATE mermaid_breeding SET pearl_progress = ? WHERE player_id = ?').run(count === possible ? 0 : amount - count * 300, playerId);
      }
    }
  }
  if (pets.octo && pets.octo.owned) {
    rates.scrap += 0.16 * (buildings.some((building) => building.building_type === 'pet_nest') ? 2 : 0) * (1 + pets.octo.generation * 0.1);
    rates.ore_fragment += 0.04 * (buildings.some((building) => building.building_type === 'pet_nest') ? 2 : 0) * (1 + pets.octo.generation * 0.1);
  }
  for (const [item, rate] of Object.entries(rates)) {
    if (!rate) continue;
    const row = db.prepare('SELECT remainder FROM passive_inventory WHERE player_id = ? AND item_key = ?').get(playerId, item);
    const amount = (row ? row.remainder : 0) + (rate - (qualityRates[item] || 0)) * elapsed / 1000;
    const whole = Math.floor(amount + 1e-9);
    grant(item, whole);
    db.prepare(`INSERT INTO passive_inventory (player_id, item_key, remainder) VALUES (?, ?, ?)
      ON CONFLICT(player_id, item_key) DO UPDATE SET remainder = excluded.remainder`).run(playerId, item, Math.max(0, amount - whole));
  }
  for (const [item, rate] of Object.entries(qualityRates)) {
    if (!rate) continue;
    const key = `quality_progress_${item}`;
    const row = db.prepare('SELECT remainder FROM passive_inventory WHERE player_id = ? AND item_key = ?').get(playerId, key);
    const amount = (row ? row.remainder : 0) + rate * elapsed / 1000;
    const whole = Math.floor(amount + 1e-9);
    let upgraded = 0;
    for (let i = 0; i < whole; i++) if (crypto.randomInt(10) === 0) upgraded++;
    grant(item, whole - upgraded);
    grant(`quality_${item}`, upgraded);
    db.prepare(`INSERT INTO passive_inventory (player_id, item_key, remainder) VALUES (?, ?, ?)
      ON CONFLICT(player_id, item_key) DO UPDATE SET remainder = excluded.remainder`).run(playerId, key, Math.max(0, amount - whole));
  }
  let availableElapsed = elapsed;
  if (expedition.return_at !== null) {
    availableElapsed = Math.max(0, now - Math.max(start, expedition.return_at));
    if (now >= expedition.return_at) {
      const rewards = expedition.target_kind === 'public' ? [
        { wood: 18, fish: 8, box_copper: 1 },
        { scrap: 16, volcanic_crystal: 2, tile_volcano: 1, coal: 4 },
        { spring: 4, pearl: 5, coral_essence: 2 }
      ][expedition.island_index] : [
        { blueprint: 2, fish: 5, box_copper: 1 },
        { scrap: 10, tile_volcano: 1, volcanic_crystal: 1, box_gold: 1, coal: 4 },
        { spring: 2, pearl: 3, tile_springwell: 1 }
      ][expedition.island_index];
      const coralCritical = mermaid.coral_boost && crypto.randomInt(100) < 30;
      if (mermaid.coral_boost) {
        mermaid.coral_boost = 0;
        db.prepare('UPDATE mermaid_state SET coral_boost = 0 WHERE player_id = ?').run(playerId);
      }
      if (expedition.target_kind === 'public' && expedition.public_power >= 100) rewards.box_gold = 1;
      if (expedition.target_kind === 'public') {
        const captured = expedition.public_result ? expedition.public_result === 'captured' : claimPublicIsland(playerId, expedition);
        if (captured) rewards.box_gold = (rewards.box_gold || 0) + 1;
        if (coralCritical) for (const item of Object.keys(rewards)) rewards[item] *= 2;
        db.prepare("UPDATE mermaid_expedition SET return_at = NULL, target_kind = 'mist', public_report = ?, public_result = ? WHERE player_id = ?").run(JSON.stringify(rewards), captured ? 'captured' : 'defended', playerId);
      } else {
        if (crypto.randomInt(10000) < 2000 * daoBonus) rewards.relic_radio = 1;
        if (coralCritical) for (const item of Object.keys(rewards)) rewards[item] *= 2;
        db.prepare('UPDATE mermaid_expedition SET return_at = NULL, last_report = ?, last_loot = ?, island_index = ? WHERE player_id = ?')
          .run(expedition.island_index, JSON.stringify(rewards), (expedition.island_index + 1) % 3, playerId);
      }
      const pendingLoot = JSON.parse(expedition.pending_loot);
      for (const [item, qty] of Object.entries(rewards)) {
        const accepted = Math.min(qty, grantAvailable(item));
        grant(item, accepted);
        if (accepted < qty) pendingLoot[item] = (pendingLoot[item] || 0) + qty - accepted;
      }
      db.prepare('UPDATE mermaid_expedition SET pending_loot = ? WHERE player_id = ?').run(JSON.stringify(pendingLoot), playerId);
    }
  }
  if (progress.mermaid_unlocked) {
    const pool = buildings.find((building) => building.building_type === 'pool');
    let stamina = expedition.stamina;
    if (expedition.return_at !== null && now >= expedition.return_at && story.stage === 5 && !jianglingResting) {
      const storedFish = db.prepare("SELECT qty FROM inventory WHERE player_id = ? AND item_key = 'fish'").get(playerId)?.qty || 0;
      if (storedFish + (gains.fish || 0) >= 1) {
        if (storedFish >= 1) addItem(playerId, 'fish', -1);
        else gains.fish = (gains.fish || 0) - 1;
        const care = family.jiangling_outfit === 'coral' ? 26 : 20;
        stamina = Math.min(100, stamina + care);
        mermaid.mood = Math.min(moodCap, mermaid.mood + care);
        if (player.mermaid_stage < 3) mermaid.experience += 15 * care / 20;
        if (family.jiangling_outfit === 'coral') mermaid.coral_boost = 1;
        db.prepare('UPDATE mermaid_state SET mood = ?, experience = ?, coral_boost = ? WHERE player_id = ?').run(mermaid.mood, mermaid.experience, mermaid.coral_boost, playerId);
      }
    }
    if (story.stage === 5 && !jianglingResting && !assisting && !mermaid.dragon_ritual_ms && (expedition.return_at === null || now >= expedition.return_at) && buildings.some((building) => building.building_type === 'auto_feeder')) {
      const fish = db.prepare("SELECT qty FROM inventory WHERE player_id = ? AND item_key = 'fish'").get(playerId);
      const feedAmount = family.jiangling_outfit === 'coral' ? 26 : 20;
      const storedFish = fish ? fish.qty : 0;
      const portions = Math.min(Math.floor(storedFish + (gains.fish || 0)), Math.max(0, Math.floor((100 - stamina) / feedAmount), Math.floor((moodCap - mermaid.mood) / feedAmount)));
      if (portions > 0) {
        const fromStored = Math.min(storedFish, portions);
        if (fromStored) addItem(playerId, 'fish', -fromStored);
        gains.fish = (gains.fish || 0) - (portions - fromStored);
        stamina = Math.min(100, stamina + portions * feedAmount);
        mermaid.mood = Math.min(moodCap, mermaid.mood + portions * feedAmount);
        if (player.mermaid_stage < 3) mermaid.experience += portions * 15 * feedAmount / 20;
        db.prepare('UPDATE mermaid_state SET mood = ?, experience = ? WHERE player_id = ?').run(mermaid.mood, mermaid.experience, playerId);
        if (feedAmount > 20) {
          mermaid.coral_boost = 1;
          db.prepare('UPDATE mermaid_state SET coral_boost = 1 WHERE player_id = ?').run(playerId);
        }
      }
    }
    const poolOnSand = pool && tiles.some((tile) => tile.gx === pool.gx && tile.gz === pool.gz && tile.tile_type === 'sand');
    stamina = Math.min(100, stamina + (assisting ? 0 : availableElapsed) / 1000 * (pool ? 0.5 + (pool.level - 1) * 0.2 : 0.2) * (pool ? 1 + roleCount('spring') * 0.25 : 1) * (poolOnSand ? 1.2 : 1) * (onsenActive ? 1.4 : 1));
    db.prepare('UPDATE mermaid_expedition SET stamina = ? WHERE player_id = ?').run(stamina, playerId);
  }
  const waterRate = (0.28 + (progress.purifier_level - 1) * 0.22) * celebration * (player.talent === 'purifier' ? 2 : 1)
    * (1 + children.filter((child) => child.inherited_talent === 'purifier').length * 0.1)
    * (islandDragon ? 2.8 : 1) * (1 + roleCount('spring') * 0.25)
    * (story.stage === 5 ? 1 + family.bond_level * 0.2 * familyAura * inheritedBondMultiplier : 1)
    * maidDuty
    * (1 + tiles.filter((tile) => tile.tile_type === 'altar').length * 0.15)
    * (barrier ? 1 : { clear: 1, rain: 1, drought: 0.65, acid: 1, freeze: 0.9, tsunami: 1 }[weather]);
  const capacity = 10 + progress.purifier_level * 6 + buildings.filter((building) => building.building_type === 'warehouse').reduce((sum, building) => sum + building.level * 12, 0);
  let water = progress.purifier_stored + waterRate * elapsed / 1000;
  if (progress.auto_water && canCollectWater) {
    const collected = Math.floor(water / capacity) * capacity;
    const accepted = Math.floor(Math.min(collected, grantAvailable('water')));
    grant('water', accepted);
    water = Math.min(capacity, water - accepted);
  } else {
    water = Math.min(capacity, water);
  }
  let altarProgress = progress.treasure_altar_progress_ms;
  if (buildings.some((building) => building.building_type === 'treasure_altar')) {
    const firstReward = start + 22000 - altarProgress;
    altarProgress += elapsed;
    const cycles = Math.floor(altarProgress / 22000);
    altarProgress %= 22000;
    const depth = player.mermaid_stage >= 3 ? 3 : progress.mermaid_depth + (player.talent === 'salvage' ? 1 : 0);
    for (let cycle = 0; cycle < cycles; cycle++) {
      const rewardTime = firstReward + cycle * 22000;
      const chestRoll = 1 - (1 - crypto.randomInt(10000) / 10000) / daoBonus + (encounter.treasure_buff_until > rewardTime ? 0.18 : 0);
      const chest = depth >= 3 && chestRoll > 0.88 ? 'box_abyss' : depth >= 3 && chestRoll > 0.65 ? 'box_gold' : 'box_copper';
      grant(chest, 1);
      const tileRoll = 1 - (1 - crypto.randomInt(10000) / 10000) / daoBonus;
      const tile = depth >= 3 && tileRoll > 0.85 ? 'tile_coral' : depth >= 2 && tileRoll > 0.70 ? (player.region === 'volcano' ? 'tile_volcano' : 'tile_blacksoil') : tileRoll > 0.45 ? 'tile_sand' : tileRoll > 0.22 ? 'tile_soil' : 'tile_driftwood';
      grant(tile, 1);
    }
  }
  let fishingProgress = progress.fishing_progress_ms;
  let salvageProgress = progress.salvage_progress_ms;
  let freeCrits = 0;
  if (progress.mermaid_unlocked) {
    if (progress.auto_fish) {
      const sandCount = tiles.filter((tile) => tile.tile_type === 'sand').length;
      const heatSpeed = weather === 'drought' && !barrier && family.manan_outfit !== 'fisher' ? 0.8 : 1;
      const interval = Math.max(1100, 3600 - (progress.rod_level - 1) * 300 - rodTiers[hero.rod_tier].speed * 1000 - sandCount * 120) / heatSpeed;
      fishingProgress += elapsed;
      const casts = Math.floor(fishingProgress / interval);
      fishingProgress %= interval;
      for (let i = 0; i < casts; i++) {
        grant('wood', crypto.randomInt(1, 4));
        if (crypto.randomInt(100) < 65) grant('fish', 1);
        if (crypto.randomInt(100) < 30) grant('scrap', 1);
        if (crypto.randomInt(10000) < (400 + progress.rod_level * 300) * (1 + hero.sense_level * 0.1) * weddingBoost * (1 + rodTiers[hero.rod_tier].rare) * chestMultiplier * daoBonus) {
          const depth = player.mermaid_stage >= 3 ? 3 : progress.mermaid_depth + (player.talent === 'salvage' ? 1 : 0);
          const multiplier = (family.manan_outfit === 'fisher' ? 1.15 : 1) * denimBonus * daoBonus * (1 + rodTiers[hero.rod_tier].rare);
          grant(fishingChest(depth, crypto.randomInt(10000) / 10000, multiplier, encounter.treasure_buff_until > intervalStart), 1);
        }
        if (crypto.randomInt(10000) < 500 * (1 + rodTiers[hero.rod_tier].rare)) {
          const depth = player.mermaid_stage >= 3 ? 3 : progress.mermaid_depth + (player.talent === 'salvage' ? 1 : 0);
          grant(fishingTile(depth, player.region, crypto.randomInt(10000) / 10000, daoBonus * (1 + rodTiers[hero.rod_tier].rare)), 1);
        }
      }
    }
    const interval = [180000, 120000, 75000, 45000][player.mermaid_stage];
    const feederCount = buildings.filter((building) => building.building_type === 'auto_feeder').length;
    const alchemyCount = buildings.filter((building) => building.building_type === 'alchemy').length;
    const poolLevel = (buildings.find((building) => building.building_type === 'pool') || {}).level || 0;
    const coralCount = nearbyMermaidCoralCount(tiles, buildings);
    const weatherSpeed = barrier || (weather === 'freeze' && grill && grill.level >= 3) ? 1 : { clear: 1, rain: 1, drought: 1, acid: 0.9, freeze: 0.6, tsunami: 0.6 }[weather];
    const speed = (postpartum ? 1.1 : 1) * (1 + (progress.mermaid_speed - 1) * 0.22) * (1 + feederCount * 0.15) * (1 + coralCount * 0.12) * (poolLevel >= 3 ? 1.2 : 1) * weatherSpeed * (0.8 + mermaid.mood * 0.002) * (family.dancer_boost_from <= intervalStart && family.dancer_boost_until > intervalStart ? 1.3 : 1);
    const thresholds = [55, 130, 240];
    let stage = player.mermaid_stage;
    let experience = mermaid.experience;
    let remaining = availableElapsed;
    let careRemaining = family.care_remaining_ms;
    const canCare = story.stage === 5 && !postpartum && !assisting;
    const careSpeed = (!barrier && ['acid', 'freeze'].includes(weather) && family.jiangling_outfit !== 'warm' ? 0.5 : 1) * (family.jiangling_outfit === 'sport' ? (family.manan_outfit === 'techwear' ? 1.4 : 1.2) : 1);
    const tripsByStage = [[0, 0], [0, 0], [0, 0], [0, 0]];
    while (remaining > 0) {
      const rate = stage < 3 && !assisting ? (stage < 2 && poolLevel ? 1.4 + (poolLevel - 1) * 0.4 : 0) + alchemyCount * 1.2 + buildings.filter((building) => building.building_type === 'spirit_pool').length * 0.4 : 0;
      const segmentStart = now - remaining;
      const buffed = encounter.treasure_buff_until > segmentStart;
      const buffRemaining = buffed ? encounter.treasure_buff_until - segmentStart : Infinity;
      const step = Math.min(remaining, buffRemaining, canCare ? careRemaining / careSpeed : Infinity);
      if (mermaid.form === 'sea' && !mermaid.dragon_ritual_ms && !assisting) {
        salvageProgress += step * speed;
        const trips = Math.floor(salvageProgress / interval);
        tripsByStage[stage][buffed ? 1 : 0] += trips;
        salvageProgress -= trips * interval;
      }
      experience += step / 1000 * rate;
      remaining -= step;
      if (canCare) {
        careRemaining -= step * careSpeed;
        if (careRemaining <= 0.000001) {
          careRemaining = 18000;
          if (stage < 3) experience += family.jiangling_outfit === 'coral' ? 7.8 : 6;
        }
      }
      if (step === 0) break;
    }
    if (canCare) db.prepare('UPDATE family_state SET care_remaining_ms = ? WHERE player_id = ?').run(careRemaining, playerId);
    if (stage < 3) experience = Math.min(thresholds[stage], experience);
    db.prepare('UPDATE players SET mermaid_stage = ? WHERE player_id = ?').run(stage, playerId);
    db.prepare('UPDATE mermaid_state SET experience = ? WHERE player_id = ?').run(experience, playerId);
    const nestMultiplier = buildings.some((building) => building.building_type === 'pet_nest') ? 2 : 0;
    const depth = player.mermaid_stage >= 3 ? 3 : Math.min(3, player.mermaid_stage + 1, progress.mermaid_depth + (player.talent === 'salvage' ? 1 : 0));
    for (let tripStage = 0; tripStage < tripsByStage.length; tripStage++) {
      const capacityBonus = [2, 4, 7, 12][tripStage] + Math.floor((progress.mermaid_capacity - 1) * 0.65) + roleCount('treasure') + (pets.turtle && pets.turtle.owned ? (2 + pets.turtle.generation) * nestMultiplier : 0);
      for (let buffed = 0; buffed <= 1; buffed++) {
        for (let i = 0; i < tripsByStage[tripStage][buffed]; i++) {
          const critical = mermaid.coral_boost && crypto.randomInt(100) < 30;
          if (mermaid.coral_boost) {
            mermaid.coral_boost = 0;
            db.prepare('UPDATE mermaid_state SET coral_boost = 0 WHERE player_id = ?').run(playerId);
          }
          const chestChance = (mermaid.salvage_focus === 'chest' ? 50 : 28) + (pets.gull && pets.gull.owned ? 12 * (1 + pets.gull.generation * 0.1) * nestMultiplier : 0);
          for (let slot = 0; slot < capacityBonus; slot++) {
            const baseChestWeight = Math.min(55, chestChance * 0.4 * (1 + hero.sense_level * 0.1) * weddingBoost * (1 + children.filter((child) => child.inherited_talent === 'salvage').length * 0.1) * (1 + roleCount('treasure') * 0.3) * daoBonus * (depth === 1 ? (family.manan_outfit === 'fisher' ? 1.15 : 1) * denimBonus : 1));
            const chestWeight = Math.min(55, baseChestWeight * (player.talent === 'salvage' ? 1.5 : 1));
            const tileWeight = mermaid.salvage_focus === 'tile' ? 30 : 12;
            const pearlUpper = player.region === 'timber' ? 94 : 90;
            const pearlThreshold = player.talent === 'salvage' ? pearlUpper - (pearlUpper - 84) * 1.5 * (100 - baseChestWeight - tileWeight) / (100 - chestWeight - tileWeight) : 84;
            const pick = crypto.randomInt(10000) / 100;
            if (pick < chestWeight) {
              const rawRoll = crypto.randomInt(10000) / 100;
              const roll = 100 - (100 - rawRoll) / daoBonus;
              const qualityRoll = roll + buffed * 18;
              const chest = depth >= 3 && qualityRoll >= 95 ? 'box_abyss' : depth >= 3 && qualityRoll >= 80 ? 'box_gold' : depth >= 2 && qualityRoll >= 65 ? 'box_copper' : depth >= 2 && qualityRoll >= 42 ? 'box_iron' : 'box_wood';
              grant(chest, critical ? 2 : 1);
            } else if (pick < chestWeight + tileWeight) {
              const roll = 100 - (100 - crypto.randomInt(100)) / ((1 + roleCount('treasure') * 0.3) * daoBonus);
              const tile = depth >= 3 && roll >= 97 ? 'tile_springwell' : depth >= 3 && roll >= 85 ? 'tile_coral' : depth >= 2 && roll >= 65 ? (player.region === 'volcano' ? 'tile_volcano' : 'tile_blacksoil') : depth >= 2 && roll >= 35 ? 'tile_sand' : roll < 20 ? 'tile_driftwood' : 'tile_soil';
              grant(tile, critical ? 2 : 1);
            } else {
              const roll = 100 - (100 - crypto.randomInt(100)) / daoBonus;
              const item = depth >= 2 && roll >= 90 && player.region === 'volcano' ? 'volcanic_crystal' : depth >= 2 && roll >= 90 && player.region === 'coral' ? 'coral_essence' : depth >= 3 && roll >= 94 ? 'spring' : depth >= 3 && roll >= pearlThreshold ? 'pearl' : depth >= 2 && roll >= 76 ? 'blueprint' : roll < (player.region === 'timber' ? 50 : 35) ? 'wood' : roll < (player.region === 'volcano' ? 70 : 55) ? 'scrap' : 'fish';
              grant(item, critical ? 2 : 1);
            }
          }
          if (crypto.randomInt(100) < 30) grant('sea_shell', critical ? 2 : 1);
          if (tripStage >= 3 && depth >= 3 && crypto.randomInt(100) < 10) freeCrits += 1;
        }
      }
    }
  }
  let critProgress = progress.crit_progress_ms;
  let charges = player.crit_charges;
  const rechargeMs = Math.max(8000, 25000 - (hero.breath_level - 1) * 2500) / (story.stage === 5 && family.jiangling_outfit === 'fox' ? 1.15 : 1);
  const luckyChildren = children.filter((child) => (child.trait === '天生欧皇' || child.second_trait === '天生欧皇'));
  let critTime = elapsed;
  while (critTime > 0) {
    const untilNormal = charges < 3 ? Math.max(0, (rechargeMs - critProgress) / weddingBoost) : Infinity;
    const untilChild = luckyChildren.reduce((min, child) => Math.min(min, child.crit_remaining_ms), Infinity);
    const step = Math.min(critTime, untilNormal, untilChild);
    if (charges < 3) critProgress += step * weddingBoost;
    for (const child of luckyChildren) child.crit_remaining_ms -= step;
    critTime -= step;
    if (charges < 3 && critProgress >= rechargeMs) {
      charges += 1;
      critProgress = 0;
    }
    for (const child of luckyChildren) {
      if (child.crit_remaining_ms <= 0) {
        child.crit_remaining_ms = 3600000;
        if (charges < 3) charges += 1;
      }
    }
    if (charges === 3) critProgress = 0;
  }
  for (const child of luckyChildren) db.prepare('UPDATE family_children SET crit_remaining_ms = ? WHERE child_id = ?').run(child.crit_remaining_ms, child.child_id);
  charges = Math.min(3, charges + freeCrits);
  if (charges === 3) critProgress = 0;
  db.prepare('UPDATE players SET crit_charges = ?, last_utc_ms = ? WHERE player_id = ?').run(charges, now, playerId);
  db.prepare(`UPDATE player_progress SET purifier_stored = ?, fishing_progress_ms = ?, salvage_progress_ms = ?,
    crit_progress_ms = ?, treasure_altar_progress_ms = ?, last_simulated_ms = ? WHERE player_id = ?`)
    .run(water, fishingProgress, salvageProgress, critProgress, altarProgress, now, playerId);
  if (progress.auto_grill && grill && story.stage === 5 && !jianglingResting) {
    const stock = inventoryOf(playerId);
    const waterCost = waterMultiplier(playerId, intervalStart);
    const amount = progress.auto_grill_progress + elapsed / 1000 * 0.08 * Math.min(grill.level, 2) * maidDuty;
    const possible = Math.floor(amount);
    const count = Math.min(possible, Math.floor(((stock.fish || 0) + (gains.fish || 0)) / 2), Math.floor(((stock.water || 0) + (gains.water || 0)) / waterCost));
    const premiumChance = (maidDuty > 1 ? 10 : 5) * (family.manan_outfit === 'chef' && family.sleep_until <= intervalStart && family.pregnant_at !== null && intervalStart - family.pregnant_at < 180 * 60000 ? 1.4 : 1);
    let completed = 0;
    for (let batch = 0; batch < count; batch++) {
      const portions = (grill.level >= 3 ? 2 : 1) + (family.jiangling_outfit === 'apron' && crypto.randomInt(4) === 0 ? 1 : 0);
      const output = {};
      for (let i = 0; i < portions; i++) {
        const item = crypto.randomInt(1000) < premiumChance * 10 ? 'premium_grilled_silverfish' : 'grilled_silverfish';
        output[item] = (output[item] || 0) + 1;
      }
      if (Object.entries(output).some(([item, qty]) => grantAvailable(item) < qty)) break;
      for (const [item, quantity] of [['fish', 2], ['water', waterCost]]) {
        const earned = Math.min(gains[item] || 0, quantity);
        gains[item] = (gains[item] || 0) - earned;
        if (quantity > earned) addItem(playerId, item, earned - quantity);
      }
      for (const [item, quantity] of Object.entries(output)) grant(item, quantity);
      completed += 1;
    }
    const nextProgress = completed < possible ? 0 : amount - completed;
    db.prepare('UPDATE player_progress SET auto_grill_progress = ? WHERE player_id = ?').run(nextProgress, playerId);
  }
  Object.entries(gains).forEach(([item, qty]) => addItem(playerId, item, qty));
  return { gains, elapsedSec: elapsed / 1000 };
}

function fleetPower(playerId, temple = false) {
  const player = db.prepare('SELECT mermaid_stage, created_at FROM players WHERE player_id = ?').get(playerId);
  const hero = db.prepare('SELECT body_level, rod_tier, weapon, bow_tier FROM hero_arts WHERE player_id = ?').get(playerId);
  const progress = db.prepare('SELECT * FROM player_progress WHERE player_id = ?').get(playerId);
  const expedition = db.prepare('SELECT return_at, crew_ids FROM mermaid_expedition WHERE player_id = ?').get(playerId);
  const breeding = db.prepare('SELECT companion_owned FROM mermaid_breeding WHERE player_id = ?').get(playerId);
  const buildings = db.prepare("SELECT building_type, level FROM island_buildings WHERE player_id = ? AND status = 'placed'").all(playerId);
  const types = new Set(buildings.map((building) => building.building_type));
  const generations = db.prepare('SELECT COALESCE(SUM(generation), 0) AS total FROM pet_state WHERE player_id = ?').get(playerId).total;
  const offspring = db.prepare('SELECT roles FROM mermaid_offspring WHERE player_id = ? AND ritual_ms = 0').all(playerId).map((row) => JSON.parse(row.roles));
  const guardCount = offspring.filter((roles) => roles.includes('guard')).length;
  const assisting = !!db.prepare('SELECT 1 FROM invasion_help_attacks WHERE helper_id = ? AND ended_at IS NULL').get(playerId);
  const mermaid = progress.mermaid_unlocked && expedition.return_at === null && !assisting ? 30 + player.mermaid_stage * 35 + progress.mermaid_speed * 8 + progress.mermaid_depth * 10 : 0;
  const away = expedition.return_at === null ? [] : JSON.parse(expedition.crew_ids);
  const childPower = db.prepare('SELECT child_id, stage, role FROM family_children WHERE player_id = ?').all(playerId).filter((child) => !away.includes(child.child_id)).reduce((total, child) => total + (child.stage >= 3 ? (child.role === 'turret' ? 55 : 35) : child.stage * 8), 0);
  const family = db.prepare('SELECT * FROM family_state WHERE player_id = ?').get(playerId);
  const outfit = family.manan_outfit;
  const warrior = outfit === 'warrior';
  const guardian = progress.mermaid_unlocked && expedition.return_at === null && !assisting ? 1 + (breeding.companion_owned + guardCount) * 0.45 : 1;
  return Math.floor((childPower + mermaid * (temple && outfit === 'captain' ? 1.15 : 1) + (hero.body_level * 14 + hero.rod_tier * 12) * (hero.weapon === 'harpoon' ? 1.375 : 1 + hero.bow_tier * 0.5) * (warrior ? 1.5 : 1) * mananAttributeBoost(player, family, Date.now()) + (types.has('turret') ? 45 * (buildings.some((building) => building.building_type === 'turret' && building.level >= 3) ? (progress.turret_mode === 'rapid' ? 1.35 : progress.turret_mode === 'thunder' ? 1.5 : 1) : 1) * (temple && outfit === 'captain' ? 1.15 : 1) : 0) + (types.has('barrier') && progress.barrier_charge_ms > 0 ? 70 : 0) + (types.has('fence') ? 20 : 0) + (types.has('pet_nest') ? generations * 15 : 0)) * guardian);
}

function islandDurabilityLimit(playerId) {
  const tiles = db.prepare('SELECT tile_type FROM island_tiles WHERE player_id = ? AND is_core = 0').all(playerId);
  const buildings = db.prepare("SELECT island_buildings.building_type, island_buildings.level, island_tiles.tile_type FROM island_buildings LEFT JOIN island_tiles ON island_tiles.player_id = island_buildings.player_id AND island_tiles.gx = island_buildings.gx AND island_tiles.gz = island_buildings.gz WHERE island_buildings.player_id = ? AND island_buildings.status = 'placed' AND island_buildings.building_type IN ('fence', 'shelter')").all(playerId);
  return 100 + tiles.reduce((total, tile) => total + Math.round(tileHealth[tile.tile_type] * 0.2), 0)
    + buildings.reduce((total, building) => total + (building.building_type === 'shelter' ? 40 * building.level : Math.round((50 + 25 * (building.level - 1)) * (building.tile_type === 'volcano' ? 1.25 : 1))), 0);
}

function adjustIslandDurability(playerId, previousLimit) {
  const limit = islandDurabilityLimit(playerId);
  db.prepare('UPDATE island_combat SET durability = MIN(?, durability + ?) WHERE player_id = ?')
    .run(limit, Math.max(0, limit - previousLimit), playerId);
}

function upgradeCatalog(playerId, now) {
  const progress = db.prepare('SELECT * FROM player_progress WHERE player_id = ?').get(playerId);
  const discount = buildingMultiplier(playerId);
  const specs = {
    rod: { column: 'rod_level', level: progress.rod_level, max: 5, cost: { wood: 4 + progress.rod_level * 3, scrap: 2 + progress.rod_level * 2 } },
    purifier: { column: 'purifier_level', level: progress.purifier_level, max: 3, cost: { wood: 5 + progress.purifier_level * 3, scrap: 3 + progress.purifier_level * 2 } },
    speed: { column: 'mermaid_speed', level: progress.mermaid_speed, max: 10, cost: { wood: 3 + progress.mermaid_speed * 2, water: 1 + progress.mermaid_speed } },
    capacity: { column: 'mermaid_capacity', level: progress.mermaid_capacity, max: 10, cost: { wood: 4 + progress.mermaid_capacity * 3, scrap: 2 + progress.mermaid_capacity * 2 } },
    depth: { column: 'mermaid_depth', level: progress.mermaid_depth, max: 3, cost: { water: 3 + progress.mermaid_depth * 3, scrap: 2 + progress.mermaid_depth * 2 } }
  };
  for (const spec of Object.values(specs)) spec.cost = Object.fromEntries(Object.entries(spec.cost).map(([item, qty]) => [item, Math.ceil(qty * discount) * (item === 'water' ? waterMultiplier(playerId, now) : 1)]));
  return specs;
}

function playerSnapshot(playerId) {
  const owned = db.prepare('SELECT building_type FROM island_buildings WHERE player_id = ?').all(playerId);
  const player = db.prepare('SELECT * FROM players WHERE player_id = ?').get(playerId);
  const progress = db.prepare('SELECT * FROM player_progress WHERE player_id = ?').get(playerId);
  const family = db.prepare('SELECT * FROM family_state WHERE player_id = ?').get(playerId);
  const barrier = progress.barrier_charge_ms > 0 && db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'barrier' AND status = 'placed'").get(playerId);
  const careSpeed = (!barrier && ['acid', 'freeze'].includes(playerWeatherAt(player.created_at, Date.now())) && family.jiangling_outfit !== 'warm' ? 0.5 : 1) * (family.jiangling_outfit === 'sport' ? (family.manan_outfit === 'techwear' ? 1.4 : 1.2) : 1);
  const multiplier = buildingMultiplier(playerId);
  const hero = db.prepare('SELECT * FROM hero_arts WHERE player_id = ?').get(playerId);
  const repairDiscount = artisanMultiplier(playerId);
  const voyage = db.prepare('SELECT return_at, mermaid_crew_ids FROM mermaid_expedition WHERE player_id = ?').get(playerId);
  const absentMermaids = voyage.return_at === null ? [] : JSON.parse(voyage.mermaid_crew_ids);
  const nest = db.prepare("SELECT * FROM island_buildings WHERE player_id = ? AND building_type = 'coralNest' AND status = 'placed'").get(playerId);
  const springs = db.prepare("SELECT gx, gz FROM island_tiles WHERE player_id = ? AND tile_type = 'springwell'").all(playerId);
  const incubationSpeed = nest && footprint('coralNest', nest.level, nest.gx, nest.gz, !!nest.rotated).cells.some(([gx, gz]) => springs.some((tile) => Math.abs(tile.gx - gx) <= 1 && Math.abs(tile.gz - gz) <= 1 && (tile.gx !== gx || tile.gz !== gz))) ? 2 : 1;
  return {
    pendingTradeReceipts: db.prepare('SELECT item_key, SUM(qty) AS qty FROM pending_trade_receipts WHERE player_id = ? GROUP BY item_key ORDER BY item_key').all(playerId),
    pendingChildGifts: db.prepare('SELECT COUNT(*) AS count FROM pending_child_gifts WHERE sender_id = ?').get(playerId).count,
    waterMultiplier: waterMultiplier(playerId, Date.now()),
    player: { ...player, fleet_power: fleetPower(playerId) },
    progress,
    friendships: db.prepare(`SELECT f.requester_id, f.recipient_id, f.accepted, f.affection,
      p.player_id, p.nickname FROM friendships f JOIN players p
      ON p.player_id = CASE WHEN f.requester_id = ? THEN f.recipient_id ELSE f.requester_id END
      WHERE f.requester_id = ? OR f.recipient_id = ? ORDER BY f.created_at`).all(playerId, playerId, playerId),
    invasionHelp: db.prepare(`SELECT r.player_id, r.invasion_day, p.nickname,
      c.hp, c.max_hp, EXISTS(SELECT 1 FROM invasion_help_attacks a WHERE a.player_id = r.player_id AND a.invasion_day = r.invasion_day AND a.helper_id = ?) AS helped
      FROM invasion_help_requests r JOIN players p ON p.player_id = r.player_id JOIN island_combat c ON c.player_id = r.player_id
      JOIN friendships f ON f.accepted = 1 AND ((f.requester_id = ? AND f.recipient_id = r.player_id) OR (f.recipient_id = ? AND f.requester_id = r.player_id))
      WHERE c.active = 1 AND c.kind = 'invasion' AND c.hp > 0 AND c.invasion_day = r.invasion_day`).all(playerId, playerId, playerId),
    assisting: db.prepare(`SELECT a.player_id, a.invasion_day, p.nickname FROM invasion_help_attacks a JOIN players p ON p.player_id = a.player_id WHERE a.helper_id = ? AND a.ended_at IS NULL`).get(playerId) || null,
    invasionAllies: db.prepare(`SELECT a.helper_id, p.nickname, p.mermaid_stage FROM invasion_help_attacks a JOIN players p ON p.player_id = a.helper_id WHERE a.player_id = ? AND a.ended_at IS NULL`).all(playerId),
    invasionHelpRequested: !!db.prepare(`SELECT 1 FROM invasion_help_requests r JOIN island_combat c ON c.player_id = r.player_id
      WHERE r.player_id = ? AND c.active = 1 AND c.kind = 'invasion' AND c.invasion_day = r.invasion_day`).get(playerId),
    sharedBreedingRequests: db.prepare(`SELECT r.*, p.nickname AS requester_name, pending.status AS pending_status FROM shared_breeding_requests r
      JOIN players p ON p.player_id = r.requester_id LEFT JOIN shared_breeding_pending pending ON pending.request_id = r.request_id
      WHERE r.requester_id = ? OR r.recipient_id = ? ORDER BY r.created_at`).all(playerId, playerId),
    story: db.prepare('SELECT * FROM story_state WHERE player_id = ?').get(playerId),
    family: { ...family, care_speed: careSpeed },
    children: db.prepare('SELECT child_id, name, trait, second_trait, inherited_talent, stage, growth_ms, focus, role FROM family_children WHERE player_id = ? ORDER BY rowid').all(playerId),
    hero: { ...hero, costs: Object.fromEntries(['body', 'breath', 'sense'].map((art) => [art, heroArtCost(art, hero, waterMultiplier(playerId, Date.now()))])), rod: { ...rodTiers[hero.rod_tier], cost: rodTiers[hero.rod_tier].cost && Object.fromEntries(Object.entries(rodTiers[hero.rod_tier].cost).map(([item, qty]) => [item, qty * (item === 'water' ? waterMultiplier(playerId, Date.now()) : 1)])) }, cloak_cost: hero.cloak_level < 3 ? { wood: Math.ceil((6 + hero.cloak_level * 5) * multiplier), scrap: Math.ceil((4 + hero.cloak_level * 3) * multiplier) } : null, island_repair_cost: { wood: Math.round(Math.ceil(4 * multiplier) * (family.manan_outfit === 'cloak' ? 0.8 : 1) * 10) / 10 } },
    mermaid: db.prepare('SELECT * FROM mermaid_state WHERE player_id = ?').get(playerId),
    expedition: db.prepare('SELECT * FROM mermaid_expedition WHERE player_id = ?').get(playerId),
    publicOcean: { ...publicOceanAt(Date.now()), owners: db.prepare('SELECT island_index, owner_id, owner_name, power FROM public_island_owners WHERE window_id = ?').all(publicOceanAt(Date.now()).window) },
    mist: db.prepare('SELECT * FROM mermaid_mist WHERE player_id = ?').get(playerId),
    seaEncounter: db.prepare('SELECT * FROM sea_encounter WHERE player_id = ?').get(playerId),
    combat: { ...db.prepare('SELECT * FROM island_combat WHERE player_id = ?').get(playerId), max_durability: islandDurabilityLimit(playerId) },
    combatRewards: db.prepare('SELECT item_key, qty FROM combat_reward_pending WHERE player_id = ? ORDER BY item_key').all(playerId),
    breeding: { ...db.prepare('SELECT * FROM mermaid_breeding WHERE player_id = ?').get(playerId), incubation_speed: incubationSpeed },
    offspring: db.prepare('SELECT offspring_id, roles, variant, stage, experience, ritual_ms, form FROM mermaid_offspring WHERE player_id = ?').all(playerId)
      .map((row) => ({ ...row, roles: JSON.parse(row.roles), away: absentMermaids.includes(row.offspring_id) })),
    pets: db.prepare('SELECT species, owned, generation FROM pet_state WHERE player_id = ?').all(playerId),
    inventory: inventoryOf(playerId),
    purifierCapacity: 10 + db.prepare('SELECT purifier_level FROM player_progress WHERE player_id = ?').get(playerId).purifier_level * 6 + db.prepare("SELECT COALESCE(SUM(level), 0) AS levels FROM island_buildings WHERE player_id = ? AND building_type = 'warehouse' AND status = 'placed'").get(playerId).levels * 12,
    offlineStorageCapacity: 1000 + db.prepare("SELECT COALESCE(SUM(level), 0) AS levels FROM island_buildings WHERE player_id = ? AND building_type = 'warehouse' AND status = 'placed'").get(playerId).levels * 1000,
    inventoryCapacity: inventoryCapacity(playerId),
    productionRecipes: Object.fromEntries(Object.entries(productionRecipes).map(([item, recipe]) => [item, { ...recipe, cost: ['iron_plate', 'steel_rebar', 'rain_roof_kit'].includes(item) ? materialPrice(playerId, item) : productionPrice(playerId, item, Date.now()) }])),
    upgrades: upgradeCatalog(playerId, Date.now()),
    buildingCatalog: Object.entries(buildingTypes).map(([type, spec]) => ({ type, cost: buildingPrice(type, multiplier, waterMultiplier(playerId, Date.now())), available: !spec.unique || !owned.some((building) => building.building_type === type) })),
    tiles: db.prepare('SELECT gx, gz, tile_type, hp, max_hp, is_core FROM island_tiles WHERE player_id = ?').all(playerId),
    buildings: db.prepare(`SELECT island_buildings.*, farm_crops.crop, island_tiles.tile_type FROM island_buildings
      LEFT JOIN farm_crops ON farm_crops.building_id = island_buildings.building_id
      LEFT JOIN island_tiles ON island_tiles.player_id = island_buildings.player_id AND island_tiles.gx = island_buildings.gx AND island_tiles.gz = island_buildings.gz WHERE island_buildings.player_id = ?`).all(playerId)
      .map((building) => ({ ...building, condition_max: building.status === 'placed' && ['turret', 'fence'].includes(building.building_type) && building.tile_type === 'volcano' ? 125 : 100, repair_cost: { wood: Math.round(2 * (building.building_type === 'fence' && family.manan_outfit === 'cloak' ? 0.8 : 1) * (building.building_type === 'fence' ? repairDiscount : 1) * 100) / 100, scrap: Math.round((building.building_type === 'fence' && family.manan_outfit === 'cloak' ? 0.8 : 1) * (building.building_type === 'fence' ? repairDiscount : 1) * 100) / 100 }, upgrade_cost: building.status === 'placed' && ((building.building_type === 'rain_collector' && building.level < 2) || (building.level < 3 && ['grill', 'shelter', 'turret', 'pool', 'fence', 'workbench', 'warehouse'].includes(building.building_type))) ? upgradePrice(building.building_type, building.level, multiplier, waterMultiplier(playerId, Date.now())) : null }))
  };
}

function executeCommand(req, res, action) {
  const { commandId } = req.body || {};
  if (typeof commandId !== 'string' || !/^[A-Za-z0-9_-]{12,100}$/.test(commandId)) {
    return res.status(400).json({ error: 'INVALID_COMMAND_ID' });
  }
  const requestHash = crypto.createHash('sha256').update(JSON.stringify([req.path, req.body])).digest('hex');
  try {
    const result = db.transaction(() => {
      const now = Date.now();
      const dueSettlements = settleDuePublicExpeditions(now);
      const previous = db.prepare('SELECT request_hash, response_json FROM player_commands WHERE player_id = ? AND command_id = ?')
        .get(req.playerId, commandId);
      if (previous) {
        if (previous.request_hash !== requestHash) throw new Error('COMMAND_ID_CONFLICT');
        const saved = JSON.parse(previous.response_json);
        const settlement = dueSettlements.get(req.playerId) || settlePlayer(req.playerId, now);
        if (settlement.awaitingReveal || settlement.waitingForAssist) return { awaitingReveal: true, waitingForAssist: settlement.waitingForAssist };
        const gains = acknowledgeOfflineStorage(req.playerId, now);
        return { ...saved, settled: gains, elapsedSec: settlement.elapsedSec, ...playerSnapshot(req.playerId), serverUtcMs: now, replayed: true };
      }
      const settlement = dueSettlements.get(req.playerId) || settlePlayer(req.playerId, now);
      if (settlement.awaitingReveal && req.path !== '/api/game/reveal-conception') return { awaitingReveal: true, waitingForAssist: false };
      if (settlement.waitingForAssist && !settlement.awaitingReveal && req.path !== '/api/game/recall-assistance') return { awaitingReveal: true, waitingForAssist: true };
      let gains = ['/api/game/reveal-conception', '/api/game/recall-assistance'].includes(req.path) ? {} : acknowledgeOfflineStorage(req.playerId, now);
      const event = action(now);
      if (['/api/game/reveal-conception', '/api/game/recall-assistance'].includes(req.path) && !event.waitingForAssist) gains = acknowledgeOfflineStorage(req.playerId, now);
      const response = { event, settled: gains, elapsedSec: event.elapsedSec ?? settlement.elapsedSec, ...playerSnapshot(req.playerId), serverUtcMs: now };
      db.prepare('INSERT INTO player_commands (player_id, command_id, request_hash, response_json, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(req.playerId, commandId, requestHash, JSON.stringify(response), now);
      return response;
    }).immediate();
    if (result.awaitingReveal) return res.status(409).json({ error: result.waitingForAssist ? 'ASSIST_CONCEPTION_PENDING' : 'CONCEPTION_REVEAL_REQUIRED' });
    if (!result.replayed && result.event && result.event.type === 'templeCapture') broadcast({ type: 'TEMPLE_CAPTURED', temple: result.event.temple });
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}

function footprint(type, level, gx, gz, rotated) {
  const spec = buildingTypes[type];
  let [width, depth] = spec.size;
  if (type === 'grill' && level >= 3) width = 2;
  if (type === 'workbench' && level >= 3) [width, depth] = [3, 2];
  if (type === 'warehouse' && level >= 2) [width, depth] = [3, 3];
  if (type === 'turret' && level >= 3) [width, depth] = [2, 2];
  if (type === 'pool' && level >= 3) [width, depth] = [4, 4];
  if (type === 'shelter' && level >= 2) [width, depth] = level >= 3 ? [6, 5] : [4, 3];
  if (rotated) [width, depth] = [depth, width];
  const cells = [];
  for (let x = 0; x < width; x++) {
    for (let z = 0; z < depth; z++) cells.push([gx + x, gz + z]);
  }
  return { cells, width, depth };
}

function nearbyMermaidCoralCount(tiles, buildings) {
  const pool = buildings.find((building) => building.building_type === 'pool');
  const cells = pool ? footprint('pool', pool.level, pool.gx, pool.gz, pool.rotated).cells : [[0, 0]];
  return tiles.filter((tile) => tile.tile_type === 'coral' && cells.some(([x, z]) => Math.abs(tile.gx - x) <= 1 && Math.abs(tile.gz - z) <= 1)).length;
}

function checkBuildingPlacement(playerId, type, level, gx, gz, rotated, ignoreId) {
  if (!Number.isSafeInteger(gx) || !Number.isSafeInteger(gz) || Math.abs(gx) > 4 || Math.abs(gz) > 4 || typeof rotated !== 'boolean') throw new Error('INVALID_PLACEMENT');
  const spec = buildingTypes[type];
  const layout = footprint(type, level, gx, gz, rotated);
  const tiles = new Map(db.prepare('SELECT gx, gz, tile_type FROM island_tiles WHERE player_id = ?').all(playerId)
    .map((tile) => [`${tile.gx},${tile.gz}`, tile.tile_type]));
  const occupied = new Set(['1,0']);
  const placed = db.prepare("SELECT * FROM island_buildings WHERE player_id = ? AND status = 'placed'").all(playerId);
  for (const building of placed) {
    if (building.building_id === ignoreId) continue;
    for (const [x, z] of footprint(building.building_type, building.level, building.gx, building.gz, !!building.rotated).cells) occupied.add(`${x},${z}`);
  }
  for (const [x, z] of layout.cells) {
    const key = `${x},${z}`;
    if (!tiles.has(key) || occupied.has(key)) throw new Error('FOOTPRINT_UNAVAILABLE');
    if (spec.terrain && !spec.terrain.includes(tiles.get(key))) throw new Error('INVALID_TERRAIN');
  }
  if (spec.center && tiles.get(`${gx + Math.floor(layout.width / 2)},${gz + Math.floor(layout.depth / 2)}`) !== spec.center) throw new Error('INVALID_CENTER');
  if (spec.edge && !layout.cells.some(([x, z]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => !tiles.has(`${x + dx},${z + dz}`)))) throw new Error('EDGE_REQUIRED');
}

function buildingMultiplier(playerId) {
  const player = db.prepare('SELECT talent FROM players WHERE player_id = ?').get(playerId);
  const workbench = db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed' LIMIT 1").get(playerId);
  return (player.talent === 'builder' ? 0.7 : 1) * (workbench ? 0.85 : 1) * Math.max(0.5, 1 - childTalentCount(playerId, 'builder') * 0.05);
}

function artisanMultiplier(playerId) {
  const workbench = db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(playerId);
  const voyage = db.prepare('SELECT return_at, crew_ids FROM mermaid_expedition WHERE player_id = ?').get(playerId);
  const away = voyage.return_at === null ? [] : JSON.parse(voyage.crew_ids);
  const artisans = db.prepare("SELECT child_id FROM family_children WHERE player_id = ? AND stage >= 3 AND role = 'craft' AND (trait = '天工奇才' OR second_trait = '天工奇才')").all(playerId).filter((child) => !away.includes(child.child_id));
  return workbench ? Math.max(0.25, 1 - artisans.length * 0.25) : 1;
}

function materialPrice(playerId, item) {
  const multiplier = artisanMultiplier(playerId);
  return Object.fromEntries(Object.entries(productionRecipes[item].cost).map(([key, amount]) => [key, Math.round(amount * multiplier * 100) / 100]));
}

function buildingPrice(type, multiplier, waterFactor) {
  const spec = buildingTypes[type];
  const discounted = type === 'coralNest' ? [] : spec.unique ? ['wood', 'scrap', ...(type === 'pool' ? ['water'] : [])] : Object.keys(spec.cost);
  return Object.fromEntries(Object.entries(spec.cost).map(([item, amount]) => [item, Math.ceil(amount * (discounted.includes(item) ? multiplier : 1)) * (item === 'water' ? waterFactor : 1)]));
}

function upgradePrice(type, level, multiplier, waterFactor) {
  const cost = type === 'rain_collector' ? { scrap: 4, iron_plate: 1 }
    : type === 'workbench' ? (level === 1 ? { wood: 12, scrap: 8, iron_plate: 2 } : { wood: 20, scrap: 12, steel_rebar: 2, blueprint: 2, forge_blueprint: 1 })
    : type === 'warehouse' ? (level === 1 ? { wood: 12, scrap: 8, iron_plate: 2 } : { wood: 20, scrap: 12, steel_rebar: 2 })
    : type === 'grill' ? { wood: 6 + level * 5, scrap: 2 + level * 3 }
    : type === 'shelter' ? { wood: 10 + level * 8, scrap: 4 + level * 5 }
      : type === 'pool' ? { wood: 10 + level * 6, water: 8 + level * 4, pearl: 2 + level }
        : type === 'fence' ? { wood: 12 + level * 6, scrap: 4 + level * 4 }
          : { scrap: 8 + level * 4, blueprint: 1 + level };
  if (type === 'fence' || type === 'turret') cost[level === 1 ? 'iron_plate' : 'steel_rebar'] = 2;
  if (type === 'fence' && level === 1) cost.stone = 2;
  const discounted = type === 'turret' ? ['scrap'] : type === 'pool' ? ['wood', 'water'] : Object.keys(cost).filter((item) => item !== 'iron_plate' && item !== 'steel_rebar' && item !== 'stone' && item !== 'forge_blueprint');
  return Object.fromEntries(Object.entries(cost).map(([item, amount]) => [item, Math.ceil(amount * (discounted.includes(item) ? multiplier : 1)) * (item === 'water' ? waterFactor : 1)]));
}

app.post('/api/game/place-tile', authenticate, (req, res) => {
  const { gx, gz, tileType } = req.body || {};
  executeCommand(req, res, (now) => {
    requireAwake(req.playerId, now);
    if (!Number.isSafeInteger(gx) || !Number.isSafeInteger(gz) || Math.abs(gx) > 4 || Math.abs(gz) > 4 || !Object.hasOwn(tileHealth, tileType)) throw new Error('INVALID_TILE');
    const tiles = db.prepare('SELECT gx, gz FROM island_tiles WHERE player_id = ?').all(req.playerId);
    if (tiles.some((tile) => tile.gx === gx && tile.gz === gz)) throw new Error('TILE_OCCUPIED');
    if (!tiles.some((tile) => Math.abs(tile.gx - gx) + Math.abs(tile.gz - gz) === 1)) throw new Error('TILE_NOT_ADJACENT');
    consumeMananStamina(req.playerId, mananActionCost(req.playerId, 6, now));
    addItem(req.playerId, `tile_${tileType}`, -1);
    const previousLimit = islandDurabilityLimit(req.playerId);
    db.prepare('INSERT INTO island_tiles (player_id, gx, gz, tile_type, hp, max_hp) VALUES (?, ?, ?, ?, ?, ?)')
      .run(req.playerId, gx, gz, tileType, tileHealth[tileType], tileHealth[tileType]);
    adjustIslandDurability(req.playerId, previousLimit);
    if (tileType === 'sand') db.prepare('UPDATE story_state SET stage = 5 WHERE player_id = ? AND stage = 4').run(req.playerId);
    return { type: 'placeTile', gx, gz, tileType };
  });
});

app.post('/api/game/craft-building', authenticate, (req, res) => {
  const { buildingType } = req.body || {};
  executeCommand(req, res, (now) => {
    if (!Object.hasOwn(buildingTypes, buildingType)) throw new Error('INVALID_BUILDING');
    const spec = buildingTypes[buildingType];
    if (spec.unique && db.prepare('SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = ?').get(req.playerId, buildingType)) throw new Error('BUILDING_ALREADY_OWNED');
    const price = buildingPrice(buildingType, buildingMultiplier(req.playerId), waterMultiplier(req.playerId, now));
    for (const [item, qty] of Object.entries(price)) addItem(req.playerId, item, -qty);
    const buildingId = crypto.randomUUID();
    db.prepare("INSERT INTO island_buildings (building_id, player_id, building_type, status) VALUES (?, ?, ?, 'stored')").run(buildingId, req.playerId, buildingType);
    return { type: 'craftBuilding', buildingId, buildingType };
  });
});

app.post('/api/game/place-building', authenticate, (req, res) => {
  const { buildingId, gx, gz, rotated } = req.body || {};
  executeCommand(req, res, () => {
    const building = db.prepare('SELECT * FROM island_buildings WHERE building_id = ? AND player_id = ?').get(buildingId, req.playerId);
    if (!building || building.status !== 'stored') throw new Error('BUILDING_NOT_AVAILABLE');
    checkBuildingPlacement(req.playerId, building.building_type, building.level, gx, gz, rotated);
    const previousLimit = islandDurabilityLimit(req.playerId);
    db.prepare("UPDATE island_buildings SET status = 'placed', gx = ?, gz = ?, rotated = ?, stored_durability = NULL WHERE building_id = ?").run(gx, gz, Number(rotated), buildingId);
    if (building.stored_durability === null) adjustIslandDurability(req.playerId, previousLimit);
    else db.prepare('UPDATE island_combat SET durability = MIN(?, durability + ?) WHERE player_id = ?').run(islandDurabilityLimit(req.playerId), building.stored_durability, req.playerId);
    return { type: 'placeBuilding', buildingId, gx, gz, rotated };
  });
});

app.post('/api/game/move-building', authenticate, (req, res) => {
  const { buildingId, gx, gz, rotated } = req.body || {};
  executeCommand(req, res, () => {
    const building = db.prepare('SELECT * FROM island_buildings WHERE building_id = ? AND player_id = ?').get(buildingId, req.playerId);
    if (!building || building.status !== 'placed') throw new Error('BUILDING_NOT_PLACED');
    checkBuildingPlacement(req.playerId, building.building_type, building.level, gx, gz, rotated, buildingId);
    const previousLimit = islandDurabilityLimit(req.playerId);
    db.prepare('UPDATE island_buildings SET gx = ?, gz = ?, rotated = ? WHERE building_id = ?').run(gx, gz, Number(rotated), buildingId);
    const limit = islandDurabilityLimit(req.playerId);
    db.prepare('UPDATE island_combat SET durability = MAX(0, MIN(?, durability + ?)) WHERE player_id = ?').run(limit, limit - previousLimit, req.playerId);
    return { type: 'moveBuilding', buildingId, gx, gz, rotated };
  });
});

app.post('/api/game/store-building', authenticate, (req, res) => {
  const { buildingId } = req.body || {};
  executeCommand(req, res, () => {
    const building = db.prepare('SELECT * FROM island_buildings WHERE building_id = ? AND player_id = ?').get(buildingId, req.playerId);
    if (!building || building.status !== 'placed') throw new Error('BUILDING_NOT_PLACED');
    const previousLimit = islandDurabilityLimit(req.playerId);
    const durability = db.prepare('SELECT durability FROM island_combat WHERE player_id = ?').get(req.playerId).durability;
    db.prepare("UPDATE island_buildings SET status = 'stored', gx = NULL, gz = NULL, rotated = 0 WHERE building_id = ?").run(buildingId);
    const limit = islandDurabilityLimit(req.playerId);
    const nextDurability = Math.min(limit, Math.max(5, durability - (previousLimit - limit)));
    db.prepare('UPDATE island_combat SET durability = ? WHERE player_id = ?').run(nextDurability, req.playerId);
    db.prepare('UPDATE island_buildings SET stored_durability = ? WHERE building_id = ?').run(Math.max(0, durability - nextDurability), buildingId);
    return { type: 'storeBuilding', buildingId };
  });
});

app.post('/api/game/chest-rack', authenticate, (req, res) => {
  const { buildingId, slot, item } = req.body || {};
  if (!Number.isInteger(slot) || slot < 0 || slot > 2 || item !== null && !['box_iron', 'box_gold', 'box_abyss'].includes(item)) return res.status(400).json({ error: 'INVALID_RACK_ITEM' });
  executeCommand(req, res, () => {
    const building = db.prepare("SELECT * FROM island_buildings WHERE building_id = ? AND player_id = ? AND building_type = 'chest_rack'").get(buildingId, req.playerId);
    if (!building) throw new Error('RACK_NOT_FOUND');
    const rack = JSON.parse(building.rack_items);
    if (item === null) {
      if (!rack[slot]) throw new Error('RACK_SLOT_EMPTY');
      addItem(req.playerId, rack[slot], 1);
      rack[slot] = null;
    } else {
      if (building.status !== 'placed') throw new Error('BUILDING_NOT_PLACED');
      if (rack[slot]) throw new Error('RACK_SLOT_OCCUPIED');
      addItem(req.playerId, item, -1);
      rack[slot] = item;
    }
    db.prepare('UPDATE island_buildings SET rack_items = ? WHERE building_id = ?').run(JSON.stringify(rack), buildingId);
    return { type: 'chestRack', slot, item };
  });
});

app.post('/api/game/set-farm-crop', authenticate, (req, res) => {
  const { buildingId, crop } = req.body || {};
  if (!['wheat', 'vegetable', 'cotton', 'herb', 'fruit'].includes(crop)) return res.status(400).json({ error: 'INVALID_CROP' });
  executeCommand(req, res, () => {
    const building = db.prepare("SELECT 1 FROM island_buildings WHERE building_id = ? AND player_id = ? AND building_type = 'farm_box' AND status = 'placed'").get(buildingId, req.playerId);
    if (!building) throw new Error('FARM_NOT_PLACED');
    const currentCrop = db.prepare('SELECT crop FROM farm_crops WHERE building_id = ?').get(buildingId)?.crop || 'wheat';
    if (crop === 'fruit' && !db.prepare("SELECT 1 FROM island_buildings JOIN island_tiles ON island_tiles.player_id = island_buildings.player_id AND island_tiles.gx = island_buildings.gx AND island_tiles.gz = island_buildings.gz WHERE island_buildings.building_id = ? AND island_tiles.tile_type = 'blacksoil'").get(buildingId)) throw new Error('FRUIT_REQUIRES_BLACKSOIL');
    const seed = { vegetable: 'vegetable_seed', herb: 'herb_seed', fruit: 'fruit_seed' }[crop];
    if (seed && currentCrop !== crop) addItem(req.playerId, seed, -1);
    db.prepare(`INSERT INTO farm_crops (building_id, crop) VALUES (?, ?)
      ON CONFLICT(building_id) DO UPDATE SET crop = excluded.crop`).run(buildingId, crop);
    return { type: 'setFarmCrop', buildingId, crop };
  });
});

app.post('/api/game/upgrade-building', authenticate, (req, res) => {
  const { buildingId } = req.body || {};
  executeCommand(req, res, (now) => {
    const building = db.prepare('SELECT * FROM island_buildings WHERE building_id = ? AND player_id = ?').get(buildingId, req.playerId);
    if (!building || building.status !== 'placed' || !['grill', 'shelter', 'turret', 'pool', 'fence', 'rain_collector', 'workbench', 'warehouse'].includes(building.building_type) || building.level >= (building.building_type === 'rain_collector' ? 2 : 3)) throw new Error('BUILDING_CANNOT_UPGRADE');
    const level = building.level + 1;
    checkBuildingPlacement(req.playerId, building.building_type, level, building.gx, building.gz, !!building.rotated, buildingId);
    const cost = upgradePrice(building.building_type, building.level, buildingMultiplier(req.playerId), waterMultiplier(req.playerId, now));
    for (const [item, qty] of Object.entries(cost)) addItem(req.playerId, item, -qty);
    const previousLimit = islandDurabilityLimit(req.playerId);
    db.prepare('UPDATE island_buildings SET level = ? WHERE building_id = ?').run(level, buildingId);
    adjustIslandDurability(req.playerId, previousLimit);
    return { type: 'upgradeBuilding', buildingId, level };
  });
});

app.post('/api/game/turret-mode', authenticate, (req, res) => {
  const { mode } = req.body || {};
  if (!['rapid', 'thunder'].includes(mode)) return res.status(400).json({ error: 'INVALID_TURRET_MODE' });
  executeCommand(req, res, () => {
    const turret = db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'turret' AND status = 'placed' AND level >= 3").get(req.playerId);
    if (!turret) throw new Error('TURRET_LEVEL_REQUIRED');
    if (db.prepare('SELECT active FROM island_combat WHERE player_id = ?').get(req.playerId).active) throw new Error('COMBAT_IN_PROGRESS');
    db.prepare('UPDATE player_progress SET turret_mode = ? WHERE player_id = ?').run(mode, req.playerId);
    return { type: 'turretMode', mode };
  });
});

app.post('/api/game/repair-building', authenticate, (req, res) => {
  const { buildingId } = req.body || {};
  executeCommand(req, res, () => {
    const building = db.prepare('SELECT * FROM island_buildings WHERE building_id = ? AND player_id = ?').get(buildingId, req.playerId);
    if (!building) throw new Error('BUILDING_NOT_DAMAGED');
    const volcano = building.status === 'placed' && ['turret', 'fence'].includes(building.building_type) && db.prepare("SELECT 1 FROM island_tiles WHERE player_id = ? AND gx = ? AND gz = ? AND tile_type = 'volcano'").get(req.playerId, building.gx, building.gz);
    const maximum = volcano ? 125 : 100;
    if (building.status !== 'damaged' && (building.status !== 'placed' || Math.ceil(building.condition * maximum / 100) >= maximum)) throw new Error('BUILDING_NOT_DAMAGED');
    const cloakWorn = db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(req.playerId).manan_outfit === 'cloak';
    const discount = (building.building_type === 'fence' && cloakWorn ? 0.8 : 1) * (building.building_type === 'fence' ? artisanMultiplier(req.playerId) : 1);
    addItem(req.playerId, 'wood', -2 * discount);
    addItem(req.playerId, 'scrap', -1 * discount);
    if (building.status === 'damaged') db.prepare("UPDATE island_buildings SET status = 'stored', gx = NULL, gz = NULL, condition = 100 WHERE building_id = ?").run(buildingId);
    else db.prepare('UPDATE island_buildings SET condition = 100 WHERE building_id = ?').run(buildingId);
    return { type: 'repairBuilding', buildingId, wasDamaged: building.status === 'damaged' };
  });
});

function consumeCrit(playerId) {
  const player = db.prepare('SELECT crit_charges FROM players WHERE player_id = ?').get(playerId);
  if (player.crit_charges < 1) throw new Error('NO_CRIT_CHARGES');
  db.prepare('UPDATE players SET crit_charges = crit_charges - 1 WHERE player_id = ?').run(playerId);
}

function orderItems(orderId) {
  const rows = db.prepare('SELECT side, item_key, qty FROM barter_order_items WHERE order_id = ? ORDER BY side, item_key').all(orderId);
  return {
    giveItems: rows.filter((row) => row.side === 'give').map((row) => ({ item: row.item_key, qty: row.qty })),
    wantItems: rows.filter((row) => row.side === 'want').map((row) => ({ item: row.item_key, qty: row.qty }))
  };
}

function orderWithItems(order) {
  return { ...order, ...orderItems(order.order_id) };
}

function validateItems(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 20) return false;
  const seen = new Set();
  for (const entry of items) {
    if (!entry || !itemKeys.has(entry.item) || !Number.isSafeInteger(entry.qty) || entry.qty < 1 || entry.qty > 1000000 || seen.has(entry.item)) return false;
    seen.add(entry.item);
  }
  return true;
}

function executeBarter(req, res, eventType, action) {
  const { commandId } = req.body || {};
  if (typeof commandId !== 'string' || !/^[A-Za-z0-9_-]{12,100}$/.test(commandId)) {
    return res.status(400).json({ error: 'INVALID_COMMAND_ID' });
  }
  const requestHash = crypto.createHash('sha256').update(JSON.stringify([req.path, req.body])).digest('hex');
  try {
    const result = db.transaction(() => {
      const now = Date.now();
      const dueSettlements = settleDuePublicExpeditions(now);
      const previous = db.prepare('SELECT request_hash, response_json FROM player_commands WHERE player_id = ? AND command_id = ?')
        .get(req.playerId, commandId);
      if (previous) {
        if (previous.request_hash !== requestHash) throw new Error('COMMAND_ID_CONFLICT');
        const saved = JSON.parse(previous.response_json);
        const settlement = dueSettlements.get(req.playerId) || settlePlayer(req.playerId, now);
        if (settlement.awaitingReveal || settlement.waitingForAssist) return { awaitingReveal: true, waitingForAssist: settlement.waitingForAssist };
        const gains = acknowledgeOfflineStorage(req.playerId, now);
        const current = db.prepare('SELECT * FROM barter_orders WHERE order_id = ?').get(saved.order.order_id);
        return {
          response: { order: orderWithItems(current), inventory: inventoryOf(req.playerId), settled: gains, elapsedSec: settlement.elapsedSec, serverUtcMs: now, replayed: true },
          repeated: true
        };
      }
      const settlement = dueSettlements.get(req.playerId) || settlePlayer(req.playerId, now);
      if (settlement.awaitingReveal || settlement.waitingForAssist) return { awaitingReveal: true, waitingForAssist: settlement.waitingForAssist };
      const gains = acknowledgeOfflineStorage(req.playerId, now);
      const order = action(now);
      const response = { order, inventory: inventoryOf(req.playerId), settled: gains, elapsedSec: settlement.elapsedSec, serverUtcMs: now };
      db.prepare('INSERT INTO player_commands (player_id, command_id, request_hash, response_json, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(req.playerId, commandId, requestHash, JSON.stringify(response), now);
      return { response, repeated: false };
    }).immediate();
    if (result.awaitingReveal) return res.status(409).json({ error: result.waitingForAssist ? 'ASSIST_CONCEPTION_PENDING' : 'CONCEPTION_REVEAL_REQUIRED' });
    if (!result.repeated) broadcast({ type: eventType, order: result.response.order });
    res.status(eventType === 'BARTER_CREATED' ? 201 : 200).json(result.response);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
}

app.post('/api/player/register', (req, res) => {
  const { nickname, talent, region } = req.body || {};
  if (typeof nickname !== 'string' || !nickname.trim() || nickname.length > 16 || !talents.has(talent) || !regions.has(region)) {
    return res.status(400).json({ error: 'INVALID_PLAYER' });
  }
  const playerId = crypto.randomUUID();
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  db.transaction(() => {
    db.prepare('INSERT INTO players (player_id, nickname, talent, region, last_utc_ms, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(playerId, nickname.trim(), talent, region, now, now);
    db.prepare('INSERT INTO player_credentials (player_id, token_hash) VALUES (?, ?)').run(playerId, hashToken(token));
    db.prepare('INSERT INTO player_progress (player_id, last_simulated_ms) VALUES (?, ?)').run(playerId, now);
    db.prepare('INSERT INTO mermaid_state (player_id) VALUES (?)').run(playerId);
    db.prepare('INSERT INTO hero_arts (player_id) VALUES (?)').run(playerId);
    db.prepare('INSERT INTO story_state (player_id) VALUES (?)').run(playerId);
    db.prepare('INSERT INTO family_state (player_id) VALUES (?)').run(playerId);
    db.prepare('INSERT INTO mermaid_expedition (player_id) VALUES (?)').run(playerId);
    db.prepare('INSERT INTO mermaid_mist (player_id) VALUES (?)').run(playerId);
    db.prepare('INSERT INTO mermaid_breeding (player_id) VALUES (?)').run(playerId);
    db.prepare('INSERT INTO sea_encounter (player_id) VALUES (?)').run(playerId);
    db.prepare('INSERT INTO island_combat (player_id) VALUES (?)').run(playerId);
    for (const [x, z] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      db.prepare(`INSERT INTO island_tiles (player_id, gx, gz, tile_type, hp, max_hp, is_core)
        VALUES (?, ?, ?, 'driftwood', 60, 60, 1)`).run(playerId, x, z);
    }
    addItem(playerId, 'wood', 4);
    addItem(playerId, 'scrap', 2);
    addItem(playerId, 'water', 3);
    addItem(playerId, 'fish', 1);
    addItem(playerId, 'box_wood', 1);
    addItem(playerId, 'tile_driftwood', 1);
    addItem(playerId, 'tile_soil', 1);
  }).immediate();
  res.status(201).json({ playerId, token, inventory: inventoryOf(playerId), serverUtcMs: now });
});

app.post('/api/player/sync', authenticate, (req, res) => {
  const now = Date.now();
  const result = db.transaction(() => {
    const dueSettlements = settleDuePublicExpeditions(now);
    const settled = dueSettlements.get(req.playerId) || settlePlayer(req.playerId, now);
    const gains = settled.awaitingReveal || settled.waitingForAssist ? {} : acknowledgeOfflineStorage(req.playerId, now);
    const player = db.prepare('SELECT created_at FROM players WHERE player_id = ?').get(req.playerId);
    const age = Math.max(0, now - player.created_at);
    const day = Math.floor(age / 3600000) + 1;
    const dayMinute = (age / 60000) % 60;
    const nextWeatherAt = (Math.floor(now / 3600000) + 1) * 3600000;
    return { ...playerSnapshot(req.playerId), awaitingConceptionReveal: settled.awaitingReveal, waitingForAssist: settled.waitingForAssist, simulatedAt: settled.simulatedAt, offlineGains: gains, elapsedSec: settled.elapsedSec, serverUtcMs: now, gameClock: { day, dayMinute, isNight: dayMinute >= 35, weather: playerWeatherAt(player.created_at, now), worldWeather: worldWeatherAt(now), nextWeather: worldWeatherAt(nextWeatherAt), nextWeatherAt, bloodMoon: worldBloodMoonAt(now) } };
  }).immediate();
  res.json(result);
});

function tryCritCompanion(playerId) {
  const breeding = db.prepare('SELECT companion_owned FROM mermaid_breeding WHERE player_id = ?').get(playerId);
  if (breeding.companion_owned || crypto.randomInt(10000) >= 100) return false;
  db.prepare('UPDATE mermaid_breeding SET companion_owned = 1 WHERE player_id = ?').run(playerId);
  return true;
}

app.post('/api/game/cast', authenticate, (req, res) => {
  const { useCrit = false, useBait = false } = req.body || {};
  if (typeof useCrit !== 'boolean' || typeof useBait !== 'boolean' || (useCrit && useBait)) return res.status(400).json({ error: 'INVALID_CRIT' });
  executeCommand(req, res, (now) => {
    requireAwake(req.playerId, now);
    const progress = db.prepare('SELECT * FROM player_progress WHERE player_id = ?').get(req.playerId);
    if (now - progress.last_cast_ms < 1000) throw new Error('CAST_COOLDOWN');
    const outfit = db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(req.playerId).manan_outfit;
    const family = db.prepare('SELECT * FROM family_state WHERE player_id = ?').get(req.playerId);
    const joined = db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage === 5;
    const createdAt = db.prepare('SELECT created_at FROM players WHERE player_id = ?').get(req.playerId).created_at;
    const daoBonus = family.dao_boost_from <= now && family.dao_boost_until > now ? 1.25 : 1;
    const denimBonus = joined && family.jiangling_outfit === 'denim' && (now - createdAt) % 3600000 < 35 * 60000 && family.postpartum_until <= now && (family.pregnant_at === null || now - family.pregnant_at < 180 * 60000) ? 1.15 : 1;
    consumeMananStamina(req.playerId, mananActionCost(req.playerId, outfit === 'jacket' ? 3.4 : 4, now));
    const casts = progress.fishing_casts + 1;
    const unlocked = !progress.mermaid_unlocked && casts >= 3;
    const useCharge = useCrit && !!progress.mermaid_unlocked;
    if (useCharge) consumeCrit(req.playerId);
    const hero = db.prepare('SELECT * FROM hero_arts WHERE player_id = ?').get(req.playerId);
    const player = db.prepare('SELECT talent, region, mermaid_stage, created_at FROM players WHERE player_id = ?').get(req.playerId);
    const encounter = db.prepare('SELECT treasure_buff_until FROM sea_encounter WHERE player_id = ?').get(req.playerId);
    const rewards = {};
    let quantityMultiplier = 1;
    if (useCharge) {
      const depth = player.mermaid_stage >= 3 ? 3 : progress.mermaid_depth + (player.talent === 'salvage' ? 1 : 0);
      const chest = fishingChest(depth, crypto.randomInt(10000) / 10000, (outfit === 'fisher' ? 1.15 : 1) * denimBonus * daoBonus * (1 + rodTiers[hero.rod_tier].rare), encounter.treasure_buff_until > now, 2);
      const multiplier = progress.bait_charges > 0 ? 2 : 1;
      if (progress.bait_charges > 0) db.prepare('UPDATE player_progress SET bait_charges = bait_charges - 1 WHERE player_id = ?').run(req.playerId);
      rewards[chest] = multiplier;
      quantityMultiplier = rollQuantityCrit();
      rewards.fish = 3 * multiplier * quantityMultiplier;
      rewards.pearl = multiplier;
    } else {
      rewards.wood = crypto.randomInt(1, 4);
      if (crypto.randomInt(100) < 65) rewards.fish = 1;
      if (crypto.randomInt(100) < 30) rewards.scrap = 1;
      if (progress.mermaid_unlocked && crypto.randomInt(10000) < (400 + progress.rod_level * 300) * (1 + hero.sense_level * 0.1) * mananAttributeBoost(player, family, now) * (1 + rodTiers[hero.rod_tier].rare) * (1 + childTraitCount(req.playerId, '海风之子') * 0.2) * (1 + childTalentCount(req.playerId, 'salvage') * 0.1) * (player.talent === 'salvage' ? 1.5 : 1) * daoBonus) {
        const depth = player.mermaid_stage >= 3 ? 3 : progress.mermaid_depth + (player.talent === 'salvage' ? 1 : 0);
        rewards[fishingChest(depth, crypto.randomInt(10000) / 10000, (outfit === 'fisher' ? 1.15 : 1) * denimBonus * daoBonus * (1 + rodTiers[hero.rod_tier].rare), encounter.treasure_buff_until > now)] = 1;
      }
    }
    if (progress.mermaid_unlocked && crypto.randomInt(10000) < 500 * (1 + rodTiers[hero.rod_tier].rare)) {
      const depth = player.mermaid_stage >= 3 ? 3 : progress.mermaid_depth + (player.talent === 'salvage' ? 1 : 0);
      const tile = fishingTile(depth, player.region, crypto.randomInt(10000) / 10000, daoBonus * (1 + rodTiers[hero.rod_tier].rare));
      rewards[tile] = 1;
    }
    if (useBait) {
      addItem(req.playerId, 'bait_basic', -1);
      rewards.fish = (rewards.fish || 0) + 1;
    }
    Object.entries(rewards).forEach(([item, qty]) => addItem(req.playerId, item, qty));
    db.prepare('UPDATE player_progress SET fishing_casts = ?, mermaid_unlocked = ?, last_cast_ms = ? WHERE player_id = ?')
      .run(casts, progress.mermaid_unlocked || unlocked ? 1 : 0, now, req.playerId);
    const companionUnlocked = useCharge && tryCritCompanion(req.playerId);
    if (useCharge && crypto.randomInt(10000) < 1000 * daoBonus) { addItem(req.playerId, 'relic_radio', 1); rewards.relic_radio = 1; }
    if (useCharge && crypto.randomInt(10000) < 500 * daoBonus) { addItem(req.playerId, 'coral_lantern_kit', 1); rewards.coral_lantern_kit = 1; }
    return { type: 'cast', rewards, mermaidUnlocked: unlocked, companionUnlocked, usedCrit: useCharge, quantityMultiplier };
  });
});

app.post('/api/game/request-invasion-help', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    const combat = db.prepare('SELECT * FROM island_combat WHERE player_id = ?').get(req.playerId);
    if (!combat.active || combat.kind !== 'invasion' || combat.hp <= 0) throw new Error('INVASION_NOT_ACTIVE');
    db.prepare(`INSERT INTO invasion_help_requests (player_id, invasion_day, created_at) VALUES (?, ?, ?)
      ON CONFLICT(player_id) DO UPDATE SET invasion_day = excluded.invasion_day, created_at = excluded.created_at`).run(req.playerId, combat.invasion_day, now);
    return { type: 'invasionHelpRequested' };
  });
});

app.post('/api/game/assist-invasion', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    const target = req.body.playerId;
    const friendship = db.prepare('SELECT 1 FROM friendships WHERE accepted = 1 AND ((requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?))').get(req.playerId, target, target, req.playerId);
    if (!friendship) throw new Error('FRIEND_REQUIRED');
    if (db.prepare('SELECT 1 FROM invasion_help_attacks WHERE helper_id = ? AND ended_at IS NULL').get(req.playerId)) throw new Error('HELP_MERMAID_BUSY');
    const progress = db.prepare('SELECT mermaid_unlocked, mermaid_speed FROM player_progress WHERE player_id = ?').get(req.playerId);
    const mermaid = db.prepare('SELECT dragon_ritual_ms, form FROM mermaid_state WHERE player_id = ?').get(req.playerId);
    const expedition = db.prepare('SELECT return_at FROM mermaid_expedition WHERE player_id = ?').get(req.playerId);
    if (!progress.mermaid_unlocked || mermaid.form !== 'sea' || mermaid.dragon_ritual_ms || expedition.return_at !== null || db.prepare('SELECT active FROM island_combat WHERE player_id = ?').get(req.playerId).active) throw new Error('HELP_MERMAID_UNAVAILABLE');
    const settlement = settlePlayer(target, now);
    const combat = db.prepare('SELECT * FROM island_combat WHERE player_id = ?').get(target);
    const request = db.prepare('SELECT 1 FROM invasion_help_requests WHERE player_id = ? AND invasion_day = ?').get(target, combat.invasion_day);
    if (!request || !combat.active || combat.kind !== 'invasion' || combat.hp <= 0) throw new Error('INVASION_NOT_ACTIVE');
    if (db.prepare('SELECT 1 FROM invasion_help_attacks WHERE player_id = ? AND invasion_day = ? AND helper_id = ?').get(target, combat.invasion_day, req.playerId)) throw new Error('ALREADY_HELPED');
    const player = db.prepare('SELECT mermaid_stage FROM players WHERE player_id = ?').get(req.playerId);
    const damage = 10 + player.mermaid_stage * 12 + progress.mermaid_speed * 2;
    db.prepare('INSERT INTO invasion_help_attacks (player_id, invasion_day, helper_id, damage, started_at, ended_at, attack_timer) VALUES (?, ?, ?, ?, ?, NULL, 1)').run(target, combat.invasion_day, req.playerId, damage, now);
    return { type: settlement.awaitingReveal || settlement.waitingForAssist ? 'invasionAssistPending' : 'invasionAssisted', damage };
  });
});

app.post('/api/game/recall-assistance', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    const active = db.prepare('SELECT player_id, invasion_day FROM invasion_help_attacks WHERE helper_id = ? AND ended_at IS NULL').get(req.playerId);
    if (!active) throw new Error('HELP_MERMAID_UNAVAILABLE');
    const target = db.prepare('SELECT pending_at FROM family_state WHERE player_id = ?').get(active.player_id);
    const stoppedAt = target.pending_at !== null && target.pending_at <= now ? db.prepare('SELECT last_simulated_ms FROM player_progress WHERE player_id = ?').get(req.playerId).last_simulated_ms : now;
    db.prepare('UPDATE invasion_help_attacks SET ended_at = ? WHERE player_id = ? AND invasion_day = ? AND helper_id = ?').run(stoppedAt, active.player_id, active.invasion_day, req.playerId);
    const settlement = settlePlayer(req.playerId, now);
    return { type: 'assistanceRecalled', elapsedSec: settlement.elapsedSec };
  });
});

app.post('/api/game/friend-request', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    const target = req.body.playerId;
    if (typeof target !== 'string' || target === req.playerId || !db.prepare('SELECT 1 FROM players WHERE player_id = ?').get(target)) throw new Error('FRIEND_NOT_FOUND');
    const existing = db.prepare('SELECT * FROM friendships WHERE (requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?)').get(req.playerId, target, target, req.playerId);
    if (existing) {
      if (existing.accepted) throw new Error('ALREADY_FRIENDS');
      if (existing.requester_id === req.playerId) throw new Error('FRIEND_REQUEST_PENDING');
      db.prepare('UPDATE friendships SET accepted = 1 WHERE requester_id = ? AND recipient_id = ?').run(target, req.playerId);
      return { type: 'friendAccepted' };
    }
    db.prepare('INSERT INTO friendships (requester_id, recipient_id, created_at) VALUES (?, ?, ?)').run(req.playerId, target, now);
    return { type: 'friendRequested' };
  });
});

app.post('/api/game/friend-remove', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    const target = req.body.playerId;
    const result = db.prepare('DELETE FROM friendships WHERE (requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?)').run(req.playerId, target, target, req.playerId);
    if (!result.changes) throw new Error('FRIEND_NOT_FOUND');
    db.prepare('DELETE FROM shared_breeding_requests WHERE (requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?)').run(req.playerId, target, target, req.playerId);
    return { type: 'friendRemoved' };
  });
});

function friendFamily(visitorId, targetId, now) {
  const friendship = db.prepare('SELECT * FROM friendships WHERE accepted = 1 AND ((requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?))').get(visitorId, targetId, targetId, visitorId);
  if (!friendship) throw new Error('FRIEND_REQUIRED');
  const settlement = settlePlayer(targetId, now);
  const paused = settlement.awaitingReveal || settlement.waitingForAssist;
  const player = db.prepare('SELECT nickname FROM players WHERE player_id = ?').get(targetId);
  const house = db.prepare("SELECT level FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed' AND level >= 2").get(targetId);
  const infants = db.prepare('SELECT child_id, name, stage FROM family_children WHERE player_id = ? AND stage = 0 ORDER BY rowid').all(targetId);
  const scene = {
    tiles: db.prepare('SELECT gx, gz, tile_type, hp, max_hp FROM island_tiles WHERE player_id = ?').all(targetId),
    buildings: db.prepare("SELECT building_type, level, status, gx, gz, rotated, rack_items FROM island_buildings WHERE player_id = ? AND status = 'placed'").all(targetId),
    children: db.prepare('SELECT child_id, stage FROM family_children WHERE player_id = ? ORDER BY rowid').all(targetId),
    story: db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(targetId),
    family: db.prepare('SELECT sleep_until, jiangling_outfit, pregnant_at, postpartum_until FROM family_state WHERE player_id = ?').get(targetId),
    player: db.prepare('SELECT mermaid_stage, created_at FROM players WHERE player_id = ?').get(targetId),
    progress: db.prepare('SELECT mermaid_unlocked FROM player_progress WHERE player_id = ?').get(targetId),
    mermaid: db.prepare('SELECT form FROM mermaid_state WHERE player_id = ?').get(targetId),
    expedition: db.prepare('SELECT return_at, crew_ids, mermaid_crew_ids FROM mermaid_expedition WHERE player_id = ?').get(targetId),
    assisting: !!db.prepare('SELECT 1 FROM invasion_help_attacks WHERE helper_id = ? AND started_at <= ? AND (ended_at IS NULL OR ended_at > ?)').get(targetId, paused ? settlement.simulatedAt : now, paused ? settlement.simulatedAt : now),
    breeding: db.prepare('SELECT companion_owned FROM mermaid_breeding WHERE player_id = ?').get(targetId),
    pets: db.prepare('SELECT species, owned FROM pet_state WHERE player_id = ?').all(targetId),
    serverUtcMs: paused ? settlement.simulatedAt : now
  };
  return { playerId: targetId, nickname: player.nickname, houseLevel: house ? house.level : 0, infants, affection: friendship.affection, paused, scene };
}

app.post('/api/game/visit-family', authenticate, (req, res) => {
  executeCommand(req, res, (now) => ({ type: 'visitFamily', family: friendFamily(req.playerId, req.body.playerId, now) }));
});

function resolvePendingChildGifts(playerId, now) {
  const gifts = db.prepare('SELECT * FROM pending_child_gifts WHERE recipient_id = ? AND sent_at <= ? ORDER BY sent_at, gift_id').all(playerId, now);
  for (const gift of gifts) {
    const friendship = db.prepare('SELECT 1 FROM friendships WHERE accepted = 1 AND ((requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?))').get(gift.sender_id, playerId, playerId, gift.sender_id);
    const house = db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed' AND level >= 2").get(playerId);
    const child = db.prepare('SELECT 1 FROM family_children WHERE player_id = ? AND child_id = ? AND stage = 0').get(playerId, gift.child_id);
    const delivered = friendship && house && child;
    db.prepare('INSERT INTO pending_trade_receipts (player_id, item_key, qty, available_at) VALUES (?, ?, 1, ?)').run(delivered ? playerId : gift.sender_id, gift.item_key, gift.sent_at);
    if (delivered) db.prepare('UPDATE friendships SET affection = affection + 1 WHERE (requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?)').run(gift.sender_id, playerId, playerId, gift.sender_id);
    db.prepare('DELETE FROM pending_child_gifts WHERE gift_id = ?').run(gift.gift_id);
  }
}

app.post('/api/game/bless-child', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    const family = friendFamily(req.playerId, req.body.playerId, now);
    if (!family.houseLevel) throw new Error('FRIEND_HOUSE_UNAVAILABLE');
    const child = family.infants.find((infant) => infant.child_id === req.body.childId);
    if (!child) throw new Error('INFANT_UNAVAILABLE');
    const item = req.body.item || 'water';
    if (!['water', 'sea_shell'].includes(item)) throw new Error('INVALID_GIFT');
    addItem(req.playerId, item, -1);
    if (family.paused) {
      db.prepare('INSERT INTO pending_child_gifts (sender_id, recipient_id, child_id, item_key, sent_at) VALUES (?, ?, ?, ?, ?)').run(req.playerId, family.playerId, child.child_id, item, now);
      return { type: 'blessChildPending', childName: child.name, item, family };
    }
    addItem(family.playerId, item, 1);
    db.prepare('UPDATE friendships SET affection = affection + 1 WHERE (requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?)').run(req.playerId, family.playerId, family.playerId, req.playerId);
    family.affection += 1;
    return { type: 'blessChild', childName: child.name, item, family };
  });
});

app.post('/api/game/refine-quality', authenticate, (req, res) => {
  const item = req.body?.item;
  if (!['quality_spring', 'quality_wheat', 'quality_vegetable', 'quality_cotton', 'quality_herb', 'quality_fruit'].includes(item)) return res.status(400).json({ error: 'INVALID_ITEM' });
  executeCommand(req, res, () => {
    const base = item.slice('quality_'.length);
    addItem(req.playerId, item, -1);
    addItem(req.playerId, base, 2);
    return { type: 'qualityRefined', item: base };
  });
});

app.post('/api/game/gift-jiangling', authenticate, (req, res) => {
  const { item } = req.body || {};
  if (!['fish', 'seafood', 'tea', 'pearl'].includes(item)) return res.status(400).json({ error: 'INVALID_GIFT' });
  executeCommand(req, res, () => {
    const story = db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId);
    if (story.stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const family = db.prepare('SELECT * FROM family_state WHERE player_id = ?').get(req.playerId);
    const options = { fish: ['grilled_silverfish', 'premium_grilled_silverfish'], seafood: ['seafood', 'premium_seafood'], tea: ['flower_tea'], pearl: ['pearl_pendant'] }[item];
    const stock = inventoryOf(req.playerId);
    const gift = options.find((key) => (stock[key] || 0) >= 1);
    if (!gift) throw new Error('INSUFFICIENT_ITEM');
    addItem(req.playerId, gift, -1);
    let experience = family.bond_experience + { fish: 20, seafood: 30, tea: 30, pearl: 55 }[item] * (family.manan_outfit === 'robe' && specialJianglingOutfits.has(family.jiangling_outfit) ? 2 : 1);
    let level = family.bond_level;
    while (experience >= 40 + level * 30) {
      experience -= 40 + level * 30;
      level += 1;
    }
    db.prepare('UPDATE family_state SET bond_level = ?, bond_experience = ? WHERE player_id = ?').run(level, experience, req.playerId);
    return { type: 'giftJiangling', item, level, experience };
  });
});

app.post('/api/game/build-nursery', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    const story = db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId);
    const family = db.prepare('SELECT * FROM family_state WHERE player_id = ?').get(req.playerId);
    const shelter = db.prepare("SELECT level FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId);
    if (story.stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    if (family.nursery) throw new Error('NURSERY_ALREADY_BUILT');
    if (!shelter || shelter.level < 2 || family.bond_level < 2) throw new Error('NURSERY_REQUIREMENTS');
    addItem(req.playerId, 'wood', -10);
    addItem(req.playerId, 'water', -6 * waterMultiplier(req.playerId, now));
    db.prepare('UPDATE family_state SET nursery = 1 WHERE player_id = ?').run(req.playerId);
    return { type: 'buildNursery' };
  });
});

app.post('/api/game/prepare-feast', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    const story = db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId);
    const family = db.prepare('SELECT * FROM family_state WHERE player_id = ?').get(req.playerId);
    const player = db.prepare('SELECT created_at FROM players WHERE player_id = ?').get(req.playerId);
    const shelter = db.prepare("SELECT level FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId);
    const elapsed = Math.max(0, now - player.created_at);
    const day = Math.floor(elapsed / 3600000);
    const minute = elapsed % 3600000 / 60000;
    if (story.stage !== 5 || !family.nursery || !shelter || shelter.level < 2) throw new Error('FAMILY_LOCKED');
    if (minute < 30 || minute >= 35) throw new Error('DUSK_REQUIRED');
    if (family.feast_day === day) throw new Error('FEAST_ALREADY_PREPARED');
    const capacity = shelter.level >= 3 ? 4 : 2;
    const children = db.prepare('SELECT COUNT(*) AS count FROM family_children WHERE player_id = ?').get(req.playerId).count;
    if (children >= capacity || family.pregnant_at !== null || family.postpartum_until > now || family.pending_at !== null) throw new Error('FAMILY_UNAVAILABLE');
    requireAwake(req.playerId, now);
    const inventory = inventoryOf(req.playerId);
    addItem(req.playerId, (inventory.seafood || 0) >= 1 ? 'seafood' : 'premium_seafood', -1);
    db.prepare('UPDATE family_state SET feast_day = ? WHERE player_id = ?').run(day, req.playerId);
    return { type: 'prepareFeast' };
  });
});

app.post('/api/game/try-baby', authenticate, (req, res) => {
  const { useCrit = false, usePremium = false, usePremiumTonic = false } = req.body || {};
  if (typeof useCrit !== 'boolean' || typeof usePremium !== 'boolean' || typeof usePremiumTonic !== 'boolean' || (usePremium && usePremiumTonic)) return res.status(400).json({ error: 'INVALID_CRIT' });
  executeCommand(req, res, (now) => {
    const story = db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId);
    const family = db.prepare('SELECT * FROM family_state WHERE player_id = ?').get(req.playerId);
    const player = db.prepare('SELECT created_at FROM players WHERE player_id = ?').get(req.playerId);
    const hero = db.prepare('SELECT body_level FROM hero_arts WHERE player_id = ?').get(req.playerId);
    const shelter = db.prepare("SELECT level, gx, gz, rotated FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId);
    const capacity = family.nursery && shelter ? (shelter.level >= 3 ? 4 : shelter.level >= 2 ? 2 : 0) : 0;
    const childCount = db.prepare('SELECT COUNT(*) AS count FROM family_children WHERE player_id = ?').get(req.playerId).count;
    const elapsed = Math.max(0, now - player.created_at);
    const minute = elapsed % 3600000 / 60000;
    if (story.stage !== 5 || !family.nursery) throw new Error('FAMILY_LOCKED');
    if (!capacity) throw new Error('SHELTER_REQUIRED');
    if (childCount >= capacity) throw new Error('FAMILY_FULL');
    if (minute < 35) throw new Error('NIGHT_REQUIRED');
    if (family.pregnant_at !== null) throw new Error('ALREADY_PREGNANT');
    if (family.postpartum_until > now) throw new Error('POSTPARTUM_REST');
    if (family.manan_injury_until > now || family.jiangling_injury_until > now || family.manan_frost_ms > 0 || family.jiangling_frost_ms > 0) throw new Error('FAMILY_INJURED');
    requireAwake(req.playerId, now);
    if (family.pending_at !== null) throw new Error('CONCEPTION_PENDING');
    const tonic = usePremiumTonic || (!usePremium && (inventoryOf(req.playerId).tonic || 0) >= 1);
    const tonicOrigins = tonic ? addItem(req.playerId, usePremiumTonic ? 'premium_tonic' : 'tonic', -1) : [];
    if (usePremium) addItem(req.playerId, 'premium_family_meal', -1);
    if (useCrit) consumeCrit(req.playerId);
    const springs = db.prepare("SELECT gx, gz FROM island_tiles WHERE player_id = ? AND tile_type = 'springwell'").all(req.playerId);
    const spring = footprint('shelter', shelter.level, shelter.gx, shelter.gz, !!shelter.rotated).cells.some(([gx, gz]) =>
      springs.some((tile) => Math.abs(tile.gx - gx) <= 1 && Math.abs(tile.gz - gz) <= 1 && (tile.gx !== gx || tile.gz !== gz))
    );
    let rate = 25 + (usePremium || usePremiumTonic ? 25 : tonic ? 20 : 0) + (shelter.level >= 3 ? 20 : 10) + (spring ? 10 : 0) + Math.min(20, family.bond_level * 5) + family.pity_bonus;
    if (family.feast_day === Math.floor(elapsed / 3600000)) rate += 10;
    if (family.jiangling_outfit === 'shirt') rate += 15;
    if (['maid', 'bikini', 'nurse', 'denim'].includes(family.jiangling_outfit)) rate += 20;
    if (['onsen', 'pirate', 'sport'].includes(family.jiangling_outfit)) rate += 22;
    if (['secretary', 'qipao', 'tide'].includes(family.jiangling_outfit)) rate += 25;
    if (['silk', 'firefly'].includes(family.jiangling_outfit)) rate += 30;
    if (['rabbit', 'champagne'].includes(family.jiangling_outfit)) rate += 28;
    if (family.jiangling_outfit === 'tennis') rate += 18;
    if (['fox', 'swan', 'wedding'].includes(family.jiangling_outfit)) rate += 35;
    if (family.jiangling_outfit === 'dancer') rate += 38;
    if (useCrit) rate *= 2;
    if (family.jiangling_outfit === 'wedding' && !family.wedding_used) rate = 100;
    rate = Math.min(100, rate);
    const pendingAt = player.created_at + (Math.floor(elapsed / 3600000) + 1) * 3600000;
    const ownTonic = tonicOrigins.some((origin) => origin.maker === req.playerId);
    const robePair = family.manan_outfit === 'robe' && specialJianglingOutfits.has(family.jiangling_outfit);
    const sleepMinute = Math.max(12, (usePremiumTonic || hero.body_level >= 3 ? 12 : 18) + (family.jiangling_outfit === 'shirt' ? 6 : ['maid', 'bikini', 'tennis'].includes(family.jiangling_outfit) ? 8 : family.jiangling_outfit === 'nurse' ? 7 : family.jiangling_outfit === 'denim' ? 9 : family.jiangling_outfit === 'onsen' ? 11 : ['secretary', 'qipao', 'pirate', 'tide', 'sport'].includes(family.jiangling_outfit) ? 10 : ['silk', 'champagne'].includes(family.jiangling_outfit) ? 12 : family.jiangling_outfit === 'firefly' ? 13 : family.jiangling_outfit === 'rabbit' ? 11 : family.jiangling_outfit === 'fox' ? (family.manan_outfit === 'dao' ? 7 : 14) : family.jiangling_outfit === 'swan' ? 14 : family.jiangling_outfit === 'dancer' ? 16 : family.jiangling_outfit === 'wedding' ? (family.manan_outfit === 'groom' ? 7.5 : 15) : 0) - (family.manan_outfit === 'warrior' ? 6 : 0) - (family.manan_outfit === 'techwear' && family.jiangling_outfit === 'sport' ? 3 : 0) - (family.manan_outfit === 'chef' && ownTonic ? 3 : 0));
    const sleepUntil = pendingAt + Math.min(35, sleepMinute + (robePair ? 3 : 0)) * 60000;
    db.prepare('UPDATE family_state SET late_sleep_pending = ? WHERE player_id = ?').run(Number(sleepUntil - pendingAt >= 35 * 60000), req.playerId);
    if (['shirt', 'champagne'].includes(family.jiangling_outfit)) {
      let experience = family.bond_experience + 30 * (robePair ? 2 : 1);
      let level = family.bond_level;
      while (experience >= 40 + level * 30) {
        experience -= 40 + level * 30;
        level += 1;
      }
      db.prepare('UPDATE family_state SET bond_level = ?, bond_experience = ? WHERE player_id = ?').run(level, experience, req.playerId);
    }
    db.prepare('UPDATE family_state SET pending_at = ?, pending_rate = ?, pending_crit = ?, sleep_until = ?, nurse_care_until = ?, nurse_wake_pending = ? WHERE player_id = ?').run(pendingAt, rate, Number(useCrit), sleepUntil, family.jiangling_outfit === 'nurse' ? pendingAt + 3600000 : 0, Number(family.jiangling_outfit === 'nurse'), req.playerId);
    if (family.jiangling_outfit === 'wedding') {
      const activeFrom = family.wedding_next_from <= now && family.wedding_next_until > now ? family.wedding_next_from : family.wedding_boost_from;
      const activeUntil = family.wedding_next_from <= now && family.wedding_next_until > now ? family.wedding_next_until : family.wedding_boost_until;
      if (activeFrom <= now && activeUntil > now) db.prepare('UPDATE family_state SET wedding_boost_from = ?, wedding_boost_until = ?, wedding_next_from = ?, wedding_next_until = ?, wedding_used = 1, pending_wedding = 1 WHERE player_id = ?').run(activeFrom, activeUntil, sleepUntil, sleepUntil + 3600000, req.playerId);
      else db.prepare('UPDATE family_state SET wedding_boost_from = ?, wedding_boost_until = ?, wedding_next_from = 0, wedding_next_until = 0, wedding_used = 1, pending_wedding = 1 WHERE player_id = ?').run(sleepUntil, sleepUntil + 3600000, req.playerId);
    }
    else db.prepare('UPDATE family_state SET pending_wedding = 0 WHERE player_id = ?').run(req.playerId);
    db.prepare('UPDATE family_state SET pending_silk = ?, pending_champagne = ?, pending_tide = ?, pending_rabbit = ? WHERE player_id = ?').run(Number(family.jiangling_outfit === 'silk'), Number(family.jiangling_outfit === 'champagne'), Number(family.jiangling_outfit === 'tide'), Number(family.jiangling_outfit === 'rabbit'), req.playerId);
    db.prepare('UPDATE family_state SET pending_robe = ?, pending_fox = ?, pending_swan = ?, pending_dancer = ?, pending_night_feast = ?, night_feast_wake_pending = ? WHERE player_id = ?').run(Number(robePair), Number(family.jiangling_outfit === 'fox'), Number(family.jiangling_outfit === 'swan'), Number(family.jiangling_outfit === 'dancer'), Number(['swan', 'dancer'].includes(family.jiangling_outfit) && family.manan_outfit === 'nightrobe'), Number(['swan', 'dancer'].includes(family.jiangling_outfit) && family.manan_outfit === 'nightrobe'), req.playerId);
    if (family.jiangling_outfit === 'dancer') db.prepare('UPDATE family_state SET dancer_boost_from = ?, dancer_boost_until = ? WHERE player_id = ?').run(family.dancer_boost_from <= now && family.dancer_boost_until > now ? family.dancer_boost_from : pendingAt, pendingAt + 3600000, req.playerId);
    if (family.jiangling_outfit === 'fox' && family.manan_outfit === 'dao') db.prepare('UPDATE family_state SET dao_boost_from = ?, dao_boost_until = ? WHERE player_id = ?').run(family.dao_boost_from <= now && family.dao_boost_until > now ? family.dao_boost_from : pendingAt, pendingAt + 3600000, req.playerId);
    if (family.jiangling_outfit === 'onsen') db.prepare('UPDATE family_state SET onsen_boost_from = ?, onsen_boost_until = ? WHERE player_id = ?').run(family.onsen_boost_from <= now && family.onsen_boost_until > now ? family.onsen_boost_from : pendingAt, pendingAt + 3600000, req.playerId);
    return { type: 'tryBaby', rate, pendingAt, sleepUntil, tonic, ownTonic, usePremium, usePremiumTonic, useCrit };
  });
});

app.post('/api/game/reveal-conception', authenticate, (req, res) => {
  const { useCrit = false } = req.body || {};
  if (typeof useCrit !== 'boolean') return res.status(400).json({ error: 'INVALID_CRIT' });
  executeCommand(req, res, (now) => {
    const family = db.prepare('SELECT pending_at, pending_crit FROM family_state WHERE player_id = ?').get(req.playerId);
    const progress = db.prepare('SELECT last_simulated_ms FROM player_progress WHERE player_id = ?').get(req.playerId);
    if (family.pending_at === null || family.pending_at > progress.last_simulated_ms) throw new Error('CONCEPTION_NOT_READY');
    if (useCrit) {
      if (family.pending_crit) throw new Error('CONCEPTION_CRIT_USED');
      consumeCrit(req.playerId);
      db.prepare('UPDATE family_state SET pending_rate = MIN(100, pending_rate * 2), pending_crit = 1 WHERE player_id = ?').run(req.playerId);
    }
    settleFamily(req.playerId, family.pending_at);
    const pregnant = db.prepare('SELECT pregnant_at FROM family_state WHERE player_id = ?').get(req.playerId).pregnant_at !== null;
    const settlement = settlePlayer(req.playerId, now);
    return { type: 'conceptionReveal', pregnant, useCrit, waitingForAssist: settlement.waitingForAssist, elapsedSec: settlement.elapsedSec };
  });
});

app.post('/api/game/select-sleep-title', authenticate, (req, res) => {
  const { title } = req.body || {};
  if (!['', '海岛时间管理大师', '扶墙而出'].includes(title)) return res.status(400).json({ error: 'INVALID_TITLE' });
  executeCommand(req, res, () => {
    if (title && !db.prepare('SELECT sleep_title_unlocked FROM players WHERE player_id = ?').get(req.playerId).sleep_title_unlocked) throw new Error('TITLE_LOCKED');
    db.prepare('UPDATE players SET sleep_title = ? WHERE player_id = ?').run(title, req.playerId);
    return { type: 'sleepTitle', title };
  });
});

app.post('/api/game/pregnancy-care', authenticate, (req, res) => {
  const { action } = req.body || {};
  if (!['wish', 'listen', 'care', 'care_premium'].includes(action)) return res.status(400).json({ error: 'INVALID_PREGNANCY_ACTION' });
  executeCommand(req, res, (now) => {
    const family = db.prepare('SELECT * FROM family_state WHERE player_id = ?').get(req.playerId);
    if (family.pregnant_at === null) throw new Error('NOT_PREGNANT');
    const minutes = (now - family.pregnant_at) / 60000;
    const slot = Math.floor(minutes / 60);
    let item = null;
    let quality;
    if (action === 'wish') {
      if (slot >= 3 || minutes % 60 < (family.pregnancy_wish_seed * 7 + slot * 13) % 30 || family.pregnancy_wish_slot === slot) throw new Error('WISH_UNAVAILABLE');
      item = (family.pregnancy_wish_seed + slot) % 2 ? 'sweet_vegetable' : 'grilled_silverfish';
      if (!(inventoryOf(req.playerId)[item] > 0)) item = `premium_${item}`;
      addItem(req.playerId, item, -1);
      db.prepare('UPDATE family_state SET pregnancy_wish_slot = ? WHERE player_id = ?').run(slot, req.playerId);
      quality = 15;
    } else if (action === 'listen') {
      if (slot < 3 || slot >= 6 || family.pregnancy_listen_slot === slot) throw new Error('LISTEN_UNAVAILABLE');
      db.prepare('UPDATE family_state SET pregnancy_listen_slot = ? WHERE player_id = ?').run(slot, req.playerId);
      quality = 5;
    } else {
      if (slot < 3 || (action === 'care_premium' && slot >= 6)) throw new Error('CARE_UNAVAILABLE');
      item = action === 'care_premium' ? 'premium_tonic' : slot < 6 ? 'tonic' : 'family_meal';
      addItem(req.playerId, item, -1);
      quality = action === 'care_premium' ? 45 : slot < 6 ? 30 : 20;
    }
    db.prepare('UPDATE family_state SET pregnancy_quality = pregnancy_quality + ? WHERE player_id = ?').run(quality, req.playerId);
    return { type: 'pregnancyCare', action, item, quality };
  });
});

function chooseChildTrait(traits, quality, minIndex, excluded, secretary, tennis, firefly, fox, swan, dancer, nightFeast, sport) {
  const bias = Math.min(50, Math.max(0, quality)) * 0.2;
  const weights = [(25 - bias) * (tennis || firefly ? 2 : 1), 25 * (secretary ? 2 : 1), (25 + bias * 0.75) * (firefly || swan ? 2 : 1), (25 + bias * 0.25) * (fox || swan || dancer ? 2 : 1) * (nightFeast ? 1.25 : 1), 12.5 * (sport ? 2 : 1)];
  const candidates = traits.map((trait, index) => ({ trait, weight: (index === 4 ? 0 : index) < minIndex || trait === excluded ? 0 : weights[index] }));
  let roll = crypto.randomInt(1000000) / 1000000 * candidates.reduce((sum, candidate) => sum + candidate.weight, 0);
  for (const candidate of candidates) {
    roll -= candidate.weight;
    if (candidate.weight && roll < 0) return candidate.trait;
  }
}

app.post('/api/game/birth', authenticate, (req, res) => {
  const { name, useCrit = false } = req.body || {};
  if (typeof name !== 'string' || name.trim().length > 20 || typeof useCrit !== 'boolean') return res.status(400).json({ error: 'INVALID_BIRTH' });
  executeCommand(req, res, (now) => {
    const family = db.prepare('SELECT * FROM family_state WHERE player_id = ?').get(req.playerId);
    if (family.pregnant_at === null || now - family.pregnant_at < 540 * 60000) throw new Error('BIRTH_NOT_READY');
    const shelter = db.prepare("SELECT level FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId);
    const capacity = family.nursery && shelter && shelter.level >= 3 ? 4 : family.nursery && shelter && shelter.level >= 2 ? 2 : 0;
    const childCount = db.prepare('SELECT COUNT(*) AS count FROM family_children WHERE player_id = ?').get(req.playerId).count;
    if (childCount >= capacity) throw new Error('FAMILY_CAPACITY_FULL');
    const soup = (inventoryOf(req.playerId).fish_soup || 0) >= 1 ? 'fish_soup' : 'premium_fish_soup';
    for (const item of ['cloth', soup, 'spring']) addItem(req.playerId, item, -1);
    if (useCrit) consumeCrit(req.playerId);
    const baseName = name.trim() || `马小海${childCount + 1}`;
    const twinChance = Math.min(100, (useCrit ? (family.pregnancy_crit ? 50 : 35) : (family.pregnancy_crit ? 10 : 1)) * (family.pregnancy_rabbit ? 2.5 : family.pregnancy_silk || family.pregnancy_swan || family.pregnancy_dancer ? 2 : 1) * (family.pregnancy_night_feast ? 1.25 : 1));
    const count = capacity - childCount >= 2 && crypto.randomInt(10000) < twinChance * 100 ? 2 : 1;
    const traits = ['海风之子', '天工奇才', '灵泉圣体', '天生欧皇', '身轻如燕'];
    const parentTalent = db.prepare('SELECT talent FROM players WHERE player_id = ?').get(req.playerId).talent;
    const min = useCrit || family.pregnancy_crit || family.pregnancy_quality >= 60 ? 2 : family.pregnancy_fox || family.pregnancy_swan ? 1 : 0;
    const weddingLeapRoll = !!family.pregnancy_wedding && crypto.randomInt(100) < 35;
    let weddingLeap = false;
    const children = [];
    for (let i = 0; i < count; i++) {
      const otherTalents = ['purifier', 'salvage', 'builder'].filter((talent) => talent !== parentTalent);
      const inheritedTalent = crypto.randomInt(100) < 80 ? parentTalent : otherTalents[crypto.randomInt(otherTalents.length)];
      let trait = chooseChildTrait(traits, family.pregnancy_quality, min, null, ['secretary', 'qipao'].includes(family.jiangling_outfit), family.jiangling_outfit === 'tennis', family.jiangling_outfit === 'firefly' || !!family.pregnancy_tide, !!family.pregnancy_fox, !!family.pregnancy_swan, !!family.pregnancy_dancer, !!family.pregnancy_night_feast, family.jiangling_outfit === 'sport');
      if (i === 0 && weddingLeapRoll && trait !== '天生欧皇') {
        trait = traits[(trait === '身轻如燕' ? 0 : traits.indexOf(trait)) + 1];
        weddingLeap = true;
      }
      const secondTrait = crypto.randomInt(100) < 30 ? chooseChildTrait(traits, family.pregnancy_quality, min, trait, ['secretary', 'qipao'].includes(family.jiangling_outfit), family.jiangling_outfit === 'tennis', family.jiangling_outfit === 'firefly' || !!family.pregnancy_tide, !!family.pregnancy_fox, !!family.pregnancy_swan, !!family.pregnancy_dancer, !!family.pregnancy_night_feast, family.jiangling_outfit === 'sport') : null;
      const child = { childId: crypto.randomUUID(), name: count === 2 ? `${baseName}${i === 0 ? '·兄' : '·妹'}` : baseName, trait, secondTrait, inheritedTalent };
      db.prepare('INSERT INTO family_children (child_id, player_id, name, trait, second_trait, inherited_talent, crit_remaining_ms, crit_daily_migrated) VALUES (?, ?, ?, ?, ?, ?, 3600000, 1)').run(child.childId, req.playerId, child.name, child.trait, child.secondTrait, child.inheritedTalent);
      children.push(child);
    }
    db.prepare('UPDATE mermaid_state SET mood = ? WHERE player_id = ?').run(mermaidMoodCap(req.playerId), req.playerId);
    db.prepare('UPDATE family_state SET pregnant_at = NULL, pregnancy_tide = 0, pregnancy_fox = 0, pregnancy_swan = 0, pregnancy_dancer = 0, pregnancy_wedding = 0, pregnancy_night_feast = 0, postpartum_until = ? WHERE player_id = ?').run(now + 120 * 60000, req.playerId);
    return { type: 'birth', children, soup, weddingLeap };
  });
});

app.post('/api/game/care-child', authenticate, (req, res) => {
  const { childId, item } = req.body || {};
  executeCommand(req, res, () => {
    const child = db.prepare('SELECT * FROM family_children WHERE child_id = ? AND player_id = ?').get(childId, req.playerId);
    if (!child || child.stage >= 3) throw new Error('CHILD_CARE_UNAVAILABLE');
    if (item === 'infant_care') {
      if (child.stage !== 0) throw new Error('CHILD_CARE_UNAVAILABLE');
      addItem(req.playerId, 'spring', -1);
      addItem(req.playerId, 'cloth', -1);
      advanceChild(child, 30 * 60000);
      return { type: 'careChild', childId, item, minutes: 30 };
    }
    const normalItem = ['fish_soup', 'fruit_puree', 'fish'][child.stage];
    if (!['family_meal', 'premium_family_meal', normalItem].includes(item) && !(child.stage === 0 && item === 'premium_fish_soup') && !(child.stage === 1 && item === 'premium_fruit_puree')) throw new Error('INVALID_CHILD_FOOD');
    const minutes = item === 'premium_family_meal' ? 90 : ['family_meal', 'premium_fish_soup', 'premium_fruit_puree'].includes(item) ? 60 : 30;
    addItem(req.playerId, item, minutes > 30 || child.stage < 2 ? -1 : -2);
    advanceChild(child, minutes * 60000);
    return { type: 'careChild', childId, item, minutes };
  });
});

app.post('/api/game/use-learning-item', authenticate, (req, res) => {
  const { childId, item } = req.body || {};
  const focuses = { learning_book: 'ocean', wood_carving: 'craft', mini_rod: 'fishing', watering_can: 'farm', shell_chime: null };
  if (!Object.hasOwn(focuses, item)) return res.status(400).json({ error: 'INVALID_LEARNING_ITEM' });
  executeCommand(req, res, () => {
    const child = db.prepare('SELECT * FROM family_children WHERE child_id = ? AND player_id = ?').get(childId, req.playerId);
    if (!child || (child.stage !== 1 && child.stage !== 2)) throw new Error('CHILD_FOCUS_UNAVAILABLE');
    if (item === 'shell_chime' && child.stage !== 1) throw new Error('CHILD_FOCUS_UNAVAILABLE');
    addItem(req.playerId, item, -1);
    if (focuses[item]) child.focus = focuses[item];
    db.prepare('UPDATE family_children SET focus = ? WHERE child_id = ?').run(child.focus, childId);
    advanceChild(child, 30 * 60000);
    return { type: 'useLearningItem', childId, item, focus: child.focus, minutes: 30 };
  });
});

app.post('/api/game/focus-child', authenticate, (req, res) => {
  const { childId, focus } = req.body || {};
  if (!Object.hasOwn(childFocusRoles, focus)) return res.status(400).json({ error: 'INVALID_CHILD_FOCUS' });
  executeCommand(req, res, () => {
    const child = db.prepare('SELECT * FROM family_children WHERE child_id = ? AND player_id = ?').get(childId, req.playerId);
    if (!child || (child.stage !== 1 && child.stage !== 2)) throw new Error('CHILD_FOCUS_UNAVAILABLE');
    db.prepare('UPDATE family_children SET focus = ? WHERE child_id = ?').run(focus, childId);
    return { type: 'focusChild', childId, focus };
  });
});

app.post('/api/game/role-child', authenticate, (req, res) => {
  const { childId, role } = req.body || {};
  if (!['none', 'water', 'farm', 'turret', 'salvage', 'craft'].includes(role)) return res.status(400).json({ error: 'INVALID_CHILD_ROLE' });
  executeCommand(req, res, () => {
    const child = db.prepare('SELECT * FROM family_children WHERE child_id = ? AND player_id = ?').get(childId, req.playerId);
    if (!child || child.stage < 3) throw new Error('CHILD_ROLE_UNAVAILABLE');
    const voyage = db.prepare('SELECT return_at, crew_ids FROM mermaid_expedition WHERE player_id = ?').get(req.playerId);
    if (voyage.return_at !== null && JSON.parse(voyage.crew_ids).includes(childId)) throw new Error('CHILD_ON_EXPEDITION');
    db.prepare('UPDATE family_children SET role = ? WHERE child_id = ?').run(role, childId);
    return { type: 'roleChild', childId, role };
  });
});

app.post('/api/game/story-action', authenticate, (req, res) => {
  const { useRope = false, useAnchor = false } = req.body || {};
  if (typeof useRope !== 'boolean' || typeof useAnchor !== 'boolean' || (useRope && useAnchor)) return res.status(400).json({ error: 'INVALID_RESCUE_METHOD' });
  executeCommand(req, res, (now) => {
    const story = db.prepare('SELECT * FROM story_state WHERE player_id = ?').get(req.playerId);
    const player = db.prepare('SELECT created_at FROM players WHERE player_id = ?').get(req.playerId);
    const elapsed = Math.max(0, now - player.created_at);
    const day = Math.floor(elapsed / 3600000) + 1;
    const minute = elapsed % 3600000 / 60000;
    if ((useRope || useAnchor) && (story.stage !== 3 || !story.rescue_gift)) throw new Error('INVALID_RESCUE_METHOD');
    if (story.stage === 0) {
      if (!story.water_crit) throw new Error('STORY_WATER_CRIT_REQUIRED');
      addItem(req.playerId, 'water', -1);
      const stock = inventoryOf(req.playerId);
      addItem(req.playerId, (stock.grilled_silverfish || 0) >= 1 ? 'grilled_silverfish' : 'premium_grilled_silverfish', -1);
      addItem(req.playerId, 'farm_blueprint', 1);
    } else if (story.stage === 1) {
      if (day < 2) throw new Error('STORY_DAY_2_REQUIRED');
    } else if (story.stage === 2) {
      if (day < 3 || (day === 3 && minute < 35)) throw new Error('STORY_DAY_3_NIGHT_REQUIRED');
      addItem(req.playerId, 'wood', -1);
      const stock = inventoryOf(req.playerId);
      addItem(req.playerId, (stock.fish_soup || 0) >= 1 ? 'fish_soup' : 'premium_fish_soup', -1);
    } else if (story.stage === 3) {
      if (day < 4) throw new Error('STORY_DAY_4_REQUIRED');
      if (!db.prepare('SELECT mermaid_unlocked FROM player_progress WHERE player_id = ?').get(req.playerId).mermaid_unlocked) throw new Error('MERMAID_LOCKED');
      if (!story.rescue_gift) {
        addItem(req.playerId, 'herb_seed', 2);
        addItem(req.playerId, 'herb', 2);
        addItem(req.playerId, 'anchor_blueprint', 1);
        db.prepare('UPDATE story_state SET rescue_gift = 1 WHERE player_id = ?').run(req.playerId);
        return { type: 'storyGift' };
      }
      const tiles = db.prepare('SELECT gx, gz FROM island_tiles WHERE player_id = ?').all(req.playerId);
      const occupied = new Set(tiles.map((tile) => `${tile.gx},${tile.gz}`));
      const free = tiles.some((tile) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => Math.abs(tile.gx + dx) <= 4 && Math.abs(tile.gz + dz) <= 4 && !occupied.has(`${tile.gx + dx},${tile.gz + dz}`)));
      if (!free) throw new Error('NO_RESCUE_SPACE');
      if (useRope) addItem(req.playerId, 'rope', -1);
      if (useAnchor) addItem(req.playerId, 'tow_anchor', -1);
      addItem(req.playerId, 'tile_sand', 1);
    } else {
      throw new Error('STORY_ACTION_UNAVAILABLE');
    }
    db.prepare('UPDATE story_state SET stage = stage + 1 WHERE player_id = ?').run(req.playerId);
    return { type: 'storyAction', stage: story.stage + 1 };
  });
});

const quantityCritItems = new Set(["wood","scrap","water","fish","coal","charcoal","stone","ore_fragment","rope","sea_shell","wheat","vegetable","cotton","herb","fruit","vegetable_seed","herb_seed","fruit_seed","bait_basic","iron_ingot","iron_plate","steel_rebar","cloth","acid_extract","pearl","spring","sea_silk","volcanic_crystal","coral_essence","quality_spring","quality_wheat","quality_vegetable","quality_cotton","quality_herb","quality_fruit","fish_soup","premium_fish_soup","fruit_puree","premium_fruit_puree","sweet_vegetable","premium_sweet_vegetable","grilled_silverfish","premium_grilled_silverfish","seafood","premium_seafood","family_meal","premium_family_meal","tonic","premium_tonic","flower_tea"]);
app.post('/api/game/crit-resource', authenticate, (req, res) => {
  const { item } = req.body || {};
  if (!quantityCritItems.has(item)) return res.status(400).json({ error: 'INVALID_CRIT_ITEM' });
  executeCommand(req, res, (now) => {
    requireAwake(req.playerId, now);
    const origins = addItem(req.playerId, item, -1);
    consumeCrit(req.playerId);
    const multiplier = rollQuantityCrit();
    addItem(req.playerId, item, multiplier, origins.map((origin) => ({ maker: origin.maker, qty: origin.qty * multiplier })));
    return { type: 'critResource', item, multiplier };
  });
});

app.post('/api/game/crit-tile', authenticate, (req, res) => {
  const { kind } = req.body || {};
  if (!['quantity', 'quality'].includes(kind)) return res.status(400).json({ error: 'INVALID_CRIT_KIND' });
  executeCommand(req, res, (now) => {
    requireAwake(req.playerId, now);
    consumeCrit(req.playerId);
    let item;
    let qty = 1;
    if (kind === 'quantity') {
      qty = crypto.randomInt(1000) === 0 ? 100 : crypto.randomInt(3, 6);
      item = crypto.randomInt(2) === 0 ? 'tile_soil' : 'tile_sand';
    } else {
      const roll = crypto.randomInt(100);
      item = roll > 90 ? 'tile_altar' : roll > 65 ? 'tile_springwell' : roll > 40 ? 'tile_coral' : roll > 20 ? 'tile_volcano' : 'tile_blacksoil';
    }
    addItem(req.playerId, item, qty);
    return { type: 'critTile', item, qty, kind };
  });
});

app.post('/api/game/upgrade-water', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    requireAwake(req.playerId, now);
    addItem(req.playerId, 'water', -10 * waterMultiplier(req.playerId, now));
    consumeCrit(req.playerId);
    addItem(req.playerId, 'spring', 1);
    return { type: 'upgradeWater', rewards: { spring: 1 } };
  });
});

app.post('/api/game/collect-water', authenticate, (req, res) => {
  const { useCrit = false } = req.body || {};
  if (typeof useCrit !== 'boolean') return res.status(400).json({ error: 'INVALID_CRIT' });
  executeCommand(req, res, (now) => {
    requireAwake(req.playerId, now);
    const progress = db.prepare('SELECT purifier_stored FROM player_progress WHERE player_id = ?').get(req.playerId);
    const available = Math.floor(progress.purifier_stored);
    if (available < 1) throw new Error('NO_WATER_READY');
    if (useCrit) {
      consumeCrit(req.playerId);
      db.prepare('UPDATE story_state SET water_crit = 1 WHERE player_id = ?').run(req.playerId);
    }
    const multiplier = useCrit ? rollQuantityCrit() : 1;
    const qty = available * multiplier;
    db.prepare('UPDATE player_progress SET purifier_stored = purifier_stored - ? WHERE player_id = ?').run(available, req.playerId);
    addItem(req.playerId, 'water', qty);
    return { type: 'collectWater', rewards: { water: qty }, usedCrit: useCrit, multiplier };
  });
});

app.post('/api/game/repair-island', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    const combat = db.prepare('SELECT durability FROM island_combat WHERE player_id = ?').get(req.playerId);
    const limit = islandDurabilityLimit(req.playerId);
    const damagedTile = db.prepare('SELECT 1 FROM island_tiles WHERE player_id = ? AND hp < max_hp LIMIT 1').get(req.playerId);
    if (combat.durability >= limit && !damagedTile) throw new Error('ISLAND_UNDAMAGED');
    const cloakWorn = db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(req.playerId).manan_outfit === 'cloak';
    addItem(req.playerId, 'wood', -Math.ceil(4 * buildingMultiplier(req.playerId)) * (cloakWorn ? 0.8 : 1));
    const durability = Math.min(limit, combat.durability + 35);
    db.prepare('UPDATE island_combat SET durability = ? WHERE player_id = ?').run(durability, req.playerId);
    db.prepare('UPDATE island_tiles SET hp = MIN(max_hp, hp + 45) WHERE player_id = ?').run(req.playerId);
    return { type: 'repairIsland', durability };
  });
});

app.post('/api/game/claim-mutation', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    const encounter = db.prepare('SELECT kind FROM sea_encounter WHERE player_id = ?').get(req.playerId);
    if (encounter.kind !== 'mutation') throw new Error('MUTATION_NOT_AVAILABLE');
    const rewards = { egg_mutation: 1, mermaid_essence_epic: 1 };
    Object.entries(rewards).forEach(([item, qty]) => addItem(req.playerId, item, qty));
    db.prepare('UPDATE sea_encounter SET kind = NULL WHERE player_id = ?').run(req.playerId);
    return { type: 'claimMutation', rewards };
  });
});

app.post('/api/game/claim-goldbox', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    const encounter = db.prepare('SELECT kind FROM sea_encounter WHERE player_id = ?').get(req.playerId);
    if (encounter.kind !== 'goldbox') throw new Error('GOLDBOX_NOT_AVAILABLE');
    addItem(req.playerId, 'box_gold', 1);
    db.prepare('UPDATE sea_encounter SET kind = NULL WHERE player_id = ?').run(req.playerId);
    return { type: 'claimGoldbox', rewards: { box_gold: 1 } };
  });
});

app.post('/api/game/claim-darkbox', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    const encounter = db.prepare('SELECT kind FROM sea_encounter WHERE player_id = ?').get(req.playerId);
    const combat = db.prepare('SELECT active FROM island_combat WHERE player_id = ?').get(req.playerId);
    if (encounter.kind !== 'darkbox') throw new Error('DARKBOX_NOT_AVAILABLE');
    if (combat.active) throw new Error('COMBAT_IN_PROGRESS');
    const rewards = { box_gold: 1, pearl: 2, spring: 1 };
    const loot = ['recurve_bow', 'pattern_nurse', 'pattern_bikini', 'pattern_sport', 'dragon_rod_blueprint', 'harpoon_gun'];
    if (crypto.randomInt(100) < 90) {
      let item = loot[crypto.randomInt(loot.length)];
      const voyage = db.prepare('SELECT return_at, mermaid_crew_ids FROM mermaid_expedition WHERE player_id = ?').get(req.playerId);
      const away = voyage.return_at === null ? [] : JSON.parse(voyage.mermaid_crew_ids);
      const galaxy = db.prepare("SELECT offspring_id FROM mermaid_offspring WHERE player_id = ? AND variant = 'galaxy' AND ritual_ms = 0").all(req.playerId).some((row) => !away.includes(row.offspring_id));
      if (!item.startsWith('pattern_') && galaxy && crypto.randomInt(100) < 20) {
        const patterns = ['pattern_nurse', 'pattern_bikini', 'pattern_sport'];
        item = patterns[crypto.randomInt(patterns.length)];
      }
      rewards[item] = 1;
    }
    Object.entries(rewards).forEach(([item, qty]) => addItem(req.playerId, item, qty));
    const ambush = crypto.randomInt(100) < 50;
    if (ambush) {
      const player = db.prepare('SELECT created_at FROM players WHERE player_id = ?').get(req.playerId);
      const day = Math.floor(Math.max(0, now - player.created_at) / 3600000) + 1;
      const hp = 80 + day * 15;
      db.prepare("UPDATE island_combat SET active = 1, kind = 'mimic', archetype = 0, hp = ?, max_hp = ?, enemy_timer = 1.6, hero_timer = 1.4, mermaid_timer = 1, turret_timer = 0.8, enemy_angle = 0.6 WHERE player_id = ?").run(hp, hp, req.playerId);
    }
    db.prepare('UPDATE sea_encounter SET kind = NULL WHERE player_id = ?').run(req.playerId);
    return { type: 'claimDarkbox', rewards, ambush };
  });
});

app.post('/api/game/claim-bottle', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    const encounter = db.prepare('SELECT * FROM sea_encounter WHERE player_id = ?').get(req.playerId);
    if (encounter.kind !== 'bottle') throw new Error('BOTTLE_NOT_AVAILABLE');
    const roll = crypto.randomInt(100);
    let rewards = {};
    let buffUntil = encounter.treasure_buff_until;
    if (roll < 40) buffUntil = now + 60000;
    else if (roll < 75) rewards = { blueprint: 1, tile_blacksoil: 1 };
    else rewards = { fish: 6, water: 6 };
    Object.entries(rewards).forEach(([item, qty]) => addItem(req.playerId, item, qty));
    db.prepare('UPDATE sea_encounter SET kind = NULL, treasure_buff_until = ? WHERE player_id = ?').run(buffUntil, req.playerId);
    return { type: 'claimBottle', rewards, buffUntil };
  });
});

app.post('/api/game/open-chest', authenticate, (req, res) => {
  const { chest, useCrit = false } = req.body || {};
  const tiers = ['box_wood', 'box_iron', 'box_copper', 'box_gold', 'box_abyss', 'box_temple'];
  if (!tiers.includes(chest) || typeof useCrit !== 'boolean') return res.status(400).json({ error: 'INVALID_CHEST' });
  if (useCrit && chest === 'box_temple') return res.status(400).json({ error: 'MAX_CHEST_QUALITY' });
  executeCommand(req, res, (now) => {
    const bonus = db.prepare('SELECT dao_boost_from, dao_boost_until FROM family_state WHERE player_id = ?').get(req.playerId);
    const daoBonus = bonus.dao_boost_from <= now && bonus.dao_boost_until > now ? 1.25 : 1;
    addItem(req.playerId, chest, -1);
    if (useCrit) consumeCrit(req.playerId);
    const index = Math.min(tiers.length - 1, tiers.indexOf(chest) + (useCrit ? (crypto.randomInt(100) < 35 ? 2 : 1) : 0));
    const rewards = [
      { wood: 5, scrap: 2, water: 2, stone: 2, rope: 1, bait_basic: 1, vegetable_seed: 1, tile_driftwood: 1 },
      { scrap: 5, water: 4, iron_ingot: 1, wood_bow: 1 },
      { scrap: 6, pearl: 1, blueprint: 1, mermaid_essence_basic: 1 },
      { blueprint: 1, pearl: 2, spring: 1, tile_coral: 1, mermaid_essence_epic: 2 },
      { pearl: 3, spring: 2, blueprint: 2, tile_springwell: 1, mermaid_essence_gold: 2, sea_silk: 1 },
      { pearl: 5, blueprint: 3, spring: 3, tile_altar: 1, mermaid_essence_gold: 3, dragon_relic: 1, sea_silk: 2 }
    ][index];
    const voyage = db.prepare('SELECT return_at, mermaid_crew_ids FROM mermaid_expedition WHERE player_id = ?').get(req.playerId);
    const away = voyage.return_at === null ? [] : JSON.parse(voyage.mermaid_crew_ids);
    const galaxy = db.prepare("SELECT offspring_id FROM mermaid_offspring WHERE player_id = ? AND variant = 'galaxy' AND ritual_ms = 0").all(req.playerId).some((row) => !away.includes(row.offspring_id));
    if (index >= 3 && crypto.randomInt(100) < (galaxy ? 30 : 25) * daoBonus) rewards.art_manual = 1;
    if (index >= 3 && crypto.randomInt(100) < (galaxy ? 42 : 35) * daoBonus) rewards.turret_blueprint = 1;
    if (index >= 3 && crypto.randomInt(100) < (galaxy ? 42 : 35) * daoBonus) rewards.forge_blueprint = 1;
    if (index >= 1 && crypto.randomInt(100) < 20 * daoBonus) rewards.heater_blueprint = 1;
    if (index >= 1 && crypto.randomInt(100) < 35 * daoBonus) rewards.farm_blueprint = 1;
    if (index >= 3 && crypto.randomInt(100) < 25 * daoBonus) rewards.fruit_seed = 1;
    if (index >= 3 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_nurse = 1;
    if (index >= 4 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_rabbit = 1;
    if (index >= 4 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_silk = 1;
    if (index >= 4 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_secretary = 1;
    if (index >= 4 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_qipao = 1;
    if (index >= 4 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_champagne = 1;
    if (index >= 3 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_tennis = 1;
    if (index >= 4 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_wedding = 1;
    if (index >= 4 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_groom = 1;
    if (index >= 3 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_hawaiian = 1;
    if (index >= 3 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_sport = 1;
    if (index >= 3 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_techwear = 1;
    if (index >= 4 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_pirate = 1;
    if (index >= 4 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_firefly = 1;
    if (index >= 4 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_dancer = 1;
    if (index >= 4 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_swan = 1;
    if (index >= 4 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_fox = 1;
    if (index >= 4 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_tide = 1;
    if (index >= 4 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_robe = 1;
    if (index >= 4 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_nightrobe = 1;
    if (index >= 4 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_dao = 1;
    if (index >= 4 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_captain = 1;
    if (index >= 3 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_onsen = 1;
    if (index >= 3 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_denim = 1;
    if (index >= 3 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_bikini = 1;
    if (index >= 3 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_shirt = 1;
    if (index >= 3 && crypto.randomInt(100) < (galaxy ? 24 : 20) * daoBonus) rewards.pattern_warrior = 1;
    if (index === 5 && crypto.randomInt(100) < (galaxy ? 60 : 50) * daoBonus) rewards.artifact_blueprint = 1;
    if (index === 4 && crypto.randomInt(100) < (galaxy ? 30 : 25) * daoBonus) rewards.mermaid_contract = 1;
    if (index === 4 && crypto.randomInt(100) < (galaxy ? 30 : 25) * daoBonus) rewards.dragon_rod_blueprint = 1;
    if (index === 0 && crypto.randomInt(10000) < 2500 * daoBonus) rewards.tile_soil = 1;
    if (index === 1) {
      rewards[crypto.randomInt(2) === 0 ? 'tile_soil' : 'tile_sand'] = 1;
      if (crypto.randomInt(10000) < 4500 * daoBonus) rewards.blueprint = 1;
    }
    if (index === 2) {
      rewards[crypto.randomInt(2) === 0 ? 'tile_blacksoil' : 'tile_volcano'] = 1;
      if (crypto.randomInt(10000) < 2500 * daoBonus) rewards.egg_pet_basic = 1;
      if (crypto.randomInt(10000) < 2500 * daoBonus) rewards.herb_seed = 1;
      if (crypto.randomInt(10000) < 5000 * daoBonus) rewards.steel_rebar = 1;
      if (crypto.randomInt(10000) < 2500 * daoBonus) rewards.outfit_fisher = 1;
      if (crypto.randomInt(10000) < 2500 * daoBonus) rewards.art_fragment = 1;
      if (crypto.randomInt(10000) < 2000 * daoBonus) rewards.fine_rod = 1;
    }
    if (index === 4 && useCrit && crypto.randomInt(10000) < 2500 * daoBonus) rewards.dragon_relic = 1;
    Object.entries(rewards).forEach(([item, qty]) => addItem(req.playerId, item, qty));
    return { type: 'openChest', chest, resultTier: tiers[index], rewards, usedCrit: useCrit };
  });
});

app.post('/api/game/automation', authenticate, (req, res) => {
  const { autoFish, autoWater } = req.body || {};
  if (typeof autoFish !== 'boolean' || typeof autoWater !== 'boolean') return res.status(400).json({ error: 'INVALID_AUTOMATION' });
  executeCommand(req, res, () => {
    db.prepare('UPDATE player_progress SET auto_fish = ?, auto_water = ? WHERE player_id = ?')
      .run(Number(autoFish), Number(autoWater), req.playerId);
    return { type: 'automation', autoFish, autoWater };
  });
});

app.post('/api/game/upgrade', authenticate, (req, res) => {
  const { target } = req.body || {};
  if (!['rod', 'purifier', 'speed', 'capacity', 'depth'].includes(target)) return res.status(400).json({ error: 'INVALID_UPGRADE' });
  executeCommand(req, res, (now) => {
    const progress = db.prepare('SELECT * FROM player_progress WHERE player_id = ?').get(req.playerId);
    const upgrade = upgradeCatalog(req.playerId, now)[target];
    if (['speed', 'capacity', 'depth'].includes(target) && !progress.mermaid_unlocked) throw new Error('MERMAID_LOCKED');
    if (target === 'depth' && db.prepare('SELECT mermaid_stage FROM players WHERE player_id = ?').get(req.playerId).mermaid_stage >= 3) throw new Error('UPGRADE_MAX_LEVEL');
    if (upgrade.level >= upgrade.max) throw new Error('UPGRADE_MAX_LEVEL');
    const cost = upgrade.cost;
    Object.entries(cost).forEach(([item, qty]) => addItem(req.playerId, item, -qty));
    db.prepare(`UPDATE player_progress SET ${upgrade.column} = ? WHERE player_id = ?`).run(upgrade.level + 1, req.playerId);
    return { type: 'upgrade', target, level: upgrade.level + 1, cost };
  });
});

function heroArtCost(art, hero, waterFactor) {
  const level = hero[`${art}_level`];
  return art === 'body' ? { fish: 2 + level, water: (1 + level) * waterFactor } : art === 'breath' ? { water: (3 + level * 2) * waterFactor, pearl: level } : { pearl: level, spring: level };
}

app.post('/api/game/upgrade-equipment', authenticate, (req, res) => {
  const { equipment } = req.body || {};
  if (!['rod', 'cloak'].includes(equipment)) return res.status(400).json({ error: 'INVALID_EQUIPMENT' });
  executeCommand(req, res, (now) => {
    const hero = db.prepare('SELECT * FROM hero_arts WHERE player_id = ?').get(req.playerId);
    const column = equipment === 'rod' ? 'rod_tier' : 'cloak_level';
    const level = hero[column];
    if ((equipment === 'rod' && level >= 4) || (equipment === 'cloak' && level >= 3)) throw new Error('EQUIPMENT_MAX_LEVEL');
    if (equipment === 'rod') {
      const workbench = db.prepare("SELECT MAX(level) AS level FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId).level || 0;
      if (workbench < (level >= 2 ? 3 : 1)) throw new Error(level >= 2 ? 'ADVANCED_WORKBENCH_REQUIRED' : 'WORKBENCH_REQUIRED');
    }
    if (equipment === 'cloak' && db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(req.playerId).manan_outfit !== 'cloak' && !(db.prepare("SELECT qty FROM inventory WHERE player_id = ? AND item_key = 'outfit_cloak'").get(req.playerId)?.qty > 0)) throw new Error('CLOAK_REQUIRED');
    const multiplier = buildingMultiplier(req.playerId);
    const baseCost = equipment === 'rod' ? rodTiers[level].cost : { wood: Math.ceil((6 + level * 5) * multiplier), scrap: Math.ceil((4 + level * 3) * multiplier) };
    const cost = Object.fromEntries(Object.entries(baseCost).map(([item, qty]) => [item, qty * (item === 'water' ? waterMultiplier(req.playerId, now) : 1)]));
    for (const [item, qty] of Object.entries(cost)) addItem(req.playerId, item, -qty);
    db.prepare(`UPDATE hero_arts SET ${column} = ? WHERE player_id = ?`).run(level + 1, req.playerId);
    return { type: 'upgradeEquipment', equipment, level: level + 1, cost };
  });
});

app.post('/api/game/equip-fine-rod', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    const hero = db.prepare('SELECT rod_tier FROM hero_arts WHERE player_id = ?').get(req.playerId);
    if (hero.rod_tier >= 1) throw new Error('EQUIPMENT_MAX_LEVEL');
    addItem(req.playerId, 'fine_rod', -1);
    db.prepare('UPDATE hero_arts SET rod_tier = 1 WHERE player_id = ?').run(req.playerId);
    return { type: 'equipFineRod', level: 1 };
  });
});

app.post('/api/game/crit-rod', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    const level = db.prepare('SELECT rod_tier FROM hero_arts WHERE player_id = ?').get(req.playerId).rod_tier;
    if (level >= rodTiers.length - 1) throw new Error('EQUIPMENT_MAX_LEVEL');
    consumeCrit(req.playerId);
    const next = crypto.randomInt(10) === 0 ? rodTiers.length - 1 : Math.min(rodTiers.length - 1, level + 2);
    db.prepare('UPDATE hero_arts SET rod_tier = ? WHERE player_id = ?').run(next, req.playerId);
    return { type: 'critRod', level: next, name: rodTiers[next].name };
  });
});

app.post('/api/game/upgrade-art', authenticate, (req, res) => {
  const { art } = req.body || {};
  if (!['body', 'breath', 'sense'].includes(art)) return res.status(400).json({ error: 'INVALID_ART' });
  executeCommand(req, res, (now) => {
    const hero = db.prepare('SELECT * FROM hero_arts WHERE player_id = ?').get(req.playerId);
    const column = `${art}_level`;
    const level = hero[column];
    if (art === 'breath' && level >= 8) throw new Error('UPGRADE_MAX_LEVEL');
    const cost = heroArtCost(art, hero, waterMultiplier(req.playerId, now));
    for (const [item, qty] of Object.entries(cost)) addItem(req.playerId, item, -qty);
    db.prepare(`UPDATE hero_arts SET ${column} = ? WHERE player_id = ?`).run(level + 1, req.playerId);
    return { type: 'upgradeArt', art, level: level + 1, cost };
  });
});

app.post('/api/game/study-art-fragment', authenticate, (req, res) => {
  const { art, item = 'art_fragment' } = req.body || {};
  if (!['body', 'breath', 'sense'].includes(art) || !['art_fragment', 'art_manual'].includes(item)) return res.status(400).json({ error: 'INVALID_ART' });
  executeCommand(req, res, () => {
    const column = `${art}_level`;
    const level = db.prepare(`SELECT ${column} AS level FROM hero_arts WHERE player_id = ?`).get(req.playerId).level;
    if (art === 'breath' && level >= 8) throw new Error('UPGRADE_MAX_LEVEL');
    addItem(req.playerId, item, -1);
    const next = level + (item === 'art_manual' ? 2 : 1);
    const result = art === 'breath' ? Math.min(8, next) : next;
    db.prepare(`UPDATE hero_arts SET ${column} = ? WHERE player_id = ?`).run(result, req.playerId);
    return { type: 'studyArtFragment', art, level: result };
  });
});

app.post('/api/game/crit-art', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    consumeCrit(req.playerId);
    const hero = db.prepare('SELECT * FROM hero_arts WHERE player_id = ?').get(req.playerId);
    const available = ['body', 'breath', 'sense'].filter((art) => art !== 'breath' || hero.breath_level < 8);
    const unfinished = available.filter((art) => hero[`${art}_level`] < (art === 'breath' ? 8 : 11));
    const choices = unfinished.length ? unfinished : available;
    const art = choices[crypto.randomInt(choices.length)];
    const column = `${art}_level`;
    const thresholds = art === 'breath' ? [1, 2, 3, 4, 6, 8] : [1, 3, 5, 7, 9, 11];
    const next = thresholds.find((threshold) => threshold > hero[column]) || hero[column];
    const level = art === 'breath' ? Math.min(8, Math.max(hero[column] + 2, next)) : Math.max(hero[column] + 2, next);
    db.prepare(`UPDATE hero_arts SET ${column} = ? WHERE player_id = ?`).run(level, req.playerId);
    return { type: 'critArt', art, level };
  });
});

app.post('/api/game/use-relic-radio', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    const encounter = db.prepare('SELECT kind, timer FROM sea_encounter WHERE player_id = ?').get(req.playerId);
    if (encounter.kind) throw new Error('ENCOUNTER_ALREADY_ACTIVE');
    addItem(req.playerId, 'relic_radio', -1);
    db.prepare('UPDATE sea_encounter SET timer = MAX(0, timer - 30) WHERE player_id = ?').run(req.playerId);
    return { type: 'useRelicRadio' };
  });
});

app.post('/api/game/beach-play', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    requireMermaidHome(req.playerId);
    const progress = db.prepare('SELECT mermaid_unlocked FROM player_progress WHERE player_id = ?').get(req.playerId);
    const player = db.prepare('SELECT created_at FROM players WHERE player_id = ?').get(req.playerId);
    const family = db.prepare('SELECT jiangling_outfit, pregnant_at, postpartum_until FROM family_state WHERE player_id = ?').get(req.playerId);
    const mermaid = db.prepare('SELECT beach_play_at, dragon_ritual_ms FROM mermaid_state WHERE player_id = ?').get(req.playerId);
    const joined = db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage === 5;
    const away = db.prepare('SELECT return_at FROM mermaid_expedition WHERE player_id = ?').get(req.playerId).return_at !== null;
    const sand = db.prepare("SELECT 1 FROM island_tiles WHERE player_id = ? AND tile_type = 'sand'").get(req.playerId);
    if (!progress.mermaid_unlocked || away || mermaid.dragon_ritual_ms > 0 || !joined || family.jiangling_outfit !== 'bikini' || family.postpartum_until > now || (family.pregnant_at !== null && now - family.pregnant_at >= 180 * 60000) || (now - player.created_at) % 3600000 >= 35 * 60000 || !sand || now < mermaid.beach_play_at + 300000) throw new Error('BEACH_PLAY_UNAVAILABLE');
    db.prepare('UPDATE mermaid_state SET mood = MIN(?, mood + 26), coral_boost = 1, beach_play_at = ? WHERE player_id = ?').run(mermaidMoodCap(req.playerId), now, req.playerId);
    return { type: 'beachPlay' };
  });
});

app.post('/api/game/feed-mermaid', authenticate, (req, res) => {
  const { item, useCrit = false } = req.body || {};
  if (typeof useCrit !== 'boolean' || !['fish', 'spring', 'mermaid_potion'].includes(item)) return res.status(400).json({ error: 'INVALID_FEED' });
  executeCommand(req, res, (now) => {
    const bonus = db.prepare('SELECT dao_boost_from, dao_boost_until FROM family_state WHERE player_id = ?').get(req.playerId);
    const daoBonus = bonus.dao_boost_from <= now && bonus.dao_boost_until > now ? 1.25 : 1;
    requireMermaidHome(req.playerId);
    const progress = db.prepare('SELECT mermaid_unlocked FROM player_progress WHERE player_id = ?').get(req.playerId);
    const player = db.prepare('SELECT mermaid_stage FROM players WHERE player_id = ?').get(req.playerId);
    const mermaid = db.prepare('SELECT experience, mood, dragon_ritual_ms FROM mermaid_state WHERE player_id = ?').get(req.playerId);
    const expedition = db.prepare('SELECT * FROM mermaid_expedition WHERE player_id = ?').get(req.playerId);
    if (!progress.mermaid_unlocked) throw new Error('MERMAID_LOCKED');
    if (expedition.return_at !== null) throw new Error('EXPEDITION_IN_PROGRESS');
    if (mermaid.dragon_ritual_ms > 0) throw new Error('RITUAL_IN_PROGRESS');
    const moodCap = mermaidMoodCap(req.playerId);
    if (player.mermaid_stage >= 3 && expedition.stamina >= 100 && mermaid.mood >= moodCap) throw new Error('MERMAID_MAX_STAGE');
    addItem(req.playerId, item, -1);
    if (useCrit) consumeCrit(req.playerId);
    const multiplier = useCrit ? rollQuantityCrit() : 1;
    const stage = player.mermaid_stage;
    const thresholds = [55, 130, 240];
    const family = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId);
    const joined = db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage === 5;
    const coralCare = joined && family.jiangling_outfit === 'coral';
    const careMultiplier = (coralCare ? 1.3 : 1) * multiplier;
    const experience = stage < 3 ? Math.min(thresholds[stage], mermaid.experience + (item === 'fish' ? 15 : item === 'spring' ? 50 : 100) * careMultiplier) : mermaid.experience;
    db.prepare('UPDATE mermaid_state SET experience = ?, mood = MIN(?, mood + ?), coral_boost = MAX(coral_boost, ?) WHERE player_id = ?').run(experience, moodCap, (item === 'fish' ? 20 : 40) * careMultiplier, coralCare ? 1 : 0, req.playerId);
    db.prepare('UPDATE mermaid_expedition SET stamina = ? WHERE player_id = ?')
      .run(Math.min(100, expedition.stamina + (item === 'fish' ? 20 : 40) * careMultiplier), req.playerId);
    const companionUnlocked = useCrit && tryCritCompanion(req.playerId);
    const radio = useCrit && crypto.randomInt(10000) < 1000 * daoBonus;
    if (radio) addItem(req.playerId, 'relic_radio', 1);
    const lantern = useCrit && crypto.randomInt(10000) < 500 * daoBonus;
    if (lantern) addItem(req.playerId, 'coral_lantern_kit', 1);
    return { type: 'feedMermaid', item, experience, stage, multiplier, companionUnlocked, radio, lantern, evolved: false };
  });
});

app.post('/api/game/evolve-mermaid', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    requireMermaidHome(req.playerId);
    const progress = db.prepare('SELECT mermaid_unlocked FROM player_progress WHERE player_id = ?').get(req.playerId);
    const player = db.prepare('SELECT mermaid_stage FROM players WHERE player_id = ?').get(req.playerId);
    const mermaid = db.prepare('SELECT * FROM mermaid_state WHERE player_id = ?').get(req.playerId);
    const expedition = db.prepare('SELECT return_at FROM mermaid_expedition WHERE player_id = ?').get(req.playerId);
    const stage = player.mermaid_stage;
    if (!progress.mermaid_unlocked || stage >= 2 || mermaid.experience < [55, 130][stage]) throw new Error('EVOLUTION_NOT_READY');
    if (expedition.return_at !== null) throw new Error('EXPEDITION_IN_PROGRESS');
    if (stage === 0) {
      if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'pool' AND status = 'placed'").get(req.playerId)) throw new Error('POOL_REQUIRED');
      addItem(req.playerId, 'fish', -30);
      addItem(req.playerId, 'mermaid_essence_basic', -5);
      addItem(req.playerId, 'water', -10 * waterMultiplier(req.playerId, now));
    } else {
      addItem(req.playerId, 'mermaid_essence_epic', -20);
      addItem(req.playerId, 'spring', -10);
      addItem(req.playerId, 'pearl', -8);
    }
    db.prepare('UPDATE players SET mermaid_stage = ? WHERE player_id = ?').run(stage + 1, req.playerId);
    db.prepare('UPDATE mermaid_state SET experience = 0 WHERE player_id = ?').run(req.playerId);
    return { type: 'evolveMermaid', stage: stage + 1 };
  });
});

app.post('/api/game/start-dragon-ritual', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    requireMermaidHome(req.playerId);
    const progress = db.prepare('SELECT mermaid_unlocked FROM player_progress WHERE player_id = ?').get(req.playerId);
    const player = db.prepare('SELECT mermaid_stage FROM players WHERE player_id = ?').get(req.playerId);
    const mermaid = db.prepare('SELECT * FROM mermaid_state WHERE player_id = ?').get(req.playerId);
    const expedition = db.prepare('SELECT return_at FROM mermaid_expedition WHERE player_id = ?').get(req.playerId);
    const buildings = db.prepare("SELECT building_type, level FROM island_buildings WHERE player_id = ? AND status = 'placed'").all(req.playerId);
    if (!progress.mermaid_unlocked || player.mermaid_stage !== 2 || mermaid.experience < 240) throw new Error('RITUAL_NOT_READY');
    if (mermaid.dragon_ritual_ms > 0) throw new Error('RITUAL_IN_PROGRESS');
    if (expedition.return_at !== null) throw new Error('EXPEDITION_IN_PROGRESS');
    if (!buildings.some((building) => building.building_type === 'pool' && building.level >= 3) || !buildings.some((building) => building.building_type === 'spirit_pool')) throw new Error('RITUAL_BUILDINGS_REQUIRED');
    addItem(req.playerId, 'dragon_relic', -1);
    addItem(req.playerId, 'spring', -30);
    addItem(req.playerId, 'mermaid_essence_gold', -20);
    db.prepare('UPDATE mermaid_state SET dragon_ritual_ms = 7200000 WHERE player_id = ?').run(req.playerId);
    return { type: 'startDragonRitual' };
  });
});

app.post('/api/game/mermaid-form', authenticate, (req, res) => {
  const { form } = req.body || {};
  if (!['sea', 'island'].includes(form)) return res.status(400).json({ error: 'INVALID_FORM' });
  executeCommand(req, res, () => {
    requireMermaidHome(req.playerId);
    const progress = db.prepare('SELECT mermaid_unlocked FROM player_progress WHERE player_id = ?').get(req.playerId);
    const player = db.prepare('SELECT mermaid_stage FROM players WHERE player_id = ?').get(req.playerId);
    const expedition = db.prepare('SELECT return_at FROM mermaid_expedition WHERE player_id = ?').get(req.playerId);
    if (!progress.mermaid_unlocked || (form === 'island' && player.mermaid_stage < 3)) throw new Error('FORM_LOCKED');
    if (expedition.return_at !== null) throw new Error('EXPEDITION_IN_PROGRESS');
    db.prepare('UPDATE mermaid_state SET form = ? WHERE player_id = ?').run(form, req.playerId);
    return { type: 'mermaidForm', form };
  });
});

app.post('/api/game/claim-combat-rewards', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    const pending = db.prepare('SELECT item_key, qty FROM combat_reward_pending WHERE player_id = ?').all(req.playerId);
    const claimed = {};
    for (const { item_key: item, qty } of pending) {
      const current = db.prepare('SELECT qty FROM inventory WHERE player_id = ? AND item_key = ?').get(req.playerId, item)?.qty || 0;
      const accepted = Math.max(0, Math.min(qty, Math.floor(inventoryCapacity(req.playerId) - current)));
      if (!accepted) continue;
      addItem(req.playerId, item, accepted);
      claimed[item] = accepted;
      if (accepted === qty) db.prepare('DELETE FROM combat_reward_pending WHERE player_id = ? AND item_key = ?').run(req.playerId, item);
      else db.prepare('UPDATE combat_reward_pending SET qty = qty - ? WHERE player_id = ? AND item_key = ?').run(accepted, req.playerId, item);
    }
    if (!Object.keys(claimed).length) throw new Error('COMBAT_REWARDS_NO_SPACE');
    return { type: 'claimCombatRewards', claimed };
  });
});

app.post('/api/game/claim-expedition-loot', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    const expedition = db.prepare('SELECT pending_loot FROM mermaid_expedition WHERE player_id = ?').get(req.playerId);
    const pending = JSON.parse(expedition.pending_loot);
    const claimed = {};
    for (const [item, qty] of Object.entries(pending)) {
      const current = db.prepare('SELECT qty FROM inventory WHERE player_id = ? AND item_key = ?').get(req.playerId, item)?.qty || 0;
      const accepted = Math.max(0, Math.min(qty, Math.floor(inventoryCapacity(req.playerId) - current)));
      if (accepted) {
        addItem(req.playerId, item, accepted);
        claimed[item] = accepted;
        pending[item] -= accepted;
        if (!pending[item]) delete pending[item];
      }
    }
    if (!Object.keys(claimed).length) throw new Error('EXPEDITION_LOOT_NO_SPACE');
    db.prepare('UPDATE mermaid_expedition SET pending_loot = ? WHERE player_id = ?').run(JSON.stringify(pending), req.playerId);
    return { type: 'claimExpeditionLoot', claimed, remaining: pending };
  });
});

app.post('/api/game/expedition', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    if (db.prepare('SELECT 1 FROM invasion_help_attacks WHERE helper_id = ? AND ended_at IS NULL').get(req.playerId)) throw new Error('HELP_MERMAID_BUSY');
    requireAwake(req.playerId, now);
    const progress = db.prepare('SELECT mermaid_unlocked FROM player_progress WHERE player_id = ?').get(req.playerId);
    const mermaid = db.prepare('SELECT form, dragon_ritual_ms FROM mermaid_state WHERE player_id = ?').get(req.playerId);
    const expedition = db.prepare('SELECT * FROM mermaid_expedition WHERE player_id = ?').get(req.playerId);
    const mist = db.prepare('SELECT * FROM mermaid_mist WHERE player_id = ?').get(req.playerId);
    if (!progress.mermaid_unlocked || mermaid.form !== 'sea' || mermaid.dragon_ritual_ms > 0) throw new Error('EXPEDITION_UNAVAILABLE');
    if (expedition.return_at !== null) throw new Error('EXPEDITION_IN_PROGRESS');
    if (db.prepare('SELECT active FROM island_combat WHERE player_id = ?').get(req.playerId).active) throw new Error('COMBAT_IN_PROGRESS');
    if (mist.cooldown > 0 || mist.remaining <= 0) throw new Error('MIST_ISLAND_UNAVAILABLE');
    if (expedition.stamina < 25) throw new Error('INSUFFICIENT_STAMINA');
    consumeMananStamina(req.playerId, mananActionCost(req.playerId, 2, now));
    addItem(req.playerId, 'water', -4 * waterMultiplier(req.playerId, now));
    if (!db.prepare('SELECT 1 FROM family_children WHERE player_id = ? AND stage = 0').get(req.playerId)) db.prepare('UPDATE mermaid_state SET mood = MAX(0, mood - 20) WHERE player_id = ?').run(req.playerId);
    const lighthouses = db.prepare("SELECT COUNT(*) AS count FROM island_buildings WHERE player_id = ? AND building_type = 'lighthouse' AND status = 'placed'").get(req.playerId).count;
    const crew = db.prepare("SELECT child_id FROM family_children WHERE player_id = ? AND stage >= 3 AND role = 'salvage' ORDER BY child_id").all(req.playerId).map((child) => child.child_id);
    const returnAt = now + Math.ceil(25000 / ((1 + lighthouses * 0.45) * (1 + crew.length * 0.25)));
    db.prepare("UPDATE mermaid_expedition SET stamina = stamina - 25, island_index = ?, return_at = ?, last_report = NULL, last_loot = NULL, target_kind = 'mist', crew_ids = ? WHERE player_id = ?").run(mist.island_index, returnAt, JSON.stringify(crew), req.playerId);
    db.prepare('UPDATE mermaid_mist SET island_index = ?, remaining = 0, cooldown = 60 WHERE player_id = ?').run((mist.island_index + 1) % 3, req.playerId);
    return { type: 'expedition', islandIndex: mist.island_index, returnAt };
  });
});

app.post('/api/game/public-expedition', authenticate, (req, res) => {
  const { island } = req.body || {};
  if (!Number.isInteger(island) || island < 0 || island > 2) return res.status(400).json({ error: 'INVALID_ISLAND' });
  executeCommand(req, res, (now) => {
    if (db.prepare('SELECT 1 FROM invasion_help_attacks WHERE helper_id = ? AND ended_at IS NULL').get(req.playerId)) throw new Error('HELP_MERMAID_BUSY');
    requireAwake(req.playerId, now);
    const ocean = publicOceanAt(now);
    const progress = db.prepare('SELECT mermaid_unlocked FROM player_progress WHERE player_id = ?').get(req.playerId);
    const mermaid = db.prepare('SELECT form, dragon_ritual_ms FROM mermaid_state WHERE player_id = ?').get(req.playerId);
    const expedition = db.prepare('SELECT * FROM mermaid_expedition WHERE player_id = ?').get(req.playerId);
    if (!ocean.open) throw new Error('PUBLIC_OCEAN_CLOSED');
    if (expedition.public_window === ocean.window) throw new Error('PUBLIC_EXPEDITION_ALREADY_SENT');
    if (!progress.mermaid_unlocked || mermaid.form !== 'sea' || mermaid.dragon_ritual_ms > 0) throw new Error('EXPEDITION_UNAVAILABLE');
    if (expedition.return_at !== null) throw new Error('EXPEDITION_IN_PROGRESS');
    if (db.prepare('SELECT active FROM island_combat WHERE player_id = ?').get(req.playerId).active) throw new Error('COMBAT_IN_PROGRESS');
    if (expedition.stamina < 25) throw new Error('INSUFFICIENT_STAMINA');
    consumeMananStamina(req.playerId, mananActionCost(req.playerId, 2, now));
    addItem(req.playerId, 'water', -6 * waterMultiplier(req.playerId, now));
    if (!db.prepare('SELECT 1 FROM family_children WHERE player_id = ? AND stage = 0').get(req.playerId)) db.prepare('UPDATE mermaid_state SET mood = MAX(0, mood - 20) WHERE player_id = ?').run(req.playerId);
    const power = fleetPower(req.playerId);
    const mermaidCrew = db.prepare('SELECT offspring_id FROM mermaid_offspring WHERE player_id = ? AND ritual_ms = 0').all(req.playerId).map((row) => row.offspring_id);
    if (db.prepare('SELECT companion_owned FROM mermaid_breeding WHERE player_id = ?').get(req.playerId).companion_owned) mermaidCrew.unshift(0);
    const crew = db.prepare("SELECT child_id FROM family_children WHERE player_id = ? AND stage >= 3 AND role = 'salvage' ORDER BY child_id").all(req.playerId).map((child) => child.child_id);
    const returnAt = now + Math.ceil(60000 / (1 + crew.length * 0.25));
    db.prepare("UPDATE mermaid_expedition SET stamina = stamina - 25, island_index = ?, return_at = ?, target_kind = 'public', public_window = ?, public_power = ?, public_report = NULL, public_result = NULL, crew_ids = ?, mermaid_crew_ids = ? WHERE player_id = ?")
      .run(island, returnAt, ocean.window, power, JSON.stringify(crew), JSON.stringify(mermaidCrew), req.playerId);
    return { type: 'publicExpedition', island, returnAt, power };
  });
});

app.post('/api/game/recruit-mermaid', authenticate, (req, res) => {
  const { useContract = false } = req.body || {};
  if (typeof useContract !== 'boolean') return res.status(400).json({ error: 'INVALID_CONTRACT' });
  executeCommand(req, res, () => {
    const progress = db.prepare('SELECT mermaid_unlocked FROM player_progress WHERE player_id = ?').get(req.playerId);
    const breeding = db.prepare('SELECT * FROM mermaid_breeding WHERE player_id = ?').get(req.playerId);
    if (!progress.mermaid_unlocked || breeding.companion_owned) throw new Error('COMPANION_UNAVAILABLE');
    if (useContract) addItem(req.playerId, 'mermaid_contract', -1);
    else {
      addItem(req.playerId, 'pearl', -3);
      addItem(req.playerId, 'spring', -1);
    }
    db.prepare('UPDATE mermaid_breeding SET companion_owned = 1 WHERE player_id = ?').run(req.playerId);
    return { type: 'recruitMermaid', useContract };
  });
});

function requireMermaidHome(playerId) {
  if (db.prepare('SELECT 1 FROM invasion_help_attacks WHERE helper_id = ? AND ended_at IS NULL').get(playerId)) throw new Error('HELP_MERMAID_BUSY');
}

function sharedBreedingParent(playerId, parentId, role, at = null, required = true) {
  const assisting = at === null
    ? db.prepare('SELECT 1 FROM invasion_help_attacks WHERE helper_id = ? AND ended_at IS NULL').get(playerId)
    : db.prepare('SELECT 1 FROM invasion_help_attacks WHERE helper_id = ? AND started_at <= ? AND (ended_at IS NULL OR ended_at > ?)').get(playerId, at, at);
  if (parentId === 'main' && assisting) {
    if (required) throw new Error('HELP_MERMAID_BUSY');
    return null;
  }
  const progress = db.prepare('SELECT mermaid_unlocked FROM player_progress WHERE player_id = ?').get(playerId);
  const player = db.prepare('SELECT mermaid_stage FROM players WHERE player_id = ?').get(playerId);
  const breeding = db.prepare('SELECT companion_owned FROM mermaid_breeding WHERE player_id = ?').get(playerId);
  const ritual = db.prepare('SELECT dragon_ritual_ms FROM mermaid_state WHERE player_id = ?').get(playerId).dragon_ritual_ms;
  const expedition = db.prepare('SELECT return_at, mermaid_crew_ids FROM mermaid_expedition WHERE player_id = ?').get(playerId);
  const absent = expedition.return_at === null ? [] : JSON.parse(expedition.mermaid_crew_ids);
  let parent;
  if (parentId === 'main' && progress.mermaid_unlocked && expedition.return_at === null && !ritual) parent = { stage: player.mermaid_stage, roles: ['treasure'] };
  else if (parentId === 'companion' && breeding.companion_owned && !absent.includes(0)) parent = { stage: player.mermaid_stage, roles: ['guard'] };
  else if (/^offspring:[1-9][0-9]*$/.test(parentId)) {
    const row = db.prepare('SELECT stage, roles, ritual_ms FROM mermaid_offspring WHERE player_id = ? AND offspring_id = ?').get(playerId, Number(parentId.slice(10)));
    if (row && !row.ritual_ms && !absent.includes(Number(parentId.slice(10)))) parent = { stage: row.stage, roles: JSON.parse(row.roles) };
  }
  if (!parent || !parent.roles.includes(role)) {
    if (required) throw new Error('SHARED_PARENT_UNAVAILABLE');
    return null;
  }
  return parent;
}

function resolvePendingSharedBreeding(playerId, now) {
  const requests = db.prepare(`SELECT r.*, p.accepted_at, p.accepted_stage, p.accepted_role FROM shared_breeding_requests r
    JOIN shared_breeding_pending p ON p.request_id = r.request_id
    WHERE r.requester_id = ? AND p.status = 'waiting' AND p.accepted_at <= ? ORDER BY p.accepted_at, r.request_id`).all(playerId, now);
  for (const request of requests) {
    const nest = db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'coralNest' AND status = 'placed'").get(playerId);
    const parent = sharedBreedingParent(playerId, request.parent_id, request.role, request.accepted_at, false);
    if (!nest || !parent || parent.stage !== request.accepted_stage) {
      db.prepare("UPDATE shared_breeding_pending SET status = 'failed' WHERE request_id = ?").run(request.request_id);
      continue;
    }
    const item = `egg_shared_${[request.role, request.accepted_role].sort().join('_')}`;
    if (!itemKeys.has(item)) {
      db.prepare("UPDATE shared_breeding_pending SET status = 'failed' WHERE request_id = ?").run(request.request_id);
      continue;
    }
    const receipt = db.prepare('INSERT INTO pending_trade_receipts (player_id, item_key, qty, available_at) VALUES (?, ?, 1, ?)');
    receipt.run(request.requester_id, item, request.accepted_at);
    receipt.run(request.recipient_id, item, request.accepted_at);
    db.prepare('DELETE FROM shared_breeding_requests WHERE request_id = ?').run(request.request_id);
  }
}

function sharedBreedingNest(playerId) {
  if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'coralNest' AND status = 'placed'").get(playerId)) throw new Error('CORAL_NEST_REQUIRED');
}

app.post('/api/game/request-shared-breeding', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    const { playerId, parentId, role } = req.body;
    const friendship = db.prepare('SELECT 1 FROM friendships WHERE accepted = 1 AND ((requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?))').get(req.playerId, playerId, playerId, req.playerId);
    if (!friendship) throw new Error('FRIEND_REQUIRED');
    sharedBreedingNest(req.playerId);
    sharedBreedingParent(req.playerId, parentId, role);
    if (db.prepare('SELECT 1 FROM shared_breeding_requests WHERE requester_id = ? AND recipient_id = ?').get(req.playerId, playerId)) throw new Error('SHARED_REQUEST_PENDING');
    const requestId = crypto.randomUUID();
    db.prepare('INSERT INTO shared_breeding_requests (request_id, requester_id, recipient_id, parent_id, role, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(requestId, req.playerId, playerId, parentId, role, now);
    return { type: 'sharedBreedingRequested' };
  });
});

app.post('/api/game/accept-shared-breeding', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    const request = db.prepare('SELECT * FROM shared_breeding_requests WHERE request_id = ? AND recipient_id = ?').get(req.body.requestId, req.playerId);
    if (!request) throw new Error('SHARED_REQUEST_UNAVAILABLE');
    const friendship = db.prepare('SELECT 1 FROM friendships WHERE accepted = 1 AND ((requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?))').get(req.playerId, request.requester_id, request.requester_id, req.playerId);
    if (!friendship) throw new Error('FRIEND_REQUIRED');
    if (db.prepare('SELECT 1 FROM shared_breeding_pending WHERE request_id = ?').get(request.request_id)) throw new Error('SHARED_REQUEST_PENDING');
    sharedBreedingNest(req.playerId);
    const ownParent = sharedBreedingParent(req.playerId, req.body.parentId, req.body.role);
    const item = `egg_shared_${[request.role, req.body.role].sort().join('_')}`;
    if (!itemKeys.has(item)) throw new Error('SHARED_PARENT_UNAVAILABLE');
    const settlement = settlePlayer(request.requester_id, now);
    if (settlement.awaitingReveal || settlement.waitingForAssist) {
      db.prepare('INSERT INTO shared_breeding_pending (request_id, accepted_at, accepted_stage, accepted_role) VALUES (?, ?, ?, ?)').run(request.request_id, now, ownParent.stage, req.body.role);
      return { type: 'sharedBreedingPending' };
    }
    sharedBreedingNest(request.requester_id);
    const otherParent = sharedBreedingParent(request.requester_id, request.parent_id, request.role);
    if (ownParent.stage !== otherParent.stage) throw new Error('SHARED_STAGE_MISMATCH');
    addItem(req.playerId, item, 1);
    addItem(request.requester_id, item, 1);
    db.prepare('DELETE FROM shared_breeding_requests WHERE request_id = ?').run(request.request_id);
    return { type: 'sharedBreedingAccepted', item };
  });
});

app.post('/api/game/cancel-shared-breeding', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    const result = db.prepare('DELETE FROM shared_breeding_requests WHERE request_id = ? AND (requester_id = ? OR recipient_id = ?)').run(req.body.requestId, req.playerId, req.playerId);
    if (!result.changes) throw new Error('SHARED_REQUEST_UNAVAILABLE');
    return { type: 'sharedBreedingCancelled' };
  });
});

app.post('/api/game/start-mermaid-incubation', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'coralNest' AND status = 'placed'").get(req.playerId)) throw new Error('CORAL_NEST_REQUIRED');
    const breeding = db.prepare('SELECT * FROM mermaid_breeding WHERE player_id = ?').get(req.playerId);
    if (breeding.remaining !== null) throw new Error('INCUBATION_BUSY');
    const item = req.body.item || 'egg_mermaid';
    if (!['egg_mermaid', 'egg_mutation'].includes(item) && (!itemKeys.has(item) || !item.startsWith('egg_shared_'))) throw new Error('INVALID_PEARL');
    const inheritedRoles = ['egg_mermaid', 'egg_mutation'].includes(item) ? [] : [...new Set(item.slice('egg_shared_'.length).split('_'))];
    addItem(req.playerId, item, -1);
    db.prepare("UPDATE mermaid_breeding SET remaining = 60, focus = 'balanced', inherited_roles = ?, incubating_item = ? WHERE player_id = ?").run(JSON.stringify(inheritedRoles), item === 'egg_mutation' ? 'mermaid_mutation' : 'mermaid', req.playerId);
    return { type: 'startMermaidIncubation' };
  });
});

app.post('/api/game/invest-mermaid-incubation', authenticate, (req, res) => {
  const { focus } = req.body || {};
  const costs = { balanced: null, treasure: 'coral_essence', guard: 'volcanic_crystal', spring: 'spring' };
  if (!Object.hasOwn(costs, focus)) return res.status(400).json({ error: 'INVALID_FOCUS' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'coralNest' AND status = 'placed'").get(req.playerId)) throw new Error('CORAL_NEST_REQUIRED');
    const breeding = db.prepare('SELECT * FROM mermaid_breeding WHERE player_id = ?').get(req.playerId);
    if (!['mermaid', 'mermaid_mutation'].includes(breeding.incubating_item) || breeding.remaining === null || breeding.remaining <= 0 || breeding.focus === focus) throw new Error('INCUBATION_UNAVAILABLE');
    if (costs[focus]) addItem(req.playerId, costs[focus], -1);
    db.prepare('UPDATE mermaid_breeding SET focus = ? WHERE player_id = ?').run(focus, req.playerId);
    return { type: 'investMermaidIncubation', focus };
  });
});

app.post('/api/game/hatch-mermaid', authenticate, (req, res) => {
  const { useCrit = false } = req.body || {};
  if (typeof useCrit !== 'boolean') return res.status(400).json({ error: 'INVALID_CRIT' });
  executeCommand(req, res, () => {
    const nest = db.prepare("SELECT * FROM island_buildings WHERE player_id = ? AND building_type = 'coralNest' AND status = 'placed'").get(req.playerId);
    if (!nest) throw new Error('CORAL_NEST_REQUIRED');
    const breeding = db.prepare('SELECT * FROM mermaid_breeding WHERE player_id = ?').get(req.playerId);
    if (!['mermaid', 'mermaid_mutation'].includes(breeding.incubating_item) || breeding.remaining === null || breeding.remaining > 0) throw new Error('INCUBATION_NOT_READY');
    if (useCrit) consumeCrit(req.playerId);
    const springs = new Set(db.prepare("SELECT gx, gz FROM island_tiles WHERE player_id = ? AND tile_type = 'springwell'").all(req.playerId).map((tile) => `${tile.gx},${tile.gz}`));
    const nearSpring = footprint('coralNest', nest.level, nest.gx, nest.gz, !!nest.rotated).cells.some(([gx, gz]) => {
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if ((dx || dz) && springs.has(`${gx + dx},${gz + dz}`)) return true;
      return false;
    });
    const isVariant = breeding.incubating_item === 'mermaid_mutation' || useCrit && crypto.randomInt(100) < (nearSpring ? 88 : 78);
    const variant = isVariant ? (crypto.randomInt(100) < 20 ? 'gold' : 'galaxy') : 'none';
    const roles = JSON.parse(breeding.inherited_roles);
    if (!roles.length) roles.push(breeding.focus === 'balanced' ? ['treasure', 'guard', 'spring'][crypto.randomInt(3)] : breeding.focus);
    if (roles.length < 2 && (variant === 'gold' || (useCrit && crypto.randomInt(100) < 20))) {
      while (roles.length < 2) {
        const choices = ['treasure', 'guard', 'spring'].filter((role) => !roles.includes(role));
        roles.push(choices[crypto.randomInt(choices.length)]);
      }
    }
    const id = db.prepare('INSERT INTO mermaid_offspring (player_id, roles, variant, stage) VALUES (?, ?, ?, 0)')
      .run(req.playerId, JSON.stringify(roles), variant).lastInsertRowid;
    db.prepare("UPDATE mermaid_breeding SET remaining = NULL, focus = 'balanced', inherited_roles = '[]', incubating_item = 'mermaid' WHERE player_id = ?").run(req.playerId);
    return { type: 'hatchMermaid', offspringId: id, roles, variant };
  });
});

app.post('/api/game/feed-offspring', authenticate, (req, res) => {
  const { offspringId, item } = req.body || {};
  if (!Number.isSafeInteger(offspringId) || !['fish', 'spring', 'mermaid_potion'].includes(item)) return res.status(400).json({ error: 'INVALID_OFFSPRING_FEED' });
  executeCommand(req, res, () => {
    const mermaid = db.prepare('SELECT * FROM mermaid_offspring WHERE offspring_id = ? AND player_id = ?').get(offspringId, req.playerId);
    const voyage = db.prepare('SELECT return_at, mermaid_crew_ids FROM mermaid_expedition WHERE player_id = ?').get(req.playerId);
    if (voyage.return_at !== null && JSON.parse(voyage.mermaid_crew_ids).includes(offspringId)) throw new Error('OFFSPRING_ON_EXPEDITION');
    if (!mermaid || mermaid.stage >= 3 || mermaid.ritual_ms > 0) throw new Error('OFFSPRING_FEED_UNAVAILABLE');
    addItem(req.playerId, item, -1);
    const experience = Math.min([55, 130, 240][mermaid.stage], mermaid.experience + ({ fish: 15, spring: 50, mermaid_potion: 100 })[item]);
    db.prepare('UPDATE mermaid_offspring SET experience = ? WHERE offspring_id = ?').run(experience, offspringId);
    return { type: 'feedOffspring', offspringId, experience };
  });
});

app.post('/api/game/evolve-offspring', authenticate, (req, res) => {
  const { offspringId } = req.body || {};
  if (!Number.isSafeInteger(offspringId)) return res.status(400).json({ error: 'INVALID_OFFSPRING' });
  executeCommand(req, res, (now) => {
    const mermaid = db.prepare('SELECT * FROM mermaid_offspring WHERE offspring_id = ? AND player_id = ?').get(offspringId, req.playerId);
    const voyage = db.prepare('SELECT return_at, mermaid_crew_ids FROM mermaid_expedition WHERE player_id = ?').get(req.playerId);
    if (voyage.return_at !== null && JSON.parse(voyage.mermaid_crew_ids).includes(offspringId)) throw new Error('OFFSPRING_ON_EXPEDITION');
    if (!mermaid || mermaid.stage >= 3 || mermaid.ritual_ms > 0 || mermaid.experience < [55, 130, 240][mermaid.stage]) throw new Error('OFFSPRING_EVOLUTION_NOT_READY');
    const pool = db.prepare("SELECT level FROM island_buildings WHERE player_id = ? AND building_type = 'pool' AND status = 'placed'").get(req.playerId);
    if (mermaid.stage === 0) {
      if (!pool) throw new Error('POOL_REQUIRED');
      for (const [item, quantity] of Object.entries({ fish: 30, mermaid_essence_basic: 5, water: 10 * waterMultiplier(req.playerId, now) })) addItem(req.playerId, item, -quantity);
    } else if (mermaid.stage === 1) {
      for (const [item, quantity] of Object.entries({ mermaid_essence_epic: 20, spring: 10, pearl: 8 })) addItem(req.playerId, item, -quantity);
    } else {
      if (!pool || pool.level < 3 || !db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'spirit_pool' AND status = 'placed'").get(req.playerId)) throw new Error('RITUAL_BUILDINGS_REQUIRED');
      for (const [item, quantity] of Object.entries({ dragon_relic: 1, spring: 30, mermaid_essence_gold: 20 })) addItem(req.playerId, item, -quantity);
      db.prepare('UPDATE mermaid_offspring SET ritual_ms = 7200000 WHERE offspring_id = ?').run(offspringId);
      return { type: 'startOffspringRitual', offspringId };
    }
    db.prepare('UPDATE mermaid_offspring SET stage = stage + 1, experience = 0 WHERE offspring_id = ?').run(offspringId);
    return { type: 'evolveOffspring', offspringId, stage: mermaid.stage + 1 };
  });
});

app.post('/api/game/offspring-form', authenticate, (req, res) => {
  const { offspringId } = req.body || {};
  if (!Number.isSafeInteger(offspringId)) return res.status(400).json({ error: 'INVALID_OFFSPRING' });
  executeCommand(req, res, () => {
    const mermaid = db.prepare('SELECT * FROM mermaid_offspring WHERE offspring_id = ? AND player_id = ?').get(offspringId, req.playerId);
    const voyage = db.prepare('SELECT return_at, mermaid_crew_ids FROM mermaid_expedition WHERE player_id = ?').get(req.playerId);
    if (voyage.return_at !== null && JSON.parse(voyage.mermaid_crew_ids).includes(offspringId)) throw new Error('OFFSPRING_ON_EXPEDITION');
    if (!mermaid || mermaid.stage < 3 || mermaid.ritual_ms > 0) throw new Error('FORM_LOCKED');
    const form = mermaid.form === 'sea' ? 'island' : 'sea';
    db.prepare('UPDATE mermaid_offspring SET form = ? WHERE offspring_id = ?').run(form, offspringId);
    return { type: 'offspringForm', offspringId, form };
  });
});

app.post('/api/game/adopt-pet', authenticate, (req, res) => {
  const { species } = req.body || {};
  const costs = { turtle: { fish: 6, water: 4 }, gull: { fish: 5, pearl: 1 }, octo: { scrap: 5, pearl: 1 } };
  if (!Object.hasOwn(costs, species)) return res.status(400).json({ error: 'INVALID_PET' });
  executeCommand(req, res, (now) => {
    const breeding = db.prepare('SELECT remaining, incubating_item FROM mermaid_breeding WHERE player_id = ?').get(req.playerId);
    if (breeding.remaining !== null && breeding.incubating_item === `egg_pet_basic:${species}`) throw new Error('PET_INCUBATING');
    const pet = db.prepare('SELECT * FROM pet_state WHERE player_id = ? AND species = ?').get(req.playerId, species);
    if (pet && pet.owned) throw new Error('PET_ALREADY_OWNED');
    Object.entries(costs[species]).forEach(([item, qty]) => addItem(req.playerId, item, -qty * (item === 'water' ? waterMultiplier(req.playerId, now) : 1)));
    db.prepare(`INSERT INTO pet_state (player_id, species, owned) VALUES (?, ?, 1)
      ON CONFLICT(player_id, species) DO UPDATE SET owned = 1`).run(req.playerId, species);
    return { type: 'adoptPet', species };
  });
});

app.post('/api/game/use-crit-bait', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    addItem(req.playerId, 'crit_bait', -1);
    db.prepare('UPDATE player_progress SET bait_charges = bait_charges + 1 WHERE player_id = ?').run(req.playerId);
    return { type: 'useCritBait' };
  });
});

app.post('/api/game/harpoon', authenticate, (req, res) => {
  const { action } = req.body || {};
  if (!['craft', 'equip', 'bow'].includes(action)) return res.status(400).json({ error: 'INVALID_HARPOON_ACTION' });
  executeCommand(req, res, () => {
    const hero = db.prepare('SELECT * FROM hero_arts WHERE player_id = ?').get(req.playerId);
    if (action === 'craft') {
      if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed' AND level >= 2").get(req.playerId)) throw new Error('ADVANCED_WORKBENCH_REQUIRED');
      addItem(req.playerId, 'iron_plate', -2); addItem(req.playerId, 'steel_rebar', -1); addItem(req.playerId, 'rope', -1); addItem(req.playerId, 'harpoon_gun', 1);
    } else if (action === 'equip') {
      if (hero.weapon === 'harpoon') throw new Error('WEAPON_UNCHANGED');
      if (!hero.harpoon_owned) addItem(req.playerId, 'harpoon_gun', -1);
      db.prepare("UPDATE hero_arts SET weapon = 'harpoon', harpoon_owned = 1 WHERE player_id = ?").run(req.playerId);
    } else {
      if (hero.weapon !== 'harpoon') throw new Error('WEAPON_UNCHANGED');
      db.prepare("UPDATE hero_arts SET weapon = 'bow' WHERE player_id = ?").run(req.playerId);
    }
    return { type: 'harpoon', action };
  });
});

app.post('/api/game/bow', authenticate, (req, res) => {
  const { action } = req.body || {};
  if (!['craft', 'crit', 'equip'].includes(action)) return res.status(400).json({ error: 'INVALID_BOW_ACTION' });
  executeCommand(req, res, () => {
    if (action === 'craft') {
      if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
      addItem(req.playerId, 'wood', -3); addItem(req.playerId, 'rope', -1); addItem(req.playerId, 'wood_bow', 1);
    } else if (action === 'crit') {
      addItem(req.playerId, 'wood_bow', -1); consumeCrit(req.playerId); addItem(req.playerId, 'recurve_bow', 1);
    } else {
      if (db.prepare('SELECT bow_tier FROM hero_arts WHERE player_id = ?').get(req.playerId).bow_tier >= 1) throw new Error('BOW_ALREADY_EQUIPPED');
      addItem(req.playerId, 'recurve_bow', -1);
      db.prepare("UPDATE hero_arts SET bow_tier = 1, weapon = 'bow' WHERE player_id = ?").run(req.playerId);
    }
    return { type: 'bow', action };
  });
});

app.post('/api/game/craft-gift', authenticate, (req, res) => {
  const { item } = req.body || {};
  if (!['pearl_pendant', 'flower_tea'].includes(item)) return res.status(400).json({ error: 'INVALID_RECIPE' });
  executeCommand(req, res, () => {
    const station = item === 'pearl_pendant' ? 'workbench' : 'grill';
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = ? AND status = 'placed'").get(req.playerId, station)) throw new Error('STATION_REQUIRED');
    const cost = item === 'pearl_pendant' ? { pearl: 1, rope: 1 } : { herb: 1, spring: 1 };
    for (const [key, qty] of Object.entries(cost)) addItem(req.playerId, key, -qty);
    addItem(req.playerId, item, 1);
    return { type: 'craftGift', item };
  });
});

app.post('/api/game/craft-anchor', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    if ((inventoryOf(req.playerId).anchor_blueprint || 0) < 1) throw new Error('BLUEPRINT_REQUIRED');
    addItem(req.playerId, 'rope', -1);
    addItem(req.playerId, 'scrap', -2);
    addItem(req.playerId, 'tow_anchor', 1);
    return { type: 'craftAnchor' };
  });
});

app.post('/api/game/forge-ingot', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    addItem(req.playerId, 'iron_ingot', -1);
    addItem(req.playerId, 'iron_plate', 1);
    return { type: 'forgeMaterial', item: 'iron_plate' };
  });
});

app.post('/api/game/make-charcoal', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'grill' AND status = 'placed'").get(req.playerId)) throw new Error('GRILL_REQUIRED');
    addItem(req.playerId, 'wood', -2);
    addItem(req.playerId, 'charcoal', 1);
    return { type: 'makeCharcoal' };
  });
});

app.post('/api/game/forge-ore', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    addItem(req.playerId, 'ore_fragment', -4);
    addItem(req.playerId, 'iron_ingot', 1);
    return { type: 'forgeOre' };
  });
});

app.post('/api/game/forge-material', authenticate, (req, res) => {
  const { item } = req.body || {};
  if (!['iron_plate', 'steel_rebar', 'rain_roof_kit'].includes(item)) return res.status(400).json({ error: 'INVALID_MATERIAL' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [ingredient, qty] of Object.entries(materialPrice(req.playerId, item))) addItem(req.playerId, ingredient, -qty);
    addItem(req.playerId, item, 1);
    return { type: 'forgeMaterial', item };
  });
});

app.post('/api/game/refine-essence', authenticate, (req, res) => {
  const { item } = req.body || {};
  if (!['mermaid_essence_basic', 'mermaid_essence_epic', 'mermaid_essence_gold', 'mermaid_potion', 'crit_bait'].includes(item)) return res.status(400).json({ error: 'INVALID_ESSENCE' });
  executeCommand(req, res, (now) => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'alchemy' AND status = 'placed'").get(req.playerId)) throw new Error('ALCHEMY_REQUIRED');
    for (const [ingredient, qty] of Object.entries(productionPrice(req.playerId, item, now))) addItem(req.playerId, ingredient, -qty);
    addItem(req.playerId, item, 1);
    return { type: 'refineEssence', item };
  });
});

app.post('/api/game/cook-seafood', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    const grill = db.prepare("SELECT level FROM island_buildings WHERE player_id = ? AND building_type = 'grill' AND status = 'placed'").get(req.playerId);
    if (!grill) throw new Error('GRILL_REQUIRED');
    for (const [item, qty] of Object.entries(productionPrice(req.playerId, 'seafood', now))) addItem(req.playerId, item, -qty);
    const family = db.prepare('SELECT jiangling_outfit, pregnant_at, postpartum_until FROM family_state WHERE player_id = ?').get(req.playerId);
    const player = db.prepare('SELECT created_at FROM players WHERE player_id = ?').get(req.playerId);
    const joined = db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage === 5;
    const working = joined && family.postpartum_until <= now && (family.pregnant_at === null || now - family.pregnant_at < 180 * 60000);
    const maid = working && family.jiangling_outfit === 'maid' && (now - player.created_at) % 3600000 < 35 * 60000;
    let premium = 0;
    for (let i = 0; i < (grill.level >= 3 ? 2 : 1); i++) if (crypto.randomInt(100) < (maid ? 10 : 5)) premium++;
    const ordinary = (grill.level >= 3 ? 2 : 1) - premium;
    if (ordinary) addItem(req.playerId, 'seafood', ordinary);
    if (premium) addItem(req.playerId, 'premium_seafood', premium);
    return { type: 'cookSeafood', extra: false, ordinary, premium };
  });
});

app.post('/api/game/cook-family-meal', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    const grill = db.prepare("SELECT level FROM island_buildings WHERE player_id = ? AND building_type = 'grill' AND status = 'placed'").get(req.playerId);
    if (!grill) throw new Error('GRILL_REQUIRED');
    for (const [item, qty] of Object.entries(productionPrice(req.playerId, 'family_meal', now))) addItem(req.playerId, item, -qty);
    const family = db.prepare('SELECT jiangling_outfit, manan_outfit, pregnant_at, postpartum_until, sleep_until FROM family_state WHERE player_id = ?').get(req.playerId);
    const player = db.prepare('SELECT created_at FROM players WHERE player_id = ?').get(req.playerId);
    const joined = db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage === 5;
    const working = joined && family.postpartum_until <= now && (family.pregnant_at === null || now - family.pregnant_at < 180 * 60000);
    const maid = working && family.jiangling_outfit === 'maid' && (now - player.created_at) % 3600000 < 35 * 60000;
    let premium = 0;
    for (let i = 0; i < (grill.level >= 3 ? 2 : 1); i++) if (crypto.randomInt(100) < (maid ? 10 : 5) * (family.manan_outfit === 'chef' && family.sleep_until <= now ? 1.4 : 1)) premium++;
    const ordinary = (grill.level >= 3 ? 2 : 1) - premium;
    if (ordinary) addItem(req.playerId, 'family_meal', ordinary);
    if (premium) addItem(req.playerId, 'premium_family_meal', premium);
    return { type: 'cookFamilyMeal', extra: false, ordinary, premium };
  });
});

app.post('/api/game/craft-polar', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ cloth: 3, herb: 2, scrap: 3 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_polar', 1);
    return { type: 'craftPolar' };
  });
});

app.post('/api/game/craft-chef', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ cloth: 3, scrap: 2 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_chef', 1);
    return { type: 'craftChef' };
  });
});

app.post('/api/game/craft-robe', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_robe: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_robe', 1);
    return { type: 'craftRobe' };
  });
});

app.post('/api/game/equip-robe', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    const current = db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(req.playerId).manan_outfit;
    if ((current === 'robe') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['jacket', 'warrior', 'fisher', 'polar', 'cloak', 'chef', 'captain'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_robe', equip ? -1 : 1);
    if (equip && current === 'dao') addItem(req.playerId, 'outfit_dao', 1);
    if (equip && current === 'nightrobe') addItem(req.playerId, 'outfit_nightrobe', 1);
    if (equip && current === 'techwear') addItem(req.playerId, 'outfit_techwear', 1);
    if (equip && current === 'hawaiian') addItem(req.playerId, 'outfit_hawaiian', 1);
    if (equip && current === 'groom') addItem(req.playerId, 'outfit_groom', 1);
    db.prepare('UPDATE family_state SET manan_outfit = ? WHERE player_id = ?').run(equip ? 'robe' : 'default', req.playerId);
    return { type: 'equipRobe', equip };
  });
});

app.post('/api/game/craft-dao', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_dao: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_dao', 1);
    return { type: 'craftDao' };
  });
});

app.post('/api/game/equip-dao', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    const current = db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(req.playerId).manan_outfit;
    if ((current === 'dao') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && current !== 'default') addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_dao', equip ? -1 : 1);
    db.prepare('UPDATE family_state SET manan_outfit = ? WHERE player_id = ?').run(equip ? 'dao' : 'default', req.playerId);
    return { type: 'equipDao', equip };
  });
});

app.post('/api/game/craft-nightrobe', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_nightrobe: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_nightrobe', 1);
    return { type: 'craftNightrobe' };
  });
});

app.post('/api/game/equip-nightrobe', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    const current = db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(req.playerId).manan_outfit;
    if ((current === 'nightrobe') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && current !== 'default') addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_nightrobe', equip ? -1 : 1);
    db.prepare('UPDATE family_state SET manan_outfit = ? WHERE player_id = ?').run(equip ? 'nightrobe' : 'default', req.playerId);
    return { type: 'equipNightrobe', equip };
  });
});

app.post('/api/game/craft-techwear', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_techwear: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_techwear', 1);
    return { type: 'craftTechwear' };
  });
});

app.post('/api/game/equip-techwear', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    const current = db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(req.playerId).manan_outfit;
    if ((current === 'techwear') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && current !== 'default') addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_techwear', equip ? -1 : 1);
    db.prepare('UPDATE family_state SET manan_outfit = ? WHERE player_id = ?').run(equip ? 'techwear' : 'default', req.playerId);
    return { type: 'equipTechwear', equip };
  });
});

app.post('/api/game/craft-hawaiian', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_hawaiian: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_hawaiian', 1);
    return { type: 'craftHawaiian' };
  });
});

app.post('/api/game/equip-hawaiian', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    const current = db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(req.playerId).manan_outfit;
    if ((current === 'hawaiian') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && current !== 'default') addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_hawaiian', equip ? -1 : 1);
    db.prepare('UPDATE family_state SET manan_outfit = ? WHERE player_id = ?').run(equip ? 'hawaiian' : 'default', req.playerId);
    return { type: 'equipHawaiian', equip };
  });
});

app.post('/api/game/craft-groom', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_groom: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_groom', 1);
    return { type: 'craftGroom' };
  });
});

app.post('/api/game/equip-groom', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, (now) => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    const current = db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(req.playerId).manan_outfit;
    if ((current === 'groom') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && current !== 'default') addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_groom', equip ? -1 : 1);
    db.prepare('UPDATE family_state SET manan_outfit = ? WHERE player_id = ?').run(equip ? 'groom' : 'default', req.playerId);
    if (equip) db.prepare("UPDATE family_state SET celebration_until = ? WHERE player_id = ? AND jiangling_outfit = 'wedding' AND celebration_until <= ?").run(now + 24 * 3600000, req.playerId, now);
    return { type: 'equipGroom', equip };
  });
});

app.post('/api/game/craft-captain', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_captain: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_captain', 1);
    return { type: 'craftCaptain' };
  });
});

app.post('/api/game/equip-captain', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    const current = db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(req.playerId).manan_outfit;
    if ((current === 'captain') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['jacket', 'warrior', 'fisher', 'polar', 'cloak', 'chef', 'robe'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_captain', equip ? -1 : 1);
    if (equip && current === 'dao') addItem(req.playerId, 'outfit_dao', 1);
    if (equip && current === 'nightrobe') addItem(req.playerId, 'outfit_nightrobe', 1);
    if (equip && current === 'techwear') addItem(req.playerId, 'outfit_techwear', 1);
    if (equip && current === 'hawaiian') addItem(req.playerId, 'outfit_hawaiian', 1);
    if (equip && current === 'groom') addItem(req.playerId, 'outfit_groom', 1);
    db.prepare('UPDATE family_state SET manan_outfit = ? WHERE player_id = ?').run(equip ? 'captain' : 'default', req.playerId);
    return { type: 'equipCaptain', equip };
  });
});

app.post('/api/game/equip-chef', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    const current = db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(req.playerId).manan_outfit;
    if ((current === 'chef') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['jacket', 'warrior', 'fisher', 'polar', 'cloak', 'robe', 'captain'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_chef', equip ? -1 : 1);
    if (equip && current === 'dao') addItem(req.playerId, 'outfit_dao', 1);
    if (equip && current === 'nightrobe') addItem(req.playerId, 'outfit_nightrobe', 1);
    if (equip && current === 'techwear') addItem(req.playerId, 'outfit_techwear', 1);
    if (equip && current === 'hawaiian') addItem(req.playerId, 'outfit_hawaiian', 1);
    if (equip && current === 'groom') addItem(req.playerId, 'outfit_groom', 1);
    db.prepare('UPDATE family_state SET manan_outfit = ? WHERE player_id = ?').run(equip ? 'chef' : 'default', req.playerId);
    return { type: 'equipChef', equip };
  });
});

app.post('/api/game/equip-cloak', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    const current = db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(req.playerId).manan_outfit;
    if ((current === 'cloak') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['jacket', 'warrior', 'fisher', 'polar', 'chef', 'robe', 'captain'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_cloak', equip ? -1 : 1);
    if (equip && current === 'dao') addItem(req.playerId, 'outfit_dao', 1);
    if (equip && current === 'nightrobe') addItem(req.playerId, 'outfit_nightrobe', 1);
    if (equip && current === 'techwear') addItem(req.playerId, 'outfit_techwear', 1);
    if (equip && current === 'hawaiian') addItem(req.playerId, 'outfit_hawaiian', 1);
    if (equip && current === 'groom') addItem(req.playerId, 'outfit_groom', 1);
    db.prepare('UPDATE family_state SET manan_outfit = ? WHERE player_id = ?').run(equip ? 'cloak' : 'default', req.playerId);
    return { type: 'equipCloak', equip };
  });
});

app.post('/api/game/craft-cloak', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ cloth: 3, scrap: 4, acid_extract: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_cloak', 1);
    return { type: 'craftCloak' };
  });
});

app.post('/api/game/equip-polar', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    const current = db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(req.playerId).manan_outfit;
    if ((current === 'polar') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['jacket', 'warrior', 'fisher', 'cloak', 'chef', 'robe', 'captain'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_polar', equip ? -1 : 1);
    if (equip && current === 'dao') addItem(req.playerId, 'outfit_dao', 1);
    if (equip && current === 'nightrobe') addItem(req.playerId, 'outfit_nightrobe', 1);
    if (equip && current === 'techwear') addItem(req.playerId, 'outfit_techwear', 1);
    if (equip && current === 'hawaiian') addItem(req.playerId, 'outfit_hawaiian', 1);
    if (equip && current === 'groom') addItem(req.playerId, 'outfit_groom', 1);
    db.prepare('UPDATE family_state SET manan_outfit = ? WHERE player_id = ?').run(equip ? 'polar' : 'default', req.playerId);
    return { type: 'equipPolar', equip };
  });
});

app.post('/api/game/craft-fisher', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ cloth: 2, scrap: 3, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_fisher', 1);
    return { type: 'craftFisher' };
  });
});

app.post('/api/game/equip-fisher', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    const current = db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(req.playerId).manan_outfit;
    if ((current === 'fisher') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['jacket', 'warrior', 'polar', 'cloak', 'chef', 'robe', 'captain'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_fisher', equip ? -1 : 1);
    if (equip && current === 'dao') addItem(req.playerId, 'outfit_dao', 1);
    if (equip && current === 'nightrobe') addItem(req.playerId, 'outfit_nightrobe', 1);
    if (equip && current === 'techwear') addItem(req.playerId, 'outfit_techwear', 1);
    if (equip && current === 'hawaiian') addItem(req.playerId, 'outfit_hawaiian', 1);
    if (equip && current === 'groom') addItem(req.playerId, 'outfit_groom', 1);
    db.prepare('UPDATE family_state SET manan_outfit = ? WHERE player_id = ?').run(equip ? 'fisher' : 'default', req.playerId);
    return { type: 'equipFisher', equip };
  });
});

app.post('/api/game/craft-jacket', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ cloth: 2, scrap: 2 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_jacket', 1);
    return { type: 'craftJacket' };
  });
});

app.post('/api/game/equip-jacket', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    const current = db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(req.playerId).manan_outfit;
    const worn = current === 'jacket';
    if (worn === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && current === 'warrior') addItem(req.playerId, 'outfit_warrior', 1);
    if (equip && current === 'fisher') addItem(req.playerId, 'outfit_fisher', 1);
    if (equip && current === 'polar') addItem(req.playerId, 'outfit_polar', 1);
    if (equip && current === 'cloak') addItem(req.playerId, 'outfit_cloak', 1);
    if (equip && current === 'chef') addItem(req.playerId, 'outfit_chef', 1);
    if (equip && current === 'robe') addItem(req.playerId, 'outfit_robe', 1);
    if (equip && current === 'captain') addItem(req.playerId, 'outfit_captain', 1);
    addItem(req.playerId, 'outfit_jacket', equip ? -1 : 1);
    if (equip && current === 'dao') addItem(req.playerId, 'outfit_dao', 1);
    if (equip && current === 'nightrobe') addItem(req.playerId, 'outfit_nightrobe', 1);
    if (equip && current === 'techwear') addItem(req.playerId, 'outfit_techwear', 1);
    if (equip && current === 'hawaiian') addItem(req.playerId, 'outfit_hawaiian', 1);
    if (equip && current === 'groom') addItem(req.playerId, 'outfit_groom', 1);
    db.prepare('UPDATE family_state SET manan_outfit = ? WHERE player_id = ?').run(equip ? 'jacket' : 'default', req.playerId);
    return { type: 'equipJacket', equip };
  });
});

app.post('/api/game/craft-warrior', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_warrior: 1, cloth: 3, scrap: 4, pearl: 2 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_warrior', 1);
    return { type: 'craftWarrior' };
  });
});

app.post('/api/game/equip-warrior', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    const current = db.prepare('SELECT manan_outfit FROM family_state WHERE player_id = ?').get(req.playerId).manan_outfit;
    const worn = current === 'warrior';
    if (equip && current === 'jacket') addItem(req.playerId, 'outfit_jacket', 1);
    if (equip && current === 'fisher') addItem(req.playerId, 'outfit_fisher', 1);
    if (equip && current === 'polar') addItem(req.playerId, 'outfit_polar', 1);
    if (equip && current === 'cloak') addItem(req.playerId, 'outfit_cloak', 1);
    if (equip && current === 'chef') addItem(req.playerId, 'outfit_chef', 1);
    if (equip && current === 'robe') addItem(req.playerId, 'outfit_robe', 1);
    if (equip && current === 'captain') addItem(req.playerId, 'outfit_captain', 1);
    if (worn === equip) throw new Error('OUTFIT_UNCHANGED');
    addItem(req.playerId, 'outfit_warrior', equip ? -1 : 1);
    if (equip && current === 'dao') addItem(req.playerId, 'outfit_dao', 1);
    if (equip && current === 'nightrobe') addItem(req.playerId, 'outfit_nightrobe', 1);
    if (equip && current === 'techwear') addItem(req.playerId, 'outfit_techwear', 1);
    if (equip && current === 'hawaiian') addItem(req.playerId, 'outfit_hawaiian', 1);
    if (equip && current === 'groom') addItem(req.playerId, 'outfit_groom', 1);
    db.prepare('UPDATE family_state SET manan_outfit = ? WHERE player_id = ?').run(equip ? 'warrior' : 'default', req.playerId);
    return { type: 'equipWarrior', equip };
  });
});

app.post('/api/game/craft-warm-outfit', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ cloth: 3, herb: 2 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_warm', 1);
    return { type: 'craftWarmOutfit' };
  });
});

app.post('/api/game/equip-warm-outfit', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'warm') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['shirt', 'apron', 'coral', 'maid', 'bikini', 'nurse', 'denim', 'onsen', 'secretary', 'silk', 'rabbit', 'qipao', 'champagne', 'tennis', 'pirate', 'firefly', 'tide'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_warm', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'warm' : 'default', req.playerId);
    return { type: 'equipWarmOutfit', equip };
  });
});

app.post('/api/game/craft-maid', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ cloth: 3, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_maid', 1);
    return { type: 'craftMaid' };
  });
});

app.post('/api/game/equip-maid', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'maid') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['warm', 'coral', 'apron', 'shirt', 'bikini', 'nurse', 'denim', 'onsen', 'secretary', 'silk', 'rabbit', 'qipao', 'champagne', 'tennis', 'pirate', 'firefly', 'tide'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_maid', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'maid' : 'default', req.playerId);
    return { type: 'equipMaid', equip };
  });
});

app.post('/api/game/craft-coral-outfit', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ cloth: 2, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_coral', 1);
    return { type: 'craftCoralOutfit' };
  });
});

app.post('/api/game/equip-coral-outfit', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    const worn = current === 'coral';
    if (equip && current === 'warm') addItem(req.playerId, 'outfit_warm', 1);
    if (equip && current === 'maid') addItem(req.playerId, 'outfit_maid', 1);
    if (worn === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && current === 'shirt') addItem(req.playerId, 'outfit_shirt', 1);
    if (equip && current === 'apron') addItem(req.playerId, 'outfit_apron', 1);
    if (equip && current === 'bikini') addItem(req.playerId, 'outfit_bikini', 1);
    if (equip && current === 'nurse') addItem(req.playerId, 'outfit_nurse', 1);
    if (equip && current === 'denim') addItem(req.playerId, 'outfit_denim', 1);
    if (equip && current === 'onsen') addItem(req.playerId, 'outfit_onsen', 1);
    if (equip && current === 'secretary') addItem(req.playerId, 'outfit_secretary', 1);
    if (equip && current === 'silk') addItem(req.playerId, 'outfit_silk', 1);
    if (equip && current === 'rabbit') addItem(req.playerId, 'outfit_rabbit', 1);
    if (equip && current === 'qipao') addItem(req.playerId, 'outfit_qipao', 1);
    if (equip && current === 'champagne') addItem(req.playerId, 'outfit_champagne', 1);
    if (equip && current === 'tennis') addItem(req.playerId, 'outfit_tennis', 1);
    if (equip && current === 'pirate') addItem(req.playerId, 'outfit_pirate', 1);
    if (equip && current === 'firefly') addItem(req.playerId, 'outfit_firefly', 1);
    if (equip && current === 'tide') addItem(req.playerId, 'outfit_tide', 1);
    addItem(req.playerId, 'outfit_coral', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'coral' : 'default', req.playerId);
    return { type: 'equipCoralOutfit', equip };
  });
});

app.post('/api/game/craft-apron', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ cloth: 2, cotton: 2 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_apron', 1);
    return { type: 'craftApron' };
  });
});

app.post('/api/game/equip-apron', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    const worn = current === 'apron';
    if (equip && current === 'warm') addItem(req.playerId, 'outfit_warm', 1);
    if (equip && current === 'maid') addItem(req.playerId, 'outfit_maid', 1);
    if (worn === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && current === 'shirt') addItem(req.playerId, 'outfit_shirt', 1);
    if (equip && current === 'coral') addItem(req.playerId, 'outfit_coral', 1);
    if (equip && current === 'bikini') addItem(req.playerId, 'outfit_bikini', 1);
    if (equip && current === 'nurse') addItem(req.playerId, 'outfit_nurse', 1);
    if (equip && current === 'denim') addItem(req.playerId, 'outfit_denim', 1);
    if (equip && current === 'onsen') addItem(req.playerId, 'outfit_onsen', 1);
    if (equip && current === 'secretary') addItem(req.playerId, 'outfit_secretary', 1);
    if (equip && current === 'silk') addItem(req.playerId, 'outfit_silk', 1);
    if (equip && current === 'rabbit') addItem(req.playerId, 'outfit_rabbit', 1);
    if (equip && current === 'qipao') addItem(req.playerId, 'outfit_qipao', 1);
    if (equip && current === 'champagne') addItem(req.playerId, 'outfit_champagne', 1);
    if (equip && current === 'tennis') addItem(req.playerId, 'outfit_tennis', 1);
    if (equip && current === 'pirate') addItem(req.playerId, 'outfit_pirate', 1);
    if (equip && current === 'firefly') addItem(req.playerId, 'outfit_firefly', 1);
    if (equip && current === 'tide') addItem(req.playerId, 'outfit_tide', 1);
    addItem(req.playerId, 'outfit_apron', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'apron' : 'default', req.playerId);
    return { type: 'equipApron', equip };
  });
});

app.post('/api/game/craft-nurse', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_nurse: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_nurse', 1);
    return { type: 'craftNurse' };
  });
});

app.post('/api/game/equip-nurse', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'nurse') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['warm', 'coral', 'apron', 'shirt', 'maid', 'bikini', 'denim', 'onsen', 'secretary', 'silk', 'rabbit', 'qipao', 'champagne', 'tennis', 'pirate', 'firefly', 'tide'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_nurse', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'nurse' : 'default', req.playerId);
    return { type: 'equipNurse', equip };
  });
});

app.post('/api/game/craft-rabbit', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_rabbit: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_rabbit', 1);
    return { type: 'craftRabbit' };
  });
});

app.post('/api/game/equip-rabbit', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'rabbit') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['warm', 'coral', 'apron', 'shirt', 'maid', 'bikini', 'nurse', 'denim', 'onsen', 'secretary', 'silk', 'qipao', 'champagne', 'tennis', 'pirate', 'firefly', 'tide'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_rabbit', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'rabbit' : 'default', req.playerId);
    return { type: 'equipRabbit', equip };
  });
});

app.post('/api/game/craft-silk', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_silk: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_silk', 1);
    return { type: 'craftSilk' };
  });
});

app.post('/api/game/equip-silk', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'silk') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['warm', 'coral', 'apron', 'shirt', 'maid', 'bikini', 'nurse', 'denim', 'onsen', 'secretary', 'rabbit', 'qipao', 'champagne', 'tennis', 'pirate', 'firefly', 'tide'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_silk', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'silk' : 'default', req.playerId);
    return { type: 'equipSilk', equip };
  });
});

app.post('/api/game/craft-secretary', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_secretary: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_secretary', 1);
    return { type: 'craftSecretary' };
  });
});

app.post('/api/game/equip-secretary', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'secretary') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['warm', 'coral', 'apron', 'shirt', 'maid', 'bikini', 'nurse', 'denim', 'onsen', 'silk', 'rabbit', 'qipao', 'champagne', 'tennis', 'pirate', 'firefly', 'tide'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_secretary', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'secretary' : 'default', req.playerId);
    return { type: 'equipSecretary', equip };
  });
});

app.post('/api/game/craft-qipao', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_qipao: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_qipao', 1);
    return { type: 'craftQipao' };
  });
});

app.post('/api/game/equip-qipao', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'qipao') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['warm', 'coral', 'apron', 'shirt', 'maid', 'bikini', 'nurse', 'denim', 'onsen', 'secretary', 'silk', 'rabbit', 'champagne', 'tennis', 'pirate', 'firefly', 'tide'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_qipao', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'qipao' : 'default', req.playerId);
    return { type: 'equipQipao', equip };
  });
});

app.post('/api/game/craft-champagne', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_champagne: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_champagne', 1);
    return { type: 'craftChampagne' };
  });
});

app.post('/api/game/equip-champagne', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'champagne') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['warm', 'coral', 'apron', 'shirt', 'maid', 'bikini', 'nurse', 'denim', 'onsen', 'secretary', 'silk', 'rabbit', 'qipao', 'tennis', 'pirate', 'firefly', 'tide'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_champagne', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'champagne' : 'default', req.playerId);
    return { type: 'equipChampagne', equip };
  });
});

app.post('/api/game/craft-tennis', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_tennis: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_tennis', 1);
    return { type: 'craftTennis' };
  });
});

app.post('/api/game/equip-tennis', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'tennis') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['warm', 'coral', 'apron', 'shirt', 'maid', 'bikini', 'nurse', 'denim', 'onsen', 'secretary', 'silk', 'rabbit', 'qipao', 'champagne', 'pirate', 'firefly', 'tide'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_tennis', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'tennis' : 'default', req.playerId);
    return { type: 'equipTennis', equip };
  });
});

app.post('/api/game/craft-pirate', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_pirate: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_pirate', 1);
    return { type: 'craftPirate' };
  });
});

app.post('/api/game/equip-pirate', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'pirate') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['warm', 'coral', 'apron', 'shirt', 'maid', 'bikini', 'nurse', 'denim', 'onsen', 'secretary', 'silk', 'rabbit', 'qipao', 'champagne', 'tennis', 'firefly', 'tide'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_pirate', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'pirate' : 'default', req.playerId);
    return { type: 'equipPirate', equip };
  });
});

app.post('/api/game/craft-firefly', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_firefly: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_firefly', 1);
    return { type: 'craftFirefly' };
  });
});

app.post('/api/game/equip-firefly', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'firefly') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['warm', 'coral', 'apron', 'shirt', 'maid', 'bikini', 'nurse', 'denim', 'onsen', 'secretary', 'silk', 'rabbit', 'qipao', 'champagne', 'tennis', 'pirate', 'tide'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_firefly', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'firefly' : 'default', req.playerId);
    return { type: 'equipFirefly', equip };
  });
});

app.post('/api/game/craft-fox', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_fox: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_fox', 1);
    return { type: 'craftFox' };
  });
});

app.post('/api/game/equip-fox', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'fox') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && current !== 'default') addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_fox', equip ? -1 : 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'fox' : 'default', req.playerId);
    return { type: 'equipFox', equip };
  });
});

app.post('/api/game/craft-swan', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_swan: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_swan', 1);
    return { type: 'craftSwan' };
  });
});

app.post('/api/game/equip-swan', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'swan') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && current !== 'default') addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_swan', equip ? -1 : 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'swan' : 'default', req.playerId);
    return { type: 'equipSwan', equip };
  });
});

app.post('/api/game/craft-dancer', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_dancer: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_dancer', 1);
    return { type: 'craftDancer' };
  });
});

app.post('/api/game/equip-dancer', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'dancer') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && current !== 'default') addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_dancer', equip ? -1 : 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'dancer' : 'default', req.playerId);
    return { type: 'equipDancer', equip };
  });
});

app.post('/api/game/craft-sport', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_sport: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_sport', 1);
    return { type: 'craftSport' };
  });
});

app.post('/api/game/equip-sport', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'sport') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && current !== 'default') addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_sport', equip ? -1 : 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'sport' : 'default', req.playerId);
    return { type: 'equipSport', equip };
  });
});

app.post('/api/game/craft-wedding', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_wedding: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_wedding', 1);
    return { type: 'craftWedding' };
  });
});

app.post('/api/game/equip-wedding', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, (now) => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'wedding') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && current !== 'default') addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_wedding', equip ? -1 : 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'wedding' : 'default', req.playerId);
    if (equip) db.prepare("UPDATE family_state SET celebration_until = ? WHERE player_id = ? AND manan_outfit = 'groom' AND celebration_until <= ?").run(now + 24 * 3600000, req.playerId, now);
    return { type: 'equipWedding', equip };
  });
});

app.post('/api/game/craft-tide', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_tide: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_tide', 1);
    return { type: 'craftTide' };
  });
});

app.post('/api/game/equip-tide', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'tide') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['warm', 'coral', 'apron', 'shirt', 'maid', 'bikini', 'nurse', 'denim', 'onsen', 'secretary', 'silk', 'rabbit', 'qipao', 'champagne', 'tennis', 'pirate', 'firefly'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_tide', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'tide' : 'default', req.playerId);
    return { type: 'equipTide', equip };
  });
});

app.post('/api/game/craft-onsen', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_onsen: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_onsen', 1);
    return { type: 'craftOnsen' };
  });
});

app.post('/api/game/equip-onsen', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'onsen') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['warm', 'coral', 'apron', 'shirt', 'maid', 'bikini', 'nurse', 'denim', 'secretary', 'silk', 'rabbit', 'qipao', 'champagne', 'tennis', 'pirate', 'firefly', 'tide'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_onsen', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'onsen' : 'default', req.playerId);
    return { type: 'equipOnsen', equip };
  });
});

app.post('/api/game/craft-denim', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_denim: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_denim', 1);
    return { type: 'craftDenim' };
  });
});

app.post('/api/game/equip-denim', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'denim') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['warm', 'coral', 'apron', 'shirt', 'maid', 'bikini', 'nurse', 'onsen', 'secretary', 'silk', 'rabbit', 'qipao', 'champagne', 'tennis', 'pirate', 'firefly', 'tide'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_denim', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'denim' : 'default', req.playerId);
    return { type: 'equipDenim', equip };
  });
});

app.post('/api/game/craft-bikini', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_bikini: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_bikini', 1);
    return { type: 'craftBikini' };
  });
});

app.post('/api/game/equip-bikini', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    if ((current === 'bikini') === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && ['warm', 'coral', 'apron', 'shirt', 'maid', 'nurse', 'denim', 'onsen', 'secretary', 'silk', 'rabbit', 'qipao', 'champagne', 'tennis', 'pirate', 'firefly', 'tide'].includes(current)) addItem(req.playerId, `outfit_${current}`, 1);
    addItem(req.playerId, 'outfit_bikini', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'bikini' : 'default', req.playerId);
    return { type: 'equipBikini', equip };
  });
});

app.post('/api/game/craft-shirt', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries({ pattern_shirt: 1, cloth: 2, sea_silk: 1, pearl: 1 })) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'outfit_shirt', 1);
    return { type: 'craftShirt' };
  });
});

app.post('/api/game/equip-shirt', authenticate, (req, res) => {
  const { equip } = req.body || {};
  if (typeof equip !== 'boolean') return res.status(400).json({ error: 'INVALID_OUTFIT' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'shelter' AND status = 'placed'").get(req.playerId)) throw new Error('SHELTER_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    const current = db.prepare('SELECT jiangling_outfit FROM family_state WHERE player_id = ?').get(req.playerId).jiangling_outfit;
    const worn = current === 'shirt';
    if (equip && current === 'warm') addItem(req.playerId, 'outfit_warm', 1);
    if (equip && current === 'maid') addItem(req.playerId, 'outfit_maid', 1);
    if (equip && current === 'apron') addItem(req.playerId, 'outfit_apron', 1);
    if (equip && current === 'coral') addItem(req.playerId, 'outfit_coral', 1);
    if (worn === equip) throw new Error('OUTFIT_UNCHANGED');
    if (equip && current === 'bikini') addItem(req.playerId, 'outfit_bikini', 1);
    if (equip && current === 'nurse') addItem(req.playerId, 'outfit_nurse', 1);
    if (equip && current === 'denim') addItem(req.playerId, 'outfit_denim', 1);
    if (equip && current === 'onsen') addItem(req.playerId, 'outfit_onsen', 1);
    if (equip && current === 'secretary') addItem(req.playerId, 'outfit_secretary', 1);
    if (equip && current === 'silk') addItem(req.playerId, 'outfit_silk', 1);
    if (equip && current === 'rabbit') addItem(req.playerId, 'outfit_rabbit', 1);
    if (equip && current === 'qipao') addItem(req.playerId, 'outfit_qipao', 1);
    if (equip && current === 'champagne') addItem(req.playerId, 'outfit_champagne', 1);
    if (equip && current === 'tennis') addItem(req.playerId, 'outfit_tennis', 1);
    if (equip && current === 'pirate') addItem(req.playerId, 'outfit_pirate', 1);
    if (equip && current === 'firefly') addItem(req.playerId, 'outfit_firefly', 1);
    if (equip && current === 'tide') addItem(req.playerId, 'outfit_tide', 1);
    addItem(req.playerId, 'outfit_shirt', equip ? -1 : 1);
    if (equip && current === 'fox') addItem(req.playerId, 'outfit_fox', 1);
    if (equip && current === 'swan') addItem(req.playerId, 'outfit_swan', 1);
    if (equip && current === 'dancer') addItem(req.playerId, 'outfit_dancer', 1);
    if (equip && current === 'sport') addItem(req.playerId, 'outfit_sport', 1);
    if (equip && current === 'wedding') addItem(req.playerId, 'outfit_wedding', 1);
    db.prepare('UPDATE family_state SET jiangling_outfit = ? WHERE player_id = ?').run(equip ? 'shirt' : 'default', req.playerId);
    return { type: 'equipShirt', equip };
  });
});

app.post('/api/game/craft-learning-item', authenticate, (req, res) => {
  const { item } = req.body || {};
  if (!['learning_book', 'wood_carving', 'mini_rod', 'watering_can', 'shell_chime'].includes(item)) return res.status(400).json({ error: 'INVALID_LEARNING_ITEM' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [key, qty] of Object.entries(productionRecipes[item].cost)) addItem(req.playerId, key, -qty);
    addItem(req.playerId, item, 1);
    return { type: 'craftLearningItem', item };
  });
});

app.post('/api/game/weave-cloth', authenticate, (req, res) => {
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'workbench' AND status = 'placed'").get(req.playerId)) throw new Error('WORKBENCH_REQUIRED');
    for (const [item, qty] of Object.entries(productionRecipes.cloth.cost)) addItem(req.playerId, item, -qty);
    addItem(req.playerId, 'cloth', 1);
    return { type: 'weaveCloth' };
  });
});

app.post('/api/game/cook-fruit-puree', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    const grill = db.prepare("SELECT level FROM island_buildings WHERE player_id = ? AND building_type = 'grill' AND status = 'placed'").get(req.playerId);
    if (!grill) throw new Error('GRILL_REQUIRED');
    for (const [item, qty] of Object.entries(productionPrice(req.playerId, 'fruit_puree', now))) addItem(req.playerId, item, -qty);
    const family = db.prepare('SELECT jiangling_outfit, manan_outfit, pregnant_at, postpartum_until FROM family_state WHERE player_id = ?').get(req.playerId);
    const player = db.prepare('SELECT created_at FROM players WHERE player_id = ?').get(req.playerId);
    const joined = db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage === 5;
    const working = joined && family.postpartum_until <= now && (family.pregnant_at === null || now - family.pregnant_at < 180 * 60000);
    const maid = working && family.jiangling_outfit === 'maid' && (now - player.created_at) % 3600000 < 35 * 60000;
    let premium = 0;
    for (let i = 0; i < (grill.level >= 3 ? 2 : 1); i++) if (crypto.randomInt(100) < (maid ? 10 : 5)) premium++;
    const ordinary = (grill.level >= 3 ? 2 : 1) - premium;
    if (ordinary) addItem(req.playerId, 'fruit_puree', ordinary);
    if (premium) addItem(req.playerId, 'premium_fruit_puree', premium);
    return { type: 'cookFruitPuree', extra: false, ordinary, premium };
  });
});

app.post('/api/game/cook-fish-soup', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    const grill = db.prepare("SELECT level FROM island_buildings WHERE player_id = ? AND building_type = 'grill' AND status = 'placed'").get(req.playerId);
    if (!grill) throw new Error('GRILL_REQUIRED');
    for (const [item, qty] of Object.entries(productionPrice(req.playerId, 'fish_soup', now))) addItem(req.playerId, item, -qty);
    const family = db.prepare('SELECT jiangling_outfit, manan_outfit, pregnant_at, postpartum_until FROM family_state WHERE player_id = ?').get(req.playerId);
    const player = db.prepare('SELECT created_at FROM players WHERE player_id = ?').get(req.playerId);
    const joined = db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage === 5;
    const working = joined && family.postpartum_until <= now && (family.pregnant_at === null || now - family.pregnant_at < 180 * 60000);
    const maid = working && family.jiangling_outfit === 'maid' && (now - player.created_at) % 3600000 < 35 * 60000;
    const extra = joined && family.jiangling_outfit === 'apron' && crypto.randomInt(4) === 0;
    let premium = 0;
    for (let i = 0; i < (grill.level >= 3 ? 2 : 1) + (extra ? 1 : 0); i++) if (crypto.randomInt(100) < (maid ? 10 : 5)) premium++;
    const ordinary = (grill.level >= 3 ? 2 : 1) + (extra ? 1 : 0) - premium;
    if (ordinary) addItem(req.playerId, 'fish_soup', ordinary);
    if (premium) addItem(req.playerId, 'premium_fish_soup', premium);
    return { type: 'cookFishSoup', extra, ordinary, premium };
  });
});

app.post('/api/game/auto-grill', authenticate, (req, res) => {
  const { enabled } = req.body || {};
  if (typeof enabled !== 'boolean') return res.status(400).json({ error: 'INVALID_AUTOMATION' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'grill' AND status = 'placed'").get(req.playerId)) throw new Error('GRILL_REQUIRED');
    if (db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage !== 5) throw new Error('JIANG_LING_NOT_JOINED');
    db.prepare('UPDATE player_progress SET auto_grill = ?, auto_grill_progress = 0 WHERE player_id = ?').run(Number(enabled), req.playerId);
    return { type: 'autoGrill', enabled };
  });
});

app.post('/api/game/cook-wish', authenticate, (req, res) => {
  const { item } = req.body || {};
  if (!['sweet_vegetable', 'grilled_silverfish'].includes(item)) return res.status(400).json({ error: 'INVALID_RECIPE' });
  executeCommand(req, res, (now) => {
    const grill = db.prepare("SELECT level FROM island_buildings WHERE player_id = ? AND building_type = 'grill' AND status = 'placed'").get(req.playerId);
    if (!grill) throw new Error('GRILL_REQUIRED');
    addItem(req.playerId, item === 'sweet_vegetable' ? 'vegetable' : 'fish', -2);
    addItem(req.playerId, 'water', -waterMultiplier(req.playerId, now));
    const family = db.prepare('SELECT * FROM family_state WHERE player_id = ?').get(req.playerId);
    const player = db.prepare('SELECT created_at FROM players WHERE player_id = ?').get(req.playerId);
    const joined = db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage === 5;
    const working = joined && family.postpartum_until <= now && (family.pregnant_at === null || now - family.pregnant_at < 180 * 60000);
    const maid = working && family.jiangling_outfit === 'maid' && (now - player.created_at) % 3600000 < 35 * 60000;
    const extra = item === 'grilled_silverfish' && joined && family.jiangling_outfit === 'apron' && crypto.randomInt(4) === 0;
    const chance = (maid ? 10 : 5) * (family.manan_outfit === 'chef' && family.sleep_until <= now && family.pregnant_at !== null && now - family.pregnant_at < 180 * 60000 ? 1.4 : 1);
    let premium = 0;
    for (let i = 0; i < (grill.level >= 3 ? 2 : 1) + (extra ? 1 : 0); i++) if (crypto.randomInt(100) < chance) premium++;
    const ordinary = (grill.level >= 3 ? 2 : 1) + (extra ? 1 : 0) - premium;
    if (ordinary) addItem(req.playerId, item, ordinary);
    if (premium) addItem(req.playerId, `premium_${item}`, premium);
    return { type: 'cookWish', item, ordinary, premium };
  });
});

app.post('/api/game/cook-tonic', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    const grill = db.prepare("SELECT level FROM island_buildings WHERE player_id = ? AND building_type = 'grill' AND status = 'placed'").get(req.playerId);
    if (!grill) throw new Error('GRILL_REQUIRED');
    for (const [item, qty] of Object.entries(productionPrice(req.playerId, 'tonic', now))) addItem(req.playerId, item, -qty);
    const family = db.prepare('SELECT jiangling_outfit, manan_outfit, pregnant_at, postpartum_until, sleep_until FROM family_state WHERE player_id = ?').get(req.playerId);
    const player = db.prepare('SELECT created_at FROM players WHERE player_id = ?').get(req.playerId);
    const joined = db.prepare('SELECT stage FROM story_state WHERE player_id = ?').get(req.playerId).stage === 5;
    const working = joined && family.postpartum_until <= now && (family.pregnant_at === null || now - family.pregnant_at < 180 * 60000);
    const maid = working && family.jiangling_outfit === 'maid' && (now - player.created_at) % 3600000 < 35 * 60000;
    const extra = joined && family.jiangling_outfit === 'apron' && crypto.randomInt(4) === 0;
    let premium = 0;
    for (let i = 0; i < (grill.level >= 3 ? 2 : 1) + (extra ? 1 : 0); i++) if (crypto.randomInt(100) < (maid ? 10 : 5) * (family.manan_outfit === 'chef' && family.sleep_until <= now ? 1.4 : 1)) premium++;
    const ordinary = (grill.level >= 3 ? 2 : 1) + (extra ? 1 : 0) - premium;
    if (ordinary) addItem(req.playerId, 'tonic', ordinary, [{ maker: family.sleep_until <= now ? req.playerId : 'jiangling', qty: ordinary }]);
    if (premium) addItem(req.playerId, 'premium_tonic', premium, [{ maker: family.sleep_until <= now ? req.playerId : 'jiangling', qty: premium }]);
    return { type: 'cookTonic', extra, ordinary, premium };
  });
});

app.post('/api/game/breed-pet', authenticate, (req, res) => {
  const { species, usePremium = false } = req.body || {};
  if (!['turtle', 'gull', 'octo'].includes(species) || typeof usePremium !== 'boolean') return res.status(400).json({ error: 'INVALID_PET' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'pet_nest' AND status = 'placed'").get(req.playerId)) throw new Error('PET_NEST_REQUIRED');
    if (!db.prepare('SELECT 1 FROM pet_state WHERE player_id = ? AND species = ? AND owned = 1').get(req.playerId, species)) throw new Error('PET_NOT_OWNED');
    addItem(req.playerId, usePremium ? 'premium_seafood' : 'seafood', -1);
    const eggs = usePremium ? 2 : 1;
    addItem(req.playerId, `egg_pet_${species}`, eggs);
    return { type: 'breedPet', species, eggs };
  });
});

app.post('/api/game/hatch-pet', authenticate, (req, res) => {
  const { species, basic = false } = req.body || {};
  if (!['turtle', 'gull', 'octo', 'legacy'].includes(species) || typeof basic !== 'boolean' || (basic && species === 'legacy')) return res.status(400).json({ error: 'INVALID_PET' });
  executeCommand(req, res, () => {
    if (!db.prepare("SELECT 1 FROM island_buildings WHERE player_id = ? AND building_type = 'coralNest' AND status = 'placed'").get(req.playerId)) throw new Error('CORAL_NEST_REQUIRED');
    const breeding = db.prepare('SELECT * FROM mermaid_breeding WHERE player_id = ?').get(req.playerId);
    const item = basic ? 'egg_pet_basic' : species === 'legacy' ? 'egg_pet' : `egg_pet_${species}`;
    const egg = `${item}:${species}`;
    if (breeding.remaining === null) {
      if (basic && db.prepare('SELECT 1 FROM pet_state WHERE player_id = ? AND species = ? AND owned = 1').get(req.playerId, species)) throw new Error('PET_ALREADY_OWNED');
      addItem(req.playerId, item, -1);
      db.prepare("UPDATE mermaid_breeding SET remaining = 60, incubating_item = ? WHERE player_id = ?").run(egg, req.playerId);
      return { type: 'startPetIncubation', species, basic };
    }
    if (breeding.incubating_item !== egg) throw new Error('INCUBATION_BUSY');
    if (breeding.remaining > 0) throw new Error('INCUBATION_NOT_READY');
    if (basic) {
      if (db.prepare('SELECT 1 FROM pet_state WHERE player_id = ? AND species = ? AND owned = 1').get(req.playerId, species)) throw new Error('PET_ALREADY_OWNED');
      db.prepare('INSERT INTO pet_state (player_id, species, owned, generation) VALUES (?, ?, 1, 0) ON CONFLICT(player_id, species) DO UPDATE SET owned = 1').run(req.playerId, species);
    } else {
      const targets = species === 'legacy' ? ['turtle', 'gull', 'octo'] : [species];
      const upgrade = db.prepare(`INSERT INTO pet_state (player_id, species, owned, generation) VALUES (?, ?, ?, 1)
        ON CONFLICT(player_id, species) DO UPDATE SET owned = MAX(owned, excluded.owned), generation = generation + 1`);
      targets.forEach((target) => upgrade.run(req.playerId, target, species === 'legacy' ? 0 : 1));
    }
    db.prepare("UPDATE mermaid_breeding SET remaining = NULL, incubating_item = 'mermaid' WHERE player_id = ?").run(req.playerId);
    return { type: 'hatchPet', species, basic };
  });
});

app.post('/api/game/salvage-focus', authenticate, (req, res) => {
  const { focus } = req.body || {};
  if (!['balanced', 'chest', 'tile'].includes(focus)) return res.status(400).json({ error: 'INVALID_FOCUS' });
  executeCommand(req, res, () => {
    const progress = db.prepare('SELECT mermaid_unlocked FROM player_progress WHERE player_id = ?').get(req.playerId);
    const player = db.prepare('SELECT mermaid_stage FROM players WHERE player_id = ?').get(req.playerId);
    if (!progress.mermaid_unlocked || player.mermaid_stage < 1) throw new Error('FOCUS_LOCKED');
    db.prepare('UPDATE mermaid_state SET salvage_focus = ? WHERE player_id = ?').run(focus, req.playerId);
    return { type: 'salvageFocus', focus };
  });
});

app.post('/api/barter/create', authenticate, (req, res) => {
  const { channel = 'world', giveItems, wantItems } = req.body || {};
  if (!['world', 'market'].includes(channel) || !validateItems(giveItems) || !validateItems(wantItems)) {
    return res.status(400).json({ error: 'INVALID_BARTER' });
  }
  executeBarter(req, res, 'BARTER_CREATED', (now) => {
      const seller = db.prepare('SELECT * FROM players WHERE player_id = ?').get(req.playerId);
      const origins = giveItems.map(({ item, qty }) => ({ item, origins: addItem(req.playerId, item, -qty) }));
      const info = db.prepare(`INSERT INTO barter_orders
        (seller_id, seller_name, region, channel, give_item, give_qty, want_item, want_qty, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(req.playerId, seller.nickname, seller.region, channel,
        giveItems[0].item, giveItems[0].qty, wantItems[0].item, wantItems[0].qty, now);
      const insertItem = db.prepare('INSERT INTO barter_order_items (order_id, side, item_key, qty) VALUES (?, ?, ?, ?)');
      giveItems.forEach(({ item, qty }) => insertItem.run(info.lastInsertRowid, 'give', item, qty));
      wantItems.forEach(({ item, qty }) => insertItem.run(info.lastInsertRowid, 'want', item, qty));
      for (const entry of origins) for (const origin of entry.origins) db.prepare('INSERT INTO barter_tonic_origins (order_id, item_key, maker_id, qty) VALUES (?, ?, ?, ?)').run(info.lastInsertRowid, entry.item, origin.maker, origin.qty);
      return orderWithItems(db.prepare('SELECT * FROM barter_orders WHERE order_id = ?').get(info.lastInsertRowid));
  });
});

app.post('/api/barter/accept', authenticate, (req, res) => {
  const { orderId } = req.body || {};
  if (!Number.isSafeInteger(orderId) || orderId < 1) return res.status(400).json({ error: 'INVALID_ORDER' });
  executeBarter(req, res, 'BARTER_FILLED', (now) => {
      const current = db.prepare('SELECT * FROM barter_orders WHERE order_id = ?').get(orderId);
      if (!current || current.status !== 'OPEN') throw new Error('ORDER_NOT_AVAILABLE');
      if (current.seller_id === req.playerId) throw new Error('CANNOT_TRADE_SELF');
      const sellerSettlement = settlePlayer(current.seller_id, now);
      const deferSeller = sellerSettlement.awaitingReveal || sellerSettlement.waitingForAssist;
      const items = orderItems(orderId);
      if (!items.giveItems.length || !items.wantItems.length) throw new Error('ORDER_ITEMS_MISSING');
      const wantedOrigins = items.wantItems.map(({ item, qty }) => ({ item, qty, origins: addItem(req.playerId, item, -qty) }));
      wantedOrigins.forEach(({ item, qty, origins }) => {
        if (deferSeller) db.prepare('INSERT INTO pending_trade_receipts (player_id, item_key, qty, origins, available_at) VALUES (?, ?, ?, ?, ?)').run(current.seller_id, item, qty, JSON.stringify(origins), now);
        else addItem(current.seller_id, item, qty, origins);
      });
      items.giveItems.forEach(({ item, qty }) => {
        const origins = db.prepare('SELECT maker_id AS maker, qty FROM barter_tonic_origins WHERE order_id = ? AND item_key = ?').all(orderId, item);
        addItem(req.playerId, item, qty, origins);
      });
      db.prepare("UPDATE barter_orders SET status = 'FILLED', buyer_id = ?, filled_at = ? WHERE order_id = ?")
        .run(req.playerId, now, orderId);
      return orderWithItems(db.prepare('SELECT * FROM barter_orders WHERE order_id = ?').get(orderId));
  });
});

app.post('/api/barter/cancel', authenticate, (req, res) => {
  const { orderId } = req.body || {};
  if (!Number.isSafeInteger(orderId) || orderId < 1) return res.status(400).json({ error: 'INVALID_ORDER' });
  executeBarter(req, res, 'BARTER_CANCELLED', () => {
      const current = db.prepare('SELECT * FROM barter_orders WHERE order_id = ?').get(orderId);
      if (!current || current.status !== 'OPEN' || current.seller_id !== req.playerId) throw new Error('ORDER_NOT_AVAILABLE');
      const items = orderItems(orderId);
      if (!items.giveItems.length) throw new Error('ORDER_ITEMS_MISSING');
      items.giveItems.forEach(({ item, qty }) => {
        const origins = db.prepare('SELECT maker_id AS maker, qty FROM barter_tonic_origins WHERE order_id = ? AND item_key = ?').all(orderId, item);
        addItem(req.playerId, item, qty, origins);
      });
      db.prepare("UPDATE barter_orders SET status = 'CANCELLED' WHERE order_id = ?").run(orderId);
      return orderWithItems(db.prepare('SELECT * FROM barter_orders WHERE order_id = ?').get(orderId));
  });
});

app.get('/api/barter/open', (req, res) => {
  const channel = req.query.channel || 'world';
  if (!['world', 'market'].includes(channel)) return res.status(400).json({ error: 'INVALID_CHANNEL' });
  const before = req.query.before === undefined ? Number.MAX_SAFE_INTEGER : Number(req.query.before);
  if (!Number.isSafeInteger(before) || before < 1) return res.status(400).json({ error: 'INVALID_CURSOR' });
  const rows = db.prepare('SELECT * FROM barter_orders WHERE status = ? AND channel = ? AND order_id < ? ORDER BY order_id DESC LIMIT 50').all('OPEN', channel, before);
  res.json({ orders: rows.map(orderWithItems) });
});

app.get('/api/barter/mine', authenticate, (req, res) => {
  const before = req.query.before === undefined ? Number.MAX_SAFE_INTEGER : Number(req.query.before);
  if (!Number.isSafeInteger(before) || before < 1) return res.status(400).json({ error: 'INVALID_CURSOR' });
  const rows = db.prepare(`SELECT * FROM barter_orders
    WHERE (seller_id = ? OR buyer_id = ?) AND order_id < ? ORDER BY order_id DESC LIMIT 50`)
    .all(req.playerId, req.playerId, before);
  res.json({ orders: rows.map(orderWithItems) });
});

app.get('/api/temple', authenticate, (req, res) => {
  res.json({ temple: db.prepare('SELECT * FROM temple_state WHERE temple_id = 1').get(), fleetPower: fleetPower(req.playerId, true) });
});

app.post('/api/temple/challenge', authenticate, (req, res) => {
  executeCommand(req, res, (now) => {
    const player = db.prepare('SELECT nickname FROM players WHERE player_id = ?').get(req.playerId);
    const temple = db.prepare('SELECT * FROM temple_state WHERE temple_id = 1').get();
    if (temple.owner_id === req.playerId) throw new Error('ALREADY_OWNER');
    requireAwake(req.playerId, now);
    const progress = db.prepare('SELECT mermaid_unlocked FROM player_progress WHERE player_id = ?').get(req.playerId);
    const mermaid = db.prepare('SELECT form, dragon_ritual_ms FROM mermaid_state WHERE player_id = ?').get(req.playerId);
    const expedition = db.prepare('SELECT return_at FROM mermaid_expedition WHERE player_id = ?').get(req.playerId);
    const combat = db.prepare('SELECT active FROM island_combat WHERE player_id = ?').get(req.playerId);
    if (!progress.mermaid_unlocked || mermaid.form !== 'sea' || mermaid.dragon_ritual_ms > 0) throw new Error('EXPEDITION_UNAVAILABLE');
    if (expedition.return_at !== null) throw new Error('EXPEDITION_IN_PROGRESS');
    if (combat.active) throw new Error('COMBAT_IN_PROGRESS');
    const power = fleetPower(req.playerId, true);
    addItem(req.playerId, 'water', -6 * waterMultiplier(req.playerId, now));
    if (power < temple.defense_power) return { type: 'templeChallenge', won: false, power, temple };
    if (temple.owner_id) {
      const previous = settlePlayer(temple.owner_id, now);
      if (previous.awaitingReveal || previous.waitingForAssist) {
        const reward = db.prepare('SELECT last_reward_at, reward_cycles FROM temple_rewards WHERE temple_id = 1').get();
        db.prepare('INSERT INTO temple_pending_history (player_id, end_at, last_reward_at, reward_cycles) VALUES (?, ?, ?, ?)').run(temple.owner_id, now, reward.last_reward_at, reward.reward_cycles);
      }
    }
    const nextPower = Math.max(temple.defense_power + 40, power + 20);
    db.prepare('UPDATE temple_state SET owner_id = ?, owner_name = ?, defense_power = ?, captured_at = ? WHERE temple_id = 1')
      .run(req.playerId, player.nickname, nextPower, now);
    db.prepare('UPDATE temple_rewards SET last_reward_at = ?, reward_cycles = 0 WHERE temple_id = 1').run(now);
    addItem(req.playerId, 'tile_altar', 1);
    addItem(req.playerId, 'box_temple', 1);
    return { type: 'templeCapture', won: true, power, temple: db.prepare('SELECT * FROM temple_state WHERE temple_id = 1').get() };
  });
});

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'WELCOME', serverUtcMs: Date.now() }));
  const deadline = setTimeout(() => {
    if (!ws.player) ws.close(1008, 'AUTH_REQUIRED');
  }, 10000);
  ws.on('close', () => clearTimeout(deadline));
  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'AUTH') {
        if (typeof msg.token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(msg.token)) return ws.close(1008, 'AUTH_INVALID');
        const player = db.prepare(`SELECT players.player_id, players.nickname, players.region
          FROM player_credentials JOIN players ON players.player_id = player_credentials.player_id
          WHERE player_credentials.token_hash = ?`).get(hashToken(msg.token));
        if (!player) return ws.close(1008, 'AUTH_INVALID');
        ws.player = player;
        clearTimeout(deadline);
        ws.send(JSON.stringify({ type: 'AUTH_OK', playerId: player.player_id, nickname: player.nickname, region: player.region }));
        return;
      }
      if (!ws.player) return ws.close(1008, 'AUTH_REQUIRED');
      if (msg.type === 'WORLD_CHAT' && typeof msg.text === 'string' && msg.text.trim()) {
        const regionNames = { timber: '浅海林木区', volcano: '火山矿石区', coral: '深海珊瑚区' };
        const title = db.prepare('SELECT sleep_title FROM players WHERE player_id = ?').get(ws.player.player_id).sleep_title;
        broadcast({ type: 'WORLD_CHAT', author: title ? `【${title}】${ws.player.nickname}` : ws.player.nickname, region: regionNames[ws.player.region],
          text: msg.text.trim().slice(0, 80), ts: Date.now() });
      }
    } catch (_) {}
  });
});

server.listen(port, () => {
  console.log(`[MaGame Mermaid Island] Server listening on :${port}`);
});
