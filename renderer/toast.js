const MAX_TOASTS = 3;
const LIFE_MS = 2800;

let toastHost = null;

function host() {
  if (!toastHost) toastHost = document.getElementById('toast');
  return toastHost;
}

export function showToast(msg, type = 'success', ttl = LIFE_MS) {
  const el = host();
  if (!el) return;

  // Не пломбируем одинаковые подряд идущие сообщения
  const last = el.lastElementChild;
  if (last && last.dataset.msg === String(msg) && !last.classList.contains('out')) return;

  while (el.children.length >= MAX_TOASTS) el.firstElementChild.remove();

  const item = document.createElement('div');
  item.className = 'toast-item ' + type;
  item.dataset.msg = String(msg);
  item.textContent = msg;
  el.appendChild(item);

  setTimeout(() => {
    item.classList.add('out');
    item.addEventListener('animationend', () => item.remove(), { once: true });
    // страховка, если анимация не запустилась (reduced motion)
    setTimeout(() => item.remove(), 400);
  }, ttl);
}
