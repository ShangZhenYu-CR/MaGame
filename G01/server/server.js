'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8787;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'mermaid_island.db');

// 1. Initialize SQLite Authoritative Database
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcastWS(payload) {
  const raw = JSON.stringify(payload);
  wss.clients.forEach((client) => {
    if (client.readyState === 1) client.send(raw);
  });
}

// Helper: Atomic inventory delta inside SQLite transaction
const stmtGetQty = db.prepare('SELECT qty FROM inventory WHERE player_id = ? AND item_key = ?');
const stmtUpsertQty = db.prepare(`
  INSERT INTO inventory (player_id, item_key, qty) VALUES (?, ?, ?)
  ON CONFLICT(player_id, item_key) DO UPDATE SET qty = qty + excluded.qty
`);

function addItemTx(playerId, itemKey, delta) {
  const row = stmtGetQty.get(playerId, itemKey);
  const current = row ? row.qty : 0;
  if (current + delta < 0) {
    throw new Error(`INSUFFICIENT_ITEM:${itemKey}`);
  }
  if (!row) {
    db.prepare('INSERT INTO inventory (player_id, item_key, qty) VALUES (?, ?, ?)').run(playerId, itemKey, delta);
  } else {
    db.prepare('UPDATE inventory SET qty = qty + ? WHERE player_id = ? AND item_key = ?').run(delta, playerId, itemKey);
  }
}

// 2. Player Registration & Server-Authoritative UTC Offline Settlement
app.post('/api/player/sync', (req, res) => {
  const { playerId, nickname, talent, region } = req.body || {};
  if (!playerId) return res.status(400).json({ error: 'playerId required' });

  const nowUtc = Date.now();
  const tx = db.transaction(() => {
    let player = db.prepare('SELECT * FROM players WHERE player_id = ?').get(playerId);
    let offlineGains = null;

    if (!player) {
      db.prepare(`
        INSERT INTO players (player_id, nickname, talent, region, last_utc_ms, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(playerId, nickname || '荒岛岛主', talent || 'purifier', region || 'timber', nowUtc, nowUtc);
      addItemTx(playerId, 'wood', 6);
      addItemTx(playerId, 'scrap', 3);
      addItemTx(playerId, 'water', 4);
      player = db.prepare('SELECT * FROM players WHERE player_id = ?').get(playerId);
    } else {
      // Server-side authoritative UTC offline idle settlement (capped at 8h)
      const elapsedSec = Math.min(8 * 3600, Math.max(0, Math.floor((nowUtc - player.last_utc_ms) / 1000)));
      if (elapsedSec >= 60) {
        const trips = Math.floor(elapsedSec / 12);
        const wood = Math.max(1, Math.round(trips * (player.region === 'timber' ? 1.4 : 0.9)));
        const water = Math.max(1, Math.round((elapsedSec / 18) * (player.talent === 'purifier' ? 2.0 : 1.0)));
        const scrap = Math.round(trips * (player.region === 'volcano' ? 0.8 : 0.4));
        addItemTx(playerId, 'wood', wood);
        addItemTx(playerId, 'water', water);
        if (scrap > 0) addItemTx(playerId, 'scrap', scrap);
        offlineGains = { elapsedSec, wood, water, scrap };
      }
      db.prepare('UPDATE players SET last_utc_ms = ? WHERE player_id = ?').run(nowUtc, playerId);
    }

    const invRows = db.prepare('SELECT item_key, qty FROM inventory WHERE player_id = ?').all(playerId);
    const inventory = Object.fromEntries(invRows.map((r) => [r.item_key, r.qty]));
    const dayMinute = ((nowUtc / 60000) % 60); const isNight = dayMinute >= 35; return { player, inventory, offlineGains, serverUtcMs: nowUtc, gameClock: { dayMinute, isNight } };
  });

  try {
    res.json(tx());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Atomic Pure-Barter Order Creation (Escrow locks seller's offered items)
app.post('/api/barter/create', (req, res) => {
  const { sellerId, channel, giveItem, giveQty, wantItem, wantQty } = req.body || {};
  if (!sellerId || !giveItem || !wantItem || giveItem === wantItem || giveQty < 1 || wantQty < 1) {
    return res.status(400).json({ error: 'Invalid barter parameters' });
  }

  const createTx = db.transaction(() => {
    const seller = db.prepare('SELECT * FROM players WHERE player_id = ?').get(sellerId);
    if (!seller) throw new Error('SELLER_NOT_FOUND');

    // Escrow: deduct offered item atomically to prevent duplication / double-spend
    addItemTx(sellerId, giveItem, -giveQty);

    const info = db.prepare(`
      INSERT INTO barter_orders (seller_id, seller_name, region, channel, give_item, give_qty, want_item, want_qty, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(sellerId, seller.nickname, seller.region, channel || 'world', giveItem, giveQty, wantItem, wantQty, Date.now());

    return db.prepare('SELECT * FROM barter_orders WHERE order_id = ?').get(info.lastInsertRowid);
  });

  try {
    const order = createTx();
    broadcastWS({ type: 'BARTER_CREATED', order });
    res.json({ ok: true, order });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 4. Atomic Pure-Barter Order Matching (Zero currency, single DB transaction)
app.post('/api/barter/accept', (req, res) => {
  const { orderId, buyerId } = req.body || {};
  if (!orderId || !buyerId) return res.status(400).json({ error: 'orderId and buyerId required' });

  const fillTx = db.transaction(() => {
    const order = db.prepare('SELECT * FROM barter_orders WHERE order_id = ?').get(orderId);
    if (!order || order.status !== 'OPEN') throw new Error('ORDER_NOT_AVAILABLE');
    if (order.seller_id === buyerId) throw new Error('CANNOT_TRADE_SELF');

    // Buyer pays want_item -> Seller receives want_item; Buyer receives escrowed give_item
    addItemTx(buyerId, order.want_item, -order.want_qty);
    addItemTx(order.seller_id, order.want_item, order.want_qty);
    addItemTx(buyerId, order.give_item, order.give_qty);

    db.prepare(`
      UPDATE barter_orders SET status = 'FILLED', buyer_id = ?, filled_at = ?
      WHERE order_id = ? AND status = 'OPEN'
    `).run(buyerId, Date.now(), orderId);

    return db.prepare('SELECT * FROM barter_orders WHERE order_id = ?').get(orderId);
  });

  try {
    const filled = fillTx();
    broadcastWS({ type: 'BARTER_FILLED', order: filled });
    res.json({ ok: true, order: filled });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 5. List Open Regional Async Market Orders
app.get('/api/barter/open', (req, res) => {
  const channel = req.query.channel || 'market';
  const rows = db.prepare('SELECT * FROM barter_orders WHERE status = ? AND channel = ? ORDER BY created_at DESC LIMIT 50').all('OPEN', channel);
  res.json({ orders: rows });
});

// 5b. Server-Authoritative Lucky Crit Roll (Anti-cheat random judgment)
app.post('/api/crit/roll', (req, res) => {
  const { playerId, targetType } = req.body || {};
  if (!playerId || !targetType) return res.status(400).json({ error: 'playerId and targetType required' });
  const tx = db.transaction(() => {
    const p = db.prepare('SELECT * FROM players WHERE player_id = ?').get(playerId);
    if (!p || p.crit_charges < 1) throw new Error('NO_CRIT_CHARGES');
    db.prepare('UPDATE players SET crit_charges = crit_charges - 1 WHERE player_id = ?').run(playerId);
    const roll = Math.random();
    const reward = targetType === 'water'
      ? { item: 'water', qty: 8 }
      : (roll > 0.7 ? { item: 'tile_springwell', qty: 1 } : { item: 'box_gold', qty: 1 });
    addItemTx(playerId, reward.item, reward.qty);
    return { ok: true, reward, remainingCharges: p.crit_charges - 1 };
  });
  try {
    res.json(tx());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 6. Public Sea Ancient Temple Dominion Challenge
app.post('/api/temple/challenge', (req, res) => {
  const { playerId, fleetPower } = req.body || {};
  if (!playerId) return res.status(400).json({ error: 'playerId required' });

  const tx = db.transaction(() => {
    const player = db.prepare('SELECT * FROM players WHERE player_id = ?').get(playerId);
    if (!player) throw new Error('PLAYER_NOT_FOUND');
    const temple = db.prepare('SELECT * FROM temple_state WHERE temple_id = 1').get();
    const power = Number(fleetPower) || player.fleet_power;
    if (power < temple.defense_power) {
      return { won: false, temple };
    }
    const nextPower = Math.max(temple.defense_power + 40, power + 20);
    db.prepare(`
      UPDATE temple_state SET owner_id = ?, owner_name = ?, defense_power = ?, captured_at = ?
      WHERE temple_id = 1
    `).run(playerId, player.nickname, nextPower, Date.now());
    addItemTx(playerId, 'tile_altar', 1);
    return { won: true, temple: db.prepare('SELECT * FROM temple_state WHERE temple_id = 1').get() };
  });

  try {
    const result = tx();
    if (result.won) broadcastWS({ type: 'TEMPLE_CAPTURED', temple: result.temple });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 7. WebSocket Real-Time World Channel Chat
wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'WELCOME', serverUtcMs: Date.now() }));
  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'WORLD_CHAT' && msg.text) {
        broadcastWS({
          type: 'WORLD_CHAT',
          author: String(msg.author || '岛主').slice(0, 16),
          region: String(msg.region || '未知海域').slice(0, 16),
          text: String(msg.text).slice(0, 80),
          ts: Date.now()
        });
      }
    } catch (_) {}
  });
});

server.listen(PORT, () => {
  console.log(`[MaGame Mermaid Island] Authoritative Server listening on :${PORT} (HTTP + WS /ws)`);
});
