/* პაციენტის გზამკვლევი — საიტის ლოგიკა */
(function () {
  'use strict';

  var API = window.APP_CONFIG.api;
  var app = document.getElementById('app');
  var STAGES = ['კონსულტაცია', 'გამოკვლევები', 'მომზადება', 'ოპერაცია', 'გადახვევა', 'დასრულდა'];
  var MONTHS = ['იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი', 'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი'];
  var MONTHS_SHORT = ['იან', 'თებ', 'მარ', 'აპრ', 'მაი', 'ივნ', 'ივლ', 'აგვ', 'სექ', 'ოქტ', 'ნოე', 'დეკ'];
  var DAYS = ['კვირა', 'ორშაბათი', 'სამშაბათი', 'ოთხშაბათი', 'ხუთშაბათი', 'პარასკევი', 'შაბათი'];

  var state = { token: null, data: null, careTab: null, calMonth: null, fb: { stars: 0, liked: {} } };

  /* ---------- დამხმარე ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function api(action, payload) {
    var body = Object.assign({ action: action }, payload || {});
    return fetch(API, { method: 'POST', body: JSON.stringify(body) })
      .then(function (r) { return r.json(); });
  }
  function saveToken(t, remember) {
    try { (remember ? localStorage : sessionStorage).setItem('pg_token', t); } catch (e) {}
  }
  function loadToken() {
    try { return localStorage.getItem('pg_token') || sessionStorage.getItem('pg_token'); } catch (e) { return null; }
  }
  function clearToken() {
    try { localStorage.removeItem('pg_token'); sessionStorage.removeItem('pg_token'); } catch (e) {}
  }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function parse(ds) { var p = String(ds).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function validDate(ds) { return /^\d{4}-\d{2}-\d{2}$/.test(String(ds || '')); }
  function fmtLong(ds) {
    if (!validDate(ds)) return ds || '';
    var d = parse(ds);
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ', ' + DAYS[d.getDay()];
  }
  function fmtShort(ds) {
    if (!validDate(ds)) return ds || '';
    var d = parse(ds);
    return d.getDate() + ' ' + MONTHS[d.getMonth()];
  }
  function daysUntil(ds) { return Math.round((parse(ds) - parse(todayStr())) / 864e5); }
  function stageIdx() { var i = STAGES.indexOf(state.data.patient.stage); return i < 0 ? 0 : i; }

  var ICONS = {
    path: '<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M7 18h6a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h6"/>',
    heart: '<path d="M12 21s-8-4.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.5-8 11-8 11z"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 8 2 8H4s2-2 2-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    msg: '<path d="M4 5h16v11H9l-5 4z"/>',
    pin: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'
  };
  function icon(name, extra) { return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"' + (extra || '') + '>' + ICONS[name] + '</svg>'; }

  var PAGES = [
    ['home', 'მთავარი'], ['journey', 'ჩემი გზა', 'path'], ['care', 'მოვლის წესები', 'heart'],
    ['calendar', 'კალენდარი', 'cal'], ['supplies', 'სამედიცინო ინვენტარი', 'bag'],
    ['feedback', 'შეფასება', 'star'], ['contact', 'დაკავშირება', 'phone']
  ];

  /* ---------- ჩარჩო ---------- */
  function header() {
    return '<header class="top"><div class="top-in">' +
      '<a class="brand" href="#home"><img src="logo.png" alt="" onerror="this.remove()">' +
      '<div><div class="brand-name">კახაბერ ბარამიძე</div><div class="brand-sub">მამოლოგი და ონკოქირურგი</div></div></a>' +
      '<div class="top-actions"><button class="icon-btn" id="bigText" aria-label="შრიფტის გადიდება">ა+</button>' +
      (state.token ? '<button class="icon-btn" id="logout">გასვლა</button>' : '') + '</div></div></header>';
  }
  function shell(page, inner) {
    var side = PAGES.map(function (p) {
      return '<a href="#' + p[0] + '" class="' + (p[0] === page ? 'on' : '') + '">' + p[1] + '</a>';
    }).join('');
    var back = page === 'home' ? '' : '<a class="back" href="#home">← მთავარი</a>';
    return header() + '<div class="wrap"><nav class="side" aria-label="მენიუ">' + side + '</nav><main class="main">' + back + inner + '</main></div>';
  }
  function bindCommon() {
    var b = document.getElementById('bigText');
    if (b) b.onclick = function () {
      var on = document.documentElement.classList.toggle('big');
      try { localStorage.setItem('pg_big', on ? '1' : ''); } catch (e) {}
    };
    var l = document.getElementById('logout');
    if (l) l.onclick = function () {
      api('logout', { token: state.token }).catch(function () {});
      clearToken(); state.token = null; state.data = null; location.hash = '#login'; route();
    };
  }

  /* ---------- შესვლა ---------- */
  function renderLogin(msg) {
    app.innerHTML = header() +
      '<form class="login" id="loginForm" novalidate>' +
      '<div class="center"><h1>თქვენი გზამკვლევი</h1><p class="muted">შესასვლელად შეიყვანეთ თქვენი მონაცემები</p></div>' +
      (msg ? '<div class="error" role="alert">' + esc(msg) + '</div>' : '') +
      '<label class="f">სახელი<input class="input" name="fn" autocomplete="given-name" required></label>' +
      '<label class="f">გვარი<input class="input" name="ln" autocomplete="family-name" required></label>' +
      '<label class="f">პირადი ნომერი<input class="input" name="pid" type="password" inputmode="numeric" maxlength="11" placeholder="11 ციფრი" required></label>' +
      '<label class="check"><input type="checkbox" name="remember" checked> დამიმახსოვრე ამ ტელეფონზე</label>' +
      '<button class="btn" type="submit" id="loginBtn">შესვლა</button>' +
      '<p class="center muted small">ვერ შედიხართ? დაუკავშირდით ექიმის კოორდინატორს.</p>' +
      '</form>';
    bindCommon();
    document.getElementById('loginForm').onsubmit = function (e) {
      e.preventDefault();
      var f = e.target, btn = document.getElementById('loginBtn');
      var pid = f.pid.value.replace(/\D/g, '');
      if (!f.fn.value.trim() || !f.ln.value.trim() || pid.length !== 11) {
        renderLogin('შეავსეთ სახელი, გვარი და 11-ნიშნა პირადი ნომერი.'); return;
      }
      btn.disabled = true; btn.textContent = 'მოწმდება…';
      api('login', { firstName: f.fn.value, lastName: f.ln.value, pid: pid }).then(function (r) {
        if (r.ok) {
          state.token = r.token; saveToken(r.token, f.remember.checked);
          location.hash = '#home'; load();
        } else {
          renderLogin({
            locked: 'ძალიან ბევრი მცდელობა. სცადეთ 15 წუთში.',
            not_found: 'მონაცემები ვერ მოიძებნა. შეამოწმეთ სახელი, გვარი და პირადი ნომერი.'
          }[r.error] || 'შესვლა ვერ მოხერხდა. სცადეთ თავიდან.');
        }
      }).catch(function () { renderLogin('კავშირის შეცდომა. შეამოწმეთ ინტერნეტი და სცადეთ თავიდან.'); });
    };
  }

  /* ---------- მონაცემები ---------- */
  function load() {
    app.innerHTML = '<div class="loading">იტვირთება…</div>';
    api('data', { token: state.token }).then(function (r) {
      if (!r.ok) { clearToken(); state.token = null; renderLogin(r.error === 'session' ? '' : 'შეცდომა. შედით თავიდან.'); return; }
      state.data = r; route();
    }).catch(function () {
      app.innerHTML = header() + '<div class="login"><div class="error">კავშირის შეცდომა.</div><button class="btn" id="retry">თავიდან ცდა</button></div>';
      document.getElementById('retry').onclick = load;
    });
  }

  function upcoming() {
    var d = state.data, t = todayStr();
    var list = d.visits.filter(function (v) { return validDate(v.date) && v.date >= t && !v.done; });
    var p = d.patient;
    if (validDate(p.surgeryDate) && p.surgeryDate >= t && !list.some(function (v) { return v.type === 'ოპერაცია'; })) {
      list.push({ date: p.surgeryDate, time: p.surgeryTime, type: 'ოპერაცია', note: '' });
    }
    return list.sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });
  }

  function steps() {
    var d = state.data, p = d.patient, si = stageIdx();
    function st(i) { return i < si ? 'done' : i === si ? 'cur' : 'up'; }
    var prepItems = d.visits.filter(function (v) {
      return v.type !== 'ოპერაცია' && v.type !== 'გადახვევა' && v.type !== 'საკონტროლო ვიზიტი' &&
        (!validDate(p.surgeryDate) || !validDate(v.date) || v.date <= p.surgeryDate);
    });
    var list = [
      { title: 'კონსულტაცია', date: '', status: st(0) },
      { title: 'გამოკვლევები', date: '', status: st(1) },
      { title: 'ოპერაციამდე მომზადება', date: '', status: st(2), prep: prepItems },
      { title: 'ოპერაცია', date: validDate(p.surgeryDate) ? fmtShort(p.surgeryDate) + (p.surgeryTime ? ', ' + p.surgeryTime : '') : 'თარიღი დაინიშნება', status: st(3) }
    ];
    var firstOpen = true;
    d.dressings.forEach(function (dr, i) {
      var s = si < 4 ? 'up' : si > 4 ? 'done' : dr.done ? 'done' : (firstOpen ? (firstOpen = false, 'cur') : 'up');
      list.push({ title: 'გადახვევა №' + (i + 1) + ' / ' + d.dressings.length,
        date: validDate(dr.date) ? fmtShort(dr.date) + (dr.time ? ', ' + dr.time : '') : 'თარიღი დაინიშნება', status: s });
    });
    var ctrl = d.visits.filter(function (v) { return v.type === 'საკონტროლო ვიზიტი'; })[0];
    list.push({ title: 'საკონტროლო ვიზიტი', date: ctrl && validDate(ctrl.date) ? fmtShort(ctrl.date) : 'თარიღს ექიმი დანიშნავს',
      status: ctrl && ctrl.done ? 'done' : si >= 5 ? 'cur' : 'up' });
    return list;
  }

  /* ---------- გვერდები ---------- */
  function pageHome() {
    var d = state.data, p = d.patient, next = upcoming()[0], t = todayStr();
    var s = steps(), done = s.filter(function (x) { return x.status === 'done'; }).length;
    var todays = d.visits.filter(function (v) { return v.date === t && !v.done; });

    var hero = next
      ? '<div class="hero"><div class="small">შემდეგი ნაბიჯი</div><div class="t">' + esc(next.type) + '</div>' +
        '<div class="d">' + esc(fmtLong(next.date)) + '</div>' +
        '<div>' + (next.type === 'ოპერაცია' && p.arrival ? 'მოსვლა: ' + esc(p.arrival) + ' · ' : '') + (next.time ? esc(next.time) : '') + '</div>' +
        '<span class="pill">' + (daysUntil(next.date) === 0 ? 'დღეს' : daysUntil(next.date) === 1 ? 'ხვალ' : 'დარჩა ' + daysUntil(next.date) + ' დღე') + '</span></div>'
      : '<div class="hero"><div class="small">შემდეგი ნაბიჯი</div><div class="t">დაგეგმილი ვიზიტი არ არის</div><div>ახალ თარიღს ექიმი შეგატყობინებთ.</div></div>';

    var tiles = PAGES.slice(1).map(function (pg) {
      return '<a class="tile" href="#' + pg[0] + '">' + icon(pg[2]) + '<span>' + pg[1] + '</span></a>';
    }).join('');

    return '<div><div class="muted">გამარჯობა,</div><h1>' + esc(p.firstName) + '</h1></div>' +
      '<div class="home-grid">' +
        '<div style="display:flex;flex-direction:column;gap:16px">' +
          (d.quote ? '<div class="card soft"><div class="quote">' + esc(d.quote) + '</div><div class="muted small">დღის ფრაზა</div></div>' : '') +
          hero +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:16px">' +
          '<a class="card" href="#journey" style="color:inherit"><div class="row" style="justify-content:space-between"><b>თქვენი გზა</b><span class="muted">' + done + ' / ' + s.length + ' ეტაპი</span></div>' +
          '<div class="bar"><div style="width:' + Math.round(done / s.length * 100) + '%"></div></div><span style="color:var(--berry);font-weight:600">სრულად ნახვა →</span></a>' +
          todays.map(function (v) {
            return '<div class="card row">' + icon('bell') + '<div><div class="muted small">დღეს' + (v.time ? ', ' + esc(v.time) : '') + '</div><b>' + esc(v.type) + (v.note ? ' — ' + esc(v.note) : '') + '</b></div></div>';
          }).join('') +
          (p.note ? '<div class="card"><div class="muted small">ექიმის შენიშვნა</div><div>' + esc(p.note) + '</div></div>' : '') +
        '</div>' +
      '</div>' +
      '<div class="tiles">' + tiles + '</div>' +
      '<a class="btn out tiles-call" href="#contact">' + icon('phone') + ' ექიმთან დაკავშირება</a>';
  }

  function pageJourney() {
    var d = state.data, s = steps();
    var html = '<div><h1>ჩემი გზა</h1><p class="muted" style="margin:4px 0 0">ყველა ეტაპი ერთ ადგილას</p></div><div>';
    s.forEach(function (x, i) {
      var dot = x.status === 'done' ? '<div class="dot done">✓</div>' : x.status === 'cur' ? '<div class="dot cur"></div>' : '<div class="dot up">' + (i + 1) + '</div>';
      var body;
      if (x.status === 'cur') {
        var extra = '';
        if (x.prep) {
          extra += x.prep.length ? '<div>' + x.prep.map(function (v) {
            return '<div class="li' + (v.done ? '' : ' todo') + '"><b>' + (v.done ? '✓' : '○') + '</b><span>' + esc(v.type) + (v.note ? ' — ' + esc(v.note) : '') +
              (validDate(v.date) && !v.done ? ' <span class="muted">(' + esc(fmtShort(v.date)) + (v.time ? ', ' + esc(v.time) : '') + ')</span>' : '') + '</span></div>';
          }).join('') + '</div>' : '';
          extra += '<div class="rx"><div class="h">კარდიოლოგის დანიშნულება</div><div>' +
            (d.patient.cardio ? esc(d.patient.cardio) : '<span class="muted">კარდიოლოგის კონსულტაციის შემდეგ აქ გამოჩნდება.</span>') + '</div></div>';
          extra += '<a class="btn" href="#care">მომზადების წესები</a>';
        }
        body = '<div class="cur-card"><div class="tag">ახლა აქ ხართ</div><div class="st">' + esc(x.title) + '</div>' +
          (x.date ? '<div class="muted">' + esc(x.date) + '</div>' : '') + extra + '</div>';
      } else {
        body = '<div class="st">' + esc(x.title) + '</div>' + (x.date ? '<div class="muted">' + esc(x.date) + '</div>' : '');
      }
      html += '<div class="step ' + x.status + '"><div class="rail">' + dot + (i < s.length - 1 ? '<div class="line"></div>' : '') + '</div><div class="body">' + body + '</div></div>';
    });
    return html + '</div>';
  }

  function pageCare() {
    var d = state.data;
    if (!state.careTab) state.careTab = stageIdx() >= 3 ? 'ოპერაციის შემდეგ' : 'ოპერაციამდე';
    var tab = state.careTab;
    var mine = d.rules.filter(function (r) { return r.when === tab; });
    function list(type) { return mine.filter(function (r) { return r.type === type; }).map(function (r) { return '<div class="rule">' + esc(r.text) + '</div>'; }).join(''); }
    var warns = d.rules.filter(function (r) { return r.type === 'გაფრთხილება'; });
    return '<h1>მოვლის წესები</h1>' +
      '<div class="tabs" role="tablist">' + ['ოპერაციამდე', 'ოპერაციის შემდეგ'].map(function (t) {
        return '<button role="tab" aria-selected="' + (t === tab) + '" class="' + (t === tab ? 'on' : '') + '" data-tab="' + t + '">' + t + '</button>';
      }).join('') + '</div>' +
      '<div class="card"><div class="rule-h ok"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true" style="stroke:var(--ok)"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg>რა უნდა გააკეთოთ</div>' + (list('შეიძლება') || '<div class="rule muted">—</div>') + '</div>' +
      '<div class="card"><div class="rule-h no"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M6 18L18 6"/></svg>რა არ შეიძლება</div>' + (list('არ შეიძლება') || '<div class="rule muted">—</div>') + '</div>' +
      (warns.length ? '<div class="warn"><h3>დაუყოვნებლივ დაგვიკავშირდით, თუ:</h3><ul>' + warns.map(function (w) { return '<li>' + esc(w.text) + '</li>'; }).join('') + '</ul><a class="btn" href="#contact">დაკავშირება ექიმთან</a></div>' : '');
  }

  function pageCalendar() {
    var d = state.data, t = todayStr();
    var all = d.visits.slice();
    var p = d.patient;
    if (validDate(p.surgeryDate) && !all.some(function (v) { return v.type === 'ოპერაცია'; })) all.push({ date: p.surgeryDate, time: p.surgeryTime, type: 'ოპერაცია', note: '', done: false });
    var byDay = {};
    all.forEach(function (v) { if (validDate(v.date)) byDay[v.date] = byDay[v.date] === 's' || v.type === 'ოპერაცია' ? 's' : 'v'; });

    if (!state.calMonth) { var n = upcoming()[0]; var base = n ? parse(n.date) : new Date(); state.calMonth = [base.getFullYear(), base.getMonth()]; }
    var y = state.calMonth[0], m = state.calMonth[1];
    var first = new Date(y, m, 1), offset = (first.getDay() + 6) % 7, nd = new Date(y, m + 1, 0).getDate();
    var cells = '';
    ['ორ', 'სა', 'ოთ', 'ხუ', 'პა', 'შა', 'კვ'].forEach(function (w) { cells += '<div class="wd">' + w + '</div>'; });
    for (var i = 0; i < offset; i++) cells += '<div></div>';
    for (var dd = 1; dd <= nd; dd++) {
      var ds = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
      var cls = byDay[ds] || '';
      cells += '<div class="d ' + cls + (ds === t ? ' t' : '') + '">' + dd + '</div>';
    }

    var up = all.filter(function (v) { return validDate(v.date) && v.date >= t; })
      .sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });
    var evs = up.map(function (v, i) {
      var dt = parse(v.date);
      return '<div class="card ev' + (v.done ? ' done' : '') + '"><div class="badge' + (v.type === 'ოპერაცია' ? ' s' : '') + '"><b>' + dt.getDate() + '</b><span>' + MONTHS_SHORT[dt.getMonth()] + '</span></div>' +
        '<div style="flex:1;min-width:0"><b>' + esc(v.type) + '</b><div class="muted small">' + esc(DAYS[dt.getDay()]) + (v.time ? ', ' + esc(v.time) : '') + (v.note ? ' · ' + esc(v.note) : '') + '</div>' +
        '<a class="small" target="_blank" rel="noopener" href="' + esc(gcalLink(v)) + '">Google კალენდარში დამატება</a></div></div>';
    }).join('');

    return '<h1>კალენდარი</h1>' +
      '<div class="card"><div class="cal-head"><button id="prevM" aria-label="წინა თვე">‹</button><b>' + MONTHS[m] + ' ' + y + '</b><button id="nextM" aria-label="შემდეგი თვე">›</button></div><div class="cal">' + cells + '</div></div>' +
      '<h2>მომავალი ვიზიტები</h2>' + (evs || '<div class="card muted">დაგეგმილი ვიზიტი არ არის.</div>') +
      '<div class="card soft row">' + icon('bell') + '<span>დაამატეთ ვიზიტები ტელეფონის კალენდარში — შეხსენებას ტელეფონი ავტომატურად გამოგიგზავნით.</span></div>' +
      (up.length ? '<button class="btn" id="ics">ყველა ვიზიტის ტელეფონის კალენდარში დამატება</button>' : '');
  }

  function evTimes(v) {
    var time = /^\d{1,2}:\d{2}$/.test(v.time || '') ? v.time : '10:00';
    var start = new Date(v.date + 'T' + time.padStart(5, '0') + ':00+04:00');
    var end = new Date(start.getTime() + 3600e3);
    function z(x) { return x.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
    return [z(start), z(end)];
  }
  function place() { var c = state.data.clinic || {}; return [c['კლინიკა'], c['მისამართი']].filter(Boolean).join(', '); }
  function gcalLink(v) {
    var t = evTimes(v);
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(v.type) +
      '&dates=' + t[0] + '/' + t[1] + '&details=' + encodeURIComponent(v.note || '') + '&location=' + encodeURIComponent(place());
  }
  function downloadIcs() {
    var t = todayStr(), d = state.data, p = d.patient;
    var all = d.visits.slice();
    if (validDate(p.surgeryDate) && !all.some(function (v) { return v.type === 'ოპერაცია'; })) all.push({ date: p.surgeryDate, time: p.surgeryTime, type: 'ოპერაცია', note: '' });
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//patient-guide//KA', 'CALSCALE:GREGORIAN'];
    all.filter(function (v) { return validDate(v.date) && v.date >= t && !v.done; }).forEach(function (v, i) {
      var tm = evTimes(v);
      lines.push('BEGIN:VEVENT', 'UID:' + v.date + '-' + i + '@patient-guide', 'DTSTAMP:' + tm[0], 'DTSTART:' + tm[0], 'DTEND:' + tm[1],
        'SUMMARY:' + v.type, 'LOCATION:' + place().replace(/,/g, '\\,'), 'DESCRIPTION:' + (v.note || '').replace(/,/g, '\\,'),
        'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:' + v.type, 'END:VALARM',
        'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:' + v.type, 'END:VALARM', 'END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    var blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'vizitebi.ics';
    document.body.appendChild(a); a.click(); a.remove();
  }

  function pageSupplies() {
    var items = state.data.supplies.map(function (s) {
      var tel = String(s.phone || '').replace(/[^\d+]/g, '');
      return '<div class="card" style="display:flex;flex-direction:column;gap:10px">' +
        '<div class="row" style="justify-content:space-between;align-items:flex-start"><b style="font-size:1.15rem">' + esc(s.name) + '</b>' +
        (s.when ? '<span class="pill" style="background:var(--blush);color:var(--berry-dark);font-size:.8rem;flex:none">' + esc(s.when) + '</span>' : '') + '</div>' +
        (s.note ? '<div>' + esc(s.note) + '</div>' : '') +
        (s.shop || s.address ? '<div style="border-top:1px solid #F1DDE3;padding-top:10px"><div class="muted small">სად შევიძინოთ</div><b>' + esc(s.shop) + '</b><div class="muted">' + esc(s.address) + '</div></div>' : '') +
        ((tel || s.map) ? '<div class="btns">' +
          (tel ? '<a class="btn" href="tel:' + esc(tel) + '">დარეკვა</a>' : '<span></span>') +
          (s.map ? '<a class="btn out" target="_blank" rel="noopener" href="' + esc(s.map) + '">რუკაზე</a>' : '') + '</div>' : '') +
        '</div>';
    }).join('');
    return '<div><h1>სამედიცინო ინვენტარი</h1><p class="muted" style="margin:4px 0 0">რა დაგჭირდებათ და სად შეიძინოთ</p></div>' +
      (items || '<div class="card muted">სია მალე დაემატება.</div>') +
      '<p class="muted small">ზომას და მოდელს ექიმი ან კოორდინატორი დაგიზუსტებთ.</p>';
  }

  var CHIPS = ['ექიმის ყურადღება', 'ახსნა-განმარტება', 'პერსონალი', 'ლოდინის დრო', 'სისუფთავე'];
  function pageFeedback() {
    var fb = state.fb;
    if (fb.sent) {
      return '<h1>შეფასება</h1><div class="card center" style="padding:28px 20px"><h2>გმადლობთ!</h2><p>თქვენი შეფასება მივიღეთ.</p><button class="btn out" id="fbAgain">კიდევ დაწერა</button></div>';
    }
    var labels = ['შეეხეთ ვარსკვლავს', 'ცუდი', 'საშუალო', 'კარგი', 'ძალიან კარგი', 'შესანიშნავი'];
    return '<div><h1>შეფასება</h1><p class="muted" style="margin:4px 0 0">თქვენი აზრი გვეხმარება, უკეთ ვიზრუნოთ ყველა პაციენტზე.</p></div>' +
      (fb.error ? '<div class="error">' + esc(fb.error) + '</div>' : '') +
      '<div class="card center"><b>როგორ შეაფასებდით მომსახურებას?</b><div class="stars">' +
      [1, 2, 3, 4, 5].map(function (n) { return '<button data-star="' + n + '" class="' + (n <= fb.stars ? 'on' : '') + '" aria-label="' + n + ' ვარსკვლავი"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS.star + '</svg></button>'; }).join('') +
      '</div><div class="muted">' + labels[fb.stars] + '</div></div>' +
      '<b>რა მოგეწონათ?</b><div class="chips">' + CHIPS.map(function (c) { return '<button data-chip="' + esc(c) + '" class="' + (fb.liked[c] ? 'on' : '') + '" aria-pressed="' + !!fb.liked[c] + '">' + esc(c) + '</button>'; }).join('') + '</div>' +
      '<label class="f">რა გავაუმჯობესოთ?<textarea class="input" id="fbText" maxlength="2000" placeholder="დაწერეთ თავისუფლად…">' + esc(fb.text || '') + '</textarea></label>' +
      '<label class="check"><input type="checkbox" id="fbAnon"' + (fb.anon ? ' checked' : '') + '> გაგზავნა ანონიმურად</label>' +
      '<button class="btn" id="fbSend">გაგზავნა</button>';
  }

  function pageContact() {
    var d = state.data, c = d.clinic || {};
    var people = d.contacts.filter(function (x) { return x.name || x.phone; }).map(function (x) {
      var tel = String(x.phone || '').replace(/[^\d+]/g, ''), chat = String(x.chat || '').replace(/\D/g, '');
      if (chat && chat.indexOf('995') !== 0) chat = '995' + chat;
      return '<div class="card" style="display:flex;flex-direction:column;gap:12px"><div class="row"><div class="avatar">' + esc(String(x.name || '?').charAt(0)) + '</div>' +
        '<div><b style="font-size:1.1rem">' + esc(x.name) + '</b><div class="muted">' + esc(x.role) + '</div></div></div>' +
        '<div class="btns">' + (tel ? '<a class="btn" href="tel:' + esc(tel) + '">' + icon('phone', ' style="stroke:#fff;width:20px;height:20px"') + 'დარეკვა</a>' : '<span></span>') +
        (chat ? '<a class="btn out" target="_blank" rel="noopener" href="https://wa.me/' + esc(chat) + '">' + icon('msg', ' style="width:20px;height:20px"') + 'მესიჯი</a>' : '') + '</div></div>';
    }).join('');
    return '<h1>დაკავშირება</h1>' + people +
      '<div class="card" style="display:flex;flex-direction:column;gap:10px"><b style="font-size:1.1rem">' + esc(c['კლინიკა'] || '') + '</b><div>' + esc(c['მისამართი'] || '') + '</div>' +
      (c['რუკის ბმული'] ? '<a class="btn out" target="_blank" rel="noopener" href="' + esc(c['რუკის ბმული']) + '">' + icon('pin', ' style="width:20px;height:20px"') + 'რუკაზე ნახვა</a>' : '') + '</div>' +
      '<a class="btn dark" href="tel:112" style="flex-direction:column;gap:0;padding:8px"><span>გადაუდებელი შემთხვევა — 112</span><span class="small" style="font-weight:400;opacity:.85">თუ მდგომარეობა სიცოცხლისთვის საშიშია</span></a>';
  }

  /* ---------- მარშრუტი ---------- */
  var RENDER = { home: pageHome, journey: pageJourney, care: pageCare, calendar: pageCalendar, supplies: pageSupplies, feedback: pageFeedback, contact: pageContact };

  function route() {
    var page = (location.hash || '#home').slice(1);
    if (!state.token) { renderLogin(); return; }
    if (!state.data) { load(); return; }
    if (!RENDER[page]) page = 'home';
    app.innerHTML = shell(page, RENDER[page]());
    bindCommon();
    bindPage(page);
    window.scrollTo(0, 0);
  }

  function bindPage(page) {
    if (page === 'care') {
      Array.prototype.forEach.call(document.querySelectorAll('[data-tab]'), function (b) {
        b.onclick = function () { state.careTab = b.getAttribute('data-tab'); route(); };
      });
    }
    if (page === 'calendar') {
      document.getElementById('prevM').onclick = function () { var m = state.calMonth; state.calMonth = m[1] === 0 ? [m[0] - 1, 11] : [m[0], m[1] - 1]; route(); };
      document.getElementById('nextM').onclick = function () { var m = state.calMonth; state.calMonth = m[1] === 11 ? [m[0] + 1, 0] : [m[0], m[1] + 1]; route(); };
      var ics = document.getElementById('ics'); if (ics) ics.onclick = downloadIcs;
    }
    if (page === 'feedback') {
      var fb = state.fb;
      function keep() { var t = document.getElementById('fbText'), a = document.getElementById('fbAnon'); if (t) fb.text = t.value; if (a) fb.anon = a.checked; }
      var again = document.getElementById('fbAgain');
      if (again) { again.onclick = function () { state.fb = { stars: 0, liked: {} }; route(); }; return; }
      Array.prototype.forEach.call(document.querySelectorAll('[data-star]'), function (b) {
        b.onclick = function () { keep(); fb.stars = +b.getAttribute('data-star'); fb.error = ''; route(); };
      });
      Array.prototype.forEach.call(document.querySelectorAll('[data-chip]'), function (b) {
        b.onclick = function () { keep(); var c = b.getAttribute('data-chip'); fb.liked[c] = !fb.liked[c]; route(); };
      });
      document.getElementById('fbSend').onclick = function () {
        keep();
        if (!fb.stars) { fb.error = 'გთხოვთ, აირჩიოთ ვარსკვლავები.'; route(); return; }
        var btn = this; btn.disabled = true; btn.textContent = 'იგზავნება…';
        api('feedback', { token: state.token, stars: fb.stars, liked: Object.keys(fb.liked).filter(function (k) { return fb.liked[k]; }), comment: fb.text || '', anonymous: !!fb.anon })
          .then(function (r) { if (r.ok) { fb.sent = true; } else { fb.error = 'გაგზავნა ვერ მოხერხდა.'; } route(); })
          .catch(function () { fb.error = 'კავშირის შეცდომა.'; route(); });
      };
    }
  }

  /* ---------- დაწყება ---------- */
  try { if (localStorage.getItem('pg_big')) document.documentElement.classList.add('big'); } catch (e) {}
  state.token = loadToken();
  window.addEventListener('hashchange', route);
  route();
})();
