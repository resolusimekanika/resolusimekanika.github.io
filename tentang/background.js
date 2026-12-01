'use strict';

(async () => {
  const image = document.getElementById('about-background-animation');
  if (!image || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const endpoints = [
    'https://api.are.na/v2/blocks/52417865',
    'https://api.are.na/v3/blocks/52417865'
  ];
  function urlOf(value) {
    return typeof value === 'string' ? value : value?.url || value?.src;
  }
  function load(url) {
    return new Promise((resolve, reject) => {
      image.onload = () => { image.hidden = false; resolve(); };
      image.onerror = () => { image.hidden = true; reject(new Error('Image unavailable')); };
      image.src = url;
    });
  }
  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, { headers: { Accept: 'application/json' } });
      if (!response.ok) continue;
      const data = await response.json();
      const block = data.data || data;
      const candidates = [
        urlOf(block.image?.original),
        urlOf(block.image?.src),
        urlOf(block.attachment?.url),
        urlOf(block.attachment?.src)
      ].filter(Boolean);
      for (const url of [...new Set(candidates)]) {
        if (!/^https:\/\//i.test(url)) continue;
        try { await load(url); return; } catch (_) { /* try the next original asset */ }
      }
    } catch (_) { /* keep the solid archive-paper background */ }
  }
})();
