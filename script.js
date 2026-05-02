/* =========================================
   CINEMAX — Cinema, curated.
   Lógica interactiva + detección automática
   ========================================= */

(() => {
  'use strict';

  // ============================================
  // CONFIGURACIÓN
  // ============================================
  const CONFIG = {
    // 🔗 Cambia esta URL por tu página de Facebook
    FACEBOOK_URL: 'https://www.facebook.com/',

    // Carpetas de assets
    IMAGE_FOLDER: 'imagenes',
    VIDEO_FOLDER: 'videos',
    IMAGE_PREFIX: 'imagen',
    VIDEO_PREFIX: 'video',

    // Extensiones que probaremos (en orden)
    IMAGE_EXTENSIONS: ['jpg', 'jpeg', 'png', 'webp', 'avif', 'JPG', 'JPEG', 'PNG'],
    VIDEO_EXTENSIONS: ['mp4', 'webm', 'mov', 'MP4', 'WEBM'],

    // Límite máximo de detección (safety)
    MAX_DETECT: 60,

    // Preview de video al hacer hover
    PREVIEW_DURATION_MS: 5000,
    PREVIEW_DELAY_MS: 280,

    // Tiempos de UI
    LOADER_MIN_TIME_MS: 1100,

    // Categorías (4 filas)
    ROW_CATEGORIES: [
      { num: '01.', title: 'En escena',          desc: 'destacados' },
      { num: '02.', title: 'Recién estrenados',  desc: 'novedades'  },
      { num: '03.', title: 'Atemporales',        desc: 'esenciales' },
      { num: '04.', title: 'Después del telón',  desc: 'detrás de cámaras' },
    ],

    // Pseudo-metadata visible en cards (puramente decorativa)
    META_TAGS: ['HD', '4K', 'EXCLUSIVO', 'NUEVO', 'EXTENDIDO', 'DIRECTOR', 'OFICIAL'],
    META_GENRES: ['Drama', 'Cine', 'Visual', 'Edición', 'Retrato', 'Locación', 'Estudio'],
  };

  // Aplicar URL Facebook a CTAs
  document.getElementById('followFb').href = CONFIG.FACEBOOK_URL;

  // ============================================
  // DETECCIÓN AUTOMÁTICA DE ARCHIVOS
  // ============================================

  /** Probar si una imagen existe (funciona en file:// y http://) */
  function imageExists(url) {
    return new Promise((resolve) => {
      const img = new Image();
      let done = false;
      const finish = (ok) => { if (!done) { done = true; resolve(ok); } };
      img.onload = () => finish(true);
      img.onerror = () => finish(false);
      img.src = url;
      // Timeout safety
      setTimeout(() => finish(false), 4000);
    });
  }

  /** Probar si un video existe (a través de metadata) */
  function videoExists(url) {
    return new Promise((resolve) => {
      const v = document.createElement('video');
      v.preload = 'metadata';
      let done = false;
      const finish = (ok) => {
        if (done) return;
        done = true;
        v.removeAttribute('src');
        v.load();
        resolve(ok);
      };
      v.onloadedmetadata = () => finish(true);
      v.onerror = () => finish(false);
      v.src = url;
      setTimeout(() => finish(false), 5000);
    });
  }

  /** Encuentra la URL real probando varias extensiones */
  async function resolveAsset(folder, prefix, n, extensions, checker) {
    for (const ext of extensions) {
      const url = `${folder}/${prefix}${n}.${ext}`;
      if (await checker(url)) return url;
    }
    return null;
  }

  /** Detecta secuencialmente imagen1, imagen2... hasta que falla */
  async function detectAssets(folder, prefix, extensions, checker) {
    const found = [];
    let consecutiveMisses = 0;
    for (let i = 1; i <= CONFIG.MAX_DETECT; i++) {
      const url = await resolveAsset(folder, prefix, i, extensions, checker);
      if (url) {
        found.push({ index: i, url });
        consecutiveMisses = 0;
      } else {
        consecutiveMisses++;
        // Tolera un hueco (ej. imagen3 falta pero imagen4 existe)
        if (consecutiveMisses >= 2 && found.length > 0) break;
        if (consecutiveMisses >= 3) break;
      }
    }
    return found;
  }

  // ============================================
  // UTILIDADES
  // ============================================
  const $  = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  function shuffle(arr, seed = 1) {
    const a = [...arr];
    // Fisher-Yates determinista por seed
    let s = seed;
    const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  function formatTime(seconds) {
    if (!isFinite(seconds) || seconds < 0) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function pickFrom(arr, idx) {
    return arr[idx % arr.length];
  }

  // ============================================
  // CUSTOM CURSOR
  // ============================================
  function initCursor() {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const cursor = $('#cursor');
    let tx = 0, ty = 0, x = 0, y = 0;

    document.addEventListener('mousemove', (e) => {
      tx = e.clientX;
      ty = e.clientY;
    });

    function tick() {
      x += (tx - x) * 0.18;
      y += (ty - y) * 0.18;
      cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      requestAnimationFrame(tick);
    }
    tick();

    // Hover state
    const hoverSelectors = 'a, button, .card, .reel-card, [data-cursor]';
    document.addEventListener('mouseover', (e) => {
      if (e.target.closest(hoverSelectors)) cursor.classList.add('is-hover');
    });
    document.addEventListener('mouseout', (e) => {
      if (e.target.closest(hoverSelectors)) cursor.classList.remove('is-hover');
    });
  }

  // ============================================
  // SCROLL PROGRESS + NAV STATE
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

    if (!images.length) return;

    CONFIG.ROW_CATEGORIES.forEach((cat, rowIdx) => {
      // Cada fila tiene una mezcla determinista distinta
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
        // Todas las cards apuntan al índice global de la imagen original
        const globalIdx = images.findIndex(im => im.url === img.url);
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

      // Navegación lateral
      const prevBtn = row.querySelector('.row__nav--prev');
      const nextBtn = row.querySelector('.row__nav--next');

      function scrollByCards(dir) {
        const cardEl = track.querySelector('.card');
        if (!cardEl) return;
        const step = cardEl.offsetWidth + 16; // gap 1rem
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

      // Poster: cargar metadata y "rebobinar" a 0.1s para tener un thumbnail
      posterVideo.src = vid.url;
      posterVideo.addEventListener('loadedmetadata', () => {
        try { posterVideo.currentTime = Math.min(1, (posterVideo.duration || 1) * 0.1); } catch(e){}
      });

      previewVideo.src = vid.url;

      // Hover preview (5s)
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
      // Touch: tap = preview corto
      card.addEventListener('touchstart', () => {
        if (!card.classList.contains('is-previewing')) {
          startPreview();
        }
      }, { passive: true });

      // Click → abrir player
      const openPlayer = (e) => {
        e?.stopPropagation();
        stopPreview();
        openVideoPlayer(i);
      };
      card.querySelector('.reel-card__play').addEventListener('click', openPlayer);
      card.addEventListener('click', (e) => {
        // Ignora clicks en el botón play (ya manejado)
        if (e.target.closest('.reel-card__play')) return;
        openPlayer(e);
      });

      track.appendChild(card);
    });

    // Nav del reel
    const reel = $('#reelContainer');
    const prev = reel.querySelector('.reel__nav--prev');
    const next = reel.querySelector('.reel__nav--next');

    function scrollReel(dir) {
      const card = track.querySelector('.reel-card');
      if (!card) return;
      const step = card.offsetWidth + 20; // gap 1.25rem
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
      // Click en el fondo (no en los hijos interactivos)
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

    // Swipe en mobile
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
  // VIDEO PLAYER (FULLSCREEN MODAL)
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
      // Autoplay con sonido bloqueado: muted retry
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

    // Play/Pause
    function togglePlay() {
      if (video.paused) {
        video.play().then(() => player.classList.add('is-playing')).catch(()=>{});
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

    // Mute
    muteBtn.addEventListener('click', () => {
      video.muted = !video.muted;
      player.classList.toggle('is-muted', video.muted);
      resetIdle();
    });

    // Fullscreen
    fsBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        (player.requestFullscreen || player.webkitRequestFullscreen)?.call(player);
      } else {
        (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
      }
      resetIdle();
    });

    // Tiempo + progreso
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

    // Seek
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

    // Idle UI
    player.addEventListener('mousemove', resetIdle);
    player.addEventListener('touchstart', resetIdle, { passive: true });

    // Atajos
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
    setTimeout(() => {
      $('#loader').classList.add('is-done');
    }, 200);
  }

  // ============================================
  // FOOTER YEAR
  // ============================================
  $('#year').textContent = new Date().getFullYear();

  // ============================================
  // INIT
  // ============================================
  async function init() {
    initCursor();
    initScrollFx();
    initLightbox();
    initPlayer();

    const startTime = Date.now();

    // Detección paralela de imágenes y videos
    const [images, videos] = await Promise.all([
      detectAssets(CONFIG.IMAGE_FOLDER, CONFIG.IMAGE_PREFIX, CONFIG.IMAGE_EXTENSIONS, imageExists),
      detectAssets(CONFIG.VIDEO_FOLDER, CONFIG.VIDEO_PREFIX, CONFIG.VIDEO_EXTENSIONS, videoExists),
    ]);

    imagesData = images;
    videosData = videos;

    // Actualizar contadores en hero
    $('#metaImages').textContent = pad(images.length);
    $('#metaVideos').textContent = pad(videos.length);

    // Render
    renderRows(images);
    renderReel(videos);
    initHeroVideo(videos);

    // Empty state si no hay nada
    if (!images.length && !videos.length) {
      $('#emptyState').hidden = false;
    }

    // Mantener loader mínimo de tiempo (anti-flash)
    const elapsed = Date.now() - startTime;
    const wait = Math.max(0, CONFIG.LOADER_MIN_TIME_MS - elapsed);
    setTimeout(hideLoader, wait);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
