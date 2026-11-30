// Только в собранной версии (scripts/build.mjs): тексты зашифрованы. Ключ берётся из секретной ссылки (#…),
// из памяти устройства или из пароля; после расшифровки подключаются app.js и finale.js.
// На iPhone иконка «Домой» открывается без #… и со своей памятью — там нужен пароль.
(async () => {
  const lock = window.ADVENT_LOCK;
  const storeKey = 'advent-key';
  const linkSecret = location.hash.slice(1);
  const stored = localStorage.getItem(storeKey);

  const dataKey = (linkSecret && await open(bytes(linkSecret), lock.link)) || (stored && bytes(stored));
  if (dataKey && await start(dataKey)) return;
  localStorage.removeItem(storeKey);
  showLock();

  async function start(key) {
    const plain = await open(key, lock.data);
    if (!plain) return false;
    localStorage.setItem(storeKey, text(key));
    // Ключ уже в памяти: убираем его из адреса, чтобы «Поделиться» не отправило секретную ссылку.
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    window.ADVENT = JSON.parse(new TextDecoder().decode(plain));
    // Фото зашифрованы тем же ключом (scripts/build.mjs): 12 байт iv, затем шифртекст. Отдаём адрес картинки в памяти.
    const aesKey = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['decrypt']);
    window.ADVENT_PHOTO = async (src) => {
      const response = await fetch(src);
      if (!response.ok) throw new Error(`Фото не загрузилось: ${response.status}`);
      const sealed = new Uint8Array(await response.arrayBuffer());
      const plainPhoto = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.subarray(0, 12) }, aesKey, sealed.subarray(12));
      return URL.createObjectURL(new Blob([plainPhoto], { type: 'image/webp' }));
    };
    document.body.classList.remove('is-locked');
    document.querySelector('.lock')?.remove();
    // Ключ из памяти расшифровывает раньше, чем браузер дочитал заглушки app.js и finale.js.
    if (document.readyState === 'loading') await new Promise((resolve) => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
    for (const placeholder of document.querySelectorAll('script[data-src]')) {
      const script = document.createElement('script');
      script.src = placeholder.dataset.src;
      script.async = false;
      document.body.append(script);
    }
    return true;
  }

  function showLock() {
    document.body.classList.add('is-locked');
    const form = document.createElement('form');
    form.className = 'lock';
    form.noValidate = true;
    form.innerHTML = `
      <i class="lock__icon" data-lucide="lock"></i>
      <h2 class="lock__title">Календарь закрыт</h2>
      <p class="lock__text">Открой его по&nbsp;ссылке, которую тебе прислали${lock.password ? ', или&nbsp;введи пароль' : ''}.</p>
      ${lock.password ? `
        <label class="lock__label" for="lock-password">Пароль</label>
        <input class="lock__input" id="lock-password" name="password" type="password" autocomplete="current-password" aria-describedby="lock-error" required>
        <p class="lock__error" id="lock-error" role="alert"></p>
        <button class="lock__button" type="submit">Открыть</button>` : ''}`;
    document.querySelector('.hero').after(form);
    window.lucide?.createIcons();
    form.addEventListener('submit', submit);
    // Ссылку вставили в ту же вкладку: меняется только #…, страница сама не перезагружается.
    addEventListener('hashchange', () => location.reload(), { once: true });
  }

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = form.elements.password;
    const button = form.querySelector('.lock__button');
    const error = form.querySelector('.lock__error');
    if (button.disabled) return;
    if (!input.value.trim()) return fail(form, input, error, 'Введи пароль');
    button.disabled = true;
    button.textContent = 'Открываю…';
    error.textContent = '';
    const key = await open(await passwordKey(input.value), lock.password);
    if (key && await start(key)) return;
    button.disabled = false;
    button.textContent = 'Открыть';
    fail(form, input, error, 'Пароль не подошёл');
  }

  function fail(form, input, error, message) {
    error.textContent = message;
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    form.classList.remove('is-wrong');
    void form.offsetWidth;
    form.classList.add('is-wrong');
  }

  async function passwordKey(password) {
    const normalized = password.normalize('NFC').trim().toLowerCase().replaceAll('ё', 'е').replace(/\s+/g, ' ');
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalized), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(lock.password.salt), iterations: lock.password.iterations }, base, 256);
    return new Uint8Array(bits);
  }

  // Неверный ключ — не ошибка, а «не подошёл»: AES-GCM отвергает его проверкой тега.
  async function open(raw, box) {
    try {
      const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
      return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(box.iv) }, key, bytes(box.ct)));
    } catch {
      return null;
    }
  }

  function bytes(base64) {
    return Uint8Array.from(atob(base64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  }

  function text(raw) {
    return btoa(String.fromCharCode(...raw));
  }
})();
