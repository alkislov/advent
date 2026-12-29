typographAdvent(window.ADVENT);
const { year, days } = window.ADVENT;

// Перемешанный порядок, как в настоящих адвент-календарях. Собран под 4 колонки телефона:
// большие плитки чередуются слева и справа, сетка закрывается без дырок и на 6, и на 8 колонках.
const ORDER = [24, 12, 3, 19, 7, 28, 6, 1, 15, 22, 9, 16, 5, 10, 17, 18, 31, 2, 8, 14, 26, 20, 29, 4, 11, 23, 27, 13, 25, 21, 30];
// Бенто: 4 больших 2×2, 3 широких 2×1, 2 высоких 1×2, остальные 1×1. Всего 48 ячеек —
// ровно делится на 4, 6 и 8 колонок, поэтому сетка закрывается без дырок.
const SIZES = { 1: 'big', 14: 'big', 24: 'big', 31: 'big', 6: 'wide', 18: 'wide', 27: 'wide', 3: 'tall', 16: 'tall' };
// Цвета по дням: от светлых в начале декабря к ночным перед Новым годом.
const RAMP = ['pearl', 'peach', 'rose', 'lilac', 'plum', 'night'];
// Карандашные каракули поверх крафта: звёздочка, луна, спираль, зигзаг, крестики, стрелка.
const DOODLES = `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path vector-effect="non-scaling-stroke" d="M13 15l2.6 5.6 6 .7-4.4 4 1.2 6-5.3-3-5.2 3 1-6-4.4-4.1 6-.6z"/>
  <path vector-effect="non-scaling-stroke" d="M84 55a7 7 0 1 0 7.5-8.5 5.3 5.3 0 1 1-7.5 8.5z"/>
  <path vector-effect="non-scaling-stroke" d="M10 62c3-3 8 0 5 4-3.5 4-10 .5-8-5 2-6.5 12-7 14 0"/>
  <path vector-effect="non-scaling-stroke" d="M40 7l3 3.5 3-3.5 3 3.5 3-3.5 3 3.5"/>
  <path vector-effect="non-scaling-stroke" d="M90 22l4 4m0-4l-4 4M70 90l3 3m0-3l-3 3"/>
  <path vector-effect="non-scaling-stroke" d="M58 93q9-6 20-2m-4-4l4 4-5 3"/>
  <path vector-effect="non-scaling-stroke" d="M30 40h.1M95 75h.1M50 70h.1"/>
</svg>`;
// Застёжка как у конверта-коробки: два люверса и шнурок восьмёркой.
const CLOSURE = `<svg viewBox="0 0 40 96" aria-hidden="true">
  <circle class="closure__ring" cx="20" cy="14" r="10"/><circle class="closure__hole" cx="20" cy="14" r="2.6"/>
  <circle class="closure__ring" cx="20" cy="70" r="10"/><circle class="closure__hole" cx="20" cy="70" r="2.6"/>
  <path class="closure__string" pathLength="1" stroke-dasharray="1" d="M20 14C38 28 2 52 20 70c14 12 4 18 0 0-6-18 18-40 0-56-6 10 4 22 0 56q7 12 1 24"/>
</svg>`;
const TYPES = {
  note: { label: 'Записка', icon: 'mail' },
  photo: { label: 'Фото', icon: 'image' },
  photos: { label: 'Фото', icon: 'image' },
  coupon: { label: 'Купон', icon: 'ticket' },
  song: { label: 'Песня дня', icon: 'music' },
  task: { label: 'Задание', icon: 'sparkles' },
  blindbox: { label: 'Секрет', icon: 'package-open' },
};

const params = new URLSearchParams(location.search);
// Собранная версия (scripts/build.mjs) запирает ?preview и ?today: иначе по ним можно открыть всё заранее.
const built = window.ADVENT.built === true;
const preview = !built && params.has('preview');
const today = readToday();
const storeKey = `advent-${year}-opened`;
const unboxedKey = `advent-${year}-unboxed`;
for (const entry of window.ADVENT.days) if (entry.reopen && !preview) reopenOnce(entry);
const opened = loadOpened();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finaleParam = params.has('finale');
const finaleKey = `advent-${year}-finale`;
const deckKey = `advent-${year}-deck`;
let finalePending = false;

const grid = document.querySelector('.calendar');
const sheet = document.querySelector('.sheet');
const toast = document.querySelector('.toast');

renderStatus();
renderDoors();
revealToday();
enableSheetSwipe();
renderGarland();
startCountdown();
if (built && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
addEventListener('resize', debounce(renderGarland, 200));
startSky();
startSparkTrail();
setTimeout(() => grid.classList.add('is-ready'), ORDER.length * 30 + 1000);
// startFinale живёт в finale.js, он загружается после этого файла.
document.querySelector('[data-surprise]').addEventListener('click', () => startFinale());
sheet.addEventListener('close', () => {
  // Трейлер иначе продолжит звучать за закрытым окошком.
  sheet.querySelector('.task ~ .player')?.remove();
  if (!finalePending) return;
  finalePending = false;
  startFinale();
});
if (finaleAvailable() && (preview || !finaleSeen())) setTimeout(() => startFinale(), 1800);

grid.addEventListener('click', (event) => {
  const door = event.target.closest('.door');
  if (door) onDoor(door);
});
sheet.querySelector('.sheet__close').addEventListener('click', closeSheet);
sheet.addEventListener('click', (event) => {
  if (event.target === sheet) closeSheet();
});
sheet.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeSheet();
});

function onDoor(door) {
  const day = Number(door.dataset.day);
  if (!isUnlocked(day)) {
    door.classList.remove('is-shaking');
    void door.offsetWidth;
    door.classList.add('is-shaking');
    showToast(`Это окошко откроется ${day} декабря`);
    return;
  }
  if (door.classList.contains('is-open')) return openSheet(day);
  door.classList.add('is-open');
  door.classList.remove('is-today');
  door.querySelector('.door__inside').innerHTML = insideHtml(days.find((d) => d.day === day), true);
  window.lucide?.createIcons();
  if (!reducedMotion) burst(door);
  markOpened(day);
  finalePending = !preview && allOpened();
  renderStatus();
  setTimeout(() => openSheet(day), reducedMotion ? 0 : 550);
}

function openSheet(day) {
  const entry = days.find((d) => d.day === day);
  sheet.dataset.type = entry.type;
  sheet.querySelector('.sheet__kicker').textContent = `${day} декабря`;
  const body = sheet.querySelector('.sheet__body');
  body.innerHTML = (preview && entry.todo ? `<p class="todo">Дописать: ${esc(entry.todo)}</p>` : '') + bodyHtml(entry) + (entry.gift && !entry.letter ? giftHtml(entry.gift) : '');
  mountPhotos(body);
  body.querySelector('[data-unbox]')?.addEventListener('click', unbox);
  body.querySelector('[data-letter]')?.addEventListener('click', openLetter);
  body.querySelector('[data-fridge]')?.addEventListener('click', openFridge);
  body.querySelector('[data-ride]')?.addEventListener('click', takeRide);
  if (entry.cards) mountDeck(body, entry);
  window.lucide?.createIcons();
  sheet.showModal();
  const gift = body.querySelector('.gift');
  if (gift && !reducedMotion) {
    window.Motion.animate(gift, { opacity: [0, 1], y: [14, 0], scale: [0.94, 1] }, { type: 'spring', visualDuration: 0.5, bounce: 0.35, delay: 0.35 });
    window.Motion.animate(gift.querySelector('.gift__icon'), { rotate: [0, -12, 10, -6, 0] }, { duration: 0.6, ease: 'easeInOut', delay: 0.75 });
  }
}

// В собранной версии фото зашифрованы: расшифровывает unlock.js, адрес в памяти запоминаем, чтобы не делать это дважды.
const photoUrls = new Map();
async function loadPhoto(img) {
  const { src } = img.dataset;
  if (!window.ADVENT_PHOTO) return void (img.src = src);
  try {
    if (!photoUrls.has(src)) photoUrls.set(src, window.ADVENT_PHOTO(src));
    img.src = await photoUrls.get(src);
  } catch {
    photoUrls.delete(src);
    img.closest('.photo, .snap').classList.add('is-missing');
  }
}

// Загружает фото и оживляет коллажи внутри root: в окошке и в финальном альбоме.
function mountPhotos(root) {
  for (const img of root.querySelectorAll('img[data-src]')) {
    img.addEventListener('error', () => img.closest('.photo, .snap').classList.add('is-missing'));
  }
  loadInOrder([...root.querySelectorAll('.photo img')]);
  for (const snaps of root.querySelectorAll('.snaps')) enableSnaps(snaps);
}

// По четыре за раз и по порядку: на медленном интернете первые фото приходят сразу, а не все сто вместе.
function loadInOrder(imgs) {
  const queue = [...imgs];
  for (let i = 0; i < 4; i++) {
    (async () => {
      while (queue.length) await loadPhoto(queue.shift());
    })();
  }
}

// Коллаж фото: сначала квадраты вразнобой, по кнопке они слетаются в сердце и обратно.
// Нажатие на квадрат открывает фото крупно: стопка, верхнее смахивается в любую сторону (или нажатием).
// Поворот в покое — свойство rotate в CSS, а transform целиком у перетаскивания и полёта: друг другу не мешают.
function enableSnaps(snaps) {
  const board = snaps.querySelector('.snaps__board');
  const wall = snaps.querySelector('.snaps__wall');
  const heartButton = snaps.querySelector('[data-snaps-heart]');
  const view = snaps.querySelector('.snaps__view');
  const stage = snaps.querySelector('.snaps__stage');
  const count = snaps.querySelector('.snaps__count');
  const back = snaps.querySelector('[data-snaps-back]');
  const next = snaps.querySelector('[data-snaps-next]');
  const all = snaps.querySelector('[data-snaps-all]');
  const cards = [...stage.children];
  const tiles = [...wall.children];
  const pictures = cards.map((card) => card.querySelector('img'));
  const motion = reducedMotion ? undefined : window.Motion;
  const flights = new Map();
  let index = 0;
  let drag = null;
  let dragged = false;

  stage.addEventListener('pointerdown', (event) => {
    dragged = false;
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now(), dx: 0, axis: null };
  });
  stage.addEventListener('pointermove', (event) => {
    if (event.pointerId !== drag?.id || drag.axis === 'y') return;
    drag.dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.axis) {
      if (Math.max(Math.abs(drag.dx), Math.abs(dy)) <= 8) return;
      drag.axis = Math.abs(drag.dx) > Math.abs(dy) ? 'x' : 'y';
      dragged = true;
      if (drag.axis === 'y') return;
      stage.setPointerCapture(event.pointerId);
      flights.get(cards[index])?.stop();
    }
    cards[index].style.transform = `translateX(${drag.dx}px) rotate(${drag.dx / 18}deg)`;
  });
  stage.addEventListener('pointerup', (event) => endDrag(event, true));
  stage.addEventListener('pointercancel', (event) => endDrag(event, false));
  // Пока фото тянут вбок, окно не должно ехать вниз за пальцем (enableSheetSwipe).
  stage.addEventListener('touchmove', (event) => {
    if (drag?.axis === 'x') event.stopPropagation();
  }, { passive: true });
  stage.addEventListener('click', () => {
    if (!dragged) go(1);
  });
  next.addEventListener('click', () => go(1));
  back.addEventListener('click', () => go(-1));
  all.addEventListener('click', showBoard);
  wall.addEventListener('click', (event) => {
    const tile = event.target.closest('.snap');
    if (tile) showView(Number(tile.dataset.index));
  });
  heartButton.addEventListener('click', () => arrange(!wall.classList.contains('is-heart')));

  sync();
  loadInOrder(tiles.map((tile) => tile.querySelector('img')));

  function endDrag(event, released) {
    if (event.pointerId !== drag?.id) return;
    const { dx, axis, time } = drag;
    drag = null;
    if (axis !== 'x') return;
    const fast = Math.abs(dx) / (performance.now() - time) > 0.5;
    if (released && (Math.abs(dx) > 80 || fast)) return go(1, dx);
    fly(cards[index], { x: [dx, 0], rotate: [dx / 18, 0] }, { type: 'spring', visualDuration: 0.3, bounce: 0.25 });
  }

  function go(step, fromX = 0) {
    if (step < 0 && index === 0) return;
    if (step > 0 && index === cards.length - 1) {
      cards[index].style.transform = '';
      return showBoard();
    }
    const card = cards[step > 0 ? index : index - 1];
    const side = fromX ? Math.sign(fromX) : -1;
    const far = side * (stage.offsetWidth + 80);
    index += step;
    sync();
    if (step > 0) {
      card.classList.add('is-leaving');
      fly(card, { x: [fromX, far], rotate: [fromX / 18, side * 18] }, { duration: 0.35, ease: 'easeOut' });
      return;
    }
    fly(card, { x: [far, 0], rotate: [side * 18, 0] }, { type: 'spring', visualDuration: 0.35, bounce: 0.2 });
  }

  async function fly(card, keyframes, options) {
    flights.get(card)?.stop();
    if (motion) {
      const flight = motion.animate(card, keyframes, options);
      flights.set(card, flight);
      await flight;
      // Пока фото летело, его могли вернуть или схватить пальцем: тогда за него отвечает уже новое движение.
      if (flights.get(card) !== flight || drag?.axis === 'x' && card === cards[index]) return;
    }
    flights.delete(card);
    card.classList.remove('is-leaving');
    card.style.transform = '';
  }

  function sync() {
    cards.forEach((card, i) => {
      const depth = i - index;
      card.dataset.depth = depth < 0 ? 'gone' : Math.min(depth, 3);
      card.setAttribute('aria-hidden', String(depth !== 0));
      if (depth >= 0) card.classList.remove('is-leaving');
    });
    count.textContent = `${index + 1} из ${cards.length}`;
    back.disabled = index === 0;
    // Большие фото — только пока открыт просмотр и только рядом с верхним: сто сразу iPhone может не потянуть по памяти.
    // Расшифрованные файлы остаются в photoUrls, поэтому вернуться назад — мгновенно.
    pictures.forEach((img, i) => {
      const near = !view.hidden && i >= index - 1 && i <= index + 3;
      if (near && !img.getAttribute('src')) loadPhoto(img);
      if (!near) img.removeAttribute('src');
    });
  }

  function showView(i) {
    index = i;
    board.hidden = true;
    view.hidden = false;
    sync();
    next.focus({ preventScroll: true });
    // x и rotate — явно: Motion помнит, куда фото улетело при смахивании, и иначе оставил бы его за краем.
    if (motion) motion.animate(cards[index], { x: 0, rotate: 0, scale: [0.7, 1], opacity: [0.4, 1] }, { type: 'spring', visualDuration: 0.35, bounce: 0.25 });
    snaps.scrollIntoView({ block: 'nearest' });
  }

  // Назад к квадратам или к сердцу — к тому фото, на котором остановилась.
  function showBoard() {
    view.hidden = true;
    board.hidden = false;
    sync();
    const tile = tiles[index];
    tile.scrollIntoView({ block: 'center' });
    tile.focus({ preventScroll: true });
    if (motion) motion.animate(tile, { scale: [1.6, 1] }, { type: 'spring', visualDuration: 0.4, bounce: 0.35 });
  }

  // Квадраты ↔ сердце. FLIP: запоминаем, где плитки были, переставляем и плавно ведём из старых мест в новые.
  // Координаты — от угла коллажа, а не экрана: при перестановке окно само прокручивается, и экранные бы съехали.
  function arrange(heart) {
    const before = new Map(tiles.map((tile) => [tile, place(tile)]));
    for (const copy of wall.querySelectorAll('.snap--copy')) copy.remove();
    wall.classList.toggle('is-heart', heart);
    heartButton.querySelector('span').textContent = heart ? 'Разложить обратно' : 'Собрать в сердце';
    if (heart) layHeart();
    else {
      wall.style.aspectRatio = '';
      wall.style.maxWidth = '';
      for (const tile of tiles) tile.removeAttribute('style');
    }
    wall.scrollIntoView({ block: heart ? 'center' : 'start', behavior: motion ? 'smooth' : 'auto' });
    if (!motion) return;
    const placed = [...wall.children];
    placed.forEach((tile, i) => {
      const from = before.get(tile);
      const options = { type: 'spring', visualDuration: 0.75, bounce: 0.2, delay: i * (0.6 / placed.length) };
      if (!from) return void motion.animate(tile, { opacity: [0, 1], scale: [0.3, 1] }, { ...options, delay: 0.6 });
      const to = place(tile);
      motion.animate(tile, { x: [from.x - to.x, 0], y: [from.y - to.y, 0], scale: [from.size / to.size, 1] }, options);
    });
  }

  function place(tile) {
    const origin = wall.getBoundingClientRect();
    const box = tile.getBoundingClientRect();
    return { x: box.left + box.width / 2 - origin.left, y: box.top + box.height / 2 - origin.top, size: box.width };
  }

  // Клетки сердца в процентах от коллажа. Лишние клетки (если сердце больше, чем фото) — повторы первых фото, чтобы без дырок.
  function layHeart() {
    const { cols, rows, cells } = heartCells(tiles.length);
    wall.style.aspectRatio = `${cols} / ${rows}`;
    // На широком экране сердце по ширине окна не влезло бы по высоте — ограничиваем ширину высотой экрана.
    wall.style.maxWidth = `calc(80dvh * ${cols / rows})`;
    cells.forEach(({ col, row }, i) => {
      const tile = i < tiles.length ? tiles[i] : wall.appendChild(copyOf(tiles[i % tiles.length]));
      Object.assign(tile.style, { left: `${(col / cols) * 100}%`, top: `${(row / rows) * 100}%`, width: `${100 / cols}%`, height: `${100 / rows}%` });
    });
  }

  function copyOf(tile) {
    const copy = tile.cloneNode(true);
    copy.classList.add('snap--copy');
    copy.tabIndex = -1;
    copy.setAttribute('aria-hidden', 'true');
    const img = copy.querySelector('img');
    if (!img.getAttribute('src')) loadPhoto(img);
    return copy;
  }
}

// Сердце из квадратов: классическое — квадрат на углу и два круга на его верхних сторонах.
// Клетка входит в сердце, если оно закрывает хотя бы половину её площади (16 точек на клетку): так края — ровная лесенка, без торчащих хвостиков.
// Сетка — самая мелкая, в которую помещаются все фото.
function heartCells(count) {
  const inside = (x, y) => Math.abs(x) + Math.abs(y) <= 1 || Math.hypot(Math.abs(x) - 0.5, y - 0.5) <= Math.SQRT1_2;
  const edge = 0.5 + Math.SQRT1_2;
  for (let cols = 4; ; cols++) {
    const size = (2 * edge) / cols;
    const cells = [];
    for (let row = 0; row < Math.ceil((1 + edge) / size); row++) {
      for (let col = 0; col < cols; col++) {
        let covered = 0;
        for (let i = 0; i < 16; i++) {
          if (inside(-edge + (col + ((i % 4) + 0.5) / 4) * size, edge - (row + (Math.floor(i / 4) + 0.5) / 4) * size)) covered++;
        }
        if (covered >= 8) cells.push({ col, row });
      }
    }
    if (cells.length < count) continue;
    const top = Math.min(...cells.map((cell) => cell.row));
    const left = Math.min(...cells.map((cell) => cell.col));
    return {
      cols: Math.max(...cells.map((cell) => cell.col)) - left + 1,
      rows: Math.max(...cells.map((cell) => cell.row)) - top + 1,
      cells: cells.map(({ col, row }) => ({ col: col - left, row: row - top })),
    };
  }
}

// Подарок в руки: в любом окошке, где у дня есть поле gift.
function giftHtml(gift) {
  return `<div class="gift">
    <span class="gift__icon"><i data-lucide="gift"></i></span>
    <div><p class="gift__kicker">А ещё подарок в руки</p><p class="gift__title">${esc(gift)}</p></div>
  </div>`;
}

function bodyHtml(entry) {
  if (entry.type === 'note' && entry.letter) {
    return `<div class="letter">
      <button class="letter__envelope" type="button" data-letter aria-label="Открыть конверт">
        <span class="letter__back"></span>
        <span class="letter__front"></span>
        <span class="letter__flap"></span>
        <span class="letter__seal"><i data-lucide="heart"></i></span>
        <span class="letter__to">для Мари</span>
      </button>
      <p class="sheet__hint letter__hint">Нажми, чтобы открыть</p>
      <article class="letter__paper" hidden>
        <span class="letter__hearts" aria-hidden="true"><i data-lucide="heart"></i><i data-lucide="heart"></i><i data-lucide="heart"></i></span>
        <h2 class="letter__title">${esc(entry.title)}</h2>
        <div class="letter__text">${paragraphs(entry.text)}</div>
        ${entry.gift ? `<div class="letter__ps"><span class="letter__ps-icon" aria-hidden="true">🌸</span><p><span class="letter__ps-mark">P.S.</span> ${esc(entry.gift)}</p></div>` : ''}
      </article>
    </div>`;
  }
  if (entry.type === 'note') {
    return `<h2 class="sheet__title">${esc(entry.title)}</h2><div class="note">${paragraphs(entry.text)}</div>`;
  }
  if (entry.type === 'photo') {
    return `<figure class="photo">
      <img data-src="${esc(entry.src)}" alt="${esc(entry.caption) || 'Наше фото'}">
      <div class="photo__empty"><i data-lucide="image"></i>Здесь будет фото</div>
      ${entry.caption ? `<figcaption>${esc(entry.caption)}</figcaption>` : ''}
    </figure>
    ${entry.text ? `<div class="note photo__text">${paragraphs(entry.text)}</div>` : ''}`;
  }
  if (entry.type === 'photos') {
    return `<h2 class="sheet__title">${esc(entry.title)}</h2><div class="note">${paragraphs(entry.text)}</div>${entry.photos.length ? snapsHtml(entry.photos) : ''}`;
  }
  if (entry.type === 'coupon' && entry.fridge) {
    return `<div class="fridge">
      <div class="fridge__inside" inert>
        <span class="fridge__light" aria-hidden="true"></span>
        <article class="fridge__paper" tabindex="-1">
          <h2 class="coupon__title">${esc(entry.title)}</h2>
          <p class="coupon__text">${esc(entry.text)}</p>
          ${entry.terms ? `<p class="coupon__terms"><i data-lucide="heart"></i>${esc(entry.terms)}</p>` : ''}
        </article>
        <span class="fridge__shelf" aria-hidden="true"><span class="fridge__egg"></span></span>
        <span class="fridge__drawers" aria-hidden="true"><i></i><i></i></span>
      </div>
      <div class="fridge__door" aria-hidden="true">
        <span class="fridge__front">
          <span class="fridge__handle fridge__handle--top"></span>
          <span class="fridge__handle"></span>
          <span class="fridge__note"><i data-lucide="heart"></i>${esc(entry.fridge)}</span>
        </span>
        <span class="fridge__back"></span>
      </div>
      <button class="fridge__open" type="button" data-fridge aria-label="Открыть холодильник"></button>
    </div>
    <p class="sheet__hint fridge__hint">Нажми, чтобы открыть</p>`;
  }
  if (entry.type === 'coupon' && entry.wheel) {
    return `<div class="ride">
      <button class="ride__scene" type="button" data-ride aria-label="Прокатиться на колесе обозрения">
        <span class="ride__dusk"></span>
        <span class="ride__stars">${[[8, 10], [19, 24], [30, 7], [68, 8], [80, 20], [92, 9], [90, 38], [6, 42], [44, 4], [56, 13], [13, 57], [95, 58]].map(([x, y], i) => `<i style="left:${x}%;top:${y}%;--i:${i}"></i>`).join('')}</span>
        <span class="ride__sun"></span>
        <span class="ride__sea"></span>
        <span class="ride__legs"></span>
        <span class="ride__wheel">
          ${Array.from({ length: 5 }, (_, i) => `<i class="ride__spoke" style="rotate:${i * 36}deg"></i>`).join('')}
          ${Array.from({ length: 30 }, (_, i) => `<i class="ride__bulb" style="rotate:${i * 12}deg;--i:${i}"></i>`).join('')}
          ${Array.from({ length: 10 }, (_, i) => {
            const angle = (i * Math.PI) / 5;
            return `<span class="ride__cabin" style="left:${(50 - 50 * Math.sin(angle)).toFixed(2)}%;top:${(50 + 50 * Math.cos(angle)).toFixed(2)}%">${i ? '' : '<i data-lucide="heart"></i>'}</span>`;
          }).join('')}
        </span>
        <span class="ride__note">Тут целуемся))</span>
      </button>
      <p class="sheet__hint ride__hint">Нажми, чтобы прокатиться</p>
      <div class="ride__coupon" tabindex="-1" hidden>${bodyHtml({ ...entry, wheel: undefined, today: true })}</div>
    </div>`;
  }
  if (entry.type === 'coupon') {
    return `<div class="coupon">
      <span class="coupon__num" aria-hidden="true">${String(entry.day).padStart(2, '0')}</span>
      <div class="coupon__head"><i data-lucide="ticket"></i>Купон</div>
      <h2 class="coupon__title">${esc(entry.title)}</h2>
      <p class="coupon__text">${esc(entry.text)}</p>
      ${entry.terms ? `<p class="coupon__terms"><i data-lucide="heart"></i>${esc(entry.terms)}</p>` : ''}
    </div>
    ${entry.map ? `<a class="button" href="${esc(entry.map)}" target="_blank" rel="noopener"><i data-lucide="map-pin"></i>${esc(entry.place || 'Открыть на карте')}</a>` : ''}
    ${entry.today ? '' : '<p class="sheet__hint">Сделай скриншот и предъяви, когда захочешь.</p>'}`;
  }
  if (entry.type === 'song') {
    const link = entry.link || `https://music.yandex.ru/search?text=${encodeURIComponent(`${entry.title} ${entry.artist}`)}`;
    const player = embedPlayer(entry.link);
    return `<div class="song">
      <span class="song__now"><span class="song__eq" aria-hidden="true"><i></i><i></i><i></i></span>Сейчас играет</span>
      ${player ? `<iframe class="player player--${player.kind}" src="${player.src}" title="Плеер: ${esc(entry.title)}" loading="lazy" allow="autoplay; encrypted-media; clipboard-write" allowfullscreen></iframe>` : ''}
      <h2 class="song__title">${esc(entry.title)}</h2>
      <p class="song__artist">${esc(entry.artist)}</p>
      <div class="song__text">${paragraphs(entry.text)}</div>
      <a class="song__link${player ? '' : ' song__link--play'}" href="${esc(link)}" target="_blank" rel="noopener"><i data-lucide="${player ? 'external-link' : 'play'}"></i>${player ? 'Открыть в приложении' : 'Слушать'}</a>
    </div>`;
  }
  if (entry.type === 'blindbox') {
    const unboxed = isUnboxed();
    return `<div class="blindbox"${unboxed ? ' hidden' : ''}>
      <button class="blindbox__box" type="button" data-unbox aria-label="Развязать шнурок и открыть коробку">
        <span class="blindbox__front">${DOODLES.replace('<svg', '<svg class="blindbox__doodles"')}
          <span class="blindbox__series">Секретная<br>серия</span>
          <span class="blindbox__no">№ ${entry.day} · 1/1</span>
        </span>
        <span class="blindbox__flap"></span>
        ${CLOSURE.replace('<svg', '<svg class="blindbox__closure"')}
      </button>
      <p class="sheet__hint">Развяжи шнурок — нажми на коробку</p>
    </div>
    <div class="blindbox__reveal"${unboxed ? '' : ' hidden'}>
      <div class="card">
        ${collage('секрет')}
        <h2 class="card__title">${esc(entry.title)}</h2>
        <div class="card__text">${paragraphs(entry.text)}</div>
        ${entry.hint ? `<p class="card__hint">${esc(entry.hint)}</p>` : ''}
        <span class="stamp">secret 1/1</span>
      </div>
    </div>`;
  }
  if (entry.cards) {
    return `<div class="deck">
      <div class="deck__intro">${bodyHtml({ ...entry, cards: undefined })}</div>
      <div class="deck__table">
        <span class="deck__under" aria-hidden="true"></span>
        <span class="deck__under" aria-hidden="true"></span>
        <button class="deck__card" type="button">
          <span class="deck__back">${DOODLES.replace('<svg', '<svg class="deck__doodles"')}<span class="deck__year">${year}</span></span>
          <span class="deck__face" aria-live="polite" hidden><span class="deck__no"></span><span class="deck__question"></span><i data-lucide="heart"></i></span>
        </button>
      </div>
      <p class="sheet__hint deck__hint"></p>
      <button class="deck__link" type="button"></button>
    </div>`;
  }
  const trailer = embedPlayer(entry.trailer);
  return `<div class="task">
    <div class="task__head"><i data-lucide="sparkles"></i>Задание</div>
    <h2 class="task__title">${esc(entry.title)}</h2>
    <div class="task__text">${paragraphs(entry.text)}</div>
  </div>
  ${trailer ? `<iframe class="player player--${trailer.kind}" src="${trailer.src}" title="Трейлер: ${esc(entry.title)}" loading="lazy" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>` : ''}
  ${entry.film ? `<a class="button" href="${esc(entry.film)}" target="_blank" rel="noopener"><i data-lucide="play"></i>${esc(entry.place || 'Смотреть фильм')}</a>` : ''}`;
}

function snapsHtml(photos) {
  const img = ({ src, caption }, i) => `<img data-src="${esc(src)}" alt="${esc(caption) || `Фото ${i + 1}`}" draggable="false">`;
  const tile = (photo, i) => `<button class="snap" type="button" data-index="${i}" aria-label="Открыть крупно: ${esc(photo.caption) || `фото ${i + 1}`}">${img({ src: photo.thumb ?? photo.src }, i)}</button>`;
  return `<div class="snaps">
    <div class="snaps__board">
      <div class="snaps__wall${photos.length > 36 ? ' snaps__wall--many' : ''}">${photos.map(tile).join('')}</div>
      <button class="button" type="button" data-snaps-heart><i data-lucide="heart"></i><span>Собрать в сердце</span></button>
      <p class="sheet__hint">Нажми на фото, чтобы посмотреть крупно</p>
    </div>
    <div class="snaps__view" hidden>
      <div class="snaps__stage">${photos.map((photo, i) => `<figure class="snap" style="z-index:${photos.length - i}">
        ${img(photo, i)}${photo.caption ? `<figcaption>${esc(photo.caption)}</figcaption>` : ''}
      </figure>`).join('')}</div>
      <div class="snaps__bar">
        <button class="snaps__arrow" type="button" data-snaps-back aria-label="Предыдущее фото"><i data-lucide="arrow-left"></i></button>
        <span class="snaps__count" aria-live="polite"></span>
        <button class="snaps__arrow snaps__arrow--next" type="button" data-snaps-next aria-label="Следующее фото"><i data-lucide="arrow-left"></i></button>
      </div>
      <button class="snaps__all" type="button" data-snaps-all>Ко всем фото</button>
      <p class="sheet__hint">Смахни фото, чтобы увидеть следующее</p>
    </div>
  </div>`;
}

// Распаковка блайнд-бокса: шнурок разматывается, клапан откидывается, из коробки выезжает карточка и падает штамп.
async function unbox(event) {
  const button = event.currentTarget;
  if (button.disabled) return;
  button.disabled = true;
  const box = button.closest('.blindbox');
  const reveal = box.nextElementSibling;
  markUnboxed();
  if (reducedMotion || !window.Motion) {
    box.hidden = true;
    reveal.hidden = false;
    return;
  }
  const { animate } = window.Motion;
  button.style.animation = 'none';
  button.style.perspective = '600px';
  await animate(button, { rotate: [0, -5, 4, -3, 2, 0] }, { duration: 0.45, ease: 'easeInOut' });
  await animate(button.querySelector('.closure__string'), { strokeDashoffset: [0, 1] }, { duration: 0.5, ease: 'easeIn' });
  animate(button.querySelector('.blindbox__closure'), { opacity: 0, y: -10 }, { duration: 0.2 });
  await animate(button.querySelector('.blindbox__flap'), { rotateX: -160 }, { type: 'spring', visualDuration: 0.45, bounce: 0.25 });
  burst(button);
  await animate(button, { y: 30, opacity: 0 }, { duration: 0.25, ease: 'easeIn' });
  box.hidden = true;
  reveal.hidden = false;
  const stamp = reveal.querySelector('.stamp');
  stamp.style.opacity = '0';
  await animate(reveal.querySelector('.card'), { opacity: [0, 1], y: [60, 0], rotate: [3, -1] }, { type: 'spring', visualDuration: 0.5, bounce: 0.3 });
  animate(stamp, { opacity: [0, 0.85], scale: [2.2, 1] }, { type: 'spring', visualDuration: 0.25, bounce: 0.35 });
}

// Дверца остаётся открытой ребром слева, внутри загорается свет и покачивается последнее яйцо.
async function openFridge(event) {
  const button = event.currentTarget;
  if (button.disabled) return;
  button.disabled = true;
  const fridge = button.closest('.fridge');
  const door = fridge.querySelector('.fridge__door');
  const inside = fridge.querySelector('.fridge__inside');
  const hint = fridge.parentElement.querySelector('.fridge__hint');
  inside.inert = false;
  hint.style.visibility = 'hidden';
  if (reducedMotion || !window.Motion) {
    door.style.transform = 'rotateY(-90deg)';
    door.querySelector('.fridge__back').style.opacity = 1;
    return inside.querySelector('.fridge__paper').focus({ preventScroll: true });
  }
  const { animate } = window.Motion;
  animate(fridge.querySelector('.fridge__light'), { opacity: [0, 1, 0.25, 1] }, { duration: 0.45, delay: 0.15 });
  animate(inside.querySelector('.fridge__paper'), { y: [14, 0], rotate: [-1.5, 0] }, { type: 'spring', visualDuration: 0.5, bounce: 0.3, delay: 0.3 });
  animate(inside.querySelector('.fridge__egg'), { rotate: [0, -16, 12, -7, 3, 0] }, { duration: 1.1, ease: 'easeInOut', delay: 0.5 });
  animate(door.querySelector('.fridge__back'), { opacity: 1 }, { duration: 0.08, delay: 0.55 });
  await animate(door, { rotateY: [0, -90] }, { type: 'spring', visualDuration: 0.7, bounce: 0.12 });
  inside.querySelector('.fridge__paper').focus({ preventScroll: true });
}

// Сердечки летят внутри сцены: burst() рисует в body, а он под открытым окном.
function flyHearts(scene) {
  const heart = scene.querySelector('.ride__cabin svg');
  const colors = ['var(--accent)', 'var(--rose)', 'var(--card)', 'var(--gold)'];
  for (let i = 0; i < 18; i++) {
    const el = heart.cloneNode(true);
    const angle = (i / 18) * Math.PI * 2;
    const distance = 60 + (i % 3) * 38;
    el.classList.add('ride__heart');
    el.style.color = colors[i % colors.length];
    scene.append(el);
    window.Motion.animate(el, {
      x: [0, Math.cos(angle) * distance],
      y: [0, Math.sin(angle) * distance * 0.8 + 24],
      rotate: [0, (i % 2 ? 1 : -1) * 35],
      scale: [0.3, 1 + (i % 3) * 0.35, 0.8],
      opacity: [1, 1, 0],
    }, { duration: 1.3 + (i % 3) * 0.15, ease: 'easeOut' }).then(() => el.remove());
  }
}

// Круг в два нажатия: подъём и остановка наверху с запиской, потом сердечко — огоньки, звёзды, спуск и купон.
// Угол и ход заката — CSS-переменные сцены: кабинки по ним же доворачиваются обратно и висят ровно.
async function takeRide(event) {
  const scene = event.currentTarget;
  if (scene.disabled) return;
  const ride = scene.closest('.ride');
  const hint = ride.querySelector('.ride__hint');
  const coupon = ride.querySelector('.ride__coupon');
  const still = reducedMotion || !window.Motion;
  const turn = (value) => {
    scene.style.setProperty('--turn', `${value * 360}deg`);
    scene.style.setProperty('--dusk', value);
  };
  const go = (from, to, duration) => still
    ? turn(to)
    : window.Motion.animate(from, to, { duration, ease: [0.45, 0, 0.3, 1], onUpdate: turn });

  if (!scene.classList.contains('is-top')) {
    scene.disabled = true;
    hint.style.visibility = 'hidden';
    await go(0, 0.5, 2.6);
    scene.classList.add('is-top');
    scene.setAttribute('aria-label', 'Тут целуемся. Нажми на сердечко');
    hint.textContent = 'Нажми на сердечко';
    hint.style.visibility = '';
    scene.disabled = false;
    return scene.focus({ preventScroll: true });
  }

  scene.disabled = true;
  hint.style.visibility = 'hidden';
  scene.classList.add('is-lit');
  if (!still) {
    flyHearts(scene);
    // Записка и огоньки успевают сыграть до того, как колесо тронется.
    await new Promise((resolve) => setTimeout(resolve, 1300));
  }
  scene.classList.remove('is-top');
  await go(0.5, 1, 2.6);
  if (!scene.isConnected) return;
  hint.hidden = true;
  coupon.hidden = false;
  coupon.focus({ preventScroll: true });
  if (!still) window.Motion.animate(coupon, { opacity: [0, 1], y: [24, 0] }, { type: 'spring', visualDuration: 0.5, bounce: 0.25 });
}

// Колода вопросов. Номер карточки хранится на устройстве: закрыли окошко — продолжили с того же места.
function mountDeck(body, entry) {
  const questions = new TextDecoder().decode(Uint8Array.from(atob(entry.cards), (c) => c.charCodeAt(0))).split('\n').map(typograph);
  const deck = body.querySelector('.deck');
  const card = deck.querySelector('.deck__card');
  const back = deck.querySelector('.deck__back');
  const face = deck.querySelector('.deck__face');
  const link = deck.querySelector('.deck__link');
  const still = reducedMotion || !window.Motion;
  let shown = Math.min(loadDeck(), questions.length);
  let busy = false;

  const render = () => {
    const last = shown === questions.length;
    back.hidden = shown > 0;
    face.hidden = shown === 0;
    deck.querySelector('.deck__intro').hidden = shown > 0;
    deck.querySelector('.deck__no').textContent = `${shown} из ${questions.length}`;
    deck.querySelector('.deck__question').textContent = questions[shown - 1] ?? '';
    deck.querySelector('.deck__hint').textContent = shown === 0 ? 'Нажми, чтобы вытянуть карточку' : last ? 'Вот такой у нас был год))' : 'Ответили оба? Тяни следующую';
    card.setAttribute('aria-disabled', String(last));
    if (shown === 0) card.setAttribute('aria-label', 'Вытянуть карточку');
    else card.removeAttribute('aria-label');
    link.hidden = shown < 2;
    link.textContent = last ? 'Начать сначала' : 'Вернуть предыдущую';
    for (const [i, under] of deck.querySelectorAll('.deck__under').entries()) under.hidden = questions.length - shown <= i;
  };
  const go = async (next) => {
    if (busy || next > questions.length) return;
    busy = true;
    const forward = next > shown;
    if (!still) {
      const { animate } = window.Motion;
      if (forward && shown > 0) {
        await animate(card, { x: '-70%', rotate: -10, opacity: 0 }, { duration: 0.26, ease: 'easeIn' });
        face.hidden = true;
        back.hidden = false;
        animate(card, { x: 0, rotate: 0, opacity: 1 }, { duration: 0 });
      }
      await animate(card, { scaleX: 0, y: -10 }, { duration: 0.16, ease: 'easeIn' });
    }
    shown = next;
    saveDeck(shown);
    render();
    if (forward && shown === 1) sheet.scrollTo({ top: 0 });
    if (!still) await window.Motion.animate(card, { scaleX: 1, y: 0 }, { type: 'spring', visualDuration: 0.35, bounce: 0.25 });
    busy = false;
  };
  card.addEventListener('click', () => go(shown + 1));
  link.addEventListener('click', () => {
    go(shown === questions.length ? 0 : shown - 1);
    card.focus({ preventScroll: true });
  });
  render();
}

async function openLetter(event) {
  const button = event.currentTarget;
  if (button.disabled) return;
  button.disabled = true;
  const letter = button.closest('.letter');
  const paper = letter.querySelector('.letter__paper');
  const ps = paper.querySelector('.letter__ps');
  const show = () => {
    button.hidden = true;
    letter.querySelector('.letter__hint').hidden = true;
    paper.hidden = false;
  };
  if (reducedMotion || !window.Motion) return show();
  const { animate } = window.Motion;
  button.style.animation = 'none';
  animate(letter.querySelector('.letter__hint'), { opacity: 0 }, { duration: 0.15 });
  await animate(button.querySelector('.letter__seal'), { scale: [1, 1.15, 0], opacity: [1, 1, 0] }, { duration: 0.35, ease: 'easeIn' });
  await animate(button.querySelector('.letter__flap'), { rotateX: 180 }, { type: 'spring', visualDuration: 0.45, bounce: 0.2 });
  burst(button);
  await animate(button, { y: 40, opacity: 0, scale: 0.92 }, { duration: 0.3, ease: 'easeIn' });
  show();
  await animate(paper, { opacity: [0, 1], y: [80, 0], rotate: [-2, 0] }, { type: 'spring', visualDuration: 0.55, bounce: 0.25 });
  animate(paper.querySelectorAll('.letter__text p'), { opacity: [0, 1], y: [8, 0] }, { delay: window.Motion.stagger(0.12), duration: 0.4, ease: 'easeOut' });
  if (ps) {
    animate(ps, { opacity: [0, 1], y: [14, 0], scale: [0.94, 1] }, { type: 'spring', visualDuration: 0.5, bounce: 0.35, delay: 1 });
    animate(ps.querySelector('.letter__ps-icon'), { rotate: [0, -14, 10, -6, 0] }, { duration: 0.7, ease: 'easeInOut', delay: 1.4 });
  }
}

// Газетные вырезки: каждая буква на своём клочке бумаги.
function collage(word, small = false) {
  return `<span class="collage${small ? ' collage--small' : ''}" role="img" aria-label="${esc(word)}">${[...word].map((c) => `<span aria-hidden="true">${esc(c)}</span>`).join('')}</span>`;
}

// Плеер прямо в окошке — для ссылок на трек в Яндекс Музыке, YouTube и Spotify.
// В адрес плеера идут только номера из ссылки, сама ссылка в него не попадает.
function embedPlayer(link) {
  const url = String(link ?? '');
  const yandex = /music\.yandex\.\w+\/album\/(\d+)\/track\/(\d+)/.exec(url);
  if (yandex) return { kind: 'yandex', src: `https://music.yandex.ru/iframe/track/${yandex[2]}/${yandex[1]}` };
  const youtube = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(url);
  if (youtube) return { kind: 'video', src: `https://www.youtube-nocookie.com/embed/${youtube[1]}` };
  const spotify = /open\.spotify\.com\/(?:intl-\w+\/)?track\/(\w+)/.exec(url);
  if (spotify) return { kind: 'spotify', src: `https://open.spotify.com/embed/track/${spotify[1]}` };
  return null;
}

function renderDoors() {
  grid.innerHTML = ORDER.map((day, i) => {
    const entry = days.find((d) => d.day === day);
    const unlocked = isUnlocked(day);
    const open = unlocked && opened.has(day);
    const classes = [
      'door',
      entry.type === 'blindbox' ? 'door--secret' : `door--${RAMP[Math.floor(((day - 1) * RAMP.length) / 31)]}`,
      SIZES[day] && `door--${SIZES[day]}`,
      open && 'is-open',
      !unlocked && 'is-locked',
      isToday(day) && !open && 'is-today',
      !preview && unlocked && !open && today >= new Date(year, 11, 31) && 'is-missed',
    ].filter(Boolean).join(' ');
    const state = open ? 'открыто' : unlocked ? 'можно открыть' : 'ещё закрыто';
    return `<button type="button" class="${classes}" style="--i:${i};--tilt:${(i * 7) % 9 - 4}deg" data-day="${day}" aria-label="${day} декабря, ${state}">
      <span class="door__inside">${insideHtml(entry, open)}</span>
      <span class="door__panel">
        ${unlocked ? '' : '<i class="door__lock" data-lucide="lock"></i>'}
        ${preview && entry.todo ? '<span class="door__todo">дописать</span>' : ''}
        <span class="door__num">${day}</span>
        <span class="door__month">декабря</span>
        ${entry.type === 'blindbox' ? `<span class="door__secret">${collage('секрет', true)}</span>${DOODLES.replace('<svg', '<svg class="door__doodles"')}${CLOSURE.replace('<svg', '<svg class="door__closure"')}` : ''}
      </span>
    </button>`;
  }).join('');
  window.lucide?.createIcons();
}

// Название показываем только у открытых окошек: у закрытых оно было бы видно в коде страницы заранее.
function insideHtml(entry, open) {
  const icon = `<i data-lucide="${TYPES[entry.type].icon}"></i>`;
  if (!open) return icon + TYPES[entry.type].label;
  return `${icon}<span class="door__title">${esc(entry.title || entry.caption || TYPES[entry.type].label)}</span>`;
}

// Если сегодняшнее окошко ниже первого экрана — мягко докручиваем к нему после появления плиток.
function revealToday() {
  const door = grid.querySelector('.door.is-today');
  if (!door || door.getBoundingClientRect().bottom <= innerHeight) return;
  setTimeout(() => door.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' }), reducedMotion ? 0 : 1200);
}

// Свайп вниз закрывает окно на телефоне. Тянется, только когда окно прокручено к началу.
function enableSheetSwipe() {
  let startY = null;
  let startTime = 0;
  let dy = 0;
  let dragging = false;
  let settle = null;
  sheet.addEventListener('touchstart', (event) => {
    if (event.touches.length > 1 || sheet.scrollTop > 0) return;
    settle?.stop();
    startY = event.touches[0].clientY;
    startTime = performance.now();
    dy = 0;
    dragging = false;
  }, { passive: true });
  sheet.addEventListener('touchmove', (event) => {
    if (startY === null) return;
    dy = Math.max(0, event.touches[0].clientY - startY);
    if (!dragging && dy > 8 && sheet.scrollTop <= 0) dragging = true;
    if (!dragging) return;
    event.preventDefault();
    sheet.style.transform = `translateY(${dy}px)`;
  }, { passive: false });
  sheet.addEventListener('touchend', async () => {
    if (startY === null) return;
    startY = null;
    if (!dragging) return;
    const fast = dy / (performance.now() - startTime) > 0.6;
    const { animate } = window.Motion ?? {};
    if (dy > 110 || fast) {
      if (animate && !reducedMotion) await animate(sheet, { y: [dy, innerHeight], opacity: [1, 0] }, { duration: 0.22, ease: 'easeIn' });
      sheet.close();
      sheet.style.transform = '';
      sheet.style.opacity = '';
      return;
    }
    if (!animate || reducedMotion) {
      sheet.style.transform = '';
      return;
    }
    settle = animate(sheet, { y: [dy, 0] }, { type: 'spring', visualDuration: 0.3, bounce: 0.25 });
    await settle;
    sheet.style.transform = '';
  });
}

function renderStatus() {
  const start = new Date(year, 11, 1);
  const done = [...opened].filter(isUnlocked).length;
  const progress = document.querySelector('.progress');
  const left = Math.round((start - today) / 86400000);
  const inDecember = today.getFullYear() === year && today.getMonth() === 11;
  document.querySelector('[data-progress-label]').textContent = today < start
    ? `До первого окошка — ${left} ${plural(left, 'день', 'дня', 'дней')}`
    : inDecember ? `Сегодня ${today.getDate()} декабря` : 'С Новым годом!';
  const available = days.filter((d) => isUnlocked(d.day)).length;
  const total = inDecember ? available : 31;
  document.querySelector('[data-progress-count]').textContent = done;
  document.querySelector('[data-progress-total]').textContent = total;
  progress.style.setProperty('--progress', `${(done / 31) * 100}%`);
  progress.style.setProperty('--available', `${(available / 31) * 100}%`);
  progress.classList.toggle('is-empty', done === 0);
  const bar = progress.querySelector('[role="progressbar"]');
  bar.setAttribute('aria-valuenow', done);
  bar.setAttribute('aria-valuetext', `открыто ${done} из ${total}`);
  const missed = !preview && today >= new Date(year, 11, 31) ? 31 - done : 0;
  const behind = days.filter((d) => isUnlocked(d.day) && !isToday(d.day) && !opened.has(d.day)).length;
  const todoCount = days.filter((d) => d.todo).length + (window.ADVENT.finale.todo ? 1 : 0);
  const note = document.querySelector('[data-progress-note]');
  note.hidden = !preview && !missed && !behind;
  note.textContent = preview
    ? `Режим просмотра: всё открыто, отметки не сохраняются. Дописать: ${todoCount}`
    : missed
      ? `Чтобы увидеть сюрприз, открой ещё ${missed} ${plural(missed, 'окошко', 'окошка', 'окошек')}`
      : `${behind} ${plural(behind, 'окошко', 'окошка', 'окошек')} за прошлые дни ${plural(behind, 'ждёт', 'ждут', 'ждут')} тебя`;
  document.querySelector('[data-surprise]').hidden = !finaleAvailable();
}

// Отсчёт до следующего окошка. Когда наступает новый день (в том числе пока вкладка висела в фоне
// на телефоне), страница перезагружается, чтобы открылось новое окошко.
function startCountdown() {
  const el = document.querySelector('[data-countdown]');
  const next = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const overridden = params.has('today') && !built;
  el.hidden = preview || next < new Date(year, 11, 1) || next > new Date(year, 11, 31);
  const update = () => {
    const now = new Date();
    if (!overridden && now >= next && !sheet.open && !document.querySelector('.finale')) return location.reload();
    if (el.hidden) return;
    const minutes = Math.max(1, Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 60000));
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    el.querySelector('span').textContent = `${next.getDate() === 1 ? 'Первое' : 'Следующее'} окошко через ${h ? `${h} ч ` : ''}${m} мин`;
  };
  update();
  setInterval(update, 30000);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && update());
}

function allOpened() {
  return days.every((d) => opened.has(d.day));
}

function finaleAvailable() {
  return preview ? finaleParam : allOpened();
}

function finaleSeen() {
  try {
    return localStorage.getItem(finaleKey) === 'seen';
  } catch {
    return false;
  }
}

function paragraphs(s) {
  return esc(s).split('\n\n').map((p) => `<p>${p.replaceAll('\n', '<br>')}</p>`).join('');
}

function renderGarland() {
  const garland = document.querySelector('.garland');
  const count = Math.max(9, Math.round(innerWidth / 54));
  const bulbs = Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    return `<span class="bulb bulb--${i % 4}" style="left:${t * 100}%;top:${2 + 72 * t * (1 - t)}px;animation-delay:${((i * 0.37) % 2.4).toFixed(2)}s"></span>`;
  }).join('');
  garland.innerHTML = `<svg viewBox="0 0 100 40" preserveAspectRatio="none"><path d="M0,2 Q50,38 100,2" /></svg>${bulbs}`;
}

function startSky() {
  const canvas = document.querySelector('.sky');
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const sprites = {
    dot: [sprite(12, dpr, (g, px) => {
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(0, 0, px * 0.25, 0, Math.PI * 2);
      g.fill();
    })],
    crystal: [sprite(28, dpr, drawCrystal)],
    flower: ['#f6b3cd', '#d6c0f4', '#ffffff', '#f9cbb3'].map((color) => sprite(40, dpr, (g, px) => drawFlower(g, px, color))),
    heart: ['#f49ac1', '#e87aa9', '#d9b8f5'].map((color) => sprite(32, dpr, (g, px) => drawHeart(g, px, color))),
    star: ['#fff3c4', '#ffffff', '#ffd1e6'].map((color) => sprite(24, dpr, (g, px) => drawStar(g, px, color))),
  };
  const sizes = { dot: 10, crystal: 20, flower: 32, heart: 22, star: 18 };
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const count = (per, min) => Math.max(min, Math.round(innerWidth / per));
  let items = [];

  const spawn = (kind) => {
    const depth = 0.45 + Math.random() * 0.55;
    return {
      kind,
      img: pick(sprites[kind]),
      x: Math.random() * innerWidth,
      y: Math.random() * innerHeight,
      size: sizes[kind] * depth * (0.8 + Math.random() * 0.4),
      speed: (kind === 'flower' || kind === 'heart' ? 0.35 : 0.45) * depth + Math.random() * 0.2,
      sway: Math.random() * Math.PI * 2,
      angle: kind === 'heart' ? 0 : Math.random() * Math.PI * 2,
      spin: kind === 'dot' || kind === 'heart' ? 0 : (Math.random() - 0.5) * 0.02,
      alpha: 0.5 + depth * 0.5,
      phase: Math.random() * Math.PI * 2,
    };
  };
  const resize = () => {
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    const kinds = [
      ...Array(count(16, 20)).fill('dot'),
      ...Array(count(110, 4)).fill('crystal'),
      ...Array(count(55, 8)).fill('flower'),
      ...Array(count(90, 5)).fill('heart'),
      ...Array(count(70, 6)).fill('star'),
    ];
    items = kinds.map(spawn);
  };
  const draw = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of items) {
      const cos = Math.cos(p.angle) * dpr;
      const sin = Math.sin(p.angle) * dpr;
      ctx.globalAlpha = p.alpha;
      ctx.setTransform(cos, sin, -sin, cos, p.x * dpr, p.y * dpr);
      ctx.drawImage(p.img, -p.size / 2, -p.size / 2, p.size, p.size);
    }
  };
  const step = () => {
    for (const p of items) {
      // Звёздочки не падают, а мерцают на месте.
      if (p.kind === 'star') {
        p.phase += 0.03;
        p.alpha = 0.15 + 0.85 * (0.5 + 0.5 * Math.sin(p.phase));
        continue;
      }
      p.y += p.speed;
      p.sway += 0.012;
      p.x += Math.sin(p.sway) * 0.35;
      p.angle = p.kind === 'heart' ? Math.sin(p.sway) * 0.35 : p.angle + p.spin;
      if (p.y > innerHeight + p.size) Object.assign(p, { y: -p.size, x: Math.random() * innerWidth });
    }
  };

  resize();
  addEventListener('resize', debounce(() => {
    resize();
    if (reducedMotion) draw();
  }, 200));
  // Без анимаций — один неподвижный кадр.
  if (reducedMotion) return draw();
  const tick = () => {
    step();
    draw();
    requestAnimationFrame(tick);
  };
  tick();
}

function startSparkTrail() {
  if (reducedMotion) return;
  let last = 0;
  addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || event.timeStamp - last < 45) return;
    last = event.timeStamp;
    sparks(event.clientX, event.clientY, 1);
  });
  addEventListener('pointerdown', (event) => sparks(event.clientX, event.clientY, 6));
}

function sparks(x, y, n) {
  const colors = ['var(--gold)', 'var(--rose)', 'var(--lilac)', 'var(--accent)', '#fff'];
  for (let i = 0; i < n; i++) {
    const el = document.createElement('span');
    el.className = 'spark';
    const angle = Math.random() * Math.PI * 2;
    const dist = n > 1 ? 20 + Math.random() * 30 : 8 + Math.random() * 12;
    el.style.cssText = `left:${x}px;top:${y}px;--dx:${(Math.cos(angle) * dist).toFixed(1)}px;--dy:${(Math.sin(angle) * dist + 10).toFixed(1)}px;--s:${(7 + Math.random() * 7).toFixed(1)}px;--c:${colors[Math.floor(Math.random() * colors.length)]}`;
    document.body.append(el);
    setTimeout(() => el.remove(), 800);
  }
}

// Каждая фигура рисуется один раз в отдельный холст: тень на холсте дорогая для телефона.
function sprite(px, dpr, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(px * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.translate(px / 2, px / 2);
  g.shadowColor = 'rgba(140, 90, 160, 0.4)';
  g.shadowBlur = 3;
  paint(g, px);
  return c;
}

function drawFlower(g, px, color) {
  const r = px * 0.3;
  g.fillStyle = color;
  for (let k = 0; k < 5; k++) {
    g.save();
    g.rotate((k * Math.PI * 2) / 5);
    g.beginPath();
    g.ellipse(0, -r * 0.62, r * 0.4, r * 0.62, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  g.shadowBlur = 0;
  g.fillStyle = '#f3c15f';
  g.beginPath();
  g.arc(0, 0, r * 0.3, 0, Math.PI * 2);
  g.fill();
}

function drawCrystal(g, px) {
  const r = px * 0.34;
  g.strokeStyle = '#fff';
  g.lineWidth = 1.4;
  g.lineCap = 'round';
  for (let k = 0; k < 6; k++) {
    g.save();
    g.rotate((k * Math.PI) / 3);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -r);
    g.moveTo(0, -r * 0.55);
    g.lineTo(-r * 0.22, -r * 0.78);
    g.moveTo(0, -r * 0.55);
    g.lineTo(r * 0.22, -r * 0.78);
    g.stroke();
    g.restore();
  }
}

function drawHeart(g, px, color) {
  const s = px * 0.34;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, s * 0.9);
  g.bezierCurveTo(-s * 1.3, 0, -s * 0.9, -s * 1.1, 0, -s * 0.45);
  g.bezierCurveTo(s * 0.9, -s * 1.1, s * 1.3, 0, 0, s * 0.9);
  g.fill();
}

function drawStar(g, px, color) {
  const outer = px * 0.4;
  const inner = outer * 0.22;
  g.fillStyle = color;
  g.beginPath();
  for (let k = 0; k < 8; k++) {
    const r = k % 2 ? inner : outer;
    const a = (k * Math.PI) / 4 - Math.PI / 2;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
}

function burst(door) {
  const rect = door.getBoundingClientRect();
  const colors = ['var(--gold)', 'var(--rose)', 'var(--lilac)', '#fff', 'var(--accent)'];
  const el = document.createElement('div');
  el.className = 'burst';
  el.style.left = `${rect.left + rect.width / 2}px`;
  el.style.top = `${rect.top + rect.height / 2}px`;
  el.innerHTML = Array.from({ length: 16 }, (_, i) => {
    const angle = (i / 16) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 50 + Math.random() * 60;
    return `<span style="--dx:${(Math.cos(angle) * dist).toFixed(1)}px;--dy:${(Math.sin(angle) * dist - 20).toFixed(1)}px;--rot:${Math.round(Math.random() * 360)}deg;--s:${(6 + Math.random() * 6).toFixed(1)}px;--c:${colors[i % colors.length]};--r:${i % 2 ? '50%' : '50% 0'}"></span>`;
  }).join('');
  document.body.append(el);
  setTimeout(() => el.remove(), 1000);
}

function closeSheet() {
  if (reducedMotion || !sheet.open) return sheet.close();
  if (sheet.classList.contains('is-closing')) return;
  sheet.classList.add('is-closing');
  setTimeout(() => {
    sheet.classList.remove('is-closing');
    sheet.close();
  }, 200);
}

function showToast(text) {
  toast.textContent = text;
  toast.classList.add('is-visible');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('is-visible'), 2400);
}

// ?today=2026-12-10 — посмотреть календарь глазами любого дня.
function readToday() {
  const match = !built && /^(\d{4})-(\d{2})-(\d{2})$/.exec(params.get('today') ?? '');
  const now = match ? new Date(+match[1], +match[2] - 1, +match[3]) : new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function isUnlocked(day) {
  return preview || today >= new Date(year, 11, day);
}

function isToday(day) {
  return today.getTime() === new Date(year, 11, day).getTime();
}

// Поле reopen у дня: окошко один раз снова становится закрытым на каждом устройстве. Новое значение — ещё один раз.
function reopenOnce({ day, type, reopen }) {
  const doneKey = `advent-${year}-reopen-${day}`;
  try {
    if (localStorage.getItem(doneKey) === reopen) return;
    localStorage.setItem(storeKey, JSON.stringify([...loadOpened()].filter((d) => d !== day)));
    if (type === 'blindbox') localStorage.removeItem(unboxedKey);
    localStorage.setItem(doneKey, reopen);
  } catch {
    // Память недоступна — открытые окошки и так не запоминаются.
  }
}

function loadOpened() {
  if (preview) return new Set();
  try {
    return new Set(JSON.parse(localStorage.getItem(storeKey) ?? '[]'));
  } catch {
    return new Set();
  }
}

function markOpened(day) {
  opened.add(day);
  if (preview) return;
  try {
    localStorage.setItem(storeKey, JSON.stringify([...opened]));
  } catch {
    // Приватный режим браузера: окошко откроется, но не запомнится.
  }
}

function isUnboxed() {
  if (preview) return false;
  try {
    return localStorage.getItem(unboxedKey) === '1';
  } catch {
    return false;
  }
}

function markUnboxed() {
  if (preview) return;
  try {
    localStorage.setItem(unboxedKey, '1');
  } catch {
    // Приватный режим: в следующий раз коробка снова будет закрыта.
  }
}

function loadDeck() {
  if (preview) return 0;
  try {
    return Number(localStorage.getItem(deckKey)) || 0;
  } catch {
    return 0;
  }
}

function saveDeck(shown) {
  if (preview) return;
  try {
    localStorage.setItem(deckKey, shown);
  } catch {
    // Приватный режим: колода просто начнётся сначала.
  }
}

function plural(n, one, few, many) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function debounce(fn, ms) {
  let timer;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(fn, ms);
  };
}

// Типограф: неразрывный пробел после коротких слов и предлогов и перед тире, чтобы они не висели в конце строки.
// Тексты из content.js проходят через него один раз, при загрузке. Слова и знаки не меняются, только пробелы.
function typographAdvent(advent) {
  const fields = ['title', 'text', 'caption', 'terms', 'hint', 'gift', 'place'];
  for (const item of [...advent.days, ...advent.days.flatMap((day) => day.photos ?? []), advent.finale]) {
    for (const field of fields.filter((f) => typeof item[f] === 'string')) item[field] = typograph(item[field]);
  }
}

function typograph(text) {
  return text
    .replace(/(?<=^|[\s(«"„])([а-яёa-z]{1,2}|для|при|под|над|без|или|что|как|про)[ \t]+/giu, '$1\u00a0')
    .replace(/[ \t]+—/g, '\u00a0—');
}
