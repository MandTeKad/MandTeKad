/* Catalog filtering, honest cached stats, and accessible image viewer. */
(() => {
  const cards = [...document.querySelectorAll('[data-work]')];
  const groups = [...document.querySelectorAll('[data-group]')];
  const buttons = [...document.querySelectorAll('[data-filter]')];
  const search = document.getElementById('story-search');
  const fandom = document.getElementById('story-fandom');
  const count = document.getElementById('catalog-count');
  let filter = 'all';
  function applyFilters() {
    const term = search.value.trim().toLocaleLowerCase();
    let shown = 0;
    cards.forEach(card => {
      const visible = (filter === 'all' || card.dataset.kind === filter) &&
        (!fandom.value || card.dataset.fandom === fandom.value) &&
        (!term || card.textContent.toLocaleLowerCase().includes(term));
      card.hidden = !visible;
      if (visible) shown++;
    });
    groups.forEach(group => group.hidden = !group.querySelector('[data-work]:not([hidden])'));
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === filter)));
    count.textContent = shown + ' of ' + cards.length + ' stories & projects';
    document.getElementById('no-results').hidden = shown > 0;
  }
  buttons.forEach(button => button.addEventListener('click', () => {
    filter = button.dataset.filter; applyFilters();
  }));
  search.addEventListener('input', applyFilters);
  fandom.addEventListener('change', applyFilters);
  document.getElementById('reset-filters').addEventListener('click', () => {
    filter = 'all'; search.value = ''; fandom.value = ''; applyFilters(); search.focus();
  });
  document.querySelector('.catalog-controls').hidden = false;

  const artFilter = document.getElementById('art-filter-select');
  const artCollections = [...document.querySelectorAll('[data-art-collection]')];
  if (artFilter) {
    const updateArt = () => {
      let shown = 0, active = 0;
      artCollections.forEach(collection => {
        collection.hidden = !!artFilter.value && artFilter.value !== collection.dataset.artCollection;
        if (!collection.hidden) { active++; shown += collection.querySelectorAll('[data-gallery]').length; }
      });
      document.getElementById('art-count').textContent = shown + (shown === 1 ? ' piece' : ' pieces') + ' · ' + active + (active === 1 ? ' collection' : ' collections');
    };
    artFilter.addEventListener('change', updateArt);
    document.querySelector('.art-filter').hidden = false;
    document.querySelectorAll('[data-gallery-jump]').forEach(link => link.addEventListener('click', () => {
      artFilter.value = link.dataset.galleryJump;
      updateArt();
    }));
    const initial = location.hash.match(/^#art-(.+)$/);
    if (initial && artCollections.some(c => c.dataset.artCollection === initial[1])) {
      artFilter.value = initial[1]; updateArt();
    }
  }
  const dialog = document.getElementById('gallery-dialog');
  const full = document.getElementById('gallery-full');
  let previousFocus;
  if (typeof dialog.showModal === 'function') {
    document.querySelectorAll('[data-gallery]').forEach(link => link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      previousFocus = link;
      full.src = link.href;
      full.alt = link.querySelector('img').alt;
      document.getElementById('gallery-caption').textContent = link.dataset.caption;
      dialog.showModal();
      document.getElementById('gallery-close').focus();
    }));
    document.getElementById('gallery-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => previousFocus?.focus());
  }

  const fmt = n => n.toLocaleString('en-US');
  const valid = s => s && Number.isSafeInteger(s.chapters) && s.chapters > 0 &&
    Number.isSafeInteger(s.words) && s.words > 0 && /^\d{4}-\d{2}-\d{2}$/.test(s.verified_at || '');
  fetch('stats.json', {cache: 'no-store'}).then(r => {
    if (!r.ok) throw Error('Snapshot not available');
    return r.json();
  }).then(data => {
    if (data.schema_version !== 2) return;
    const published = cards.filter(card => card.dataset.key);
    let total = 0, complete = true;
    published.forEach(card => {
      const s = data.stories?.[card.dataset.key];
      if (!valid(s)) { complete = false; return; }
      card.querySelector('[data-chapters]').textContent = fmt(s.chapters) + (s.chapters === 1 ? ' chapter' : ' chapters');
      card.querySelector('[data-words]').textContent = (s.words_approx ? '≈' : '') + fmt(s.words) + ' words';
      card.querySelector('[data-date]').textContent = ' · ' + s.verified_at;
      const source = card.querySelector('[data-source]');
      if (s.source && /^https:\/\/(www\.|m\.)?fanfiction\.net\/|^https:\/\/forums\.spacebattles\.com\//.test(s.source_url || '')) {
        source.textContent = s.source + ' snapshot'; source.href = s.source_url;
      }
      total += s.words;
    });
    if (complete) document.getElementById('public-words').textContent = '≈' + Math.round(total / 1000) + 'K';
    document.getElementById('stats-note').textContent =
      'Counts are last available public platform snapshots; individual source dates appear on each card. Indexed listings can lag behind newer chapters.';
  }).catch(() => { /* Server-rendered snapshots remain usable if refresh fails. */ });
})();
