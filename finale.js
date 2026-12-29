// Финал: окошки слетаются в сердце, салют, логотип, секретное послание и альбом декабря.
// Использует общие функции и данные из app.js.

function startFinale() {
  if (document.querySelector('.finale')) return;
  const { finale } = window.ADVENT;
  const logo = document.querySelector('.hero__logo path').getAttribute('d');
  const overlay = document.createElement('div');
  overlay.className = 'finale';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Новогодний сюрприз');
  overlay.innerHTML = `
    <canvas class="finale__sky" aria-hidden="true"></canvas>
    <button class="finale__close" type="button" aria-label="Закрыть"><i data-lucide="x"></i></button>
    <div class="finale__main">
      <div class="finale__stage">
        <div class="finale__heart"></div>
        <svg class="finale__logo" viewBox="0 0 28 21" aria-hidden="true"><path d="${logo}" /></svg>
      </div>
      <h2 class="finale__title">${esc(finale.title)}</h2>
      ${preview && finale.todo ? `<p class="todo finale__todo">Дописать: ${esc(finale.todo)}</p>` : ''}
      <div class="finale__letter">${paragraphs(finale.text)}</div>
      <div class="finale__actions">
        <button class="button" type="button" data-album><i data-lucide="book-heart"></i>Вспомнить весь декабрь</button>
      </div>
    </div>
    <div class="finale__album" hidden></div>`;
  document.body.append(overlay);
  document.body.classList.add('has-finale');
  window.lucide?.createIcons();

  const stopFireworks = reducedMotion ? () => {} : startFireworks(overlay.querySelector('.finale__sky'));
  const onKey = (event) => {
    if (event.key === 'Escape') close();
  };
  const close = () => {
    stopFireworks();
    document.removeEventListener('keydown', onKey);
    overlay.classList.add('is-closing');
    setTimeout(() => {
      overlay.remove();
      document.body.classList.remove('has-finale');
    }, reducedMotion ? 0 : 300);
  };
  document.addEventListener('keydown', onKey);
  overlay.querySelector('.finale__close').addEventListener('click', close);
  overlay.querySelector('[data-album]').addEventListener('click', () => showAlbum(overlay));
  overlay.querySelector('.finale__close').focus();

  formHeart(overlay);
  if (!preview) {
    try {
      localStorage.setItem(finaleKey, 'seen');
    } catch {
      // Приватный режим: финал просто покажется ещё раз.
    }
  }
}

// Каждое окошко летит со своего места в календаре в точку на контуре сердца.
function formHeart(overlay) {
  const stage = overlay.querySelector('.finale__stage');
  const heart = overlay.querySelector('.finale__heart');
  const box = stage.getBoundingClientRect();
  const size = Math.min(box.width, box.height);
  const scale = size / 34;
  // Шаг между точками ≥ 2,25 единицы контура: плитка 2,1 единицы не задевает соседей.
  const tile = scale * 2.1;
  const cx = box.width / 2;
  const cy = box.height / 2;
  stage.style.setProperty('--cy', `${cy - scale * 2}px`);
  heart.style.transformOrigin = `${cx}px ${cy}px`;

  const doors = [...grid.querySelectorAll('.door')].sort((a, b) => a.dataset.day - b.dataset.day);
  const points = heartPoints(doors.length);
  const lastLanding = doors.reduce((latest, door, i) => {
    const rect = door.getBoundingClientRect();
    const palette = [...door.classList].find((c) => /^door--(lilac|rose|pearl|peach|plum)$/.test(c));
    const x = cx + points[i][0] * scale;
    const y = cy - (points[i][1] + 2.5) * scale;
    const el = document.createElement('div');
    el.className = `finale__tile ${palette}`;
    el.textContent = door.dataset.day;
    heart.append(el);
    const delay = reducedMotion ? 0 : 300 + i * 35;
    const duration = reducedMotion ? 0 : 1500;
    el.animate([
      { left: `${rect.left - box.left}px`, top: `${rect.top - box.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, fontSize: `${Math.min(rect.width, rect.height) * 0.4}px`, transform: 'rotate(0deg)' },
      { offset: 0.6, transform: `rotate(${Math.round(Math.random() * 80 - 40)}deg)` },
      { left: `${x - tile / 2}px`, top: `${y - tile / 2}px`, width: `${tile}px`, height: `${tile}px`, fontSize: `${tile * 0.45}px`, transform: 'rotate(0deg)' },
    ], { duration, delay, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'both' });
    return Math.max(latest, delay + duration);
  }, 0);

  setTimeout(() => {
    overlay.classList.add('is-formed');
    if (reducedMotion) return;
    const logo = overlay.querySelector('.finale__logo').getBoundingClientRect();
    sparks(logo.left + logo.width / 2, logo.top + logo.height / 2, 18);
  }, lastLanding);
}

// n точек на контуре сердца на равном расстоянии друг от друга: по самой формуле
// точки сгущаются у выемки сверху и у кончика снизу, и плитки там налезают.
// У выемки остаётся зазор: она острая, и плитки по разные стороны от неё сходятся.
function heartPoints(n) {
  const curve = Array.from({ length: 721 }, (_, k) => {
    const t = (k / 720) * Math.PI * 2;
    return [16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)];
  });
  const lengths = curve.reduce((acc, p, k) => [...acc, k ? acc[k - 1] + Math.hypot(p[0] - curve[k - 1][0], p[1] - curve[k - 1][1]) : 0], []);
  const total = lengths[lengths.length - 1];
  const gap = total * 0.038;
  return Array.from({ length: n }, (_, i) => curve[lengths.findIndex((l) => l >= gap + (i / (n - 1)) * (total - 2 * gap))]);
}

function startFireworks(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const colors = ['#ff9ec8', '#e8b65c', '#c3aeea', '#ffffff', '#f7c9b0', '#ff6fa8'];
  const pick = () => colors[Math.floor(Math.random() * colors.length)];
  const rockets = [];
  let particles = [];
  let launches = 0;
  let nextLaunch = 0;
  let raf = 0;

  const resize = () => {
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
  };
  // Каждый третий залп — сердечком.
  const explode = (rocket) => {
    const heartShape = launches % 3 === 0;
    const count = heartShape ? 48 : 64;
    const color = pick();
    for (let i = 0; i < count; i++) {
      const t = (i / count) * Math.PI * 2;
      const [vx, vy] = heartShape
        ? [16 * Math.sin(t) ** 3 * 0.22, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.22]
        : [Math.cos(t) * (1.5 + Math.random() * 3), Math.sin(t) * (1.5 + Math.random() * 3)];
      particles.push({ x: rocket.x, y: rocket.y, vx, vy, life: 1, color: heartShape ? color : pick() });
    }
  };
  const frame = (time) => {
    if (time > nextLaunch) {
      launches += 1;
      rockets.push({
        x: innerWidth * (0.15 + Math.random() * 0.7),
        y: innerHeight,
        vy: -(innerHeight * 0.011 + Math.random() * 3),
        stop: innerHeight * (0.1 + Math.random() * 0.35),
      });
      nextLaunch = time + 550 + Math.random() * 700;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.y += r.vy;
      r.vy *= 0.985;
      ctx.fillStyle = 'rgba(255, 240, 220, 0.9)';
      ctx.fillRect(r.x - 1, r.y, 2, 8);
      if (r.y <= r.stop || r.vy > -1.5) {
        explode(r);
        rockets.splice(i, 1);
      }
    }
    for (const p of particles) {
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 + 0.035;
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.011;
      ctx.globalAlpha = Math.max(p.life, 0);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.2 + p.life * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    particles = particles.filter((p) => p.life > 0);
    raf = requestAnimationFrame(frame);
  };
  resize();
  addEventListener('resize', resize);
  raf = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(raf);
    removeEventListener('resize', resize);
  };
}

function showAlbum(overlay) {
  const main = overlay.querySelector('.finale__main');
  const album = overlay.querySelector('.finale__album');
  const coupons = days.filter((d) => d.type === 'coupon');
  album.innerHTML = `
    <button class="finale__back" type="button"><i data-lucide="arrow-left"></i>Назад</button>
    <h2 class="album__title">Наш декабрь</h2>
    <section>
      <h3 class="album__heading">Твои купоны</h3>
      <div class="album__coupons">
        ${coupons.map((c) => `<div class="album__coupon">
          <span class="album__coupon-no">Купон № ${c.day}</span>
          <b>${esc(c.title)}</b>
          ${c.terms ? `<small>${esc(c.terms)}</small>` : ''}
        </div>`).join('')}
      </div>
    </section>
    <section>
      <h3 class="album__heading">Все 31 день</h3>
      ${days.map((entry) => `<article class="album__day">
        <p class="sheet__kicker">${entry.day} декабря</p>
        ${bodyHtml({ ...entry, fridge: undefined, wheel: undefined, cards: undefined })}
      </article>`).join('')}
    </section>`;
  // В альбоме письмо сразу раскрыто: конверт открывается только в самом окошке.
  for (const letter of album.querySelectorAll('.letter')) {
    letter.querySelector('.letter__envelope').hidden = true;
    letter.querySelector('.letter__hint').hidden = true;
    letter.querySelector('.letter__paper').hidden = false;
  }
  mountPhotos(album);
  window.lucide?.createIcons();
  main.hidden = true;
  album.hidden = false;
  overlay.scrollTop = 0;
  album.querySelector('.finale__back').addEventListener('click', () => {
    album.hidden = true;
    main.hidden = false;
    overlay.scrollTop = 0;
  });
}
