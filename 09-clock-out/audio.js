"use strict";
/* ============ 升级版 Web Audio 办公音效合成器 (audio.js) ============ */
(function (global) {
  var ctx = null;
  var master = null;
  var comp = null;
  var sfxBus = null;
  var warnBus = null;
  var ambBus = null;
  var ambNodes = null;
  var noiseBuf = null;

  var soundOn = true;
  var ambOn = false;
  var paused = false;
  var duckUntil = 0;
  var lastTime = {};

  function ensure() {
    if (!ctx) {
      try {
        var AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 0.004;
        comp.release.value = 0.14;

        master = ctx.createGain();
        master.gain.value = soundOn ? 0.88 : 0.0001;

        sfxBus = ctx.createGain();
        sfxBus.gain.value = 1.0;

        warnBus = ctx.createGain();
        warnBus.gain.value = 1.0;

        ambBus = ctx.createGain();
        ambBus.gain.value = 0.0001;

        sfxBus.connect(comp);
        warnBus.connect(comp);
        ambBus.connect(comp);
        comp.connect(master);
        master.connect(ctx.destination);

        /* 预生成 1.5 秒白噪声缓冲供机械/纸张/咖啡机蒸汽音效复用 */
        var len = Math.floor(ctx.sampleRate * 1.5);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        var data = noiseBuf.getChannelData(0);
        for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      } catch (e) {
        return null;
      }
    }
    if (ctx && ctx.state === "suspended") {
      try { ctx.resume(); } catch (e) {}
    }
    return ctx;
  }

  function throttled(key, minMs) {
    var now = performance.now();
    if (lastTime[key] && now - lastTime[key] < minMs) return true;
    lastTime[key] = now;
    return false;
  }

  function applyDucking(ms) {
    duckUntil = Math.max(duckUntil, performance.now() + ms);
    if (!ctx || !sfxBus) return;
    var t = ctx.currentTime;
    sfxBus.gain.cancelScheduledValues(t);
    sfxBus.gain.setValueAtTime(Math.max(0.22, sfxBus.gain.value), t);
    sfxBus.gain.linearRampToValueAtTime(0.24, t + 0.03);
    sfxBus.gain.linearRampToValueAtTime(1.0, t + ms / 1000);
  }

  function tone(freq, dur, type, vol, slide, isWarn, delay) {
    if (!soundOn || !ensure()) return;
    var t = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(Math.max(30, freq), t);
    if (slide) {
      o.frequency.exponentialRampToValueAtTime(Math.max(28, freq + slide), t + dur);
    }
    var v = (vol || 0.05) * (!isWarn && performance.now() < duckUntil ? 0.35 : 1);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0005, v), t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.02, dur));
    o.connect(g);
    g.connect(isWarn ? warnBus : sfxBus);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  function noise(dur, filterFreq, q, vol, isWarn, delay) {
    if (!soundOn || !ensure() || !noiseBuf) return;
    var t = ctx.currentTime + (delay || 0);
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    var flt = ctx.createBiquadFilter();
    flt.type = "bandpass";
    flt.frequency.setValueAtTime(filterFreq || 1800, t);
    flt.Q.setValueAtTime(q || 1.4, t);
    var g = ctx.createGain();
    var v = (vol || 0.04) * (!isWarn && performance.now() < duckUntil ? 0.35 : 1);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0005, v), t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.02, dur));
    src.connect(flt);
    flt.connect(g);
    g.connect(isWarn ? warnBus : sfxBus);
    src.start(t, Math.random() * 0.5, dur + 0.02);
  }

  function syncAmbience() {
    if (!ctx || !ambBus) return;
    var t = ctx.currentTime;
    var active = soundOn && ambOn && !paused && !document.hidden;
    if (active && !ambNodes && noiseBuf) {
      var src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      var lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 260;
      var hum = ctx.createOscillator();
      hum.type = "sine";
      hum.frequency.value = 112;
      var humG = ctx.createGain();
      humG.gain.value = 0.008;
      src.connect(lp);
      lp.connect(ambBus);
      hum.connect(humG);
      humG.connect(ambBus);
      src.start(t);
      hum.start(t);
      ambNodes = { src: src, hum: hum };
    }
    ambBus.gain.cancelScheduledValues(t);
    ambBus.gain.setTargetAtTime(active ? 0.022 : 0.0001, t, 0.18);
  }

  function syncMaster() {
    if (!ctx || !master) return;
    var t = ctx.currentTime;
    var target = !soundOn ? 0.0001 : (paused || document.hidden ? 0.2 : 0.88);
    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(target, t, 0.06);
    syncAmbience();
  }

  document.addEventListener("visibilitychange", function () {
    if (ctx) syncMaster();
  });

  var AudioFX = {
    ensure: ensure,
    isOn: function () { return soundOn; },
    isAmbienceOn: function () { return ambOn; },
    setEnabled: function (on) {
      soundOn = !!on;
      ensure();
      syncMaster();
    },
    setAmbience: function (on) {
      ambOn = !!on;
      ensure();
      syncAmbience();
    },
    setPaused: function (p) {
      paused = !!p;
      syncMaster();
    },
    beep: function (f, dur, type, vol, slide, warn) {
      tone(f, dur, type, vol, slide, warn, 0);
    },

    /* 1. 塔射击（按类型区分办公器械手感） */
    shoot: function (towerType) {
      if (throttled("shoot", 65)) return;
      var r = (Math.random() - 0.5) * 90;
      if (towerType === "stapler" || towerType === "binder") {
        noise(0.035, 3400, 2.2, 0.042);
        tone(1180 + r, 0.04, "triangle", 0.022, -520);
      } else if (towerType === "keyboard" || towerType === "minutes") {
        noise(0.028, 2600, 3.0, 0.048);
        tone(540 + r, 0.045, "square", 0.016, -180);
      } else if (towerType === "printer" || towerType === "fountain") {
        tone(220 + r * 0.3, 0.08, "triangle", 0.042, -90);
        noise(0.06, 1200, 1.2, 0.032);
      } else if (towerType === "plant" || towerType === "mist") {
        noise(0.055, 4200, 1.8, 0.026);
        tone(620 + r, 0.05, "sine", 0.018, 160);
      } else {
        /* coffee / perpetual / latteart */
        noise(0.032, 3000, 1.6, 0.022);
        tone(760 + r, 0.048, "triangle", 0.018, -260);
      }
    },

    /* 2. 暴击反馈 */
    crit: function () {
      if (throttled("crit", 90)) return;
      tone(1046, 0.07, "triangle", 0.038, 320);
      noise(0.03, 4600, 2.0, 0.022);
    },

    /* 3. 金币/连杀五声音阶 */
    coin: function (combo) {
      if (throttled("coin", 55)) return;
      var steps = [0, 2, 4, 7, 9];
      var semi = steps[Math.min(4, Math.floor((combo || 0) / 3))];
      var base = 784 * Math.pow(2, semi / 12);
      tone(base, 0.085, "sine", 0.032, 220);
      tone(base * 1.5, 0.06, "triangle", 0.014, 0, false, 0.03);
    },

    /* 4. 放置家具/塔（木桌轻敲 + 稳固卡扣） */
    place: function () {
      noise(0.045, 950, 1.6, 0.06);
      tone(290, 0.1, "triangle", 0.065, 160);
    },

    /* 5. 拆解/撤回 */
    sell: function () {
      tone(520, 0.09, "triangle", 0.045, -180);
      tone(380, 0.09, "sine", 0.03, -80, false, 0.06);
    },

    /* 6. 升星合成 */
    merge: function () {
      tone(587, 0.12, "triangle", 0.055, 0, false, 0);
      tone(880, 0.16, "triangle", 0.065, 180, false, 0.08);
    },

    /* 7. 跨界融合高光和弦 */
    fusion: function () {
      applyDucking(420);
      tone(523, 0.16, "triangle", 0.065, 0, true, 0);
      tone(659, 0.18, "triangle", 0.065, 0, true, 0.07);
      tone(1046, 0.28, "sine", 0.075, 120, true, 0.14);
      noise(0.08, 3600, 1.4, 0.03, true, 0.12);
    },

    /* 8. 通用正面 */
    good: function () {
      tone(659, 0.13, "triangle", 0.055);
      tone(988, 0.17, "triangle", 0.058, 0, false, 0.1);
    },

    /* 9. 通用负面/漏怪 */
    bad: function () {
      applyDucking(360);
      tone(220, 0.26, "sawtooth", 0.055, -110, true);
      noise(0.08, 600, 1.0, 0.04, true);
    },

    /* 10. 预警 */
    warn: function (f) {
      applyDucking(450);
      tone(f || 880, 0.2, "square", 0.05, 0, true);
    },

    /* 11. 摸鱼被老板抓包 */
    caught: function () {
      applyDucking(650);
      tone(920, 0.36, "sawtooth", 0.06, -760, true);
      tone(180, 0.24, "square", 0.052, -90, true, 0.12);
      noise(0.09, 900, 1.2, 0.05, true, 0.1);
    },

    /* 12. 误删重要邮件（抄送全组警报） */
    cc: function () {
      applyDucking(650);
      tone(420, 0.28, "sine", 0.052, 880, true);
      tone(740, 0.15, "square", 0.052, 0, true, 0.16);
      tone(740, 0.15, "square", 0.052, 0, true, 0.35);
    },

    /* 13. 带宽耗尽（打印机报错双音） */
    bandwidth: function () {
      applyDucking(350);
      tone(1180, 0.11, "square", 0.048, 0, true);
      tone(880, 0.19, "square", 0.048, -160, true, 0.14);
    },

    /* 14. 议程跑题 */
    agendaWrong: function () {
      tone(1280, 0.32, "triangle", 0.05, 720, true);
    },

    /* 15. 议程通过 */
    agendaPass: function () {
      tone(698, 0.1, "triangle", 0.05);
      tone(1046, 0.16, "sine", 0.055, 0, false, 0.08);
    },

    /* 16. 「说不」三技能专属音色 */
    skillCold: function () {
      applyDucking(320);
      tone(440, 0.22, "sine", 0.06, -180, true);
      noise(0.12, 4800, 2.5, 0.032, true);
    },
    skillRage: function () {
      applyDucking(450);
      tone(175, 0.34, "sawtooth", 0.072, 230, true);
      noise(0.16, 1100, 0.9, 0.065, true);
    },
    skillSlack: function () {
      tone(980, 0.16, "sine", 0.05, -480, true);
      tone(520, 0.12, "triangle", 0.042, 240, true, 0.09);
    },

    /* 17. 拿铁扑击 */
    catPounce: function () {
      tone(960, 0.14, "triangle", 0.052, -380);
      tone(1240, 0.11, "sine", 0.035, 280, false, 0.06);
    },

    /* 18. 险些被抓（惊险过关叮咚） */
    nearMiss: function () {
      tone(740, 0.09, "triangle", 0.055, 0, false, 0);
      tone(1108, 0.16, "sine", 0.06, 140, false, 0.07);
    },

    /* 19. 下午茶点单 / 开波 */
    teaPick: function () {
      tone(587, 0.1, "sine", 0.05);
      tone(784, 0.12, "sine", 0.05, 0, false, 0.08);
      tone(1174, 0.18, "triangle", 0.055, 0, false, 0.16);
    },
    waveStart: function (isBoss) {
      if (isBoss) {
        applyDucking(600);
        tone(164, 0.42, "sawtooth", 0.072, -38, true);
        tone(220, 0.24, "square", 0.05, -60, true, 0.18);
      } else {
        tone(523, 0.12, "triangle", 0.052);
        tone(659, 0.14, "triangle", 0.045, 0, false, 0.08);
      }
    },

    /* 20. 18:00 准点下班打卡纪念旋律 + 失败 */
    clockOut: function () {
      applyDucking(800);
      tone(1568, 0.12, "square", 0.05, 0, true);
      [523, 659, 784, 1046].forEach(function (f, i) {
        tone(f, 0.22, "triangle", 0.062, 0, true, 0.18 + i * 0.13);
      });
      tone(880, 0.34, "sine", 0.048, 420, true, 0.74);
    },
    lose: function () {
      tone(392, 0.28, "triangle", 0.065, -20, true);
      tone(262, 0.46, "triangle", 0.065, -30, true, 0.24);
    }
  };

  global.AudioFX = AudioFX;
})(window);
