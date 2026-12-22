const find = selector => document.querySelector(selector);
const list = selector => [...document.querySelectorAll(selector)];
const loop = find('#loop');
const motion = find('#motion');
const game = find('#game');
const start = find('#start');
const reader = find('#reader');
const guide = find('#guide');
const chapters = find('.chapters');
const steps = find('#steps');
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
  if (!wanted || !visible || document.hidden || !game.paused || !guide.paused) {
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
  if (wanted) {
    game.pause();
    guide.pause();
  }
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
const players = [game,guide];
const onScreen = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting && !document.fullscreenElement && !entry.target.webkitDisplayingFullscreen) {
      entry.target.pause();
    }
  }
});
for (const player of players) {
  onScreen.observe(player);
  player.addEventListener('play', () => {
    for (const other of players) if (other !== player) other.pause();
    syncMotion();
  });
  player.addEventListener('pause', syncMotion);
}

// Timestamps are relative to the individual clips.
const guides = [
  {
    level: '1–1',
    parts: [
      [0, '封管', '取一管紫盖样本，在左侧封管机加工。管盖变蓝，就可以拿走了。',
          'Seal', 'Pick up a purple tube. Use the sealer on the left and take the tube when its cap turns blue.'],
      [5.5, '配平', '蓝盖管放进 1 号孔，和 3 号孔的橙盖管配平。按 E 启动离心机。',
          'Balance', 'Place the blue tube in slot 1, across from the orange tube in slot 3. Press E to spin.'],
      [14, '取样', '八秒后取出绿盖成品。橙盖管留在原位，下一管还能接着用。',
          'Collect', 'After eight seconds, collect the green tube. Leave the orange one in place for the next run.']
    ]
  },
  {
    level: '1–3',
    parts: [
      [2, '冷藏', '把第一管放进离心机左边的冰箱。保鲜时间停住，委托倒计时继续。',
          'Chill', 'Put the first tube in the fridge left of the centrifuge. Freshness freezes, but the deadline keeps ticking.'],
      [5, '复检', '把第二管送去复检，等进度条走满，拿走报告。',
          'Review', 'Send the second tube for review. Collect your report when the progress bar fills.'],
      [13, '交齐', '看到“还差 1 件”？带上报告，回冰箱取出第一管，再把两样一起送到提交台。',
          'Deliver', 'One item short? Keep the report, grab the first tube from the fridge and hand in both at once.']
    ]
  },
  {
    level: '1–4',
    parts: [
      [1, '报修', '先去离心机右边的座机旁按 E。黄条开始走，师傅就出发了。',
          'Call', 'Press E at the phone to the right of the centrifuge. A yellow bar means help is on the way.'],
      [5, '分流', '机器暂时不能开新一轮，但成品还能拿。留一管冷藏，另一管去复检。',
          'Split', 'You can’t start a new run, but the last batch is ready. Chill one tube and send the other for review.'],
      [11.5, '抢时间', '维修黄条还没走完，复检报告就能交了。交完先去备料，等红灯一灭就接着转。',
          'Keep moving', 'Hand in the report before the repair bar fills. Prepare the next batch while you wait for the red light to go out.']
    ]
  },
  {
    level: '2–3',
    parts: [
      [0, '装皿', '取空皿，装好培养基。按 1、2 分别放进上下层，再按 E 启动。',
          'Load', 'Fill two dishes. Use 1 and 2 to load the upper and lower slots, then press E to start.'],
      [7, '穿插', '趁发光藻还在长，去冰箱取出那管现成的分离物，送去复检。报告一好就交单。',
          'Multitask', 'While the algae grow, take the prepared sample from the fridge for review. Collect and deliver the report.'],
      [19, '采收', '哪层先亮绿勾就先收哪层。错过采收时间，按那一层的数字键补光。',
          'Harvest', 'Harvest the first tray to show a green check. If a tray goes dormant, press its number key to turn its light back on.']
    ]
  }
];

function markChapter() {
  let active = 0;
  guides[current].parts.forEach(([at], i) => {
    if (guide.currentTime >= at) active = i;
  });
  Array.from(chapters.children).forEach((button, i) => {
    if (i === active) button.setAttribute('aria-current','step');
    else button.removeAttribute('aria-current');
    steps.children[i].classList.toggle('selected', i === active);
  });
}
for (const event of ['timeupdate', 'seeked']) guide.addEventListener(event, markChapter);

function typeset() {
  const {level,parts} = guides[current];
  const entry = entries[current];
  const title = entry.querySelector('.cover-title').textContent;
  const locale = english ? 2 : 0;
  reader.style.setProperty('--accent', getComputedStyle(entry).getPropertyValue('--accent'));
  find('#issue-title').textContent = title;
  find('#level').textContent = (english ? 'Stage ' : '关卡 ') + level +
    (current === 3 ? (english ? ' · Early build' : ' · 早期实机') : '');
  guide.setAttribute('aria-label', title + (english ? ' · Silent gameplay' : ' · 无声实机'));
  chapters.replaceChildren();
  steps.replaceChildren();
  for (const part of parts) {
    const [at] = part;
    const name = part[1 + locale];
    const button = document.createElement('button');
    const time = document.createElement('small');
    time.textContent = '0:' + String(Math.floor(at)).padStart(2, '0');
    button.append(time, name);
    button.onclick = () => {
      guide.currentTime = at;
      markChapter();
      guide.play().catch(() => {});
    };
    const step = document.createElement('li');
    const head = document.createElement('strong');
    head.textContent = name;
    step.append(head, part[2 + locale]);
    chapters.append(button);
    steps.append(step);
  }
  markChapter();
}

function readPage(index) {
  current = (index + entries.length) % entries.length;
  entries.forEach((entry, i) => entry.setAttribute('aria-expanded', String(i === current)));
  reader.hidden = false;
  guide.src = 'assets/issue-0' + (current + 1) + '.mp4';
  typeset();
  reader.focus({preventScroll:true});
  reader.scrollIntoView({block:'start'});
  if (!reduce.matches) guide.play().catch(() => {});
}
function closePage() {
  guide.pause();
  reader.hidden = true;
  entries[current].setAttribute('aria-expanded','false');
  entries[current].focus({preventScroll:true});
  entries[current].scrollIntoView({block:'center'});
}
entries.forEach((button, i) => {
  button.onclick = () => !reader.hidden && i === current ? closePage() : readPage(i);
});
find('#prev').onclick = () => readPage(current - 1);
find('#next').onclick = () => readPage(current + 1);
find('#close').onclick = closePage;
reader.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || document.fullscreenElement) return;
  if (event.key === 'Escape') closePage();
  if (event.target === guide) return;
  if (event.key === 'ArrowLeft') readPage(current - 1);
  if (event.key === 'ArrowRight') readPage(current + 1);
});

const labels = [['[data-en]','textContent','en'], ['[data-label]','ariaLabel','label'], ['[data-alt]','alt','alt']]
  .flatMap(([selector,key,field]) => list(selector).map(el => [el,key,el[key],el.dataset[field]]));
language.onclick = () => {
  english = !english;
  document.documentElement.lang = english ? 'en' : 'zh-CN';
  language.textContent = english ? '中' : 'EN';
  language.setAttribute('aria-label', english ? '切换到中文' : 'Switch to English');
  for (const [el,key,zh,en] of labels) el[key] = english ? en : zh;
  if (!reader.hidden) typeset();
  motionLabel();
};
