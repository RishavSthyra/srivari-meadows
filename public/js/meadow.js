/* Srivari Meadows — Project Page Scripts */
$(function () {

  /* ============================================
     HERO SWIPER — modern slide transition
     ============================================ */
  if ($('.hero-swiper').length) {
    new Swiper('.hero-swiper', {
      loop: true,
      effect: 'slide',
      autoplay: {
        delay: 5000,
        disableOnInteraction: false,
        pauseOnMouseEnter: false,
      },
      speed: 1100,
      allowTouchMove: true,
      grabCursor: true,
      navigation: {
        nextEl: '.hero-next',
        prevEl: '.hero-prev',
      },
      pagination: {
        el: '.hero-pagination',
        clickable: true,
      },
    });
  }

  /* ============================================
     GALLERY SWIPER — coverflow / multi-slide
     ============================================ */
  if ($('.gal-swiper').length) {
    new Swiper('.gal-swiper', {
      slidesPerView: 1.2,
      centeredSlides: true,
      spaceBetween: 28,
      loop: true,
      speed: 800,
      grabCursor: true,
      autoplay:true,
      navigation: { nextEl: '.gal-next', prevEl: '.gal-prev' },
      pagination: {
        el: '.gal-pagination',
        type: 'fraction',
        formatFractionCurrent: n => String(n).padStart(2, '0'),
        formatFractionTotal: n => String(n).padStart(2, '0'),
        renderFraction: function (currentClass, totalClass) {
          return '<span class="' + currentClass + '"></span> / <span class="' + totalClass + '"></span>';
        },
      },
      breakpoints: {
        640: { slidesPerView: 1.6, spaceBetween: 30 },
        992: { slidesPerView: 2.4, spaceBetween: 36 },
        1280: { slidesPerView: 3, spaceBetween: 44 },
      },
    });
  }

  /* ============================================
     STICKY ENQUIRY FORM
     ============================================ */
  $('#sebDismiss').on('click', function () {
    $('#stickyEnquireBar').addClass('seb-hidden');
  });

  /* Allow only digits in the sticky phone field, max 10 */
  $(document).on('input', '[name="seb_phone"]', function () {
    this.value = this.value.replace(/\D/g, '').slice(0, 10);
  });

  $('#stickyEnquireForm').on('submit', function (e) {
    e.preventDefault();
    var $form      = $(this);
    var name       = $form.find('[name="seb_name"]').val().trim();
    var phone      = $form.find('[name="seb_phone"]').val().trim();
    var $phoneEl   = $form.find('[name="seb_phone"]');
    var $phoneErr  = $form.find('.seb-phone-error');

    /* Reset error */
    $phoneEl.removeClass('seb-input-error');
    $phoneErr.hide();

    if (!name || !phone) return;

    if (!/^[6-9]\d{9}$/.test(phone)) {
      $phoneEl.addClass('seb-input-error');
      $phoneErr.text('Enter a valid 10-digit mobile number.').show();
      return;
    }

    var $btn = $form.find('.seb-submit');
    $btn.prop('disabled', true).html('Sending… <i class="fas fa-spinner fa-spin"></i>');

    var payload = Object.assign({
      name:    name,
      email:   $form.find('[name="seb_email"]').val().trim(),
      phone:   phone,
      looking: $form.find('[name="seb_looking"]').val(),
      source:  'Sticky Bar'
    }, getUTMParams());

    fetch(GAS_URL, {
      method:  'POST',
      mode:    'no-cors',
      headers: { 'Content-Type': 'text/plain' },
      body:    JSON.stringify(payload)
    }).finally(function () {
      window.location.href = 'thankyou.html';
    });
  });

  /* ============================================
     FLOOR PLAN TABS
     ============================================ */
  // MAIN TABS (East / West)
$('.fp-tab[data-main]').on('click', function () {
  const target = $(this).data('main');

  $('.fp-tab[data-main]').removeClass('active');
  $(this).addClass('active');

  $('.fp-panel[data-main]').removeClass('active');
  $(`.fp-panel[data-main="${target}"]`).addClass('active');
});


// SUB TABS (inside each section)
$('.fp-tab[data-sub]').on('click', function () {
  const target = $(this).data('sub');
  const parent = $(this).closest('.fp-panel[data-main]');

  parent.find('.fp-tab[data-sub]').removeClass('active');
  $(this).addClass('active');

  parent.find('.fp-panel[data-sub]').removeClass('active');
  parent.find(`.fp-panel[data-sub="${target}"]`).addClass('active');
});

  /* ============================================
     SECTION TOC — scrollspy
     ============================================ */
  const tocLinks = document.querySelectorAll('.toc-link');
  const tocSections = Array.from(tocLinks).map(l => document.querySelector(l.getAttribute('href'))).filter(Boolean);

  function updateToc() {
    const scrollY = window.scrollY + window.innerHeight * 0.3;
    let activeIdx = 0;
    tocSections.forEach((sec, i) => {
      if (sec.offsetTop <= scrollY) activeIdx = i;
    });
    tocLinks.forEach((l, i) => l.classList.toggle('active', i === activeIdx));
  }
  window.addEventListener('scroll', updateToc, { passive: true });
  updateToc();

  /* TOC click → smooth scroll + write clean path to URL bar */
  $('.toc-link').on('click', function (e) {
    e.preventDefault();
    const target = $(this).attr('href');
    if ($(target).length) {
      $('html, body').animate({ scrollTop: $(target).offset().top - 80 }, 900, function () {
        var cleanPath = '/' + target.replace('#', '');
        history.pushState(null, null, cleanPath);
      });
    }
  });

});
