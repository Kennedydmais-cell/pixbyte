#!/usr/bin/env node
// Cria um rascunho de artigo. Uso: node new-post.js "Título do artigo" [categoria]
const fs = require('fs');
const path = require('path');

const title = process.argv[2];
const category = process.argv[3] || 'noticias';
if (!title) {
  console.log('Uso: node new-post.js "Título do artigo" [noticias|smartphones|games|pc-hardware|acessorios|ofertas]');
  process.exit(1);
}
const slug = title.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const date = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const file = path.join(__dirname, 'content/posts', `${date}-${slug}.md`);
if (fs.existsSync(file)) { console.log('Já existe:', file); process.exit(1); }

fs.writeFileSync(file, `---
title: "${title}"
date: ${date}
category: ${category}
excerpt: Resumo de 1 ou 2 frases que aparece nos cards e no Google.
tags: [tecnologia]
featured: false
draft: true
products:
  - name: Nome do produto
    description: Para quem é e o principal benefício.
    price: A partir de R$ 00,00
    badge: Custo-benefício
    link: https://SEU-LINK-DE-AFILIADO
---

Escreva aqui a introdução do artigo.

## Primeiro tópico

Texto do artigo. Use **negrito**, listas e [links](https://exemplo.com).

## Conclusão

Feche com a recomendação e um convite para o leitor chamar no WhatsApp.
`);
console.log('Criado:', file);
console.log('Quando terminar, troque "draft: true" por "draft: false" para publicar.');
