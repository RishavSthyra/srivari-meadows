function srivariWhenLoaded(callback) { if (document.readyState === 'complete') callback(); else window.addEventListener('load', callback, {once:true}); }
/* Vara Prasad Constructions — Editorial Scripts */

/* ── Shared globals (available to all page scripts) ─────── */
async function submitSrivariEnquiry($form, $btn, payload, redirect) {
  if ($form.data('srivariSending')) return;
  $form.data('srivariSending', true);
  var original = $btn.html();
  var $error = $form.find('.submission-error');
  if (!$error.length) {
    $error = $('<div class="submission-error" role="alert" tabindex="-1"></div>')
      .css({ color: '#a32020', background: '#fff4f4', padding: '10px', marginTop: '10px', width: '100%', flexBasis: '100%', fontSize: '14px' })
      .appendTo($form);
  }
  $error.hide().text('');
  $btn.prop('disabled', true).text('Sending...');
  try {
    // Keep the same ID when retrying an unchanged submission after a timeout.
    var signature = JSON.stringify(payload);
    var pending = $form.data('srivariPending');
    if (!pending || pending.signature !== signature) {
      pending = { signature: signature, leadId: crypto.randomUUID() };
      $form.data('srivariPending', pending);
    }
    var response = await fetch('/api/leads', {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({}, payload, { leadId: pending.leadId })),
      signal: AbortSignal.timeout(25000)
    });
    var result = await response.json();
    if (!response.ok || result.ok !== true || result.leadId !== pending.leadId) {
      throw new Error(result.error || 'We could not confirm your enquiry was saved. Please try again.');
    }
    window.location.href = redirect;
  } catch (error) {
    $error.text(error.name === 'TimeoutError' || error instanceof TypeError
      ? 'We could not confirm your enquiry was saved. Please check your connection and try again.'
      : error.message).show().trigger('focus');
    $btn.prop('disabled', false).html(original);
    $form.data('srivariSending', false);
  }
}

/* ── Clean URL → section scroll ─────────────────────────────
   Handles paths like /specifications, /gallery, /location etc.
   served by .htaccess → index.html, then scrolls to the section.
   ─────────────────────────────────────────────────────────── */
(function () {
  var section = window.location.pathname.replace(/^\//, '').replace(/\/$/, '');
  if (!section) return;
  var el = document.getElementById(section);
  if (!el) return;
  /* Replace the path with a hash so bookmarks/back button stay meaningful */
  history.replaceState(null, '', '/' + section);
  /* Wait for DOM + images to settle before scrolling */
  srivariWhenLoaded(function () {
    setTimeout(function () {
      var offset = el.getBoundingClientRect().top + window.pageYOffset - 70;
      window.scrollTo({ top: offset, behavior: 'smooth' });
    }, 300);
  });
})();

function getUTMParams() {
  var p = new URLSearchParams(window.location.search);
  return {
    utm_source:   p.get('utm_source')   || '',
    utm_medium:   p.get('utm_medium')   || '',
    utm_network:  p.get('utm_network')  || '',
    utm_campaign: p.get('utm_campaign') || '',
    utm_adgroup:  p.get('utm_adgroup')  || '',
    utm_ad:       p.get('utm_ad')       || '',
    utm_term:     p.get('utm_term')     || '',
    utm_search:   p.get('utm_search')   || ''
  };
}
/* ─────────────────────────────────────────────────────────── */

$(function () {

  /* Preloader */
  $(window).on('load', function () {
    setTimeout(() => $('#preloader').fadeOut(600, function () { $(this).remove(); }), 400);
  });
  setTimeout(() => $('#preloader').fadeOut(600, function () { $(this).remove(); }), 2800);

  /* AOS (kept for legacy) */
  AOS.init({ duration: 1000, easing: 'ease-out-cubic', once: true, offset: 100 });

  /* Year */
  $('#year').text(new Date().getFullYear());

  /* ============================================
     SPLIT-TEXT — wrap each line of .split-reveal
     headlines so words can translate up
     ============================================ */
  $('.split-reveal').each(function () {
    const $el = $(this);
    const html = $el.html();
    // Split on <br> if present, else by sentence end
    let lines;
    if (html.indexOf('<br>') > -1 || html.indexOf('<br/>') > -1) {
      lines = html.split(/<br\s*\/?>/i);
    } else {
      // Wrap entire content as one line — animation still works
      lines = [html];
    }
    const wrapped = lines.map(l => `<span class="split-line"><span>${l.trim()}</span></span>`).join('');
    $el.html(wrapped);
  });

  /* ============================================
     SCROLL REVEAL — IntersectionObserver
     ============================================ */
  const revealEls = document.querySelectorAll('.reveal-up, .reveal-mask, .split-reveal, .hero-title');
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -50px 0px' });
  revealEls.forEach(el => io.observe(el));

  /* ============================================
     PARALLAX — images & background
     ============================================ */
  const parallaxImgs = document.querySelectorAll('[data-parallax]');
  const parallaxBgs = document.querySelectorAll('[data-parallax-bg]');

  function updateParallax() {
    const wh = window.innerHeight;
    parallaxImgs.forEach(img => {
      // Skip images inside a reveal-mask that hasn't finished revealing
      const mask = img.closest('.reveal-mask');
      if (mask && !mask.classList.contains('in')) return;
      const rect = img.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > wh) return;
      const progress = (wh - rect.top) / (wh + rect.height);
      const shift = (progress - 0.5) * 40;
      img.style.transform = `translateY(${shift}px) scale(1.08)`;
    });
    parallaxBgs.forEach(bg => {
      const rect = bg.parentElement.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > wh) return;
      const progress = (wh - rect.top) / (wh + rect.height);
      const shift = (progress - 0.5) * 100;
      bg.style.transform = `translateY(${shift}px)`;
    });
  }
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(() => { updateParallax(); ticking = false; });
      ticking = true;
    }
  });
  updateParallax();

  /* Override .reveal-mask img — let parallax take over after reveal */
  // (handled in CSS via transform on img — parallax updates inline style)

  /* ============================================
     CUSTOM CURSOR — auto invert on dark sections
     ============================================ */
  const $dot = $('.cursor-dot');
  const $ring = $('.cursor-ring');
  const $body = $('body');
  // Selectors of sections that have a dark background — cursor should turn white
  const darkSelector = '.hero, .marquee, .vision, .happiness, .modal-side, .srivari-card, .site-nav.scrolled .ghost-btn';

  let mx = 0, my = 0, rx = 0, ry = 0;
  $(document).on('mousemove', function (e) {
    mx = e.clientX; my = e.clientY;
    $dot.css({ left: mx + 'px', top: my + 'px' });

    // Detect element under cursor and toggle dark mode
    const el = document.elementFromPoint(mx, my);
    if (el && el.closest(darkSelector)) {
      $body.addClass('cursor-dark');
    } else {
      $body.removeClass('cursor-dark');
    }
  });
  function loop() {
    rx += (mx - rx) * 0.18;
    ry += (my - ry) * 0.18;
    $ring.css({ left: rx + 'px', top: ry + 'px' });
    requestAnimationFrame(loop);
  }
  loop();
  $('a, button, .why-card, .filled-btn').on('mouseenter', () => $ring.addClass('hover'))
                                          .on('mouseleave', () => $ring.removeClass('hover'));

  /* ============================================
     NAV STATE
     ============================================ */
  $(window).on('scroll', function () {
    const s = $(window).scrollTop();
    const heroH = $('.hero').outerHeight() || 600;
    $('#mainNav').toggleClass('scrolled', s > 60);
    $('body').toggleClass('scrolled-past', s > heroH - 100);
    $('#backToTop').toggleClass('show', s > 400);
  });

  $('#backToTop').on('click', () => $('html, body').animate({ scrollTop: 0 }, 800));

  /* Mobile menu */
  $('#menuBtn').on('click', function () {
    $(this).toggleClass('active');
    $('#mobileMenu').toggleClass('open');
  });
  $('.mobile-menu a').on('click', function () {
    $('#menuBtn').removeClass('active');
    $('#mobileMenu').removeClass('open');
  });

  /* Smooth scroll + write clean path to URL bar (/section instead of #section) */
  $('a[href^="#"]').on('click', function (e) {
    const target = $(this).attr('href');
    if (target.length > 1 && $(target).length) {
      e.preventDefault();
      $('html, body').animate({ scrollTop: $(target).offset().top - 60 }, 900, function () {
        var cleanPath = '/' + target.replace('#', '');
        history.pushState(null, null, cleanPath);
      });
    }
  });

  /* ============================================
     COUNTERS
     ============================================ */
  let countersStarted = false;
  function startCounters() {
    if (countersStarted) return;
    const $section = $('.numbers');
    if (!$section.length) return;
    const top = $section.offset().top;
    if ($(window).scrollTop() + $(window).height() > top + 60) {
      countersStarted = true;
      $('.counter').each(function () {
        const $this = $(this);
        const target = +$this.data('target');
        $({ count: 0 }).animate({ count: target }, {
          duration: 2200,
          easing: 'swing',
          step: function () { $this.text(Math.floor(this.count) + '+'); },
          complete: function () { $this.text(target + '+'); }
        });
      });
    }
  }
  $(window).on('scroll load', startCounters);

  /* ============================================
     ENQUIRE / CONTACT FORM
     ============================================ */
  function validateEnquireForm($form) {
    const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRx = /^[6-9]\d{9}$/;
    let valid = true;

    $form.find('[required]').each(function () {
      const $el = $(this);
      const val = $el.val().trim();
      let err = '';

      if (!val) {
        err = 'This field is required.';
      } else if ($el.attr('type') === 'email' && !emailRx.test(val)) {
        err = 'Enter a valid email address.';
      } else if ($el.attr('type') === 'tel' && !phoneRx.test(val.replace(/\s/g, ''))) {
        err = 'Enter a valid 10-digit mobile number.';
      }

      if (err) {
        $el.addClass('is-invalid');
        $el.nextAll('.field-error').first().text(err);
        valid = false;
      } else {
        $el.removeClass('is-invalid');
        $el.nextAll('.field-error').first().text('');
      }
    });
    return valid;
  }

  $('#contactForm, #enquireForm').on('submit', function (e) {
    e.preventDefault();
    const $form = $(this);
    if (!validateEnquireForm($form)) return;

    const $btn = $form.find('button[type="submit"]');

    const payload = Object.assign({
      name:    $form.find('[name="name"]').val().trim(),
      email:   $form.find('[name="email"]').val().trim(),
      phone:   $form.find('[name="phone"]').val().trim(),
      looking: $form.find('[name="looking"]').val().trim()
    }, getUTMParams());

    const redirect = $form.data('redirect') || 'thankyou.html';

    submitSrivariEnquiry($form, $btn, payload, redirect);
  });

});
