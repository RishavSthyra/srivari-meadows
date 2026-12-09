
    /* ── Year ── */
    document.getElementById('year').textContent = new Date().getFullYear();

    /* ── Custom cursor ── */
    (function () {
      const dot  = document.getElementById('cursorDot');
      const ring = document.getElementById('cursorRing');
      let rx = 0, ry = 0, dx = 0, dy = 0;

      document.addEventListener('mousemove', e => {
        dx = e.clientX; dy = e.clientY;
        dot.style.left  = dx + 'px';
        dot.style.top   = dy + 'px';
      });

      (function lerp() {
        rx += (dx - rx) * 0.12;
        ry += (dy - ry) * 0.12;
        ring.style.left = rx + 'px';
        ring.style.top  = ry + 'px';
        requestAnimationFrame(lerp);
      })();

      document.querySelectorAll('a, button, [data-bs-toggle]').forEach(el => {
        el.addEventListener('mouseenter', () => document.body.classList.add('cursor-hover'));
        el.addEventListener('mouseleave', () => document.body.classList.remove('cursor-hover'));
      });

      document.addEventListener('mousedown', () => document.body.classList.add('cursor-click'));
      document.addEventListener('mouseup',   () => document.body.classList.remove('cursor-click'));
    })();

    /* ── Nav scroll shadow ── */
    window.addEventListener('scroll', () => {
      document.getElementById('mainNav').classList.toggle('scrolled', window.scrollY > 40);
      document.getElementById('backToTop').classList.toggle('visible', window.scrollY > 300);
    });

    /* ── Mobile menu ── */
    const menuBtn    = document.getElementById('menuBtn');
    const mobileMenu = document.getElementById('mobileMenu');
    menuBtn.addEventListener('click', () => {
      menuBtn.classList.toggle('open');
      mobileMenu.classList.toggle('open');
    });
    mobileMenu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
      menuBtn.classList.remove('open');
      mobileMenu.classList.remove('open');
    }));

    /* ── Back to top ── */
    document.getElementById('backToTop').addEventListener('click', () =>
      window.scrollTo({ top: 0, behavior: 'smooth' })
    );

    /* ── TOC active highlight ── */
    const tocLinks = document.querySelectorAll('.pp-toc a');
    const sections = document.querySelectorAll('.pp-section[id]');
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          tocLinks.forEach(a => a.classList.remove('active'));
          const link = document.querySelector(`.pp-toc a[href="#${e.target.id}"]`);
          if (link) link.classList.add('active');
        }
      });
    }, { threshold: 0.35, rootMargin: '-80px 0px -60% 0px' });
    sections.forEach(s => io.observe(s));

    /* ── Modal form (basic Google Apps Script submit) ── */
    document.getElementById('enquireForm')?.addEventListener('submit', function (e) {
      e.preventDefault();
      const btn = this.querySelector('button[type=submit]');
      btn.disabled = true;
      btn.textContent = 'Sending…';
      setTimeout(() => {
        document.getElementById('formSuccess').classList.add('show');
        btn.style.display = 'none';
      }, 800);
    });
  