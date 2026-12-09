// Vykreslení pro links.dickobraz.cz a tomas.dickobraz.cz (vzhled jako Black Friday landing).
// Měření, UTM, počítadlo kliků i odesílání e-mailu jsou stejné jako v app.js.
(function () {
    'use strict';

    var page = document.body.getAttribute('data-page');
    var pageConfig = window.SITE_CONFIG.pages[page];
    if (!pageConfig) {
        console.error('Neznámá stránka: ' + page);
        return;
    }

    // Některé stránky (zatím jen X) mají víc jazykových variant obsahu -
    // "config" níže je vždy ta aktuálně vybraná (jazyková) verze.
    var LANG_KEY = 'dickobraz_bio_lang';
    var currentLang = null;
    if (pageConfig.languages) {
        currentLang = pageConfig.defaultLanguage;
        try {
            var savedLang = localStorage.getItem(LANG_KEY);
            if (savedLang && pageConfig.languages[savedLang]) currentLang = savedLang;
        } catch (e) {}
    }

    var config;
    function resolveConfig() {
        if (pageConfig.languages) {
            config = Object.assign({ utmCampaign: pageConfig.utmCampaign }, pageConfig.languages[currentLang]);
            document.documentElement.lang = currentLang;
        } else {
            config = pageConfig;
        }
    }
    resolveConfig();

    var TRACKED_HOSTS = [
        'dickobraz.cz', 'www.dickobraz.cz',
        'dickobraz.com', 'www.dickobraz.com',
        'kartybezcenzury.cz', 'www.kartybezcenzury.cz',
        'blackfriday.dickobraz.cz', 'xmas.dickobraz.cz'
    ];
    var UTM_SOURCE = page === 'x' ? 'x' : 'instagram';

    // ---------- UTM ----------
    function withUtm(url, id) {
        var u;
        try {
            u = new URL(url, window.location.href);
        } catch (e) {
            return url;
        }
        if (TRACKED_HOSTS.indexOf(u.hostname) === -1) return url;
        u.searchParams.set('utm_source', UTM_SOURCE);
        u.searchParams.set('utm_medium', 'bio');
        u.searchParams.set('utm_campaign', config.utmCampaign);
        u.searchParams.set('utm_content', id);
        return u.toString();
    }

    // ---------- Session ID pro vlastní počítadlo ----------
    function getSessionId() {
        var key = 'dickobraz_bio_session';
        try {
            var s = sessionStorage.getItem(key);
            if (!s) {
                s = (window.crypto && crypto.randomUUID)
                    ? crypto.randomUUID()
                    : (Date.now().toString(36) + Math.random().toString(36).slice(2));
                sessionStorage.setItem(key, s);
            }
            return s;
        } catch (e) {
            return 'no-session-storage';
        }
    }

    function sendKlik(linkId) {
        var payload = JSON.stringify({ link_id: linkId, bio_page: page, session: getSessionId() });
        try {
            navigator.sendBeacon('/api/klik', new Blob([payload], { type: 'application/json' }));
        } catch (e) { /* tiché selhání, měření nesmí nic rozbít */ }
    }

    function trackClick(id) {
        try { if (window.fbq) fbq('trackCustom', 'BioClick', { odkaz: id, stranka: page }); } catch (e) {}
        try { if (window.gtag) gtag('event', 'bio_click', { link_id: id, bio_page: page }); } catch (e) {}
        sendKlik(id);
    }

    // ---------- Vykreslení obsahu (vzhled jako Black Friday landing) ----------
    function el(tag, className, html) {
        var e = document.createElement(tag);
        if (className) e.className = className;
        if (html !== undefined) e.innerHTML = html;
        return e;
    }

    var hlaskaCas = 0;
    function hlaska(text) {
        var h = document.querySelector('.hlaska');
        if (!h) { h = el('div', 'hlaska'); h.setAttribute('role', 'status'); document.body.appendChild(h); }
        h.textContent = text;
        h.classList.add('uka');
        clearTimeout(hlaskaCas);
        hlaskaCas = setTimeout(function () { h.classList.remove('uka'); }, 2400);
    }

    function zkopiruj(text) {
        var ok = false;
        try {
            var t = document.createElement('textarea');
            t.value = text; t.readOnly = true;
            t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
            document.body.appendChild(t);
            t.select(); t.setSelectionRange(0, 99);
            ok = document.execCommand('copy');
            t.remove();
        } catch (e) {}
        if (!ok && navigator.clipboard) { navigator.clipboard.writeText(text).catch(function () {}); ok = true; }
        return ok;
    }

    var BF = window.SITE_CONFIG.blackFriday;
    var bfKonec = BF ? new Date(BF.konec).getTime() : 0;
    function bfBezi() { return !!(BF && BF.zapnuto && Date.now() < bfKonec); }

    var VA = window.SITE_CONFIG.vanoce;
    var vaKonec = VA ? new Date(VA.konec).getTime() : 0;
    function vanoceBezi() {
        return !!(VA && VA.zapnuto && Date.now() < vaKonec && (VA.stranky || []).indexOf(page) !== -1 && !bfBezi());
    }

    function renderPaska(root) {
        var txt = bfBezi() ? 'Black Friday · −25 % na všechno · Pozor sleva · '
            : vanoceBezi() ? 'Doprava zdarma · Dorazí do Vánoc · Bez kódu · '
            : 'DickObraz · 18+ · Sprostý dárky · ';
        var p = el('div', 'paska');
        p.setAttribute('aria-hidden', 'true');
        p.appendChild(el('div', '', new Array(9).join(txt)));
        document.body.insertBefore(p, root);
    }

    function renderHero(root) {
        var wrap = el('header', 'hero');
        if (config.hero.image) {
            var foto = el('div', 'foto');
            var img = el('img');
            img.src = config.hero.image;
            img.alt = 'Tomáš Horych';
            foto.appendChild(img);
            foto.appendChild(el('span', '', '🍆'));
            wrap.appendChild(foto);
        }
        var nadpis = config.hero.title === 'DickObraz' ? 'Dick<b>Obraz</b>' : config.hero.title;
        wrap.appendChild(el('h1', 'anton', nadpis));
        wrap.appendChild(el('p', '', config.hero.description));
        wrap.appendChild(el('span', 'vek', '18+'));
        root.appendChild(wrap);
    }

    function kodBox(discount) {
        var b = el('button', 'kod', '<b>' + discount.code + '</b><small>' + discount.label + '<br>ťukni a zkopíruj</small>');
        b.type = 'button';
        b.addEventListener('click', function () {
            if (zkopiruj(discount.code)) {
                hlaska('Kód ' + discount.code + ' je zkopírovaný');
                b.classList.remove('ok'); void b.offsetWidth; b.classList.add('ok');
            }
        });
        return b;
    }

    function emailCaptureBox(capture) {
        var wrap = el('form', 'mail');
        wrap.appendChild(el('h2', 'anton', capture.title));
        if (capture.description) wrap.appendChild(el('p', '', capture.description));

        var row = el('div', 'radek');
        var input = document.createElement('input');
        input.type = 'email';
        input.required = true;
        input.autocomplete = 'email';
        input.placeholder = 'tvuj@email.cz';
        input.setAttribute('aria-label', 'Tvůj e-mail');
        var btn = document.createElement('button');
        btn.type = 'submit';
        btn.textContent = 'Chci slevu';
        row.appendChild(input);
        row.appendChild(btn);
        wrap.appendChild(row);
        var msg = el('p', 'zprava', '');
        wrap.appendChild(msg);

        wrap.addEventListener('submit', function (e) {
            e.preventDefault();
            var email = input.value.trim();
            if (!email) return;
            btn.disabled = true;
            input.disabled = true;
            btn.textContent = 'Posílám…';
            msg.textContent = '';
            msg.className = 'zprava';

            fetch('/api/subscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email, bio_page: page })
            })
                .then(function (res) {
                    if (!res.ok) throw new Error('subscribe failed');
                    return res.json();
                })
                .then(function () {
                    trackClick(capture.id || 'email-capture');
                    wrap.innerHTML = '';
                    wrap.appendChild(el('p', 'hotovo', '✅ Hotovo! Slevu ti za chvíli pošlu na e-mail.'));
                })
                .catch(function () {
                    btn.disabled = false;
                    input.disabled = false;
                    btn.textContent = 'Chci slevu';
                    msg.className = 'zprava chyba';
                    msg.textContent = 'Něco se nepovedlo, zkus to prosím znovu.';
                });
        });
        return wrap;
    }

    function dve(n) { return (n < 10 ? '0' : '') + n; }
    function odpocet(cil, konec) {
        konec = konec || bfKonec;
        function tik() {
            var z = Math.max(0, konec - Date.now());
            if (!z) { location.reload(); return; }
            var d = Math.floor(z / 864e5), h = Math.floor(z / 36e5) % 24, m = Math.floor(z / 6e4) % 60, s = Math.floor(z / 1e3) % 60;
            cil.textContent = (d ? d + ' d ' : '') + dve(h) + ':' + dve(m) + ':' + dve(s);
        }
        tik();
        setInterval(tik, 1000);
    }

    function bfBox() {
        var wrap = el('section', 'bf');
        wrap.appendChild(el('div', 'bf-stitek', 'Právě teď'));
        wrap.appendChild(el('h2', 'anton', 'Black Friday.<br><b>−25 % na všechno.</b>'));
        wrap.appendChild(el('p', '', 'Zadej kód v košíku. Platí na celý e-shop kromě balíčků.'));
        var kod = kodBox({ code: BF.kod, label: 'Slevový kód' });
        kod.classList.add('velky');
        wrap.appendChild(kod);
        var cas = el('p', 'bf-cas', 'Končí za <b></b>');
        wrap.appendChild(cas);
        odpocet(cas.querySelector('b'));
        var a = document.createElement('a');
        a.href = withUtm(BF.url, 'black-friday');
        a.target = '_blank';
        a.rel = 'noopener';
        a.className = 'bf-cta';
        a.textContent = 'Vybrat dárek se slevou →';
        a.addEventListener('click', function () {
            if (zkopiruj(BF.kod)) hlaska('Kód ' + BF.kod + ' je zkopírovaný, vlož ho v košíku');
            trackClick('black-friday');
        });
        wrap.appendChild(a);
        return wrap;
    }

    // Vánoční blok: doprava zdarma bez kódu, odkaz na xmas.dickobraz.cz.
    function vanoceBox() {
        var wrap = el('section', 'bf xm');
        wrap.appendChild(el('div', 'bf-stitek', 'Do 20. 12.'));
        var darek1 = el('img', 'xm-darek xm-d1'); darek1.src = '/assets/xmas/darek.svg'; darek1.alt = '';
        var darek2 = el('img', 'xm-darek xm-d2'); darek2.src = '/assets/xmas/darek2.svg'; darek2.alt = '';
        wrap.appendChild(darek1);
        wrap.appendChild(darek2);
        wrap.appendChild(el('h2', 'pix', 'Doprava<br><b>zdarma</b>'));
        wrap.appendChild(el('p', '', 'Na <strong>Karty bez cenzury</strong> nebo na <strong>jakékoliv 3 omalovánky</strong>. Bez kódu, v košíku se odemkne sama.'));
        wrap.appendChild(el('p', 'xm-garance', '🎄 Objednáš do 20. 12., dorazí do Vánoc.'));
        var cas = el('p', 'bf-cas', 'Končí za <b></b>');
        wrap.appendChild(cas);
        odpocet(cas.querySelector('b'), vaKonec);
        var a = document.createElement('a');
        a.href = withUtm(VA.url, 'vanoce');
        a.target = '_blank';
        a.rel = 'noopener';
        a.className = 'bf-cta';
        a.textContent = 'Vybrat dárky →';
        a.addEventListener('click', function () { trackClick('vanoce'); });
        wrap.appendChild(a);
        wrap.appendChild(el('p', 'xm-male', 'Platí při výběru přepravy GLS. Nelze kombinovat s jinými akcemi ani slevami.'));
        return wrap;
    }

    // Pixelový Santa se sobem-lilkem, co přeletí přes stránku.
    function renderSanta() {
        var s = el('div', 'x-santa', '<img src="/assets/xmas/sane.svg" alt=""><img src="/assets/xmas/sob.svg" alt="" class="x-sob">');
        s.setAttribute('aria-hidden', 'true');
        document.body.appendChild(s);
    }

    function renderDiscount(root) {
        if (bfBezi()) { root.appendChild(bfBox()); return; }
        if (vanoceBezi()) { root.appendChild(vanoceBox()); return; }
        if (config.emailCapture) root.appendChild(emailCaptureBox(config.emailCapture));
        else if (config.discount) root.appendChild(kodBox(config.discount));
    }

    function renderLinks(root) {
        var list = el('nav', 'odkazy');
        config.links.forEach(function (link) {
            var a = document.createElement('a');
            a.href = link.noUtm ? link.url : withUtm(link.url, link.id);
            a.target = '_blank';
            a.rel = 'noopener';
            // Odkazy mimo DickObraz (rozhovor, knížka, partneři) jsou tmavé, ať se odliší.
            a.className = 'odkaz' + (link.noUtm || link.color ? ' tmavy' : '');
            if (link.emoji) {
                a.appendChild(el('span', 'emoji', link.emoji));
            } else if (link.img) {
                var img = el('img');
                img.src = link.img;
                img.alt = '';
                img.loading = 'lazy';
                a.appendChild(img);
            }
            a.appendChild(el('span', 't', link.title));
            a.appendChild(el('span', 's', '→'));
            var doEshopu = !link.noUtm && !link.color && /dickobraz\.cz/.test(link.url);
            a.addEventListener('click', function () {
                if (doEshopu && bfBezi() && zkopiruj(BF.kod)) hlaska('Kód ' + BF.kod + ' je zkopírovaný, vlož ho v košíku');
                trackClick(link.id);
            });
            list.appendChild(a);
            if (link.discount) list.appendChild(kodBox(link.discount));
        });
        root.appendChild(list);
    }

    function renderFooter(root) {
        if (config.footerLink) {
            var a = document.createElement('a');
            a.href = withUtm(config.footerLink.url, config.footerLink.id);
            a.target = '_blank';
            a.rel = 'noopener';
            a.className = 'eshop';
            a.textContent = config.footerLink.label;
            a.addEventListener('click', function () { trackClick(config.footerLink.id); });
            root.appendChild(a);
        }
        root.appendChild(el('footer', '', 'Made by DickObraz © 2026'));
    }

    function render() {
        var root = document.getElementById('page-content');
        root.innerHTML = '';
        renderHero(root);
        renderDiscount(root);
        renderLinks(root);
        renderFooter(root);
    }

    // ---------- Padající lilky + hra na naklánění ----------
    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function createEggplantRain() {
        var container = document.getElementById('lilek-layer');
        if (!container) return;

        var isMobile = window.innerWidth <= 640;
        // O Vánocích padá sníh (a sem tam lilek).
        var snih = vanoceBezi();
        var bgCount = isMobile ? 25 : 100;
        var fgCount = isMobile ? 18 : 80;

        for (var i = 0; i < bgCount; i++) {
            var epBg = document.createElement('div');
            epBg.innerText = snih ? '' : '🍆';
            epBg.className = 'falling-eggplant falling-eggplant-bg' + (snih ? ' vlocka' : '');
            epBg.style.left = Math.random() * 100 + 'vw';
            epBg.style.fontSize = Math.random() * 20 + 20 + 'px';
            epBg.style.animationDuration = Math.random() * 2.5 + 2.5 + 's';
            epBg.style.animationDelay = Math.random() * 2 + 's';
            container.appendChild(epBg);
            epBg.addEventListener('animationend', function () { this.remove(); });
        }

        for (var j = 0; j < fgCount; j++) {
            var epFg = document.createElement('div');
            epFg.innerText = snih ? (j % 6 ? '' : '🍆') : '🍆';
            epFg.className = 'falling-eggplant falling-eggplant-fg' + (snih && j % 6 ? ' vlocka' : '');
            epFg.style.left = Math.random() * 100 + 'vw';
            epFg.style.fontSize = Math.random() * 30 + 40 + 'px';
            epFg.style.animationDuration = Math.random() * 1.5 + 1 + 's';
            epFg.style.animationDelay = Math.random() * 2 + 's';
            container.appendChild(epFg);
            epFg.addEventListener('animationend', function () { this.remove(); });
        }

        setTimeout(function () {
            var mainChar = document.getElementById('doodle-char');
            if (!mainChar) return;
            mainChar.style.opacity = '1';
            startMainGameLogic();
        }, 2500);
    }

    var doodle, posY = 0, posX = 0, targetPosX = 0, velocityY = 0;
    var gravity = 0.4, jumpStrength = -10, gameActive = false;

    function startMainGameLogic() {
        gameActive = true;
        update();
    }

    function update() {
        if (!gameActive) return;
        velocityY += gravity;
        posY += velocityY;
        if (posY > 0) { posY = 0; velocityY = jumpStrength * 0.6; }
        posX += (targetPosX - posX) * 0.1;
        var limit = (window.innerWidth / 2) - 40;
        posX = Math.max(-limit, Math.min(limit, posX));
        doodle.style.transform = 'translate(calc(-50% + ' + posX + 'px), ' + posY + 'px)';
        requestAnimationFrame(update);
    }

    function handleOrientation(event) {
        if (!gameActive) return;
        var tilt = event.gamma;
        targetPosX = tilt * 6;
    }

    window.requestGyroPermission = function () {
        if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
            DeviceOrientationEvent.requestPermission().then(function (permissionState) {
                if (permissionState === 'granted') {
                    window.addEventListener('deviceorientation', handleOrientation);
                    document.getElementById('gyro-btn').style.display = 'none';
                }
            }).catch(function (error) { console.error(error); });
        } else {
            window.addEventListener('deviceorientation', handleOrientation);
            document.getElementById('gyro-btn').style.display = 'none';
        }
    };

    window.addEventListener('touchstart', function () { if (gameActive) velocityY = jumpStrength; });
    window.addEventListener('mousedown', function () { if (gameActive) velocityY = jumpStrength; });

    // ---------- Start ----------
    window.addEventListener('DOMContentLoaded', function () {
        if (vanoceBezi()) {
            document.documentElement.classList.add('xmas');
            document.querySelector('meta[name=theme-color]').setAttribute('content', '#0a2117');
            if (!reducedMotion) renderSanta();
        }
        renderPaska(document.getElementById('page-content'));
        render();
        doodle = document.getElementById('doodle-char');
        sendKlik('pageview');
        if (!reducedMotion) {
            createEggplantRain();
        }
    });
})();
