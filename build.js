#!/usr/bin/env node
// Gerador estático do blog — sem dependências. Uso: node build.js
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));
const BASE = (process.env.BASE_PATH ?? cfg.basePath ?? '').replace(/\/$/, '');
const SITE = (process.env.SITE_URL || cfg.siteUrl || '').replace(/\/$/, '');
const DIST = path.join(ROOT, 'dist');
const WA = String(cfg.whatsapp || '').replace(/\D/g, '');

// ---------- utilidades ----------
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const u = (p) => BASE + p;
const abs = (p) => SITE + BASE + p;
const assetSrc = (p) => {
  const value = String(p ?? '');
  return /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(value) ? value : u(value.startsWith('/') ? value : `/${value}`);
};
const slugify = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const fmtDate = (d) => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
const todayParts = Object.fromEntries(new Intl.DateTimeFormat('en', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map(({ type, value }) => [type, value]));
const todayBR = `${todayParts.year}-${todayParts.month}-${todayParts.day}`;
const waLink = (text) => (WA ? `https://wa.me/${WA}?text=${encodeURIComponent(text)}` : null);

function write(rel, content) {
  const f = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
}

// ---------- front matter (YAML simplificado) ----------
function scalar(v) {
  v = v.trim();
  if (/^\[.*\]$/.test(v)) return v.slice(1, -1).split(',').map((x) => scalar(x)).filter((x) => x !== '');
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) return v.slice(1, -1);
  if (v === 'true') return true;
  if (v === 'false') return false;
  return v;
}
function parseFM(src) {
  const m = src.replace(/\r/g, '').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { data: {}, body: src };
  const data = {};
  let key = null, item = null, mm;
  for (const raw of m[1].split('\n')) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    if ((mm = raw.match(/^([\w-]+):\s*(.*)$/))) {
      key = mm[1]; item = null;
      data[key] = mm[2] === '' ? [] : scalar(mm[2]);
    } else if ((mm = raw.match(/^\s+-\s+([\w-]+):\s*(.*)$/))) {
      item = { [mm[1]]: scalar(mm[2]) };
      data[key].push(item);
    } else if ((mm = raw.match(/^\s+-\s+(.*)$/))) {
      data[key].push(scalar(mm[1]));
    } else if ((mm = raw.match(/^\s+([\w-]+):\s*(.*)$/)) && item) {
      item[mm[1]] = scalar(mm[2]);
    }
  }
  return { data, body: m[2] };
}

// ---------- markdown simplificado ----------
function inline(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = esc(s);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">');
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, h) => {
    const ext = /^https?:\/\//.test(h);
    return `<a href="${h}"${ext ? ' target="_blank" rel="noopener nofollow"' : ''}>${t}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[i])}</code>`);
}
function md(src) {
  const L = src.replace(/\r/g, '').split('\n');
  const out = [];
  let i = 0;
  const isBlock = (l) => /^(#{1,4}\s|```|>|\s*([-*]|\d+\.)\s|(-{3,}|\*{3,})$|<)/.test(l);
  while (i < L.length) {
    const l = L[i];
    if (!l.trim()) { i++; continue; }
    if (/^```/.test(l)) {
      const buf = []; i++;
      while (i < L.length && !/^```/.test(L[i])) buf.push(L[i++]);
      i++; out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`); continue;
    }
    let m = l.match(/^(#{1,4})\s+(.*)$/);
    if (m) { const n = Math.max(2, m[1].length); out.push(`<h${n} id="${slugify(m[2])}">${inline(m[2])}</h${n}>`); i++; continue; }
    if (/^(-{3,}|\*{3,})$/.test(l.trim())) { out.push('<hr>'); i++; continue; }
    if (/^>/.test(l)) {
      const buf = [];
      while (i < L.length && /^>/.test(L[i])) buf.push(L[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote>${md(buf.join('\n'))}</blockquote>`); continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      const ordered = /^\s*\d+\./.test(l);
      const items = [];
      while (i < L.length && /^\s*([-*]|\d+\.)\s+/.test(L[i])) items.push(L[i++].replace(/^\s*([-*]|\d+\.)\s+/, ''));
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}>${items.map((x) => `<li>${inline(x)}</li>`).join('')}</${tag}>`); continue;
    }
    if (l.includes('|') && i + 1 < L.length && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(L[i + 1])) {
      const row = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = row(l); i += 2;
      const rows = [];
      while (i < L.length && L[i].includes('|') && L[i].trim()) rows.push(row(L[i++]));
      out.push(`<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); continue;
    }
    if (/^</.test(l)) {
      const buf = [];
      while (i < L.length && L[i].trim()) buf.push(L[i++]);
      out.push(buf.join('\n')); continue;
    }
    const buf = [];
      while (i < L.length && L[i].trim() && !(buf.length && isBlock(L[i]))) buf.push(L[i++]);
    out.push(`<p>${inline(buf.join(' '))}</p>`);
  }
  return out.join('\n').replace(/\b(href|src)="\/(?!\/)/g, (_, attr) => `${attr}="${BASE}/`);
}

// ---------- carregar conteúdo ----------
const catBy = Object.fromEntries(cfg.categories.map((c) => [c.slug, c]));
function loadPosts() {
  const dir = path.join(ROOT, 'content/posts');
  const posts = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md'))) {
    const { data, body } = parseFM(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (!data.title || !data.date) { console.warn(`! ${f}: faltam title/date — ignorado`); continue; }
    if (data.draft === true) continue;
    if (String(data.date) > todayBR) { console.log(`… agendado: ${f} (${data.date})`); continue; }
    const slug = slugify(data.slug || f.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, ''));
    const cat = catBy[data.category] || cfg.categories[0];
    const html = md(body);
    const words = body.split(/\s+/).filter(Boolean).length;
    posts.push({
      ...data, slug, cat, html, url: `/${slug}/`, date: String(data.date),
      excerpt: data.excerpt || body.replace(/[#>*`\[\]()]/g, '').trim().slice(0, 150) + '…',
      tags: Array.isArray(data.tags) ? data.tags : [],
      products: Array.isArray(data.products) ? data.products : [],
      minutes: Math.max(1, Math.round(words / 200)),
    });
  }
  return posts.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}
function loadPages() {
  const dir = path.join(ROOT, 'content/pages');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((x) => x.endsWith('.md')).map((f) => {
    const { data, body } = parseFM(fs.readFileSync(path.join(dir, f), 'utf8'));
    return { title: data.title || f, slug: f.replace(/\.md$/, ''), html: md(body), desc: data.description || '' };
  });
}

// ---------- componentes ----------
function cover(p) {
  if (p.image) return `<img src="${esc(assetSrc(p.image))}" alt="" loading="lazy">`;
  const h = p.cat.hue;
  return `<svg viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="g${p.slug.length}${h}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h} 80% 38%)"/><stop offset="1" stop-color="hsl(${(h + 60) % 360} 85% 22%)"/></linearGradient></defs><rect width="640" height="360" fill="url(#g${p.slug.length}${h})"/><g fill="#fff" opacity=".07"><circle cx="540" cy="60" r="140"/><circle cx="90" cy="320" r="110"/><circle cx="330" cy="200" r="60"/></g><text x="320" y="215" font-size="110" text-anchor="middle">${p.cat.emoji}</text></svg>`;
}
const card = (p, big = false) => `<article class="card${big ? ' card-big' : ''}"><a class="card-cover" href="${u(p.url)}" tabindex="-1" aria-hidden="true">${cover(p)}</a><div class="card-body"><a class="chip" style="--h:${p.cat.hue}" href="${u('/categoria/' + p.cat.slug + '/')}">${p.cat.emoji} ${esc(p.cat.name)}</a><h3><a href="${u(p.url)}">${esc(p.title)}</a></h3><p>${esc(p.excerpt)}</p><div class="meta">${fmtDate(p.date)} · ${p.minutes} min de leitura</div></div></article>`;

function productCard(pr, postTitle) {
  const ask = waLink(`${cfg.whatsappMessage}${pr.name}`);
  const buy = pr.link ? `<a class="btn btn-primary" href="${esc(pr.link)}" target="_blank" rel="sponsored nofollow noopener">Ver oferta ↗</a>` : '';
  const wa = ask ? `<a class="btn ${pr.link ? 'btn-ghost' : 'btn-wa'}" href="${esc(ask)}" target="_blank" rel="noopener">${pr.link ? 'Tirar dúvida' : 'Pedir no WhatsApp'}</a>` : '';
  const image = pr.image ? `<img class="product-image" src="${esc(assetSrc(pr.image))}" alt="${esc(pr.name)}" width="600" height="450" loading="lazy" decoding="async">` : '';
  return `<div class="product">${image}${pr.badge ? `<span class="badge">${esc(pr.badge)}</span>` : ''}<h4>${esc(pr.name)}</h4><p>${esc(pr.description || '')}</p>${pr.price ? `<div class="price">${esc(pr.price)}</div>` : ''}<div class="btn-row">${buy}${wa}</div></div>`;
}

function waBanner(text) {
  const l = waLink(text);
  if (!l) return '';
  return `<section class="wa-banner"><div><h2>Quer ajuda para escolher?</h2><p>Chame a gente no WhatsApp: indicamos o melhor produto para o seu uso e o seu bolso.</p></div><a class="btn btn-wa btn-lg" href="${esc(l)}" target="_blank" rel="noopener">💬 Falar no WhatsApp</a></section>`;
}

function layout({ title, desc, path: p, body, type = 'website', jsonld, image }) {
  const full = title === cfg.name ? `${cfg.name} — ${cfg.tagline}` : `${title} | ${cfg.name}`;
  const d = desc || cfg.description;
  const noindex = p === '/404.html';
  const cats = cfg.categories;
  const canonical = SITE ? `<link rel="canonical" href="${esc(abs(p))}">` : '';
  const ogUrl = SITE ? `<meta property="og:url" content="${esc(abs(p))}">` : '';
  const metaImage = image ? (/^https?:\/\//i.test(image) ? image : abs(image.startsWith('/') ? image : `/${image}`)) : '';
  const soc = cfg.social || {};
  const socials = [['instagram', 'Instagram'], ['youtube', 'YouTube'], ['tiktok', 'TikTok']].filter(([k]) => soc[k]).map(([k, n]) => `<a href="${esc(soc[k])}" target="_blank" rel="noopener">${n}</a>`).join('');
  const waFloat = WA ? `<a class="wa-float" href="${esc(waLink(cfg.whatsappMessage + 'o blog'))}" target="_blank" rel="noopener" aria-label="Falar no WhatsApp">💬<span>WhatsApp</span></a>` : '';
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(d)}">
${noindex ? '<meta name="robots" content="noindex,follow">' : ''}
${canonical}
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${esc(cfg.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(d)}">
${ogUrl}
${metaImage ? `<meta property="og:image" content="${esc(metaImage)}">` : ''}
<meta name="twitter:card" content="${metaImage ? 'summary_large_image' : 'summary'}">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(d)}">
${metaImage ? `<meta name="twitter:image" content="${esc(metaImage)}">` : ''}
<meta name="theme-color" content="#0b0b14">
<link rel="icon" href="${u('/assets/favicon.svg')}" type="image/svg+xml">
${SITE ? `<link rel="alternate" type="application/rss+xml" title="${esc(cfg.name)}" href="${u('/feed.xml')}">` : ''}
<link rel="stylesheet" href="${u('/assets/style.css')}">
<script>try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
${jsonld && SITE ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ''}
</head>
<body data-base="${esc(BASE)}">
<a class="skip" href="#main">Pular para o conteúdo</a>
<header class="site-header">
  <div class="wrap header-in">
    <a class="logo" href="${u('/')}"><span class="logo-i">${cfg.logoEmoji}</span><span>${esc(cfg.name)}</span></a>
    <nav class="nav" id="nav" aria-label="Principal">
      ${cats.map((c) => `<a href="${u('/categoria/' + c.slug + '/')}">${c.emoji} ${esc(c.name)}</a>`).join('')}
    </nav>
    <form class="search" action="${u('/busca/')}" role="search"><input type="search" name="q" placeholder="Buscar…" aria-label="Buscar no blog"></form>
    <button class="icon-btn" id="theme" aria-label="Alternar tema">🌓</button>
    <button class="icon-btn burger" id="burger" aria-label="Abrir menu" aria-expanded="false">☰</button>
  </div>
</header>
<main id="main">
${body}
</main>
<footer class="site-footer">
  <div class="wrap foot-grid">
    <div>
      <a class="logo" href="${u('/')}"><span class="logo-i">${cfg.logoEmoji}</span><span>${esc(cfg.name)}</span></a>
      <p class="muted">${esc(cfg.description)}</p>
      <div class="socials">${socials}</div>
    </div>
    <div><h4>Categorias</h4>${cats.map((c) => `<a href="${u('/categoria/' + c.slug + '/')}">${esc(c.name)}</a>`).join('')}</div>
    <div><h4>Blog</h4><a href="${u('/artigos/')}">Todos os artigos</a><a href="${u('/sobre/')}">Sobre</a><a href="${u('/contato/')}">Contato</a><a href="${u('/privacidade/')}">Privacidade</a><a href="${u('/afiliados/')}">Afiliados</a>${SITE ? `<a href="${u('/feed.xml')}">RSS</a>` : ''}</div>
  </div>
  <div class="wrap fine">Alguns links deste site são de afiliados: se você comprar por eles, podemos receber uma comissão, sem custo extra para você. Preços e disponibilidade podem mudar.<br>© ${new Date().getFullYear()} ${esc(cfg.name)}</div>
</footer>
${waFloat}
<script src="${u('/assets/app.js')}" defer></script>
</body>
</html>`;
}

function pager(page, pages, baseUrl) {
  if (pages <= 1) return '';
  const href = (n) => u(n === 1 ? baseUrl : `${baseUrl}pagina/${n}/`);
  let h = '<nav class="pager" aria-label="Paginação">';
  if (page > 1) h += `<a href="${href(page - 1)}">← Mais recentes</a>`;
  h += `<span>Página ${page} de ${pages}</span>`;
  if (page < pages) h += `<a href="${href(page + 1)}">Mais antigos →</a>`;
  return h + '</nav>';
}
function listPages(posts, baseUrl, title, intro, extraTop = '') {
  const per = cfg.postsPerPage || 12;
  const pages = Math.max(1, Math.ceil(posts.length / per));
  for (let n = 1; n <= pages; n++) {
    const slice = posts.slice((n - 1) * per, n * per);
    const body = `<div class="wrap section"><header class="page-head"><h1>${title}</h1>${intro ? `<p class="muted">${intro}</p>` : ''}</header>${extraTop}${slice.length ? `<div class="grid">${slice.map((p) => card(p)).join('')}</div>` : '<p class="muted">Ainda não há artigos aqui. Volte em breve!</p>'}${pager(n, pages, baseUrl)}</div>`;
    const rel = n === 1 ? baseUrl : `${baseUrl}pagina/${n}/`;
    write(rel + 'index.html', layout({ title: n === 1 ? title.replace(/<[^>]+>/g, '') : `${title.replace(/<[^>]+>/g, '')} — página ${n}`, desc: intro, path: rel, body }));
  }
}

// ---------- construir ----------
function build() {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });
  fs.cpSync(path.join(ROOT, 'assets'), path.join(DIST, 'assets'), { recursive: true });
  write('.nojekyll', '');

  const posts = loadPosts();
  const pages = loadPages();

  // Home
  const featured = posts.find((p) => p.featured) || posts[0];
  const rest = posts.filter((p) => p !== featured);
  const latest = rest.slice(0, 9);
  const deals = posts.flatMap((p) => p.products.map((pr) => ({ pr, p }))).slice(0, 4);
  const home = `
<section class="hero"><div class="wrap hero-in">
  <p class="eyebrow">${cfg.logoEmoji} ${esc(cfg.name)}</p>
  <h1>${esc(cfg.tagline)}</h1>
  <p class="lead">${esc(cfg.description)}</p>
  <form class="hero-search" action="${u('/busca/')}" role="search"><input type="search" name="q" placeholder="Busque por celular, headset, PC gamer…" aria-label="Buscar"><button class="btn btn-primary">Buscar</button></form>
  <div class="chips">${cfg.categories.map((c) => `<a class="chip" style="--h:${c.hue}" href="${u('/categoria/' + c.slug + '/')}">${c.emoji} ${esc(c.name)}</a>`).join('')}</div>
</div></section>
<div class="wrap section">
  ${featured ? `<h2 class="sec-title">Em destaque</h2>${card(featured, true)}` : '<p class="muted">Nenhum artigo publicado ainda.</p>'}
  ${latest.length ? `<h2 class="sec-title">Últimos artigos</h2><div class="grid">${latest.map((p) => card(p)).join('')}</div><p class="center"><a class="btn btn-ghost" href="${u('/artigos/')}">Ver todos os artigos →</a></p>` : ''}
  ${deals.length ? `<h2 class="sec-title">🔥 Achados e ofertas</h2><div class="products">${deals.map(({ pr, p }) => productCard(pr, p.title)).join('')}</div>` : ''}
  ${waBanner(cfg.whatsappMessage + 'o blog')}
</div>`;
  write('index.html', layout({
    title: cfg.name, path: '/', body: home,
    jsonld: { '@context': 'https://schema.org', '@type': 'WebSite', name: cfg.name, url: abs('/'), description: cfg.description },
  }));

  // Artigos (arquivo paginado)
  listPages(posts, '/artigos/', 'Todos os artigos', 'Tudo o que já publicamos, do mais novo ao mais antigo.');

  // Categorias
  for (const c of cfg.categories) {
    listPages(posts.filter((p) => p.cat.slug === c.slug), `/categoria/${c.slug}/`, `${c.emoji} ${esc(c.name)}`, c.desc);
  }

  // Posts
  posts.forEach((p) => {
    const related = posts.filter((x) => x !== p && x.cat.slug === p.cat.slug).concat(posts.filter((x) => x !== p && x.cat.slug !== p.cat.slug)).slice(0, 3);
    const shareUrl = encodeURIComponent(abs(p.url));
    const shareTxt = encodeURIComponent(p.title);
    const ask = waLink(`${cfg.whatsappMessage}${p.title}`);
    const body = `
<div class="wrap post-wrap">
  <article class="post">
    <header class="post-head">
      <a class="chip" style="--h:${p.cat.hue}" href="${u('/categoria/' + p.cat.slug + '/')}">${p.cat.emoji} ${esc(p.cat.name)}</a>
      <h1>${esc(p.title)}</h1>
      <p class="lead">${esc(p.excerpt)}</p>
      <div class="meta">Por ${esc(p.author || cfg.author)} · ${fmtDate(p.date)} · ${p.minutes} min de leitura</div>
    </header>
    <div class="post-cover">${cover(p)}</div>
    ${p.products.length ? `<aside class="disclosure">💡 Este artigo contém links de afiliados. Veja nossa <a href="${u('/afiliados/')}">política</a>.</aside>` : ''}
    <div class="prose">${p.html}</div>
    ${p.products.length ? `<section class="prod-box"><h2>🛒 Produtos citados neste artigo</h2><div class="products">${p.products.map((pr) => productCard(pr, p.title)).join('')}</div></section>` : ''}
    <div class="share"><strong>Compartilhe:</strong>
      <a href="https://wa.me/?text=${shareTxt}%20${shareUrl}" target="_blank" rel="noopener">WhatsApp</a>
      <a href="https://twitter.com/intent/tweet?text=${shareTxt}&url=${shareUrl}" target="_blank" rel="noopener">X</a>
      <a href="https://www.facebook.com/sharer/sharer.php?u=${shareUrl}" target="_blank" rel="noopener">Facebook</a>
      <button type="button" data-copy="${esc(abs(p.url))}">Copiar link</button>
    </div>
    ${ask ? `<section class="wa-banner small"><div><h3>Ficou com dúvida sobre este assunto?</h3><p>Fale com a gente no WhatsApp.</p></div><a class="btn btn-wa" href="${esc(ask)}" target="_blank" rel="noopener">💬 Chamar no WhatsApp</a></section>` : ''}
  </article>
  ${related.length ? `<section class="related"><h2 class="sec-title">Leia também</h2><div class="grid">${related.map((x) => card(x)).join('')}</div></section>` : ''}
</div>`;
    write(`${p.slug}/index.html`, layout({
      title: p.title, desc: p.excerpt, path: p.url, body, type: 'article', image: p.image,
      jsonld: { '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: p.excerpt, datePublished: p.date, author: { '@type': 'Person', name: p.author || cfg.author }, publisher: { '@type': 'Organization', name: cfg.name }, mainEntityOfPage: abs(p.url) },
    }));
  });

  // Páginas institucionais
  pages.forEach((pg) => {
    write(`${pg.slug}/index.html`, layout({ title: pg.title, desc: pg.desc, path: `/${pg.slug}/`, body: `<div class="wrap post-wrap"><article class="post"><header class="post-head"><h1>${esc(pg.title)}</h1></header><div class="prose">${pg.html}</div></article></div>` }));
  });

  // Busca
  write('busca/index.html', layout({ title: 'Buscar', path: '/busca/', body: `<div class="wrap section"><header class="page-head"><h1>Buscar</h1></header><form class="hero-search" action="${u('/busca/')}" role="search"><input id="q" type="search" name="q" placeholder="Digite sua busca…" aria-label="Buscar" autofocus><button class="btn btn-primary">Buscar</button></form><p id="count" class="muted"></p><div id="results" class="grid"></div></div>` }));
  write('search.json', JSON.stringify(posts.map((p) => ({ t: p.title, u: u(p.url), e: p.excerpt, c: p.cat.name, ce: p.cat.emoji, h: p.cat.hue, d: fmtDate(p.date), tags: p.tags }))));

  // 404
  write('404.html', layout({ title: 'Página não encontrada', path: '/404.html', body: `<div class="wrap section center"><h1>404 — página não encontrada</h1><p class="muted">O endereço não existe ou o artigo foi movido.</p><p><a class="btn btn-primary" href="${u('/')}">Voltar ao início</a></p></div>` }));

  // RSS, sitemap, robots
  const urls = ['/', '/artigos/', ...cfg.categories.map((c) => `/categoria/${c.slug}/`), ...pages.map((x) => `/${x.slug}/`), ...posts.map((p) => p.url)];
  if (SITE) {
    write('feed.xml', `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(cfg.name)}</title><link>${abs('/')}</link><description>${esc(cfg.description)}</description><language>pt-BR</language>${posts.slice(0, 30).map((p) => `<item><title>${esc(p.title)}</title><link>${abs(p.url)}</link><guid>${abs(p.url)}</guid><pubDate>${new Date(p.date + 'T12:00:00Z').toUTCString()}</pubDate><description>${esc(p.excerpt)}</description></item>`).join('')}</channel></rss>`);
    write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((x) => `<url><loc>${abs(x)}</loc></url>`).join('')}</urlset>`);
    write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${abs('/sitemap.xml')}\n`);
  } else {
    write('robots.txt', 'User-agent: *\nDisallow: /\n');
  }

  const routes = [];
  function collectRoutes(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        collectRoutes(file);
      } else if (entry.isFile() && entry.name.endsWith('.html')) {
        const relative = path.relative(DIST, file).split(path.sep).join('/');
        if (relative === '404.html') continue;
        const route = relative === 'index.html' ? '/' : `/${relative.replace(/index\.html$/, '')}`;
        const html = fs.readFileSync(file, 'utf8');
        const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || undefined;
        routes.push(title ? { path: route, title } : { path: route });
      }
    }
  }
  collectRoutes(DIST);
  routes.sort((a, b) => a.path.localeCompare(b.path));
  write('manus-routes.json', JSON.stringify({ routes }));

  console.log(`✔ ${posts.length} artigo(s), ${pages.length} página(s) → dist/`);
  if (!WA) console.log('ℹ whatsapp vazio em site.config.json: botões de WhatsApp ocultos.');
  if (SITE.includes('SEU-USUARIO')) console.log('ℹ siteUrl ainda é o padrão (o deploy no GitHub define o endereço automaticamente).');
}
build();
