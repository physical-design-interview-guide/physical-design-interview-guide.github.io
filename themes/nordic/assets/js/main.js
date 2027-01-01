/* ================================================
   Physical Design Interview Guide — Hugo Theme JS
   ================================================ */

/* ---------- Dark / Light theme toggle ---------- */
(function () {
  var root  = document.documentElement;
  var saved = localStorage.getItem('theme') || 'light';
  root.setAttribute('data-theme', saved);

  window.toggleTheme = function () {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
    // Sync Giscus comments iframe to match site theme
    var giscus = document.querySelector('iframe.giscus-frame');
    if (giscus && giscus.contentWindow) {
      giscus.contentWindow.postMessage(
        { giscus: { setConfig: { theme: next } } },
        'https://giscus.app'
      );
    }
  };
})();

document.addEventListener('DOMContentLoaded', function () {

  /* ---------- Mobile menu toggle ---------- */
  var toggle = document.querySelector('.menu-toggle');
  var nav    = document.querySelector('.main-navigation');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var expanded = nav.classList.toggle('toggled');
      toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    });
  }

  /* ---------- Search box toggle ---------- */
  var searchBtn = document.querySelector('.search-toggle');
  var searchBox = document.querySelector('.search-box-wrapper');
  if (searchBtn && searchBox) {
    searchBtn.addEventListener('click', function (e) {
      e.preventDefault();
      searchBox.classList.toggle('open');
      if (searchBox.classList.contains('open')) {
        searchBox.querySelector('input').focus();
      }
    });
  }

  /* ---------- Close search / mobile menu on Escape ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (searchBox && searchBox.classList.contains('open')) {
        searchBox.classList.remove('open');
      }
      if (nav && nav.classList.contains('toggled')) {
        nav.classList.remove('toggled');
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
      }
    }
  });

  /* ---------- Active nav tab highlight ---------- */
  var currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
  var highlightedAny = false;

  document.querySelectorAll('.main-navigation ul li a').forEach(function (link) {
    var linkPath = new URL(link.href, window.location.origin).pathname.replace(/\/+$/, '') || '/';
    if (linkPath === currentPath || (linkPath !== '/' && currentPath.indexOf(linkPath) === 0)) {
      link.classList.add('active');
      highlightedAny = true;
    }
  });

  /* On a post page no category tab matches — restore last visited category tab */
  if (!highlightedAny && currentPath.indexOf('/posts/') !== -1) {
    var lastCat = localStorage.getItem('lastLabel'); /* e.g. "cts" */
    if (lastCat) {
      document.querySelectorAll('.main-navigation ul li a').forEach(function (link) {
        var linkPath = new URL(link.href, window.location.origin).pathname.replace(/\/+$/, '');
        /* match /categories/cts → lastLabel "cts" */
        if (linkPath === '/categories/' + lastCat) {
          link.classList.add('active');
        }
      });
    }
  }

  /* ---------- Dynamic posts sidebar ---------- */
  /* Use requestIdleCallback so 24KB index.json fetch doesn't block render */
  if ('requestIdleCallback' in window) {
    requestIdleCallback(loadDynamicPostsWidget, { timeout: 3000 });
  } else {
    setTimeout(loadDynamicPostsWidget, 500);
  }

  /* ---------- Reviewed progress tracker (localStorage only) ---------- */
  initReviewedTracker();

  /* ---------- Sidebar instant live filter ---------- */
  initSidebarFilter();

  /* ---------- Copyright year ---------- */
  var yr = document.getElementById('creditsyear');
  if (yr) yr.textContent = new Date().getFullYear();
});

function getReviewedSet() {
  try {
    var raw = JSON.parse(localStorage.getItem('reviewedPosts') || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch (e) {
    return [];
  }
}

function saveReviewedSet(arr) {
  try {
    localStorage.setItem('reviewedPosts', JSON.stringify(arr));
  } catch (e) { /* storage unavailable */ }
}

function syncReviewedUI() {
  var reviewed = getReviewedSet();
  var set = {};
  reviewed.forEach(function (k) { set[k] = true; });

  /* Mark post cards and sidebar items */
  document.querySelectorAll('[data-post-key]').forEach(function (el) {
    var key = el.getAttribute('data-post-key');
    var mark = el.querySelector('.reviewed-mark');
    if (mark) mark.hidden = !set[key];
    el.classList.toggle('is-reviewed', Boolean(set[key]));
  });

  /* Update single post toggle button */
  document.querySelectorAll('[data-review-key]').forEach(function (btn) {
    var key = btn.getAttribute('data-review-key');
    var active = Boolean(set[key]);
    btn.classList.toggle('is-reviewed', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    var label = btn.querySelector('.review-btn-label');
    if (label) label.textContent = active ? 'Reviewed' : 'Mark as reviewed';
  });

  /* Update sidebar progress counter */
  var prog = document.getElementById('reviewed-progress');
  var items = document.querySelectorAll('#dynamic-posts-list li[data-post-key]');
  if (prog) {
    if (items.length === 0) {
      prog.hidden = true;
    } else {
      var done = 0;
      items.forEach(function (li) {
        if (set[li.getAttribute('data-post-key')]) done++;
      });
      prog.textContent = 'Reviewed: ' + done + ' / ' + items.length;
      prog.hidden = false;
    }
  }
}

function initReviewedTracker() {
  document.querySelectorAll('[data-review-key]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-review-key');
      var list = getReviewedSet();
      var idx = list.indexOf(key);
      if (idx === -1) list.push(key);
      else list.splice(idx, 1);
      saveReviewedSet(list);
      syncReviewedUI();
    });
  });
  syncReviewedUI();
}

function applySidebarFilter() {
  var input = document.getElementById('sidebar-filter');
  var listEl = document.getElementById('dynamic-posts-list');
  var emptyEl = document.getElementById('sidebar-filter-empty');
  if (!input || !listEl) return;

  var q = input.value.trim().toLowerCase();
  var items = listEl.querySelectorAll('li[data-post-key]');
  var visible = 0;
  items.forEach(function (li) {
    var match = !q || (li.textContent || '').toLowerCase().indexOf(q) !== -1;
    li.hidden = !match;
    if (match) visible++;
  });
  if (emptyEl) {
    emptyEl.hidden = !(q && items.length > 0 && visible === 0);
  }
}

function initSidebarFilter() {
  var input = document.getElementById('sidebar-filter');
  if (!input) return;
  input.addEventListener('input', applySidebarFilter);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && input.value) {
      input.value = '';
      applySidebarFilter();
    }
  });
}

/* ---------- Dynamic posts list in sidebar ---------- */
function loadDynamicPostsWidget() {
  var listTitle = document.getElementById('dynamic-list-title');
  var listEl    = document.getElementById('dynamic-posts-list');
  if (!listEl) return;

  var path  = window.location.pathname;
  var label = null;

  /* Category page: /categories/cts/ or /categories/cts/page/2/ → label = "cts" */
  if (path.indexOf('/categories/') !== -1) {
    var parts = path.split('/categories/');
    var seg = parts[1].split('/')[0];
    label = decodeURIComponent(seg || '').toLowerCase();
    if (label) localStorage.setItem('lastLabel', label);
  }

  /* Homepage: clear saved label */
  if (path === '/' || path === '/index.html') {
    localStorage.removeItem('lastLabel');
    label = null;
  }

  /* Single post: use last visited category */
  if (!label && path.indexOf('/posts/') !== -1) {
    label = localStorage.getItem('lastLabel');
  }

  /* Update sidebar title */
  if (listTitle) {
    if (label) {
      var display = label.replace(/-/g, ' ').replace(/\b\w/g, function(c){ return c.toUpperCase(); });
      listTitle.textContent = 'Questions in "' + display + '"';
    } else {
      listTitle.textContent = 'All Questions';
    }
  }

  /* If list is already statically rendered and we're not narrowing a single post by saved category, keep it as-is */
  var hasStaticItems = listEl.dataset.static === 'true';
  var isCategoryPage = path.indexOf('/categories/') !== -1;
  if (hasStaticItems && (!label || isCategoryPage)) {
    return;
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  fetch('/index.json')
    .then(function (r) { return r.json(); })
    .then(function (posts) {
      var filtered = posts;

      if (label) {
        filtered = posts.filter(function (p) {
          if (!p.categories) return false;
          return p.categories.some(function (c) {
            /*
             * Fix issue 4: normalize category to lowercase-hyphenated slug
             * "Signal-Integrity" -> "signal-integrity" matches URL slug "signal-integrity"
             * "General-Concepts" -> "general-concepts" matches "general-concepts"
             * "General Concepts" -> "general-concepts" matches "general-concepts"
             */
            var slug = c.toLowerCase().replace(/\s+/g, '-');
            return slug === label;
          });
        });
      }

      if (filtered.length === 0) {
        if (!hasStaticItems) {
          listEl.innerHTML = '<li style="padding-left:0">No posts found.</li>';
        }
        return;
      }

      listEl.innerHTML = filtered.map(function (p) {
        return '<li data-post-key="' + esc(p.permalink) + '"><a href="' + esc(p.permalink) + '">' + esc(p.title) + '</a><span class="reviewed-mark" hidden title="Reviewed">✓</span></li>';
      }).join('');
      syncReviewedUI();
      applySidebarFilter();
    })
    .catch(function () {
      if (!hasStaticItems) {
        listEl.innerHTML = '<li>Could not load posts.</li>';
      }
    });
}

/* ---------- Post ads: load only desktop OR mobile script ---------- */
function loadPostAds() {
  var adContainer = document.getElementById('post-ad-container');
  if (!adContainer) return;

  var isMobile = window.innerWidth <= 768;
  var s = document.createElement('script');
  s.async = true;

  if (!isMobile) {
    if (adContainer.dataset.desktopContainerId) {
      var inner = document.createElement('div');
      inner.id = adContainer.dataset.desktopContainerId;
      adContainer.appendChild(inner);
    }
    s.setAttribute('data-cfasync', 'false');
    s.src = adContainer.dataset.desktopSrc;
    adContainer.appendChild(s);
  } else {
    /* Delay mobile adOptions update briefly so sidebar ad finishes reading its own global atOptions */
    setTimeout(function () {
      var prevOpts = window.atOptions;
      window.atOptions = {
        key:    adContainer.dataset.mobileKey,
        format: 'iframe',
        height: 250,
        width:  300,
        params: {}
      };
      s.onload = s.onerror = function () { window.atOptions = prevOpts; };
      s.src = adContainer.dataset.mobileSrc;
      adContainer.appendChild(s);
    }, 300);
  }
}

window.addEventListener('load', function () {
  loadPostAds();

  /* Fix ad iframes missing title — Adsterra injects iframes without title attr */
  setTimeout(function() {
    document.querySelectorAll('iframe:not([title])').forEach(function(f, i) {
      f.setAttribute('title', 'Advertisement ' + (i + 1));
      f.setAttribute('aria-label', 'Advertisement');
    });
  }, 2000);

  /* Monetag loaded directly in baseof.html for bot verification */
});

/* Disable right-click and copy — runs immediately, before DOM ready check */
document.addEventListener('contextmenu', function(e) { e.preventDefault(); });
document.addEventListener('keydown', function(e) {
  var k = (e.key || '').toLowerCase();
  if (e.ctrlKey && (k === 'c' || k === 'a' || k === 'x' || k === 'u' || k === 's')) {
    e.preventDefault();
  }
});