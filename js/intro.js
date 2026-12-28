/* ==========================================================================
   首頁開場：盾牌能量載入 (0–100%) → 形象影片 → 首頁
   - 每次開啟瀏覽器分頁只播一次；網址加上 ?intro=1 可強制重播
   - 影片載入過久、載入失敗或裝置禁止自動播放時，會直接進入首頁
   ========================================================================== */
(function () {
  const root = document.documentElement;
  const intro = document.getElementById('intro');
  if (!intro || !root.classList.contains('has-intro')) return;
  window.introStarted = true;               // tells the inline <head> fallback that this script is alive

  const MIN_LOADING = 1500;                 // shortest loading animation (ms)
  const MAX_LOADING = 12000;                // give up on the video after this long (ms)
  const SHIELD_W = 440, SHIELD_H = 460;     // viewBox of the logo file

  const PATH_SHIELD = new Path2D('M208.5,455.04c-52.35-22.58-95.87-56.51-129.35-100.85-26.5-35.08-46.65-76.57-59.9-123.32C-3.02,152.24,1.89,85.7,2.11,82.91l1.04-13.26,10.95-7.71c17.04-12.01,36.65-22.76,58.27-31.95C119.24,10.09,168.91,0,220,0s100.76,10.09,147.62,29.99c21.63,9.19,41.24,19.94,58.28,31.95l10.95,7.71,1.04,13.26c.22,2.79,5.13,69.33-17.14,147.96-13.25,46.75-33.4,88.24-59.9,123.32-33.48,44.34-77,78.27-129.35,100.85l-11.5,4.96L208.5,455.04Z');
  const PATH_TZ = new Path2D('M171.56,69.01c-11.18,2.54-23.67,5.83-36.13,9.99-3.97,1.33-7.94,2.75-11.87,4.26-10.2,3.93-20.1,8.49-28.91,13.76v91.77l18.59-17.26c6.58-6.11,10.32-14.69,10.32-23.67v-32.54c0-2.62,1.63-5.02,4.12-5.82,3.84-1.24,7.75,1.63,7.75,5.65v196.67c0,9.12,3.86,17.82,10.63,23.95l25.5,23.07,6.03,5.45h0c-3.97-8.5-6.03-17.77-6.03-27.15V96.39c0-2.61,1.63-5.02,4.12-5.82,3.84-1.23,7.76,1.63,7.76,5.65v79.89l18.58-17.26c6.58-6.11,10.32-14.69,10.32-23.67V61.69s-11.84,1.39-28.9,4.79C179.71,67.22,175.73,68.07,171.56,69.01Z');
  PATH_TZ.addPath(new Path2D('M263.79,245.11v-17.58c0-2.15.33-4.28,1.02-6.31,15.12-44.93,80.54-54.23,80.54-54.23v-69.97c-8.81-5.27-18.71-9.83-28.91-13.76-3.93-1.51-7.9-2.93-11.87-4.26-12.46-4.16-24.95-7.45-36.14-9.99-4.16-.94-8.14-1.79-11.87-2.53-17.06-3.4-28.9-4.79-28.9-4.79v128.54l36.13-33.55v-76.63c38.48,10.32,40.89,41.06,40.89,41.06v31.68c-43.56,15.98-77.02,60.43-77.02,60.43v167.59c115.1-52.65,111.89-146.14,111.89-146.14v-45.22c0-1.04.26-2.06.75-2.97l5.05-9.39c-28.62,7.8-55.58,36.93-55.58,36.93h16.29v44.51c0,56.67-42.27,70.43-42.27,70.43V245.11Z'));

  const video = document.getElementById('introVideo');
  const percent = document.getElementById('introPercent');
  const skipBtn = document.getElementById('introSkip');
  const soundBtn = document.getElementById('introSound');
  const canvas = document.getElementById('introCanvas');
  const ctx = canvas.getContext('2d');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let behind = [];           // the page under the intro: not focusable until it closes
  document.addEventListener('DOMContentLoaded', () => {
    if (phase === 'done') return;
    behind = Array.from(document.body.children).filter(el => el !== intro && el.tagName !== 'SCRIPT');
    behind.forEach(el => { el.inert = true; });
  });

  let loaded = 0;            // real progress, 0–1
  let videoReady = false;
  let phase = 'loading';     // loading → burst → video → done
  let blobUrl = '';
  let xhr = null;
  let watchdog = 0;

  /* ---- Real loading progress ---- */
  function loadVideo() {
    const src = window.matchMedia('(orientation: portrait)').matches ? video.dataset.mobile : video.dataset.desktop;
    const direct = () => {                  // fallback without byte progress (e.g. page opened from disk)
      video.addEventListener('canplaythrough', () => { loaded = 1; videoReady = true; }, { once: true });
      video.addEventListener('error', () => { loaded = 1; }, { once: true });
      video.src = src;
      video.load();
    };
    if (location.protocol === 'file:') { direct(); return; }
    xhr = new XMLHttpRequest();
    xhr.open('GET', src);
    xhr.responseType = 'blob';
    xhr.onprogress = e => { if (e.lengthComputable) loaded = Math.min(.98, e.loaded / e.total); };
    xhr.onload = () => {
      if (xhr.status !== 200) { loaded = 1; return; }
      blobUrl = URL.createObjectURL(new Blob([xhr.response], { type: 'video/mp4' }));
      video.src = blobUrl;
      video.load();
      loaded = 1;
      videoReady = true;
    };
    xhr.onerror = direct;
    xhr.send();
  }

  /* ---- Shield animation ---- */
  let W = 0, H = 0, scale = 1, ox = 0, oy = 0;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = intro.clientWidth; H = intro.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const shieldH = .63 * Math.max(140, Math.min(320, W * .56, H * .56));
    scale = shieldH / SHIELD_H;
    ox = W / 2 - SHIELD_W * scale / 2;
    oy = H / 2 - 20 - shieldH / 2;          // sits slightly high to leave room for the number
    intro.style.setProperty('--intro-shield', shieldH + 'px');
  }

  function surface(x, t, level) {
    const amp = calm ? 0 : 7 * Math.sin(Math.PI * Math.min(1, Math.max(0, level)));
    return SHIELD_H * (1 - level) + Math.sin(x * .022 + t * .0042) * amp + Math.sin(x * .041 - t * .0061) * amp * .55;
  }
  function energyArea(t, level, drop) {
    ctx.beginPath();
    ctx.moveTo(-10, SHIELD_H + 10);
    for (let x = -10; x <= SHIELD_W + 10; x += 10) ctx.lineTo(x, surface(x, t, level) + drop);
    ctx.lineTo(SHIELD_W + 10, SHIELD_H + 10);
    ctx.closePath();
  }

  function draw(t, p, burst) {
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    const pop = 1 + burst * .16;
    ctx.translate(W / 2, H / 2 - 20); ctx.scale(pop, pop); ctx.translate(-W / 2, 20 - H / 2);
    ctx.translate(ox, oy); ctx.scale(scale, scale);

    // empty shield
    ctx.fillStyle = '#0C1630'; ctx.fill(PATH_SHIELD);
    ctx.fillStyle = 'rgba(242,242,242,.13)'; ctx.fill(PATH_TZ);

    // energy inside
    ctx.save();
    ctx.clip(PATH_SHIELD);
    if (p > 0) {
      energyArea(t + 700, p, -9);
      ctx.fillStyle = 'rgba(105,144,217,.38)'; ctx.fill();
      ctx.save();
      energyArea(t, p, 0);
      ctx.clip();
      ctx.fillStyle = '#6990D9'; ctx.fillRect(-10, -20, SHIELD_W + 20, SHIELD_H + 40);
      const settle = 1 - Math.max(0, (p - .9) / .1);         // back to the flat logo colour at 100%
      const top = SHIELD_H * (1 - p);
      const g = ctx.createLinearGradient(0, top - 10, 0, top + 130);
      g.addColorStop(0, 'rgba(206,227,255,.95)'); g.addColorStop(.3, 'rgba(140,184,255,.5)'); g.addColorStop(1, 'rgba(105,144,217,0)');
      ctx.globalAlpha = settle; ctx.fillStyle = g; ctx.fillRect(-10, top - 20, SHIELD_W + 20, 160);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#F2F2F2'; ctx.fill(PATH_TZ);
      ctx.restore();

      // bright energy line on the surface
      ctx.beginPath();
      for (let x = -10; x <= SHIELD_W + 10; x += 10) ctx.lineTo(x, surface(x, t, p));
      ctx.globalAlpha = settle;
      ctx.strokeStyle = 'rgba(120,170,255,.45)'; ctx.lineWidth = 12; ctx.stroke();
      ctx.strokeStyle = '#EAF3FF'; ctx.lineWidth = 3; ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (burst) { ctx.fillStyle = `rgba(234,243,255,${Math.sin(Math.PI * Math.min(1, burst * 1.1)) * .75})`; ctx.fillRect(-10, -10, SHIELD_W + 20, SHIELD_H + 20); }
    ctx.restore();

    ctx.restore();
  }

  /* ---- Timeline ---- */
  const t0 = performance.now();
  let last = t0, shown = 0, burstAt = 0, raf = 0;
  function frame(now) {
    if (phase === 'video' && now - burstAt > 1300 || phase === 'done') return;
    const dt = Math.min(50, now - last); last = now;
    const elapsed = now - t0;
    if (phase === 'loading') {
      if (elapsed > MAX_LOADING && loaded < 1) { if (xhr) xhr.abort(); loaded = 1; }
      const target = Math.min(loaded, elapsed / MIN_LOADING);
      shown = Math.min(target, shown + dt / 500);   // smooths out jumps in the download progress
      const n = Math.round(shown * 100);
      percent.textContent = n + '%';
      percent.setAttribute('aria-valuenow', n);
      if (shown === 1) {
        phase = 'burst'; burstAt = now + 300;    // let the full shield and 100% register first
        setTimeout(() => intro.classList.add('is-full'), 300);
        setTimeout(() => (videoReady ? playVideo() : finish()), 720);
      }
    }
    draw(now, shown, burstAt ? Math.max(0, Math.min(1, (now - burstAt) / 800)) : 0);
    raf = requestAnimationFrame(frame);
  }

  function playVideo() {
    if (phase === 'done') return;
    video.muted = true;                     // browsers only allow muted autoplay
    const started = video.play();
    const show = () => {
      if (phase === 'done') return;
      phase = 'video';
      intro.classList.add('is-video');
      watchdog = setTimeout(finish, ((video.duration || 8) + 6) * 1000);
    };
    if (started && started.then) started.then(show).catch(finish); else show();
  }

  function finish() {
    if (phase === 'done') return;
    phase = 'done';
    clearTimeout(watchdog);
    cancelAnimationFrame(raf);
    try { sessionStorage.setItem('tzIntroSeen', '1'); } catch (e) { /* private mode */ }
    behind.forEach(el => { el.inert = false; });
    window.scrollTo(0, 0);
    resetHero();
    intro.classList.add('is-leaving');
    setTimeout(() => {
      video.pause();
      root.classList.remove('has-intro');
      intro.remove();
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      window.removeEventListener('resize', resize);
      document.removeEventListener('keydown', onKey);
    }, 620);
  }

  function resetHero() {                    // the carousel kept running underneath: start again from slide 1
    const track = document.querySelector('.hero-track');
    const dot = document.querySelector('.hero-dots > *');
    if (!track || !dot) return;
    track.style.transition = 'none';
    dot.click();
    void track.offsetWidth;
    track.style.transition = '';
  }

  function onKey(e) { if (e.key === 'Escape' && phase === 'video') finish(); }

  skipBtn.addEventListener('click', finish);
  soundBtn.addEventListener('click', () => {
    video.muted = !video.muted;
    soundBtn.setAttribute('aria-pressed', String(!video.muted));
  });
  video.addEventListener('ended', finish);
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', resize);

  resize();
  loadVideo();
  raf = requestAnimationFrame(frame);
})();
