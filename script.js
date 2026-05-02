/* =========================================
   CINEMAX — Cinema, curated.
   v3 — fetch HEAD (100x más rápido y confiable)
   ========================================= */

(() => {
  'use strict';

  // ============================================
  // CONFIGURACIÓN
  // ============================================
  const CONFIG = {
    // 🔗 Cambia esta URL por tu página de Facebook
    FACEBOOK_URL: 'https://www.facebook.com/',

    IMAGE_FOLDER: 'imagenes',
    VIDEO_FOLDER: 'videos',
    IMAGE_PREFIX: 'imagen',
    VIDEO_PREFIX: 'video',

    // GitHub Pages es case-sensitive: solo extensiones en minúscula
    IMAGE_EXTENSIONS: ['jpg', 'jpeg', 'png', 'webp', 'avif'],
    VIDEO_EXTENSIONS: ['mp4', 'webm', 'mov', 'm4v'],

    MAX_DETECT: 80,
    GAP_TOLERANCE: 2,

    PREVIEW_DURATION_MS: 5000,
    PREVIEW_DELAY_MS: 280,

    LOADER_MIN_TIME_MS: 1100,
    DEBUG: true,

    ROW_CATEGORIES: [
      { num: '01.', title: 'En escena',          desc: 'destacados' },
      { num: '02.', title: 'Recién estrenados',  desc: 'novedades'  },
      { num: '03.', title: 'Atemporales',        desc: 'esenciales' },
      { num: '04.', title: 'Después del telón',  desc: 'detrás de cámaras' },
    ],

    META_TAGS: ['HD', '4K', 'EXCLUSIVO', 'NUEVO', 'EXTENDIDO', 'DIRECTOR', 'OFICIAL'],
    META_GENRES: ['Drama', 'Cine', 'Visual', 'Edición', 'Retrato', 'Locación', 'Estudio'],
  };

  document.getElementById('followFb').href = CONFIG.FACEBOOK_URL;

  const log = (...args) => CONFIG.DEBUG && console.log('%c[CINEMAX]', 'color:#e31b3d;font-weight:bold;', ...args);

  // ============================================
  // DIAGNÓSTICO
  // ============================================
  function runDiagnostic() {
    console.log('%c CINEMAX v3 ', 'background:#e31b3d;color:#fff;padding:4px 10px;font-weight:bold;border-radius:3px;', 'inicializando…');
    log('Protocolo:', location.protocol);
    log('URL base:', location.href);
    return location.protocol !== 'file:';
  }

  // ============================================
  // DETECCIÓN VÍA fetch HEAD
  //   → No descarga el archivo, solo verifica si existe
  //   → 100x más rápido que Image()/Video()
  //   → Códigos HTTP precisos (200/404)
  // ============================================
  async function fileExists(url) {
    try {
      const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      return res.ok; // true para 2xx, false para 4xx/5xx
    } catch (err) {
      // Network error / CORS / file:// → false
      return false;
    }
  }

  /** Prueba todas las extensiones EN PARALELO para un mismo número */
  async function findAssetParallel(folder, prefix, n, extensions) {
    const checks = await Promise.all(
      extensions.map(async (ext) => {
        const url = `${folder}/${prefix}${n}.${ext}`;
        return (await fileExists(url)) ? url : null;
      })
    );
    // Devuelve la primera coincidencia (en orden de extensions)
    return checks.find((r) => r !== null) || null;
  }

  /** Detección secuencial con tolerancia a huecos */
  async function detectAssets(folder, prefix, extensions, label) {
    const found = [];
    let consecutiveMisses = 0;
    log(`Buscando ${label} en "${folder}/"…`);

    for (let i = 1; i <= CONFIG.MAX_DETECT; i++) {
      const url = await findAssetParallel(folder, prefix, i, extensions);
      if (url) {
        found.push({ index: i, url });
        log(`  ✓ ${url}`);
        consecutiveMisses = 0;
      } else {
        consecutiveMisses++;
        if (found.length > 0 && consecutiveMisses >= CONFIG.GAP_TOLERANCE) {
          log(`  ↳ ${consecutiveMisses} huecos consecutivos — detención.`);
          break;
        }
        if (found.length === 0 && consecutiveMisses >= 3) {
          log(`  ↳ No se encontró ningún ${prefix}1..${prefix}3 — detención.`);
          break;
        }
      }
    }
    log(`Total ${label}: ${found.length}`);
    return found;
  }

  // ============================================
  // UTILIDADES
  // ============================================
  const $ = (sel, ctx = document) => ctx.querySelector(sel);

  function shuffle(arr, seed = 1) {
    const a = [...arr];
    let s = seed;
    const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const pad = (n) => String(n).padStart(2, '0');

  function formatTime(seconds) {
    if (!isFinite(seconds) || seconds < 0) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  const pickFrom = (arr, idx) => arr[idx % arr.length];

  // ============================================
  // CUSTOM CURSOR
  // ============================================
  function initCursor() {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const cursor = $('#cursor');
    let tx = 0, ty = 0, x = 0, y = 0;

    document.addEventListener('mousemove', (e) => { tx = e.clientX; ty = e.clientY; });

    function tick() {
      x += (tx - x) * 0.18;
      y += (ty - y) * 0.18;
      cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      requestAnimationFrame(tick);
    }
    tick();

    const hoverSelectors = 'a, button, .card, .reel-card, [data-cursor]';
    document.addEventListener('mouseover', (e) => {
      if (e.target.closest(hoverSelectors)) cursor.classList.add('is-hover');
    });
    document.addEventListener('mouseout', (e) => {
      if (e.target.closest(hoverSelectors)) cursor.classList.remove('is-hover');
    });
  }

  // ============================================
  // SCROLL PROGRESS + NAV
  // ============================================
  function initScrollFx() {
    const progress = $('#scrollProgress');
    const nav = $('#nav');

    function update() {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      const scrolled = window.scrollY;
      const pct = h > 0 ? (scrolled / h) * 100 : 0;
      progress.style.width = pct + '%';
      nav.classList.toggle('is-scrolled', scrolled > 60);
    }
    update();
    window.addEventListener('scroll', update, { passive: true });
  }

  // ============================================
  // RENDER: CARDS DE IMAGEN (4 FILAS)
  // ============================================
  function renderRows(images) {
    const container = $('#rowsContainer');
    container.innerHTML = '';

    if (!images.length) {
      $('#cartelera').style.display = 'none';
      return;
    }

    CONFIG.ROW_CATEGORIES.forEach((cat, rowIdx) => {
      const rowImages = shuffle(images, (rowIdx + 1) * 7);

      const row = document.createElement('div');
      row.className = 'row';
      row.innerHTML = `
        <div class="row__head">
          <div class="row__heading">
            <span class="row__num">${cat.num}</span>
            <h3 class="row__title">${cat.title}</h3>
          </div>
          <span class="row__count">${pad(rowImages.length)} ${cat.desc}</span>
        </div>
        <div class="row__viewport">
          <button class="row__nav row__nav--prev" type="button" aria-label="Anterior">
            <svg viewBox="0 0 24 24" width="20" height="20"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <div class="row__track" data-row="${rowIdx}"></div>
          <button class="row__nav row__nav--next" type="button" aria-label="Siguiente">
            <svg viewBox="0 0 24 24" width="20" height="20"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
        </div>
      `;

      const track = row.querySelector('.row__track');

      rowImages.forEach((img, i) => {
        const card = document.createElement('button');
        card.className = 'card';
        card.type = 'button';
        const globalIdx = images.findIndex((im) => im.url === img.url);
        card.dataset.index = globalIdx;

        const tag = pickFrom(CONFIG.META_TAGS, i + rowIdx * 3);
        const genre = pickFrom(CONFIG.META_GENRES, i + rowIdx * 2);
        const year = 2024 + ((i + rowIdx) % 3);

        card.innerHTML = `
          <span class="card__num">${pad(i + 1)}</span>
          <img class="card__img" src="${img.url}" alt="${cat.title} ${i + 1}" loading="lazy" />
          <div class="card__overlay">
            <div class="card__meta">
              <span class="card__meta-tag">${tag}</span>
              <span>${genre}</span>
              <span>·</span>
              <span>${year}</span>
            </div>
            <div class="card__title">${cat.title} № ${pad(i + 1)}</div>
          </div>
        `;

        card.addEventListener('click', () => openLightbox(globalIdx));
        track.appendChild(card);
      });

      const prevBtn = row.querySelector('.row__nav--prev');
      const nextBtn = row.querySelector('.row__nav--next');

      function scrollByCards(dir) {
        const cardEl = track.querySelector('.card');
        if (!cardEl) return;
        const step = cardEl.offsetWidth + 16;
        track.scrollBy({ left: step * 3 * dir, behavior: 'smooth' });
      }

      prevBtn.addEventListener('click', () => scrollByCards(-1));
      nextBtn.addEventListener('click', () => scrollByCards(1));

      function updateNavState() {
        const { scrollLeft, scrollWidth, clientWidth } = track;
        prevBtn.classList.toggle('is-disabled', scrollLeft <= 4);
        nextBtn.classList.toggle('is-disabled', scrollLeft + clientWidth >= scrollWidth - 4);
      }
      track.addEventListener('scroll', updateNavState, { passive: true });
      window.addEventListener('resize', updateNavState);
      requestAnimationFrame(updateNavState);

      container.appendChild(row);
    });
  }

  // ============================================
  // RENDER: CINTA DE VIDEOS
  // ============================================
  function renderReel(videos) {
    const track = $('#reelTrack');
    track.innerHTML = '';

    if (!videos.length) {
      $('.section--cinta').style.display = 'none';
      return;
    }

    videos.forEach((vid, i) => {
      const card = document.createElement('article');
      card.className = 'reel-card';
      card.dataset.index = i;
      const tag = pickFrom(CONFIG.META_TAGS, i + 5);
      const genre = pickFrom(CONFIG.META_GENRES, i + 4);
      const duration = `0${(i % 5) + 2}:${pad((i * 17) % 60)}`;

      card.innerHTML = `
        <video class="reel-card__video" muted playsinline preload="metadata"></video>
        <video class="reel-card__poster" muted playsinline preload="metadata"></video>
        <div class="reel-card__hud">
          <div class="reel-card__top">
            <span class="reel-card__num">№ ${pad(i + 1)}</span>
            <span class="reel-card__live">Preview</span>
          </div>
          <div class="reel-card__bottom">
            <div class="reel-card__info">
              <h3 class="reel-card__title">${genre} cinemático</h3>
              <div class="reel-card__meta">
                <span>${tag}</span>
                <span class="reel-card__dot"></span>
                <span>${duration}</span>
                <span class="reel-card__dot"></span>
                <span>2026</span>
              </div>
            </div>
            <button class="reel-card__play" type="button" aria-label="Reproducir">
              <svg viewBox="0 0 24 24" width="22" height="22"><path d="M7 4l13 8-13 8V4z" fill="currentColor"/></svg>
            </button>
          </div>
        </div>
      `;

      const previewVideo = card.querySelector('.reel-card__video');
      const posterVideo  = card.querySelector('.reel-card__poster');

      posterVideo.src = vid.url;
      posterVideo.addEventListener('loadedmetadata', () => {
        try { posterVideo.currentTime = Math.min(1, (posterVideo.duration || 1) * 0.1); } catch (e) {}
      });

      previewVideo.src = vid.url;

      let previewTimer = null;
      let stopTimer = null;

      function startPreview() {
        clearTimeout(previewTimer);
        clearTimeout(stopTimer);
        previewTimer = setTimeout(() => {
          card.classList.add('is-previewing');
          previewVideo.currentTime = 0;
          previewVideo.play().catch(() => {});
          stopTimer = setTimeout(stopPreview, CONFIG.PREVIEW_DURATION_MS);
        }, CONFIG.PREVIEW_DELAY_MS);
      }
      function stopPreview() {
        clearTimeout(previewTimer);
        clearTimeout(stopTimer);
        card.classList.remove('is-previewing');
        previewVideo.pause();
        previewVideo.currentTime = 0;
      }

      card.addEventListener('mouseenter', startPreview);
      card.addEventListener('mouseleave', stopPreview);
      card.addEventListener('touchstart', () => {
        if (!card.classList.contains('is-previewing')) startPreview();
      }, { passive: true });

      const openPlayer = (e) => {
        e?.stopPropagation();
        stopPreview();
        openVideoPlayer(i);
      };
      card.querySelector('.reel-card__play').addEventListener('click', openPlayer);
      card.addEventListener('click', (e) => {
        if (e.target.closest('.reel-card__play')) return;
        openPlayer(e);
      });

      track.appendChild(card);
    });

    const reel = $('#reelContainer');
    const prev = reel.querySelector('.reel__nav--prev');
    const next = reel.querySelector('.reel__nav--next');

    function scrollReel(dir) {
      const card = track.querySelector('.reel-card');
      if (!card) return;
      const step = card.offsetWidth + 20;
      track.scrollBy({ left: step * dir, behavior: 'smooth' });
    }
    prev.addEventListener('click', () => scrollReel(-1));
    next.addEventListener('click', () => scrollReel(1));

    function updateReelNav() {
      const { scrollLeft, scrollWidth, clientWidth } = track;
      prev.classList.toggle('is-disabled', scrollLeft <= 4);
      next.classList.toggle('is-disabled', scrollLeft + clientWidth >= scrollWidth - 4);
    }
    track.addEventListener('scroll', updateReelNav, { passive: true });
    window.addEventListener('resize', updateReelNav);
    requestAnimationFrame(updateReelNav);
  }

  // ============================================
  // LIGHTBOX (IMAGEN)
  // ============================================
  let imagesData = [];
  let currentImageIdx = 0;

  function openLightbox(idx) {
    if (!imagesData.length) return;
    currentImageIdx = idx;
    updateLightbox();
    const lb = $('#imageLightbox');
    lb.classList.add('is-open');
    lb.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    const lb = $('#imageLightbox');
    lb.classList.remove('is-open');
    lb.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function updateLightbox() {
    const data = imagesData[currentImageIdx];
    if (!data) return;
    const img = $('#lightboxImg');
    img.style.opacity = '0';
    img.src = data.url;
    img.onload = () => { img.style.opacity = '1'; };
    $('#lightboxIndex').textContent = `${pad(currentImageIdx + 1)} / ${pad(imagesData.length)}`;
    $('#lightboxName').textContent = `Imagen ${pad(data.index)}`;
    $('#lightboxFb').href = CONFIG.FACEBOOK_URL;
  }

  function nextImage() {
    currentImageIdx = (currentImageIdx + 1) % imagesData.length;
    updateLightbox();
  }
  function prevImage() {
    currentImageIdx = (currentImageIdx - 1 + imagesData.length) % imagesData.length;
    updateLightbox();
  }

  function initLightbox() {
    $('#imageClose').addEventListener('click', closeLightbox);
    $('#imageNext').addEventListener('click', nextImage);
    $('#imagePrev').addEventListener('click', prevImage);

    $('#imageLightbox').addEventListener('click', (e) => {
      if (e.target.id === 'imageLightbox' || e.target.classList.contains('lightbox__stage')) {
        closeLightbox();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (!$('#imageLightbox').classList.contains('is-open')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowRight') nextImage();
      if (e.key === 'ArrowLeft') prevImage();
    });

    let startX = 0;
    const stage = $('.lightbox__stage');
    stage.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 50) {
        if (dx < 0) nextImage(); else prevImage();
      }
    });
  }

  // ============================================
  // VIDEO PLAYER
  // ============================================
  let videosData = [];
  let currentVideoIdx = 0;
  let idleTimer = null;

  function openVideoPlayer(idx) {
    if (!videosData.length) return;
    currentVideoIdx = idx;
    const data = videosData[idx];
    const player = $('#videoPlayer');
    const video = $('#playerVideo');

    video.src = data.url;
    video.currentTime = 0;
    video.muted = false;
    player.classList.remove('is-muted');
    $('#playerTitle').textContent = `Cortometraje № ${pad(data.index)}`;
    $('#playerFb').href = CONFIG.FACEBOOK_URL;

    player.classList.add('is-open');
    player.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    video.play().then(() => {
      player.classList.add('is-playing');
    }).catch(() => {
      video.muted = true;
      player.classList.add('is-muted');
      video.play().then(() => player.classList.add('is-playing')).catch(() => {});
    });

    resetIdle();
  }

  function closeVideoPlayer() {
    const player = $('#videoPlayer');
    const video = $('#playerVideo');
    video.pause();
    video.removeAttribute('src');
    video.load();
    player.classList.remove('is-open', 'is-playing', 'is-idle', 'is-muted');
    player.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    clearTimeout(idleTimer);
  }

  function resetIdle() {
    const player = $('#videoPlayer');
    player.classList.remove('is-idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (player.classList.contains('is-playing')) {
        player.classList.add('is-idle');
      }
    }, 2800);
  }

  function initPlayer() {
    const player = $('#videoPlayer');
    const video = $('#playerVideo');
    const playBtn = $('#playerPlay');
    const muteBtn = $('#playerMute');
    const fsBtn = $('#playerFs');
    const closeBtn = $('#playerClose');
    const progress = $('#playerProgress');
    const played = $('#playerPlayed');
    const thumb = $('#playerThumb');
    const timeEl = $('#playerTime');
    const durEl = $('#playerDuration');

    closeBtn.addEventListener('click', closeVideoPlayer);

    function togglePlay() {
      if (video.paused) {
        video.play().then(() => player.classList.add('is-playing')).catch(() => {});
      } else {
        video.pause();
        player.classList.remove('is-playing');
      }
      resetIdle();
    }
    playBtn.addEventListener('click', togglePlay);
    video.addEventListener('click', togglePlay);
    video.addEventListener('play',  () => player.classList.add('is-playing'));
    video.addEventListener('pause', () => player.classList.remove('is-playing'));

    muteBtn.addEventListener('click', () => {
      video.muted = !video.muted;
      player.classList.toggle('is-muted', video.muted);
      resetIdle();
    });

    fsBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        (player.requestFullscreen || player.webkitRequestFullscreen)?.call(player);
      } else {
        (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
      }
      resetIdle();
    });

    video.addEventListener('loadedmetadata', () => {
      durEl.textContent = formatTime(video.duration);
    });
    video.addEventListener('timeupdate', () => {
      const pct = (video.currentTime / video.duration) * 100 || 0;
      played.style.width = pct + '%';
      thumb.style.left = pct + '%';
      timeEl.textContent = formatTime(video.currentTime);
    });
    video.addEventListener('progress', () => {
      if (video.buffered.length > 0 && video.duration) {
        const buffered = (video.buffered.end(video.buffered.length - 1) / video.duration) * 100;
        $('.player__progress-buffered').style.width = buffered + '%';
      }
    });
    video.addEventListener('ended', () => {
      player.classList.remove('is-playing');
    });

    function seekFromEvent(e) {
      const rect = progress.getBoundingClientRect();
      const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
      const pct = Math.max(0, Math.min(1, x / rect.width));
      video.currentTime = pct * (video.duration || 0);
      resetIdle();
    }
    progress.addEventListener('click', seekFromEvent);
    let dragging = false;
    progress.addEventListener('mousedown', (e) => { dragging = true; seekFromEvent(e); });
    document.addEventListener('mousemove', (e) => { if (dragging) seekFromEvent(e); });
    document.addEventListener('mouseup', () => { dragging = false; });

    player.addEventListener('mousemove', resetIdle);
    player.addEventListener('touchstart', resetIdle, { passive: true });

    document.addEventListener('keydown', (e) => {
      if (!player.classList.contains('is-open')) return;
      if (e.key === 'Escape')  closeVideoPlayer();
      if (e.key === ' ')       { e.preventDefault(); togglePlay(); }
      if (e.key === 'm' || e.key === 'M') muteBtn.click();
      if (e.key === 'f' || e.key === 'F') fsBtn.click();
      if (e.key === 'ArrowRight') { video.currentTime = Math.min(video.duration, video.currentTime + 5); resetIdle(); }
      if (e.key === 'ArrowLeft')  { video.currentTime = Math.max(0, video.currentTime - 5); resetIdle(); }
    });
  }

  // ============================================
  // HERO VIDEO BACKGROUND
  // ============================================
  function initHeroVideo(videos) {
    if (!videos.length) return;
    const v = $('#heroVideo');
    v.src = videos[0].url;
    v.addEventListener('loadeddata', () => {
      v.classList.add('is-ready');
      v.play().catch(() => {});
    });
  }

  // ============================================
  // LOADER
  // ============================================
  function hideLoader() {
    setTimeout(() => $('#loader').classList.add('is-done'), 200);
  }

  $('#year').textContent = new Date().getFullYear();

  // ============================================
  // INIT
  // ============================================
  async function init() {
    const protoOk = runDiagnostic();

    initCursor();
    initScrollFx();
    initLightbox();
    initPlayer();

    const startTime = Date.now();

    const [images, videos] = await Promise.all([
      detectAssets(CONFIG.IMAGE_FOLDER, CONFIG.IMAGE_PREFIX, CONFIG.IMAGE_EXTENSIONS, 'imágenes'),
      detectAssets(CONFIG.VIDEO_FOLDER, CONFIG.VIDEO_PREFIX, CONFIG.VIDEO_EXTENSIONS, 'videos'),
    ]);

    imagesData = images;
    videosData = videos;

    const elapsed = Date.now() - startTime;
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log(`✓ Detección completa en ${elapsed}ms`);
    log(`  ${images.length} imágenes, ${videos.length} videos`);
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    $('#metaImages').textContent = pad(images.length);
    $('#metaVideos').textContent = pad(videos.length);

    renderRows(images);
    renderReel(videos);
    initHeroVideo(videos);

    if (!images.length && !videos.length) {
      $('#emptyState').hidden = false;
      if (!protoOk) {
        const empty = $('#emptyState .empty__inner');
        empty.innerHTML = `
          <h3>Estás abriendo con file://</h3>
          <p>El navegador bloquea fetch() cuando abres el HTML con doble clic.</p>
          <p class="empty__hint">Soluciones:<br>
          • <strong>VS Code:</strong> instala <code>Live Server</code> y haz click derecho → "Open with Live Server"<br>
          • <strong>Terminal:</strong> <code>python -m http.server 8000</code><br>
          • <strong>Terminal:</strong> <code>npx serve .</code></p>
        `;
      }
    }

    const wait = Math.max(0, CONFIG.LOADER_MIN_TIME_MS - elapsed);
    setTimeout(hideLoader, wait);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
