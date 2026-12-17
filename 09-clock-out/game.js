"use strict";
/* ============ 核心游戏逻辑 (game.js) ============ */
var canvas = document.getElementById("game"), ctx = canvas.getContext("2d");
function fitCanvas() {
  var d = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * d; canvas.height = H * d; canvas.dataset.dpr = d;
}
fitCanvas();
window.addEventListener("resize", fitCanvas);

function $(id) { return document.getElementById(id); }
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function dist(x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1; return Math.sqrt(dx * dx + dy * dy); }
function rr(x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
function mulberry(seed) {
  var a = seed >>> 0;
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    var t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var rng = Math.random;
var vrng = Math.random;
function ri(n) { return Math.floor(rng() * n); }
function pick(arr) { return arr[ri(arr.length)]; }

/* ============ 存档（局外沉淀） ============ */
var save = {
  version: SAVE_VERSION, coins: 0, bestWave: 0, bestScore: 0, daily: {}, tutorialDone: false,
  dailyStreak: { last: "", count: 0 }, reduceMotion: null, rankUnlocked: 0, rankSel: 0, rankCleared: []
};
var saveCorrupt = false;
try {
  var raw = localStorage.getItem(SAVE_KEY);
  if (!raw) {
    var oldRaw = localStorage.getItem(OLD_SAVE_KEY);
    if (oldRaw) {
      raw = oldRaw;
      try { localStorage.setItem(SAVE_KEY, oldRaw); localStorage.removeItem(OLD_SAVE_KEY); } catch (eM) {}
    }
  }
  if (raw) {
    var p = JSON.parse(raw);
    if (p && typeof p === "object") {
      save = Object.assign(save, p);
      if (!save.dailyStreak || typeof save.dailyStreak !== "object") save.dailyStreak = { last: "", count: 0 };
      if (!save.daily || typeof save.daily !== "object") save.daily = {};
      if (typeof save.rankUnlocked !== "number") save.rankUnlocked = 0;
      if (typeof save.rankSel !== "number") save.rankSel = 0;
      if (!Array.isArray(save.rankCleared)) save.rankCleared = [];
      delete save.nextBuff;
      save.version = SAVE_VERSION;
    } else throw new Error("bad save");
  }
} catch (e) {
  saveCorrupt = true;
  try {
    var rawBad = localStorage.getItem(SAVE_KEY);
    if (rawBad && !localStorage.getItem(SAVE_KEY + "_corrupt_backup")) {
      localStorage.setItem(SAVE_KEY + "_corrupt_backup", rawBad);
    }
  } catch (e2) {}
}
function persist() {
  save.version = SAVE_VERSION;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
}
function dateKey(d) { d = d || new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }

function unlocks(daily, rank) {
  if (daily === undefined && typeof S !== "undefined" && S) { daily = S.daily; rank = S.rank; }
  if (daily || rank > 0) return [];
  return UNLOCKS.filter(function (u) { return save.coins >= u.at; });
}
function hasUnlock(key) { return unlocks().some(function (u) { return u[key]; }); }
function ownedUnlocks() { return UNLOCKS.filter(function (u) { return save.coins >= u.at; }); }
function rankHpMul() { return 1 + (S.rank >= 1 ? 0.08 : 0) + (S.rank >= 4 ? 0.03 : 0); }

function fusionOf(a, b) {
  var key = [a, b].sort().join("+");
  if (key === "coffee+stapler") return hasUnlock("latteRecipe") ? "latteart" : null;
  return FUSION[key] || null;
}

function metaText() {
  var u = ownedUnlocks(), next = UNLOCKS.filter(function (x) { return save.coins < x.at; })[0];
  var s = "工时币 <b>" + save.coins + "</b> · 最高纪录 第 " + save.bestWave + " 波 / " + save.bestScore + " 分";
  var stamps = RANKS.map(function (r, i) { return (save.rankCleared.indexOf(i) >= 0 ? "🏅" : "▢") + r.name; }).join(" ");
  s += "<br>解锁墙（工时币解锁 + 职级印章）：" + stamps + "<br>当前选职级：<b>" + RANKS[clamp(save.rankSel || 0, 0, 4)].name + "</b>（通关当前级解锁下一级，职级局禁用局外加成）";
  if (u.length) s += "<br>已解锁（仅标准局生效）：" + u.map(function (x) { return x.t; }).join("、");
  if (next) s += "<br>再攒 " + (next.at - save.coins) + " 工时币解锁「" + next.t + "」（输了也给，约 12–18 局集齐）。";
  if (save.dailyStreak && save.dailyStreak.count > 0) {
    s += "<br>今日工单连续打卡 <b>" + save.dailyStreak.count + " 天</b>（断签不惩罚，回来接着算）。每日工单禁用全部开局解锁，成绩更可比。";
  }
  if (saveCorrupt) s += "<br>检测到旧存档损坏，已原样备份保留，本局从新档开始。";
  return s;
}

/* ============ 镜像坐标辅助（工位搬迁日） ============ */
function isMirrored() { return !!(S && S.affix && S.affix.mirror); }
function syncStartGoal(mirror) {
  START = mirror ? { gx: COLS - 1 - DEFAULT_START.gx, gy: DEFAULT_START.gy } : { gx: DEFAULT_START.gx, gy: DEFAULT_START.gy };
  GOAL  = mirror ? { gx: COLS - 1 - DEFAULT_GOAL.gx,  gy: DEFAULT_GOAL.gy }  : { gx: DEFAULT_GOAL.gx,  gy: DEFAULT_GOAL.gy };
}
function spawnOriginX() { return isMirrored() ? W + 26 : -26; }
function deskFloaterX() { return isMirrored() ? 66 : W - 66; }

/* ============ 波次与队列 ============ */
function compForWave(n) {
  var c = { mail: 5 + Math.ceil(n * 0.75) };
  if (n >= 2) { c.important = 1 + Math.floor(n / 5); c.phishing = 1 + Math.floor(n / 4); }
  if (n >= 2) c.doc = 1 + Math.floor((n - 1) * 0.55);
  if (n >= 3) c.replyall = 1 + Math.floor((n - 2) * 0.55);
  if (n >= 4) c.phone = 1 + Math.floor((n - 3) * 0.6);
  if (n >= 5) c.meeting = 1 + Math.floor((n - 4) * 0.55);
  if (n >= 6) c.change = 1 + Math.floor((n - 5) * 0.6);
  if (n === 6 || n === 8) c.agenda = 1;
  if (n >= 9 && n <= 11) c.agenda = 2;
  if (n === 12) { c.boss = 1; c.meeting += 2; c.change += 2; }
  if (n === 4 || n === 7) { c.invite = 1; c.doc = Math.max(0, c.doc - 1); c.phone = Math.max(0, c.phone - 1); }
  return c;
}
function hpScale(n) { return 1 + (n - 1) * 0.23 + Math.pow(n, 1.55) * 0.0085; }
function buildQueue(n) {
  var c = compForWave(n), q = [], k;
  for (k in c) if (k !== "boss") for (var i = 0; i < c[k]; i++) q.push(k);
  for (var i = q.length - 1; i > 0; i--) { var j = ri(i + 1), t = q[i]; q[i] = q[j]; q[j] = t; }
  q.sort(function (a, b) { return (a === "important" ? 1 : 0) - (b === "important" ? 1 : 0); });
  if (c.boss) q.splice(Math.floor(q.length * 0.45), 0, "boss");
  return q;
}

/* ============ 状态初始化 ============ */
var S;
function emptyTeaBuff() {
  return { dmg: 1, rate: 1, range: 0, crit: 0, moyuMul: 1, moyuCap: 0, suspMul: 1, cdMul: 1, rewardMul: 1, picked: [] };
}

function parseSeedParam(raw) {
  if (raw == null) return null;
  var s = String(raw).trim();
  if (!s) return null;
  if (/^\d+$/.test(s)) return (parseInt(s, 10) >>> 0);
  var h = 2166136261 >>> 0;
  for (var i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function parseDailyParam(raw) {
  if (!raw) return null;
  var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(raw).trim());
  if (!m) return null;
  var y = +m[1], mo = +m[2], day = +m[3];
  if (mo < 1 || mo > 12 || day < 1 || day > 31) return null;
  var dt = new Date(y, mo - 1, day);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== day) return null;
  return dt;
}

function freshState(daily, applyBuff, affixIdx, rank, opts) {
  opts = opts || {};
  rank = daily ? 0 : clamp(rank == null ? (save.rankSel || 0) : rank, 0, save.rankUnlocked || 0);
  var tutorial = !save.tutorialDone && !daily && opts.seed == null;
  var u = unlocks(daily, rank), beans = tutorial ? 270 : 210, focus = 20, foldBonus = 0, ctrlz = 0;
  u.forEach(function (x) { beans += x.beans || 0; if (x.foldBonus) foldBonus = x.foldBonus; if (x.ctrlz) ctrlz = 1; });

  var affix = null, dailyKey = null, runSeed;
  if (daily) {
    var d = opts.dailyDate || new Date();
    runSeed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
    dailyKey = dateKey(d);
    rng = mulberry(runSeed);
    affix = (typeof affixIdx === "number" && DAILY_AFFIX[affixIdx]) ? DAILY_AFFIX[affixIdx] : dailyAffixFor(d);
    if (affix.focus) focus += affix.focus;
    if (affix.beans) beans += affix.beans;
  } else {
    runSeed = (opts.seed != null) ? (opts.seed >>> 0) : ((Date.now() % 2147483647) >>> 0);
    rng = mulberry(runSeed);
    if (typeof affixIdx === "number" && DAILY_AFFIX[affixIdx]) {
      affix = DAILY_AFFIX[affixIdx];
      if (affix.focus) focus += affix.focus;
      if (affix.beans) beans += affix.beans;
    }
  }

  var mirror = !!(affix && affix.mirror);
  syncStartGoal(mirror);

  var srng = mulberry((runSeed ^ 0x9e3779b9) >>> 0);
  function sShuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(srng() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  var agendaOrder = sShuffle([0, 1, 2, 3]);
  var layoutIdx = Math.floor(srng() * LAYOUTS.length);
  var demandSeq = sShuffle(DEMANDS.map(function (_, i) { return i; }));
  var shopFirst;
  if (tutorial) shopFirst = ["coffee", "stapler", "plant"];
  else { var rest = sShuffle(["stapler", "plant", "keyboard", "printer"]); shopFirst = ["coffee", rest[0], rest[1]]; }

  if (rank >= 1) focus -= 1;
  if (rank >= 4) focus -= 2;

  var presetFurn = {}, ghostCells = [];
  LAYOUTS[layoutIdx].forEach(function (c, i) {
    var gx = mirror ? (COLS - 1 - c[0]) : c[0], gy = c[1];
    if (i < 9) presetFurn[gx + "," + gy] = "partition";
    else ghostCells.push({ gx: gx, gy: gy });
  });

  var catGx = mirror ? (COLS - 1 - 10) : 10;
  return {
    state: "menu", daily: !!daily, dailyKey: dailyKey, affix: affix, rank: rank,
    wave: 0, beans: beans, focus: focus, maxFocus: focus,
    cat: { gx: catGx, gy: 6, cd: 6, anim: 0, ax: 0, ay: 0, shakeT: 0, sel: false },
    ghostCells: ghostCells, leakHighlightUntil: 0, shopGuarantee: -1,
    draftCount: 0, refuseCount: 0, hrWave: 0, mergeArm: false, hitstopCd: 0, floaterLane: 0,
    runSeed: runSeed, agendaOrder: agendaOrder, layoutIdx: layoutIdx, demandSeq: demandSeq, demandIdx: 0, shopFirst: shopFirst,
    contractPending: null, contract: null, contractsSigned: [], shortcutCell: null, freeMoves: 0, moveSel: null,
    filterAlloc: 0, guardLeft: 2, phishLeft: 0, bwWarnedWave: 0, stamps: [], fusionFx: null,
    sayCount: 0, saySeen: {}, cheerBag: [], waveResults: [null, null, null, null, null, null, null, null, null, null, null, null],
    waveLeaks: 0, waveAccident: false,
    tutorial: tutorial, buff: null, refuseMul: (rank >= 1 ? 1.6 : 1),
    suspicion0: 0, filterLeft: 2, moyuWaveEarned: 0, prepStart: 0,
    inMeeting: 0, meetingDrain: 0, ccTimer: 0, impStreak: 0, cleanupToasted: false,
    pathLen: 12, patrolMul: 1, undoSnap: null, reportStyle: null,
    score: 0, kills: 0, towers: [], furn: presetFurn, enemies: [], projs: [], parts: [], floaters: [], rings: [],
    queue: [], spawnTimer: 0, active: false, shop: [null, null, null], shopSel: null, furnSel: null,
    selTower: null, hover: null, paused: false, speed: 1, time: 0, shake: 0, flash: 0, hitstop: 0,
    bubble: "", bubbleT: 0, mood: 0, filterOn: true,
    moyu: false, moyuLock: 0, moyuTime: 0, moyuEarned: 0, moyuStreak: 0, nearMissCd: 0,
    suspicion: 0, caught: 0, busyTimer: 0, busyAwards: 0, combo: 0, comboTimer: 0, bestCombo: 0,
    cards: {}, teaBuff: emptyTeaBuff(), teaDone: {},
    demand: null, demandRefused: false, ctrlzLeft: ctrlz, foldBonus: foldBonus,
    skills: { cold: 0, rage: 0, slack: 0 },
    stats: {
      importantOk: 0, importantBad: 0, phishingLeak: 0, leaks: 0, fusions: 0, merges: 0,
      saysNo: 0, forwards: 0, reKills: 0, catPounces: 0, catKills: 0, declined: 0,
      inviteKills: 0, folds: 0, nearMisses: 0, leakBy: {}, dmgBy: {}
    },
    bossPatrol: { t: rng() * 20 }, over: false, won: false, report: ""
  };
}

/* ============ 轻量本局快照保存与恢复 (magame09:run_snapshot_v1) ============ */
function saveSnapshot() {
  if (!S || S.state !== "playing" || S.over || S.wave >= 12) return;
  try {
    var snap = {
      v: 1, savedAt: Date.now(),
      daily: S.daily, dailyKey: S.dailyKey, affixId: S.affix ? S.affix.id : null, rank: S.rank,
      wave: S.wave, beans: Math.floor(S.beans), focus: S.focus, maxFocus: S.maxFocus,
      cat: { gx: S.cat.gx, gy: S.cat.gy, cd: S.cat.cd },
      ghostCells: S.ghostCells, draftCount: S.draftCount, refuseCount: S.refuseCount,
      runSeed: S.runSeed, agendaOrder: S.agendaOrder, layoutIdx: S.layoutIdx,
      demandSeq: S.demandSeq, demandIdx: S.demandIdx, shopFirst: S.shopFirst,
      demandId: S.demand ? S.demand.id : null,
      contractPendingWave: S.contractPending ? S.contractPending.wave : null,
      contractsSigned: S.contractsSigned, shortcutCell: S.shortcutCell, freeMoves: S.freeMoves,
      filterAlloc: S.filterAlloc, waveResults: S.waveResults, tutorial: S.tutorial,
      score: S.score, kills: S.kills, bestCombo: S.bestCombo,
      moyuTime: S.moyuTime, moyuEarned: S.moyuEarned, caught: S.caught, busyAwards: S.busyAwards,
      patrolMul: S.patrolMul, cards: S.cards, teaBuff: S.teaBuff, teaDone: S.teaDone,
      shop: S.shop, shopGuarantee: S.shopGuarantee, furn: S.furn,
      towers: S.towers.map(function (t) {
        return { type: t.type, gx: t.gx, gy: t.gy, level: t.level, invested: t.invested, ang: t.ang };
      }),
      skills: S.skills, stats: S.stats, foldBonus: S.foldBonus, ctrlzLeft: S.ctrlzLeft
    };
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snap));
    updateContinueBtn();
  } catch (e) {}
}

function clearSnapshot() {
  try { localStorage.removeItem(SNAPSHOT_KEY); } catch (e) {}
  updateContinueBtn();
}

function loadSnapshotData() {
  try {
    var raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    var snap = JSON.parse(raw);
    if (!snap || snap.v !== 1 || typeof snap.wave !== "number" || snap.wave >= 12) return null;
    return snap;
  } catch (e) { return null; }
}

function updateContinueBtn() {
  var btn = $("continueBtn");
  if (!btn) return;
  var snap = loadSnapshotData();
  if (snap) {
    btn.hidden = false;
    btn.textContent = "继续本局（第 " + snap.wave + " 波）";
  } else {
    btn.hidden = true;
  }
}

function restoreSnapshot() {
  var snap = loadSnapshotData();
  if (!snap) { toast("没有可恢复的存档"); return false; }
  var affixIdx = snap.affixId ? DAILY_AFFIX.findIndex(function (a) { return a.id === snap.affixId; }) : null;
  if (affixIdx < 0) affixIdx = null;
  S = freshState(snap.daily, false, affixIdx, snap.rank);
  S.state = "playing";
  S.dailyKey = snap.dailyKey || S.dailyKey;
  S.wave = snap.wave;
  S.beans = snap.beans;
  S.focus = snap.focus;
  S.maxFocus = snap.maxFocus;
  if (snap.cat) { S.cat.gx = snap.cat.gx; S.cat.gy = snap.cat.gy; S.cat.cd = snap.cat.cd || 6; }
  S.ghostCells = snap.ghostCells || [];
  S.draftCount = snap.draftCount || 0;
  S.refuseCount = snap.refuseCount || 0;
  S.runSeed = snap.runSeed || S.runSeed;
  rng = mulberry((S.runSeed + S.wave * 97) >>> 0);
  if (snap.agendaOrder) S.agendaOrder = snap.agendaOrder;
  if (snap.layoutIdx != null) S.layoutIdx = snap.layoutIdx;
  if (snap.demandSeq) S.demandSeq = snap.demandSeq;
  S.demandIdx = snap.demandIdx || 0;
  if (snap.shopFirst) S.shopFirst = snap.shopFirst;
  S.demand = snap.demandId ? DEMANDS.find(function (d) { return d.id === snap.demandId; }) || null : null;
  S.contractPending = snap.contractPendingWave && CONTRACTS[snap.contractPendingWave]
    ? { wave: snap.contractPendingWave, options: CONTRACTS[snap.contractPendingWave] } : null;
  S.contractsSigned = snap.contractsSigned || [];
  S.shortcutCell = snap.shortcutCell || null;
  S.freeMoves = snap.freeMoves || 0;
  S.filterAlloc = snap.filterAlloc || 0;
  S.filterOn = S.filterAlloc !== 3;
  if (Array.isArray(snap.waveResults)) S.waveResults = snap.waveResults;
  S.tutorial = !!snap.tutorial;
  S.score = snap.score || 0;
  S.kills = snap.kills || 0;
  S.bestCombo = snap.bestCombo || 0;
  S.moyuTime = snap.moyuTime || 0;
  S.moyuEarned = snap.moyuEarned || 0;
  S.caught = snap.caught || 0;
  S.busyAwards = snap.busyAwards || 0;
  S.patrolMul = snap.patrolMul || 1;
  S.cards = snap.cards || {};
  S.teaBuff = Object.assign(emptyTeaBuff(), snap.teaBuff || {});
  S.teaDone = snap.teaDone || {};
  S.shop = snap.shop || [null, null, null];
  S.shopGuarantee = snap.shopGuarantee != null ? snap.shopGuarantee : -1;
  S.furn = snap.furn || {};
  S.towers = (snap.towers || []).map(function (t) {
    return {
      type: t.type, gx: t.gx, gy: t.gy, x: (t.gx + 0.5) * CELL, y: (t.gy + 0.5) * CELL,
      level: t.level || 1, cd: 0, ang: t.ang || -Math.PI / 2, invested: t.invested || (TOWERS[t.type] ? TOWERS[t.type].cost : 50),
      recoil: 0, born: -1, frozen: 0, heat: 0
    };
  });
  S.skills = Object.assign({ cold: 0, rage: 0, slack: 0 }, snap.skills || {});
  S.stats = Object.assign(S.stats, snap.stats || {});
  S.foldBonus = snap.foldBonus || 0;
  S.ctrlzLeft = snap.ctrlzLeft || 0;
  S.active = false;
  S.paused = false;
  S.prepStart = S.time;
  moyuOff();
  if (window.JuiceFX) JuiceFX.reset();

  hideConfirm();
  $("undoBtn").disabled = true;
  $("menuOverlay").hidden = true;
  $("overOverlay").hidden = true;
  $("draftOverlay").hidden = true;
  $("teaOverlay").hidden = true;
  $("posterModal").hidden = true;
  syncPauseBtn();
  repathEnemies();
  updateHUD(); updateShop(); updatePreview(); updateWaveBtn(); updateSelPanel(); updateOwned(); updateSkills();
  toast("已恢复进度：第 " + S.wave + " 波备战中");
  say("回到工位，接着干！", 2);
  return true;
}

/* ============ 卡牌 / 羁绊 / 修正器 ============ */
function cardCount(id) { return S.cards[id] || 0; }
function rawTagCount(tag) { var n = 0; CARDS.forEach(function (c) { if (c.tag === tag) n += cardCount(c.id); }); return n; }
function leadingTag() {
  var best = null, bn = 0;
  ["咖啡", "摸鱼", "行政", "加班"].forEach(function (t) { var n = rawTagCount(t); if (n > bn) { bn = n; best = t; } });
  return best;
}
function tagCount(tag) {
  var n = rawTagCount(tag);
  if (tag !== "万能" && leadingTag() === tag) n += rawTagCount("万能");
  return n;
}
function moyuCap() {
  var tb = S.teaBuff || emptyTeaBuff();
  var cap = 50 + 25 * cardCount("toilet") - 10 * cardCount("milktea") + (tb.moyuCap || 0) + (S.contract && S.active ? mods().moyuCapBonus : 0);
  var mt = tagCount("摸鱼");
  if (mt >= 4) cap *= 1.6; else if (mt >= 2) cap *= 1.3;
  return Math.max(20, Math.round(cap));
}
function currentMoyuTier() {
  var sec = S.moyuStreak || 0, tier = MOYU_TIERS[0];
  for (var i = MOYU_TIERS.length - 1; i >= 0; i--) {
    if (sec >= MOYU_TIERS[i].minSec) { tier = MOYU_TIERS[i]; break; }
  }
  return tier;
}
function mods() {
  var tb = S.teaBuff || emptyTeaBuff();
  var m = {
    dmg: tb.dmg || 1, rate: tb.rate || 1, range: tb.range || 0, crit: tb.crit || 0, splash: 1,
    rewardMul: tb.rewardMul || 1, moyuMul: tb.moyuMul || 1, suspMul: tb.suspMul || 1,
    coffeeRate: 1, plantRange: 1, enemySpeed: 1, docResist: false, noSell: false,
    meetingHp: 1, meetingReward: 1, cdMul: tb.cdMul || 1,
    impBeansMul: 1, busyMul: 1, patrol: 1, agendaHp: 1, agendaReward: 1, moyuCapBonus: 0
  };
  m.rate *= 1 + 0.11 * cardCount("espresso");
  m.crit += 0.10 * cardCount("sugar");
  m.dmg *= 1 + 0.12 * cardCount("refill");
  m.dmg *= 1 + 0.06 * cardCount("milktea");
  m.suspMul *= Math.pow(0.55, cardCount("blindspot"));
  m.rewardMul *= 1 + 0.22 * cardCount("reimburse");
  m.cdMul *= Math.pow(0.7, cardCount("sayno"));
  m.splash *= 1 + 0.30 * cardCount("ragekb");
  if (S.focus <= 8) m.dmg *= 1 + 0.35 * cardCount("laststand");
  if (cardCount("caffeine") && S.enemies.some(function (e) { return e.type === "boss" && !e.dead; })) {
    m.dmg *= 1 + 0.25 * cardCount("caffeine");
  }
  var tc = { 咖啡: tagCount("咖啡"), 摸鱼: tagCount("摸鱼"), 行政: tagCount("行政"), 加班: tagCount("加班") };
  if (tc.咖啡 >= 2) m.rate *= 1.05; if (tc.咖啡 >= 4) m.rate *= 1.17;
  if (tc.摸鱼 >= 2) m.suspMul *= 0.8; if (tc.摸鱼 >= 4) m.dmg *= 1.16;
  if (tc.行政 >= 2) { m.rewardMul *= 1.10; m.dmg *= 1.03; } if (tc.行政 >= 4) { m.rewardMul *= 1.15; m.dmg *= 1.15; }
  if (tc.加班 >= 2) m.dmg *= 1.05; if (tc.加班 >= 4) { m.cdMul *= 0.75; m.dmg *= 1.16; }
  if (m.rate > 1.6) m.rate = 1.6 + (m.rate - 1.6) * 0.5;
  if (S.demand && S.active) S.demand.apply(m);
  if (S.contract && S.active) S.contract.apply(m);
  if (S.affix) {
    if (S.affix.reward) m.rewardMul *= S.affix.reward;
    if (S.affix.moyu) m.moyuMul *= S.affix.moyu;
    if (S.affix.range) m.range += S.affix.range;
    if (S.affix.susp) m.suspMul *= S.affix.susp;
  }
  return m;
}

/* ============ 教学软锁定 / 路径长度 ============ */
function tutStage() { return S.tutorial ? (S.active ? S.wave : S.wave + 1) : 99; }
function shopAllowed(type) {
  var st = tutStage(); if (st >= 4) return true;
  if (st <= 1) return type === "coffee";
  return type === "coffee" || type === "plant" || type === "stapler";
}
function moyuAllowed() { return tutStage() >= 3; }
function filterAllowed() { return tutStage() >= 2; }
function mergeAllowed() { return tutStage() >= 4; }
function fusionAllowed() { return tutStage() >= 6; }
function pathSpeedMul() { return S.pathLen <= 26 ? 1 : Math.min(1.6, 1 + (S.pathLen - 26) * 0.045); }
function filterBandwidth() { return Math.max(1, 2 + cardCount("badge") + (tagCount("行政") >= 4 ? 1 : 0)); }
function agendaAt(idx) { return AGENDA[S.agendaOrder[Math.min(idx, 3)]]; }
function protectedAlive() { return S.enemies.some(function (e) { return e.type === "important" && e.protected && !e.dead; }); }

/* ============ 寻路（BFS） ============ */
function blockedSet(extra) {
  var set = {};
  S.towers.forEach(function (t) { set[t.gx + "," + t.gy] = true; });
  for (var k in S.furn) set[k] = true;
  if (S.cat) set[S.cat.gx + "," + S.cat.gy] = true;
  if (extra) set[extra.gx + "," + extra.gy] = true;
  delete set[START.gx + "," + START.gy]; delete set[GOAL.gx + "," + GOAL.gy];
  return set;
}
function bfs(from, blocked) {
  var key = function (x, y) { return x + "," + y; };
  var prev = {}, seen = {}, q = [from]; seen[key(from.gx, from.gy)] = true;
  while (q.length) {
    var cur = q.shift();
    if (cur.gx === GOAL.gx && cur.gy === GOAL.gy) {
      var path = [], c = cur;
      while (c) { path.unshift({ gx: c.gx, gy: c.gy }); c = prev[key(c.gx, c.gy)]; }
      return path;
    }
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var i = 0; i < 4; i++) {
      var nx = cur.gx + dirs[i][0], ny = cur.gy + dirs[i][1];
      if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) continue;
      var k = key(nx, ny);
      if (seen[k] || blocked[k]) continue;
      seen[k] = true; prev[k] = cur; q.push({ gx: nx, gy: ny });
    }
  }
  return null;
}
function currentPath() { return bfs(START, blockedSet(null)); }
function towerAt(gx, gy) {
  for (var i = 0; i < S.towers.length; i++) if (S.towers[i].gx === gx && S.towers[i].gy === gy) return S.towers[i];
  return null;
}
function isOnCurrentPath(gx, gy) {
  var cp = currentPath();
  if (!cp) return false;
  for (var i = 0; i < cp.length; i++) {
    if (cp[i].gx === gx && cp[i].gy === gy) return true;
  }
  return false;
}
function canPlace(gx, gy) {
  if (gx < 0 || gx >= COLS || gy < 0 || gy >= ROWS) return { ok: false, why: "出界了" };
  if ((gx === START.gx && gy === START.gy) || (gx === GOAL.gx && gy === GOAL.gy)) return { ok: false, why: "入口和工位不能堵" };
  if (towerAt(gx, gy)) return { ok: false, why: "这里已经有塔了（点它可合成）" };
  if (S.cat && S.cat.gx === gx && S.cat.gy === gy) return { ok: false, why: "这是拿铁的猫窝，波间点它可挪窝" };
  for (var i = 0; i < S.enemies.length; i++) {
    var e = S.enemies[i];
    if (Math.floor(e.x / CELL) === gx && Math.floor(e.y / CELL) === gy) return { ok: false, why: "敌人正站在这格" };
  }
  if (!S.furnSel && S.placeType && !S.furn[gx + "," + gy] && isOnCurrentPath(gx, gy)) {
    return { ok: false, why: "不能直接把塔种在路上！请放到路外，或先摆家具改道" };
  }
  if (!bfs(START, blockedSet({ gx: gx, gy: gy }))) return { ok: false, why: "路被堵死了！敌人得有路走" };
  return { ok: true };
}
function makePathPoints(fromPos, fromCell) {
  var cells = bfs(fromCell, blockedSet(null));
  if (!cells) return null;
  var pts = [{ x: fromPos.x, y: fromPos.y }];
  cells.forEach(function (c) { pts.push({ x: (c.gx + 0.5) * CELL, y: (c.gy + 0.5) * CELL }); });
  pts = pts.filter(function (p, i) { return i === 0 || dist(p.x, p.y, pts[i - 1].x, pts[i - 1].y) > 2; });
  var segs = [], len = 0;
  for (var i = 0; i < pts.length - 1; i++) {
    var l = dist(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
    segs.push({ a: pts[i], b: pts[i + 1], len: l, start: len }); len += l;
  }
  return { pts: pts, segs: segs, len: len };
}
function posOnPath(path, d) {
  d = clamp(d, 0, path.len);
  for (var i = 0; i < path.segs.length; i++) {
    var s = path.segs[i];
    if (d <= s.start + s.len || i === path.segs.length - 1) {
      var t = s.len ? (d - s.start) / s.len : 0;
      return { x: s.a.x + (s.b.x - s.a.x) * t, y: s.a.y + (s.b.y - s.a.y) * t, ang: Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x) };
    }
  }
  var last = path.pts[path.pts.length - 1]; return { x: last.x, y: last.y, ang: 0 };
}
function repathEnemies() {
  var cp = currentPath(); if (cp) S.pathLen = cp.length;
  S.enemies.forEach(function (e) {
    var cell = { gx: clamp(Math.floor(e.x / CELL), 0, COLS - 1), gy: clamp(Math.floor(e.y / CELL), 0, ROWS - 1) };
    var p = makePathPoints({ x: e.x, y: e.y }, cell);
    if (p) { e.path = p; e.d = 0; }
  });
}

/* ============ 音效桥接 ============ */
function ensureAudio() { if (window.AudioFX) AudioFX.ensure(); }

/* ============ UI 工具 ============ */
var toastTimer = null;
function toast(msg) {
  var el = $("toast"); el.textContent = msg; el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2300);
}
var subtitleUntil = 0, subtitlePrio = 0;
function say(t, prio) {
  prio = prio || 1;
  var now = S ? S.time : 0;
  if (now < subtitleUntil && prio < subtitlePrio) return;
  if (S && S.state === "playing") {
    if (prio <= 1 && S.sayCount >= 14) return;
    if (prio === 2 && S.sayCount >= 22) return;
    if (S.sayCount >= 26) return;
    var last = S.saySeen[t];
    if (last != null && S.time - last < 20 && prio < 3) return;
    S.saySeen[t] = S.time; S.sayCount++;
  }
  subtitlePrio = prio; subtitleUntil = now + (prio >= 3 ? 3.6 : 2.4);
  var el = $("subtitleTxt"); if (el) el.textContent = t;
  if (S) { S.bubble = t; S.bubbleT = 2.2; }
}
function cheer() {
  if (!S.cheerBag.length) {
    S.cheerBag = CHEERS.slice();
    for (var i = S.cheerBag.length - 1; i > 0; i--) {
      var j = Math.floor(vrng() * (i + 1)), t = S.cheerBag[i]; S.cheerBag[i] = S.cheerBag[j]; S.cheerBag[j] = t;
    }
  }
  say(S.cheerBag.pop(), 1);
}
function stamp(x, y, text, color) {
  if (!S.stamps) S.stamps = [];
  S.stamps.push({ x: x, y: y, text: text, color: color || "#c0392b", life: 1.5, rot: -0.16 });
  if (S.stamps.length > 4) S.stamps.shift();
}
function hint(html) { $("hint").innerHTML = html; }
function clockLabel() { return S.wave === 0 ? "9:00" : CLOCK[Math.min(S.wave, 12) - 1]; }
function hrWaveFor(n) { return n === 7 || n === 10 || (S.rank >= 3 && n === 4); }
function waveRuleFor(n) {
  if (n < 1 || n > 12) return null;
  var c = compForWave(n);
  if (n === 12) return { kind: "boss", text: "本波规则 · 老板三阶段：75% 推开隔板 → 50% 冻结最强塔 → 25% Reply-All 潮（不叠议程/需求变更）" };
  if (c.agenda || (S.rank >= 3 && n === 5)) return { kind: "agenda", text: "本波规则 · 会议议程：按顺序用对应塔打，打错回血（不叠需求变更）" };
  if (hrWaveFor(n)) return { kind: "hr", text: "本波规则 · HR 约谈：「我们聊聊」——本波摸鱼收益减半，装忙攒勇气" };
  if (S.demand && (S.active ? S.wave === n : S.wave + 1 === n)) return { kind: "demand", text: "本波规则 · 需求变更：" + S.demand.name + "——" + S.demand.desc };
  return null;
}
function updateRuleBanner() {
  var el = $("ruleBanner"); if (!el) return;
  var n = S.active ? S.wave : S.wave + 1, r = S.state === "playing" ? waveRuleFor(n) : null;
  if (!r) { el.hidden = true; return; }
  var meta = S.daily ? "局级规则：今日词缀「" + S.affix.name + "」" + S.affix.desc + " · 禁用开局解锁" :
    S.rank > 0 ? "局级规则：职级「" + RANKS[S.rank].name + "」" + RANKS.slice(1, S.rank + 1).map(function (x) { return x.desc; }).join("；") + " · 禁用局外加成" : "";
  el.innerHTML = "📣 " + r.text + (meta ? "<small>" + meta + "</small>" : "");
  el.hidden = false;
}

/* 单行羁绊 / 融合就绪提示 (.syn-next) */
function updateSynNext() {
  var el = $("synNext"); if (!el) return;
  if (!S || S.state !== "playing") { el.hidden = true; return; }
  /* 优先提示场上已可直接融合或升星的组合 */
  if (fusionAllowed() && S.towers.length >= 2) {
    for (var i = 0; i < S.towers.length; i++) {
      for (var j = i + 1; j < S.towers.length; j++) {
        var a = S.towers[i], b = S.towers[j];
        if (!TOWERS[a.type].fusion && !TOWERS[b.type].fusion) {
          var f = fusionOf(a.type, b.type);
          if (f) {
            el.textContent = "✨ 可融合：" + TOWERS[a.type].name + " + " + TOWERS[b.type].name + " → " + TOWERS[f].name;
            el.hidden = false; return;
          }
        }
      }
    }
  }
  if (mergeAllowed() && S.towers.length >= 2) {
    for (var m1 = 0; m1 < S.towers.length; m1++) {
      for (var m2 = m1 + 1; m2 < S.towers.length; m2++) {
        if (S.towers[m1].type === S.towers[m2].type && S.towers[m1].level === S.towers[m2].level && S.towers[m1].level < 3) {
          el.textContent = "★ 可升星：" + TOWERS[S.towers[m1].type].name + " " + (S.towers[m1].level + 1) + " 星就绪（连点两座塔）";
          el.hidden = false; return;
        }
      }
    }
  }
  /* 否则提示最近的一档羁绊进度 */
  var bestTxt = null, bestNeed = 99;
  ["咖啡", "摸鱼", "行政", "加班"].forEach(function (t) {
    var n = tagCount(t);
    if (n > 0 && n < 2 && 2 - n < bestNeed) { bestNeed = 2 - n; bestTxt = "🏷 " + t + "羁绊Ⅰ：差 1 张 → " + SYNERGY[t][2]; }
    else if (n >= 2 && n < 4 && 4 - n < bestNeed) { bestNeed = 4 - n; bestTxt = "🏷 " + t + "羁绊Ⅱ：差 " + (4 - n) + " 张 → " + SYNERGY[t][4]; }
  });
  if (bestTxt) { el.textContent = bestTxt; el.hidden = false; }
  else el.hidden = true;
}

function filterAllocSplit(bw) {
  if (S.filterAlloc === 3) return { guard: 0, phish: 0 };
  if (S.filterAlloc === 0) return { guard: bw, phish: 0 };
  if (S.filterAlloc === 2) return { guard: Math.max(0, bw - 2), phish: Math.min(2, bw) };
  var g = Math.ceil(bw / 2); return { guard: g, phish: bw - g };
}

function updateHUD() {
  $("hudClock").textContent = S.won ? "18:00" : clockLabel();
  $("hudWave").textContent = "第 " + S.wave + "/12 波";
  $("hudBeans").textContent = Math.floor(S.beans);
  $("hudLives").textContent = Math.max(0, Math.ceil(S.focus));
  var sl = $("scoreLine");
  if (sl) sl.textContent = "分数 " + S.score + " · 来袭 " + (S.enemies.length + S.queue.length);

  var mb = $("moyuBtn");
  if (mb) {
    mb.style.backgroundImage = "conic-gradient(rgba(201,58,58,.38) " + clamp(S.suspicion, 0, 100) + "%, rgba(201,58,58,0) " + clamp(S.suspicion, 0, 100) + "%)";
  }
  var mt = $("moyuTier");
  if (mt) {
    var tier = currentMoyuTier();
    if (S.moyu && S.active && moyuAllowed()) {
      mt.hidden = false;
      mt.textContent = tier.label + " " + tier.name;
    } else {
      mt.hidden = true;
    }
  }

  var lb = $("layoutBtn"); if (lb) lb.hidden = !(S.wave === 0 && S.ghostCells && S.ghostCells.length);
  var fb = $("filterBtn");
  if (!filterAllowed()) {
    fb.disabled = true; fb.textContent = "过滤分配 ○○ 🔒第2波解锁"; fb.classList.remove("low");
  } else {
    fb.disabled = false;
    var bw = filterBandwidth(), alloc = filterAllocSplit(bw);
    var names = ["护金优先", "均衡", "拦钓优先", "关"];
    fb.textContent = S.filterAlloc === 3 ? "过滤分配：关（火力全开）" :
      "过滤分配：" + names[S.filterAlloc] + " 护金" + (S.active ? S.guardLeft : alloc.guard) + "·拦钓" + (S.active ? S.phishLeft : alloc.phish);
    fb.setAttribute("aria-pressed", S.filterAlloc === 3 ? "false" : "true");
    fb.classList.toggle("low", S.filterAlloc !== 3 && S.active && S.guardLeft <= 0 && alloc.guard > 0);
  }
  updateRuleBanner();
  updateSynNext();

  /* 备战倒计时：确保 +18&nbsp;豆 不孤字换行 */
  if (S.state === "playing" && !S.active && S.wave < 12 && S.prepStart > 0) {
    var left = Math.ceil(15 - (S.time - S.prepStart));
    if (S._prepShown !== left) {
      S._prepShown = left;
      var b = $("waveBtn"), n = S.wave + 1;
      var bonusVal = Math.round(left * 1.2);
      b.innerHTML = "开始第 " + n + " 波 · " + CLOCK[n - 1] + "<small>" + WAVE_NAME[n - 1] +
        (left > 0
          ? " — 备战倒计时 " + left + " 秒，现在开波 <span class=\"nowrap\">+" + bonusVal + "&nbsp;豆</span>"
          : " — 提前奖励已过期，开波吧，战斗中也能边打边布") + "</small>";
    }
  }
}

function rollShop() {
  var pool = SHOP_POOL.filter(shopAllowed);
  for (var i = 0; i < 3; i++) S.shop[i] = pick(pool.length ? pool : SHOP_POOL);
  var nextWave = S.wave + 1;
  if (nextWave <= 12 && (compForWave(nextWave).agenda || (S.rank >= 3 && nextWave === 5)) && tutStage() >= 3) {
    var need = [AGENDA_TOWER[S.agendaOrder[0]], AGENDA_TOWER[S.agendaOrder[1]], "coffee", "keyboard", "printer", "plant"];
    S.shop = [];
    need.forEach(function (t) { if (S.shop.length < 3 && S.shop.indexOf(t) < 0) S.shop.push(t); });
    for (var j = S.shop.length - 1; j > 0; j--) { var k = ri(j + 1), tmp = S.shop[j]; S.shop[j] = S.shop[k]; S.shop[k] = tmp; }
  }
  if (S.wave === 0) S.shop = S.shopFirst.slice();
  S.shopGuarantee = -1;
  if (S.wave === 3 && S.towers.length) {
    var same = S.towers.filter(function (t) { return !TOWERS[t.type].fusion; })[0];
    if (same) { S.shop[0] = same.type; S.shopGuarantee = 0; }
  }
  updateShop();
}

function buildShopUI() {
  var shop = $("shop"); shop.innerHTML = "";
  for (var i = 0; i < 3; i++) (function (i) {
    var b = document.createElement("button"); b.className = "tower-card"; b.id = "slot-" + i;
    b.addEventListener("click", function () {
      ensureAudio();
      if (!S.shop[i]) return;
      if (!shopAllowed(S.shop[i])) { toast("教学中：这座塔稍后波次解锁，先用已解锁的守住"); return; }
      selectPlacement(S.shopSel === i ? null : { kind: "tower", slot: i, type: S.shop[i] });
    });
    shop.appendChild(b);
  })(i);
  var fr = $("furnRow"); fr.innerHTML = "";
  Object.keys(FURN).forEach(function (k) {
    var b = document.createElement("button"); b.className = "furn-btn"; b.id = "furn-" + k;
    b.innerHTML = FURN[k].icon + " " + FURN[k].name + "<small>" + FURN[k].cost + "&nbsp;豆 · 挡路</small>";
    b.addEventListener("click", function () {
      ensureAudio();
      selectPlacement(S.furnSel === k ? null : { kind: "furn", type: k });
    });
    fr.appendChild(b);
  });
}

function updateShop() {
  for (var i = 0; i < 3; i++) {
    var el = $("slot-" + i); if (!el) continue;
    var type = S.shop[i];
    if (!type) { el.className = "tower-card empty"; el.innerHTML = "已售出<br><small>下波补货</small>"; continue; }
    var t = TOWERS[type], locked = !shopAllowed(type);
    el.className = "tower-card" + (S.shopSel === i ? " sel" : "") + (S.beans < t.cost ? " cant" : "") + (locked ? " locked" : "") + (S.shopGuarantee === i ? " guarantee" : "");
    el.innerHTML = '<span class="ic" style="background:' + t.bg + '">' + t.icon + '</span>' +
      '<span class="meta"><span class="name">' + t.name + '</span>' +
      '<span class="desc">' + t.desc + '<br>伤害 ' + t.dmg + ' · 射程 ' + t.range.toFixed(1) + '</span></span>' +
      '<span class="cost">' + (locked ? "🔒 教学锁定" : (S.shopGuarantee === i ? "合成保底 · " : "") + t.cost + "&nbsp;豆") + '</span>';
  }
  Object.keys(FURN).forEach(function (k) {
    var el = $("furn-" + k); if (el) el.classList.toggle("sel", S.furnSel === k);
  });
}

function selectPlacement(sel) {
  S.shopSel = sel && sel.kind === "tower" ? sel.slot : null;
  S.furnSel = sel && sel.kind === "furn" ? sel.type : null;
  S.placeType = sel ? sel.type : null;
  if (sel) S.selTower = null;
  updateShop(); updateSelPanel();
  if (sel) {
    var nm = sel.kind === "tower" ? TOWERS[sel.type].name : FURN[sel.type].name;
    hint("已选 <b>" + nm + "</b>：点格子放下。虚线是敌人路线，绕得越远越好；右键/Esc 取消。");
  }
}

var pendingConfirm = null;
function showConfirm(html, onOk) {
  $("confirmTxt").innerHTML = html; $("confirmBar").hidden = false; pendingConfirm = onOk;
}
function hideConfirm() { $("confirmBar").hidden = true; pendingConfirm = null; }
function pushUndo() {
  S.undoSnap = JSON.stringify({ beans: S.beans, towers: S.towers, furn: S.furn, shop: S.shop, ghostCells: S.ghostCells, freeMoves: S.freeMoves });
  $("undoBtn").disabled = false;
}
function doUndo() {
  if (!S.undoSnap) return;
  var d = JSON.parse(S.undoSnap); S.undoSnap = null; $("undoBtn").disabled = true;
  S.beans = d.beans; S.towers = d.towers; S.furn = d.furn; S.shop = d.shop;
  if (d.ghostCells) S.ghostCells = d.ghostCells;
  if (d.freeMoves != null) S.freeMoves = d.freeMoves;
  S.moveSel = null; S.selTower = null; selectPlacement(null); hideConfirm(); repathEnemies();
  if (window.AudioFX) AudioFX.sell();
  toast("已撤回上一步"); updateHUD(); updateShop(); updateSelPanel();
}

function mergePreview(a, b) {
  if (a === b) return null;
  if (a.type === b.type && a.level === b.level && b.level < 3) {
    var nl = b.level + 1;
    return {
      kind: "merge",
      html: "合成/融合预览（同名升星）：<b>" + TOWERS[b.type].icon + " " + TOWERS[b.type].name + " " + nl + " 星</b>，伤害变为 " +
        (nl === 2 ? "×2.2" : "×4.0") + "（相对一星）、攻速 ×" + (nl === 2 ? "1.18" : "1.38") + "，腾出一格。确认合成？"
    };
  }
  var f = fusionOf(a.type, b.type);
  if (f && fusionAllowed() && !TOWERS[a.type].fusion && !TOWERS[b.type].fusion) {
    var t = TOWERS[f];
    return {
      kind: "fusion",
      html: "合成/融合预览（异名融合）：<b>" + t.icon + " " + t.name + "</b>——" + t.desc + "。伤害 " + t.dmg +
        " · 攻速 " + t.rate + "/秒 · 射程 " + t.range.toFixed(1) + " 格，保留两塔总投入。确认融合？"
    };
  }
  return null;
}

function towerStats(tw) {
  var b = TOWERS[tw.type], m = mods(), lv = tw.level;
  var dmg = b.dmg * (lv === 1 ? 1 : lv === 2 ? 2.2 : 4.0) * m.dmg;
  if ((tw.type === "coffee" || tw.type === "perpetual") && cardCount("pourover")) dmg *= 1 + 0.30 * cardCount("pourover");
  var rate = b.rate * (lv === 1 ? 1 : lv === 2 ? 1.18 : 1.38) * m.rate;
  if (tw.type === "coffee") rate *= m.coffeeRate;
  if (cardCount("pourover") && tw.type !== "coffee" && tw.type !== "perpetual") rate *= Math.pow(0.95, cardCount("pourover"));
  if (cardCount("paperjam") && (tw.type === "printer" || tw.type === "fountain" || tw.type === "minutes")) rate *= Math.pow(0.95, cardCount("paperjam"));
  if (S.cat && Math.abs(tw.gx - S.cat.gx) + Math.abs(tw.gy - S.cat.gy) === 1) {
    rate *= 1 + 0.12 / (1 + Math.max(0, m.rate - 1));
  }
  if (S.moyu) rate *= (tagCount("摸鱼") >= 4 ? 0.78 : 0.55);
  if (S.filterOn && protectedAlive()) rate *= 0.85;
  if (S.ccTimer > 0) rate *= 0.8;
  var range = b.range + 0.18 * (lv - 1) + m.range;
  if (tw.type === "plant") range *= m.plantRange;
  return {
    dmg: dmg, rate: rate, range: range,
    crit: (b.crit || 0) + m.crit + (lv === 3 ? 0.1 : 0),
    splash: (b.splash || 0) * m.splash + (lv === 3 && b.splash ? 0.35 : 0),
    slow: b.slow ? Math.min(0.78, (b.slow + (lv - 1) * 0.07) * (1 + 0.15 * cardCount("coldbrew"))) : 0,
    slowDur: b.slowDur || 0
  };
}

function updateSelPanel() {
  var p = $("selPanel"), tw = S.selTower;
  if (!tw) { p.hidden = true; return; }
  p.hidden = false;
  var b = TOWERS[tw.type], st = towerStats(tw);
  $("selTitle").innerHTML = b.icon + " " + b.name + ' <span class="pips">' + "★".repeat(tw.level) + "☆".repeat(3 - tw.level) + "</span>";
  var extra = "";
  if (b.slow) extra += "<br>减速 <b>" + Math.round(st.slow * 100) + "%</b>";
  if (b.splash) extra += "<br>溅射 <b>" + st.splash.toFixed(1) + "</b> 格";
  if (st.crit > 0.01) extra += "<br>暴击 <b>" + Math.round(st.crit * 100) + "%</b>";
  if (b.chain) extra += "<br>弹跳装订 <b>3</b> 个目标";
  var mergeHint = tw.level >= 3 ? "已满星。" : (!mergeAllowed() ? "合成/融合第 4 波解锁（教学中）。" :
    "再点同类同星塔合成：" + (tw.level === 1 ? "二星伤害 ×2.2、攻速 ×1.18" : "三星伤害 ×4.0、攻速 ×1.38") +
    (b.fusion ? "。" : fusionAllowed() ? "；或点配方塔融合，会先预览成品。" : "；融合第 6 波解锁。"));
  $("selStats").innerHTML = "伤害 <b>" + Math.round(st.dmg) + "</b> · 攻速 <b>" + st.rate.toFixed(2) + "/秒</b> · 射程 <b>" + st.range.toFixed(1) + "</b> 格" + extra + "<br>" + mergeHint;
  var m = mods();
  $("sellBtn").textContent = m.noSell ? "领导在群里，不能拆" : "拆解 +" + Math.floor(tw.invested * 0.7) + " 豆";
  $("sellBtn").disabled = !!m.noSell;
}

function updatePreview() {
  var n = Math.min(S.wave + 1, 12);
  if (S.wave >= 12) { $("preview").innerHTML = "已经 18:00，下班！"; $("demandBox").innerHTML = ""; return; }
  var c = compForWave(n), parts = [];
  for (var k in c) parts.push(ENEMIES[k].name + " ×" + c[k]);
  var html = "<b>" + CLOCK[n - 1] + "</b> 第 " + n + " 波 · " + WAVE_NAME[n - 1] + "<br>" + parts.join("、") + "。";
  if (n === 2) html += "<br>金色重要邮件要<b>放行</b>；钓鱼邮件必须拦。过滤开关在战场下方。";
  if (n === 3) html += "<br>Reply-All 被打爆会分裂，溅射塔有奇效。";
  if (n === 12) html += '<br><span class="boss-warn">老板三阶段：75% 推开隔板改路线 → 50% 冻结你最强的塔开短会 4 秒并加速 30% → 25% 召唤 Reply-All 潮。暴躁的「不！」对他无效，冷淡的「不」最克他。</span>';
  if (n === 11) html += '<br><span class="boss-warn">提前预告：下一波 17:30 老板亲自查岗，请把冷淡的「不」和豆子留好。</span>';
  if (c.agenda || (S.rank >= 3 && n === 5)) {
    html += "<br>会议议程精英 ×" + (c.agenda || 1) + "，本局顺序：" + S.agendaOrder.map(function (ai, i) {
      var a = AGENDA[ai]; return (i + 1) + "." + a.label + "（用" + a.hint + "）";
    }).join(" → ") + "。打错回血（封顶 15%）。";
  }
  if (c.invite) html += "<br><b>会议邀请 · 可选参加 ×1</b>：放行只扣 1 专注；打掉掉豆 +「说不」充能。";
  if (n === 7) html += "<br>同事预告：下一波有人要<b>抄近道</b>搬开一件家具，届时免费移 3 件家具。";
  if (n === 8 && S.shortcutCell) html += "<br><b>同事抄近道！</b>红虚线格为捷径，免费移家具剩 <b>" + S.freeMoves + "</b> 次。";
  if (S.contractPending) html += "<br><b>双合同待签</b>：第 " + n + " 波开波前必须在下方签一份合同。";
  if (S.contract && S.active) html += "<br>本波合同 <b>" + S.contract.name + "</b>：" + S.contract.burden + "；" + S.contract.reward + "。";
  if (n >= 2 && !S.active) {
    var bw2 = filterBandwidth(), sp = filterAllocSplit(bw2);
    html += "<br>过滤带宽预分配：护金 " + sp.guard + " / 拦钓 " + sp.phish + "（本波重要邮件 " + (c.important || 0) + " 封、钓鱼 " + (c.phishing || 0) + " 封）。";
  }
  if (hrWaveFor(n) && waveRuleFor(n) && waveRuleFor(n).kind === "hr") html += "<br>HR 约谈事件：本波摸鱼收益减半。";
  html += "<br>当前路线 <b>" + S.pathLen + " 格</b>" + (S.pathLen > 26 ? '，<span class="boss-warn">超过 26 格，敌人抄近道加速 +' + Math.round((pathSpeedMul() - 1) * 100) + '%</span>' : "（26 格内不加速）") + "。";
  if (S.affix) html += "<br>今日词缀 <b>" + S.affix.name + "</b>：" + S.affix.desc + (S.daily ? "（每日禁用开局解锁）" : "");
  if (S.rank > 0) html += "<br>职级 <b>" + RANKS[S.rank].name + "</b>：" + RANKS.slice(1, S.rank + 1).map(function (r) { return r.desc; }).join("；") + "。";
  $("preview").innerHTML = html;

  var db = $("demandBox"), sinkHtml = "", contractHtml = "";
  if (S.wave >= 9 && !S.active && S.state === "playing") {
    sinkHtml = '<div class="sink-row"><button class="mini-btn" id="sinkFocus">终局豆汇：60 豆买专注 +1</button>' +
      '<button class="mini-btn" id="sinkCourage">40 豆买勇气（「说不」清零）</button></div>';
  }
  if (S.contractPending && !S.active) {
    contractHtml = '<div class="demand">📝 <b>双合同二选一</b>（第 ' + n + ' 波，必须签一份才能开波）' +
      '<div class="contract-row">' + S.contractPending.options.map(function (ct, i) {
        return '<button id="contract' + i + '">' + ct.name + '<small>负担：' + ct.burden + '<br>报酬：' + ct.reward + '</small></button>';
      }).join("") + '</div></div>';
  } else if (S.contract && S.active) {
    contractHtml = '<div class="demand">本波合同：<b>' + S.contract.name + '</b>——负担：' + S.contract.burden + '；报酬：' + S.contract.reward + '。</div>';
  }
  var shortcutHtml = (n === 8 && S.shortcutCell && !S.active)
    ? '<div class="demand">🚪 同事抄近道：免费移动家具还剩 <b>' + S.freeMoves + '</b> 次，点家具再点空格封堵。</div>' : "";

  if (S.demand && !S.active) {
    var rcost = Math.round((30 + 15 * S.refuseCount) * S.refuseMul);
    db.innerHTML = '<div class="demand">📣 老板消息：「需求小改一下」<br><b>' + S.demand.name + '</b>——' + S.demand.desc +
      (S.rank >= 3 ? '<br><span class="boss-warn">项目主管拍板：本级需求变更不可拒绝。</span>'
        : '<br><button class="mini-btn" id="refuseBtn">花 ' + rcost + ' 豆沟通拒绝' + (S.refuseCount ? "（已拒绝 " + S.refuseCount + " 次）" : "") + '</button>') +
      '</div>' + contractHtml + shortcutHtml + sinkHtml;
    if ($("refuseBtn")) $("refuseBtn").addEventListener("click", function () {
      var rc = Math.round((30 + 15 * S.refuseCount) * S.refuseMul);
      if (S.beans < rc) { toast("豆不够沟通，先摸会儿鱼"); return; }
      S.beans -= rc; S.refuseCount++; S.demand = null; say("这个需求做不了。", 2); toast("已拒绝需求变更");
      updateHUD(); updateShop(); updatePreview();
    });
  } else if (S.demand && S.active) {
    db.innerHTML = '<div class="demand">本波规则：<b>' + S.demand.name + '</b>——' + S.demand.desc + '</div>' + contractHtml + shortcutHtml + sinkHtml;
  } else db.innerHTML = contractHtml + shortcutHtml + sinkHtml;

  if (S.contractPending && !S.active) S.contractPending.options.forEach(function (ct, i) {
    var btn = $("contract" + i); if (!btn) return;
    btn.addEventListener("click", function () {
      ensureAudio();
      S.contract = ct; S.contractsSigned.push(ct.name); S.contractPending = null;
      S.prepStart = S.time;
      toast("已签" + ct.name + "：" + ct.reward); say("合同签了，干活。", 2);
      if (window.AudioFX) AudioFX.good();
      updateHUD(); updatePreview(); updateWaveBtn();
    });
  });
  var sf = $("sinkFocus"), sc = $("sinkCourage");
  if (sf) sf.addEventListener("click", function () {
    if (S.beans < 60) { toast("豆不够"); return; }
    if (S.focus >= S.maxFocus + 4) { toast("专注已满"); return; }
    S.beans -= 60; S.focus = Math.min(S.maxFocus + 4, S.focus + 1);
    toast("专注 +1，终局保险到手"); updateHUD(); updateShop();
  });
  if (sc) sc.addEventListener("click", function () {
    if (S.beans < 40) { toast("豆不够"); return; }
    S.beans -= 40; ["cold", "rage", "slack"].forEach(function (k) { S.skills[k] = 0; });
    toast("勇气拉满：「说不」冷却清零"); updateHUD(); updateShop(); updateSkills();
  });
}

function updateOwned() {
  var el = $("ownedCards"), parts = [];
  CARDS.forEach(function (c) {
    var n = cardCount(c.id);
    if (n) parts.push('<span class="pill" title="' + c.desc + '">' + c.name + (n > 1 ? " ×" + n : "") + " · " + c.desc + "</span>");
  });
  if (S.teaBuff && S.teaBuff.picked && S.teaBuff.picked.length) {
    S.teaBuff.picked.forEach(function (nm) {
      parts.push('<span class="pill">🧋 下午茶：' + nm + '</span>');
    });
  }
  var syn = [];
  ["咖啡", "摸鱼", "行政", "加班"].forEach(function (t) {
    var n = tagCount(t);
    if (n >= 4) syn.push(t + "羁绊Ⅱ：" + SYNERGY[t][2] + "；" + SYNERGY[t][4]);
    else if (n >= 2) syn.push(t + "羁绊Ⅰ：" + SYNERGY[t][2] + "（再凑 " + (4 - n) + " 张：" + SYNERGY[t][4] + "）");
    else if (n === 1) syn.push(t + " 1/2（凑 2 张：" + SYNERGY[t][2] + "）");
  });
  if (rawTagCount("万能")) syn.push("团建奶茶计入「" + (leadingTag() || "—") + "」标签");
  el.innerHTML = parts.length ? parts.join("") + (syn.length ? "<br>" + syn.join("<br>") : "") : "还没选卡。守住第 1 波后去茶水间选一张立刻变强。";
  updateSynNext();
}

function updateWaveBtn() {
  var b = $("waveBtn"), n = S.wave + 1;
  if (S.wave >= 12) { b.disabled = true; b.innerHTML = "18:00 准点下班<small>今天到此为止</small>"; return; }
  if (S.state !== "playing") { b.disabled = true; b.innerHTML = "准备第 1 波 · 9:00<small>点「标准上班」后布防</small>"; return; }
  if (S.active) { b.disabled = true; b.innerHTML = CLOCK[n - 1] + " 战斗中…<small>点按摸鱼攒豆，或用「说不」救火</small>"; return; }
  b.disabled = false; S._prepShown = null;
  b.innerHTML = "开始第 " + n + " 波 · " + CLOCK[n - 1] + "<small>" + WAVE_NAME[n - 1] + ' — 备战倒计时 15 秒内开波最高 <span class="nowrap">+18&nbsp;豆</span></small>';
}

function updateSkills() {
  var m = mods(), defs = [["cold", 26], ["rage", 38], ["slack", 38]];
  defs.forEach(function (d) {
    var btn = $("skill" + d[0][0].toUpperCase() + d[0].slice(1));
    var total = d[1] * m.cdMul, left = S.skills[d[0]];
    btn.disabled = left > 0 || S.state !== "playing" || tutStage() < 3;
    btn.querySelector(".cd").style.width = (left > 0 ? clamp(left / total * 100, 0, 100) : 0) + "%";
    var ch = btn.querySelector(".charge");
    if (ch) {
      var ready = left <= 0 && tutStage() >= 3;
      ch.textContent = ready ? "●" : "○";
      ch.classList.toggle("off", !ready);
      ch.title = ready ? "勇气充能就绪" : "勇气充能中";
    }
    var small = btn.querySelector("small");
    if (!small.dataset.orig) small.dataset.orig = small.textContent;
    small.textContent = tutStage() < 3 ? "🔒 第 3 波解锁" : left > 0 ? "勇气充能 " + Math.ceil(left) + " 秒" : small.dataset.orig;
  });
}

/* ============ 反馈与粒子 ============ */
var reduceMotion = (save.reduceMotion != null ? !!save.reduceMotion :
  !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches));
if (window.JuiceFX) JuiceFX.setReduceMotion(reduceMotion);

function doHitstop(dur) {
  if (reduceMotion || S.time <= S.hitstopCd) return;
  S.hitstop = Math.max(S.hitstop, S.speed >= 2 ? dur / 2 : dur);
  S.hitstopCd = S.time + 1.2;
}
function fxEvent(kind, x, y, color) {
  var f = FX_PRESETS[kind] || FX_PRESETS.kill;
  burst(x, y, color, reduceMotion ? Math.ceil(f.parts / 2) : f.parts, kind === "boss" ? 200 : 120, f.hi);
  if (reduceMotion) return;
  S.shake = Math.min(6, Math.max(S.shake, f.shake));
  if (f.hitstop) doHitstop(f.hitstop);
}
function burst(x, y, color, n, speed, hi) {
  var cap = hi ? 250 : 190;
  n = Math.min(n, Math.max(0, cap - S.parts.length));
  for (var i = 0; i < n; i++) {
    var a = vrng() * Math.PI * 2, v = speed * (0.3 + vrng() * 0.8);
    S.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.45 + vrng() * 0.3, max: 0.75, r: 2 + vrng() * 3, color: color });
  }
}
function floater(x, y, text, color, big) {
  for (var i = 0; i < S.floaters.length; i++) if (S.floaters[i].text === text) { S.floaters[i].life = 1; return; }
  if (S.floaters.length >= 6) S.floaters.shift();
  var lane = (S.floaterLane = (S.floaterLane + 1) % 3);
  S.floaters.push({ x: x, y: y - lane * 15, text: text, color: color || "#fff", life: 1, big: !!big });
}

/* ============ 放置与合成 ============ */
function placeAt(gx, gy) {
  if (S.inMeeting > 0) { toast("正在开会！" + Math.ceil(S.inMeeting) + " 秒内不能建塔"); return false; }
  var chk = canPlace(gx, gy);
  if (!chk.ok) { toast(chk.why); if (window.AudioFX) AudioFX.beep(200, 0.12, "square", 0.035); return false; }
  if (S.furnSel) {
    var f = FURN[S.furnSel];
    if (S.furn[gx + "," + gy]) { toast("这里已经有家具了"); return false; }
    if (S.beans < f.cost) { toast("咖啡豆不够"); return false; }
    pushUndo(); S.beans -= f.cost; S.furn[gx + "," + gy] = S.furnSel;
    burst((gx + 0.5) * CELL, (gy + 0.5) * CELL, "#b9cfc6", 8, 60);
    if (window.AudioFX) AudioFX.place();
    if (S.beans < f.cost) selectPlacement(null);
  } else if (S.shopSel !== null && S.placeType) {
    var type = S.placeType, t = TOWERS[type];
    if (S.beans < t.cost) { toast("咖啡豆不够了"); if (window.AudioFX) AudioFX.beep(200, 0.15, "square", 0.04); return false; }
    pushUndo(); S.beans -= t.cost;
    S.towers.push({
      type: type, gx: gx, gy: gy, x: (gx + 0.5) * CELL, y: (gy + 0.5) * CELL, level: 1, cd: 0,
      ang: -Math.PI / 2, invested: t.cost, recoil: 0, born: S.time, frozen: 0, heat: 0
    });
    S.shop[S.shopSel] = null; selectPlacement(null);
    burst((gx + 0.5) * CELL, (gy + 0.5) * CELL, t.color, 12, 80);
    if (window.AudioFX) AudioFX.place();
    if (S.wave === 0 && S.towers.length === 1) hint("塔放好了。再用<b>隔板</b>把路线绕长一点，然后点「开始第 1 波」。");
  } else return false;
  repathEnemies(); updateHUD(); updateShop(); updatePreview();
  if (S.pathLen > 26) toast("路线 " + S.pathLen + " 格：敌人抄近道加速 +" + Math.round((pathSpeedMul() - 1) * 100) + "%");
  return true;
}

function tryMerge(a, b) {
  if (a === b) return false;
  if (!mergeAllowed()) { toast("合成/融合第 4 波解锁（教学中）"); return false; }
  if (S.inMeeting > 0) { toast("正在开会，不能合成"); return false; }
  pushUndo();
  if (a.type === b.type && a.level === b.level && b.level < 3) {
    b.level++; b.invested += a.invested; b.born = S.time;
    S.towers = S.towers.filter(function (t) { return t !== a; });
    S.selTower = b; S.stats.merges++;
    burst(b.x, b.y, "#ffd166", 26, 140);
    floater(b.x, b.y - 36, TOWERS[b.type].name + " " + b.level + " 星!", "#ffd166", true);
    if (window.AudioFX) AudioFX.merge();
    say("合成成功！");
    repathEnemies(); updateSelPanel(); updateSynNext(); return true;
  }
  var f = fusionOf(a.type, b.type);
  if (f && fusionAllowed() && !TOWERS[a.type].fusion && !TOWERS[b.type].fusion) {
    b.type = f; b.level = Math.max(a.level, b.level); b.invested += a.invested; b.born = S.time;
    S.towers = S.towers.filter(function (t) { return t !== a; });
    S.selTower = b; S.stats.fusions++;
    burst(b.x, b.y, TOWERS[f].color, 40, 190, true);
    S.shake = Math.min(6, Math.max(S.shake, 4)); doHitstop(0.06);
    S.fusionFx = { x: b.x, y: b.y, t: 0.36, color: TOWERS[f].color };
    floater(b.x, b.y - 40, "融合：" + TOWERS[f].name + "!", "#ffd166", true);
    if (window.AudioFX) AudioFX.fusion();
    say("这都能拼出来？！", 2);
    toast("合成/融合成功：" + TOWERS[f].name + "——" + TOWERS[f].desc);
    repathEnemies(); updateSelPanel(); updateSynNext(); return true;
  }
  S.undoSnap = null; $("undoBtn").disabled = true;
  return false;
}

/* ============ 开波与出怪 ============ */
function startWave() {
  if (S.state !== "playing" || S.active || S.wave >= 12) return;
  if (S.contractPending) { toast("先签一份双合同再开波（在右侧情报下方二选一）"); say("合同还没签呢。", 2); return; }
  ensureAudio();
  var earlyBonus = 0;
  if (S.prepStart > 0) {
    var elapsed = S.time - S.prepStart;
    if (elapsed < 15) earlyBonus = Math.round((15 - elapsed) * 1.2);
  }
  S.wave++; S.active = true; S.cleanupToasted = false; S.moyuWaveEarned = 0; S.moyuStreak = 0;
  if (S.wave === 8) { S.freeMoves = 0; S.moveSel = null; }
  S.waveLeaks = 0; S.waveAccident = false;
  var alloc = filterAllocSplit(filterBandwidth());
  S.guardLeft = alloc.guard; S.phishLeft = alloc.phish; S.filterLeft = S.guardLeft;
  if (earlyBonus > 0) { S.beans += earlyBonus; setTimeout(function () { toast("提前开波奖励 +" + earlyBonus + " 豆"); }, 60); }
  if (S.tutorial && S.wave >= 6) {
    S.tutorial = false; save.tutorialDone = true; persist();
    setTimeout(function () { toast("教学完成：融合也解锁了，全部系统开放"); }, 400);
  }
  S.queue = buildQueue(S.wave).map(function (t) { return { type: t, wave: S.wave }; });
  if (S.tutorial && S.wave === 1) {
    S.queue = []; for (var qi = 0; qi < 10; qi++) S.queue.push({ type: "mail", wave: 1, hpMul: 0.5 });
  }
  if (S.rank >= 2 && S.wave >= 2) S.queue.push({ type: "important", wave: S.wave });
  if (S.contract && S.contract.impPlus) for (var ci = 0; ci < S.contract.impPlus; ci++) S.queue.push({ type: "important", wave: S.wave });
  if (S.rank >= 3 && S.wave >= 6) S.queue.push({ type: "meeting", wave: S.wave });
  if (S.rank >= 3 && S.wave === 5) S.queue.push({ type: "agenda", wave: S.wave });
  if (S.affix && S.affix.meeting && S.wave >= 5) for (var i = 0; i < S.affix.meeting; i++) S.queue.push({ type: "meeting", wave: S.wave });
  S.spawnTimer = 0.24;
  S.ctrlzLeft = cardCount("ctrlz") + (unlocks().some(function (x) { return x.ctrlz; }) ? 1 : 0);

  if (window.JuiceFX) {
    if (S.wave === 12) JuiceFX.showBanner("⚠ 17:30 老板亲自查岗", "三阶段变招 · 冷淡的「不」最克他", "#c0392b");
    else JuiceFX.showBanner("第 " + S.wave + " 波 · " + CLOCK[S.wave - 1] + " " + WAVE_NAME[S.wave - 1],
      S.affix && S.affix.mirror ? "工位搬迁日 · 镜像棋盘" : "", "#0e7c6b");
  }
  if (!window.JuiceFX) toast(CLOCK[S.wave - 1] + " 第 " + S.wave + " 波 · " + WAVE_NAME[S.wave - 1]);
  if (S.wave === 1) hint(S.tutorial ? "敌人沿虚线走。这一波只有邮件怪，咖啡机+家具绕路线就够了。" : "敌人沿虚线走。<b>点按摸鱼</b>攒豆，老板视线扫到工位时记得切回装忙。");
  if (S.wave === 2) { hint("新资源登场：<b>过滤带宽预分配</b>。金色<b>重要邮件</b>要放行，红色<b>钓鱼邮件</b>必须拦。"); say("新资源：过滤带宽，备战时先分配。", 2); }
  if (S.wave === 3) { hint("新资源登场：<b>可疑度 + 勇气</b>。持续摸鱼倍率最高 ×1.85；老板盯上时极限切回装忙触发「险些被抓」！「说不」技能也解锁了。"); say("新资源：可疑度和勇气，摸鱼别被老板看见。", 2); }
  if (S.wave === 4) hint("商店全开，合成解锁：商店已<b>保底同名塔</b>，点两座同类同星塔合成升星。");
  if (S.wave === 6) {
    hint("融合解锁：点一座塔再点配方塔会先预览成品。本波合同：<b>" + (S.contract ? S.contract.name : "") + "</b>。");
    S.beans += 50; setTimeout(function () { toast("下午茶保底豆包 +50 豆，中段不断粮"); }, 700);
  }
  if (S.wave === 4 || S.wave === 7) hint("<b>会议邀请 · 可选参加</b>来了：放行只扣 1 专注；打掉掉豆+勇气充能。");

  var rule = waveRuleFor(S.wave);
  if (rule && rule.kind === "hr") {
    S.hrWave = S.wave;
    setTimeout(function () { toast("HR 约谈：「我们聊聊」——本波摸鱼收益减半"); say("好的好的，我这就改…", 2); if (window.AudioFX) AudioFX.warn(660); }, 600);
  }
  if (window.AudioFX) AudioFX.waveStart(S.wave === 12);
  if (S.wave === 12) say("老板来了？！", 3);

  saveSnapshot();
  updateHUD(); updatePreview(); updateWaveBtn();
}

function spawnEnemy(type, wave, atPos, opts) {
  opts = opts || {};
  var base = ENEMIES[type], m = mods();
  var hp = base.hp * (type === "boss" ? 1 : hpScale(wave)) * (opts.hpMul || 1) * rankHpMul();
  if (type === "boss" && S.rank >= 3) hp *= 1.15;
  if (type === "phishing" && S.rank >= 2) hp *= 1.50;
  if (type === "meeting") hp *= m.meetingHp;
  if (type === "agenda") hp *= m.agendaHp;
  if (type === "agenda" && S.rank >= 2) hp *= 1.14;
  if (type === "agenda" && S.rank >= 3) hp *= 1.05;
  var startPos = atPos || { x: spawnOriginX(), y: (START.gy + 0.5) * CELL };
  var cell = atPos ? { gx: clamp(Math.floor(atPos.x / CELL), 0, COLS - 1), gy: clamp(Math.floor(atPos.y / CELL), 0, ROWS - 1) } : START;
  var path = makePathPoints(startPos, cell);
  if (!path) return null;
  var e = {
    type: type, wave: wave, hp: hp, maxHp: hp,
    speed: base.speed * 1.14 * (0.94 + rng() * 0.12) * (1 + wave * 0.018) * m.enemySpeed * (type === "phishing" && S.rank >= 2 ? 1.16 : 1),
    reward: Math.round(base.reward * m.rewardMul * (type === "meeting" ? m.meetingReward : type === "agenda" ? m.agendaReward : 1)),
    leak: base.leak, r: base.r, path: path, d: 0, x: startPos.x, y: startPos.y, ang: 0,
    slowUntil: 0, slowFactor: 1, stunUntil: 0, seed: rng() * 10, flash: 0, dead: false, phase: 0,
    protected: false, agendaIdx: 0, agendaDmg: 0, agendaMsgT: 0, agendaHeal: 0, reCount: opts.reCount || 0
  };
  if (type === "important" && S.filterAlloc !== 3 && S.guardLeft > 0) {
    e.protected = true; S.guardLeft--; S.filterLeft = S.guardLeft;
  } else if (type === "important" && S.filterAlloc !== 3 && S.bwWarnedWave !== S.wave) {
    S.bwWarnedWave = S.wave;
    if (window.AudioFX) AudioFX.bandwidth();
    stamp(clamp(e.x + (isMirrored() ? -60 : 60), 80, W - 80), 70, "带宽耗尽", "#b97a12");
    toast("过滤带宽耗尽：这封重要邮件无保护，别让塔误删它！");
    say("带宽没了，小心金色邮件！", 3);
  }
  if (type === "phishing" && S.filterAlloc !== 3 && S.phishLeft > 0) { e.flagged = true; S.phishLeft--; }
  var p = posOnPath(path, 0); e.x = p.x; e.y = p.y;
  S.enemies.push(e); return e;
}

function damageEnemy(e, dmg, srcType) {
  if (e.dead) return;
  var m = mods();
  if (e.type === "agenda" && TOWERS[srcType]) {
    var ag = agendaAt(e.agendaIdx);
    if (ag.weak.indexOf(srcType) >= 0) {
      e.agendaDmg += dmg;
      if (e.agendaDmg >= e.maxHp / 4 && e.agendaIdx < 3) {
        e.agendaIdx++; e.agendaDmg = 0;
        floater(e.x, e.y - 42, "议程通过 → " + agendaAt(e.agendaIdx).label + "（用" + agendaAt(e.agendaIdx).hint + "）", "#c9b8f0", true);
        S.beans += 6; if (window.AudioFX) AudioFX.agendaPass();
      }
    } else {
      dmg *= 0.3;
      var heal = Math.min(e.maxHp * 0.015, Math.max(0, e.maxHp * 0.15 - (e.agendaHeal || 0)));
      e.agendaHeal = (e.agendaHeal || 0) + heal;
      e.hp = Math.min(e.maxHp, e.hp + heal);
      if (S.time > e.agendaMsgT) {
        e.agendaMsgT = S.time + 1.6;
        floater(e.x, e.y - 42, "跑题了! 当前议程「" + ag.label + "」要用" + ag.hint, "#ffb3ab", true);
        stamp(e.x, e.y - 64, "跑题了", "#5d4385");
        if (window.AudioFX) AudioFX.agendaWrong();
      }
    }
  }
  if (e.vulnUntil && S.time < e.vulnUntil && srcType !== "cat") dmg *= (e.type === "boss" || e.type === "agenda") ? 1.125 : 1.25;
  if (TOWERS[srcType]) S.stats.dmgBy[srcType] = (S.stats.dmgBy[srcType] || 0) + dmg;
  if (m.docResist && e.type === "doc" && srcType !== "printer" && srcType !== "fountain" && srcType !== "minutes") dmg *= 0.4;
  e.hp -= dmg; e.flash = 0.09;

  if (e.type === "boss") {
    var frac = e.hp / e.maxHp, ph = frac < 0.25 ? 3 : frac < 0.5 ? 2 : frac < 0.75 ? 1 : 0;
    if (ph > e.phase) {
      e.phase = ph; S.shake = Math.min(6, Math.max(S.shake, 5)); doHitstop(0.07);
      stamp(e.x, e.y - 72, "时钟猛跳 · 阶段" + (ph + 1), "#c0392b");
      if (ph === 1) {
        var fk = Object.keys(S.furn);
        if (fk.length) {
          delete S.furn[pick(fk)]; repathEnemies();
          toast("老板推开一件隔板，路线变了！下一阶段 50%：冻结最强塔");
        } else toast("老板摇人了！下一阶段 50%：冻结最强塔");
        for (var i = 0; i < 2; i++) spawnEnemy("mail", S.wave, { x: e.x - 10 - i * 16, y: e.y });
      } else if (ph === 2) {
        var best = null, bestDps = -1;
        S.towers.forEach(function (t) { var st = towerStats(t), dps = st.dmg * st.rate; if (dps > bestDps) { bestDps = dps; best = t; } });
        if (best) {
          best.frozen = S.time + 4;
          floater(best.x, best.y - 38, "被拉去开短会!", "#ff8a80", true);
          toast("老板冻结了" + TOWERS[best.type].name + " 4 秒并加速 30%！");
        }
      } else if (ph === 3) {
        toast("老板：「全员抄送！」Reply-All 潮来了");
        for (var j = 0; j < 3; j++) spawnEnemy("replyall", S.wave, { x: e.x - 12 - j * 18, y: e.y });
      }
      if (window.AudioFX) AudioFX.warn(196);
    }
  }
  if (e.hp > 0) return;
  e.dead = true;
  if (e.type === "important") {
    S.stats.importantBad++; S.focus -= 2; S.score = Math.max(0, S.score - 150); S.flash = 0.3; S.mood = 1.4;
    S.impStreak = 0; S.ccTimer = 8; S.suspicion = Math.min(100, S.suspicion + 35);
    floater(e.x, e.y - 24, "误删! 已抄送全组", "#ff8a80", true);
    stamp(e.x, e.y - 58, "已抄送全组", "#c0392b"); S.waveAccident = true;
    toast("误删领导邮件：全塔攻速 -20% 持续 8 秒，老板可疑度 +35");
    say("完了，抄送全组了…", 3); if (window.AudioFX) AudioFX.cc(); fxEvent("bad", e.x, e.y, "#e8b34b");
    if (S.focus <= 0) gameOver(false);
    updateHUD(); return;
  }
  S.kills++; S.combo++; S.comboTimer = 2; S.bestCombo = Math.max(S.bestCombo, S.combo);
  if ([3, 5, 8, 12, 20].indexOf(S.combo) >= 0) {
    S.rings.push({ x: e.x, y: e.y, r: 8, max: 52, life: 0.4, color: "#ffd166" });
    floater(e.x, e.y - 46, S.combo + " 连处理!", "#ffd166", true);
    if (S.combo >= 8) cheer();
  }
  if (e.type === "invite") {
    S.stats.inviteKills++;
    ["cold", "rage", "slack"].forEach(function (k) { S.skills[k] = Math.max(0, S.skills[k] - 8); });
    floater(e.x, e.y - 40, "会议取消!「说不」充能", "#a8e6cf", true); say("这个会，不开了。", 2);
  }
  var comboMul = 1 + Math.min(S.combo, 20) * 0.015;
  var gain = e.reward + (srcType === "fountain" ? 2 : 0);
  if (e.type === "phishing") {
    ["cold", "rage", "slack"].forEach(function (k) { S.skills[k] = Math.max(0, S.skills[k] - 3); });
    floater(e.x, e.y - 40, "识破钓鱼，「说不」充能", "#a8e6cf");
  }
  S.beans += gain; S.score += Math.round((e.reward * 10 + S.wave * 2) * comboMul);
  if (e.reCount > 0) S.stats.reKills++;
  fxEvent(e.type === "boss" ? "boss" : e.type === "agenda" ? "elite" : S.combo >= 10 ? "combo" : "kill",
    e.x, e.y, e.type === "boss" ? "#ffd166" : "#cfe8dd");
  floater(e.x, e.y - 18, "+" + gain + " 豆" + (S.combo >= 8 ? " ×" + S.combo + "连" : ""), "#ffe08a", e.type === "boss" || S.combo >= 15);
  if (window.AudioFX) AudioFX.coin(S.combo);
  if (e.type === "replyall") {
    for (var i = 0; i < 3; i++) { var mini = spawnEnemy("mini", e.wave, { x: e.x + (i - 1) * 14, y: e.y + (i % 2) * 10 }); if (mini) mini.d = 0; }
    floater(e.x, e.y - 38, "分裂成 3 封!", "#ffb3ab");
  }
  if (cardCount("readignore") && rng() < 0.18 * cardCount("readignore")) {
    S.enemies.forEach(function (o) {
      if (!o.dead && o !== e && o.type !== "important" && dist(o.x, o.y, e.x, e.y) < 95) o.stunUntil = Math.max(o.stunUntil, S.time + 1.6);
    });
    floater(e.x, e.y - 40, "已读不回", "#a8e6cf");
  }
  if (e.type === "boss") { S.shake = 6; doHitstop(0.09); toast("老板被劝退了！"); say("老板慢走，不送！", 3); if (window.AudioFX) AudioFX.good(); }
  updateHUD(); updateShop(); updateSelPanel();
}

function arrive(e) {
  e.dead = true;
  var fx = deskFloaterX(), fy = (GOAL.gy + 0.5) * CELL - 52;
  if (e.type === "invite") {
    S.stats.declined++; S.focus -= 1; S.mood = 0.8;
    floater(fx, fy, "婉拒会议 专注-1", "#c9b8f0", true);
    toast("婉拒会议邀请：专注 -1，没进会就是胜利"); say("这个会我就不参加了。", 2);
    if (window.AudioFX) AudioFX.beep(660, 0.14, "sine", 0.05, -180); updateHUD();
    if (S.focus <= 0) gameOver(false);
    return;
  }
  if (e.type === "important") {
    S.stats.importantOk++; S.impStreak++;
    var gain = Math.round((14 + S.wave + (cardCount("archive") ? 16 : 0)) * mods().impBeansMul * (S.rank >= 2 ? 0.7 : 1));
    var streakBonus = S.impStreak >= 2 ? 8 * S.impStreak : 0;
    S.beans += gain + streakBonus;
    S.focus = Math.min(S.maxFocus + 4, S.focus + 1 + (cardCount("pinmail") ? 1 : 0));
    S.score += (cardCount("pinmail") ? 240 : 120) + streakBonus * 5;
    ["cold", "rage", "slack"].forEach(function (k) { S.skills[k] = Math.max(0, S.skills[k] - 6); });
    floater(fx, fy, "✓已盖章送达 +" + (gain + streakBonus) + "豆 专注+1" + (S.impStreak >= 2 ? " 连对×" + S.impStreak : ""), "#ffd166", true);
    say("领导的邮件，稳妥。"); if (window.AudioFX) AudioFX.good(); updateHUD(); updateShop(); return;
  }
  if (S.ctrlzLeft > 0 && e.type !== "boss") {
    S.ctrlzLeft--; e.dead = false;
    var p = makePathPoints({ x: spawnOriginX(), y: (START.gy + 0.5) * CELL }, START);
    e.path = p; e.d = 0; e.hp = Math.max(e.hp, e.maxHp * 0.4);
    floater(fx, fy, "Ctrl+Z 撤销!", "#a8e6cf", true);
    say("撤回！当没发生过。"); if (window.AudioFX) AudioFX.beep(880, 0.15, "sine", 0.06, -300); return;
  }
  S.stats.leaks++; S.stats.leakBy[e.type] = (S.stats.leakBy[e.type] || 0) + 1; S.focus -= e.leak; S.waveLeaks++;
  S.leakHighlightUntil = S.time + 2.5;
  var leakWhy = e.type === "phishing" ? "钓鱼邮件漏了！它会锁塔——优先索敌的塔要够多。" :
    e.type === "agenda" ? "议程怪进会了！按议程顺序用对应塔打。" :
    e.type === "meeting" ? "会议怪太肉了，补减速或冷淡的「不」拖住它。" :
    e.hp > e.maxHp * 0.5 ? "火力不够：" + ENEMIES[e.type].name + "残血还多，补塔或升星。" :
    S.pathLen < 18 ? "路线太短（" + S.pathLen + " 格）：多用家具把敌人绕远。" :
    "就差一点：" + ENEMIES[e.type].name + "残血漏过，补一座溅射或减速收尾。";
  if (e.type === "agenda") {
    S.inMeeting = 10; S.meetingDrain = 0;
    toast("被拉进会了！10 秒不能建塔，专注持续流失"); say("这个会…非开不可吗？", 3);
  }
  S.shake = Math.min(6, 3 + e.leak * 1.2); S.flash = 0.35; S.mood = 1.4; S.combo = 0;
  say(leakWhy, 3);
  floater(fx, fy, "专注 -" + e.leak, "#ff8a80", true);
  if (window.AudioFX) AudioFX.bad();
  if (e.type === "phishing") {
    S.stats.phishingLeak++;
    var alive = S.towers.filter(function (t) { return t.frozen <= S.time; });
    if (alive.length) {
      var t = pick(alive), freezeSec = S.rank >= 2 ? 8 : 5;
      t.frozen = S.time + freezeSec;
      floater(t.x, t.y - 36, "账号被锁!", "#ff8a80", true);
      toast("钓鱼邮件得逞：" + TOWERS[t.type].name + " 被冻结 " + freezeSec + " 秒");
    }
  }
  updateHUD();
  if (S.focus <= 0) gameOver(false);
}

function openShortcut() {
  var base = currentPath(), baseLen = base ? base.length : 0, best = null, bestLen = 1e9;
  Object.keys(S.furn).forEach(function (k) {
    if (towerAt(+k.split(",")[0], +k.split(",")[1])) return;
    var saved = S.furn[k]; delete S.furn[k];
    var pth = currentPath(); S.furn[k] = saved;
    if (pth && pth.length < bestLen) { bestLen = pth.length; best = k; }
  });
  if (best && bestLen < baseLen) {
    var parts = best.split(",");
    S.shortcutCell = { gx: +parts[0], gy: +parts[1] };
    delete S.furn[best];
  } else S.shortcutCell = { gx: isMirrored() ? 6 : 5, gy: 4 };
  S.freeMoves = 3; S.moveSel = null;
  repathEnemies();
  toast("同事抄近道！路线缩到 " + S.pathLen + " 格——免费移 3 件家具重新封堵");
  say("谁把隔板搬走了？！", 3); if (window.AudioFX) AudioFX.agendaWrong();
  hint("<b>同事抄近道</b>：红虚线格是捷径。免费移动家具 <b>3</b> 次：点一件家具再点空格放下。");
}

/* ============ 交互式「下午茶」三选一事件（第4波 & 第8波） ============ */
function openTeaEvent(waveNum) {
  var ev = TEA_EVENTS[waveNum];
  if (!ev || (S.teaDone && S.teaDone[waveNum])) return false;
  $("teaTitle").textContent = ev.title;
  $("teaSub").textContent = ev.sub;
  var box = $("teaCards"); box.innerHTML = "";
  ev.choices.forEach(function (ch) {
    var b = document.createElement("button");
    b.className = "tea-card";
    b.innerHTML = '<span class="tag">' + ch.tag + '</span>' +
      '<span class="tea-ic">' + ch.icon + '</span>' +
      '<span class="nm">' + ch.name + '</span>' +
      '<span class="ds">' + ch.desc + '</span>';
    b.addEventListener("click", function () {
      ensureAudio();
      var ef = ch.effect || {};
      var tb = S.teaBuff || (S.teaBuff = emptyTeaBuff());
      if (ef.dmg) tb.dmg *= ef.dmg;
      if (ef.rate) tb.rate *= ef.rate;
      if (ef.range) tb.range += ef.range;
      if (ef.crit) tb.crit += ef.crit;
      if (ef.moyuMul) tb.moyuMul *= ef.moyuMul;
      if (ef.moyuCap) tb.moyuCap += ef.moyuCap;
      if (ef.suspMul) tb.suspMul *= ef.suspMul;
      if (ef.cdMul) tb.cdMul *= ef.cdMul;
      if (ef.rewardMul) tb.rewardMul *= ef.rewardMul;
      if (ef.beansNow) S.beans += ef.beansNow;
      if (ef.focusNow) S.focus = Math.min(S.maxFocus + 4, S.focus + ef.focusNow);
      if (ef.resetSkills) ["cold", "rage", "slack"].forEach(function (k) { S.skills[k] = 0; });
      tb.picked.push(ch.name);
      S.teaDone[waveNum] = ch.id;
      $("teaOverlay").hidden = true;
      S.prepStart = S.time;
      if (window.AudioFX) AudioFX.teaPick();
      toast("下午茶到手：「" + ch.name + "」生效！");
      say("喝口" + ch.name + "，继续搬砖！", 2);
      saveSnapshot();
      updateOwned(); updateHUD(); updateShop(); updateSelPanel(); updateSkills(); updateWaveBtn();
    });
    box.appendChild(b);
  });
  $("teaOverlay").hidden = false;
  return true;
}

function waveCleared() {
  S.active = false;
  moyuOff();
  S.waveResults[S.wave - 1] = S.waveAccident ? "red" : S.waveLeaks > 0 ? "yellow" : "green";
  var bonus = 18 + S.wave * 3 + 26 * cardCount("early");
  S.beans += bonus; S.score += S.wave * 30;
  if (S.wave === 4) { S.focus = Math.min(S.maxFocus + 4, S.focus + 3); toast("午休回血：专注 +3，清场 +" + bonus + " 豆"); }
  else toast(CLOCK[S.wave - 1] + " 守住了！清场奖励 " + bonus + " 豆");
  say(pick(["又守住一波！", "守住了，喝口水。", "这一波拿下。", "工位还在，人在。"]), 1);
  if (window.AudioFX) AudioFX.good();
  S.contract = null; S.demand = null;
  if (S.wave === 5 || S.wave === 8) {
    var nw = S.wave + 1;
    S.contractPending = { wave: nw, options: CONTRACTS[nw] };
  } else if (S.wave === 7) {
    openShortcut();
  } else if ([2, 10].indexOf(S.wave) >= 0 && !waveRuleFor(S.wave + 1)) {
    S.demand = DEMANDS[S.demandSeq[S.demandIdx++ % S.demandSeq.length]];
  }
  S.prepStart = S.time;
  rollShop(); updateHUD(); updateShop(); updatePreview(); updateWaveBtn(); updateSelPanel(); updateSkills();
  if (S.wave >= 12) { gameOver(true); return; }
  saveSnapshot();
  if (S.wave === 4 || S.wave === 8) {
    openTeaEvent(S.wave);
  } else if ([1, 3, 5, 7, 9, 11].indexOf(S.wave) >= 0 && !(S.rank >= 4 && S.wave === 11)) {
    openDraft();
  } else {
    hint(S.rank >= 4 && S.wave === 11
      ? "锅王职级：第 11 波没有尾抽，把豆子花在终局豆汇上，准备迎老板。"
      : '调整迷宫，<b>备战倒计时 15 秒内开波最高 <span class="nowrap">+18&nbsp;豆</span></b>，可边打边布。');
  }
}

function draftWeight(c) {
  if (c.tag === "万能") return leadingTag() ? 2.0 : 0.7;
  var n = rawTagCount(c.tag), w = n >= 2 ? 2.2 : n >= 1 ? 1.8 : 1;
  if (leadingTag() === c.tag && n > 0) w *= 1.3;
  if (S.draftCount >= 3 && leadingTag() === c.tag && n > 0) w *= 1.4;
  return w;
}

function openDraft() {
  S.draftCount++;
  var lockedTag = null;
  ["咖啡", "摸鱼", "行政", "加班"].forEach(function (t) { if (tagCount(t) >= 4) lockedTag = t; });
  var pool = CARDS.filter(function (c) { return cardCount(c.id) < (c.max || 3) && (!lockedTag || c.tag === lockedTag || c.tag === "万能"); });
  if (S.draftCount === 1) {
    var immediate = ["espresso", "sugar", "refill", "reimburse", "early", "ragekb", "coldbrew"];
    pool = pool.filter(function (c) { return immediate.indexOf(c.id) >= 0; });
  }
  var choices = [];
  if (S.draftCount >= 3 && leadingTag()) {
    var lead = pool.filter(function (c) { return c.tag === leadingTag() || c.tag === "万能"; });
    if (lead.length) { var g = lead[ri(lead.length)]; choices.push(g); pool = pool.filter(function (c) { return c !== g; }); }
  }
  while (choices.length < 3 && pool.length) {
    var total = 0; pool.forEach(function (c) { total += draftWeight(c); });
    var roll = rng() * total, idx = 0;
    for (var i = 0; i < pool.length; i++) { roll -= draftWeight(pool[i]); if (roll <= 0) { idx = i; break; } }
    choices.push(pool.splice(idx, 1)[0]);
  }
  var foldAmt = 38 + S.wave * 4 + 20 * cardCount("archive") + (S.foldBonus || 0);
  var foldBtn = $("foldBtn");
  foldBtn.textContent = "都不拿，折成 " + foldAmt + " 豆（约一座便宜塔）";
  foldBtn.onclick = function () {
    ensureAudio(); S.beans += foldAmt; S.stats.folds++;
    $("draftOverlay").hidden = true; S.prepStart = S.time;
    toast("折豆 +" + foldAmt + "，留着买塔/融合"); if (window.AudioFX) AudioFX.coin(4);
    say("这张不要，折豆。", 1);
    saveSnapshot();
    updateOwned(); updateHUD(); updateShop(); updateSelPanel();
    hint("折豆到手。商店已补货，调整迷宫后开始 <b>" + CLOCK[S.wave] + "</b> 第 " + (S.wave + 1) + " 波。");
  };
  var box = $("draftCards"); box.innerHTML = "";
  $("draftSub").textContent = S.draftCount === 1
    ? CLOCK[S.wave - 1] + " 守住了！茶水间补给：选一张立刻变强（第 1/6 次）。"
    : CLOCK[S.wave - 1] + " 守住了。选一张本局生效（第 " + S.draftCount + "/6 次），或都不拿折成豆子。" + (lockedTag ? "已站队「" + lockedTag + "流」。" : "");
  choices.forEach(function (c) {
    var b = document.createElement("button"); b.className = "draft-card";
    b.innerHTML = '<span class="tag">' + (S.draftCount === 1 ? c.tag + "流 · 即时强化" : c.tag === "万能" ? "万能 · 计入" + (leadingTag() || "领先") + "流" : c.tag + "流") + '</span><span class="nm">' + c.name + "</span>" +
      '<span class="ds">' + c.desc + "</span>" +
      (cardCount(c.id) ? '<span class="own">已拥有 ×' + cardCount(c.id) + "，可叠加</span>" : "") +
      '<span class="own">' + (S.draftCount === 1 ? "立刻生效，下一波就能感觉到" : c.tag === "万能"
        ? "计入「" + (leadingTag() || "领先") + "」：" + (leadingTag() ? tagCount(leadingTag()) : 0) + " → " + ((leadingTag() ? tagCount(leadingTag()) : 0) + 1)
        : c.tag + "标签 " + tagCount(c.tag) + " → " + (tagCount(c.tag) + 1) +
        (tagCount(c.tag) + 1 === 2 ? "，解锁羁绊Ⅰ：" + SYNERGY[c.tag][2] :
         tagCount(c.tag) + 1 === 4 ? "，解锁羁绊Ⅱ：" + SYNERGY[c.tag][4] + "，并站队锁定" :
         "（羁绊Ⅰ：" + SYNERGY[c.tag][2] + "）")) + "</span>";
    b.addEventListener("click", function () {
      ensureAudio(); S.cards[c.id] = cardCount(c.id) + 1;
      if (c.id === "toilet") S.focus = Math.min(S.maxFocus + 4, S.focus + 3);
      $("draftOverlay").hidden = true; S.prepStart = S.time;
      toast("获得「" + c.name + "」"); if (window.AudioFX) AudioFX.good();
      saveSnapshot();
      updateOwned(); updateHUD(); updateShop(); updateSelPanel();
      hint(S.wave === 3 ? "补给到手。商店已<b>保底一张同名塔</b>（金框），买下后可合成升星。" :
        "茶水间补给到手。调整迷宫后开始 <b>" + CLOCK[S.wave] + "</b> 第 " + (S.wave + 1) + " 波。");
    });
    box.appendChild(b);
  });
  $("draftOverlay").hidden = false;
}

/* ============ 老板巡查与「险些被抓」 ============ */
function bossPatrolPos() {
  var per = 2 * (W + H), speed = 52 * (S.affix && S.affix.patrol ? S.affix.patrol : 1);
  var d = (S.bossPatrol.t * speed) % per, x, y, ang;
  if (d < W) { x = d; y = -6; ang = Math.PI / 2; }
  else if (d < W + H) { x = W + 6; y = d - W; ang = Math.PI; }
  else if (d < 2 * W + H) { x = W - (d - W - H); y = H + 6; ang = -Math.PI / 2; }
  else { x = -6; y = H - (d - 2 * W - H); ang = 0; }
  return { x: x, y: y, ang: ang };
}
function bossSeesDesk() {
  var b = bossPatrolPos(), dx = (GOAL.gx + 0.5) * CELL, dy = (GOAL.gy + 0.5) * CELL;
  var d = dist(b.x, b.y, dx, dy); if (d > 330) return false;
  var want = Math.atan2(dy - b.y, dx - b.x);
  var diff = Math.abs(((want - b.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return diff < 0.62;
}

/* 险些被抓奖励：摸鱼中被老板盯上或可疑度 ≥55% 时极限切回装忙触发 */
function awardNearMiss() {
  if (!S || S.state !== "playing" || !S.active || !moyuAllowed()) return false;
  if (S.nearMissCd > S.time) return false;
  var sees = bossSeesDesk();
  if (!sees && S.suspicion < 55) return false;
  S.nearMissCd = S.time + 8;
  S.stats.nearMisses = (S.stats.nearMisses || 0) + 1;
  S.beans += 12; S.score += 120;
  ["cold", "rage", "slack"].forEach(function (k) { S.skills[k] = Math.max(0, S.skills[k] - 3); });
  var fx = deskFloaterX(), fy = (GOAL.gy + 0.5) * CELL - 76;
  floater(fx, fy, "险些被抓! +12豆 · 勇气充能", "#ffd166", true);
  stamp(fx, fy - 24, "险些被抓", "#d98a12");
  say("呼——差点被老板看见！", 2);
  if (window.AudioFX) AudioFX.nearMiss();
  updateHUD(); updateShop(); updateSkills();
  return true;
}

function useSkill(kind) {
  if (S.state !== "playing" || S.skills[kind] > 0 || tutStage() < 3) return;
  ensureAudio();
  var m = mods(), base = { cold: 26, rage: 38, slack: 38 }[kind];
  var alive = S.enemies.filter(function (e) { return !e.dead; });
  function skipAgenda() {
    alive.filter(function (e) { return e.type === "agenda"; }).forEach(function (e) {
      if (e.agendaIdx < 3) {
        e.agendaIdx++; e.agendaDmg = 0;
        floater(e.x, e.y - 42, "跳过议程 → " + agendaAt(e.agendaIdx).label, "#c9b8f0", true);
      }
      damageEnemy(e, e.maxHp / 4, "skill");
    });
  }
  if (kind === "cold") {
    var cands = alive.filter(function (e) { return e.type !== "important"; });
    if (!cands.length) { toast("场上只有重要邮件，冷淡的「不」不会误伤它"); return; }
    cands.sort(function (a, b) {
      var pa = (a.type === "boss" || a.type === "agenda" || a.type === "meeting") ? -1e9 : (a.path.len - a.d);
      var pb = (b.type === "boss" || b.type === "agenda" || b.type === "meeting") ? -1e9 : (b.path.len - b.d);
      return pa - pb;
    });
    var t = cands[0], big = (t.type === "boss" || t.type === "agenda" || t.type === "meeting");
    t.stunUntil = S.time + (big ? 4.5 : 3.2); t.slowUntil = S.time + 7; t.slowFactor = 0.3;
    if (hasUnlock("coldVariant")) alive.forEach(function (e) {
      if (e !== t && e.type !== "important") { e.slowUntil = Math.max(e.slowUntil, S.time + 2); e.slowFactor = Math.min(e.slowFactor, 0.7); }
    });
    if (t.type === "boss") damageEnemy(t, 90, "skill");
    skipAgenda();
    floater(t.x, t.y - 36, "不。", "#a8d8f0", true); say("不。", 2); stamp(t.x, t.y - 64, "不。", "#3a5a8c");
    burst(t.x, t.y, "#a8d8f0", 16, 90); if (window.AudioFX) AudioFX.skillCold();
  } else if (kind === "rage") {
    S.shake = 6; doHitstop(0.07); say("不！！！", 2); stamp(W / 2, H / 2 - 70, "不！！！", "#c0392b");
    floater(W / 2, H / 2 - 30, "不！！！", "#ff8a80", true);
    alive.slice().forEach(function (e) {
      if (e.type === "boss") { floater(e.x, e.y - 46, "对老板无效…", "#ffb3ab", true); return; }
      if (e.type !== "important") { e.d = Math.max(0, e.d - 95); damageEnemy(e, 55 + S.wave * 9, "rage"); }
    });
    skipAgenda();
    if (window.AudioFX) AudioFX.skillRage();
  } else {
    var cands2 = alive.filter(function (e) { return e.type !== "boss" && e.type !== "important" && e.reCount < 2; });
    if (!cands2.length) { toast("没有可甩锅的敌人（金色重要邮件和老板甩不掉）"); return; }
    cands2.sort(function (a, b) { return (a.path.len - a.d) - (b.path.len - b.d); });
    var t2 = cands2[0];
    t2.reCount++; S.stats.forwards++;
    t2.maxHp = Math.round(t2.maxHp * 1.15);
    t2.hp = Math.min(t2.maxHp, t2.hp + t2.maxHp * 0.15 / 1.15);
    var p = makePathPoints({ x: spawnOriginX(), y: (START.gy + 0.5) * CELL }, START);
    if (p) { t2.path = p; t2.d = 0; t2.x = spawnOriginX(); t2.y = (START.gy + 0.5) * CELL; }
    t2.stunUntil = 0; t2.slowUntil = 0;
    floater(W / 2, H / 2 - 30, "Re: 转发给下一个人…", "#ffb3ab", true);
    say("这个需求，转发一下。", 2);
    burst(clamp(t2.x + (isMirrored() ? -40 : 40), 40, W - 40), t2.y, "#ffb3ab", 16, 100);
    if (window.AudioFX) AudioFX.skillSlack();
    if (t2.type === "phishing") {
      for (var i = 0; i < 2; i++) spawnEnemy("mini", t2.wave, { x: clamp(t2.x + (isMirrored() ? -40 : 40) + (i ? 16 : -16), 30, W - 30), y: t2.y });
      toast("钓鱼邮件被转发分裂成 2 封小邮件！本体 Re: 回锅血量 +15%");
    } else toast("已甩锅：" + ENEMIES[t2.type].name + " 被踢回入口变 Re:，血量 +15% 回锅");
  }
  S.skills[kind] = base * m.cdMul; S.stats.saysNo++;
  updateSkills(); updateHUD();
}

/* ============ 主逻辑更新 ============ */
function update(dt) {
  S.time += dt;
  if (S.bubbleT > 0) S.bubbleT -= dt;
  if (S.stamps) { S.stamps.forEach(function (st) { st.life -= dt; }); S.stamps = S.stamps.filter(function (st) { return st.life > 0; }); }
  if (S.fusionFx) { S.fusionFx.t -= dt; if (S.fusionFx.t <= 0) S.fusionFx = null; }
  if (S.mood > 0) S.mood -= dt;
  if (S.flash > 0) S.flash -= dt;
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 26);
  if (S.comboTimer > 0) { S.comboTimer -= dt; if (S.comboTimer <= 0) S.combo = 0; }
  ["cold", "rage", "slack"].forEach(function (k) { if (S.skills[k] > 0) S.skills[k] -= dt; });
  S.bossPatrol.t += dt * S.patrolMul * (S.active ? mods().patrol : 1);
  if (S.ccTimer > 0) S.ccTimer -= dt;
  if (S.inMeeting > 0) {
    S.inMeeting -= dt; S.meetingDrain += dt;
    if (S.meetingDrain >= 2.5) {
      S.meetingDrain = 0; S.focus -= 1; S.mood = 1;
      floater(deskFloaterX(), (GOAL.gy + 0.5) * CELL - 76, "开会中 专注-1", "#ffb3ab", true);
      if (S.focus <= 0) gameOver(false);
    }
  }
  if (S.active && !S.queue.length && S.enemies.length > 0 && S.enemies.length <= 3 && !S.cleanupToasted) {
    S.cleanupToasted = true;
    toast("清场加速 ×" + (cardCount("alarm") ? "2.6" : "2.1") + "（剩余 ≤3，收尾不拖）");
  }

  /* 摸鱼（4 档连续倍率） / 装忙 */
  var sees = bossSeesDesk(), m = mods();
  if (S.moyuLock > 0) S.moyuLock -= dt;
  var hrAlive = S.active && S.hrWave === S.wave;
  if (S.moyu && S.moyuLock <= 0 && S.state === "playing" && S.active && moyuAllowed()) {
    S.moyuStreak = (S.moyuStreak || 0) + dt;
    var tier = currentMoyuTier();
    var cap = moyuCap();
    var dim = Math.max(0.2, 1 - S.moyuWaveEarned / (cap + 5));
    var earn = S.moyuWaveEarned >= cap ? 0 : 5 * m.moyuMul * tier.mul * dim * (hrAlive ? 0.5 : 1) * (S.rank >= 3 ? 0.75 : 1) * dt;
    S.beans += earn; S.moyuEarned += earn; S.moyuWaveEarned += earn; S.moyuTime += dt; S.busyTimer = 0;
    if (sees) {
      S.suspicion += 26 * m.suspMul * dt;
      if (S.suspicion >= 100) {
        S.suspicion = 35; S.caught++; S.moyuLock = 5 + S.caught * 2;
        S.moyu = false; S.moyuStreak = 0; moyuLatch = false; moyuPressActive = false;
        S.focus -= 1; S.mood = 1.4;
        var confiscated = Math.min(Math.floor(S.beans), Math.round(10 + S.caught * 10 + S.moyuWaveEarned * 0.5));
        S.beans -= confiscated; S.patrolMul = Math.min(1.8, S.patrolMul + 0.15);
        $("moyuBtn").classList.remove("holding");
        toast("被老板抓到摸鱼（第 " + S.caught + " 次）！专注 -1，没收 " + confiscated + " 豆，巡查加密");
        stamp(deskFloaterX(), (GOAL.gy + 0.5) * CELL - 70, "被抓包", "#c0392b"); S.waveAccident = true;
        say("我在…思考方案！", 3); if (window.AudioFX) AudioFX.caught();
        fxEvent("bad", deskFloaterX(), (GOAL.gy + 0.5) * CELL, "#e05252");
        if (S.focus <= 0) gameOver(false);
      }
    } else S.suspicion = Math.max(0, S.suspicion - 4 * dt);
  } else {
    S.moyuStreak = 0;
    S.suspicion = Math.max(0, S.suspicion - (sees ? 2 : 7) * dt);
    if (sees && S.active) {
      S.busyTimer += dt;
      if (S.busyTimer >= 3) {
        S.busyTimer = 0; S.busyAwards++; var bm = m.busyMul; S.beans += 8 * bm; S.score += 80;
        ["cold", "rage", "slack"].forEach(function (k) { S.skills[k] = Math.max(0, S.skills[k] - 4 * bm); });
        floater(deskFloaterX(), (GOAL.gy + 0.5) * CELL - 76, "演技派 +" + Math.round(8 * bm) + "豆 · 勇气充能", "#a8e6cf", true);
        say("（键盘敲得震天响）"); if (window.AudioFX) AudioFX.coin(6); updateShop();
      }
    } else S.busyTimer = Math.max(0, S.busyTimer - dt);
  }

  $("moyuSub").textContent = !moyuAllowed() ? "🔒 第 3 波解锁" :
    moyuLatch ? "摸鱼中 " + currentMoyuTier().label + " · 点按切回装忙" :
    S.moyuLock > 0 ? "被抓了，冻结 " + Math.ceil(S.moyuLock) + " 秒" :
    S.moyuWaveEarned >= moyuCap() ? "本波摸鱼收益已到上限 " + moyuCap() + " 豆" :
    sees ? "老板正盯着工位！可疑度 " + Math.round(S.suspicion) + "%" :
    "上限 " + moyuCap() + " 豆 · 可疑度 " + Math.round(S.suspicion) + "% · 连续摸鱼倍率升至 ×1.85";
  $("moyuBtn").disabled = S.moyuLock > 0 || !moyuAllowed();

  if (window.JuiceFX) JuiceFX.update(dt, S, sees);

  /* 出怪（收紧第 1-3 波出怪节奏） */
  if (S.queue.length) {
    S.spawnTimer -= dt;
    if (S.spawnTimer <= 0) {
      var item = S.queue.shift(); spawnEnemy(item.type, item.wave, null, { hpMul: item.hpMul || 1 });
      var baseInt = S.wave === 1 ? 0.32 : S.wave === 2 ? 0.38 : S.wave === 3 ? 0.35 : Math.max(0.19, 0.44 - S.wave * 0.019);
      S.spawnTimer = baseInt * (item.type === "boss" ? 2.4 : 1);
      updateHUD();
    }
  }

  /* 拿铁扑击 */
  if (S.cat) {
    if (S.cat.anim > 0) S.cat.anim -= dt;
    if (S.cat.shakeT > 0) S.cat.shakeT -= dt;
    if (S.active && S.state === "playing") {
      S.cat.cd -= dt;
      if (S.cat.cd <= 0) {
        var cx = (S.cat.gx + 0.5) * CELL, cy = (S.cat.gy + 0.5) * CELL;
        var inRange = S.enemies.filter(function (e) { return !e.dead && dist(cx, cy, e.x, e.y) <= 3.5 * CELL; });
        var targets = inRange.filter(function (e) { return e.type !== "important"; });
        if (targets.length) {
          targets.sort(function (a, b) { return ((a.path.len - a.d) + (a.type === "invite" ? 500 : 0)) - ((b.path.len - b.d) + (b.type === "invite" ? 500 : 0)); });
          var prey = targets[0], wasHp = prey.hp;
          S.cat.cd = 14 + (hasUnlock("catCd") ? -3 : 0);
          S.cat.anim = 0.45; S.cat.ax = prey.x; S.cat.ay = prey.y;
          S.stats.catPounces++;
          if (prey.type !== "boss") prey.stunUntil = Math.max(prey.stunUntil, S.time + 1.2);
          prey.vulnUntil = S.time + 3;
          floater(prey.x, prey.y - 40, "拿铁扑击! 眩晕+易伤", "#ffb26b", true);
          burst(prey.x, prey.y, "#f2a65a", 14, 110);
          if (window.AudioFX) AudioFX.catPounce();
          damageEnemy(prey, 16 + S.wave * 2, "cat");
          if (prey.dead && wasHp > 0) S.stats.catKills++;
        } else if (inRange.length) {
          S.cat.cd = 4; S.cat.shakeT = 0.8;
          floater(cx, cy - 44, "拿铁摇头：重要邮件不扑", "#ffd166", true);
        } else S.cat.cd = 1.2;
      }
    }
  }

  /* 敌人移动 */
  S.enemies.forEach(function (e) {
    if (e.dead) return;
    var sp = e.speed;
    if (S.time < e.slowUntil) sp *= e.slowFactor;
    if (S.time < e.stunUntil) sp = 0;
    if (e.type === "change" && e.hp < e.maxHp * 0.5) sp *= 1.55;
    if (e.type === "boss" && e.phase >= 2) sp *= 1.3;
    if (cardCount("headphone") && (e.type === "phone" || e.type === "meeting")) sp *= Math.pow(0.80, cardCount("headphone"));
    if (e.flagged) sp *= 0.72;
    sp *= pathSpeedMul();
    e.d += sp * dt;
    var p = posOnPath(e.path, e.d); e.x = p.x; e.y = p.y; e.ang = p.ang;
    if (e.flash > 0) e.flash -= dt;
    if (e.d >= e.path.len - 3) arrive(e);
  });
  S.enemies = S.enemies.filter(function (e) { return !e.dead; });

  /* 塔攻击 */
  S.towers.forEach(function (tw) {
    var base = TOWERS[tw.type], st = towerStats(tw), rangePx = st.range * CELL;
    tw.cd -= dt; if (tw.recoil > 0) tw.recoil = Math.max(0, tw.recoil - dt * 6);
    if (tw.frozen > S.time) return;
    var target = null, bestRemain = 1e9;
    var nearCat = S.cat && Math.abs(tw.gx - S.cat.gx) + Math.abs(tw.gy - S.cat.gy) === 1;
    S.enemies.forEach(function (e) {
      if (e.type === "important" && (e.protected || nearCat)) return;
      var remain = e.path.len - e.d;
      var prio = remain - (e.type === "phishing" ? (e.flagged ? 520 : 260) : 0) + (e.type === "invite" ? 460 : 0);
      if (dist(tw.x, tw.y, e.x, e.y) <= rangePx + e.r * 0.4 && prio < bestRemain) { bestRemain = prio; target = e; }
    });
    if (!target) return;
    var want = Math.atan2(target.y - tw.y, target.x - tw.x);
    var diff = ((want - tw.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    tw.ang += clamp(diff, -dt * 11, dt * 11);
    if (tw.cd > 0) return;
    var rate = st.rate;
    if (tw.type === "perpetual") { tw.heat = Math.min(1, (tw.heat || 0) + 0.09); rate *= 1 + tw.heat * 0.9; }
    tw.cd = 1 / rate; tw.recoil = 1;
    var crit = rng() < st.crit;
    S.projs.push({
      x: tw.x + Math.cos(tw.ang) * 20, y: tw.y - 6 + Math.sin(tw.ang) * 20, target: target,
      type: tw.type, dmg: st.dmg * (crit ? 2 : 1), crit: crit, speed: base.proj,
      splash: st.splash, slow: st.slow, slowDur: st.slowDur, chain: base.chain || 0, ang: tw.ang
    });
    if (window.AudioFX) AudioFX.shoot(tw.type);
  });
  S.towers.forEach(function (tw) { if (tw.type === "perpetual" && tw.cd > 0.4) tw.heat = Math.max(0, (tw.heat || 0) - dt * 0.25); });

  /* 弹道 */
  S.projs.forEach(function (p) {
    if (p.dead) return;
    if (!p.target || p.target.dead) { p.dead = true; return; }
    var tx = p.target.x, ty = p.target.y - 4, d = dist(p.x, p.y, tx, ty), step = p.speed * dt;
    if (d > step + 4) { p.x += (tx - p.x) / d * step; p.y += (ty - p.y) / d * step; p.ang = Math.atan2(ty - p.y, tx - p.x); return; }
    p.dead = true;
    var targets = [p.target];
    if (p.splash) {
      S.rings.push({ x: tx, y: ty, r: 6, max: p.splash * CELL, life: 0.28, color: TOWERS[p.type].color });
      targets = S.enemies.filter(function (e) { return !(e.type === "important" && e.protected) && dist(tx, ty, e.x, e.y) <= p.splash * CELL + e.r * 0.5; });
      if (!targets.length) targets = [p.target];
    }
    if (p.chain) {
      var others = S.enemies.filter(function (e) { return e !== p.target && !e.dead && !(e.type === "important" && e.protected); })
        .sort(function (a, b) { return dist(tx, ty, a.x, a.y) - dist(tx, ty, b.x, b.y); }).slice(0, p.chain);
      others.forEach(function (e) { if (dist(tx, ty, e.x, e.y) < 190) targets.push(e); });
    }
    targets.forEach(function (e, i) {
      if (p.slow) { e.slowUntil = S.time + p.slowDur; e.slowFactor = 1 - p.slow; }
      else if (cardCount("paperjam") && (p.type === "printer" || p.type === "fountain" || p.type === "minutes")) {
        e.slowUntil = Math.max(e.slowUntil, S.time + 1); e.slowFactor = Math.min(e.slowFactor, 0.75);
      }
      if (p.type === "minutes" && rng() < 0.16) e.stunUntil = Math.max(e.stunUntil, S.time + 0.9);
      damageEnemy(e, p.dmg * (i === 0 ? 1 : 0.65), p.type);
    });
    if (p.crit) { floater(tx, ty - 24, "暴击!", "#ffd166", true); if (window.AudioFX) AudioFX.crit(); }
    burst(tx, ty, TOWERS[p.type].color, p.splash ? 11 : 5, 88);
  });
  S.projs = S.projs.filter(function (p) { return !p.dead; });
  S.enemies = S.enemies.filter(function (e) { return !e.dead; });

  S.parts.forEach(function (p) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; });
  S.parts = S.parts.filter(function (p) { return p.life > 0; });
  S.floaters.forEach(function (f) { f.life -= dt; f.y -= 34 * dt; });
  S.floaters = S.floaters.filter(function (f) { return f.life > 0; });
  S.rings.forEach(function (r) { r.life -= dt; r.r += (r.max - r.r) * dt * 14; });
  S.rings = S.rings.filter(function (r) { return r.life > 0; });

  if (S.active && !S.queue.length && !S.enemies.length && S.state === "playing") waveCleared();
  updateHUD(); updateSkills();
}

/* ============ 周报文本与 1080x1350 海报导出 ============ */
function buildReport(won, style) {
  var mins = Math.floor(S.moyuTime / 60), secs = Math.round(S.moyuTime % 60);
  var head = { honest: "[马楠本周工作周报 · 务实版]", inflate: "[马楠本周工作周报 · 注水版]", blame: "[马楠本周工作周报 · 甩锅版]" }[style] || "[马楠本周工作周报]";
  var flavor = style === "inflate" ? "\n（以上数据经艺术加工，饱和度 300%，老板看完频频点头。）" :
    style === "blame" ? "\n（未尽事宜均为需求变更与会议占用所致，责任不在本工位。）" :
    style === "honest" ? "\n（数据真实可查，摸鱼时长已如实申报。）" : "";
  var teaLine = (S.teaBuff && S.teaBuff.picked && S.teaBuff.picked.length) ? ("下午茶点单：" + S.teaBuff.picked.join(" + ") + "；") : "";
  return head + "\n" +
    "1. 本周处理各类事务 " + S.kills + " 件，最高连处理 " + S.bestCombo + " 件，工作饱和度拉满。\n" +
    "2. 重要邮件妥善送达 " + S.stats.importantOk + " 封" + (S.stats.importantBad ? "，其中 " + S.stats.importantBad + " 封已妥善……误删并抄送全组" : "，零误删，稳妥") + "。\n" +
    "3. 带薪摸鱼 " + mins + " 分 " + secs + " 秒；被老板抓到 " + S.caught + " 次，险些被抓 " + (S.stats.nearMisses || 0) + " 次，演技派认证 " + S.busyAwards + " 次。\n" +
    "4. 合成升星 " + S.stats.merges + " 次，跨界融合 " + S.stats.fusions + " 次。" + teaLine + "\n" +
    "5. 共说「不」" + S.stats.saysNo + " 次，摆烂甩锅转发 " + S.stats.forwards + " 次（Re: 回锅处理 " + S.stats.reKills + " 件）。\n" +
    "6. 拿铁战绩：" + (S.stats.catPounces ? "扑击 " + S.stats.catPounces + " 次，亲爪处理 " + S.stats.catKills + " 件（重要邮件一次没扑）" : "今日主要负责睡觉") + "。\n" +
    "7. 会议邀请婉拒 " + S.stats.declined + " 次、打掉 " + S.stats.inviteKills + " 次；双合同：" + (S.contractsSigned.length ? S.contractsSigned.join("、") : "无") + "。\n" +
    (S.daily ? "（今日工单词缀：" + S.affix.name + "，连续打卡 " + (save.dailyStreak ? save.dailyStreak.count : 0) + " 天）\n" : "（职级：" + RANKS[S.rank].name + "）\n") +
    (won ? "8. 今日 18:00 准点下班，明天见。" : "8. 今日撑到 " + clockLabel() + "，离准点下班就差一点点。") + flavor;
}

function renderPosterCanvas() {
  var waitFonts = (document.fonts && document.fonts.ready)
    ? Promise.race([document.fonts.ready, new Promise(function (res) { setTimeout(res, 600); })])
    : Promise.resolve();

  return waitFonts.then(function () {
    var pw = 1080, ph = 1350;
    var c = document.createElement("canvas");
    c.width = pw; c.height = ph;
    var g = c.getContext("2d");

    function prr(x, y, w, h, r) {
      g.beginPath(); g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
    }

    /* 暖纸背景 + 外框 */
    g.fillStyle = "#f4eedd"; g.fillRect(0, 0, pw, ph);
    g.fillStyle = "#fdfaf2"; prr(36, 36, pw - 72, ph - 72, 24); g.fill();
    g.strokeStyle = "#cfc2a5"; g.lineWidth = 4; prr(36, 36, pw - 72, ph - 72, 24); g.stroke();

    /* 顶部徽章与日期 */
    g.fillStyle = "#17302c"; prr(76, 78, 220, 48, 24); g.fill();
    g.fillStyle = "#ffd166"; g.font = "900 22px ui-monospace,SFMono-Regular,Menlo,monospace"; g.textAlign = "center";
    g.fillText("MAGAME 09", 186, 110);

    var nowD = new Date();
    var modeTxt = S.daily ? ("今日工单 · " + (S.affix ? S.affix.name : "")) : ("职级 · " + RANKS[S.rank].name);
    g.fillStyle = "#7a6f56"; g.font = "700 24px 'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif"; g.textAlign = "left";
    g.fillText(nowD.getFullYear() + "年" + (nowD.getMonth() + 1) + "月" + nowD.getDate() + "日  |  " + modeTxt, 316, 110);

    /* 马楠真实头像（圆形） */
    var pImg = window.Art ? Art.getPortrait(S.won ? 1 : 3) : null;
    g.save();
    g.beginPath(); g.arc(146, 232, 66, 0, Math.PI * 2); g.fillStyle = "#dcefe5"; g.fill(); g.clip();
    if (pImg) g.drawImage(pImg, 80, 166, 132, 132);
    g.restore();
    g.strokeStyle = S.won ? "#0e7c6b" : "#c0392b"; g.lineWidth = 6;
    g.beginPath(); g.arc(146, 232, 66, 0, Math.PI * 2); g.stroke();

    /* 主标题与评级 */
    var ratingTxt = ($("overRating") && $("overRating").textContent || "评级：准点下班").replace("评级：", "");
    g.fillStyle = "#17302c"; g.font = "900 54px 'ZCOOL KuaiLe','PingFang SC','Microsoft YaHei','Noto Sans SC',sans-serif";
    g.textAlign = "left";
    g.fillText(S.won ? "18:00 准点下班！" : "被迫加班了…", 236, 224);
    g.fillStyle = "#a96f0d"; g.font = "900 32px 'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif";
    g.fillText("本周评级：" + ratingTxt, 236, 276);

    /* 右上旋转红/绿印章 */
    g.save();
    g.translate(888, 212); g.rotate(0.16);
    var stColor = S.won ? "#0e7c6b" : "#c0392b";
    g.fillStyle = "rgba(255,253,246,0.88)"; prr(-120, -40, 240, 80, 14); g.fill();
    g.strokeStyle = stColor; g.lineWidth = 6; prr(-120, -40, 240, 80, 14); g.stroke();
    g.fillStyle = stColor; g.font = "900 30px 'ZCOOL KuaiLe','PingFang SC','Microsoft YaHei',sans-serif"; g.textAlign = "center";
    g.fillText(S.won ? "准点下班" : "加班核销", 0, 11);
    g.restore();

    /* 4 格核心 KPI */
    var kpis = [
      { l: "撑到时间", v: S.won ? "18:00" : clockLabel(), c: "#0e7c6b" },
      { l: "处理事务", v: String(S.kills) + " 件", c: "#17302c" },
      { l: "本局分数", v: String(S.score), c: "#a96f0d" },
      { l: "最高连击", v: String(S.bestCombo) + " 连", c: "#c0392b" }
    ];
    kpis.forEach(function (k, idx) {
      var kx = 76 + idx * 236, ky = 338;
      g.fillStyle = "#fff"; prr(kx, ky, 220, 134, 16); g.fill();
      g.strokeStyle = "#dfd5be"; g.lineWidth = 2.5; prr(kx, ky, 220, 134, 16); g.stroke();
      g.fillStyle = k.c; g.font = "900 40px 'Noto Sans SC','PingFang SC',sans-serif"; g.textAlign = "center";
      g.fillText(k.v, kx + 110, ky + 70);
      g.fillStyle = "#6e6552"; g.font = "700 22px 'Noto Sans SC','PingFang SC',sans-serif";
      g.fillText(k.l, kx + 110, ky + 108);
    });

    /* 12 波 Wordle 战果色块 */
    g.fillStyle = "#17302c"; g.font = "900 26px 'Noto Sans SC','PingFang SC',sans-serif"; g.textAlign = "left";
    g.fillText("12 波出勤战绩（绿无漏 / 黄有漏 / 红事故）", 76, 534);
    for (var wi = 0; wi < 12; wi++) {
      var r = S.waveResults[wi];
      var bx = 76 + wi * 78, by = 556;
      g.fillStyle = r === "green" ? "#2fb36d" : r === "yellow" ? "#f0b429" : r === "red" ? "#d94343" : "#dfe5e1";
      prr(bx, by, 66, 66, 12); g.fill();
      g.fillStyle = r ? "#fff" : "#7c8d86";
      g.font = "900 22px ui-monospace,SFMono-Regular,Menlo,monospace"; g.textAlign = "center";
      g.fillText(String(wi + 1), bx + 33, by + 42);
    }

    /* 关键工作总结卡片 */
    g.fillStyle = "#fffdf6"; prr(76, 658, 928, 492, 18); g.fill();
    g.strokeStyle = "#dfd5be"; g.lineWidth = 2.5; prr(76, 658, 928, 492, 18); g.stroke();

    var mins = Math.floor(S.moyuTime / 60), secs = Math.round(S.moyuTime % 60);
    var lines = [
      "• 重要邮件送达 " + S.stats.importantOk + " 封" + (S.stats.importantBad ? "（误删 " + S.stats.importantBad + " 封）" : "（零误删，稳妥）"),
      "• 带薪摸鱼 " + mins + " 分 " + secs + " 秒 · 被抓 " + S.caught + " 次 · 险些被抓 " + (S.stats.nearMisses || 0) + " 次",
      "• 合成升星 " + S.stats.merges + " 次 · 跨界融合 " + S.stats.fusions + " 次 · 说「不」" + S.stats.saysNo + " 次",
      "• 拿铁扑击 " + S.stats.catPounces + " 次（亲爪处理 " + S.stats.catKills + " 件，重要邮件不扑）",
      "• 下午茶：" + (S.teaBuff && S.teaBuff.picked.length ? S.teaBuff.picked.join(" + ") : "光顾着干活没顾上点单"),
      "• " + ($("extremeLine") ? $("extremeLine").textContent : "")
    ];
    g.fillStyle = "#2b2b26"; g.font = "700 28px 'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif"; g.textAlign = "left";
    lines.forEach(function (ln, idx) {
      g.fillText(ln, 112, 728 + idx * 72, 856);
    });

    /* 底部品牌与游玩链接 */
    g.fillStyle = "#17302c"; prr(76, 1188, 928, 92, 16); g.fill();
    g.fillStyle = "#ffd166"; g.font = "900 26px 'Noto Sans SC','PingFang SC',sans-serif"; g.textAlign = "left";
    g.fillText("《马楠守工位 · 准点下班》 摆家具 · 拦需求 · 摸鱼也要准点下班", 108, 1226);
    g.fillStyle = "#cfe8dd"; g.font = "700 21px ui-monospace,SFMono-Regular,Menlo,monospace";
    g.fillText(POSTER_URL, 108, 1260);

    return c;
  });
}

var lastPosterCanvas = null;
function openPosterModal() {
  renderPosterCanvas().then(function (c) {
    lastPosterCanvas = c;
    var url = c.toDataURL("image/png");
    $("posterImg").src = url;
    $("posterModal").hidden = false;
  });
}

function downloadOrSharePoster() {
  if (!lastPosterCanvas) return;
  var d = new Date();
  var fname = "magame09-weekly-report-" + d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0") + ".png";
  lastPosterCanvas.toBlob(function (blob) {
    if (!blob) return;
    try {
      var file = new File([blob], fname, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
        navigator.share({ files: [file], title: "马楠本周工作周报" }).catch(function () {});
        return;
      }
    } catch (e) {}
    var a = document.createElement("a");
    var u = URL.createObjectURL(blob);
    a.href = u; a.download = fname;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
    toast("周报海报已下载（1080×1350 PNG）");
  }, "image/png");
}

function gameOver(won) {
  if (S.over) return;
  S.over = true; S.won = won; S.state = "over"; S.active = false;
  moyuOff();
  clearSnapshot();
  if (won) S.waveResults[11] = S.waveAccident ? "red" : S.waveLeaks > 0 ? "yellow" : "green";
  else if (S.wave >= 1 && !S.waveResults[S.wave - 1]) S.waveResults[S.wave - 1] = "red";
  if (!won) S.focus = Math.max(0, S.focus);

  var beanCoins = Math.min(30, Math.floor(S.beans / 10));
  var coins = Math.round(S.wave * 6 + S.kills * 0.35 + S.bestCombo * 0.8 + (won ? 90 : 0) + S.stats.importantOk * 4) + beanCoins;
  var rankBonus = 0, rankUnlockedNow = false;
  if (won && !S.daily && S.rank === (save.rankUnlocked || 0) && S.rank < 4) {
    save.rankUnlocked = S.rank + 1; rankBonus = 60; coins += rankBonus; rankUnlockedNow = true;
    if (save.rankCleared.indexOf(S.rank) < 0) save.rankCleared.push(S.rank);
  } else if (won && !S.daily && save.rankCleared.indexOf(S.rank) < 0) {
    save.rankCleared.push(S.rank);
  }
  save.coins += coins;
  save.bestWave = Math.max(save.bestWave, S.wave);
  save.bestScore = Math.max(save.bestScore, S.score);
  if (S.daily) {
    var key = S.dailyKey || dateKey();
    if (!save.daily[key] || S.score > save.daily[key]) save.daily[key] = S.score;
    var st = save.dailyStreak || { last: "", count: 0 };
    if (st.last !== key) {
      var y = new Date(); y.setDate(y.getDate() - 1);
      st.count = (st.last === dateKey(y)) ? st.count + 1 : 1;
      st.last = key; save.dailyStreak = st;
    }
  }
  persist();

  var rating = won ? (S.focus >= 14 ? "准点下班 · 摸鱼大师" : S.stats.importantBad ? "准点下班 · 锅王预备役" : "准点下班") :
    S.caught >= 3 ? "摸鱼被抓典型" : S.stats.importantBad >= 2 ? "锅王" : S.wave >= 9 ? "会议受害者" : "被迫加班";
  $("overTitle").textContent = won ? "18:00，准点下班！" : "被迫加班了…";
  var nowD = new Date();
  $("reportDate").textContent = "马楠本周工作周报 · " + nowD.getFullYear() + "年" + (nowD.getMonth() + 1) + "月" + nowD.getDate() + "日 · " + (S.daily ? "今日工单" : "职级 " + RANKS[S.rank].name) + " · MAGAME 09";
  $("overStamp").textContent = rating;
  $("extremeLine").textContent = S.bestCombo >= 15 ? "极值梗：最高连处理 " + S.bestCombo + " 件，键盘都冒烟了。" :
    S.stats.catPounces >= 5 ? "极值梗：拿铁扑了 " + S.stats.catPounces + " 次，比马楠还忙。" :
    (S.stats.nearMisses || 0) >= 2 ? "极值梗：险些被抓 " + S.stats.nearMisses + " 次，心脏堪比防弹衣。" :
    S.caught >= 2 ? "极值梗：摸鱼被抓 " + S.caught + " 次，演技还需进修。" :
    S.stats.importantOk >= 5 ? "极值梗：重要邮件连对 " + S.stats.importantOk + " 封，领导都点赞。" :
    "极值梗：说「不」" + S.stats.saysNo + " 次，边界感拉满。";
  $("overRating").textContent = "评级：" + rating;
  $("finalClock").textContent = won ? "18:00" : clockLabel();
  $("finalKills").textContent = S.kills;
  $("finalScore").textContent = S.score;
  $("finalCoins").textContent = "+" + coins;

  var leakTop = null, leakN = 0;
  for (var lk in S.stats.leakBy) if (S.stats.leakBy[lk] > leakN) { leakN = S.stats.leakBy[lk]; leakTop = lk; }
  var dmgTop = null, dmgN = 0;
  for (var dk in S.stats.dmgBy) if (S.stats.dmgBy[dk] > dmgN) { dmgN = S.stats.dmgBy[dk]; dmgTop = dk; }
  var attrib;
  if (won) attrib = "关键一手：" + (dmgTop ? TOWERS[dmgTop].name + "打了全场最高输出" : "防线稳固") + "，重要邮件连对 " + S.stats.importantOk + " 封，准点下班实至名归。";
  else if (S.stats.importantBad >= 2) attrib = "主要失分：误删 " + S.stats.importantBad + " 封领导邮件被抄送全组——下局留意过滤带宽。";
  else if (S.caught >= 3) attrib = "主要失分：摸鱼被抓 " + S.caught + " 次，没收的豆子拖垮了布防。";
  else if (leakTop) attrib = "主要失分：" + ENEMIES[leakTop].name + "漏了 " + leakN + " 只到工位——下局针对它补塔。";
  else attrib = "防线没被打穿，输在细节——下局提前开波攒豆、早点站队一个流派。";
  $("attribText").textContent = attrib;

  var ni = UNLOCKS.findIndex(function (x) { return save.coins < x.at; });
  if (ni >= 0) {
    var prev = ni === 0 ? 0 : UNLOCKS[ni - 1].at;
    $("unlockLine").innerHTML = "工时币 <b>" + save.coins + "</b>（含剩余豆子折算 +" + beanCoins + (rankBonus ? "，职级首通 +" + rankBonus : "") + "）· 下一解锁「" + UNLOCKS[ni].t + "」还差 " + (UNLOCKS[ni].at - save.coins) +
      (rankUnlockedNow ? "<br>🎉 职级晋升：已解锁「" + RANKS[save.rankUnlocked].name + "」" : "");
    $("unlockBar").style.width = clamp((save.coins - prev) / (UNLOCKS[ni].at - prev) * 100, 0, 100) + "%";
  } else {
    $("unlockLine").innerHTML = "工时币 <b>" + save.coins + "</b>（含剩余豆子折算 +" + beanCoins + "）· 开局解锁已全部拿下";
    $("unlockBar").style.width = "100%";
  }

  S.reportStyle = null;
  document.querySelectorAll(".style-btn").forEach(function (b) { b.classList.remove("sel"); });
  S.report = buildReport(won, null);
  $("reportText").textContent = S.report;
  $("overOverlay").hidden = false;
  $("metaLine").innerHTML = metaText();
  updateRankUI();
  if (won) {
    if (window.AudioFX) AudioFX.clockOut();
    if (window.JuiceFX) JuiceFX.spawnConfetti(W);
    stamp(W / 2, H / 2 - 40, "准点下班", "#0e7c6b");
  } else {
    if (window.AudioFX) AudioFX.lose();
  }
  updateHUD(); updateWaveBtn();
}

/* ============ 渲染管线（委托 Art + JuiceFX） ============ */
var artHelpers = {
  currentPath: currentPath,
  towerAt: towerAt,
  agendaAt: agendaAt,
  get reduceMotion() { return reduceMotion; }
};

function drawBossPatrol() {
  if (S.state !== "playing") return;
  var b = bossPatrolPos(), sees = bossSeesDesk();
  if (window.JuiceFX) JuiceFX.drawBossCone(ctx, b, sees, S, W, H);
  ctx.save();
  ctx.translate(clamp(b.x, 16, W - 16), clamp(b.y, 16, H - 16));
  ctx.fillStyle = "#262d38"; rr(-11, -2, 22, 20, 6); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(-4, -2); ctx.lineTo(4, -2); ctx.lineTo(0, 9); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#c23b4e"; ctx.fillRect(-1.6, -1, 3.2, 9);
  ctx.fillStyle = "#ffd9b8"; circle(0, -11, 9.5); ctx.fill();
  ctx.fillStyle = "#4a4a4a"; ctx.beginPath(); ctx.arc(0, -14, 9.5, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.fillStyle = "#222"; circle(-3.4, -10, 1.7); ctx.fill(); circle(3.4, -10, 1.7); ctx.fill();
  ctx.fillStyle = sees && S.moyu ? "#ff5252" : "#ffd166";
  ctx.font = "900 11px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.textAlign = "center";
  ctx.fillText(sees && S.moyu ? "⚠抓到了!" : sees ? "👀老板" : "老板巡查", 0, -26);
  ctx.restore();
}

function draw() {
  var dpr = +canvas.dataset.dpr || 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  if (S.shake > 0 && !reduceMotion) ctx.translate((vrng() - 0.5) * S.shake, (vrng() - 0.5) * S.shake);

  Art.drawFloor(ctx, S, artHelpers);
  Art.drawFurn(ctx, S);
  Art.drawDoorDesk(ctx, S);

  if ((S.shopSel !== null || S.furnSel) && S.hover && S.state === "playing") {
    var gx = S.hover.gx, gy = S.hover.gy, chk = canPlace(gx, gy);
    var cost = S.furnSel ? FURN[S.furnSel].cost : TOWERS[S.placeType].cost;
    var ok = chk.ok && S.beans >= cost && !(S.furnSel && S.furn[gx + "," + gy]);
    ctx.fillStyle = ok ? "rgba(40,180,120,.38)" : "rgba(220,70,70,.42)";
    rr(gx * CELL + 3, gy * CELL + 3, CELL - 6, CELL - 6, 9); ctx.fill();
    if (ok && S.shopSel !== null) {
      var cx = (gx + 0.5) * CELL, cy = (gy + 0.5) * CELL;
      ctx.fillStyle = "rgba(40,160,110,.13)"; circle(cx, cy, TOWERS[S.placeType].range * CELL); ctx.fill();
      ctx.strokeStyle = "rgba(40,160,110,.55)"; ctx.lineWidth = 2; circle(cx, cy, TOWERS[S.placeType].range * CELL); ctx.stroke();
      ctx.globalAlpha = 0.78;
      Art.drawTower(ctx, { type: S.placeType, gx: gx, gy: gy, x: cx, y: cy, level: 1, ang: -Math.PI / 2, recoil: 0, born: S.time - 1, frozen: 0 }, S);
      ctx.globalAlpha = 1;
    }
    if (!chk.ok) {
      ctx.fillStyle = "#c93a3a"; ctx.font = "900 13px 'Noto Sans SC',sans-serif"; ctx.textAlign = "center";
      ctx.fillText("✕", gx * CELL + 32, gy * CELL + 37);
    }
  }
  if (S.selTower) {
    var tw = S.selTower, st = towerStats(tw);
    ctx.fillStyle = "rgba(60,120,220,.12)"; circle(tw.x, tw.y, st.range * CELL); ctx.fill();
    ctx.strokeStyle = "rgba(60,120,220,.6)"; ctx.lineWidth = 2; circle(tw.x, tw.y, st.range * CELL); ctx.stroke();
    ctx.strokeStyle = "#f2c14e"; ctx.lineWidth = 3; rr(tw.gx * CELL + 3, tw.gy * CELL + 3, CELL - 6, CELL - 6, 9); ctx.stroke();
  }

  Art.drawCat(ctx, S);
  S.towers.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (t) { Art.drawTower(ctx, t, S); });
  S.enemies.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (e) { Art.drawEnemy(ctx, e, S, artHelpers); });
  drawBossPatrol();
  S.projs.forEach(function (p) { Art.drawProj(ctx, p, S); });

  S.rings.forEach(function (r) {
    ctx.strokeStyle = r.color; ctx.globalAlpha = clamp(r.life * 3, 0, 0.8);
    ctx.lineWidth = 4; circle(r.x, r.y, r.r); ctx.stroke(); ctx.globalAlpha = 1;
  });
  S.parts.forEach(function (p) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1); ctx.fillStyle = p.color;
    circle(p.x, p.y, p.r); ctx.fill(); ctx.globalAlpha = 1;
  });

  /* 重要邮件三重编码（色弱友好：星形徽章 + 盾牌/警告三角） */
  S.enemies.forEach(function (e) {
    if (e.type !== "important" || e.dead) return;
    var pulse = reduceMotion ? 0 : Math.sin(S.time * 6 + e.seed) * 2;
    ctx.strokeStyle = e.protected ? "rgba(255,190,40,.95)" : "rgba(220,50,50,.95)";
    ctx.lineWidth = 3; circle(e.x, e.y, 24 + pulse); ctx.stroke();
    ctx.save(); ctx.translate(e.x + 17, e.y - 17);
    ctx.fillStyle = "#ffb400"; ctx.strokeStyle = "#8a5a00"; ctx.lineWidth = 2;
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 6.5 : 13 + pulse * 0.4;
      var px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#5a3a00"; ctx.font = "900 11px sans-serif"; ctx.textAlign = "center"; ctx.fillText("★", 0, 4);
    ctx.restore();
    if (e.protected) {
      ctx.fillStyle = "rgba(20,120,90,.94)"; rr(e.x - 30, e.y - e.r - 38, 60, 18, 9); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "900 12px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.textAlign = "center";
      ctx.fillText("🛡已过滤", e.x, e.y - e.r - 25);
    } else {
      ctx.save(); ctx.translate(e.x - 18, e.y - 18);
      ctx.fillStyle = "#d92b2b"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -13 - pulse * 0.4); ctx.lineTo(12, 9); ctx.lineTo(-12, 9); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = "900 14px sans-serif"; ctx.textAlign = "center"; ctx.fillText("!", 0, 6);
      ctx.restore();
      ctx.fillStyle = "rgba(190,30,30,.94)"; rr(e.x - 34, e.y - e.r - 38, 68, 18, 9); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "900 12px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.textAlign = "center";
      ctx.fillText("⚠无保护!", e.x, e.y - e.r - 25);
    }
  });

  /* 9:00→18:00 办公室时段光影 */
  Art.drawLighting(ctx, S);

  /* 飘字 + 后处理动效（印章/横幅/脉冲/彩带） */
  S.floaters.forEach(function (f) {
    ctx.globalAlpha = clamp(f.life * 1.6, 0, 1);
    ctx.font = "900 " + (f.big ? 19 : 14) + "px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.textAlign = "center";
    ctx.lineWidth = 3.4; ctx.strokeStyle = "rgba(20,40,34,.78)";
    ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y); ctx.globalAlpha = 1;
  });
  if (window.JuiceFX) JuiceFX.drawPost(ctx, S, W, H);

  if (S.inMeeting > 0) {
    ctx.fillStyle = "rgba(93,67,133,.88)"; rr(W / 2 - 150, 10, 300, 30, 14); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "900 15px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.textAlign = "center";
    ctx.fillText("📋 开会中 " + Math.ceil(S.inMeeting) + " 秒 · 不能建塔 · 专注流失", W / 2, 30);
  }
  if (S.flash > 0 && !reduceMotion) {
    ctx.fillStyle = "rgba(220,50,50," + (S.flash * 0.5) + ")"; ctx.fillRect(-12, -12, W + 24, H + 24);
  }
  if (S.paused && S.state === "playing") {
    ctx.fillStyle = "rgba(13,32,28,.45)"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#fff"; ctx.font = "900 34px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.textAlign = "center";
    ctx.fillText("已暂停", W / 2, H / 2);
    ctx.font = "700 15px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.fillText("点「已暂停 · 继续」回到战场", W / 2, H / 2 + 30);
  }
}

/* ============ 输入绑定 ============ */
function eventCell(ev) {
  var rect = canvas.getBoundingClientRect();
  var x = (ev.clientX - rect.left) / rect.width * W, y = (ev.clientY - rect.top) / rect.height * H;
  return { gx: Math.floor(x / CELL), gy: Math.floor(y / CELL), x: x, y: y };
}
canvas.addEventListener("pointermove", function (ev) { S.hover = eventCell(ev); });
canvas.addEventListener("pointerleave", function () { S.hover = null; });
canvas.addEventListener("contextmenu", function (ev) { ev.preventDefault(); selectPlacement(null); S.selTower = null; updateSelPanel(); });
canvas.addEventListener("pointerdown", function (ev) {
  ensureAudio(); if (S.state !== "playing") return;
  var c = eventCell(ev); S.hover = c;
  if (c.gx < 0 || c.gx >= COLS || c.gy < 0 || c.gy >= ROWS) return;
  var existing = towerAt(c.gx, c.gy);
  if (S.cat && S.cat.gx === c.gx && S.cat.gy === c.gy && S.shopSel === null && !S.furnSel) {
    if (S.active) { toast("战斗中拿铁不挪窝，波间再搬"); return; }
    S.cat.sel = !S.cat.sel; S.selTower = null; updateSelPanel();
    hint(S.cat.sel ? "已抱起<b>拿铁</b>：点一个空格放下猫窝（相邻塔攻速 +12%）。再点猫窝取消。" : "拿铁放回原地。");
    return;
  }
  if (S.cat && S.cat.sel && !existing && !S.furn[c.gx + "," + c.gy] && S.shopSel === null && !S.furnSel) {
    if (S.active) { toast("战斗中拿铁不挪窝"); S.cat.sel = false; return; }
    var oldGx = S.cat.gx, oldGy = S.cat.gy;
    S.cat.gx = c.gx; S.cat.gy = c.gy;
    if ((c.gx === START.gx && c.gy === START.gy) || (c.gx === GOAL.gx && c.gy === GOAL.gy) || !bfs(START, blockedSet(null))) {
      S.cat.gx = oldGx; S.cat.gy = oldGy; toast("这里不能放猫窝（会堵死路线或占入口/工位）"); return;
    }
    S.cat.sel = false; repathEnemies(); if (window.AudioFX) AudioFX.place();
    toast("拿铁搬到新猫窝，相邻塔攻速 +12%"); updatePreview(); return;
  }
  if ((S.shopSel !== null || S.furnSel) && !existing) {
    if (S.furnSel) { placeAt(c.gx, c.gy); return; }
    if (ev.pointerType === "touch" || ev.pointerType === "pen") {
      var nm = TOWERS[S.placeType].name, cost = TOWERS[S.placeType].cost;
      var chk = canPlace(c.gx, c.gy), np = chk.ok ? bfs(START, blockedSet({ gx: c.gx, gy: c.gy })) : null;
      showConfirm("把 <b>" + nm + "</b>（" + cost + " 豆）放在这里？" + (chk.ok ? "路线将变为 " + (np ? np.length : S.pathLen) + " 格。" : "此处不可放：" + chk.why + "。"),
        function () { placeAt(c.gx, c.gy); });
      return;
    }
    placeAt(c.gx, c.gy); return;
  }
  if (existing) {
    if (S.selTower && S.selTower !== existing) {
      var pv = mergePreview(S.selTower, existing), a = S.selTower;
      if (pv && mergeAllowed()) { showConfirm(pv.html, function () { tryMerge(a, existing); }); return; }
      if (!mergeAllowed()) toast("合成/融合第 4 波解锁（教学中）");
      else if (fusionOf(a.type, existing.type) && !fusionAllowed()) toast("融合第 6 波解锁，先用同类合成升星");
      else if (a.type === existing.type) toast("星级不同不能合成（要同类同星）");
      else toast("这两座没有融合配方，看看图鉴");
    }
    S.mergeArm = false; S.selTower = existing; selectPlacement(null); S.selTower = existing; updateSelPanel();
    var b = TOWERS[existing.type];
    hint("已选 <b>" + b.name + " " + existing.level + " 星</b>。再点同类同星塔合成" + (b.fusion ? "" : "，或点配方塔融合") + "。");
  } else if (S.furn[c.gx + "," + c.gy]) {
    if (S.freeMoves > 0 && !S.active) {
      if (S.moveSel && S.moveSel.gx === c.gx && S.moveSel.gy === c.gy) { S.moveSel = null; hint("取消搬家具。"); }
      else { S.moveSel = { gx: c.gx, gy: c.gy }; hint("已抱起<b>" + FURN[S.furn[c.gx + "," + c.gy]].name + "</b>（剩 " + S.freeMoves + " 次）：点空格放下。"); }
      S.selTower = null; updateSelPanel(); return;
    }
    hint("这是<b>" + FURN[S.furn[c.gx + "," + c.gy]].name + "</b>，塔可以建在它上面；点它两次可搬走。");
    if (S._furnTap === c.gx + "," + c.gy) {
      pushUndo(); delete S.furn[c.gx + "," + c.gy]; S._furnTap = null; repathEnemies();
      toast("家具已搬走，路线更新"); if (window.AudioFX) AudioFX.sell();
    } else S._furnTap = c.gx + "," + c.gy;
    S.selTower = null; updateSelPanel();
  } else if (S.moveSel && S.freeMoves > 0 && !S.active) {
    var from = S.moveSel, kind = S.furn[from.gx + "," + from.gy];
    if (!kind) { S.moveSel = null; return; }
    if ((c.gx === START.gx && c.gy === START.gy) || (c.gx === GOAL.gx && c.gy === GOAL.gy) || (S.cat && S.cat.gx === c.gx && S.cat.gy === c.gy)) {
      toast("这里不能放家具（入口/工位/猫窝）"); return;
    }
    delete S.furn[from.gx + "," + from.gy]; S.furn[c.gx + "," + c.gy] = kind;
    var np2 = currentPath();
    delete S.furn[c.gx + "," + c.gy]; S.furn[from.gx + "," + from.gy] = kind;
    if (!np2) { toast("这样放会堵死路线，换个格子"); return; }
    showConfirm("把 <b>" + FURN[kind].name + "</b> 免费移到这里？路线变为 " + np2.length + " 格，免费移动剩 " + (S.freeMoves - 1) + " 次。",
      function () {
        pushUndo(); delete S.furn[from.gx + "," + from.gy]; S.furn[c.gx + "," + c.gy] = kind;
        S.freeMoves--; S.moveSel = null; repathEnemies(); if (window.AudioFX) AudioFX.place();
        toast("家具已搬好，路线 " + S.pathLen + " 格"); updateHUD(); updatePreview();
      });
  } else { S.selTower = null; S._furnTap = null; updateSelPanel(); }
});

/* ============ 摸鱼按钮（含 Audit-4 P0 moyuPressActive 防误锁修复 + 险些被抓） ============ */
var moyuBtn = $("moyuBtn"), moyuLatch = false, moyuPressT = 0, moyuWasLatch = false, moyuPressActive = false;
function moyuSet(on) {
  var wasOn = !!(S && S.moyu);
  if (S) S.moyu = on;
  moyuBtn.classList.toggle("holding", on);
  if (wasOn && !on) awardNearMiss();
}
function moyuOn(ev) {
  ev.preventDefault(); ensureAudio();
  if (S.moyuLock > 0 || !moyuAllowed()) { moyuPressActive = false; return; }
  moyuPressActive = true;
  moyuPressT = performance.now();
  moyuWasLatch = moyuLatch;
  if (moyuLatch) { moyuLatch = false; moyuSet(false); }
  else moyuSet(true);
}
function moyuUp() {
  if (!moyuPressActive) return;
  moyuPressActive = false;
  if (moyuWasLatch) return;
  if (S.moyuLock > 0 || !moyuAllowed()) { moyuLatch = false; moyuSet(false); return; }
  if (performance.now() - moyuPressT < 280) {
    moyuLatch = true; moyuSet(true);
    toast("摸鱼开关已打开，再点一次切回装忙（老板看过来记得关）");
  } else {
    moyuSet(false);
  }
}
function moyuOff() { moyuPressActive = false; moyuLatch = false; moyuSet(false); }
moyuBtn.addEventListener("pointerdown", moyuOn);
moyuBtn.addEventListener("pointerup", moyuUp);
moyuBtn.addEventListener("pointerleave", function () { if (moyuPressActive && !moyuLatch) { moyuPressActive = false; moyuSet(false); } });
moyuBtn.addEventListener("pointercancel", moyuOff);
moyuBtn.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });

document.addEventListener("keydown", function (ev) {
  if (ev.key === "Escape") { selectPlacement(null); S.selTower = null; updateSelPanel(); }
  else if (ev.key === " ") { ev.preventDefault(); if (S.state === "playing" && !S.active) startWave(); }
  else if (ev.key === "p" || ev.key === "P") togglePause();
  else if (ev.key === "f" || ev.key === "F") { if (!ev.repeat && moyuAllowed() && S.moyuLock <= 0) { ensureAudio(); moyuSet(true); } }
  else if (ev.key === "1") useSkill("cold");
  else if (ev.key === "2") useSkill("rage");
  else if (ev.key === "3") useSkill("slack");
});
document.addEventListener("keyup", function (ev) {
  if (ev.key === "f" || ev.key === "F") moyuSet(false);
});

$("waveBtn").addEventListener("click", startWave);
$("layoutBtn").addEventListener("click", function () {
  ensureAudio();
  if (!S.ghostCells || !S.ghostCells.length) return;
  var need = S.ghostCells.filter(function (c) { return !S.furn[c.gx + "," + c.gy] && !towerAt(c.gx, c.gy); });
  var cost = need.length * FURN.partition.cost;
  if (S.beans < cost) { toast("豆不够补齐（需 " + cost + " 豆），先点幽灵格逐个放"); return; }
  pushUndo(); S.beans -= cost;
  need.forEach(function (c) { S.furn[c.gx + "," + c.gy] = "partition"; });
  S.ghostCells = []; repathEnemies(); if (window.AudioFX) AudioFX.place();
  toast("推荐迷宫补齐！路线 " + S.pathLen + " 格，买座咖啡机放下就能开波");
  updateHUD(); updateShop(); updatePreview();
});

function updateRankUI() {
  var row = $("rankRow"); if (!row) return; row.innerHTML = "";
  RANKS.forEach(function (r, i) {
    var b = document.createElement("button"); b.className = "rank-btn" + ((save.rankSel || 0) === i ? " sel" : "");
    b.disabled = i > (save.rankUnlocked || 0);
    b.innerHTML = (save.rankCleared.indexOf(i) >= 0 ? "🏅 " : "") + r.name + "<small>" + (b.disabled ? "🔒 通关上一级解锁" : r.desc) + "</small>";
    b.addEventListener("click", function () {
      ensureAudio(); save.rankSel = i; persist(); updateRankUI();
      $("metaLine").innerHTML = metaText(); toast("职级已选：" + r.name);
    });
    row.appendChild(b);
  });
}

function syncPauseBtn() {
  $("pauseBtn").textContent = S.paused ? "已暂停 · 继续" : "速度 ×" + S.speed;
  $("pauseBtn").setAttribute("aria-pressed", S.paused ? "true" : "false");
  if (window.AudioFX) AudioFX.setPaused(S.paused);
}
function togglePause() { if (S.state !== "playing") return; S.paused = !S.paused; syncPauseBtn(); }
$("pauseBtn").addEventListener("click", function () {
  ensureAudio(); if (S.state !== "playing") return;
  if (S.paused) { S.paused = false; S.speed = 1; }
  else if (S.speed === 1) S.speed = 2;
  else S.paused = true;
  syncPauseBtn();
});

$("filterBtn").addEventListener("click", function () {
  ensureAudio(); if (!filterAllowed()) return;
  S.filterAlloc = (S.filterAlloc + 1) % 4;
  S.filterOn = S.filterAlloc !== 3;
  var bw = filterBandwidth(), sp = filterAllocSplit(bw);
  if (S.active) {
    var remain = S.guardLeft + S.phishLeft;
    S.guardLeft = Math.min(remain, sp.guard); S.phishLeft = remain - S.guardLeft; S.filterLeft = S.guardLeft;
    S.enemies.forEach(function (e) {
      if (e.type === "important" && !e.protected && S.guardLeft > 0) { e.protected = true; S.guardLeft--; S.filterLeft = S.guardLeft; }
      if (e.type === "phishing" && !e.flagged && S.phishLeft > 0) { e.flagged = true; S.phishLeft--; }
    });
  }
  var names = ["护金优先", "均衡", "拦钓优先", "关"];
  toast(S.filterAlloc === 3 ? "过滤关：火力全开，小心误删领导邮件！" : "过滤分配「" + names[S.filterAlloc] + "」：护金 " + sp.guard + " / 拦钓 " + sp.phish);
  updateHUD(); updatePreview(); updateSelPanel();
});

$("skillCold").addEventListener("click", function () { useSkill("cold"); });
$("skillRage").addEventListener("click", function () { useSkill("rage"); });
$("skillSlack").addEventListener("click", function () { useSkill("slack"); });
$("confirmOk").addEventListener("click", function () { ensureAudio(); var fn = pendingConfirm; hideConfirm(); if (fn) fn(); });
$("confirmNo").addEventListener("click", function () { hideConfirm(); });
$("undoBtn").addEventListener("click", function () { ensureAudio(); doUndo(); });
$("skipTutBtn").addEventListener("click", function () {
  ensureAudio(); save.tutorialDone = true; persist();
  if (S) S.tutorial = false;
  $("skipTutBtn").hidden = true; updateHUD(); updateShop(); updateSkills();
  $("metaLine").innerHTML = metaText(); repathEnemies();
  toast("教学已跳过，全部系统直接解锁");
});

document.querySelectorAll(".style-btn").forEach(function (b) {
  b.addEventListener("click", function () {
    ensureAudio(); S.reportStyle = b.dataset.style; persist();
    document.querySelectorAll(".style-btn").forEach(function (x) { x.classList.toggle("sel", x === b); });
    S.report = buildReport(S.won, S.reportStyle); $("reportText").textContent = S.report;
    toast("已按「" + b.textContent.trim().slice(0, 4) + "」汇报");
  });
});

function syncMotionBtn() {
  $("motionBtn").textContent = reduceMotion ? "动态 减少" : "动态 正常";
  $("motionBtn").setAttribute("aria-pressed", reduceMotion ? "true" : "false");
  if (window.JuiceFX) JuiceFX.setReduceMotion(reduceMotion);
}
$("motionBtn").addEventListener("click", function () {
  ensureAudio(); reduceMotion = !reduceMotion; save.reduceMotion = reduceMotion; persist(); syncMotionBtn();
  toast(reduceMotion ? "已减少动态效果：关震屏/闪光，粒子减量" : "动态效果恢复正常");
});
syncMotionBtn();

$("soundBtn").addEventListener("click", function () {
  var next = !(window.AudioFX ? AudioFX.isOn() : true);
  if (window.AudioFX) AudioFX.setEnabled(next);
  $("soundBtn").textContent = next ? "音效 开" : "音效 关";
  $("soundBtn").setAttribute("aria-pressed", next ? "true" : "false");
});

$("ambienceBtn").addEventListener("click", function () {
  var next = !(window.AudioFX ? AudioFX.isAmbienceOn() : false);
  if (window.AudioFX) AudioFX.setAmbience(next);
  $("ambienceBtn").textContent = next ? "白噪 开" : "白噪 关";
  $("ambienceBtn").setAttribute("aria-pressed", next ? "true" : "false");
  toast(next ? "办公室空调轻白噪已开启" : "办公室白噪已关闭");
});

$("mergeBtn").addEventListener("click", function () {
  ensureAudio(); if (!S.selTower) return;
  if (!mergeAllowed()) { toast("合成/融合第 4 波解锁（教学中）"); return; }
  S.mergeArm = true;
  hint("合成/融合：再点<b>另一座塔</b>——同名同星升星，异名按配方融合，先预览再确认。");
});
$("sellBtn").addEventListener("click", function () {
  var tw = S.selTower; if (!tw || mods().noSell) return;
  if (S.inMeeting > 0) { toast("正在开会，不能拆塔"); return; }
  pushUndo();
  var gain = Math.floor(tw.invested * 0.7); S.beans += gain;
  S.towers = S.towers.filter(function (t) { return t !== tw; });
  burst(tw.x, tw.y, "#cfe8dd", 12, 90); floater(tw.x, tw.y - 20, "+" + gain + " 豆", "#ffe08a");
  S.selTower = null; if (window.AudioFX) AudioFX.sell(); repathEnemies();
  updateHUD(); updateShop(); updateSelPanel();
});

function newGame(daily, affixIdx, rank, opts) {
  S = freshState(daily, true, affixIdx, rank, opts);
  S.state = "playing";
  moyuOff();
  if (window.JuiceFX) JuiceFX.reset();
  clearSnapshot();
  say(daily ? "今日工单：" + S.affix.name + "。守住工位！" : "9:00 上班，守住工位到 18:00。", 2);
  S.suspicion = S.suspicion0; S.prepStart = S.time;
  hideConfirm(); $("undoBtn").disabled = true;
  $("menuOverlay").hidden = true; $("overOverlay").hidden = true;
  $("draftOverlay").hidden = true; $("teaOverlay").hidden = true; $("posterModal").hidden = true;
  S.paused = false; S.speed = 1; syncPauseBtn();
  $("filterBtn").setAttribute("aria-pressed", "true");
  repathEnemies(); rollShop(); updateHUD(); updateShop(); updatePreview(); updateWaveBtn(); updateSelPanel(); updateOwned(); updateSkills();
  hint(S.tutorial
    ? '教学局第 1 波：迷宫已预置大半（布局 ' + (S.layoutIdx + 1) + '/3 轮换），<b>幽灵格</b>可一键补齐。买咖啡机放下，<b>15 秒内开波最高 <span class="nowrap">+18&nbsp;豆</span></b>。'
    : '9:00 上班！隔断已预置（布局 ' + (S.layoutIdx + 1) + '/3 轮换），先买塔再用家具绕长路线。' + (S.affix ? "<br>词缀 <b>" + S.affix.name + "</b>：" + S.affix.desc : ""));
  toast(daily ? "今日工单开工：" + S.affix.name : "新的一天，守住工位到 18:00！");
}

$("continueBtn").addEventListener("click", function () { ensureAudio(); restoreSnapshot(); });
$("startBtn").addEventListener("click", function () { ensureAudio(); newGame(false, null, 0); });
$("rankBtn").addEventListener("click", function () {
  ensureAudio();
  if (!(save.rankSel > 0)) { toast("先在下方职级印章里选一个已解锁职级（通关标准局解锁正式员工）"); return; }
  newGame(false, null, save.rankSel);
});
$("dailyBtn").addEventListener("click", function () {
  ensureAudio();
  var a = dailyAffixFor(new Date());
  toast("今日工单同题：词缀「" + a.name + "」");
  newGame(true, null, 0);
});
$("restartBtn").addEventListener("click", function () {
  ensureAudio();
  if (S && S.state === "playing" && (S.wave > 0 || S.towers.length)) {
    showConfirm("确认重开？本局进度（第 " + S.wave + " 波）将作废，工时币不结算。",
      function () { newGame(S.daily, null, S.rank); });
  } else newGame(S ? S.daily : false, null, S ? S.rank : 0);
});
$("againBtn").addEventListener("click", function () { ensureAudio(); newGame(S.daily, null, S.rank); });
$("posterBtn").addEventListener("click", function () { ensureAudio(); openPosterModal(); });
$("posterDownloadBtn").addEventListener("click", function () { ensureAudio(); downloadOrSharePoster(); });
$("posterCloseBtn").addEventListener("click", function () { $("posterModal").hidden = true; });

$("copyBattleBtn").addEventListener("click", function () {
  var d = new Date(), dateStr = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  var blocks = S.waveResults.map(function (r) { return r === "green" ? "🟩" : r === "yellow" ? "🟨" : r === "red" ? "🟥" : "⬜"; }).join("");
  var text = "[马楠守工位 · 战报] " + dateStr + "\n" +
    (S.won ? "18:00 准点下班！" : "撑到 " + clockLabel()) + " · 第 " + S.wave + "/12 波 · 评级 " + $("overRating").textContent.replace("评级：", "") + "\n" +
    (S.daily ? "今日工单词缀：" + S.affix.name + " · 连续打卡 " + (save.dailyStreak ? save.dailyStreak.count : 0) + " 天" : "职级：" + RANKS[S.rank].name) +
    " · 分数 " + S.score + " · 处理事务 " + S.kills + " 件 · 最高连 " + S.bestCombo + "\n" +
    "12 波：" + blocks + "（绿无漏/黄有漏/红事故）\n" +
    "重要邮件送达 " + S.stats.importantOk + " 封" + (S.stats.importantBad ? "（误删 " + S.stats.importantBad + "）" : "") +
    " · 险些被抓 " + (S.stats.nearMisses || 0) + " 次\n" +
    $("extremeLine").textContent;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function () { toast("战报已复制"); }, function () { toast("复制失败"); });
  } else toast("当前环境不支持一键复制");
});
$("copyBtn").addEventListener("click", function () {
  var text = S.report + "\n——《马楠守工位·准点下班》分数 " + S.score;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function () { toast("周报已复制，去发给老板吧"); }, function () { toast("复制失败"); });
  } else toast("当前环境不支持一键复制");
});

function autoPause() {
  moyuOff();
  if (S && S.state === "playing" && !S.paused && S.active) {
    S.paused = true; syncPauseBtn();
    toast("已自动暂停（切后台保护），点「已暂停 · 继续」回到战场");
  }
}
document.addEventListener("visibilitychange", function () { if (document.hidden) autoPause(); });
window.addEventListener("blur", autoPause);

/* ============ 启动与主循环 ============ */
if (window.Art) Art.init();
var _urlParams = (typeof URLSearchParams === "function") ? new URLSearchParams(location.search) : null;
var _urlDailyDate = _urlParams ? parseDailyParam(_urlParams.get("daily")) : null;
var _urlSeed = _urlParams ? parseSeedParam(_urlParams.get("seed")) : null;
S = freshState(false);
buildShopUI(); repathEnemies(); rollShop();
updateHUD(); updateShop(); updatePreview(); updateWaveBtn(); updateOwned(); updateSkills();
$("metaLine").innerHTML = metaText();
updateRankUI();
updateContinueBtn();
$("skipTutBtn").hidden = !!save.tutorialDone;
if (_urlDailyDate) {
  newGame(true, null, 0, { dailyDate: _urlDailyDate });
  toast("今日工单挑战 " + dateKey(_urlDailyDate) + " · 词缀「" + S.affix.name + "」");
} else if (_urlSeed != null) {
  newGame(false, null, 0, { seed: _urlSeed });
  toast("种子挑战已开局 · seed=" + _urlSeed);
} else {
  hint("点「标准上班」进入战场。");
}

var lastTs = performance.now();
function frame(ts) {
  var dt = Math.min(0.05, (ts - lastTs) / 1000); lastTs = ts;
  var modalOpen = !$("draftOverlay").hidden || !$("teaOverlay").hidden || !$("posterModal").hidden;
  if (S.state === "playing" && !S.paused && !modalOpen) {
    if (S.hitstop > 0) S.hitstop -= dt;
    else {
      var cf = 1;
      if (S.active && !S.queue.length && S.enemies.length > 0) {
        if (S.enemies.length <= 3) cf = cardCount("alarm") ? 2.6 : 2.1;
        else if (S.enemies.length <= 6) cf = cardCount("alarm") ? 1.8 : 1.5;
      }
      update(dt * S.speed * cf);
    }
  } else if (S.state === "menu") {
    S.time += dt; S.bossPatrol.t += dt;
  } else if (S.state === "over") {
    S.time += dt;
    if (window.JuiceFX) JuiceFX.update(dt, S, false);
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
