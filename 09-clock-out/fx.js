"use strict";
/* ============ 动效与打击感模块 (fx.js) ============ */
(function (global) {
  var reduced = false;
  var banners = [];
  var confetti = [];
  var tensionAlpha = 0;
  var tensionMode = "idle";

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

  var JuiceFX = {
    setReduceMotion: function (r) { reduced = !!r; },
    isReduced: function () { return reduced; },

    reset: function () {
      banners = [];
      confetti = [];
      tensionAlpha = 0;
      tensionMode = "idle";
    },

    /* 塔弹性缩放（建造弹入 + 射击挤压拉伸） */
    towerSpring: function (tw, now) {
      var age = Math.max(0, now - (tw.born || 0));
      var sx = 1, sy = 1;
      if (!reduced && age < 0.42) {
        var t = age / 0.42;
        var over = 1 + Math.sin(t * Math.PI * 2.2) * (1 - t) * 0.28;
        sx = clamp(0.45 + 0.55 * Math.min(1, t * 2.2), 0.45, 1.3) * over;
        sy = clamp(0.45 + 0.55 * Math.min(1, t * 2.2), 0.45, 1.3) / Math.max(0.85, over * 0.96);
      }
      if (!reduced && tw.recoil > 0) {
        var r = clamp(tw.recoil, 0, 1);
        sx *= 1 + r * 0.09;
        sy *= 1 - r * 0.08;
      }
      return { sx: sx, sy: sy };
    },

    /* 敌人受击微击退与压扁 */
    enemyKnockOffset: function (e) {
      if (reduced || !e.flash || e.flash <= 0) return { dx: 0, dy: 0, sx: 1, sy: 1 };
      var f = clamp(e.flash / 0.09, 0, 1);
      var ang = e.ang || 0;
      return {
        dx: -Math.cos(ang) * f * 3.5,
        dy: -Math.sin(ang) * f * 3.5,
        sx: 1 + f * 0.1,
        sy: 1 - f * 0.09
      };
    },

    /* 波次 / 老板横幅 */
    showBanner: function (title, sub, accent) {
      banners = [{
        title: title,
        sub: sub || "",
        accent: accent || "#0e7c6b",
        life: 2.35,
        max: 2.35
      }];
    },

    /* 18:00 准点下班彩带礼花（严格上限控制） */
    spawnConfetti: function (W) {
      var colors = ["#ffd166", "#1fae93", "#f2a65a", "#e85d75", "#7bc6cc", "#fff"];
      var count = reduced ? 16 : 64;
      confetti = [];
      for (var i = 0; i < count; i++) {
        confetti.push({
          x: Math.random() * W,
          y: -12 - Math.random() * 90,
          vx: (Math.random() - 0.5) * 90,
          vy: 75 + Math.random() * 115,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 8,
          w: 6 + Math.random() * 5,
          h: 4 + Math.random() * 4,
          color: colors[i % colors.length],
          life: 3.4 + Math.random() * 1.4
        });
      }
    },

    /* 更新独立 FX 状态 */
    update: function (dt, S, bossSees) {
      for (var i = banners.length - 1; i >= 0; i--) {
        banners[i].life -= dt;
        if (banners[i].life <= 0) banners.splice(i, 1);
      }
      for (var j = confetti.length - 1; j >= 0; j--) {
        var c = confetti[j];
        c.life -= dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vr * dt;
        c.vy += 40 * dt;
        if (c.life <= 0) confetti.splice(j, 1);
      }

      /* 边缘紧张脉冲：摸鱼被盯/可疑度高→红脉，深度摸鱼安全→金暖光 */
      var targetAlpha = 0;
      var mode = "idle";
      if (S && S.state === "playing" && S.active) {
        if ((S.moyu && bossSees) || S.suspicion >= 60) {
          mode = "danger";
          targetAlpha = clamp(0.18 + (S.suspicion / 100) * 0.35 + (bossSees && S.moyu ? 0.16 : 0), 0, 0.58);
        } else if (S.moyu && (S.moyuStreak || 0) >= 2.5) {
          mode = "moyu";
          targetAlpha = clamp(0.12 + ((S.moyuStreak || 0) / 10) * 0.16, 0, 0.28);
        }
      }
      tensionMode = mode;
      tensionAlpha += (targetAlpha - tensionAlpha) * Math.min(1, dt * 6);
    },

    /* 4 态老板巡查视线锥（idle / approaching / watching / danger） */
    drawBossCone: function (ctx, b, sees, S, W, H) {
      var state = "idle";
      if (sees && S.moyu) state = "danger";
      else if (sees) state = "watching";
      else {
        var dx = (GOAL.gx + 0.5) * CELL, dy = (GOAL.gy + 0.5) * CELL;
        var d = Math.hypot(b.x - dx, b.y - dy);
        if (d < 420) state = "approaching";
      }

      var pulse = reduced ? 0 : Math.sin(S.time * (state === "danger" ? 14 : 6)) * 0.05;
      var fillMap = {
        idle:        "rgba(96, 125, 139, 0.10)",
        approaching: "rgba(232, 168, 18, 0.15)",
        watching:    "rgba(217, 83, 79, " + (0.20 + pulse).toFixed(3) + ")",
        danger:      "rgba(220, 38, 38, " + (0.30 + pulse).toFixed(3) + ")"
      };
      var strokeMap = {
        idle:        "rgba(96, 125, 139, 0.20)",
        approaching: "rgba(232, 168, 18, 0.35)",
        watching:    "rgba(217, 83, 79, 0.48)",
        danger:      "rgba(220, 38, 38, 0.85)"
      };

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.arc(b.x, b.y, 330, b.ang - 0.62, b.ang + 0.62);
      ctx.closePath();
      ctx.fillStyle = fillMap[state];
      ctx.fill();
      ctx.strokeStyle = strokeMap[state];
      ctx.lineWidth = state === "danger" ? 2.6 : 1.5;
      ctx.stroke();
      ctx.restore();
      return state;
    },

    /* 绘制融合合拢环、印章、横幅、边缘脉冲、下班彩带 */
    drawPost: function (ctx, S, W, H) {
      /* 1. 融合高光双环合拢 */
      if (S.fusionFx) {
        var ft = clamp(1 - S.fusionFx.t / 0.36, 0, 1);
        [-1, 1].forEach(function (side) {
          ctx.save();
          ctx.globalAlpha = 0.82 * (1 - ft);
          ctx.strokeStyle = S.fusionFx.color || "#ffd166";
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(S.fusionFx.x + side * (1 - ft) * 48, S.fusionFx.y, 24 + ft * 16, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });
      }

      /* 2. 印章落下（放大拍下→定格→淡出） */
      if (S.stamps && S.stamps.length) {
        S.stamps.forEach(function (st) {
          var age = 1.5 - st.life;
          var sc = reduced ? 1 : (age < 0.16 ? 1.65 - age * 4.06 : 1);
          ctx.save();
          ctx.translate(st.x, st.y);
          ctx.rotate(st.rot || -0.14);
          ctx.scale(sc, sc);
          ctx.globalAlpha = clamp(st.life, 0, 1);
          ctx.font = "900 17px 'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif";
          ctx.textAlign = "center";
          var w = ctx.measureText(st.text).width + 24;
          ctx.fillStyle = "rgba(255,253,246,.86)";
          rr(ctx, -w / 2, -16, w, 32, 7);
          ctx.fill();
          ctx.strokeStyle = st.color || "#c0392b";
          ctx.lineWidth = 3.2;
          rr(ctx, -w / 2, -16, w, 32, 7);
          ctx.stroke();
          ctx.fillStyle = st.color || "#c0392b";
          ctx.fillText(st.text, 0, 6);
          ctx.restore();
        });
      }

      /* 3. 边缘紧张/摸鱼光晕脉冲 */
      if (tensionAlpha > 0.01 && !reduced) {
        var pulse = 0.85 + 0.15 * Math.sin((S.time || 0) * (tensionMode === "danger" ? 10 : 4));
        var a = tensionAlpha * pulse;
        var col = tensionMode === "danger" ? "rgba(220,38,38," + a.toFixed(3) + ")" : "rgba(232,168,18," + a.toFixed(3) + ")";
        ctx.save();
        var bw = tensionMode === "danger" ? 14 : 9;
        ctx.strokeStyle = col;
        ctx.lineWidth = bw * 2;
        ctx.strokeRect(0, 0, W, H);
        ctx.restore();
      }

      /* 4. 波次/老板横幅 */
      if (banners.length) {
        var bn = banners[0];
        var prog = 1 - bn.life / bn.max;
        var alpha = prog < 0.12 ? prog / 0.12 : (prog > 0.8 ? (1 - prog) / 0.2 : 1);
        var slideY = reduced ? 0 : (prog < 0.14 ? (1 - prog / 0.14) * -20 : 0);
        ctx.save();
        ctx.globalAlpha = clamp(alpha, 0, 1);
        var bw2 = 340, bh2 = bn.sub ? 54 : 38;
        var bx = (W - bw2) / 2, by = 18 + slideY;
        ctx.fillStyle = "rgba(18, 38, 33, 0.92)";
        rr(ctx, bx, by, bw2, bh2, 14);
        ctx.fill();
        ctx.strokeStyle = bn.accent;
        ctx.lineWidth = 2.6;
        rr(ctx, bx, by, bw2, bh2, 14);
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.font = "900 17px 'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(bn.title, W / 2, by + 24);
        if (bn.sub) {
          ctx.fillStyle = "#ffd166";
          ctx.font = "700 12.5px 'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif";
          ctx.fillText(bn.sub, W / 2, by + 44);
        }
        ctx.restore();
      }

      /* 5. 下班彩带 */
      if (confetti.length) {
        ctx.save();
        confetti.forEach(function (c) {
          ctx.save();
          ctx.globalAlpha = clamp(c.life, 0, 1);
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.fillStyle = c.color;
          ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
          ctx.restore();
        });
        ctx.restore();
      }
    }
  };

  global.JuiceFX = JuiceFX;
})(window);
