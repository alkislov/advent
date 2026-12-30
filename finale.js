// Финал: окошки слетаются в сердце и переворачиваются в фото, салют, секретное послание и альбом декабря.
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

  let stopFireworks = () => {};
  const onKey = (event) => {
    if (event.key !== 'Escape') return;
    const view = overlay.querySelector('.finale__view:not(.is-closing)');
    if (view) return view.click();
    close();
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

  formHeart(overlay, () => {
    if (!overlay.isConnected || overlay.classList.contains('is-closing')) return;
    overlay.classList.add('is-formed');
    if (!reducedMotion) stopFireworks = startFireworks(overlay.querySelector('.finale__sky'));
  });
  if (!preview) {
    try {
      localStorage.setItem(finaleKey, 'seen');
    } catch {
      // Приватный режим: финал просто покажется ещё раз.
    }
  }
}

// Окошки летят со своих мест в контур сердца, внутри появляется логотип. Потом они по очереди
// перелетают в сплошное сердце и переворачиваются: на обороте ваши фото.
function formHeart(overlay, onFormed) {
  const stage = overlay.querySelector('.finale__stage');
  const heart = overlay.querySelector('.finale__heart');
  const box = stage.getBoundingClientRect();
  const size = Math.min(box.width, box.height);
  const scale = size / 34;
  // Шаг между точками ≥ 2,25 единицы контура: плитка 2,1 единицы не задевает соседей.
  const small = scale * 2.1;
  const step = size / 7;
  const tile = step * 0.94;
  const cx = box.width / 2;
  const cy = box.height / 2;
  stage.style.setProperty('--cy', `${cy - scale * 2}px`);
  heart.style.transformOrigin = `${cx}px ${cy}px`;

  const { photos } = days.find((d) => d.day === 17);
  const doors = [...grid.querySelectorAll('.door')].sort((a, b) => a.dataset.day - b.dataset.day);
  const points = heartPoints(doors.length);
  const tiles = doors.map((door, i) => {
    const photo = photos[window.ADVENT.finale.heart[i] - 1];
    const palette = [...door.classList].find((c) => /^door--(lilac|rose|pearl|peach|plum)$/.test(c));
    const el = document.createElement('button');
    el.type = 'button';
    el.disabled = true;
    el.className = `finale__tile ${palette}`;
    el.setAttribute('aria-label', `Открыть крупно: фото ${i + 1}`);
    el.innerHTML = `<span class="finale__card"><span class="finale__number">${door.dataset.day}</span><img class="finale__face" data-src="${esc(photo.thumb)}" alt="" draggable="false"></span>`;
    el.addEventListener('click', () => openPhoto(overlay, el, photo));
    const img = el.querySelector('img');
    // Фото не загрузилось — плитка остаётся с числом.
    const loaded = new Promise((resolve) => {
      img.addEventListener('load', () => resolve(true), { once: true });
      img.addEventListener('error', () => resolve(false), { once: true });
    });
    const [column, row] = HEART_CELLS[i];
    const x = cx + column * step;
    const y = cy + (row - 3) * step;
    heart.append(el);
    return { el, loaded, x, y, from: door.getBoundingClientRect(), outlineX: cx + points[i][0] * scale, outlineY: cy - (points[i][1] + 2.5) * scale };
  });
  loadInOrder(tiles.map(({ el }) => el.querySelector('img')));

  const square = (x, y, side) => ({ left: `${x - side / 2}px`, top: `${y - side / 2}px`, width: `${side}px`, height: `${side}px`, fontSize: `${side * 0.45}px` });
  const flip = async ({ el, loaded }) => {
    if (!(await loaded)) return;
    el.disabled = false;
    el.classList.add('is-photo');
  };
  if (reducedMotion) {
    for (const item of tiles) {
      Object.assign(item.el.style, square(item.x, item.y, tile));
      flip(item);
    }
    return onFormed();
  }

  tiles.forEach(({ el, from, outlineX, outlineY }, i) => {
    const landing = square(outlineX, outlineY, small);
    Object.assign(el.style, landing);
    el.animate([
      { left: `${from.left - box.left}px`, top: `${from.top - box.top}px`, width: `${from.width}px`, height: `${from.height}px`, fontSize: `${Math.min(from.width, from.height) * 0.4}px`, transform: 'rotate(0deg)' },
      { offset: 0.6, transform: `rotate(${Math.round(Math.random() * 80 - 40)}deg)` },
      { ...landing, transform: 'rotate(0deg)' },
    ], { duration: 1500, delay: 300 + i * 35, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'backwards' });
  });
  const outlined = 300 + (tiles.length - 1) * 35 + 1500;

  setTimeout(() => {
    overlay.classList.add('is-outlined');
    const logo = overlay.querySelector('.finale__logo').getBoundingClientRect();
    sparks(logo.left + logo.width / 2, logo.top + logo.height / 2, 18);
  }, outlined);

  // Сначала числа встают в сплошное сердце, потом по нему идёт волна переворотов.
  const turning = outlined + 1200;
  setTimeout(() => {
    overlay.classList.add('is-turning');
    tiles.forEach((item, i) => {
      const { el, x, y, outlineX, outlineY } = item;
      const start = `translate(${outlineX - x}px, ${outlineY - y}px) scale(${small / tile})`;
      Object.assign(el.style, square(x, y, tile));
      el.animate([{ transform: start }, { transform: 'none' }], { duration: 700, delay: i * 8, easing: 'cubic-bezier(0.34, 1.3, 0.64, 1)', fill: 'backwards' });
      setTimeout(() => flip(item), 1100 + i * 55);
    });
  }, turning);

  setTimeout(onFormed, turning + 1100 + (tiles.length - 1) * 55 + 700);
}

// Фото из сердца крупно: вырастает из своей плитки, закрывается нажатием или Esc.
async function openPhoto(overlay, tile, photo) {
  if (overlay.querySelector('.finale__view')) return;
  const view = document.createElement('button');
  view.type = 'button';
  view.className = 'finale__view';
  view.setAttribute('aria-label', 'Закрыть фото');
  view.innerHTML = '<img alt="" draggable="false">';
  const img = view.querySelector('img');
  const close = () => {
    view.classList.add('is-closing');
    tile.focus({ preventScroll: true });
    setTimeout(() => view.remove(), reducedMotion ? 0 : 200);
  };
  view.addEventListener('click', close, { once: true });
  view.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') event.preventDefault();
  });
  overlay.append(view);
  view.focus({ preventScroll: true });

  // Большое фото ждём недолго: на медленном интернете сначала показываем маленькое.
  const full = new Image();
  full.dataset.src = photo.src;
  const loaded = new Promise((resolve) => full.addEventListener('load', resolve, { once: true }));
  loadPhoto(full);
  loaded.then(() => { img.src = full.src; });
  await Promise.race([loaded, new Promise((resolve) => setTimeout(resolve, 400))]);
  img.src = full.complete && full.naturalWidth ? full.src : tile.querySelector('img').src;
  await img.decode().catch(() => {});
  img.classList.add('is-ready');
  if (reducedMotion || !window.Motion) return;
  const from = tile.getBoundingClientRect();
  const to = img.getBoundingClientRect();
  window.Motion.animate(img, {
    x: [from.left + from.width / 2 - to.left - to.width / 2, 0],
    y: [from.top + from.height / 2 - to.top - to.height / 2, 0],
    scale: [from.width / to.width, 1],
  }, { type: 'spring', visualDuration: 0.4, bounce: 0.2 });
}

// Сплошное сердце из 31 плитки: [столбец от середины, ряд].
const HEART_CELLS = [
  [-2, -1, 1, 2],
  [-3, -2, -1, 0, 1, 2, 3],
  [-3, -2, -1, 0, 1, 2, 3],
  [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5],
  [-1.5, -0.5, 0.5, 1.5],
  [-0.5, 0.5],
  [0],
].flatMap((columns, row) => columns.map((column) => [column, row]));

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
