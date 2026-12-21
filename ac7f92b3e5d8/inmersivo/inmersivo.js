(function () {
    'use strict';

    // Explorador de orientación (Ubicación)
    const stage = document.querySelector('[data-explorer]');
    if (stage) {
        const img = stage.querySelector('.imm-stage-img');
        const link = stage.querySelector('.imm-stage-link');
        const buttons = stage.querySelectorAll('.imm-compass button');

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
                preview: video ? video.querySelector('source').getAttribute('src') : null
            };
        });

        const img = viewer.querySelector('.imm-viewer-img');
        const vid = viewer.querySelector('.imm-viewer-video');
        const caption = viewer.querySelector('.imm-viewer-caption');
        const indexEl = viewer.querySelector('.imm-viewer-index');
        const bar = viewer.querySelector('.imm-viewer-progress span');
        const timerBar = viewer.querySelector('.imm-viewer-timer span');
        const rail = viewer.querySelector('.imm-thumbs');
        const pad = n => String(n).padStart(2, '0');
        const IMAGE_MS = 6000;
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        let current = 0;
        let elapsed = 0;
        let inView = false;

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
            timerBar.style.width = '0%';
            viewer.classList.add('is-changing');

            setTimeout(() => {
                if (item.isVideo) {
                    vid.poster = item.thumb;
                    vid.src = item.preview;
                    if (isActive()) vid.play().catch(() => {});
                    viewer.classList.add('is-video');
                } else {
                    vid.pause();
                    vid.removeAttribute('src');
                    img.src = item.anchor.getAttribute('href');
                    img.alt = item.caption;
                    viewer.classList.remove('is-video');
                }
                caption.textContent = item.caption;
                indexEl.textContent = pad(current + 1);
                bar.style.width = ((current + 1) / items.length * 100) + '%';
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
        viewer.querySelector('.imm-viewer-open').addEventListener('click', () => items[current].anchor.click());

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

        // Autoplay: imágenes cada IMAGE_MS, videos hasta que terminan
        vid.addEventListener('ended', () => show(current + 1));
        vid.addEventListener('error', () => { items[current].isVideo = false; });

        let last = performance.now();
        function tick(now) {
            const dt = now - last;
            last = now;
            const item = items[current];
            const active = isActive();

            if (item.isVideo && vid.getAttribute('src')) {
                if (active && vid.paused && !vid.ended) vid.play().catch(() => {});
                if (!active && !vid.paused) vid.pause();
                if (vid.duration) timerBar.style.width = (vid.currentTime / vid.duration * 100) + '%';
            } else if (active && !reducedMotion) {
                elapsed += dt;
                timerBar.style.width = Math.min(elapsed / IMAGE_MS * 100, 100) + '%';
                if (elapsed >= IMAGE_MS) show(current + 1);
            }
            requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);

        show(0);
    }

    // TEMPORAL: comparador de estilos para el título principal (quitar al elegir)
    const LOCKUPS = [
        { id: 'e', name: 'Editorial + peso' },
        { id: 'a', name: 'Editorial' },
        { id: 'd', name: 'Contraste de peso' }
    ];
    const lab = document.createElement('div');
    lab.className = 'imm-fontlab';
    lab.innerHTML = '<span>Título principal</span>';
    function applyLockup(l) {
        LOCKUPS.forEach(x => document.body.classList.toggle('lockup-' + x.id, x.id === l.id));
        lab.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.id === l.id));
        try { localStorage.setItem('imm-lockup', l.id); } catch (e) {}
    }
    LOCKUPS.forEach(l => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.id = l.id;
        b.textContent = l.name;
        b.addEventListener('click', () => applyLockup(l));
        lab.appendChild(b);
    });
    document.body.appendChild(lab);
    let saved = null;
    try { saved = localStorage.getItem('imm-lockup'); } catch (e) {}
    applyLockup(LOCKUPS.find(l => l.id === saved) || LOCKUPS[0]);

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
