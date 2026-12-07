export const TWEMOJI_OPTIONS = {
  base: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/',
  folder: 'svg',
  ext: '.svg',
};

let twemojiObserver = null;
let fallbackBound = false;

export function parseEmoji(el) {
  if (typeof window === 'undefined' || typeof window.twemoji === 'undefined') return;
  if (twemojiObserver) twemojiObserver.disconnect();
  try {
    window.twemoji.parse(el || document.body, TWEMOJI_OPTIONS);
  } finally {
    if (twemojiObserver) {
      twemojiObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
  }
}

export function initTwemojiObserver() {
  if (typeof window === 'undefined') return () => {};
  if (!fallbackBound) {
    fallbackBound = true;
    document.addEventListener(
      'error',
      (e) => {
        const img = e.target;
        if (img && img.tagName === 'IMG' && img.classList.contains('emoji') && img.alt) {
          img.replaceWith(document.createTextNode(img.alt));
        }
      },
      true
    );
  }

  let parseTimer = null;
  twemojiObserver = new MutationObserver(() => {
    if (parseTimer) clearTimeout(parseTimer);
    parseTimer = setTimeout(() => parseEmoji(document.body), 50);
  });
  twemojiObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
  parseEmoji(document.body);

  return () => {
    if (parseTimer) clearTimeout(parseTimer);
    if (twemojiObserver) {
      twemojiObserver.disconnect();
      twemojiObserver = null;
    }
  };
}

export function showFloatingText(parent, text, big = false) {
  if (!parent) return;
  const el = document.createElement('div');
  el.className = 'float-popup';
  el.textContent = text;
  el.style.cssText = `left:${Math.random() * 60 + 20}%;top:${Math.random() * 40 + 30}%;font-size:${big ? '1.5rem' : '1rem'}`;
  parent.appendChild(el);
  setTimeout(() => el.remove(), 900);
}

export function screenShake(el) {
  if (!el) return;
  el.classList.remove('shaking');
  void el.offsetWidth;
  el.classList.add('shaking');
  setTimeout(() => el.classList.remove('shaking'), 250);
}

export function spawnConfetti() {
  if (typeof document === 'undefined') return;
  const colors = ['#7C3AED', '#22D3EE', '#EC4899', '#F59E0B', '#10B981'];
  for (let i = 0; i < 60; i++) {
    const c = document.createElement('div');
    c.className = 'confetti-piece';
    c.style.cssText = `left:${Math.random() * 100}vw;top:-10px;background:${colors[Math.floor(Math.random() * colors.length)]};animation-duration:${Math.random() * 2 + 1.5}s;animation-delay:${Math.random() * 0.5}s`;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 3000);
  }
}
