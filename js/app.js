(function () {
  "use strict";

  var I = window.CalcI18n;
  if (!I) return;

  function loc() {
    return I.locale();
  }

  function T(key) {
    return I.t(key);
  }

  function tpl(key, vars) {
    return I.applyTemplate(T(key), vars);
  }

  function moneyFmt(x) {
    if (!Number.isFinite(x)) return "—";
    return x.toLocaleString(loc(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // ——— Navigation (sidebar + footer anchors share #panel-* + data-panel) ———
  function activatePanel(id, opts) {
    if (!id) return;
    opts = opts || {};
    document.querySelectorAll(".footer-link").forEach(function (b) {
      b.classList.toggle("is-active", b.getAttribute("data-panel") === id);
    });
    document.querySelectorAll(".panel").forEach(function (p) {
      p.classList.remove("is-visible");
      p.hidden = true;
    });
    var panel = document.getElementById("panel-" + id);
    if (panel) {
      panel.hidden = false;
      panel.classList.add("is-visible");
      try {
        panel.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (e1) {}
    }
    if (opts.updateHash !== false) {
      try {
        var h = "#panel-" + id;
        if (location.hash !== h) history.replaceState(null, "", h);
      } catch (e2) {}
    }
  }

  window.addEventListener("hashchange", function () {
    var m = /^#panel-(.+)$/.exec(location.hash);
    if (m) activatePanel(m[1], { updateHash: false });
  });

  document.querySelectorAll("[data-panel]").forEach(function (el) {
    el.addEventListener("click", function (e) {
      var id = el.getAttribute("data-panel");
      if (el.tagName === "A") {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
      }
      activatePanel(id);
    });
  });

  (function initNavHash() {
    var m = /^#panel-(.+)$/.exec(location.hash);
    if (m) activatePanel(m[1], { updateHash: false });
    else activatePanel("hub", { updateHash: false });
  })();

  document.querySelectorAll(".lang-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      I.setLang(btn.getAttribute("data-lang"));
    });
  });

  // ——— General calculator ———
  var calcCurrent = document.getElementById("calc-current");
  var calcExpr = document.getElementById("calc-expression");
  var calcHistory = document.getElementById("calc-history");

  var calcDisplay = "0";
  var calcAcc = null;
  var calcPending = null;
  var calcFresh = true;

  function formatNum(n) {
    if (!Number.isFinite(n)) return T("calcError");
    var s = String(n);
    if (s.length > 14) return n.toPrecision(10).replace(/\.?0+$/, "");
    return s.replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
  }

  function updateCalcUI() {
    calcCurrent.textContent = calcDisplay;
    calcExpr.textContent =
      calcAcc != null && calcPending ? formatNum(calcAcc) + " " + opSymbol(calcPending) : "";
  }

  function opSymbol(op) {
    var m = { "+": "+", "-": "−", "*": "×", "/": "÷" };
    return m[op] || op;
  }

  function pushHistory(line) {
    var li = document.createElement("li");
    li.textContent = line;
    calcHistory.insertBefore(li, calcHistory.firstChild);
    while (calcHistory.children.length > 12) calcHistory.removeChild(calcHistory.lastChild);
  }

  function applyOp(a, op, b) {
    switch (op) {
      case "+":
        return a + b;
      case "-":
        return a - b;
      case "*":
        return a * b;
      case "/":
        return b === 0 ? NaN : a / b;
      default:
        return b;
    }
  }

  function equals() {
    var b = parseFloat(calcDisplay.replace(",", "."));
    if (calcAcc != null && calcPending) {
      var res = applyOp(calcAcc, calcPending, b);
      var hist =
        formatNum(calcAcc) +
        " " +
        opSymbol(calcPending) +
        " " +
        formatNum(b) +
        " = " +
        formatNum(res);
      pushHistory(hist);
      calcDisplay = formatNum(res);
      calcAcc = null;
      calcPending = null;
      calcFresh = true;
    }
    updateCalcUI();
  }

  document.getElementById("calc-keys").addEventListener("click", function (e) {
    var t = e.target.closest("button");
    if (!t) return;

    var val = t.dataset.value;
    var action = t.dataset.action;

    if (action === "clear") {
      calcDisplay = "0";
      calcAcc = null;
      calcPending = null;
      calcFresh = true;
      updateCalcUI();
      return;
    }
    if (action === "backspace") {
      if (calcFresh) return;
      calcDisplay = calcDisplay.length <= 1 ? "0" : calcDisplay.slice(0, -1);
      updateCalcUI();
      return;
    }
    if (action === "percent") {
      var n = parseFloat(calcDisplay.replace(",", "."));
      if (Number.isFinite(n)) {
        calcDisplay = formatNum(n / 100);
        calcFresh = true;
      }
      updateCalcUI();
      return;
    }
    if (action === "equals") {
      equals();
      return;
    }

    if (val && "+-*/".indexOf(val) !== -1) {
      var b2 = parseFloat(calcDisplay.replace(",", "."));
      if (calcAcc == null) {
        calcAcc = b2;
      } else if (calcPending && !calcFresh) {
        calcAcc = applyOp(calcAcc, calcPending, b2);
        calcDisplay = formatNum(calcAcc);
      }
      calcPending = val;
      calcFresh = true;
      updateCalcUI();
      return;
    }

    if (val !== undefined) {
      if (val === "." && calcDisplay.indexOf(".") !== -1) return;
      if (calcFresh) {
        calcDisplay = val === "." ? "0." : val;
        calcFresh = false;
      } else {
        if (calcDisplay === "0" && val !== ".") calcDisplay = val;
        else calcDisplay += val;
      }
      updateCalcUI();
    }
  });

  // ——— BMI ———
  var GRAMS_PER_BAT = 15.244;

  function bmiMessage(bmi) {
    var label;
    var tip;
    if (bmi < 18.5) {
      label = T("bmiUnder");
      tip = T("bmiUnderTip");
    } else if (bmi < 23) {
      label = T("bmiNormal");
      tip = T("bmiNormalTip");
    } else if (bmi < 25) {
      label = T("bmiOver");
      tip = T("bmiOverTip");
    } else if (bmi < 30) {
      label = T("bmiObese1");
      tip = T("bmiObese1Tip");
    } else {
      label = T("bmiObese2");
      tip = T("bmiObese2Tip");
    }
    return { label: label, tip: tip };
  }

  document.getElementById("form-bmi").addEventListener("submit", function (e) {
    e.preventDefault();
    var w = parseFloat(e.target.weight.value);
    var hCm = parseFloat(e.target.height.value);
    if (!Number.isFinite(w) || !Number.isFinite(hCm) || hCm <= 0) return;
    var hM = hCm / 100;
    var bmi = w / (hM * hM);
    var box = document.getElementById("bmi-result");
    var msg = bmiMessage(bmi);
    document.getElementById("bmi-value").textContent = T("bmiValuePrefix") + bmi.toFixed(1);
    document.getElementById("bmi-category").textContent = msg.label;
    document.getElementById("bmi-hint").textContent = msg.tip;
    box.hidden = false;
  });

  // ——— Height conversion ———
  var hCmInput = document.getElementById("h-cm");
  var hFtInput = document.getElementById("h-ft");
  var hInInput = document.getElementById("h-in");
  var outCm = document.getElementById("height-out-cm");
  var outFt = document.getElementById("height-out-ft");

  function totalInchesFromFtIn(ft, inch) {
    return ft * 12 + inch;
  }

  function syncFromCm() {
    var cm = parseFloat(hCmInput.value);
    if (!Number.isFinite(cm) || cm <= 0) {
      outCm.textContent = "";
      outFt.textContent = "";
      return;
    }
    var totalIn = cm / 2.54;
    var ft = Math.floor(totalIn / 12);
    var inch = totalIn - ft * 12;
    outCm.textContent = tpl("heightOutCm", { n: cm.toFixed(1) });
    outFt.textContent = tpl("heightOutFtApprox", { ft: ft, inch: inch.toFixed(1) });
    hFtInput.value = String(ft);
    hInInput.value = inch.toFixed(1);
  }

  function syncFromFtIn() {
    var ft = parseFloat(hFtInput.value) || 0;
    var inch = parseFloat(hInInput.value) || 0;
    if (ft === 0 && inch === 0) {
      outCm.textContent = "";
      outFt.textContent = "";
      return;
    }
    var cm = totalInchesFromFtIn(ft, inch) * 2.54;
    hCmInput.value = cm.toFixed(1);
    outCm.textContent = tpl("heightOutCm", { n: cm.toFixed(1) });
    var inchDisp = inch % 1 === 0 ? inch : inch.toFixed(1);
    outFt.textContent = tpl("heightOutFtExact", { ft: ft, inch: inchDisp });
  }

  hCmInput.addEventListener("input", syncFromCm);
  [hFtInput, hInInput].forEach(function (el) {
    el.addEventListener("input", syncFromFtIn);
  });

  // ——— Age ———
  document.getElementById("form-age").addEventListener("submit", function (e) {
    e.preventDefault();
    var birth = new Date(e.target.birth.value + "T12:00:00");
    var ref = e.target.ref.value ? new Date(e.target.ref.value + "T12:00:00") : new Date();
    if (Number.isNaN(birth.getTime()) || Number.isNaN(ref.getTime()) || ref < birth) return;

    var y = ref.getFullYear() - birth.getFullYear();
    var m = ref.getMonth() - birth.getMonth();
    var d = ref.getDate() - birth.getDate();
    if (d < 0) {
      m--;
      var prev = new Date(ref.getFullYear(), ref.getMonth(), 0);
      d += prev.getDate();
    }
    if (m < 0) {
      y--;
      m += 12;
    }

    document.getElementById("age-main").textContent = tpl("ageMain", { y: y, m: m, d: d });
    var totalDays = Math.floor((ref - birth) / 86400000);
    document.getElementById("age-detail").textContent = tpl("ageDetail", {
      days: totalDays.toLocaleString(loc()),
    });
    document.getElementById("age-result").hidden = false;
  });

  // ——— Percent ———
  document.getElementById("form-percent").addEventListener("submit", function (e) {
    e.preventDefault();
    var base = parseFloat(e.target.base.value);
    var rate = parseFloat(e.target.rate.value);
    var mode = e.target.pmode.value;
    if (!Number.isFinite(base) || !Number.isFinite(rate)) return;

    var part = (base * rate) / 100;
    var main;
    var sub = "";
    var opts = { maximumFractionDigits: 4 };
    if (mode === "of") {
      main = tpl("percentOf", {
        rate: rate,
        base: base.toLocaleString(loc()),
        part: part.toLocaleString(loc(), opts),
      });
    } else if (mode === "increase") {
      var totalInc = base + part;
      main = tpl("percentAfterInc", {
        rate: rate,
        total: totalInc.toLocaleString(loc(), opts),
      });
      sub = tpl("percentPartInc", { part: part.toLocaleString(loc(), opts) });
    } else {
      var totalDec = base - part;
      main = tpl("percentAfterDec", {
        rate: rate,
        total: totalDec.toLocaleString(loc(), opts),
      });
      sub = tpl("percentPartDec", { part: part.toLocaleString(loc(), opts) });
    }
    document.getElementById("percent-main").textContent = main;
    document.getElementById("percent-sub").textContent = sub;
    document.getElementById("percent-result").hidden = false;
  });

  // ——— THB breakdown ———
  var NOTES = [1000, 500, 100, 50, 20];
  var COINS = [10, 5, 2, 1, 0.5, 0.25];

  function runThbBreakdown() {
    var n = parseFloat(document.getElementById("thb-amount").value);
    var ul = document.getElementById("thb-breakdown");
    ul.innerHTML = "";
    if (!Number.isFinite(n) || n < 0) return;

    var remaining = Math.round(n * 100) / 100;
    var parts = [];

    function take(units, kind) {
      var labelPrefix = kind === "note" ? T("currencyNote") : T("currencyCoin");
      var unitWord = kind === "note" ? T("currencyNoteUnit") : T("currencyCoinUnit");
      var baht = T("currencyBahtSuffix").trim();
      for (var i = 0; i < units.length; i++) {
        var u = units[i];
        var c = Math.floor(remaining / u + 1e-9);
        if (c > 0) {
          parts.push({
            label: labelPrefix + " " + u + " " + baht,
            detail: c + " " + unitWord,
          });
          remaining = Math.round((remaining - c * u) * 100) / 100;
        }
      }
    }

    take(NOTES, "note");
    take(COINS, "coin");

    if (remaining > 0.001) {
      parts.push({
        label: T("currencyRemainder"),
        detail: remaining.toFixed(2) + " " + T("currencyBahtSuffix").trim(),
      });
    }

    parts.forEach(function (p) {
      var li = document.createElement("li");
      li.innerHTML = "<span>" + p.label + "</span><span>" + p.detail + "</span>";
      ul.appendChild(li);
    });

    if (parts.length === 0) {
      var li0 = document.createElement("li");
      li0.textContent = T("currencyZero");
      ul.appendChild(li0);
    }
  }

  document.getElementById("thb-breakdown-btn").addEventListener("click", runThbBreakdown);

  document.getElementById("thb-sum-btn").addEventListener("click", function () {
    var raw = document.getElementById("thb-sum").value.trim().replace(/\s/g, "");
    var out = document.getElementById("thb-sum-out");
    if (!raw) {
      out.textContent = "";
      return;
    }
    var sum = raw
      .split("+")
      .map(function (x) {
        return parseFloat(x.replace(",", "."));
      })
      .reduce(function (a, b) {
        return a + (Number.isFinite(b) ? b : 0);
      }, 0);
    out.textContent = tpl("currencyTotal", {
      n: sum.toLocaleString(loc(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    });
  });

  // ——— Thai traditional weight ———
  function runThaiUnits(g) {
    var tbody = document.getElementById("thai-unit-body");
    var box = document.getElementById("thai-unit-result");
    tbody.innerHTML = "";
    if (!Number.isFinite(g) || g < 0) return;

    var bat = g / GRAMS_PER_BAT;
    var salueng = bat * 4;
    var batThong = bat / 80;
    var chang = batThong / 20;
    var l = loc();

    var rows = [
      [T("unitRowG"), g.toLocaleString(l, { maximumFractionDigits: 4 })],
      [T("unitRowBat"), bat.toLocaleString(l, { maximumFractionDigits: 6 })],
      [T("unitRowSal"), salueng.toLocaleString(l, { maximumFractionDigits: 6 })],
      [T("unitRowBt"), batThong.toLocaleString(l, { maximumFractionDigits: 8 })],
      [T("unitRowChang"), chang.toLocaleString(l, { maximumFractionDigits: 10 })],
    ];
    rows.forEach(function (row) {
      var tr = document.createElement("tr");
      tr.innerHTML = "<td>" + row[0] + "</td><td>" + row[1] + "</td>";
      tbody.appendChild(tr);
    });
    box.hidden = false;
  }

  document.getElementById("form-thai-weight").addEventListener("submit", function (e) {
    e.preventDefault();
    var g = parseFloat(e.target.grams.value);
    runThaiUnits(g);
  });

  // ——— VAT 7% (Thailand) ———
  document.getElementById("form-vat").addEventListener("submit", function (e) {
    e.preventDefault();
    var mode = e.target.vatmode.value;
    var amt = parseFloat(e.target.vatamount.value);
    if (!Number.isFinite(amt) || amt < 0) return;
    var RATE = 0.07;
    var net;
    var vat;
    var gross;
    if (mode === "excl") {
      net = amt;
      vat = amt * RATE;
      gross = amt * (1 + RATE);
    } else {
      gross = amt;
      net = amt / (1 + RATE);
      vat = gross - net;
    }
    document.getElementById("vat-line-net").textContent = tpl("vatLineNet", { n: moneyFmt(net) });
    document.getElementById("vat-line-vat").textContent = tpl("vatLineVat", { n: moneyFmt(vat) });
    document.getElementById("vat-line-gross").textContent = tpl("vatLineGross", { n: moneyFmt(gross) });
    document.getElementById("vat-result").hidden = false;
  });

  // ——— Tip ———
  document.getElementById("form-tip").addEventListener("submit", function (e) {
    e.preventDefault();
    var bill = parseFloat(e.target.tipbill.value);
    var r = parseFloat(e.target.tiprate.value);
    if (!Number.isFinite(bill) || bill < 0 || !Number.isFinite(r) || r < 0) return;
    var tipAmt = bill * (r / 100);
    var total = bill + tipAmt;
    document.getElementById("tip-line-tip").textContent = tpl("tipLineTip", { n: moneyFmt(tipAmt) });
    document.getElementById("tip-line-total").textContent = tpl("tipLineTotal", { n: moneyFmt(total) });
    document.getElementById("tip-result").hidden = false;
  });

  // ——— Loan (fixed monthly) ———
  document.getElementById("form-loan").addEventListener("submit", function (e) {
    e.preventDefault();
    var P = parseFloat(e.target.loanp.value);
    var annual = parseFloat(e.target.loanr.value);
    var n = parseInt(e.target.loann.value, 10);
    if (!Number.isFinite(P) || P <= 0 || !Number.isFinite(n) || n < 1) return;
    var monthly;
    if (!Number.isFinite(annual) || annual <= 0) {
      monthly = P / n;
    } else {
      var ir = annual / 100 / 12;
      monthly = (P * ir * Math.pow(1 + ir, n)) / (Math.pow(1 + ir, n) - 1);
    }
    var totalPaid = monthly * n;
    var interest = totalPaid - P;
    document.getElementById("loan-line-monthly").textContent = tpl("loanLineMonthly", { n: moneyFmt(monthly) });
    document.getElementById("loan-line-total").textContent = tpl("loanLineTotal", { n: moneyFmt(totalPaid) });
    document.getElementById("loan-line-interest").textContent = tpl("loanLineInterest", { n: moneyFmt(interest) });
    document.getElementById("loan-result").hidden = false;
  });

  // ——— Temperature °C ↔ °F ———
  var tempC = document.getElementById("temp-c");
  var tempF = document.getElementById("temp-f");
  var tempMute = false;

  tempC.addEventListener("input", function () {
    if (tempMute) return;
    var c = parseFloat(tempC.value);
    tempMute = true;
    if (!Number.isFinite(c)) tempF.value = "";
    else tempF.value = (c * (9 / 5) + 32).toFixed(2);
    tempMute = false;
  });
  tempF.addEventListener("input", function () {
    if (tempMute) return;
    var f = parseFloat(tempF.value);
    tempMute = true;
    if (!Number.isFinite(f)) tempC.value = "";
    else tempC.value = ((f - 32) * (5 / 9)).toFixed(2);
    tempMute = false;
  });

  // ——— Fuel ———
  document.getElementById("form-fuel").addEventListener("submit", function (e) {
    e.preventDefault();
    var km = parseFloat(e.target.fuelkm.value);
    var l100 = parseFloat(e.target.fuell100.value);
    var price = parseFloat(e.target.fuelprice.value);
    if (!Number.isFinite(km) || km < 0 || !Number.isFinite(l100) || l100 < 0 || !Number.isFinite(price) || price < 0) return;
    var liters = km * (l100 / 100);
    var cost = liters * price;
    document.getElementById("fuel-line-liters").textContent = tpl("fuelLineLiters", {
      n: liters.toLocaleString(loc(), { maximumFractionDigits: 2 }),
    });
    document.getElementById("fuel-line-cost").textContent = tpl("fuelLineCost", { n: moneyFmt(cost) });
    document.getElementById("fuel-result").hidden = false;
  });

  // ——— Thai land area (m² ↔ rai–ngan–sq.wa) ———
  var landM2 = document.getElementById("land-m2");
  var landRai = document.getElementById("land-rai");
  var landNgan = document.getElementById("land-ngan");
  var landWah = document.getElementById("land-wah");
  var landOutThaiEl = document.getElementById("land-out-thai");
  var landOutM2El = document.getElementById("land-out-m2");
  var LAND_MUTE = false;

  function m2ToThaiUnits(m2) {
    if (!Number.isFinite(m2) || m2 < 0) return null;
    var waTotal = m2 / 4;
    var rai = Math.floor(waTotal / 400);
    waTotal -= rai * 400;
    var ngan = Math.floor(waTotal / 100);
    var wah = waTotal - ngan * 100;
    return { rai: rai, ngan: ngan, wah: wah };
  }

  function thaiInputsToM2() {
    var r = parseFloat(landRai.value) || 0;
    var n = parseFloat(landNgan.value) || 0;
    var w = parseFloat(landWah.value) || 0;
    return r * 1600 + n * 400 + w * 4;
  }

  function fmtWah(wah) {
    return Number.isInteger(wah) ? String(wah) : wah.toFixed(2).replace(/\.?0+$/, "");
  }

  function syncLandFromM2() {
    if (LAND_MUTE) return;
    var m2 = parseFloat(landM2.value);
    if (!Number.isFinite(m2) || m2 < 0) {
      landOutThaiEl.textContent = "";
      return;
    }
    var t = m2ToThaiUnits(m2);
    if (!t) return;
    LAND_MUTE = true;
    landRai.value = String(t.rai);
    landNgan.value = String(t.ngan);
    landWah.value = fmtWah(t.wah);
    LAND_MUTE = false;
    landOutThaiEl.textContent = tpl("landOutThai", {
      rai: t.rai,
      ngan: t.ngan,
      wah: fmtWah(t.wah),
    });
    landOutM2El.textContent = "";
  }

  function syncLandFromThai() {
    if (LAND_MUTE) return;
    var m2 = thaiInputsToM2();
    var r = parseFloat(landRai.value) || 0;
    var n = parseFloat(landNgan.value) || 0;
    var w = parseFloat(landWah.value) || 0;
    if (r === 0 && n === 0 && w === 0 && landRai.value === "" && landNgan.value === "" && landWah.value === "") {
      landOutM2El.textContent = "";
      return;
    }
    LAND_MUTE = true;
    landM2.value = m2 ? m2.toFixed(4).replace(/\.?0+$/, "") : "";
    LAND_MUTE = false;
    landOutM2El.textContent =
      m2 > 0 ? tpl("landOutM2", { n: m2.toLocaleString(loc(), { maximumFractionDigits: 4 }) }) : "";
    landOutThaiEl.textContent = "";
  }

  landM2.addEventListener("input", syncLandFromM2);
  landRai.addEventListener("input", syncLandFromThai);
  landNgan.addEventListener("input", syncLandFromThai);
  landWah.addEventListener("input", syncLandFromThai);

  // ——— Split bill ———
  document.getElementById("form-split").addEventListener("submit", function (e) {
    e.preventDefault();
    var bill = parseFloat(e.target.splitbill.value);
    var n = parseInt(e.target.splitn.value, 10);
    var svc = parseFloat(e.target.splitsvc.value) || 0;
    if (!Number.isFinite(bill) || bill < 0 || !Number.isFinite(n) || n < 1) return;
    var total = bill * (1 + svc / 100);
    var each = total / n;
    document.getElementById("split-line-each").textContent = tpl("splitLineEach", { n: moneyFmt(each) });
    document.getElementById("split-line-total").textContent = tpl("splitLineTotal", { n: moneyFmt(total) });
    document.getElementById("split-result").hidden = false;
  });

  // ——— Discount ———
  document.getElementById("form-discount").addEventListener("submit", function (e) {
    e.preventDefault();
    var price = parseFloat(e.target.dprice.value);
    var pct = parseFloat(e.target.dpct.value);
    if (!Number.isFinite(price) || price < 0 || !Number.isFinite(pct) || pct < 0 || pct > 100) return;
    var saved = price * (pct / 100);
    var pay = price - saved;
    document.getElementById("discount-line-pay").textContent = tpl("discountLinePay", { n: moneyFmt(pay) });
    document.getElementById("discount-line-saved").textContent = tpl("discountLineSaved", { n: moneyFmt(saved) });
    document.getElementById("discount-result").hidden = false;
  });

  var BAHT_GOLD_G = 15.244;

  document.getElementById("form-gold").addEventListener("submit", function (e) {
    e.preventDefault();
    var mode = e.target.goldmode.value;
    var w = parseFloat(e.target.goldw.value);
    var price = parseFloat(e.target.goldprice.value);
    if (!Number.isFinite(w) || w <= 0 || !Number.isFinite(price) || price < 0) return;
    var bahtW = mode === "baht" ? w : w / BAHT_GOLD_G;
    var grams = bahtW * BAHT_GOLD_G;
    var total = bahtW * price;
    document.getElementById("gold-line-total").textContent = tpl("goldLineTotal", { n: moneyFmt(total) });
    document.getElementById("gold-line-baht").textContent = tpl("goldLineBahtEq", {
      n: bahtW.toLocaleString(loc(), { minimumFractionDigits: 0, maximumFractionDigits: 4 }),
    });
    document.getElementById("gold-line-gram").textContent = tpl("goldLineGram", {
      n: grams.toLocaleString(loc(), { minimumFractionDigits: 0, maximumFractionDigits: 3 }),
    });
    document.getElementById("gold-result").hidden = false;
  });

  document.getElementById("form-electric").addEventListener("submit", function (e) {
    e.preventDefault();
    var kwh = parseFloat(e.target.elkwh.value);
    var rate = parseFloat(e.target.elrate.value);
    var fixed = parseFloat(e.target.elfixed.value) || 0;
    if (!Number.isFinite(kwh) || kwh < 0 || !Number.isFinite(rate) || rate < 0) return;
    if (!Number.isFinite(fixed) || fixed < 0) fixed = 0;
    var energy = kwh * rate;
    var tot = energy + fixed;
    document.getElementById("electric-line-energy").textContent = tpl("electricLineEnergy", { n: moneyFmt(energy) });
    document.getElementById("electric-line-total").textContent = tpl("electricLineTotal", { n: moneyFmt(tot) });
    document.getElementById("electric-result").hidden = false;
  });

  function formatPaceMinKm(secPerKm) {
    if (!Number.isFinite(secPerKm) || secPerKm <= 0) return "—";
    var m = Math.floor(secPerKm / 60);
    var s = Math.round(secPerKm - m * 60);
    if (s >= 60) {
      m++;
      s -= 60;
    }
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  document.getElementById("form-pace").addEventListener("submit", function (e) {
    e.preventDefault();
    var km = parseFloat(e.target.pacekm.value);
    var mins = parseInt(e.target.pacemin.value, 10);
    var secs = parseInt(e.target.pacesec.value, 10);
    if (!Number.isFinite(km) || km <= 0) return;
    if (!Number.isFinite(mins) || mins < 0) mins = 0;
    if (!Number.isFinite(secs) || secs < 0) secs = 0;
    if (secs > 59) secs = 59;
    var totalSec = mins * 60 + secs;
    if (totalSec <= 0) return;
    var paceStr = formatPaceMinKm(totalSec / km);
    var kmh = km / (totalSec / 3600);
    document.getElementById("pace-line-pace").textContent = tpl("paceLinePace", { n: paceStr });
    document.getElementById("pace-line-kmh").textContent = tpl("paceLineKmh", {
      n: kmh.toLocaleString(loc(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    });
    document.getElementById("pace-result").hidden = false;
  });

  document.getElementById("form-compound").addEventListener("submit", function (e) {
    e.preventDefault();
    var P = parseFloat(e.target.cprincipal.value);
    var apr = parseFloat(e.target.capr.value);
    var yrs = parseFloat(e.target.cyears.value);
    var nper = parseInt(e.target.cnper.value, 10);
    if (!Number.isFinite(P) || P < 0 || !Number.isFinite(apr) || apr < 0) return;
    if (!Number.isFinite(yrs) || yrs < 0 || !Number.isFinite(nper) || nper < 1) return;
    var r = apr / 100;
    var fv = P * Math.pow(1 + r / nper, nper * yrs);
    var gain = fv - P;
    document.getElementById("compound-line-fv").textContent = tpl("compoundLineFv", { n: moneyFmt(fv) });
    document.getElementById("compound-line-gain").textContent = tpl("compoundLineGain", { n: moneyFmt(gain) });
    document.getElementById("compound-result").hidden = false;
  });

  function parseLocalDate(ymd) {
    var p = String(ymd).split("-");
    if (p.length !== 3) return null;
    var y = parseInt(p[0], 10);
    var mo = parseInt(p[1], 10) - 1;
    var d = parseInt(p[2], 10);
    if (!Number.isFinite(y) || !Number.isFinite(mo) || !Number.isFinite(d)) return null;
    var dt = new Date(y, mo, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
    return dt;
  }

  function calendarDaysApart(a, b) {
    var u1 = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    var u2 = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round(Math.abs(u2 - u1) / 86400000);
  }

  document.getElementById("form-days").addEventListener("submit", function (e) {
    e.preventDefault();
    var da = parseLocalDate(e.target.daya.value);
    var db = parseLocalDate(e.target.dayb.value);
    if (!da || !db) return;
    var diff = calendarDaysApart(da, db);
    document.getElementById("days-line-count").textContent = tpl("daysLineCount", { n: String(diff) });
    document.getElementById("days-line-inclusive").textContent = tpl("daysLineInclusive", { n: String(diff + 1) });
    document.getElementById("days-result").hidden = false;
  });

  function fmtDlEta(sec) {
    if (!Number.isFinite(sec) || sec <= 0) return "—";
    sec = Math.ceil(sec);
    if (sec >= 3600) {
      var h = Math.floor(sec / 3600);
      var m = Math.round((sec % 3600) / 60);
      return (
        h +
        T("downloadSuffixH") +
        (m > 0 ? " " + m + T("downloadSuffixM") : "")
      ).trim();
    }
    if (sec >= 60) {
      var m2 = Math.floor(sec / 60);
      var s2 = sec % 60;
      return (
        m2 +
        T("downloadSuffixM") +
        (s2 > 0 ? " " + s2 + T("downloadSuffixS") : "")
      ).trim();
    }
    return sec + T("downloadSuffixS");
  }

  document.getElementById("form-roi").addEventListener("submit", function (e) {
    e.preventDefault();
    var inv = parseFloat(e.target.roinv.value);
    var fin = parseFloat(e.target.roifin.value);
    if (!Number.isFinite(inv) || !Number.isFinite(fin) || inv <= 0) return;
    var gain = fin - inv;
    var pct = (gain / inv) * 100;
    document.getElementById("roi-line-pct").textContent = tpl("roiLinePct", {
      n: pct.toLocaleString(loc(), { maximumFractionDigits: 2, minimumFractionDigits: 2 }),
    });
    document.getElementById("roi-line-gain").textContent = tpl("roiLineGain", { n: moneyFmt(gain) });
    document.getElementById("roi-result").hidden = false;
  });

  document.getElementById("form-read").addEventListener("submit", function (e) {
    e.preventDefault();
    var words = parseInt(e.target.readw.value, 10);
    var wpm = parseInt(e.target.readwpm.value, 10);
    if (!Number.isFinite(words) || words < 1 || !Number.isFinite(wpm) || wpm < 1) return;
    var minFloat = words / wpm;
    var line =
      minFloat < 1
        ? T("readLineUnder")
        : tpl("readLineMin", { n: String(Math.ceil(minFloat)) });
    document.getElementById("read-line").textContent = line;
    document.getElementById("read-result").hidden = false;
  });

  document.getElementById("form-taxi").addEventListener("submit", function (e) {
    e.preventDefault();
    var base = parseFloat(e.target.taxibase.value);
    var pkm = parseFloat(e.target.taxipkm.value);
    var km = parseFloat(e.target.taxikm.value);
    if (!Number.isFinite(base) || base < 0 || !Number.isFinite(pkm) || pkm < 0) return;
    if (!Number.isFinite(km) || km < 0) return;
    var total = base + pkm * km;
    document.getElementById("taxi-line").textContent = tpl("taxiLineTotal", { n: moneyFmt(total) });
    document.getElementById("taxi-result").hidden = false;
  });

  document.getElementById("form-calories").addEventListener("submit", function (e) {
    e.preventDefault();
    var met = parseFloat(e.target.calmet.value);
    var kg = parseFloat(e.target.calkg.value);
    var min = parseFloat(e.target.calmin.value);
    if (!Number.isFinite(met) || met <= 0 || !Number.isFinite(kg) || kg <= 0) return;
    if (!Number.isFinite(min) || min <= 0) return;
    var kcal = (met * 3.5 * kg * min) / 200;
    document.getElementById("calories-line").textContent = tpl("caloriesLine", {
      n: kcal.toLocaleString(loc(), { maximumFractionDigits: 0, minimumFractionDigits: 0 }),
    });
    document.getElementById("calories-result").hidden = false;
  });

  document.getElementById("form-download").addEventListener("submit", function (e) {
    e.preventDefault();
    var size = parseFloat(e.target.dlsize.value);
    var unit = e.target.dlunit.value;
    var mbps = parseFloat(e.target.dlmbps.value);
    if (!Number.isFinite(size) || size <= 0 || !Number.isFinite(mbps) || mbps <= 0) return;
    var bytes = size * (unit === "gb" ? 1e9 : 1e6);
    var sec = (bytes * 8) / (mbps * 1e6);
    document.getElementById("download-line").textContent = tpl("downloadLine", { t: fmtDlEta(sec) });
    document.getElementById("download-result").hidden = false;
  });

  document.getElementById("form-water").addEventListener("submit", function (e) {
    e.preventDefault();
    var m3 = parseFloat(e.target.wm3.value);
    var rate = parseFloat(e.target.wrate.value);
    if (!Number.isFinite(m3) || m3 < 0 || !Number.isFinite(rate) || rate < 0) return;
    var cost = m3 * rate;
    document.getElementById("water-line").textContent = tpl("waterLine", { n: moneyFmt(cost) });
    document.getElementById("water-result").hidden = false;
  });

  function refreshDynamicFromLang() {
    if (!document.getElementById("bmi-result").hidden) {
      document.getElementById("form-bmi").requestSubmit();
    }
    if (hCmInput.value) syncFromCm();
    else if (hFtInput.value || hInInput.value) syncFromFtIn();
    if (!document.getElementById("age-result").hidden) {
      document.getElementById("form-age").requestSubmit();
    }
    if (!document.getElementById("percent-result").hidden) {
      document.getElementById("form-percent").requestSubmit();
    }
    if (document.getElementById("thb-breakdown").children.length) {
      runThbBreakdown();
    }
    var grams = document.querySelector('#form-thai-weight input[name="grams"]').value;
    if (!document.getElementById("thai-unit-result").hidden && grams !== "") {
      runThaiUnits(parseFloat(grams));
    }
    var sumOut = document.getElementById("thb-sum-out");
    if (sumOut.textContent) {
      document.getElementById("thb-sum-btn").click();
    }
    if (!document.getElementById("vat-result").hidden) {
      document.getElementById("form-vat").requestSubmit();
    }
    if (!document.getElementById("tip-result").hidden) {
      document.getElementById("form-tip").requestSubmit();
    }
    if (!document.getElementById("loan-result").hidden) {
      document.getElementById("form-loan").requestSubmit();
    }
    if (!document.getElementById("fuel-result").hidden) {
      document.getElementById("form-fuel").requestSubmit();
    }
    if (!document.getElementById("split-result").hidden) {
      document.getElementById("form-split").requestSubmit();
    }
    if (!document.getElementById("discount-result").hidden) {
      document.getElementById("form-discount").requestSubmit();
    }
    if (!document.getElementById("gold-result").hidden) {
      document.getElementById("form-gold").requestSubmit();
    }
    if (!document.getElementById("electric-result").hidden) {
      document.getElementById("form-electric").requestSubmit();
    }
    if (!document.getElementById("pace-result").hidden) {
      document.getElementById("form-pace").requestSubmit();
    }
    if (!document.getElementById("compound-result").hidden) {
      document.getElementById("form-compound").requestSubmit();
    }
    if (!document.getElementById("days-result").hidden) {
      document.getElementById("form-days").requestSubmit();
    }
    if (!document.getElementById("roi-result").hidden) {
      document.getElementById("form-roi").requestSubmit();
    }
    if (!document.getElementById("read-result").hidden) {
      document.getElementById("form-read").requestSubmit();
    }
    if (!document.getElementById("taxi-result").hidden) {
      document.getElementById("form-taxi").requestSubmit();
    }
    if (!document.getElementById("calories-result").hidden) {
      document.getElementById("form-calories").requestSubmit();
    }
    if (!document.getElementById("download-result").hidden) {
      document.getElementById("form-download").requestSubmit();
    }
    if (!document.getElementById("water-result").hidden) {
      document.getElementById("form-water").requestSubmit();
    }
    if (landM2.value) syncLandFromM2();
    else if (landRai.value || landNgan.value || landWah.value) syncLandFromThai();
  }

  window.__onLangChange = function () {
    refreshDynamicFromLang();
  };

  updateCalcUI();
  I.apply();
})();
