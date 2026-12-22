(function () {
  // ---- Theme toggle ----
  var toggle = document.getElementById('themeToggle');
  var root = document.body;

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    if (toggle) toggle.textContent = theme === 'dark' ? 'Day' : 'Night';
  }

  var saved = 'light';
  try {
    saved = localStorage.getItem('fb-theme') || 'light';
  } catch (e) {}
  applyTheme(saved);

  if (toggle) {
    toggle.addEventListener('click', function () {
      var current = root.getAttribute('data-theme');
      var next = current === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try {
        localStorage.setItem('fb-theme', next);
      } catch (e) {}
    });
  }

  // ---- Sticky header: condense once the page has scrolled ----
  var header = document.querySelector('header');
  if (header) {
    var lastState = false;
    var onScroll = function () {
      var scrolled = window.scrollY > 24;
      if (scrolled !== lastState) {
        header.classList.toggle('is-scrolled', scrolled);
        lastState = scrolled;
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // ---- FAQ accordion ----
  // Progressive enhancement only: the collapsed look in styles.css is
  // scoped to body.js-ready, which this script adds. If this script
  // never runs, every FAQ answer stays fully visible by default.
  root.classList.add('js-ready');

  var faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach(function (item) {
    var h3 = item.querySelector('h3');
    if (!h3) return;
    h3.setAttribute('role', 'button');
    h3.setAttribute('tabindex', '0');
    h3.setAttribute('aria-expanded', 'false');

    var toggleItem = function () {
      var isOpen = item.classList.toggle('is-open');
      h3.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    };

    h3.addEventListener('click', toggleItem);
    h3.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleItem();
      }
    });
  });

  // ---- "Right Now" items: each <li> can carry data-from and/or
  // data-until (YYYY-MM-DD). Anything outside that window today gets
  // hidden automatically, no manual cleanup needed. If every item in
  // a given box ends up hidden, the whole box hides itself rather
  // than showing an empty "Right Now" with nothing under it. To add
  // something new, just add a new <li> with its own dates (or none,
  // for something open ended) in the HTML.
  var currentLists = document.querySelectorAll('.current-list');
  currentLists.forEach(function (list) {
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var items = list.querySelectorAll('li');
    var anyVisible = false;

    items.forEach(function (li) {
      var from = li.getAttribute('data-from');
      var until = li.getAttribute('data-until');
      var show = true;
      if (from && today < new Date(from + 'T00:00:00')) show = false;
      if (until && today > new Date(until + 'T00:00:00')) show = false;
      li.style.display = show ? '' : 'none';
      if (show) anyVisible = true;
    });

    var box = list.closest('.current-box');
    if (box) box.style.display = anyVisible ? '' : 'none';
  });

  // ---- Photo lightbox: click any site photo to see it larger ----
  // Purely opt in, nothing opens on its own. Closes on click outside,
  // the close button, or Escape.
  var photos = document.querySelectorAll('.site-photo');
  if (photos.length) {
    var overlay = document.createElement('div');
    overlay.className = 'lightbox-overlay';
    overlay.innerHTML =
      '<button type="button" class="lightbox-close" aria-label="Close">&times;</button>' +
      '<img alt="">';
    document.body.appendChild(overlay);

    var overlayImg = overlay.querySelector('img');
    var closeBtn = overlay.querySelector('.lightbox-close');

    var openLightbox = function (src, alt) {
      overlayImg.src = src;
      overlayImg.alt = alt || '';
      overlay.classList.add('is-open');
    };
    var closeLightbox = function () {
      overlay.classList.remove('is-open');
    };

    photos.forEach(function (img) {
      img.addEventListener('click', function () {
        openLightbox(img.getAttribute('src'), img.getAttribute('alt'));
      });
    });
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeLightbox();
    });
    closeBtn.addEventListener('click', closeLightbox);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeLightbox();
    });
  }

  // ---- Region-aware pricing ----
  // Every price on the site is shown at a default ("home") level, with
  // optional higher ("premium") and lower ("accessible") versions in
  // data-price-a / data-price-c on a <span class="fx-price">. We guess
  // a visitor's country from their IP via a small, free, no-key lookup
  // and swap the text client side. If the lookup fails, is slow, or JS
  // doesn't run at all, everyone just sees the default price already
  // sitting in the page, so this never breaks anything.
  var fxEls = document.querySelectorAll('.fx-price');
  if (fxEls.length) {
    var PREMIUM_COUNTRIES = ['CH', 'NO', 'LI', 'IS', 'LU'];
    var ACCESSIBLE_COUNTRIES = [
      'IN', 'PK', 'BD', 'NP', 'LK', 'MM', 'KH', 'LA', 'VN', 'PH', 'ID', 'MN',
      'NG', 'KE', 'ET', 'GH', 'TZ', 'UG', 'SN', 'MA', 'EG', 'TN', 'DZ',
      'HN', 'NI', 'GT', 'SV', 'BO', 'ZW', 'ZM', 'MZ', 'MW', 'RW', 'CM',
      'CI', 'BJ', 'BF', 'ML', 'NE', 'TD', 'MG', 'HT'
    ];

    var applyTier = function (tier) {
      if (tier !== 'a' && tier !== 'c') return;
      fxEls.forEach(function (el) {
        var text = el.getAttribute('data-price-' + tier);
        if (text) el.textContent = text;
      });
    };

    var tierFromCountry = function (cc) {
      if (!cc) return 'b';
      if (PREMIUM_COUNTRIES.indexOf(cc) !== -1) return 'a';
      if (ACCESSIBLE_COUNTRIES.indexOf(cc) !== -1) return 'c';
      return 'b';
    };

    // Someone travelling rarely changes their phone or laptop's
    // system language, so a Norwegian or Swiss visitor browsing from
    // abroad usually still shows up as "nb-NO" or "de-CH" here even
    // while their IP says otherwise. We only ever use this to move a
    // visitor UP to the premium tier, never down, so it can only ever
    // give someone a fairer price, never a worse one.
    var PREMIUM_LANGS = [
      'nb', 'nn', 'no', 'is', 'lb',
      'nb-no', 'nn-no', 'is-is', 'lb-lu',
      'de-ch', 'fr-ch', 'it-ch', 'rm-ch'
    ];
    var tierRank = { c: 0, b: 1, a: 2 };
    var languageSuggestsPremium = function () {
      var langs = (navigator.languages && navigator.languages.length)
        ? navigator.languages
        : [navigator.language || ''];
      for (var i = 0; i < langs.length; i++) {
        if (PREMIUM_LANGS.indexOf(String(langs[i]).toLowerCase()) !== -1) {
          return true;
        }
      }
      return false;
    };
    var combineWithLanguage = function (tier) {
      if (languageSuggestsPremium() && tierRank['a'] > tierRank[tier]) {
        return 'a';
      }
      return tier;
    };

    var CACHE_KEY = 'fb-price-tier';
    var CACHE_AT_KEY = 'fb-price-tier-at';
    var CACHE_MS = 24 * 60 * 60 * 1000;
    var cachedTier = null;
    try {
      var at = parseInt(localStorage.getItem(CACHE_AT_KEY) || '0', 10);
      if (at && Date.now() - at < CACHE_MS) {
        cachedTier = localStorage.getItem(CACHE_KEY);
      }
    } catch (e) {}

    if (cachedTier) {
      applyTier(combineWithLanguage(cachedTier));
    } else {
      fetch('https://get.geojs.io/v1/ip/country.json')
        .then(function (r) {
          return r.json();
        })
        .then(function (data) {
          var tier = tierFromCountry(data && data.country);
          applyTier(combineWithLanguage(tier));
          try {
            localStorage.setItem(CACHE_KEY, tier);
            localStorage.setItem(CACHE_AT_KEY, String(Date.now()));
          } catch (e) {}
        })
        .catch(function () {
          // Lookup failed: leave the default prices already in the page.
        });
    }
  }
})();
