(() => {
  'use strict';

  const STORAGE_KEY = 'gpg-progress-v1';
  const TOTAL = 10;
  const CIRC = 2 * Math.PI * 13; // ring radius 13

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const steps = $$('.step');
  const toggles = $$('.done-toggle input[data-done]');
  const routeLinks = $$('.route-link');
  const ringBar = $('#ringBar');
  const ringText = $('#ringText');
  const progressLabel = $('#progressLabel');
  const progressChip = $('#progressChip');
  const sidePct = $('#sidePct');
  const sideBar = $('#sideBar');
  const resetBtn = $('#resetProgress');
  const toast = $('#toast');
  const toastText = $('#toastText');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- state ---------- */
  let done = new Set();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return new Set();
      return new Set(parsed.map(String).filter(n => /^\d+$/.test(n) && +n >= 1 && +n <= TOTAL));
    } catch (e) {
      return new Set();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(done)));
    } catch (e) {
      /* localStorage may be unavailable — progress just won't persist */
    }
  }

  function renderProgress() {
    const count = done.size;
    const complete = count === TOTAL;

    steps.forEach(step => {
      const n = step.dataset.step;
      step.classList.toggle('done', done.has(n));
    });

    toggles.forEach(input => {
      input.checked = done.has(input.dataset.done);
    });

    routeLinks.forEach(link => {
      link.classList.toggle('done', done.has(link.dataset.route));
    });

    if (ringBar) {
      ringBar.style.strokeDashoffset = String(CIRC * (1 - count / TOTAL));
    }
    if (ringText) ringText.textContent = count + '/' + TOTAL;
    if (progressLabel) progressLabel.textContent = complete ? 'Маршрут пройден!' : 'Пройдено ' + count + ' из ' + TOTAL;
    if (progressChip) {
      progressChip.classList.toggle('complete', complete);
      progressChip.setAttribute('aria-label', complete ? 'Все 10 шагов пройдены' : 'Пройдено шагов: ' + count + ' из ' + TOTAL);
    }
    if (sidePct) sidePct.textContent = Math.round((count / TOTAL) * 100) + '%';
    if (sideBar) {
      sideBar.classList.toggle('complete', complete);
      const fill = sideBar.firstElementChild;
      if (fill) fill.style.width = Math.round((count / TOTAL) * 100) + '%';
    }
    if (resetBtn) resetBtn.classList.toggle('show', count > 0);
  }

  /* ---------- celebration ---------- */
  let toastTimer = null;

  function showToast(message) {
    if (!toast) return;
    toastText.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 4600);
  }

  function launchConfetti() {
    if (reduceMotion) return;
    const colors = ['#1d5cff', '#ffd43b', '#ff6b57', '#0f8a4b', '#8b5cf6', '#ff8fb3', '#2bb7ff'];
    const count = Math.min(90, Math.max(40, Math.round(window.innerWidth / 14)));
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const piece = document.createElement('i');
      piece.className = 'confetti';
      const size = 6 + Math.random() * 8;
      piece.style.left = Math.random() * 100 + 'vw';
      piece.style.width = size + 'px';
      piece.style.height = (size * (0.6 + Math.random() * 0.9)) + 'px';
      piece.style.background = colors[Math.floor(Math.random() * colors.length)];
      if (Math.random() > 0.6) piece.style.borderRadius = '50%';
      piece.style.setProperty('--dx', (Math.random() * 240 - 120) + 'px');
      piece.style.setProperty('--rot', (Math.random() * 1080 - 360) + 'deg');
      piece.style.setProperty('--dur', (2.2 + Math.random() * 1.3) + 's');
      piece.style.animationDelay = (Math.random() * 0.35) + 's';
      frag.appendChild(piece);
      setTimeout(() => piece.remove(), 4200);
    }
    document.body.appendChild(frag);
  }

  function celebrate() {
    showToast('Маршрут пройден! Твой сайт в интернете 🎉');
    launchConfetti();
  }

  /* ---------- events: progress ---------- */
  toggles.forEach(input => {
    input.addEventListener('change', () => {
      const n = input.dataset.done;
      const wasComplete = done.size === TOTAL;
      if (input.checked) done.add(n);
      else done.delete(n);
      saveState();
      renderProgress();
      if (!wasComplete && done.size === TOTAL) celebrate();
    });
  });

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (!done.size) return;
      const ok = window.confirm('Сбросить прогресс по всем шагам? Отметки «Шаг готов» исчезнут.');
      if (!ok) return;
      done = new Set();
      saveState();
      renderProgress();
      showToast('Прогресс сброшен. Можно начать заново!');
    });
  }

  /* ---------- active step in sidebar ---------- */
  function setActiveRoute(id) {
    routeLinks.forEach(link => {
      const active = link.dataset.route === id;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
    });
  }

  if ('IntersectionObserver' in window) {
    const visible = new Map();
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) visible.set(entry.target.dataset.step, entry.boundingClientRect.top);
        else visible.delete(entry.target.dataset.step);
      });
      if (!visible.size) return;
      const topStep = Array.from(visible.entries()).sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]))[0][0];
      setActiveRoute(topStep);
    }, { rootMargin: '-18% 0px -68% 0px', threshold: 0 });
    steps.forEach(step => observer.observe(step));
  }
  setActiveRoute('1');

  /* ---------- lightbox ---------- */
  const lightbox = $('#lightbox');
  const lbImg = $('#lbImg');
  const lbCap = $('#lbCap');
  const lbClose = $('#lbClose');

  function openLightbox(btn) {
    if (!lightbox || typeof lightbox.showModal !== 'function') return;
    const img = $('img', btn);
    if (!img) return;
    lbImg.src = btn.dataset.full || img.currentSrc || img.src;
    lbImg.alt = img.alt || '';
    lbCap.textContent = btn.dataset.caption || '';
    if (!lightbox.open) lightbox.showModal();
    document.documentElement.style.overflow = 'hidden';
  }

  function closeLightbox() {
    if (!lightbox || !lightbox.open) return;
    lightbox.close();
  }

  $$('.shot-btn').forEach(btn => {
    btn.addEventListener('click', () => openLightbox(btn));
  });

  if (lightbox) {
    lightbox.addEventListener('close', () => {
      document.documentElement.style.overflow = '';
      lbImg.src = '';
    });
    lightbox.addEventListener('click', event => {
      if (event.target === lightbox) closeLightbox();
    });
    if (lbClose) lbClose.addEventListener('click', closeLightbox);
  }

  /* ---------- init ---------- */
  done = loadState();
  renderProgress();
})();
