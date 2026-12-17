"use strict";
/* ============ 升级版办公室微缩场景与角色美术模块 (art.js) ============ */
(function (global) {
  var ASSET_VER = "20261217";
  var PORTRAIT_SRCS = [
    "../assets/character/head-0.png",
    "../assets/character/head-1.png",
    "../assets/character/head-2.png",
    "../assets/character/head-3.png"
  ];

  var SPRITE_KEYS = [
    /* Scene & Characters (3) */
    "bg_office",
    "sprite_desk_manan",
    "sprite_latte",
    /* Base Towers (5) */
    "tower_coffee",
    "tower_stapler",
    "tower_plant",
    "tower_keyboard",
    "tower_printer",
    /* Fusion Towers (6) */
    "tower_perpetual",
    "tower_fountain",
    "tower_mist",
    "tower_minutes",
    "tower_latteart",
    "tower_binder",
    /* Furniture (3) */
    "furn_partition",
    "furn_cabinet",
    "furn_box",
    /* Enemies (12) */
    "enemy_mail",
    "enemy_important",
    "enemy_phishing",
    "enemy_replyall",
    "enemy_mini",
    "enemy_doc",
    "enemy_phone",
    "enemy_meeting",
    "enemy_change",
    "enemy_agenda",
    "enemy_invite",
    "enemy_boss"
  ];

  var portraits = [null, null, null, null];
  var portraitsLoaded = 0;
  var portraitsFailed = 0;

  var sprites = {};
  var spritesLoaded = 0;
  var spritesFailed = 0;

  var textures = { carpetA: null, carpetB: null, wood: null, floorCache: null };
  var texturesBaked = false;
  var initialized = false;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function circle(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }

  function getSprite(key) {
    var img = sprites[key];
    if (img && img.complete && img.naturalWidth > 0) return img;
    return null;
  }

  function bakeTile(base, stripe, dot) {
    var c = document.createElement("canvas");
    c.width = CELL;
    c.height = CELL;
    var g = c.getContext("2d");
    g.fillStyle = base;
    g.fillRect(0, 0, CELL, CELL);
    g.fillStyle = stripe;
    for (var y = 2; y < CELL; y += 6) g.fillRect(0, y, CELL, 1.5);
    g.fillStyle = dot;
    for (var x = 3; x < CELL; x += 8) {
      for (var yy = 4; yy < CELL; yy += 8) g.fillRect(x, yy, 2, 1.5);
    }
    g.strokeStyle = "rgba(255,255,255,0.18)";
    g.lineWidth = 1;
    g.strokeRect(0.5, 0.5, CELL - 1, CELL - 1);
    return c;
  }

  function bakeWood() {
    var c = document.createElement("canvas");
    c.width = 64;
    c.height = 32;
    var g = c.getContext("2d");
    g.fillStyle = "#b88256";
    g.fillRect(0, 0, 64, 32);
    g.strokeStyle = "rgba(92,54,26,0.22)";
    g.lineWidth = 1.4;
    for (var i = 3; i < 32; i += 6) {
      g.beginPath();
      g.moveTo(0, i);
      g.bezierCurveTo(20, i + 2, 44, i - 2, 64, i + 1);
      g.stroke();
    }
    return c;
  }

  function bakeFloorCache() {
    var c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    var g = c.getContext("2d");
    for (var gy = 0; gy < ROWS; gy++) {
      for (var gx = 0; gx < COLS; gx++) {
        var tile = (gx + gy) % 2 ? textures.carpetA : textures.carpetB;
        g.drawImage(tile, gx * CELL, gy * CELL);
      }
    }
    g.fillStyle = "rgba(28,58,48,0.14)";
    g.fillRect(0, 0, W, 6);
    g.fillStyle = "rgba(255,255,255,0.22)";
    g.fillRect(0, 6, W, 2);
    g.fillStyle = "rgba(24,52,44,0.12)";
    g.fillRect(0, H - 5, W, 5);
    return c;
  }

  function init() {
    if (initialized) return;
    initialized = true;
    try {
      textures.carpetA = bakeTile("#bfd8cc", "rgba(32,74,62,0.045)", "rgba(255,255,255,0.09)");
      textures.carpetB = bakeTile("#cde3d8", "rgba(32,74,62,0.035)", "rgba(255,255,255,0.12)");
      textures.wood = bakeWood();
      textures.floorCache = bakeFloorCache();
      texturesBaked = true;
    } catch (e) {
      texturesBaked = false;
    }

    PORTRAIT_SRCS.forEach(function (src, idx) {
      var img = new Image();
      img.decoding = "async";
      img.onload = function () {
        if (img.naturalWidth > 0) {
          portraits[idx] = img;
          portraitsLoaded++;
        } else {
          portraitsFailed++;
        }
      };
      img.onerror = function () { portraitsFailed++; };
      img.src = src;
    });

    SPRITE_KEYS.forEach(function (key) {
      var img = new Image();
      img.decoding = "async";
      img.onload = function () {
        if (img.naturalWidth > 0) {
          spritesLoaded++;
        } else {
          spritesFailed++;
        }
      };
      img.onerror = function () { spritesFailed++; };
      img.src = "./assets/" + key + ".png?v=" + ASSET_VER;
      sprites[key] = img;
    });
  }

  function getPortrait(idx) {
    var i = clamp(idx || 0, 0, 3);
    return portraits[i] || portraits[0] || null;
  }

  function isMirrored(S) {
    return !!(S && S.affix && S.affix.mirror);
  }

  /* ============ 地板与路线绘制 ============ */
  function drawFloor(ctx, S, helpers) {
    var mir = isMirrored(S);
    var bgImg = getSprite("bg_office");
    if (bgImg) {
      ctx.save();
      if (mir) {
        ctx.translate(W, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(bgImg, 0, 0, W, H);
      ctx.restore();
    } else if (textures.floorCache) {
      ctx.drawImage(textures.floorCache, 0, 0);
    } else {
      for (var gy = 0; gy < ROWS; gy++) {
        for (var gx = 0; gx < COLS; gx++) {
          ctx.fillStyle = (gx + gy) % 2 ? "#bfd8cc" : "#cde3d8";
          ctx.fillRect(gx * CELL, gy * CELL, CELL, CELL);
        }
      }
    }

    /* 柔和网格线 */
    ctx.strokeStyle = bgImg ? "rgba(26,68,56,0.065)" : "rgba(26,68,56,0.08)";
    ctx.lineWidth = 1;
    for (var x = 1; x < COLS; x++) {
      ctx.beginPath(); ctx.moveTo(x * CELL, 0); ctx.lineTo(x * CELL, H); ctx.stroke();
    }
    for (var y = 1; y < ROWS; y++) {
      ctx.beginPath(); ctx.moveTo(0, y * CELL); ctx.lineTo(W, y * CELL); ctx.stroke();
    }

    /* 迷宫走廊路线预览 */
    var path = helpers.currentPath();
    if (path && path.length) {
      var entryX = mir ? W + 10 : -10;
      var entryY = (START.gy + 0.5) * CELL;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = bgImg ? "rgba(62,98,116,0.22)" : "rgba(74,104,126,0.28)";
      ctx.lineWidth = CELL * 0.68;
      ctx.beginPath();
      ctx.moveTo(entryX, entryY);
      path.forEach(function (c) { ctx.lineTo((c.gx + 0.5) * CELL, (c.gy + 0.5) * CELL); });
      ctx.stroke();

      ctx.strokeStyle = "rgba(255,255,255,0.82)";
      ctx.lineWidth = 3.2;
      ctx.setLineDash([11, 15]);
      ctx.lineDashOffset = helpers.reduceMotion ? 0 : -S.time * 52;
      ctx.beginPath();
      ctx.moveTo(entryX, entryY);
      path.forEach(function (c) { ctx.lineTo((c.gx + 0.5) * CELL, (c.gy + 0.5) * CELL); });
      ctx.stroke();
      ctx.setLineDash([]);

      /* 方向箭头（每 3 格一个） */
      ctx.fillStyle = "rgba(255,255,255,0.78)";
      for (var pi = 1; pi < path.length - 1; pi += 3) {
        var a = path[pi], b = path[pi + 1];
        var mx = (a.gx + b.gx + 1) * 0.5 * CELL;
        var my = (a.gy + b.gy + 1) * 0.5 * CELL;
        var ang = Math.atan2(b.gy - a.gy, b.gx - a.gx);
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(6, 0); ctx.lineTo(-4, -5); ctx.lineTo(-4, 5); ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      if (S.leakHighlightUntil && S.time < S.leakHighlightUntil) {
        ctx.strokeStyle = "rgba(217,43,43,0.55)";
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(entryX, entryY);
        path.forEach(function (c) { ctx.lineTo((c.gx + 0.5) * CELL, (c.gy + 0.5) * CELL); });
        ctx.stroke();
      }
      ctx.restore();
    }

    /* 首局幽灵建议补位 */
    if (S.ghostCells && S.ghostCells.length && S.wave === 0) {
      S.ghostCells.forEach(function (c) {
        if (S.furn[c.gx + "," + c.gy] || helpers.towerAt(c.gx, c.gy)) return;
        ctx.save();
        ctx.globalAlpha = helpers.reduceMotion ? 0.68 : 0.55 + 0.2 * Math.sin(S.time * 4);
        ctx.fillStyle = "rgba(14,124,107,0.14)";
        rr(ctx, c.gx * CELL + 5, c.gy * CELL + 5, CELL - 10, CELL - 10, 9);
        ctx.fill();
        ctx.strokeStyle = "#0e7c6b";
        ctx.lineWidth = 2.6;
        ctx.setLineDash([7, 6]);
        rr(ctx, c.gx * CELL + 5, c.gy * CELL + 5, CELL - 10, CELL - 10, 9);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#0e7c6b";
        ctx.font = "900 12px 'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("补隔板", c.gx * CELL + 32, c.gy * CELL + 37);
        ctx.restore();
      });
    }

    /* 第 8 波同事抄近道红虚线格 */
    if (S.shortcutCell && S.wave >= 7 && S.wave <= 8) {
      var sc = S.shortcutCell;
      ctx.save();
      ctx.strokeStyle = "rgba(217,43,43,0.92)";
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      rr(ctx, sc.gx * CELL + 4, sc.gy * CELL + 4, CELL - 8, CELL - 8, 9);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#c0392b";
      ctx.font = "900 12px 'Noto Sans SC','PingFang SC',sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("捷径", sc.gx * CELL + 32, sc.gy * CELL + 18);
      ctx.restore();
    }

    /* 免费搬运家具选中框 */
    if (S.moveSel) {
      ctx.save();
      ctx.strokeStyle = "#e8a812";
      ctx.lineWidth = 3.4;
      rr(ctx, S.moveSel.gx * CELL + 3, S.moveSel.gy * CELL + 3, CELL - 6, CELL - 6, 9);
      ctx.stroke();
      ctx.fillStyle = "#8a5a12";
      ctx.font = "900 12px 'Noto Sans SC','PingFang SC',sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("搬这件", S.moveSel.gx * CELL + 32, S.moveSel.gy * CELL + 18);
      ctx.restore();
    }
  }

  /* ============ 2.5D 办公家具绘制（优先 PNG 精灵，失败时矢量兜底） ============ */
  function drawFurn(ctx, S) {
    for (var k in S.furn) {
      var p = k.split(","), gx = +p[0], gy = +p[1], kind = S.furn[k];
      var key = kind === "partition" ? "furn_partition" : kind === "cabinet" ? "furn_cabinet" : "furn_box";
      var img = getSprite(key);
      ctx.save();
      ctx.translate((gx + 0.5) * CELL, (gy + 0.5) * CELL);
      if (img) {
        var sz = 68;
        ctx.drawImage(img, -sz / 2, -sz / 2 - 2, sz, sz);
      } else {
        ctx.fillStyle = "rgba(18,46,38,0.20)";
        ctx.beginPath(); ctx.ellipse(0, 23, 26, 7.5, 0, 0, Math.PI * 2); ctx.fill();
        if (kind === "partition") {
          ctx.fillStyle = "#5c7e9c"; rr(ctx, -27, -23, 54, 47, 6); ctx.fill();
          ctx.fillStyle = "#88aecb"; rr(ctx, -25, -24, 50, 39, 5); ctx.fill();
          ctx.fillStyle = "#b5d2e7"; rr(ctx, -21, -20, 42, 28, 4); ctx.fill();
          ctx.fillStyle = "#e3eef6"; rr(ctx, -25, -24, 50, 4.5, 2); ctx.fill();
          ctx.fillStyle = "#486580"; ctx.fillRect(-22, 19, 8, 5); ctx.fillRect(14, 19, 8, 5);
          ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.font = "900 10.5px 'Noto Sans SC','PingFang SC',sans-serif";
          ctx.textAlign = "center"; ctx.fillText("隔板", 0, -2);
        } else if (kind === "cabinet") {
          ctx.fillStyle = "#6c7f8e"; rr(ctx, -23, -25, 46, 50, 5); ctx.fill();
          ctx.fillStyle = "#dbe4ea"; rr(ctx, -22, -25, 44, 11, 4); ctx.fill();
          ctx.fillStyle = "#95a8b6"; rr(ctx, -21, -15, 42, 38, 3); ctx.fill();
          [-12, 1, 14].forEach(function (dy) {
            ctx.fillStyle = "#e8eff3"; rr(ctx, -17, dy, 34, 10, 2); ctx.fill();
            ctx.fillStyle = "#546675"; rr(ctx, -6, dy + 3.5, 12, 3, 1.5); ctx.fill();
          });
        } else {
          ctx.fillStyle = "#c08949"; rr(ctx, -24, -18, 48, 41, 4); ctx.fill();
          ctx.fillStyle = "#dfb072"; rr(ctx, -24, -20, 48, 16, 4); ctx.fill();
          ctx.fillStyle = "rgba(255,244,218,0.75)";
          ctx.fillRect(-4, -20, 8, 16); ctx.fillRect(-24, -8, 48, 5);
          ctx.fillStyle = "#fffaf0"; rr(ctx, -18, 2, 18, 14, 2); ctx.fill();
          ctx.fillStyle = "#8a5a24"; ctx.fillRect(-15, 6, 12, 2); ctx.fillRect(-15, 10, 8, 2);
          ctx.font = "900 10px 'Noto Sans SC','PingFang SC',sans-serif";
          ctx.textAlign = "center"; ctx.fillText("快递", 11, 13);
        }
      }
      ctx.restore();
    }
  }

  /* ============ 入口门 & 马楠真实头像工位（支持左右镜像且文字/头像正立） ============ */
  function drawDoorDesk(ctx, S) {
    var mir = isMirrored(S);
    var bgImg = getSprite("bg_office");
    var doorY = (START.gy + 0.5) * CELL;

    /* 1. 事务入口门：bg_office.png 已自带精绘办公室门；缺失时用矢量兜底 */
    if (!bgImg) {
      var doorX = mir ? W - 15 : 15;
      ctx.save();
      ctx.translate(doorX, doorY);
      ctx.fillStyle = "rgba(18,40,34,0.22)"; rr(ctx, -16, -29, 32, 62, 5); ctx.fill();
      ctx.fillStyle = "#6e4226"; rr(ctx, -15, -31, 30, 62, 5); ctx.fill();
      ctx.fillStyle = "#945f3b"; rr(ctx, -11, -26, 22, 52, 3); ctx.fill();
      ctx.fillStyle = "#cde5ee"; rr(ctx, -7, -21, 14, 18, 2); ctx.fill();
      ctx.fillStyle = "#ffd166"; circle(ctx, mir ? -6 : 6, 4, 3.5); ctx.fill();
      ctx.restore();
    }

    var doorBadgeX = mir ? W - 78 : 2;
    ctx.fillStyle = "rgba(128,36,36,0.92)";
    rr(ctx, doorBadgeX, doorY - 49, 76, 20, 9); ctx.fill();
    ctx.strokeStyle = "rgba(255,236,210,0.65)"; ctx.lineWidth = 1.2;
    rr(ctx, doorBadgeX, doorY - 49, 76, 20, 9); ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "900 12px 'Noto Sans SC','PingFang SC',sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("事务入口", doorBadgeX + 38, doorY - 35);

    /* 2. 马楠的工位 */
    var dy = (GOAL.gy + 0.5) * CELL;
    var bob = Math.sin(S.time * 2.4) * 1.4;
    var panic = S.mood > 0;
    var portraitIdx = panic ? 3 : S.won ? 1 : S.moyu ? 2 : (S.combo >= 8 ? 1 : 0);
    var pImg = getPortrait(portraitIdx);
    var deskImg = getSprite("sprite_desk_manan");

    if (deskImg) {
      /* 精绘工位精灵 256x256：头部锚点 rect x=107, y=31, w=62, h=70 (cx=138, cy=66, neck=(138,95)) */
      var sz = 104;
      var scale = sz / 256;
      var drawX = mir ? 2 : (W - sz - 2);
      var drawY = dy - sz * 0.56;

      ctx.save();
      if (mir) {
        ctx.translate(drawX + sz, drawY);
        ctx.scale(-1, 1);
        ctx.drawImage(deskImg, 0, 0, sz, sz);
      } else {
        ctx.drawImage(deskImg, drawX, drawY, sz, sz);
      }
      ctx.restore();

      /* 马楠实时表情头像：始终正立不翻转，精确锚定在衣领颈部 */
      var rawCx = 138;
      var headCx = mir ? (drawX + (256 - rawCx) * scale) : (drawX + rawCx * scale);
      var headCy = drawY + 66 * scale + bob;
      var headR = 31 * scale;

      ctx.save();
      /* 柔和表情光晕环 */
      circle(ctx, headCx, headCy, headR + 1.8);
      ctx.fillStyle = panic ? "#ffe0dc" : (S.moyu ? "#fff3cf" : "#e2f5ec");
      ctx.fill();
      ctx.save();
      circle(ctx, headCx, headCy, headR);
      ctx.clip();
      if (pImg) {
        var pw = 62 * scale, ph = 70 * scale;
        ctx.drawImage(pImg, headCx - pw * 0.5, headCy - ph * 0.5 - 1 * scale, pw, ph);
      } else {
        ctx.fillStyle = "#ffd9b8"; circle(ctx, headCx, headCy, headR * 0.85); ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = panic ? "#d93838" : (S.moyu ? "#e8a812" : "#0e7c6b");
      ctx.lineWidth = 2.2;
      circle(ctx, headCx, headCy, headR);
      ctx.stroke();
      ctx.restore();

      /* 状态小气泡（摸鱼中 / 救命?!） */
      if (panic || S.moyu) {
        var bText = panic ? "救命?!" : "摸鱼中";
        var bX = mir ? headCx + 24 : headCx - 24;
        var bY = headCy - 18 + bob * 0.5;
        ctx.save();
        ctx.fillStyle = panic ? "rgba(208,48,48,0.94)" : "rgba(232,168,18,0.96)";
        rr(ctx, bX - 22, bY - 9, 44, 17, 7); ctx.fill();
        ctx.fillStyle = panic ? "#fff" : "#3a2500";
        ctx.font = "900 10px 'Noto Sans SC','PingFang SC',sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(bText, bX, bY + 3.2);
        ctx.restore();
      }
    } else {
      /* 矢量兜底 */
      var dx = mir ? 34 : W - 34;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.fillStyle = "rgba(16,42,36,0.20)";
      ctx.beginPath(); ctx.ellipse(0, 26, 36, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#3a4c62"; rr(ctx, -15, -4 + bob * 0.3, 30, 30, 9); ctx.fill();
      ctx.fillStyle = S.moyu ? "#e8a812" : "#1fae93"; rr(ctx, -15, -15 + bob, 30, 25, 10); ctx.fill();
      var hy = -28 + bob;
      ctx.save();
      circle(ctx, 0, hy, 17);
      ctx.fillStyle = S.moyu ? "#fff3cf" : (panic ? "#ffe0dc" : "#e2f5ec"); ctx.fill();
      ctx.clip();
      if (pImg) ctx.drawImage(pImg, -17, hy - 17, 34, 34);
      ctx.restore();
      ctx.strokeStyle = panic ? "#d93838" : (S.moyu ? "#e8a812" : "#0e7c6b");
      ctx.lineWidth = 2.6; circle(ctx, 0, hy, 17); ctx.stroke();
      ctx.restore();
    }

    /* 标题与专注条（始终正立） */
    var badgeX = mir ? 12 : W - 92;
    ctx.fillStyle = "rgba(14,60,50,0.92)";
    rr(ctx, badgeX, dy - 72, 80, 20, 9); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 1.2;
    rr(ctx, badgeX, dy - 72, 80, 20, 9); ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "900 12px 'Noto Sans SC','PingFang SC',sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("马楠的工位", badgeX + 40, dy - 58);

    var barX = mir ? 14 : W - 86;
    ctx.fillStyle = "rgba(0,0,0,0.38)";
    rr(ctx, barX, dy + 44, 72, 8, 4); ctx.fill();
    ctx.fillStyle = S.focus > 6 ? "#37c978" : "#e05252";
    rr(ctx, barX, dy + 44, 72 * clamp(S.focus / Math.max(1, S.maxFocus || 20), 0, 1), 8, 4); ctx.fill();
  }

  /* ============ 拿铁小猫绘制（优先 PNG 精灵，带呼吸与扑击动画） ============ */
  function drawCat(ctx, S) {
    if (!S.cat) return;
    var cx = (S.cat.gx + 0.5) * CELL, cy = (S.cat.gy + 0.5) * CELL;
    var img = getSprite("sprite_latte");

    if (S.cat.sel) {
      ctx.strokeStyle = "#f2c14e"; ctx.lineWidth = 3;
      rr(ctx, S.cat.gx * CELL + 3, S.cat.gy * CELL + 3, CELL - 6, CELL - 6, 9); ctx.stroke();
    }

    var px = cx, py = cy - 2;
    if (S.cat.anim > 0) {
      var t = 1 - Math.abs(S.cat.anim / 0.45 - 0.5) * 2;
      px = cx + (S.cat.ax - cx) * t;
      py = cy - 2 + (S.cat.ay - cy) * t - Math.sin(t * Math.PI) * 28;
    }
    var shake = S.cat.shakeT > 0 ? Math.sin(S.time * 40) * 3.5 : 0;
    var breathe = Math.sin(S.time * 3.2) * 0.025;

    ctx.save();
    if (img) {
      ctx.translate(px + shake, py + 12);
      ctx.scale(1 - breathe * 0.6, 1 + breathe);
      var sz = 68;
      ctx.drawImage(img, -sz / 2, -sz + 14, sz, sz);
    } else {
      ctx.translate(px + shake, py);
      ctx.fillStyle = "#de9b16"; ctx.beginPath(); ctx.ellipse(0, 16, 28, 11.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f9d26b"; ctx.beginPath(); ctx.ellipse(0, 13, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f2a65a"; rr(ctx, -16, -6, 32, 20, 10); ctx.fill();
      ctx.fillStyle = "#f2a65a"; rr(ctx, -14, -22, 28, 19, 9); ctx.fill();
      ctx.fillStyle = "#222"; circle(ctx, -6.5, -13, 2.6); ctx.fill(); circle(ctx, 6.5, -13, 2.6); ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = "rgba(138,90,18,0.94)";
    rr(ctx, cx - 22, cy - 46, 44, 17, 8); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "900 11px 'Noto Sans SC','PingFang SC',sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("拿铁", cx, cy - 33.5);

    if (S.active && S.cat.cd > 0) {
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      rr(ctx, cx - 20, cy + 28, 40, 5, 2.5); ctx.fill();
      ctx.fillStyle = "#f2a65a";
      rr(ctx, cx - 20, cy + 28, 40 * clamp(1 - S.cat.cd / 14, 0, 1), 5, 2.5); ctx.fill();
    }
  }

  /* ============ 11 座塔绘制（5 基础 + 6 融合，优先 PNG 精灵） ============ */
  function drawTowerIconFallback(ctx, type, time, heat) {
    if (type === "coffee") {
      ctx.fillStyle = "#6e3b1e"; rr(ctx, -14, -17, 28, 26, 5); ctx.fill();
      ctx.fillStyle = "#d9a26b"; rr(ctx, -10, -13, 20, 8, 2.5); ctx.fill();
      ctx.fillStyle = "#fff"; rr(ctx, -7, -1, 14, 9, 2); ctx.fill();
    } else if (type === "stapler") {
      ctx.fillStyle = "#c23b4e"; rr(ctx, -16, -9, 32, 11, 5); ctx.fill();
      ctx.fillStyle = "#3d4854"; rr(ctx, -15, 2, 30, 7, 3); ctx.fill();
    } else if (type === "plant") {
      ctx.fillStyle = "#c48454"; rr(ctx, -10, 0, 20, 11, 3); ctx.fill();
      ctx.fillStyle = "#2b8a55"; circle(ctx, 0, -9, 10); ctx.fill();
    } else if (type === "keyboard") {
      ctx.fillStyle = "#3a5a8c"; rr(ctx, -17, -11, 34, 21, 4); ctx.fill();
    } else if (type === "printer") {
      ctx.fillStyle = "#5b5f97"; rr(ctx, -16, -8, 32, 18, 4); ctx.fill();
    } else if (type === "perpetual") {
      ctx.save(); ctx.rotate(time * (2.5 + (heat || 0) * 5));
      ctx.fillStyle = "#d95d1e";
      for (var g = 0; g < 6; g++) { ctx.rotate(Math.PI / 3); rr(ctx, -3.5, -18, 7, 8, 2); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = "#ffd166"; circle(ctx, 0, -2, 6); ctx.fill();
    } else {
      ctx.fillStyle = "#8a6620"; rr(ctx, -14, -14, 28, 24, 4); ctx.fill();
    }
  }

  function drawTower(ctx, tw, S) {
    var base = TOWERS[tw.type];
    var sp = global.JuiceFX ? global.JuiceFX.towerSpring(tw, S.time) : { sx: 1, sy: 1 };
    var fScale = base.fusion ? 1.08 : 1;
    var img = getSprite("tower_" + tw.type);

    ctx.save();
    ctx.translate(tw.x, tw.y);
    ctx.scale(sp.sx * fScale, sp.sy * fScale);

    /* 融合塔金色呼吸光环 */
    if (base.fusion) {
      ctx.strokeStyle = "rgba(255,209,102,0.82)";
      ctx.lineWidth = 2.6;
      circle(ctx, 0, 0, 29 + Math.sin(S.time * 4) * 1.5);
      ctx.stroke();
    }

    if (img) {
      /* 底部柔影 */
      ctx.fillStyle = "rgba(18,46,38,0.18)";
      ctx.beginPath(); ctx.ellipse(0, 21, 22, 7, 0, 0, Math.PI * 2); ctx.fill();

      /* 轻微炮向指示器（外环小箭头，不遮挡精绘主体） */
      var rec = tw.recoil > 0 ? tw.recoil * 3 : 0;
      ctx.save();
      ctx.rotate(tw.ang || 0);
      ctx.fillStyle = base.color;
      ctx.beginPath();
      ctx.moveTo(27 - rec, 0);
      ctx.lineTo(20 - rec, -5);
      ctx.lineTo(20 - rec, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      var sz = 62;
      ctx.drawImage(img, -sz / 2, -sz / 2 - 2, sz, sz);
    } else {
      ctx.fillStyle = "rgba(18,46,38,0.22)";
      ctx.beginPath(); ctx.ellipse(0, 22, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = base.bg; rr(ctx, -24, -24, 48, 48, 12); ctx.fill();
      ctx.strokeStyle = base.color; ctx.lineWidth = base.fusion ? 3.4 : 2.5;
      rr(ctx, -24, -24, 48, 48, 12); ctx.stroke();
      drawTowerIconFallback(ctx, tw.type, S.time, tw.heat);
    }

    /* 紧凑可读铭牌（放在精灵下方边缘外，不压主体） */
    var pillLabel = base.name;
    ctx.font = "900 9.5px 'Noto Sans SC','PingFang SC',sans-serif";
    var pw = Math.max(38, ctx.measureText(pillLabel).width + 10);
    ctx.fillStyle = "rgba(255,253,246,0.92)";
    rr(ctx, -pw / 2, 16, pw, 13, 6); ctx.fill();
    ctx.strokeStyle = base.color; ctx.lineWidth = 1.2;
    rr(ctx, -pw / 2, 16, pw, 13, 6); ctx.stroke();
    ctx.fillStyle = base.color;
    ctx.textAlign = "center";
    ctx.fillText(pillLabel, 0, 25.8);

    /* 星级 */
    ctx.fillStyle = "#e8a812";
    ctx.strokeStyle = "rgba(40,26,4,0.85)";
    ctx.lineWidth = 2.4;
    ctx.font = "900 10.5px sans-serif";
    var stars = "★".repeat(tw.level);
    ctx.strokeText(stars, 0, -25);
    ctx.fillText(stars, 0, -25);

    if (tw.frozen > S.time) {
      ctx.fillStyle = "rgba(130,200,245,0.52)";
      rr(ctx, -25, -25, 50, 50, 12); ctx.fill();
      ctx.strokeStyle = "#2b7da8"; ctx.lineWidth = 2;
      rr(ctx, -25, -25, 50, 50, 12); ctx.stroke();
      ctx.fillStyle = "#164d6b";
      ctx.font = "900 11.5px 'Noto Sans SC','PingFang SC',sans-serif";
      ctx.fillText("冻结", 0, -30);
    }
    ctx.restore();
  }

  /* ============ 敌人绘制（12 种专用 PNG 精灵 + 色弱友好标签） ============ */
  function drawEyes(ctx, x, y, gap) {
    ctx.fillStyle = "#222";
    circle(ctx, x - gap, y, 2.3); ctx.fill();
    circle(ctx, x + gap, y, 2.3); ctx.fill();
  }

  function drawEnemy(ctx, e, S, helpers) {
    var wob = helpers.reduceMotion ? 0 : Math.sin(S.time * 9 + e.seed * 7) * 1.8;
    var knock = global.JuiceFX ? global.JuiceFX.enemyKnockOffset(e) : { dx: 0, dy: 0, sx: 1, sy: 1 };
    var slowed = S.time < e.slowUntil, stunned = S.time < e.stunUntil;
    var img = getSprite("enemy_" + e.type);

    ctx.save();
    ctx.translate(e.x + knock.dx, e.y + wob * 0.4 + knock.dy);
    ctx.scale(knock.sx, knock.sy);

    if (img) {
      if (e.type === "phone" && !helpers.reduceMotion) {
        ctx.rotate(Math.sin(S.time * 22 + e.seed * 8) * 0.06);
      }
      ctx.fillStyle = "rgba(18,38,44,0.20)";
      ctx.beginPath(); ctx.ellipse(0, e.r * 0.85, e.r * 0.85, 5.5, 0, 0, Math.PI * 2); ctx.fill();

      var sz = e.type === "boss" ? 76 : e.type === "mini" ? 36 : e.type === "agenda" ? 54 : e.type === "meeting" ? 52 : 48;
      ctx.drawImage(img, -sz / 2, -sz / 2 - 2, sz, sz);

      /* 关键敌人色弱友好文字标签（不压主体） */
      ctx.textAlign = "center";
      if (e.type === "important") {
        ctx.fillStyle = "rgba(138,90,0,0.94)"; rr(ctx, -21, -e.r - 18, 42, 15, 7); ctx.fill();
        ctx.fillStyle = "#ffe58a"; ctx.font = "900 10px 'Noto Sans SC','PingFang SC',sans-serif";
        ctx.fillText("重要!", 0, -e.r - 7);
      } else if (e.type === "phishing") {
        ctx.fillStyle = "rgba(192,44,52,0.94)"; rr(ctx, -18, -e.r - 18, 36, 15, 7); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = "900 10px 'Noto Sans SC','PingFang SC',sans-serif";
        ctx.fillText("钓鱼", 0, -e.r - 7);
      } else if (e.type === "change" && e.hp < e.maxHp * 0.5) {
        ctx.fillStyle = "rgba(217,56,42,0.94)"; rr(ctx, -18, -e.r - 22, 36, 15, 7); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = "900 10px 'Noto Sans SC','PingFang SC',sans-serif";
        ctx.fillText("狂暴", 0, -e.r - 11);
      } else if (e.type === "invite") {
        ctx.fillStyle = "rgba(123,94,167,0.88)"; rr(ctx, -20, e.r - 4, 40, 14, 6); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = "900 9px 'Noto Sans SC','PingFang SC',sans-serif";
        ctx.fillText("可不打", 0, e.r + 6.5);
      } else if (e.type === "boss") {
        ctx.fillStyle = "rgba(38,45,56,0.92)"; rr(ctx, -20, -e.r - 29, 40, 16, 7); ctx.fill();
        ctx.fillStyle = "#ffd166"; ctx.font = "900 11px 'Noto Sans SC','PingFang SC',sans-serif";
        ctx.fillText("老板", 0, -e.r - 17);
      } else if (e.type === "agenda") {
        var ag = helpers.agendaAt(e.agendaIdx);
        ctx.font = "900 10.5px 'Noto Sans SC','PingFang SC',sans-serif";
        var label = (e.agendaIdx + 1) + "/4 " + ag.label + "·用" + ag.hint;
        var tw2 = ctx.measureText(label).width + 12;
        ctx.fillStyle = "rgba(60,40,100,0.92)"; rr(ctx, -tw2 / 2, -e.r - 28, tw2, 17, 8); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.fillText(label, 0, -e.r - 16);
        for (var pi = 0; pi < 4; pi++) {
          ctx.fillStyle = pi < e.agendaIdx ? "#37c978" : pi === e.agendaIdx ? "#ffd166" : "rgba(255,255,255,0.45)";
          circle(ctx, -15 + pi * 10, 26, 3.6); ctx.fill();
          ctx.strokeStyle = "rgba(40,26,64,0.85)"; ctx.lineWidth = 1; ctx.stroke();
        }
      }
    } else {
      /* 矢量兜底 */
      ctx.fillStyle = "rgba(18,38,44,0.22)";
      ctx.beginPath(); ctx.ellipse(0, e.r * 0.85, e.r * 0.88, 6, 0, 0, Math.PI * 2); ctx.fill();
      var gold = e.type === "important", phish = e.type === "phishing";
      ctx.fillStyle = gold ? "#ffd166" : phish ? "#f8c0c4" : e.type === "boss" ? "#262d38" : "#fff";
      circle(ctx, 0, 0, e.r); ctx.fill();
      ctx.strokeStyle = gold ? "#8a5a00" : phish ? "#c02c34" : "#5d6e7e"; ctx.lineWidth = 2.2; ctx.stroke();
      drawEyes(ctx, 0, 0, 5);
    }

    if (e.reCount > 0) {
      ctx.fillStyle = "rgba(160,60,60,0.92)"; rr(ctx, -18, -e.r - 36, 36, 15, 7); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "900 10px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("Re:×" + e.reCount, 0, -e.r - 25);
    }
    if (e.flagged) {
      ctx.fillStyle = "rgba(14,124,107,0.94)"; rr(ctx, -24, -e.r - 36, 48, 15, 7); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "900 10px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.textAlign = "center";
      ctx.fillText("已隔离", 0, -e.r - 25);
    }
    if (e.flash > 0) {
      ctx.fillStyle = "rgba(255,255,255,0.62)";
      circle(ctx, 0, -1, e.r * 0.92); ctx.fill();
    }
    if (slowed) {
      ctx.strokeStyle = "rgba(70,190,120,0.92)"; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, 0, e.r + 4, S.time * 3, S.time * 3 + 4.4); ctx.stroke();
    }
    if (stunned) {
      ctx.fillStyle = "#5d4385"; ctx.font = "900 12px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("Zzz", e.r * 0.85, -e.r - 4);
    }
    ctx.restore();

    /* 血条 */
    if (e.hp < e.maxHp && e.type !== "important") {
      var w = e.type === "boss" ? 68 : 40;
      var barY = e.type === "boss" ? (e.y - e.r - 10) : (e.y - e.r - 11);
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      rr(ctx, e.x - w / 2, barY, w, 6, 3); ctx.fill();
      var frac = clamp(e.hp / e.maxHp, 0, 1);
      ctx.fillStyle = frac > 0.5 ? "#37c978" : frac > 0.25 ? "#f2c14e" : "#e05252";
      rr(ctx, e.x - w / 2, barY, w * frac, 6, 3); ctx.fill();
      if (e.type === "boss") {
        ctx.fillStyle = "#fff";
        [0.75, 0.5, 0.25].forEach(function (t) { ctx.fillRect(e.x - w / 2 + w * t - 1, barY - 1.5, 2, 9); });
        ctx.font = "900 10px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.textAlign = "center";
        ctx.fillStyle = "rgba(20,40,34,0.9)";
        ctx.fillText("阶段 " + (e.phase + 1) + "/4 · 75/50/25% 变招", e.x, barY - 30);
      }
    }
  }

  /* ============ 干净矢量弹道 ============ */
  function drawProj(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.ang || 0);
    var t = p.type;
    if (t === "coffee" || t === "latteart") {
      ctx.fillStyle = t === "latteart" ? "#e8b36b" : "#6e3b1e";
      ctx.beginPath(); ctx.ellipse(0, 0, 6.5, 4.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff3e0"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(4, 0); ctx.stroke();
    } else if (t === "stapler" || t === "binder") {
      ctx.strokeStyle = t === "binder" ? "#d49b24" : "#cfd8e3";
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(6, -3); ctx.lineTo(6, 3); ctx.lineTo(-6, 3); ctx.stroke();
    } else if (t === "plant" || t === "mist") {
      ctx.fillStyle = t === "mist" ? "#5ec9ef" : "#34a867";
      ctx.beginPath(); ctx.ellipse(0, 0, 7, 3.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(4, 0); ctx.stroke();
    } else if (t === "keyboard") {
      ctx.fillStyle = "#e8eff8"; ctx.strokeStyle = "#3a5a8c"; ctx.lineWidth = 1.8;
      rr(ctx, -5, -5, 10, 10, 2); ctx.fill(); ctx.stroke();
    } else if (t === "printer" || t === "fountain" || t === "minutes") {
      ctx.fillStyle = t === "fountain" ? "#fff6d6" : t === "minutes" ? "#dfd1f6" : "#fff";
      ctx.strokeStyle = t === "fountain" ? "#1d7a5f" : "#5b5f97"; ctx.lineWidth = 1.8;
      circle(ctx, 0, 0, 6.2); ctx.fill(); ctx.stroke();
    } else if (t === "perpetual") {
      ctx.fillStyle = "#ff7828";
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -4.5); ctx.lineTo(-2, 0); ctx.lineTo(-5, 4.5); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = "#ffd166"; circle(ctx, 0, 0, 4.5); ctx.fill();
    }
    ctx.restore();
  }

  /* ============ 9:00 → 18:00 办公室时段光影 ============ */
  function drawLighting(ctx, S) {
    var w = clamp(S.wave || 0, 0, 12);
    var tint = null;
    if (w <= 3) tint = "rgba(215, 240, 255, 0.05)";
    else if (w <= 7) tint = "rgba(255, 252, 232, 0.03)";
    else if (w <= 10) tint = "rgba(255, 198, 110, 0.08)";
    else tint = "rgba(245, 138, 66, 0.13)";

    if (tint) {
      ctx.save();
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, W, H);
      var g = ctx.createLinearGradient(0, 0, W * 0.4, H * 0.7);
      g.addColorStop(0, w >= 8 ? "rgba(255,214,140,0.10)" : "rgba(255,255,255,0.07)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  global.Art = {
    init: init,
    isReady: function () {
      return {
        ready: texturesBaked && portraitsLoaded === 4 && spritesLoaded === SPRITE_KEYS.length,
        portraitsLoaded: portraitsLoaded,
        portraitsFailed: portraitsFailed,
        portraitsTotal: 4,
        spritesLoaded: spritesLoaded,
        spritesFailed: spritesFailed,
        spritesTotal: SPRITE_KEYS.length,
        texturesBaked: texturesBaked
      };
    },
    getPortrait: getPortrait,
    drawFloor: drawFloor,
    drawFurn: drawFurn,
    drawDoorDesk: drawDoorDesk,
    drawCat: drawCat,
    drawTower: drawTower,
    drawEnemy: drawEnemy,
    drawProj: drawProj,
    drawLighting: drawLighting
  };
})(window);
