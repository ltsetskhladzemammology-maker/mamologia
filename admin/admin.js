/* ადმინისტრატორის პანელი */
(function () {
  'use strict';
  var API = window.APP_CONFIG.api, SHEET = window.APP_CONFIG.sheetUrl;
  var app = document.getElementById('app');
  var S = { pass: null, data: null, filter: 'ყველა', q: '' };
  var STAGES = ['ყველა', 'კონსულტაცია', 'გამოკვლევები', 'მომზადება', 'ოპერაცია', 'გადახვევა', 'დასრულდა'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function call(pass) {
    return fetch(API, { method: 'POST', body: JSON.stringify({ action: 'admin', password: pass }) }).then(function (r) { return r.json(); });
  }
  function top() {
    return '<header class="top admin-top"><div class="top-in"><div class="brand"><div><div class="brand-name">ადმინისტრატორის პანელი</div>' +
      '<div class="brand-sub">პაციენტის გზამკვლევი · პროფ. კახაბერ ბარამიძე</div></div></div>' +
      (S.data ? '<div class="top-actions">' + (SHEET ? '<a class="icon-btn" style="display:flex;align-items:center;color:var(--ink)" target="_blank" rel="noopener" href="' + esc(SHEET) + '">Google Sheet</a>' : '') +
        '<button class="icon-btn" id="refresh">განახლება</button><button class="icon-btn" id="out">გასვლა</button></div>' : '') +
      '</div></header>';
  }

  function login(msg) {
    app.innerHTML = top() + '<form class="login" id="f"><h1 class="center">შესვლა</h1>' +
      (msg ? '<div class="error" role="alert">' + esc(msg) + '</div>' : '') +
      '<label class="f">პაროლი<input class="input" type="password" name="p" autocomplete="current-password" required></label>' +
      '<button class="btn" id="b">შესვლა</button></form>';
    document.getElementById('f').onsubmit = function (e) {
      e.preventDefault();
      var p = e.target.p.value, b = document.getElementById('b');
      b.disabled = true; b.textContent = 'მოწმდება…';
      fetchData(p);
    };
  }

  function fetchData(p) {
    call(p).then(function (r) {
      if (r.ok) {
        S.pass = p; S.data = r;
        try { sessionStorage.setItem('pg_admin', p); } catch (e) {}
        render();
      } else {
        try { sessionStorage.removeItem('pg_admin'); } catch (e) {}
        login({ wrong_password: 'პაროლი არასწორია.', locked: 'ძალიან ბევრი მცდელობა. სცადეთ 15 წუთში.',
          change_password: 'ჯერ შეცვალეთ ადმინის პაროლი Sheet-ის ფურცელზე „პარამეტრები“.' }[r.error] || 'შეცდომა.');
      }
    }).catch(function () { login('კავშირის შეცდომა.'); });
  }

  function render() {
    var d = S.data, q = S.q.trim().toLowerCase();
    var active = d.patients.filter(function (p) { return p.active; });
    var rows = active.filter(function (p) {
      return (S.filter === 'ყველა' || p.stage === S.filter) && (!q || p.name.toLowerCase().indexOf(q) >= 0);
    });
    var avg = d.feedback.length ? (d.feedback.reduce(function (s, f) { return s + f.stars; }, 0) / d.feedback.length).toFixed(1) : '—';
    var weekEnd = new Date(); weekEnd.setDate(weekEnd.getDate() + 7);
    function loc(x) { return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }
    var we = loc(weekEnd), td = loc(new Date());

    var stats = [
      ['აქტიური პაციენტები', active.filter(function (p) { return p.stage !== 'დასრულდა'; }).length, 'var(--ink)'],
      ['ოპერაციები 7 დღეში', active.filter(function (p) { return p.surgeryDate >= td && p.surgeryDate <= we; }).length, 'var(--berry)'],
      ['კარდიოლოგის მოლოდინში', active.filter(function (p) { return p.cardio === 'მოლოდინში' && ['კონსულტაცია', 'გამოკვლევები', 'მომზადება'].indexOf(p.stage) >= 0; }).length, 'var(--warn)'],
      ['საშუალო შეფასება', avg, 'var(--ok)']
    ];

    app.innerHTML = top() + '<div class="wrap" style="flex-direction:column;gap:20px;max-width:1320px">' +
      '<div class="stats">' + stats.map(function (s) { return '<div class="card stat"><div class="muted small">' + s[0] + '</div><div class="n" style="color:' + s[2] + '">' + esc(s[1]) + '</div></div>'; }).join('') + '</div>' +
      '<div class="admin-grid"><div class="card" style="display:flex;flex-direction:column;gap:14px">' +
        '<div class="row" style="justify-content:space-between;flex-wrap:wrap"><h2>პაციენტები</h2>' +
        '<input class="input" id="q" placeholder="ძებნა სახელით ან გვარით…" style="max-width:300px;height:46px" value="' + esc(S.q) + '" aria-label="ძებნა"></div>' +
        '<div class="chips">' + STAGES.map(function (s) { return '<button data-f="' + s + '" class="' + (s === S.filter ? 'on' : '') + '">' + s + '</button>'; }).join('') + '</div>' +
        '<div class="table-box"><table><thead><tr><th>პაციენტი</th><th>ეტაპი</th><th>შემდეგი ვიზიტი</th><th>გადახვევა</th><th>კარდიოლოგი</th><th>ბოლო შესვლა</th></tr></thead><tbody>' +
        (rows.map(function (p) {
          return '<tr><td><b>' + esc(p.name) + '</b></td><td><span class="stage">' + esc(p.stage) + '</span></td>' +
            '<td>' + (p.next ? esc(p.next.date + (p.next.time ? ' ' + p.next.time : '') + ' · ' + p.next.type) : '<span class="muted">—</span>') + '</td>' +
            '<td>' + p.dressingsDone + ' / ' + p.dressingsTotal + '</td>' +
            '<td style="font-weight:600;color:' + (p.cardio === 'მოლოდინში' ? 'var(--warn)' : 'var(--ok)') + '">' + esc(p.cardio) + '</td>' +
            '<td class="muted">' + (p.lastLogin ? esc(p.lastLogin) : 'არ შესულა') + '</td></tr>';
        }).join('') || '<tr><td colspan="6" class="muted">ვერაფერი მოიძებნა.</td></tr>') +
        '</tbody></table></div><p class="muted small">მონაცემების შეცვლა ხდება Google Sheet-ში. აქ მხოლოდ კონტროლი და ძებნაა.</p></div>' +
        '<div><div class="card" style="display:flex;flex-direction:column;gap:10px"><h2>დღევანდელი ვიზიტები</h2>' +
          (d.today.map(function (t) { return '<div class="row"><b style="width:56px;color:var(--berry)">' + esc(t.time) + '</b><div><b>' + esc(t.name) + '</b><div class="muted small">' + esc(t.type) + (t.done ? ' · შესრულდა' : '') + '</div></div></div>'; }).join('') || '<div class="muted">დღეს ვიზიტი არ არის.</div>') +
        '</div><div class="card" style="display:flex;flex-direction:column;gap:10px"><h2>ბოლო შეფასებები</h2>' +
          (d.feedback.map(function (f) { return '<div style="border-top:1px solid #F4E8EB;padding-top:10px"><div style="color:var(--berry);letter-spacing:2px">' + '★★★★★'.slice(0, f.stars) + '<span style="color:#D9AFBC">' + '★★★★★'.slice(f.stars) + '</span></div>' +
            (f.liked ? '<div class="small muted">' + esc(f.liked) + '</div>' : '') + (f.comment ? '<div>' + esc(f.comment) + '</div>' : '') + '<div class="small muted">' + esc(f.who) + ' · ' + esc(f.date) + '</div></div>'; }).join('') || '<div class="muted">შეფასება ჯერ არ არის.</div>') +
        '</div></div></div></div>';

    document.getElementById('q').oninput = function (e) { S.q = e.target.value; var pos = e.target.selectionStart; render(); var i = document.getElementById('q'); i.focus(); i.setSelectionRange(pos, pos); };
    Array.prototype.forEach.call(document.querySelectorAll('[data-f]'), function (b) { b.onclick = function () { S.filter = b.getAttribute('data-f'); render(); }; });
    document.getElementById('refresh').onclick = function () { app.innerHTML = '<div class="loading">იტვირთება…</div>'; fetchData(S.pass); };
    document.getElementById('out').onclick = function () { try { sessionStorage.removeItem('pg_admin'); } catch (e) {} S.pass = null; S.data = null; login(); };
  }

  var saved = null;
  try { saved = sessionStorage.getItem('pg_admin'); } catch (e) {}
  if (saved) fetchData(saved); else login();
})();
