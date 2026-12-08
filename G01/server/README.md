# MaGame《荒岛养人鱼》P5 弱实时联机权威服务端

基于 **Node.js + Express + WebSocket (`ws`) + SQLite (`better-sqlite3`)** 构建，严格落实策划案 v0.5 的弱实时联机与反作弊底线：
- **WebSocket 实时世界频道 (`/ws`)**：实时广播世界聊天、自由以物易物交易卡片推送与成交通知。
- **SQLite 原子化纯以物易物 (`/api/barter/create`, `/api/barter/accept`)**：挂单时事务托管锁定卖家资产，成交时单事务原子互换，严防物品复制与双花。
- **服务端 UTC 离线挂机结算 (`/api/player/sync`)**：统一以服务器 UTC 时间计算离线打捞与净水收益。
- **公共海域神庙夺权 (`/api/temple/challenge`)**：全服共享海神神庙归属与战力擂台。

## 快速启动
```bash
npm install
npm start
```
默认监听 `8787` 端口（支持环境变量 `PORT` 与 `DB_PATH`）。
