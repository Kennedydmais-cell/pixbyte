# Pixel & Byte — blog de tecnologia, games e ofertas

Blog estático, rápido e sem banco de dados. A versão pública atual está em [pixbyte-k5d8qfw6.manus.space](https://pixbyte-k5d8qfw6.manus.space). O workflow `.github/workflows/deploy.yml` está preparado para GitHub Pages e publicará por push depois que a conexão do repositório e o Pages forem ativados.

**Endereço público atual:** https://pixbyte-k5d8qfw6.manus.space

## 1. Personalize (2 minutos)

Edite `site.config.json`:

- `name`, `tagline`, `description`: nome e frases do blog
- `whatsapp`: seu número com DDI e DDD, só números (ex.: `5562999999999`). Isso ativa o botão flutuante, os banners e os botões "Pedir no WhatsApp" nos produtos. Enquanto estiver vazio, esses botões ficam ocultos.
- `social`: links do Instagram, YouTube e TikTok (opcional)

## 2. Publicar no GitHub Pages (após conectar o repositório)

1. Conclua a conexão deste projeto a um repositório GitHub pelo fluxo de autorização da plataforma.
2. No GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions** (se disponível para a visibilidade e a conta do repositório).
3. Depois de ativado, o workflow `.github/workflows/deploy.yml` gera e publica o site a cada push. O endereço aparece na aba **Actions**.

## 3. Publicar artigos todo dia

Crie um arquivo em `content/posts/` (ou rode `node new-post.js "Título" games`):

```
---
title: "Título do artigo"
date: 2026-10-20
category: games          # noticias, smartphones, games, pc-hardware, acessorios, ofertas
excerpt: Resumo curto para os cards e para o Google.
tags: [headset, gamer]
featured: false          # true = aparece em destaque na home
draft: false             # true = não publica
image: https://...       # opcional; sem imagem, o blog gera uma capa colorida
products:                # opcional: caixa de produtos com botão de compra
  - name: Nome do produto
    description: Para quem é e o benefício principal.
    price: A partir de R$ 99
    badge: Custo-benefício
    link: https://SEU-LINK-DE-AFILIADO
---

Texto do artigo em Markdown...
```

**Agendamento:** artigos com data futura só entram no ar quando a data chegar. O site é reconstruído automaticamente todo dia às 06:00 (Brasília), então você pode escrever vários de uma vez e agendar.

## 4. Vender mais

- Coloque seus **links de afiliado** no campo `link` de cada produto.
- Produtos sem `link` mostram o botão **Pedir no WhatsApp**, com mensagem pronta citando o produto.
- Compartilhe cada artigo no WhatsApp e nas redes. O botão de compartilhar já está em todos os posts.
- Mantenha o aviso de afiliados (já incluído) e peça a política de cada programa de afiliados.

## Testar no seu computador

Precisa só do Node.js 18+:

```
npm run build      # gera a pasta dist/
npm run preview    # abre em http://localhost:3000
```

## Estrutura

```
site.config.json       configurações do blog
content/posts/*.md     artigos
content/pages/*.md     páginas (sobre, afiliados)
assets/                CSS, JS e ícone
build.js               gerador do site
new-post.js            cria rascunhos
.github/workflows/     publicação automática
```

Os 6 artigos que acompanham o projeto são **exemplos** (têm a tag `exemplo`). Substitua pelos seus.
