"use strict";
/* ============ 静态数据表 (data.js) ============ */
var COLS = 12, ROWS = 8, CELL = 64, W = COLS * CELL, H = ROWS * CELL;
var DEFAULT_START = { gx: 0, gy: 3 }, DEFAULT_GOAL = { gx: 11, gy: 4 };
var START = { gx: 0, gy: 3 }, GOAL = { gx: 11, gy: 4 };

var SAVE_KEY = "magame09:manan_zhundian_v2";
var OLD_SAVE_KEY = "manan_zhundian_v2";
var SNAPSHOT_KEY = "magame09:run_snapshot_v1";
var SAVE_VERSION = 4;

var UNLOCKS = [
  { at: 25,  t: "拿铁扑击冷却 -3 秒", catCd: -3 },
  { at: 80,  t: "开局 +40 豆（仅标准局）", beans: 40, numeric: true },
  { at: 150, t: "茶水间折豆 +15 豆（仅标准局）", foldBonus: 15 },
  { at: 240, t: "开局自带 Ctrl+Z（仅标准局）", ctrlz: true, numeric: true },
  { at: 360, t: "冷淡的「不」变体：额外全场减速", coldVariant: true },
  { at: 520, t: "新融合配方：咖啡机+订书机=拿铁拉花炮", latteRecipe: true }
];

var RANKS = [
  { name: "实习生", desc: "标准难度" },
  { name: "正式员工", desc: "KPI 考核：事务血量 +8%，拒绝需求变更成本 +60%，开局专注 -1" },
  { name: "业务骨干", desc: "重要邮件每波 +1（过滤带宽不减、送达豆 -30%），钓鱼邮件血量 +50%、移速 +16%、得逞冻结 8 秒，议程血量 +14%" },
  { name: "项目主管", desc: "议程第 5 波提前且议程血量再 +5%，HR 约谈第 4 波加场，老板血量 +15%，第 6 波起会议怪每波 +1，需求变更不可拒绝，摸鱼收益 -25%（主管盯得紧）" },
  { name: "锅王", desc: "背锅体质：事务血量再 +3%，茶水间三选一少最后一次（第 11 波尾抽），开局专注 -2" }
];

var TOWERS = {
  coffee:    { name: "咖啡机",     icon: "☕", cost: 50,  range: 2.35, dmg: 6,  rate: 3.0,  proj: 470, color: "#8a4b2a", bg: "#f3e2d3", desc: "射速极快" },
  stapler:   { name: "订书机",     icon: "📌", cost: 70,  range: 3.0,  dmg: 21, rate: 0.92, proj: 580, color: "#c23b4e", bg: "#fbe3e7", crit: 0.25, desc: "远程 · 25%暴击" },
  plant:     { name: "发财树",     icon: "🌿", cost: 55,  range: 2.45, dmg: 4,  rate: 1.25, proj: 390, color: "#2e8b57", bg: "#dff2e4", slow: 0.45, slowDur: 1.7, desc: "叶片减速45%" },
  keyboard:  { name: "键盘炮",     icon: "⌨️", cost: 95,  range: 2.55, dmg: 23, rate: 0.75, proj: 440, color: "#3a5a8c", bg: "#e0e9f6", splash: 0.95, desc: "键帽溅射" },
  printer:   { name: "打印机",     icon: "🖨️", cost: 130, range: 3.2,  dmg: 68, rate: 0.46, proj: 410, color: "#5b5f97", bg: "#e6e6f4", splash: 0.72, desc: "纸团重炮" },
  perpetual: { name: "加班永动机", icon: "♾️", cost: 0,   range: 2.6,  dmg: 9,  rate: 4.6,  proj: 520, color: "#a33d12", bg: "#fde3cf", splash: 0.55, desc: "咖啡+键盘：连射溅射，越打越快", fusion: true },
  fountain:  { name: "报销单喷泉", icon: "🧾", cost: 0,   range: 3.0,  dmg: 42, rate: 0.7,  proj: 430, color: "#1d7a5f", bg: "#d9f2e4", splash: 0.95, slow: 0.35, slowDur: 1.6, desc: "打印机+发财树：溅射减速，击杀掉豆", fusion: true },
  mist:      { name: "冰美式雾化器", icon: "🧊", cost: 0, range: 2.7,  dmg: 8,  rate: 2.2,  proj: 460, color: "#2a7a9c", bg: "#dcf0f8", slow: 0.5, slowDur: 1.8, crit: 0.2, desc: "咖啡+发财树：强减速+暴击", fusion: true },
  minutes:   { name: "会议纪要炮", icon: "📋", cost: 0,   range: 2.9,  dmg: 55, rate: 0.6,  proj: 430, color: "#5d4385", bg: "#e9e1f6", splash: 1.25, desc: "键盘+打印机：大溅射，概率眩晕", fusion: true },
  latteart:  { name: "拿铁拉花炮", icon: "🐱", cost: 0,   range: 3.0,  dmg: 26, rate: 1.6,  proj: 560, color: "#b07a3e", bg: "#fbeed7", crit: 0.35, slow: 0.25, slowDur: 1.2, desc: "咖啡+订书机：高暴击拉花，附带减速", fusion: true },
  binder:    { name: "文件装订墙", icon: "🗂️", cost: 0,   range: 3.1,  dmg: 30, rate: 1.1,  proj: 600, color: "#7a5a1d", bg: "#f6ecd2", crit: 0.3, chain: 2, desc: "订书机+发财树：弹跳装订3个", fusion: true }
};

var SHOP_POOL = ["coffee", "coffee", "stapler", "plant", "plant", "keyboard", "printer", "stapler"];
var FUSION = {
  "coffee+keyboard": "perpetual",
  "plant+printer": "fountain",
  "coffee+plant": "mist",
  "keyboard+printer": "minutes",
  "plant+stapler": "binder"
};

var FURN = {
  partition: { name: "隔板",   cost: 12, icon: "▦" },
  cabinet:   { name: "文件柜", cost: 18, icon: "🗄️" },
  box:       { name: "快递箱", cost: 9,  icon: "📦" }
};

var ENEMIES = {
  mail:      { name: "邮件怪",          hp: 24,   speed: 70,  reward: 3,   leak: 1, r: 15 },
  important: { name: "重要邮件",        hp: 34,   speed: 62,  reward: 0,   leak: 0, r: 16 },
  phishing:  { name: "钓鱼邮件",        hp: 38,   speed: 78,  reward: 8,   leak: 2, r: 15 },
  replyall:  { name: "Reply-All",       hp: 58,   speed: 58,  reward: 6,   leak: 1, r: 17 },
  mini:      { name: "小邮件",          hp: 13,   speed: 86,  reward: 1,   leak: 1, r: 11 },
  doc:       { name: "报表怪",          hp: 60,   speed: 52,  reward: 5,   leak: 1, r: 17 },
  phone:     { name: "电话怪",          hp: 40,   speed: 106, reward: 6,   leak: 1, r: 15 },
  meeting:   { name: "会议怪",          hp: 165,  speed: 38,  reward: 10,  leak: 2, r: 21 },
  change:    { name: "需求变更",        hp: 86,   speed: 80,  reward: 9,   leak: 1, r: 17 },
  agenda:    { name: "会议议程",        hp: 400,  speed: 34,  reward: 34,  leak: 1, r: 20 },
  invite:    { name: "会议邀请·可选参加", hp: 110, speed: 30, reward: 18,  leak: 1, r: 19 },
  boss:      { name: "老板",            hp: 1650, speed: 36,  reward: 150, leak: 5, r: 27 }
};

var AGENDA = [
  { label: "同步进度",   weak: ["coffee", "perpetual", "mist"], hint: "咖啡机" },
  { label: "对齐目标",   weak: ["keyboard", "perpetual", "minutes"], hint: "键盘炮" },
  { label: "明确责任人", weak: ["printer", "fountain", "minutes"], hint: "打印机" },
  { label: "约下次会",   weak: ["plant", "stapler", "mist", "binder", "fountain"], hint: "发财树/订书机" }
];
var AGENDA_TOWER = ["coffee", "keyboard", "printer", "plant"];

var CLOCK = ["9:00", "9:45", "10:30", "11:15", "12:00", "13:00", "13:45", "14:30", "15:15", "16:00", "16:45", "17:30"];
var WAVE_NAME = [
  "早会冲击", "收件箱爆炸", "需求小改一下", "午休前冲刺",
  "午后邮件潮", "下午茶危机", "报表轰炸", "电话连环call",
  "临时需求", "KPI验收", "下班前突袭", "老板查岗"
];

var DEMANDS = [
  { id: "repair",      name: "咖啡机检修", desc: "本波咖啡机攻速 -60%。", apply: function(m) { m.coffeeRate *= 0.4; } },
  { id: "color",       name: "报表要彩印", desc: "本波非打印机对报表怪只造成 40% 伤害。", apply: function(m) { m.docResist = true; } },
  { id: "group",       name: "领导在群里", desc: "本波不能拆解塔（会被看见）。", apply: function(m) { m.noSell = true; } },
  { id: "slipper",     name: "穿拖鞋上班", desc: "本波敌人移速 +18%，但奖励 +40%。", apply: function(m) { m.enemySpeed *= 1.18; m.rewardMul *= 1.4; } },
  { id: "plantgone",   name: "绿植被搬走", desc: "本波发财树射程减半。", apply: function(m) { m.plantRange *= 0.5; } },
  { id: "meetingroom", name: "会议室被占", desc: "本波会议怪血量 +40%，奖励翻倍。", apply: function(m) { m.meetingHp *= 1.4; m.meetingReward *= 2; } }
];

var CONTRACTS = {
  6: [
    {
      id: "vip", name: "合同甲 · 重要客户加急",
      burden: "本波重要邮件 +1 封（带宽未必够护）",
      reward: "重要邮件送达豆 +75%，装忙奖励 +30%",
      impPlus: 1,
      apply: function(m) { m.impBeansMul = 1.75; m.busyMul = 1.3; }
    },
    {
      id: "patrol", name: "合同乙 · 老板巡查加密",
      burden: "巡查速度 +30%，可疑度涨速 +20%",
      reward: "装忙奖励 +100%，重要邮件送达豆 +40%",
      apply: function(m) { m.suspMul *= 1.2; m.busyMul = 2.0; m.patrol = 1.3; m.impBeansMul = 1.4; }
    }
  ],
  9: [
    {
      id: "outsource", name: "合同甲 · 会议纪要外包",
      burden: "会议怪与议程怪血量 +15%",
      reward: "会议怪击杀豆 +60%，议程怪 +65%，摸鱼上限 +42 豆",
      apply: function(m) { m.meetingHp *= 1.15; m.agendaHp = 1.15; m.meetingReward *= 1.6; m.agendaReward = 1.65; m.moyuCapBonus = 42; }
    },
    {
      id: "quiet", name: "合同乙 · 全员静音办公",
      burden: "全塔攻速 -10%",
      reward: "全塔暴击 +14%，摸鱼上限 +60 豆、收益 +50%",
      apply: function(m) { m.rate *= 0.90; m.crit += 0.14; m.moyuMul *= 1.5; m.moyuCapBonus = 60; }
    }
  ]
};

var LAYOUTS = [
  [[3,0],[3,1],[3,2],[3,3],[3,4],[6,3],[6,4],[6,5],[6,6],[6,7],[9,0],[9,1],[9,2],[9,3]],
  [[3,3],[3,4],[3,5],[3,6],[3,7],[6,0],[6,1],[6,2],[6,3],[6,4],[9,4],[9,5],[9,6],[9,7]],
  [[2,1],[2,2],[2,3],[2,4],[2,5],[5,3],[5,4],[5,5],[5,6],[5,7],[8,0],[8,1],[8,2],[8,3],[8,4]]
];

var CARDS = [
  { id: "espresso",   tag: "咖啡", name: "双倍浓缩",   desc: "全塔攻速 +11%（攻速叠加递减）" },
  { id: "sugar",      tag: "咖啡", name: "多加糖包",   desc: "全塔暴击率 +10%" },
  { id: "refill",     tag: "咖啡", name: "续杯免费",   desc: "全塔伤害 +12%" },
  { id: "readignore", tag: "摸鱼", name: "已读不回",   desc: "击杀时 18% 晾住附近敌人 1.6 秒" },
  { id: "toilet",     tag: "摸鱼", name: "带薪如厕",   desc: "立刻专注 +3，摸鱼单波上限 +25 豆" },
  { id: "headphone",  tag: "摸鱼", name: "降噪耳机",   desc: "电话怪/会议怪移速 -20%" },
  { id: "blindspot",  tag: "摸鱼", name: "摸鱼死角",   desc: "可疑度涨速 -45%" },
  { id: "ctrlz",      tag: "行政", name: "Ctrl+Z",     desc: "每波第一次漏怪被撤销（弹回入口）", max: 2 },
  { id: "reimburse",  tag: "行政", name: "报销加速",   desc: "击杀奖励 +22%" },
  { id: "archive",    tag: "行政", name: "归档整理",   desc: "三选一折豆 +20 豆，重要邮件送达额外 +16 豆" },
  { id: "pinmail",    tag: "行政", name: "重要邮件置顶", desc: "重要邮件送达专注 +1、分数翻倍" },
  { id: "sayno",      tag: "加班", name: "勇气可嘉",   desc: "「说不」技能冷却 -30%" },
  { id: "ragekb",     tag: "加班", name: "暴躁键盘",   desc: "溅射半径 +30%" },
  { id: "early",      tag: "加班", name: "提前打卡",   desc: "每波清场奖励 +26 豆" },
  { id: "laststand",  tag: "加班", name: "破釜沉舟",   desc: "专注 ≤8 时全塔伤害 +35%" },
  { id: "coldbrew",   tag: "咖啡", name: "冰博客",     desc: "全塔减速效果 +15%" },
  { id: "alarm",      tag: "摸鱼", name: "午休闹钟",   desc: "清场加速更强（剩余 ≤6 时 ×1.8、≤3 时 ×2.6）" },
  { id: "badge",      tag: "行政", name: "工牌挂绳",   desc: "精准过滤每波带宽 +1" },
  { id: "caffeine",   tag: "加班", name: "通宵咖啡因", desc: "老板在场时全塔伤害 +25%" },
  { id: "pourover",   tag: "咖啡", name: "手冲仪式",   desc: "咖啡机/加班永动机伤害 +30%，代价：其他塔攻速 -5%" },
  { id: "paperjam",   tag: "行政", name: "卡纸陷阱",   desc: "打印机系命中附带 25% 减速 1 秒，代价：打印机系攻速 -5%" },
  { id: "milktea",    tag: "万能", name: "团建奶茶",   desc: "计入你持有最多的标签（帮凑羁绊），全塔伤害 +6%，代价：摸鱼上限 -10 豆" }
];

var SYNERGY = {
  "咖啡": { 2: "全塔攻速 +5%", 4: "再 +17% 攻速（叠加递减）" },
  "摸鱼": { 2: "可疑度涨速 -20%，摸鱼上限 +30%", 4: "摸鱼上限 +60%，摸鱼时塔攻速惩罚减半，全塔伤害 +16%" },
  "行政": { 2: "击杀奖励 +10%，全塔伤害 +3%", 4: "再 +15% 奖励、伤害 +15%，过滤带宽 +1" },
  "加班": { 2: "全塔伤害 +5%", 4: "「说不」冷却 -25%，全塔伤害再 +16%" }
};

var DAILY_AFFIX = [
  { id: "monday",   name: "周一综合征", desc: "开局专注 -3，奖励 +20%", focus: -3, reward: 1.2 },
  { id: "allhands", name: "全员会议日", desc: "会议怪更多，降噪更值钱", meeting: 2 },
  { id: "busytrip", name: "老板出差",   desc: "巡查变慢，可疑度涨速减半", patrol: 0.6, susp: 0.5 },
  { id: "teambuild", name: "下午茶团建", desc: "摸鱼收入 +50%，塔射程 -0.2", moyu: 1.5, range: -0.2 },
  { id: "relocate", name: "工位搬迁日", desc: "棋盘左右镜像（入口在右、工位在左），开局 +25 豆", mirror: true, beans: 25 }
];

/* 周四固定为「工位搬迁日」（左右镜像），其他日期由日期种子在其余 4 个词缀间轮换 */
function dailyAffixFor(d) {
  d = d || new Date();
  if (d.getDay() === 4) return DAILY_AFFIX[4];
  var seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  return DAILY_AFFIX[seed % 4];
}

/* 交互式下午茶事件：第 4 波（午后醒神）与第 8 波（15:15 续命）清场触发，三选一 */
var TEA_EVENTS = {
  4: {
    title: "12:00 午后下午茶",
    sub: "行政发了点单链接，选一杯给下午续命（本局持续生效）：",
    choices: [
      {
        id: "iced_amer", tag: "提神", icon: "🧊", name: "冰美式加浓",
        desc: "本局全塔攻速 +8%，全塔伤害 +5%",
        effect: { rate: 1.08, dmg: 1.05 }
      },
      {
        id: "oat_latte", tag: "投喂", icon: "🥛", name: "燕麦拿铁 + 猫条",
        desc: "立刻 +35 豆，摸鱼单波上限 +18 豆，可疑度涨速 -12%",
        effect: { beansNow: 35, moyuCap: 18, suspMul: 0.88 }
      },
      {
        id: "matcha_cake", tag: "稳态", icon: "🍰", name: "抹茶千层",
        desc: "立刻专注 +2，「说不」技能冷却 -12%，全塔射程 +0.15",
        effect: { focusNow: 2, cdMul: 0.88, range: 0.15 }
      }
    ]
  },
  8: {
    title: "15:15 续命下午茶",
    sub: "冲刺 18:00 前最后一轮茶歇，选一份终局补给：",
    choices: [
      {
        id: "double_shot", tag: "爆发", icon: "⚡", name: "双份浓缩特调",
        desc: "本局全塔伤害 +12%，暴击率 +8%",
        effect: { dmg: 1.12, crit: 0.08 }
      },
      {
        id: "bubble_tea", tag: "摸鱼", icon: "🧋", name: "全糖波霸奶茶",
        desc: "立刻 +50 豆，摸鱼收益 +25%，摸鱼上限 +24 豆",
        effect: { beansNow: 50, moyuMul: 1.25, moyuCap: 24 }
      },
      {
        id: "herbal_tea", tag: "决战", icon: "🍵", name: "降火菊花茶",
        desc: "立刻专注 +3，「说不」冷却立刻清零，击杀奖励 +15%",
        effect: { focusNow: 3, resetSkills: true, rewardMul: 1.15 }
      }
    ]
  }
};

/* 摸鱼 4 档连续倍率（按连续摸鱼秒数递升） */
var MOYU_TIERS = [
  { minSec: 0,   mul: 1.00, label: "×1.00", name: "浅摸" },
  { minSec: 2.5, mul: 1.25, label: "×1.25", name: "渐入佳境" },
  { minSec: 5.5, mul: 1.55, label: "×1.55", name: "深度摸鱼" },
  { minSec: 9.0, mul: 1.85, label: "×1.85", name: "摸鱼之神" }
];

var CHEERS = ["下班有望！", "漂亮！", "继续守住！", "咖啡续命！", "这波稳了。", "键盘冒烟了！"];

var FX_PRESETS = {
  kill:  { parts: 6,  shake: 0, hitstop: 0 },
  combo: { parts: 14, shake: 0, hitstop: 0 },
  elite: { parts: 30, shake: 4, hitstop: 0.05, hi: true },
  boss:  { parts: 42, shake: 6, hitstop: 0.09, hi: true },
  bad:   { parts: 16, shake: 5, hitstop: 0.04, hi: true }
};

var POSTER_URL = "https://shangzhenyu-cr.github.io/MaGame/09-clock-out/";
