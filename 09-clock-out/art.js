"use strict";
/* ============ 升级版办公室微缩场景与角色美术模块 (art.js) ============ */
(function (global) {
  var PORTRAIT_SRCS = [
    "../assets/character/head-0.png",
    "../assets/character/head-1.png",
    "../assets/character/head-2.png",
    "../assets/character/head-3.png"
  ];

  var portraits = [null, null, null, null];
  var portraitsLoaded = 0;
  var portraitsFailed = 0;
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

  function bakeTile(base, stripe, dot) {
    var c = document.createElement("canvas");
    c.width = CELL;
    c.height = CELL;
    var g = c.getContext("2d");
    g.fillStyle = base;
    g.fillRect(0, 0, CELL, CELL);
    /* 细密地毯编织纹理 */
    g.fillStyle = stripe;
    for (var y = 2; y < CELL; y += 6) {
      g.fillRect(0, y, CELL, 1.5);
    }
    g.fillStyle = dot;
    for (var x = 3; x < CELL; x += 8) {
      for (var yy = 4; yy < CELL; yy += 8) {
        g.fillRect(x, yy, 2, 1.5);
      }
    }
    /* 地毯接缝微高光 */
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
    /* 办公室墙脚踢脚线与顶部窗台微阴影 */
    g.fillStyle = "rgba(28,58,48,0.14)";
    g.fillRect(0, 0, W, 6);
    g.fillStyle = "rgba(255,255,255,0.22)";
    g.fillRect(0, 6, W, 2);
    g.fillStyle = "rgba(24,52,44,0.12)";
    g.fillRect(0, H - 5, W, 5);

    /* 角落盆栽与地板小装饰（不遮挡格子判定） */
    drawCornerPlant(g, 18, 18);
    drawCornerPlant(g, W - 18, 18);
    drawCornerPlant(g, 18, H - 18);
    return c;
  }

  function drawCornerPlant(g, x, y) {
    g.save();
    g.translate(x, y);
    g.fillStyle = "rgba(20,45,38,0.18)";
    circle(g, 2, 3, 12);
    g.fill();
    g.fillStyle = "#c48454";
    circle(g, 0, 0, 10);
    g.fill();
    g.fillStyle = "#2d7d52";
    for (var i = 0; i < 5; i++) {
      var a = i * Math.PI * 0.4 + 0.3;
      g.beginPath();
      g.ellipse(Math.cos(a) * 6, Math.sin(a) * 6, 6, 3, a, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "#4caf78";
    circle(g, 0, 0, 3.5);
    g.fill();
    g.restore();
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
      img.onerror = function () {
        portraitsFailed++;
      };
      img.src = src;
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
    if (textures.floorCache) {
      ctx.drawImage(textures.floorCache, 0, 0);
    } else {
      for (var gy = 0; gy < ROWS; gy++) {
        for (var gx = 0; gx < COLS; gx++) {
          ctx.fillStyle = (gx + gy) % 2 ? "#bfd8cc" : "#cde3d8";
          ctx.fillRect(gx * CELL, gy * CELL, CELL, CELL);
        }
      }
    }

    /* 柔和格线 */
    ctx.strokeStyle = "rgba(26,68,56,0.08)";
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
      var mir = isMirrored(S);
      var entryX = mir ? W + 10 : -10;
      var entryY = (START.gy + 0.5) * CELL;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(74,104,126,0.28)";
      ctx.lineWidth = CELL * 0.72;
      ctx.beginPath();
      ctx.moveTo(entryX, entryY);
      path.forEach(function (c) { ctx.lineTo((c.gx + 0.5) * CELL, (c.gy + 0.5) * CELL); });
      ctx.stroke();

      ctx.strokeStyle = "rgba(255,255,255,0.78)";
      ctx.lineWidth = 3.4;
      ctx.setLineDash([11, 15]);
      ctx.lineDashOffset = helpers.reduceMotion ? 0 : -S.time * 52;
      ctx.beginPath();
      ctx.moveTo(entryX, entryY);
      path.forEach(function (c) { ctx.lineTo((c.gx + 0.5) * CELL, (c.gy + 0.5) * CELL); });
      ctx.stroke();
      ctx.setLineDash([]);

      /* 方向箭头（每 3 格一个） */
      ctx.fillStyle = "rgba(255,255,255,0.72)";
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
        ctx.fillStyle = "rgba(14,124,107,0.12)";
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

  /* ============ 2.5D 办公家具绘制 ============ */
  function drawFurn(ctx, S) {
    for (var k in S.furn) {
      var p = k.split(","), gx = +p[0], gy = +p[1], kind = S.furn[k];
      ctx.save();
      ctx.translate((gx + 0.5) * CELL, (gy + 0.5) * CELL);
      /* 落地接触影 */
      ctx.fillStyle = "rgba(18,46,38,0.20)";
      ctx.beginPath(); ctx.ellipse(0, 23, 26, 7.5, 0, 0, Math.PI * 2); ctx.fill();

      if (kind === "partition") {
        /* 铝合金包边布艺隔板 */
        ctx.fillStyle = "#5c7e9c";
        rr(ctx, -27, -23, 54, 47, 6); ctx.fill();
        ctx.fillStyle = "#88aecb";
        rr(ctx, -25, -24, 50, 39, 5); ctx.fill();
        ctx.fillStyle = "#b5d2e7";
        rr(ctx, -21, -20, 42, 28, 4); ctx.fill();
        /* 顶部铝条高光 */
        ctx.fillStyle = "#e3eef6";
        rr(ctx, -25, -24, 50, 4.5, 2); ctx.fill();
        /* 底部金属脚 */
        ctx.fillStyle = "#486580";
        ctx.fillRect(-22, 19, 8, 5); ctx.fillRect(14, 19, 8, 5);
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.font = "900 10.5px 'Noto Sans SC','PingFang SC',sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("隔板", 0, -2);
      } else if (kind === "cabinet") {
        /* 米灰钢制文件柜 */
        ctx.fillStyle = "#6c7f8e";
        rr(ctx, -23, -25, 46, 50, 5); ctx.fill();
        ctx.fillStyle = "#dbe4ea";
        rr(ctx, -22, -25, 44, 11, 4); ctx.fill();
        ctx.fillStyle = "#95a8b6";
        rr(ctx, -21, -15, 42, 38, 3); ctx.fill();
        [-12, 1, 14].forEach(function (dy) {
          ctx.fillStyle = "#e8eff3";
          rr(ctx, -17, dy, 34, 10, 2); ctx.fill();
          ctx.fillStyle = "#546675";
          rr(ctx, -6, dy + 3.5, 12, 3, 1.5); ctx.fill();
        });
      } else {
        /* 牛皮纸快递箱 */
        ctx.fillStyle = "#c08949";
        rr(ctx, -24, -18, 48, 41, 4); ctx.fill();
        ctx.fillStyle = "#dfb072";
        rr(ctx, -24, -20, 48, 16, 4); ctx.fill();
        /* 封箱胶带 */
        ctx.fillStyle = "rgba(255,244,218,0.75)";
        ctx.fillRect(-4, -20, 8, 16);
        ctx.fillRect(-24, -8, 48, 5);
        /* 快递面单 */
        ctx.fillStyle = "#fffaf0";
        rr(ctx, -18, 2, 18, 14, 2); ctx.fill();
        ctx.fillStyle = "#8a5a24";
        ctx.fillRect(-15, 6, 12, 2);
        ctx.fillRect(-15, 10, 8, 2);
        ctx.font = "900 10px 'Noto Sans SC','PingFang SC',sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("快递", 11, 13);
      }
      ctx.restore();
    }
  }

  /* ============ 入口门 & 马楠真实头像工位（支持左右镜像且文字保持正立） ============ */
  function drawDoorDesk(ctx, S) {
    var mir = isMirrored(S);
    /* 1. 事务入口门 */
    var doorX = mir ? W - 15 : 15;
    var doorY = (START.gy + 0.5) * CELL;
    ctx.save();
    ctx.translate(doorX, doorY);
    ctx.fillStyle = "rgba(18,40,34,0.22)";
    rr(ctx, -16, -29, 32, 62, 5); ctx.fill();
    ctx.fillStyle = "#6e4226";
    rr(ctx, -15, -31, 30, 62, 5); ctx.fill();
    ctx.fillStyle = "#945f3b";
    rr(ctx, -11, -26, 22, 52, 3); ctx.fill();
    /* 门上玻璃窗 */
    ctx.fillStyle = "#cde5ee";
    rr(ctx, -7, -21, 14, 18, 2); ctx.fill();
    ctx.fillStyle = "#ffd166";
    circle(ctx, mir ? -6 : 6, 4, 3.5); ctx.fill();
    ctx.restore();

    var doorBadgeX = mir ? W - 78 : 2;
    ctx.fillStyle = "rgba(110,32,32,0.92)";
    rr(ctx, doorBadgeX, doorY - 49, 76, 20, 9); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "900 12px 'Noto Sans SC','PingFang SC',sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("事务入口", doorBadgeX + 38, doorY - 35);

    /* 2. 马楠的工位 */
    var dx = mir ? 34 : W - 34;
    var dy = (GOAL.gy + 0.5) * CELL;
    var bob = Math.sin(S.time * 2.4) * 1.5;
    var panic = S.mood > 0;
    var portraitIdx = panic ? 3 : S.won ? 1 : S.moyu ? 2 : (S.combo >= 8 ? 1 : 0);
    var pImg = getPortrait(portraitIdx);

    ctx.save();
    ctx.translate(dx, dy);
    /* 椅子与办公桌（木纹） */
    ctx.fillStyle = "rgba(16,42,36,0.20)";
    ctx.beginPath(); ctx.ellipse(0, 26, 36, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3a4c62";
    rr(ctx, -15, -4 + bob * 0.3, 30, 30, 9); ctx.fill();
    ctx.fillStyle = S.moyu ? "#e8a812" : "#1fae93";
    rr(ctx, -15, -15 + bob, 30, 25, 10); ctx.fill();

    /* 真实马楠头像（head-0..3.png）圆形边框展示；加载失败时矢量兜底 */
    var hy = -28 + bob;
    ctx.save();
    circle(ctx, 0, hy, 17);
    ctx.fillStyle = S.moyu ? "#fff3cf" : (panic ? "#ffe0dc" : "#e2f5ec");
    ctx.fill();
    ctx.clip();
    if (pImg) {
      ctx.drawImage(pImg, -17, hy - 17, 34, 34);
    } else {
      ctx.fillStyle = "#ffd9b8"; circle(ctx, 0, hy + 2, 13); ctx.fill();
      ctx.fillStyle = "#33302e"; ctx.beginPath(); ctx.arc(0, hy - 2, 13, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#222"; circle(ctx, -5, hy + 2, 2.2); ctx.fill(); circle(ctx, 5, hy + 2, 2.2); ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = panic ? "#d93838" : (S.moyu ? "#e8a812" : "#0e7c6b");
    ctx.lineWidth = 2.6;
    circle(ctx, 0, hy, 17);
    ctx.stroke();

    /* 实木桌面与显示器 */
    var deskLeft = mir ? -28 : -34;
    ctx.save();
    rr(ctx, deskLeft, 9, 62, 11, 3);
    ctx.fillStyle = textures.wood ? ctx.createPattern(textures.wood, "repeat") : "#a9744f";
    ctx.fill();
    ctx.strokeStyle = "#7a4e2d"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#8a5a38";
    ctx.fillRect(deskLeft + 4, 20, 6, 12);
    ctx.fillRect(deskLeft + 52, 20, 6, 12);

    var monX = mir ? -4 : -30;
    ctx.fillStyle = "#26303c";
    rr(ctx, monX, -15, 34, 24, 3.5); ctx.fill();
    ctx.fillStyle = panic ? "#ffb3ab" : S.moyu ? "#ffe9b8" : "#a8e6cf";
    rr(ctx, monX + 3, -12, 28, 18, 2); ctx.fill();
    ctx.fillStyle = "rgba(18,52,44,0.88)";
    ctx.font = "900 9px 'Noto Sans SC','PingFang SC',sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(panic ? "救命?!" : S.moyu ? "摸鱼中" : "装忙中", monX + 17, 0);

    /* 摸鱼时亮起的手机 */
    if (S.moyu) {
      var phX = mir ? -20 : 10;
      ctx.fillStyle = "#222b36";
      rr(ctx, phX, -6 + bob, 10, 17, 2.4); ctx.fill();
      ctx.fillStyle = "#ffe9b8";
      rr(ctx, phX + 1.6, -4.4 + bob, 6.8, 11, 1.4); ctx.fill();
    }
    ctx.restore();

    /* 标题与专注条（始终正立） */
    var badgeX = mir ? 14 : W - 86;
    ctx.fillStyle = "rgba(14,60,50,0.92)";
    rr(ctx, badgeX, dy - 64, 72, 20, 9); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "900 12px 'Noto Sans SC','PingFang SC',sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("马楠的工位", badgeX + 36, dy - 50);

    var barX = mir ? 14 : W - 82;
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    rr(ctx, barX, dy + 35, 68, 8, 4); ctx.fill();
    ctx.fillStyle = S.focus > 6 ? "#37c978" : "#e05252";
    rr(ctx, barX, dy + 35, 68 * clamp(S.focus / Math.max(1, S.maxFocus || 20), 0, 1), 8, 4); ctx.fill();
  }

  /* ============ 拿铁小猫绘制 ============ */
  function drawCat(ctx, S) {
    if (!S.cat) return;
    var cx = (S.cat.gx + 0.5) * CELL, cy = (S.cat.gy + 0.5) * CELL;
    /* 编织猫窝 */
    ctx.fillStyle = "rgba(18,46,38,0.18)";
    ctx.beginPath(); ctx.ellipse(cx, cy + 22, 28, 8.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#de9b16";
    ctx.beginPath(); ctx.ellipse(cx, cy + 16, 28, 11.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f9d26b";
    ctx.beginPath(); ctx.ellipse(cx, cy + 13, 22, 8, 0, 0, Math.PI * 2); ctx.fill();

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
    var breathe = Math.sin(S.time * 3.2) * 1.1;

    ctx.save();
    ctx.translate(px + shake, py + breathe * 0.5);
    /* 摆动尾巴 */
    ctx.strokeStyle = "#ee9e4d"; ctx.lineWidth = 6; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(14, 8);
    ctx.quadraticCurveTo(28, 4, 25, -9 + Math.sin(S.time * 4.2) * 4);
    ctx.stroke();
    /* 橘猫圆润身体 */
    ctx.fillStyle = "#f2a65a";
    rr(ctx, -16, -6, 32, 20, 10); ctx.fill();
    /* 虎斑条纹 */
    ctx.fillStyle = "#d98234";
    ctx.fillRect(-10, -5, 4, 7); ctx.fillRect(0, -5, 4, 7); ctx.fillRect(8, -5, 4, 7);
    /* 白肚皮 */
    ctx.fillStyle = "#fff5e4";
    rr(ctx, -8, 4, 16, 10, 5); ctx.fill();
    /* 头 + 尖耳 */
    ctx.fillStyle = "#f2a65a";
    rr(ctx, -14, -22, 28, 19, 9); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-13, -18); ctx.lineTo(-16, -32); ctx.lineTo(-4, -22); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(13, -18); ctx.lineTo(16, -32); ctx.lineTo(4, -22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd9b8";
    ctx.beginPath(); ctx.moveTo(-11, -20); ctx.lineTo(-13, -28); ctx.lineTo(-6, -22); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(11, -20); ctx.lineTo(13, -28); ctx.lineTo(6, -22); ctx.closePath(); ctx.fill();
    /* 眨眼 / 摇头闭眼 */
    var blink = (S.time % 4.2) < 0.14;
    ctx.fillStyle = "#222";
    if (S.cat.shakeT > 0 || blink) {
      ctx.fillRect(-9, -13, 5, 2.2); ctx.fillRect(4, -13, 5, 2.2);
    } else {
      circle(ctx, -6.5, -13, 2.6); ctx.fill();
      circle(ctx, 6.5, -13, 2.6); ctx.fill();
      ctx.fillStyle = "#fff";
      circle(ctx, -7.2, -14, 0.9); ctx.fill();
      circle(ctx, 5.8, -14, 0.9); ctx.fill();
    }
    ctx.fillStyle = "#c96f4a";
    ctx.beginPath(); ctx.moveTo(-2.5, -9); ctx.lineTo(2.5, -9); ctx.lineTo(0, -6.5); ctx.closePath(); ctx.fill();
    /* 红项圈小铃铛 */
    ctx.fillStyle = "#c93a3a";
    ctx.fillRect(-10, -3, 20, 3.2);
    ctx.fillStyle = "#ffd166";
    circle(ctx, 0, -1, 2.6); ctx.fill();
    ctx.restore();

    ctx.fillStyle = "rgba(138,90,18,0.94)";
    rr(ctx, cx - 26, cy - 52, 52, 18, 9); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "900 12px 'Noto Sans SC','PingFang SC',sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("拿铁", cx, cy - 39);

    if (S.active && S.cat.cd > 0) {
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      rr(ctx, cx - 20, cy + 26, 40, 5, 2.5); ctx.fill();
      ctx.fillStyle = "#f2a65a";
      rr(ctx, cx - 20, cy + 26, 40 * clamp(1 - S.cat.cd / 14, 0, 1), 5, 2.5); ctx.fill();
    }
  }

  /* ============ 11 座手绘矢量塔（5 基础 + 6 融合） ============ */
  function drawTowerIcon(ctx, type, time, heat) {
    if (type === "coffee") {
      ctx.fillStyle = "#6e3b1e"; rr(ctx, -14, -17, 28, 26, 5); ctx.fill();
      ctx.fillStyle = "#d9a26b"; rr(ctx, -10, -13, 20, 8, 2.5); ctx.fill();
      ctx.fillStyle = "#fff"; rr(ctx, -7, -1, 14, 9, 2); ctx.fill();
      ctx.fillStyle = "#37c978"; circle(ctx, 6, -9, 2); ctx.fill();
      ctx.fillStyle = "#e05252"; circle(ctx, -6, -9, 2); ctx.fill();
    } else if (type === "stapler") {
      ctx.fillStyle = "#c23b4e"; rr(ctx, -16, -9, 32, 11, 5); ctx.fill();
      ctx.fillStyle = "#3d4854"; rr(ctx, -15, 2, 30, 7, 3); ctx.fill();
      ctx.fillStyle = "#e6eef5"; ctx.fillRect(6, -2, 6, 4);
    } else if (type === "plant") {
      ctx.fillStyle = "#c48454"; rr(ctx, -10, 0, 20, 11, 3); ctx.fill();
      ctx.fillStyle = "#2b8a55";
      for (var i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.ellipse(i * 8, -9 - (i === 0 ? 4 : 0), 7, 10, i * 0.45, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = "#56c281"; circle(ctx, 0, -11, 4.5); ctx.fill();
    } else if (type === "keyboard") {
      ctx.fillStyle = "#3a5a8c"; rr(ctx, -17, -11, 34, 21, 4); ctx.fill();
      ctx.fillStyle = "#eef4fb";
      for (var r = 0; r < 2; r++) for (var c = 0; c < 5; c++) {
        ctx.fillRect(-14 + c * 6, -7 + r * 7, 4.5, 4.5);
      }
      ctx.fillRect(-10, 6, 20, 3);
    } else if (type === "printer") {
      ctx.fillStyle = "#5b5f97"; rr(ctx, -16, -8, 32, 18, 4); ctx.fill();
      ctx.fillStyle = "#fff"; rr(ctx, -10, -17, 20, 10, 2); ctx.fill();
      ctx.fillStyle = "#eef2f8"; rr(ctx, -10, 6, 20, 7, 1.5); ctx.fill();
      ctx.fillStyle = "#37c978"; circle(ctx, 10, -2, 2.2); ctx.fill();
    } else if (type === "perpetual") {
      /* 加班永动机：燃烧齿轮 + 咖啡核心 */
      ctx.save();
      ctx.rotate(time * (2.5 + (heat || 0) * 5));
      ctx.fillStyle = "#d95d1e";
      for (var g = 0; g < 6; g++) {
        ctx.rotate(Math.PI / 3);
        rr(ctx, -3.5, -18, 7, 8, 2); ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = "#7a2c0c"; circle(ctx, 0, -2, 12); ctx.fill();
      ctx.fillStyle = "#ffd166"; circle(ctx, 0, -2, 6); ctx.fill();
    } else if (type === "fountain") {
      /* 报销单喷泉：绿植打印机 + 金色单据 */
      ctx.fillStyle = "#1d7a5f"; rr(ctx, -15, -7, 30, 17, 4); ctx.fill();
      ctx.fillStyle = "#fff8dc"; rr(ctx, -9, -18, 18, 13, 2); ctx.fill();
      ctx.fillStyle = "#e8a812"; ctx.fillRect(-6, -14, 12, 2.5); ctx.fillRect(-6, -9, 9, 2.5);
    } else if (type === "mist") {
      /* 冰美式雾化器：冰蓝罐 + 霜环 */
      ctx.fillStyle = "#2a7a9c"; rr(ctx, -12, -16, 24, 26, 7); ctx.fill();
      ctx.fillStyle = "#b8ecff"; rr(ctx, -8, -11, 16, 12, 3); ctx.fill();
      ctx.strokeStyle = "#7bd9f8"; ctx.lineWidth = 2; circle(ctx, 0, -3, 15); ctx.stroke();
    } else if (type === "minutes") {
      /* 会议纪要炮：紫色重炮卷轴 */
      ctx.fillStyle = "#5d4385"; rr(ctx, -16, -12, 32, 22, 5); ctx.fill();
      ctx.fillStyle = "#fff"; rr(ctx, -11, -9, 22, 16, 2.5); ctx.fill();
      ctx.fillStyle = "#9378c2"; ctx.fillRect(-7, -5, 14, 2.5); ctx.fillRect(-7, 0, 14, 2.5); ctx.fillRect(-7, 5, 9, 2.5);
    } else if (type === "latteart") {
      /* 拿铁拉花炮：拉花杯 + 猫耳 */
      ctx.fillStyle = "#b07a3e"; circle(ctx, 0, -2, 14); ctx.fill();
      ctx.fillStyle = "#fff5e4"; circle(ctx, 0, -2, 10); ctx.fill();
      ctx.fillStyle = "#b07a3e"; circle(ctx, -3, -3, 2.5); circle(ctx, 3, -3, 2.5); ctx.fill();
    } else if (type === "binder") {
      /* 文件装订墙：金棕文件夹盾牌 */
      ctx.fillStyle = "#8a6620"; rr(ctx, -16, -14, 32, 25, 4); ctx.fill();
      ctx.fillStyle = "#f2c972"; rr(ctx, -12, -10, 24, 17, 2.5); ctx.fill();
      ctx.fillStyle = "#5a4212"; ctx.fillRect(-8, -4, 16, 3); ctx.fillRect(-8, 2, 16, 3);
    }
  }

  function drawTower(ctx, tw, S) {
    var base = TOWERS[tw.type];
    var sp = global.JuiceFX ? global.JuiceFX.towerSpring(tw, S.time) : { sx: 1, sy: 1 };
    var fScale = base.fusion ? 1.1 : 1;

    ctx.save();
    ctx.translate(tw.x, tw.y);
    ctx.scale(sp.sx * fScale, sp.sy * fScale);

    /* 底座阴影 */
    ctx.fillStyle = "rgba(18,46,38,0.22)";
    ctx.beginPath(); ctx.ellipse(0, 22, 24, 8, 0, 0, Math.PI * 2); ctx.fill();

    /* 融合塔金色光环 */
    if (base.fusion) {
      ctx.strokeStyle = "rgba(255,209,102,0.72)";
      ctx.lineWidth = 2.6;
      circle(ctx, 0, 0, 28 + Math.sin(S.time * 4) * 1.5);
      ctx.stroke();
    }

    /* 圆角底盘 */
    ctx.fillStyle = base.bg;
    rr(ctx, -24, -24, 48, 48, 12); ctx.fill();
    ctx.strokeStyle = base.color;
    ctx.lineWidth = base.fusion ? 3.4 : 2.5;
    rr(ctx, -24, -24, 48, 48, 12); ctx.stroke();

    /* 旋转炮口 */
    var rec = tw.recoil > 0 ? tw.recoil * 4 : 0;
    ctx.save();
    ctx.rotate(tw.ang);
    ctx.fillStyle = base.color;
    rr(ctx, 10, -4, 18 - rec, 8, 3.5); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fillRect(14, -2, Math.max(2, 10 - rec), 2);
    ctx.restore();

    /* 专属手绘图标 */
    drawTowerIcon(ctx, tw.type, S.time, tw.heat);

    /* 名称与星级 */
    ctx.fillStyle = base.color;
    ctx.font = "900 10px 'Noto Sans SC','PingFang SC',sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(base.name, 0, 20);
    ctx.fillStyle = "#e8a812";
    ctx.font = "900 11px sans-serif";
    ctx.fillText("★".repeat(tw.level), 0, 34);

    if (tw.frozen > S.time) {
      ctx.fillStyle = "rgba(130,200,245,0.58)";
      rr(ctx, -24, -24, 48, 48, 12); ctx.fill();
      ctx.strokeStyle = "#2b7da8"; ctx.lineWidth = 2;
      rr(ctx, -24, -24, 48, 48, 12); ctx.stroke();
      ctx.fillStyle = "#164d6b";
      ctx.font = "900 11.5px 'Noto Sans SC','PingFang SC',sans-serif";
      ctx.fillText("冻结", 0, -28);
    }
    ctx.restore();
  }

  /* ============ 敌人绘制（含色弱友好三重编码重要邮件） ============ */
  function drawEyes(ctx, x, y, gap) {
    ctx.fillStyle = "#222";
    circle(ctx, x - gap, y, 2.3); ctx.fill();
    circle(ctx, x + gap, y, 2.3); ctx.fill();
    ctx.strokeStyle = "#222"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - gap - 4, y - 5.5); ctx.lineTo(x - gap + 3, y - 2.8);
    ctx.moveTo(x + gap + 4, y - 5.5); ctx.lineTo(x + gap - 3, y - 2.8);
    ctx.stroke();
  }

  function drawEnemy(ctx, e, S, helpers) {
    var wob = helpers.reduceMotion ? 0 : Math.sin(S.time * 9 + e.seed * 7) * 2;
    var knock = global.JuiceFX ? global.JuiceFX.enemyKnockOffset(e) : { dx: 0, dy: 0, sx: 1, sy: 1 };
    var slowed = S.time < e.slowUntil, stunned = S.time < e.stunUntil;

    ctx.save();
    ctx.translate(e.x + knock.dx, e.y + wob * 0.4 + knock.dy);
    ctx.scale(knock.sx, knock.sy);

    ctx.fillStyle = "rgba(18,38,44,0.22)";
    ctx.beginPath(); ctx.ellipse(0, e.r * 0.85, e.r * 0.88, 6, 0, 0, Math.PI * 2); ctx.fill();

    if (e.type === "mail" || e.type === "mini" || e.type === "important" || e.type === "phishing" || e.type === "replyall") {
      var gold = e.type === "important", phish = e.type === "phishing";
      if (e.type === "replyall") {
        ctx.fillStyle = "#d9c8f2"; rr(ctx, -19, -15, 38, 28, 4); ctx.fill();
        ctx.fillStyle = "#fff"; rr(ctx, -16, -18, 34, 26, 4); ctx.fill();
        ctx.strokeStyle = "#7b5ea7"; ctx.lineWidth = 2.4; rr(ctx, -16, -18, 34, 26, 4); ctx.stroke();
        ctx.fillStyle = "#5d4385"; ctx.font = "900 10px sans-serif"; ctx.textAlign = "center";
        ctx.fillText("Re:All", 0, -6);
        drawEyes(ctx, 0, 3, 5);
      } else {
        var s = e.type === "mini" ? 0.72 : 1;
        ctx.scale(s, s);
        ctx.fillStyle = gold ? "#ffd166" : phish ? "#f8c0c4" : "#fff";
        rr(ctx, -17, -12, 34, 24, 4); ctx.fill();
        ctx.strokeStyle = gold ? "#8a5a00" : phish ? "#c02c34" : "#7c9dbf";
        ctx.lineWidth = gold ? 3 : 2.2;
        rr(ctx, -17, -12, 34, 24, 4); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-17, -12); ctx.lineTo(0, 3); ctx.lineTo(17, -12); ctx.stroke();
        if (gold) {
          ctx.fillStyle = "#7a4c00"; ctx.font = "900 11px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.textAlign = "center";
          ctx.fillText("重要!", 0, -17);
          drawEyes(ctx, 0, 7, 5);
        } else if (phish) {
          ctx.fillStyle = "#c93a3a"; circle(ctx, 11, -7, 6.2); ctx.fill();
          ctx.fillStyle = "#fff"; ctx.font = "900 10px sans-serif"; ctx.textAlign = "center"; ctx.fillText("!", 11, -3.4);
          ctx.fillStyle = "#c02c34"; ctx.font = "900 10px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.fillText("钓鱼", 0, -17);
          drawEyes(ctx, 0, 7, 5);
        } else {
          ctx.fillStyle = "#e05252"; circle(ctx, 11, -6, 4.8); ctx.fill();
          ctx.fillStyle = "#fff"; ctx.font = "900 7px sans-serif"; ctx.textAlign = "center"; ctx.fillText("99+", 11, -3.5);
          drawEyes(ctx, 0, 6, 5);
        }
      }
    } else if (e.type === "doc") {
      ctx.fillStyle = "#fdf6e0"; rr(ctx, -15, -19, 30, 38, 4); ctx.fill();
      ctx.strokeStyle = "#c9b374"; ctx.lineWidth = 2.2; rr(ctx, -15, -19, 30, 38, 4); ctx.stroke();
      ctx.fillStyle = "#e05252"; ctx.font = "900 10px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.textAlign = "center";
      ctx.fillText("报表", 0, -7);
      ctx.fillStyle = "#3a8f6b"; ctx.fillRect(-9, 3, 4, 10);
      ctx.fillStyle = "#e8a812"; ctx.fillRect(-2, 0, 4, 13);
      ctx.fillStyle = "#d9534f"; ctx.fillRect(5, 6, 4, 7);
      drawEyes(ctx, 0, -13, 5);
    } else if (e.type === "phone") {
      if (!helpers.reduceMotion) ctx.rotate(Math.sin(S.time * 22 + e.seed * 8) * 0.06);
      ctx.strokeStyle = "rgba(240,180,60,0.9)"; ctx.lineWidth = 2.4;
      [-1, 1].forEach(function (side) {
        ctx.beginPath(); ctx.arc(side * 16, -8, 7, -0.7, 0.7, side < 0); ctx.stroke();
        ctx.beginPath(); ctx.arc(side * 16, -8, 12, -0.7, 0.7, side < 0); ctx.stroke();
      });
      ctx.fillStyle = "#2c3540"; rr(ctx, -11, -19, 22, 38, 5); ctx.fill();
      ctx.fillStyle = "#ffe9b8"; rr(ctx, -8, -15, 16, 27, 3); ctx.fill();
      ctx.fillStyle = "#d98a12"; ctx.font = "900 11px sans-serif"; ctx.textAlign = "center"; ctx.fillText("☎", 0, -2);
      drawEyes(ctx, 0, 6, 4.5);
    } else if (e.type === "meeting") {
      ctx.fillStyle = "#6c4e98"; circle(ctx, 0, 0, 21); ctx.fill();
      ctx.fillStyle = "#8d6ec0"; circle(ctx, -5, -6, 13); ctx.fill();
      ctx.fillStyle = "#fff"; circle(ctx, 0, -2, 12.5); ctx.fill();
      ctx.strokeStyle = "#53397a"; ctx.lineWidth = 2.6; circle(ctx, 0, -2, 12.5); ctx.stroke();
      var a = S.time * 2.6 + e.seed;
      ctx.beginPath();
      ctx.moveTo(0, -2); ctx.lineTo(Math.cos(a) * 8, -2 + Math.sin(a) * 8);
      ctx.moveTo(0, -2); ctx.lineTo(Math.cos(a * 0.35) * 6, -2 + Math.sin(a * 0.35) * 6);
      ctx.stroke();
      drawEyes(ctx, 0, 14, 6);
      ctx.fillStyle = "#fff"; ctx.font = "900 10px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.textAlign = "center";
      ctx.fillText("开会", 0, -25);
    } else if (e.type === "change") {
      var enraged = e.hp < e.maxHp * 0.5;
      ctx.fillStyle = enraged ? "#f6b766" : "#fdeeda"; rr(ctx, -15, -19, 30, 38, 4); ctx.fill();
      ctx.strokeStyle = enraged ? "#c93a3a" : "#e08a3c"; ctx.lineWidth = 2.5; rr(ctx, -15, -19, 30, 38, 4); ctx.stroke();
      ctx.strokeStyle = "#d96f16"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -6, 8, S.time * 4 + e.seed, S.time * 4 + e.seed + 4.2); ctx.stroke();
      ctx.fillStyle = "#c9580e"; ctx.font = "900 11px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.textAlign = "center";
      ctx.fillText("改!", 0, 14);
      drawEyes(ctx, 0, -6, 4.5);
      if (enraged) { ctx.fillStyle = "#e05252"; ctx.font = "900 10px sans-serif"; ctx.fillText("狂暴", 0, -25); }
    } else if (e.type === "invite") {
      ctx.fillStyle = "#fdf3ff"; rr(ctx, -19, -16, 38, 32, 5); ctx.fill();
      ctx.strokeStyle = "#9378c2"; ctx.lineWidth = 2.4; rr(ctx, -19, -16, 38, 32, 5); ctx.stroke();
      ctx.fillStyle = "#7b5ea7"; rr(ctx, -19, -16, 38, 10, 4); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "900 9.5px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.textAlign = "center";
      ctx.fillText("会议邀请", 0, -8);
      ctx.fillStyle = "#5d4385"; ctx.font = "900 11px 'Noto Sans SC','PingFang SC',sans-serif";
      ctx.fillText("可选参加", 0, 3);
      ctx.fillStyle = "#9378c2"; ctx.font = "900 9.5px 'Noto Sans SC','PingFang SC',sans-serif";
      ctx.fillText("可不打", 0, 15);
      drawEyes(ctx, 0, 8, 5);
    } else if (e.type === "agenda") {
      ctx.fillStyle = "#5d4385"; rr(ctx, -17, -20, 34, 40, 5); ctx.fill();
      ctx.fillStyle = "#fff"; rr(ctx, -13, -14, 26, 30, 2.5); ctx.fill();
      ctx.fillStyle = "#9378c2"; rr(ctx, -7, -24, 14, 8, 3); ctx.fill();
      ctx.strokeStyle = "#c9b8f0"; ctx.lineWidth = 2;
      [0, 1, 2, 3].forEach(function (i) {
        ctx.beginPath(); ctx.moveTo(-9, -6 + i * 7); ctx.lineTo(9, -6 + i * 7); ctx.stroke();
      });
      drawEyes(ctx, 0, 11, 5);
      var ag = helpers.agendaAt(e.agendaIdx);
      ctx.font = "900 11px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.textAlign = "center";
      var label = (e.agendaIdx + 1) + "/4 " + ag.label + "·用" + ag.hint;
      var tw2 = ctx.measureText(label).width + 12;
      ctx.fillStyle = "rgba(60,40,100,0.92)"; rr(ctx, -tw2 / 2, -48, tw2, 18, 8); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.fillText(label, 0, -35);
      for (var pi = 0; pi < 4; pi++) {
        ctx.fillStyle = pi < e.agendaIdx ? "#37c978" : pi === e.agendaIdx ? "#ffd166" : "rgba(255,255,255,0.35)";
        circle(ctx, -15 + pi * 10, 26, 3.4); ctx.fill();
      }
    } else {
      /* Boss 老板 */
      ctx.fillStyle = "#262d38"; rr(ctx, -20, -4, 40, 31, 9); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(7, -4); ctx.lineTo(0, 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#c23b4e"; ctx.beginPath(); ctx.moveTo(-3, -3); ctx.lineTo(3, -3); ctx.lineTo(1.8, 14); ctx.lineTo(-1.8, 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffd9b8"; circle(ctx, 0, -17, 14.5); ctx.fill();
      ctx.fillStyle = "#4a4a4a"; ctx.beginPath(); ctx.arc(0, -21, 14.5, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
      drawEyes(ctx, 0, -16, 5.5);
      ctx.strokeStyle = "#7a4a2b"; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, -6, 5, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
      ctx.fillStyle = "#8a5a2b"; rr(ctx, 15, 10, 20, 15, 3); ctx.fill();
      ctx.strokeStyle = "#5c3918"; ctx.lineWidth = 2.4; rr(ctx, 15, 10, 20, 15, 3); ctx.stroke();
      ctx.fillStyle = "#ffd166"; ctx.font = "900 13px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.textAlign = "center";
      ctx.fillText("老板", 0, -39);
    }

    if (e.reCount > 0) {
      ctx.fillStyle = "rgba(160,60,60,0.92)"; rr(ctx, -18, -e.r - 30, 36, 15, 7); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "900 10.5px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("Re:×" + e.reCount, 0, -e.r - 19);
    }
    if (e.flagged) {
      ctx.fillStyle = "rgba(14,124,107,0.94)"; rr(ctx, -24, -e.r - 30, 48, 15, 7); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "900 10.5px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.textAlign = "center";
      ctx.fillText("已隔离", 0, -e.r - 19);
    }
    if (e.flash > 0) { ctx.fillStyle = "rgba(255,255,255,0.68)"; circle(ctx, 0, 0, e.r); ctx.fill(); }
    if (slowed) {
      ctx.strokeStyle = "rgba(70,190,120,0.9)"; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, e.r + 3, S.time * 3, S.time * 3 + 4.4); ctx.stroke();
    }
    if (stunned) {
      ctx.fillStyle = "#5d4385"; ctx.font = "900 12px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("Zzz", e.r * 0.85, -e.r - 4);
    }
    ctx.restore();

    /* 血条 */
    if (e.hp < e.maxHp && e.type !== "important") {
      var w = e.type === "boss" ? 64 : 38;
      ctx.fillStyle = "rgba(0,0,0,0.42)";
      rr(ctx, e.x - w / 2, e.y - e.r - 13, w, 6, 3); ctx.fill();
      var frac = clamp(e.hp / e.maxHp, 0, 1);
      ctx.fillStyle = frac > 0.5 ? "#37c978" : frac > 0.25 ? "#f2c14e" : "#e05252";
      rr(ctx, e.x - w / 2, e.y - e.r - 13, w * frac, 6, 3); ctx.fill();
      if (e.type === "boss") {
        ctx.fillStyle = "#fff";
        [0.75, 0.5, 0.25].forEach(function (t) { ctx.fillRect(e.x - w / 2 + w * t - 1, e.y - e.r - 15, 2, 10); });
        ctx.font = "900 10.5px 'Noto Sans SC','PingFang SC',sans-serif"; ctx.textAlign = "center";
        ctx.fillStyle = "rgba(20,40,34,0.88)";
        ctx.fillText("阶段 " + (e.phase + 1) + "/4 · 75/50/25% 变招", e.x, e.y - e.r - 20);
      }
    }
  }

  /* ============ 干净矢量弹道（告别模糊 Emoji） ============ */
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
    if (w <= 3) tint = "rgba(215, 240, 255, 0.06)";        /* 9:00-11:15 清晨微凉 */
    else if (w <= 7) tint = "rgba(255, 252, 232, 0.04)";   /* 12:00-14:30 午后明亮 */
    else if (w <= 10) tint = "rgba(255, 198, 110, 0.09)";  /* 15:15-16:45 暖金斜阳 */
    else tint = "rgba(245, 138, 66, 0.14)";                /* 17:30-18:00 晚霞下班氛围 */

    if (tint) {
      ctx.save();
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, W, H);
      /* 顶部斜射窗光 */
      var g = ctx.createLinearGradient(0, 0, W * 0.4, H * 0.7);
      g.addColorStop(0, w >= 8 ? "rgba(255,214,140,0.12)" : "rgba(255,255,255,0.09)");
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
        ready: texturesBaked && portraitsLoaded === 4,
        portraitsLoaded: portraitsLoaded,
        portraitsFailed: portraitsFailed,
        portraitsTotal: 4,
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
