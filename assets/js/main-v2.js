// ============================================
// Main JavaScript File - V2
// ============================================

(function($) {
    'use strict';

    // ============================================
    // Google Analytics Helper Function
    // ============================================
    function trackEvent(eventName, eventParams) {
        if (typeof gtag !== 'undefined') {
            gtag('event', eventName, eventParams);
        }
    }

    // ============================================
    // Document Ready
    // ============================================
    $(document).ready(function() {
        
        // Initialize all components
        initHeader();
        initHeroVideo();
        initMap();
        initInteractiveMap();
        initFancybox();
        initGalleryVideos();
        initFloatingContact();
        initSmoothScroll();
        initMobileMenu();
        initScrollAnimations();
        initWhatsAppTracking();
    });

    // ============================================
    // Header Scroll Effect
    // ============================================
    function initHeader() {
        $(window).on('scroll', function() {
            if ($(window).scrollTop() > 100) {
                $('#header').addClass('scrolled');
            } else {
                $('#header').removeClass('scrolled');
            }
        });
    }

    // ============================================
    // Hero Video Controls
    // ============================================
    function initHeroVideo() {
        const video = document.getElementById('heroVideo');
        
        if (video) {
            // Ensure video plays on load
            video.play().catch(function() {});

            // Pause video when not in viewport (performance)
            const observer = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        video.play();
                    } else {
                        video.pause();
                    }
                });
            }, { threshold: 0.5 });

            observer.observe(video);
        }
    }

    // ============================================
    // Leaflet Map Initialization
    // ============================================
    function initMap() {
        if (typeof L !== 'undefined' && $('#map').length) {
            // Coordenadas exactas del terreno (31°57'41.9"S 64°38'24.8"W)
            const terrenoLat = -31.961639;
            const terrenoLng = -64.640222;
            
            // Coordenadas de Villa General Belgrano (centro)
            const vgbLat = -31.9770;
            const vgbLng = -64.5660;

            const map = L.map('map', {
                center: [terrenoLat, terrenoLng],
                zoom: 12,
                scrollWheelZoom: false,
                touchZoom: true,
                doubleClickZoom: true
            });

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            }).addTo(map);

            // Marker del terreno
            const markerTerreno = L.marker([terrenoLat, terrenoLng]).addTo(map);
            markerTerreno.bindPopup('<strong>El Alto de los Cinco</strong><br>Desarrollo de Chacras');

            // Enable scroll wheel zoom on click
            map.on('click', function() {
                map.scrollWheelZoom.enable();
                // Track map interaction
                trackEvent('map_interaction', {
                    event_category: 'Ubicacion',
                    event_label: 'Click en Mapa de Ubicación'
                });
            });

            map.on('mouseout', function() {
                map.scrollWheelZoom.disable();
            });
        }
    }

    // ============================================
    // Interactive Map with Overlay (for Planos section)
    // ============================================
    let interactiveMapInstance = null;
    let overlayChacras = null;
    let satelliteLayer = null;
    let centerMarker = null;

    function initInteractiveMap() {
        const mapContainer = document.getElementById('interactive-map');
        
        if (!mapContainer || typeof L === 'undefined') {
            return;
        }

        // Coordenadas del terreno
        const BOUNDS = {
            north: -31.942797,  // 31°56'34.07"S
            south: -31.969139,  // 31°58'8.90"S
            east: -64.632783,   // 64°37'58.02"W
            west: -64.644947    // 64°38'41.81"W
        };
        
        // Centro del mapa
        const CENTER = [-31.961639, -64.640222];
        
        // Rutas de las imágenes overlay
        const OVERLAYS = {
            chacras: '/assets/images/planos/plano__chacras.png'
        };
        
        // Crear el mapa
        interactiveMapInstance = L.map('interactive-map', {
            center: CENTER,
            zoom: 17,
            zoomControl: true,
            scrollWheelZoom: false,  // Deshabilitar zoom con scroll - usar botones
            dragging: true,          // Permitir arrastrar el mapa
            touchZoom: true,         // Permitir zoom con pinch en móviles
            doubleClickZoom: true,   // Permitir zoom con doble click
            zoomAnimation: false     // Deshabilitar animación de zoom - evita saltos del overlay
        });
        
        // Capa satelital (ESRI World Imagery)
        satelliteLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
            attribution: '&copy; <a href=\"https://www.esri.com/\">Esri</a>',
            maxZoom: 19
        });
        
        // Capa satelital por defecto
        satelliteLayer.addTo(interactiveMapInstance);
        
        // Bounds para los overlays de imagen
        const imageBounds = [
            [BOUNDS.south, BOUNDS.west],
            [BOUNDS.north, BOUNDS.east]
        ];
        
        // Crear overlay con coordenadas exactas y rotación
        // Iniciar con opacity 0 para evitar flash antes de aplicar rotación
        overlayChacras = L.imageOverlay(OVERLAYS.chacras, imageBounds, {
            opacity: 0,
            interactive: false,
            bubblingMouseEvents: false,
            className: 'overlay-white'
        });
        
        // Transformación: solo rotación (Leaflet maneja la posición)
        const OVERLAY_ROTATION = 1.005; // grados
        let overlayObservers = new Map(); // Para trackear los observers
        
        // Función para aplicar rotación sin trigger de observer
        function applyRotationToOverlayDirect(element) {
            if (!element) return;
            
            const currentTransform = element.style.transform || '';
            const transformWithoutRotation = currentTransform.replace(/\s*rotate\([^)]+\)/g, '').trim();
            element.style.transform = transformWithoutRotation + ` rotate(${OVERLAY_ROTATION}deg)`;
            element.style.transformOrigin = 'center center';
        }
        
        // Configurar observer para un overlay
        function setupOverlayObserver(overlay) {
            const element = overlay.getElement();
            if (!element) {
                setTimeout(() => setupOverlayObserver(overlay), 50);
                return;
            }
            
            // Desconectar observer anterior si existe
            if (overlayObservers.has(overlay)) {
                overlayObservers.get(overlay).disconnect();
            }
            
            // Aplicar rotación inicial
            applyRotationToOverlayDirect(element);
            
            // Hacer visible con fade-in
            const currentOpacity = parseFloat(window.getComputedStyle(element).opacity);
            if (currentOpacity === 0) {
                element.style.transition = 'opacity 0.3s ease-in-out';
                setTimeout(() => overlay.setOpacity(0.8), 50);
            }
            
            // Crear observer para detectar cambios de transform de Leaflet
            const observer = new MutationObserver((mutations) => {
                mutations.forEach((mutation) => {
                    if (mutation.type === 'attributes' && mutation.attributeName === 'style') {
                        const transform = element.style.transform;
                        // Solo reaplica si no tiene la rotación correcta
                        if (transform && !transform.includes(`rotate(${OVERLAY_ROTATION}deg)`)) {
                            applyRotationToOverlayDirect(element);
                        }
                    }
                });
            });
            
            observer.observe(element, {
                attributes: true,
                attributeFilter: ['style']
            });
            
            overlayObservers.set(overlay, observer);
        }
        
        // Listeners para cuando se agregan los overlays al mapa
        overlayChacras.on('add', function() {
            setTimeout(() => setupOverlayObserver(overlayChacras), 100);
        });
        
        // Listeners para cuando se remueven del mapa
        overlayChacras.on('remove', function() {
            if (overlayObservers.has(overlayChacras)) {
                overlayObservers.get(overlayChacras).disconnect();
                overlayObservers.delete(overlayChacras);
            }
        });
        
        // Mostrar overlay de chacras por defecto
        overlayChacras.addTo(interactiveMapInstance);
        
        // Crear marker en el centro (solo visible en zoom out)
        centerMarker = L.marker(CENTER, {
            title: 'El Alto de los Cinco'
        });
        
        // Función para mostrar/ocultar marker según zoom
        function updateMarkerVisibility() {
            const currentZoom = interactiveMapInstance.getZoom();
            // Mostrar marker solo cuando zoom <= 16 (cuando overlay completo es visible)
            if (currentZoom <= 16) {
                if (!interactiveMapInstance.hasLayer(centerMarker)) {
                    centerMarker.addTo(interactiveMapInstance);
                }
            } else {
                if (interactiveMapInstance.hasLayer(centerMarker)) {
                    interactiveMapInstance.removeLayer(centerMarker);
                }
            }
        }
        
        // Listener para cambios de zoom y movimiento
        interactiveMapInstance.on('zoomend moveend', function() {
            updateMarkerVisibility();
            // MutationObserver se encarga automáticamente de mantener la rotación
        });
        
        // Listener para resize de ventana
        let resizeTimeout;
        window.addEventListener('resize', function() {
            clearTimeout(resizeTimeout);
            resizeTimeout = setTimeout(function() {
                if (interactiveMapInstance) {
                    interactiveMapInstance.invalidateSize();
                    // MutationObserver se encarga automáticamente de mantener la rotación
                }
            }, 200);
        });
        
        // Check inicial
        updateMarkerVisibility();
    }

    // ============================================
    // Fancybox Initialization
    // ============================================
    function initFancybox() {
        if (typeof Fancybox !== 'undefined') {
            Fancybox.bind('[data-fancybox="gallery"]', {
                groupAll: true,
                Toolbar: {
                    display: {
                        left: ['infobar'],
                        middle: [],
                        right: ['slideshow', 'thumbs', 'close']
                    }
                },
                Thumbs: {
                    type: 'classic',
                    autoStart: false
                },
                Images: {
                    protected: true,
                    zoom: true
                },
                Html5video: {
                    autoplay: true,
                    controls: true,
                    muted: false,
                    playsInline: true,
                    video: {
                        controls: true,
                        autoplay: true
                    }
                },
                Video: {
                    autoplay: true
                },
                Carousel: {
                    infinite: true,
                    transition: 'slide'
                },
                // Enhanced animation options
                on: {
                    reveal: (fancybox, slide) => {
                        // Track gallery interaction with detailed info
                        const mediaType = slide.type === 'html5video' ? 'video' : 'imagen';
                        const caption = slide.caption || 'Sin título';
                        const imageUrl = slide.src || '';
                        const fileName = imageUrl.split('/').pop() || 'unknown';
                        const slideIndex = slide.index + 1; // 1-based index
                        const totalSlides = fancybox.items.length;
                        
                        trackEvent('gallery_view', {
                            event_category: 'Galeria',
                            event_label: fileName,
                            media_type: mediaType,
                            caption: caption,
                            image_url: imageUrl,
                            slide_number: slideIndex,
                            total_slides: totalSlides,
                            slide_position: slideIndex + ' de ' + totalSlides
                        });
                        
                        // Force layout recalculation when slide is revealed
                        if (slide.type === 'image') {
                            const img = slide.$el.querySelector('img');
                            if (img && !img.complete) {
                                img.addEventListener('load', () => {
                                    fancybox.update();
                                }, { once: true });
                            }
                        }
                    }
                }
            });
            
            // Bind ubicacion gallery with same settings
            Fancybox.bind('[data-fancybox="ubicacion"]', {
                groupAll: true,
                Toolbar: {
                    display: {
                        left: ['infobar'],
                        middle: [],
                        right: ['slideshow', 'thumbs', 'close']
                    }
                },
                Thumbs: {
                    type: 'classic',
                    autoStart: false
                },
                Images: {
                    protected: true,
                    zoom: true
                },
                Carousel: {
                    infinite: true,
                    transition: 'slide'
                },
                on: {
                    reveal: (fancybox, slide) => {
                        // Force layout recalculation when slide is revealed
                        if (slide.type === 'image') {
                            const img = slide.$el.querySelector('img');
                            if (img && !img.complete) {
                                img.addEventListener('load', () => {
                                    fancybox.update();
                                }, { once: true });
                            }
                        }
                    }
                }
            });
        }
    }

    // ============================================
    // Gallery Video Thumbnails
    // ============================================
    function initGalleryVideos() {
        const videoThumbs = document.querySelectorAll('.video-thumb-player');
        if (!videoThumbs.length || !('IntersectionObserver' in window)) return;

        // Solo descarga/reproduce los videos que están en pantalla
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.play().catch(() => {});
                } else {
                    entry.target.pause();
                }
            });
        }, { rootMargin: '200px 0px' });

        videoThumbs.forEach(video => {
            video.muted = true;
            video.playsInline = true;
            observer.observe(video);
        });
    }

    // ============================================
    // Floating Contact Button
    // ============================================
    function initFloatingContact() {
        const $floatingBtn = $('#floatingContact');

        $(window).on('scroll', function() {
            if ($(window).scrollTop() > window.innerHeight * 0.5) {
                $floatingBtn.addClass('visible');
            } else {
                $floatingBtn.removeClass('visible');
            }
        });
    }

    // ============================================
    // Smooth Scroll
    // ============================================
    function initSmoothScroll() {
        $('a[href^="#"]').on('click', function(e) {
            const href = this.getAttribute('href');
            
            // Ignorar enlaces con solo "#" o vacíos
            if (!href || href === '#' || href.length <= 1) {
                return;
            }
            
            const target = $(href);
            
            if (target.length) {
                e.preventDefault();
                $('html, body').stop().animate({
                    scrollTop: target.offset().top - 80
                }, 800, 'swing');
            }
        });
    }

    // ============================================
    // Mobile Menu Toggle
    // ============================================
    function initMobileMenu() {
        const $toggle = $('.mobile-menu-toggle');
        const $menu = $('.nav-menu');

        $toggle.on('click', function() {
            $(this).toggleClass('active');
            $menu.toggleClass('active');
        });

        // Close menu when clicking a link
        $('.nav-link').on('click', function() {
            $toggle.removeClass('active');
            $menu.removeClass('active');
        });

        // Close menu when clicking outside
        $(document).on('click', function(e) {
            if (!$(e.target).closest('.header').length) {
                $toggle.removeClass('active');
                $menu.removeClass('active');
            }
        });
    }

    // ============================================
    // Scroll Animations (Intersection Observer)
    // ============================================
    function initScrollAnimations() {
        if ('IntersectionObserver' in window) {
            document.documentElement.classList.add('js-reveal');
            const observerOptions = {
                threshold: 0.1,
                rootMargin: '0px 0px -50px 0px'
            };

            const observer = new IntersectionObserver(function(entries) {
                entries.forEach(function(entry) {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('animate-in');
                        observer.unobserve(entry.target);
                    }
                });
            }, observerOptions);

            // Observe sections
            const sections = document.querySelectorAll('section');
            sections.forEach(function(section) {
                section.style.opacity = '0';
                section.style.transform = 'translateY(30px)';
                section.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
                observer.observe(section);
            });

            // Add animate-in class styles
            const style = document.createElement('style');
            style.textContent = `
                .animate-in {
                    opacity: 1 !important;
                    transform: translateY(0) !important;
                }
            `;
            document.head.appendChild(style);
        }
    }

    // ============================================
    // Window Load Event
    // ============================================
    $(window).on('load', function() {
        // Remove any loading overlays or preloaders
        $('body').addClass('loaded');
    });

    // ============================================
    // Window Resize Event (Debounced)
    // ============================================
    let resizeTimer;
    $(window).on('resize', function() {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function() {
            // Handle responsive adjustments
            handleResponsive();
        }, 250);
    });

    function handleResponsive() {
        const windowWidth = $(window).width();
        
        // Close mobile menu on desktop
        if (windowWidth > 991) {
            $('.mobile-menu-toggle').removeClass('active');
            $('.nav-menu').removeClass('active');
        }
    }

    // ============================================
    // WhatsApp Click Tracking
    // ============================================
    function initWhatsAppTracking() {
        // Track all WhatsApp links
        $('a[href*="wa.me"], a[href*="whatsapp"], .btn-whatsapp, .btn-whatsapp-v2').on('click', function(e) {
            const buttonText = $(this).text().trim() || 'WhatsApp Button';
            const buttonLocation = $(this).closest('section').attr('id') || 'unknown';
            
            trackEvent('whatsapp_click', {
                event_category: 'Contacto',
                event_label: 'Click WhatsApp - ' + buttonLocation,
                button_text: buttonText,
                section: buttonLocation
            });
        });
        
        // Track floating contact button specifically
        $('#floatingContact').on('click', function(e) {
            trackEvent('whatsapp_click', {
                event_category: 'Contacto',
                event_label: 'Click WhatsApp - Botón Flotante',
                button_text: 'Floating Contact',
                section: 'floating'
            });
        });
    }

})(jQuery);
