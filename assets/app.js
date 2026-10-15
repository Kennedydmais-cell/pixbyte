(function () {
  var root = document.documentElement;
  var base = document.body.dataset.base || '';

  document.getElementById('theme').addEventListener('click', function () {
    var next = (root.dataset.theme === 'light') ? 'dark' : 'light';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  var burger = document.getElementById('burger');
  var nav = document.getElementById('nav');
  burger.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    burger.setAttribute('aria-expanded', open);
  });

  document.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = b.dataset.copy;
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () {
        b.textContent = 'Link copiado ✓';
      }).catch(function () { window.prompt('Copie o link:', t); });
    });
  });

  // Busca
  var box = document.getElementById('q');
  var out = document.getElementById('results');
  if (box && out) {
    var count = document.getElementById('count');
    var data = [];
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var norm = function (s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
    var render = function () {
      var q = norm(box.value.trim());
      if (!q) { out.innerHTML = ''; count.textContent = 'Digite algo para buscar.'; return; }
      var terms = q.split(/\s+/);
      var hits = data.filter(function (p) {
        var hay = norm([p.t, p.e, p.c].concat(p.tags || []).join(' '));
        return terms.every(function (t) { return hay.indexOf(t) > -1; });
      });
      count.textContent = hits.length + (hits.length === 1 ? ' resultado' : ' resultados');
      out.innerHTML = hits.map(function (p) {
        return '<article class="card"><div class="card-body"><span class="chip" style="--h:' + p.h + '">' + p.ce + ' ' + esc(p.c) + '</span><h3><a href="' + p.u + '">' + esc(p.t) + '</a></h3><p>' + esc(p.e) + '</p><div class="meta">' + esc(p.d) + '</div></div></article>';
      }).join('');
    };
    fetch(base + '/search.json').then(function (r) { return r.json(); }).then(function (j) {
      data = j;
      var q = new URLSearchParams(location.search).get('q');
      if (q) box.value = q;
      render();
    });
    box.addEventListener('input', render);
  }
})();
