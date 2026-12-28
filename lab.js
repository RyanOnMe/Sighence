const find = selector => document.querySelector(selector);
const list = selector => [...document.querySelectorAll(selector)];
const loop = find('#loop');
const motion = find('#motion');
const game = find('#game');
const start = find('#start');
const quality = find('#quality');
const language = find('#language');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let english = false;
let visible = false;
let wanted = !reduce.matches;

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
// Direct links shouldn't start a second video download on the way down.
if (location.hash === '#gameplay' && !window.scrollY) {
  find('#gameplay').scrollIntoView({behavior:'instant'});
}
if (location.hash === '#journals' && !window.scrollY) {
  for (const image of list('.issue .portrait')) image.fetchPriority = 'high';
  find('#journals').scrollIntoView({behavior:'instant'});
}
new IntersectionObserver(([entry]) => {
  visible = entry.intersectionRatio >= .01;
  syncMotion();
}, {threshold:.01}).observe(find('.diorama'));
document.addEventListener('visibilitychange', syncMotion);
reduce.addEventListener('change', () => {
  wanted = !reduce.matches;
  syncMotion();
});

// The 1080p stream averages 4.5 Mbps. Pick a starting quality, then honor the viewer's choice.
const hd = game.getAttribute('src');
const connection = navigator.connection;
if (connection?.saveData || connection?.downlink < 5 ||
    ['slow-2g', '2g', '3g'].includes(connection?.effectiveType) ||
    (!connection && matchMedia('(max-width: 720px)').matches)) {
  quality.value = '720p';
}
quality.hidden = false;

// Start here, then let the native player handle seeking, fullscreen and replay.
function showPoster() {
  game.controls = false;
  start.hidden = false;
}
showPoster();
start.onclick = () => {
  const src = quality.value === '720p' ? game.dataset.lite : hd;
  if (game.getAttribute('src') !== src) game.src = src;
  game.controls = true;
  start.hidden = true;
  game.focus({preventScroll:true});
  game.play().catch(() => { /* The native controls stay visible. */ });
};
game.addEventListener('play', () => {
  start.hidden = true;
  game.controls = true;
  // A paused hero can still be downloading when the viewer starts the trailer.
  if (loop.networkState === loop.NETWORK_LOADING) {
    loop.classList.remove('ready');
    loop.removeAttribute('src');
    loop.load();
  }
});
game.addEventListener('ended', () => {
  if (!document.fullscreenElement && !game.webkitDisplayingFullscreen) {
    showPoster();
    // Restore the cover without discarding buffered media or fetching the film again.
    start.style.background = `center / cover no-repeat url("${game.poster}")`;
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

const labels = [['[data-en]','textContent','en'], ['[data-label]','ariaLabel','label'], ['[data-alt]','alt','alt']]
  .flatMap(([selector,key,field]) => list(selector).map(el => [el,key,el[key],el.dataset[field]]));
language.onclick = () => {
  english = !english;
  document.documentElement.lang = english ? 'en' : 'zh-CN';
  language.textContent = english ? '中' : 'EN';
  language.setAttribute('aria-label', english ? '切换到中文' : 'Switch to English');
  for (const [el,key,zh,en] of labels) el[key] = english ? en : zh;
  // Dialogue is already in Chinese on screen. Translate it from the first frame on EN.
  for (const track of game.textTracks) {
    track.mode = english && track.language === 'en' ? 'showing' : 'disabled';
  }
  motionLabel();
};
