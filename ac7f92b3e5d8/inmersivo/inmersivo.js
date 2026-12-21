(function () {
    'use strict';

    // Orientación cardinal: reemplaza el nombre de la dirección por una brújula que apunta hacia ella
    const DIRS = { noreste: 45, noroeste: 315, sureste: 135, suroeste: 225, norte: 0, este: 90, sur: 180, oeste: 270 };
    const SVG_NS = 'http://www.w3.org/2000/svg';

    function cardinalIcon(name, deg) {
        const wrap = document.createElement('span');
        wrap.className = 'imm-cardinal';
        wrap.setAttribute('role', 'img');
        wrap.setAttribute('aria-label', name);
        wrap.title = name;
        wrap.style.setProperty('--deg', deg + 'deg');
        wrap.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true">' +
            '<circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" stroke-opacity=".45" stroke-width="1.5"/>' +
            '<line x1="16" y1="1.5" x2="16" y2="5" stroke="currentColor" stroke-width="1.5"/>' +
            '<g class="imm-cardinal-needle"><path d="M16 6 L20 17 L16 14.5 L12 17 Z"/><path d="M16 26 L19 17 L16 18.5 L13 17 Z" opacity=".35"/></g>' +
            '</svg>';
        return wrap;
    }

    function renderCaption(el, text) {
        const match = text.match(new RegExp('\\b(' + Object.keys(DIRS).join('|') + ')\\b', 'i'));
        el.textContent = '';
        if (!match) {
            el.textContent = text;
            return;
        }
        const name = match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase();
        let rest = text.replace(match[0], '').replace(/\s*-\s*/g, ' ').replace(/\s+/g, ' ').trim();
        if (/^Vista(\s+(?!aérea).*)?$/i.test(rest)) rest = rest.replace(/^Vista\s*/i, '');
        el.appendChild(cardinalIcon(name, DIRS[match[1].toLowerCase()]));
        if (rest) el.appendChild(document.createTextNode(rest));
    }

    // Explorador de orientación (Ubicación)
    const stage = document.querySelector('[data-explorer]');
    if (stage) {
        const img = stage.querySelector('.imm-stage-img');
        const link = stage.querySelector('.imm-stage-link');
        const buttons = stage.querySelectorAll('.imm-compass button');

        buttons.forEach(btn => {
            const label = btn.querySelector('span');
            btn.setAttribute('aria-label', label.textContent);
            renderCaption(label, label.textContent);
        });

        buttons.forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.classList.contains('active')) return;
                buttons.forEach(b => {
                    b.classList.remove('active');
                    b.setAttribute('aria-selected', 'false');
                });
                btn.classList.add('active');
                btn.setAttribute('aria-selected', 'true');

                const next = new Image();
                next.src = btn.dataset.src;
                img.classList.add('is-changing');
                next.onload = () => {
                    img.src = btn.dataset.src;
                    img.alt = btn.dataset.caption;
                    link.href = btn.dataset.src;
                    link.dataset.caption = btn.dataset.caption;
                    img.classList.remove('is-changing');
                };
            });
        });
    }

    // Galería: visor grande + miniaturas (los <a> ocultos siguen siendo la fuente de Fancybox)
    const viewer = document.querySelector('[data-viewer]');
    if (viewer) {
        const sources = Array.from(document.querySelectorAll('.imm-strip [data-fancybox="gallery"]'));
        const items = sources.map(a => {
            const video = a.querySelector('video');
            return {
                anchor: a,
                caption: a.dataset.caption,
                isVideo: !!video,
                thumb: video ? video.getAttribute('poster') : a.querySelector('img').getAttribute('src'),
                preview: video ? (a.dataset.hd || video.querySelector('source').getAttribute('src')) : null
            };
        });

        const img = viewer.querySelector('.imm-viewer-img');
        const vid = viewer.querySelector('.imm-viewer-video');
        const caption = viewer.querySelector('.imm-viewer-caption');
        const indexEl = viewer.querySelector('.imm-viewer-index');
        const timerBar = viewer.querySelector('.imm-viewer-timer span');
        const stage = viewer.querySelector('.imm-viewer-stage');
        const rail = viewer.querySelector('.imm-thumbs');
        const pad = n => String(n).padStart(2, '0');
        const IMAGE_MS = 6000;
        const VIDEO_MS = 10000;
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let current = 0;
        let elapsed = 0;
        let inView = false;
        let hovering = false;
        let extended = false;
        let userPaused = false;
        let playPending = false;

        vid.muted = true;
        vid.defaultMuted = true;
        vid.playsInline = true;

        // Evita llamadas superpuestas a play(); si el navegador bloquea el autoplay, se muestra el botón ▶
        function playSafe() {
            if (playPending || !vid.paused || userPaused) return;
            playPending = true;
            vid.play()
                .then(() => viewer.classList.remove('needs-play'))
                .catch(() => viewer.classList.add('needs-play'))
                .finally(() => { playPending = false; });
        }

        viewer.querySelector('.imm-viewer-total').textContent = pad(items.length);

        items.forEach((item, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'imm-thumb' + (item.isVideo ? ' is-video' : '');
            b.setAttribute('role', 'tab');
            b.setAttribute('aria-label', item.caption);
            b.innerHTML = '<img loading="lazy" decoding="async" alt="">';
            b.querySelector('img').src = item.thumb;
            b.addEventListener('click', () => show(i));
            rail.appendChild(b);
        });
        const thumbs = rail.querySelectorAll('.imm-thumb');

        function isActive() {
            return inView && !document.hidden && !document.querySelector('.fancybox__container');
        }

        function show(i) {
            current = (i + items.length) % items.length;
            const item = items[current];
            elapsed = 0;
            extended = false;
            userPaused = false;
            viewer.classList.remove('needs-play', 'user-paused');
            timerBar.style.width = '0%';
            viewer.classList.add('is-changing');

            setTimeout(() => {
                if (item.isVideo) {
                    vid.poster = item.thumb;
                    vid.src = item.preview;
                    vid.load();
                    if (isActive()) playSafe();
                    viewer.classList.add('is-video');
                } else {
                    vid.pause();
                    vid.removeAttribute('src');
                    img.src = item.anchor.getAttribute('href');
                    img.alt = item.caption;
                    img.classList.remove('kb');
                    void img.offsetWidth;
                    img.dataset.kb = current % 4;
                    img.classList.add('kb');
                    viewer.classList.remove('is-video');
                }
                renderCaption(caption, item.caption);
                indexEl.textContent = pad(current + 1);
                viewer.classList.remove('is-changing');
            }, 180);

            thumbs.forEach((t, k) => {
                t.classList.toggle('active', k === current);
                t.setAttribute('aria-selected', k === current);
            });
            const t = thumbs[current];
            rail.scrollTo({ left: t.offsetLeft - rail.clientWidth / 2 + t.offsetWidth / 2, behavior: 'smooth' });
        }

        viewer.querySelectorAll('[data-step]').forEach(btn => {
            btn.addEventListener('click', () => show(current + Number(btn.dataset.step)));
        });
        // Videos: clic = play/pausa en el mismo visor; imágenes: clic = ampliar
        viewer.querySelector('.imm-viewer-open').addEventListener('click', () => {
            if (!items[current].isVideo) {
                items[current].anchor.click();
                return;
            }
            if (vid.paused) {
                userPaused = false;
                viewer.classList.remove('user-paused');
                playSafe();
            } else {
                userPaused = true;
                viewer.classList.add('user-paused');
                vid.pause();
            }
        });

        // Flechas del teclado solo cuando la galería está en pantalla
        new IntersectionObserver(e => { inView = e[0].isIntersecting; }, { threshold: 0.4 }).observe(viewer);
        document.addEventListener('keydown', e => {
            if (!inView || document.querySelector('.fancybox__container')) return;
            if (e.key === 'ArrowRight') show(current + 1);
            if (e.key === 'ArrowLeft') show(current - 1);
        });

        // Swipe en táctil
        let x0 = null;
        viewer.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
        viewer.addEventListener('touchend', e => {
            if (x0 === null) return;
            const dx = e.changedTouches[0].clientX - x0;
            if (Math.abs(dx) > 40) show(current + (dx < 0 ? 1 : -1));
            x0 = null;
        });

        // Autoplay: imágenes IMAGE_MS, videos hasta VIDEO_MS; con el cursor encima se pausa (el video sigue hasta el final)
        stage.addEventListener('mouseenter', () => { hovering = true; viewer.classList.add('is-paused'); });
        stage.addEventListener('mouseleave', () => { hovering = false; viewer.classList.remove('is-paused'); });
        vid.addEventListener('ended', () => show(current + 1));
        vid.addEventListener('error', () => { items[current].isVideo = false; });

        let last = performance.now();
        function tick(now) {
            const dt = now - last;
            last = now;
            const item = items[current];
            const active = isActive();

            if (item.isVideo && vid.getAttribute('src')) {
                if (active && vid.paused && !vid.ended) playSafe();
                if (!active && !vid.paused) vid.pause();
                if (vid.duration) {
                    if ((hovering || userPaused) && vid.currentTime >= VIDEO_MS / 1000) extended = true;
                    const limit = (hovering || extended || userPaused) ? vid.duration : Math.min(VIDEO_MS / 1000, vid.duration);
                    timerBar.style.width = Math.min(vid.currentTime / limit * 100, 100) + '%';
                    if (!hovering && !userPaused && !reducedMotion && vid.currentTime >= limit) show(current + 1);
                }
            } else if (active && !reducedMotion) {
                if (!hovering) elapsed += dt;
                timerBar.style.width = Math.min(elapsed / IMAGE_MS * 100, 100) + '%';
                if (elapsed >= IMAGE_MS) show(current + 1);
            }
            requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);

        show(0);
    }

    // Parallax en Ubicación: la foto se desplaza más lento que la página; el panel, apenas más rápido
    const parallaxStage = document.querySelector('.imm-stage');
    if (parallaxStage && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const layers = [
            { el: parallaxStage.querySelector('.imm-stage-img'), speed: 0.18 },
            { el: parallaxStage.querySelector('.imm-panel'), speed: -0.08 }
        ];
        let ticking = false;
        function updateParallax() {
            ticking = false;
            const r = parallaxStage.getBoundingClientRect();
            if (r.bottom < 0 || r.top > window.innerHeight) return;
            const offset = (r.top + r.height / 2) - window.innerHeight / 2;
            layers.forEach(l => { if (l.el) l.el.style.transform = `translate3d(0, ${offset * -l.speed}px, 0)`; });
        }
        window.addEventListener('scroll', () => {
            if (!ticking) { ticking = true; requestAnimationFrame(updateParallax); }
        }, { passive: true });
        window.addEventListener('resize', updateParallax);
        updateParallax();
    }

    // Índice lateral: sección activa
    const indexLinks = document.querySelectorAll('.imm-index a');
    if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                indexLinks.forEach(a => a.classList.toggle('active', a.dataset.target === entry.target.id));
                document.body.classList.toggle('imm-on-light', entry.target.id === 'planos');
            });
        }, { rootMargin: '-45% 0px -45% 0px' });
        document.querySelectorAll('section[id]').forEach(s => io.observe(s));
    }
})();
