const find = selector => document.querySelector(selector);
const list = selector => [...document.querySelectorAll(selector)];
const loop = find('#loop');
const motion = find('#motion');
const game = find('#game');
const start = find('#start');
const reader = find('#reader');
const entries = list('.issue');
const language = find('#language');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let english = false;
let visible = false;
let wanted = !reduce.matches;
let current = 0;

// Only load the film if the first screen is visible and motion is wanted.
function motionLabel() {
  const active = !loop.paused;
  motion.classList.toggle('playing', active);
  motion.setAttribute('aria-label', english
    ? active ? 'Pause animation' : 'Play animation'
    : active ? '暂停动画' : '播放动画');
}
function syncMotion() {
  if (!wanted || !visible || document.hidden || !game.paused) {
    loop.pause();
    return;
  }
  if (!loop.hasAttribute('src')) loop.src = loop.dataset.src;
  loop.muted = true;
  loop.play().catch(error => {
    if (error.name !== 'AbortError') {
      wanted = false;
      motionLabel();
    }
  });
}
loop.addEventListener('playing', () => {
  loop.classList.add('ready');
  motionLabel();
});
loop.addEventListener('pause', motionLabel);
loop.addEventListener('error', () => {
  loop.classList.remove('ready');
  motion.hidden = true;
});
motion.hidden = false;
motion.onclick = () => {
  wanted = loop.paused;
  if (wanted) game.pause();
  syncMotion();
};
new IntersectionObserver(([entry]) => {
  visible = entry.intersectionRatio >= .01;
  syncMotion();
}, {threshold:.01}).observe(find('.diorama'));
document.addEventListener('visibilitychange', syncMotion);
reduce.addEventListener('change', () => {
  wanted = !reduce.matches;
  syncMotion();
});

// Start here, then let the native player handle seeking, fullscreen and replay.
function showPoster() {
  game.controls = false;
  start.hidden = false;
}
showPoster();
start.onclick = () => {
  game.controls = true;
  start.hidden = true;
  game.focus({preventScroll:true});
  game.play().catch(() => { /* The native controls stay visible. */ });
};
game.addEventListener('play', () => {
  start.hidden = true;
  game.controls = true;
});
game.addEventListener('ended', () => {
  if (!document.fullscreenElement && !game.webkitDisplayingFullscreen) {
    showPoster();
    game.load();
  }
});
const onScreen = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting && !document.fullscreenElement && !game.webkitDisplayingFullscreen) {
    game.pause();
  }
});
onScreen.observe(game);
game.addEventListener('play', syncMotion);
game.addEventListener('pause', syncMotion);

// One spread occupies the shelf at a time. Keep the page controls in place while turning.
const shelf = find('.shelf');
const journals = find('#journals');
const profiles = entries.map(entry => document.getElementById(entry.dataset.profile));

function reveal(element, immediate) {
  const rect = element.getBoundingClientRect();
  if (rect.top >= 0 && rect.bottom <= innerHeight) return;
  element.scrollIntoView({
    block: rect.height > innerHeight ? 'start' : 'center',
    behavior: immediate || reduce.matches ? 'instant' : 'smooth'
  });
}

function readPage(index, immediate) {
  current = (index + entries.length) % entries.length;
  const opening = reader.hidden;
  profiles.forEach((profile, i) => {
    profile.hidden = i !== current;
    entries[i].setAttribute('aria-expanded', String(i === current));
  });
  shelf.hidden = true;
  reader.hidden = false;
  if (opening) reader.focus({preventScroll:true});
  reveal(journals.offsetHeight <= innerHeight ? journals : reader, immediate);
}

function closePage(immediate) {
  reader.hidden = true;
  shelf.hidden = false;
  entries[current].setAttribute('aria-expanded', 'false');
  entries[current].focus({preventScroll:true});
  reveal(journals.offsetHeight <= innerHeight ? journals : entries[current], immediate);
}

entries.forEach((button, i) => {
  button.onclick = event => readPage(i, event.detail === 0);
});
find('#prev').onclick = event => readPage(current - 1, event.detail === 0);
find('#next').onclick = event => readPage(current + 1, event.detail === 0);
find('#close').onclick = event => closePage(event.detail === 0);
reader.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || document.fullscreenElement) return;
  if (event.key === 'Escape') closePage(true);
  else if (event.key === 'ArrowLeft') readPage(current - 1, true);
  else if (event.key === 'ArrowRight') readPage(current + 1, true);
  else return;
  event.preventDefault();
});

const labels = [['[data-en]','textContent','en'], ['[data-label]','ariaLabel','label'], ['[data-alt]','alt','alt']]
  .flatMap(([selector,key,field]) => list(selector).map(el => [el,key,el[key],el.dataset[field]]));
language.onclick = () => {
  english = !english;
  document.documentElement.lang = english ? 'en' : 'zh-CN';
  language.textContent = english ? '中' : 'EN';
  language.setAttribute('aria-label', english ? '切换到中文' : 'Switch to English');
  for (const [el,key,zh,en] of labels) el[key] = english ? en : zh;
  motionLabel();
};
