// The buttons stay put. Only the bound paper above each hit area moves.
(() => {
  const section = find('#journals');
  const shelf = find('.shelf');
  const reader = find('#reader');
  const pages = find('.pages');
  const paging = find('.paging');
  const gutter = find('.gutter');
  const single = () => profiles[current].querySelector('.plate').offsetWidth === pages.offsetWidth;
  const entries = list('.issue');
  const profiles = entries.map(entry => document.getElementById(entry.dataset.profile));
  const pointer = matchMedia('(hover:hover) and (pointer:fine)');
  const clamp = value => Math.min(1, Math.max(-1, value));
  const animated = () => !reduce.matches && !!Element.prototype.animate;
  const canMove = event => event.detail !== 0 && animated();
  let current = 0;
  let motion;
  let drag;

  function bindBook(entry) {
    const book = entry.querySelector('.book');
    const binding = book.querySelector('.binding');
    const cover = book.querySelector('.cover');
    const gloss = book.querySelector('.gloss');
    const shadow = book.querySelector('.shadow');
    let x = 0, y = 0, lift = 0, angle = 0, press = 0;
    let over = false, down = false, frame = 0, last = 0;
    let targetX = 0, targetY = 0, width, rotation;
    const rest = () => parseFloat(getComputedStyle(entry).getPropertyValue('--r'));

    function reset() {
      cancelAnimationFrame(frame);
      frame = last = x = y = targetX = targetY = lift = press = angle = 0;
      over = down = false;
      for (const el of [binding, cover, gloss, shadow]) el.removeAttribute('style');
    }

    function draw(time) {
      // Time-based damping feels the same on a trackpad at 120 Hz and a mouse at 60 Hz.
      const dt = last ? Math.min(time - last, 48) : 16;
      const f = 1 - Math.exp(-dt / (over ? 58 : 72));
      last = time;
      x += (targetX - x) * f;
      y += (targetY - y) * f;
      lift += (Number(over) - lift) * f;
      press += (Number(down) - press) * (1 - Math.exp(-dt / 34));
      const z = rotation * (1 - lift * .85) + x * 1.2;
      const scale = 1 + .037 * lift - .035 * press;
      angle = Math.max(0, 27 * lift + 7 * x - 4 * press);
      binding.style.transform = `translateY(${-4.7 * lift + 1.3 * press}%) rotate(${z}deg)
        perspective(1900px) rotateX(${-5 * y}deg) rotateY(${5.7 * x}deg) scale(${scale})`;
      cover.style.transform = `perspective(${width * 8}px) rotateY(${-angle}deg)`;
      shadow.style.transform = `translate(${x * -2 + lift}%,${lift * 2.6}%) rotate(${z}deg) scale(${1 + lift * .02})`;
      gloss.style.transform = `translateX(${x * 22 + y * 7 - 6}%)`;
      gloss.style.opacity = .68 * lift;
      const error = Math.abs(targetX - x) + Math.abs(targetY - y)
        + Math.abs(Number(over) - lift) + Math.abs(Number(down) - press);
      if (error < .001) {
        frame = last = 0;
        if (!over && !down) reset();
      } else frame = requestAnimationFrame(draw);
    }
    function update() {
      if (frame || (!over && !down && !press && !lift)) return;
      width = book.clientWidth;
      rotation = rest();
      frame = requestAnimationFrame(draw);
    }
    function track(event) {
      if (event.pointerType === 'touch' || !pointer.matches || reduce.matches || shelf.inert) return;
      const rect = book.getBoundingClientRect();
      targetX = clamp(2 * (event.clientX - rect.left) / rect.width - 1);
      targetY = clamp(2 * (event.clientY - rect.top) / rect.height - 1);
      over = true;
      update();
    }
    entry.addEventListener('pointerenter', track);
    entry.addEventListener('pointermove', track);
    entry.addEventListener('pointerdown', event => {
      if (!reduce.matches && event.isPrimary && event.button === 0) {
        down = true;
        update();
      }
    });
    entry.addEventListener('pointerup', () => { down = false; update(); });
    entry.addEventListener('pointerleave', () => {
      targetX = targetY = 0;
      over = down = false;
      update();
    });
    entry.addEventListener('pointercancel', reset);
    return {book, reset, pose:() => ({
      angle, transform:binding.style.transform || `rotate(${rest()}deg)`,
      face:cover.cloneNode(true)
    })};
  }

  // One clock drives the lift, both faces of each sheet, and the shadows they cast.
  // Reversing it gives closing the same path and hinge as opening.
  function sequence(duration, reverse, cleanup) {
    const animations = [];
    const scraps = [];
    const changed = [];
    let returning = false;
    pages.classList.add('turning');
    const finish = () => {
      if (motion?.finish !== finish) return;
      motion = null;
      for (const animation of animations) animation.cancel();
      for (const el of scraps) el.remove();
      for (const el of changed) el.removeAttribute('style');
      pages.classList.remove('turning');
      cleanup(returning);
    };
    function animate(el, keyframes, start = 0, end = 1, easing = 'linear') {
      const animation = el.animate(keyframes, {
        duration:duration * (end - start), delay:duration * (reverse ? 1 - end : start),
        endDelay:duration * (reverse ? start : 1 - end),
        easing, fill:'both', direction:reverse ? 'reverse' : 'normal'
      });
      animations.push(animation);
    }
    function paper(parent, classes) {
      const el = document.createElement('div');
      el.className = classes;
      el.setAttribute('aria-hidden', 'true');
      parent.append(el);
      scraps.push(el);
      return el;
    }
    // Both sides face the viewer at rest. A positive angle lifts a left page.
    function hinge(el, left, order, from, to, start, end) {
      const sign = left ? 1 : -1;
      const distance = el.offsetWidth * 8;
      el.style.transformOrigin = left ? '100% 50%' : '0 50%';
      el.style.backfaceVisibility = 'hidden';
      el.style.zIndex = order;
      changed.push(el);
      const light = paper(el, 'turn-light');
      // A WebKit layer with nested transforms can still paint its mirrored back
      // during a flip. Cut each face at the edge-on angle as well.
      const edge = (90 - from) / (to - from);
      const keys = [0,edge - .001,edge + .001,1].map(offset => {
        const a = from + (to - from) * offset;
        const tilt = Math.sin(offset * Math.PI) * (left ? .9 : -.9);
        return {offset,opacity:a < 90 ? 1 : 0,
          transform:`perspective(${distance}px) rotateY(${a * sign}deg) skewY(${tilt}deg)`};
      });
      animate(el, keys, start, end, 'cubic-bezier(.36,.04,.29,1)');
      animate(light, [{opacity:0},{opacity:1,offset:.45},{opacity:0}], start, end);
    }
    // The inner paper is softer than its jacket. Bend a row of connected strips
    // around the seam. Each strip keeps its length and carries the live print.
    function curl(recto, verso, left, start, end) {
      const count = 9;
      const width = parseFloat(getComputedStyle(recto).width);
      const step = width / count;
      const distance = width * 9.5;
      const frames = Array.from({length:count}, () => []);
      const sign = left ? -1 : 1;
      const samples = 24;
      for (let t = 0; t <= samples; t++) {
        const phase = Math.PI * t / samples;
        const bend = Math.sin(phase);
        let x = 0, y = 0, z = 0;
        for (let i = 0; i < count; i++) {
          const a = phase + .83 * bend * (1 - (i * 2 + 1) / count);
          const dy = -width * bend * .036 * Math.sin(Math.PI * (i + 1) / count) - y;
          const side = (distance - z) * Math.cos(a) + x * Math.sin(a);
          frames[i].push({x, y, z, a, side, slope:Math.atan(dy / step)});
          x += step * Math.cos(a);
          y += dy;
          z += step * Math.sin(a);
        }
      }
      for (const el of [recto,verso]) {
        const face = el === recto ? 1 : -1;
        const side = sign * face;
        const edge = side > 0 ? 'left' : 'right';
        const art = el.closest('article').classList[0];
        for (let i = 0; i < count; i++) {
          const band = paper(pages, 'band ' + art);
          band.style[edge] = '50%';
          band.style.width = step + (i === count - 1 ? 0 : 1.5) + 'px';
          band.style.transformOrigin = edge + ' center';
          band.style.zIndex = 10 + i;
          const pane = document.createElement('div');
          pane.className = 'ink-strip';
          pane.style.width = width + 'px';
          pane.style[edge] = -step * i + 'px';
          pane.append(el.cloneNode(true));
          band.append(pane);
          const keys = frames[i].map(({x,y,z,a,side:dir,slope}) => ({
            transform:`perspective(${distance}px) translate3d(${x * sign}px,${y}px,${z}px)
              rotateY(${sign * (face > 0 ? -a : Math.PI - a)}rad) skewY(${slope * side}rad)`,
            opacity:dir * face > 0 ? 1 : 0
          }));
          const curve = 'cubic-bezier(.38,.055,.31,1)';
          animate(band, keys, start, end, curve);
          const light = paper(pane, 'turn-light');
          animate(light, [{opacity:0},{opacity:1,offset:.43},{opacity:0}], start, end, curve);
        }
        el.style.opacity = 0;
        changed.push(el);
      }
    }
    function shade(parent, left, start, end, landing = false) {
      const shadow = paper(parent, 'page-shade');
      shadow.style.transformOrigin = left ? '100% 50%' : '0 50%';
      if (left) shadow.classList.add('reverse');
      animate(shadow, landing ? [
        {opacity:0,transform:'scaleX(.1)'},
        {opacity:.9,transform:'scaleX(.89)',offset:.42},
        {opacity:.47,transform:'scaleX(1)',offset:.72},
        {opacity:0,transform:'scaleX(1)'}
      ] : [
        {opacity:0,transform:'scaleX(1)'},
        {opacity:.78,transform:'scaleX(.95)',offset:.27},
        {opacity:.38,transform:'scaleX(.46)',offset:.52},
        {opacity:0,transform:'scaleX(.08)'}
      ], start, end);
    }
    // All tracks share end points, including those with a delayed start.
    // Keep the same painted sheet when the reader changes direction mid-turn.
    function seek(fraction) {
      const time = duration * Math.max(.001, Math.min(.999, fraction));
      for (const animation of animations) {
        if (animation.playState !== 'paused') animation.pause();
        animation.currentTime = time;
      }
    }
    function release(commit) {
      returning = !commit;
      if (returning && animations[0].currentTime <= 1) return finish();
      for (const animation of animations) {
        animation.playbackRate = commit ? 1.18 : -1.25;
        animation.play();
      }
    }
    function play(kind) {
      motion = {kind, finish, seek, release, get returning() {return returning;}};
      animations[0].onfinish = finish;
    }
    return {animate, paper, hinge, curl, shade, play};
  }

  function unfold(open, index) {
    const {book, pose} = books[index];
    const moving = open ? shelf : reader;
    const start = moving.getBoundingClientRect();
    const cover = open ? pose() : null;
    books.forEach(item => item.reset());
    // Measure the destination in its natural layout. Float the outgoing view above it.
    moving.inert = true;
    moving.classList.add('leaving');
    moving.style.width = start.width + 'px';
    moving.style.height = start.height + 'px';
    if (open) select(index);
    else entries[index].setAttribute('aria-expanded', 'false');
    (open ? reader : shelf).hidden = false;
    const target = open ? reader : entries[index];
    target.focus({preventScroll:true});
    reveal(target);
    const sectionRect = section.getBoundingClientRect();
    moving.style.left = start.left - sectionRect.left + 'px';
    moving.style.top = start.top - sectionRect.top + 'px';

    const article = profiles[index];
    const small = single();
    const {face, transform, angle} = cover || pose();
    const slot = book.getBoundingClientRect();
    const spread = pages.getBoundingClientRect();
    const pageWidth = spread.width / (small ? 1 : 2);
    const dx = slot.left + slot.width / 2 - (spread.right - pageWidth / 2);
    const dy = slot.top + slot.height / 2 - (spread.top + spread.height / 2);
    pages.style.transformOrigin = small ? '50% 50%' : '75% 50%';
    book.style.visibility = 'hidden';

    const seq = sequence(open ? 805 : 620, !open, returning => {
      moving.hidden = true;
      moving.inert = false;
      moving.classList.remove('leaving');
      moving.removeAttribute('style');
      pages.removeAttribute('style');
      book.removeAttribute('style');
      if (returning) show(!open, index);
    });
    seq.animate(pages, [
      {transform:`translate(${dx}px,${dy}px) ${transform} scale(${slot.width / pageWidth},${slot.height / spread.height})`,
       easing:'cubic-bezier(.26,.54,.36,1)'},
      {transform:`translate(${small ? 0 : -pageWidth * .18}px,-1.4%) rotate(0deg) scale(.94)`,
       offset:.42,easing:'cubic-bezier(.25,.6,.26,1)'},
      {transform:'none',offset:.91},
      {transform:'none'}
    ]);
    seq.animate(gutter, [{opacity:0},{opacity:1}], .45, .83);
    seq.animate(shelf, [{opacity:1},{opacity:0}], 0, .31);
    seq.animate(paging, [{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}], .56, .94);
    const sheet = (name, left = false) => seq.paper(article,
      `turn-face ${name} ${small ? 'single' : left ? 'verso' : 'recto'}`);
    const front = sheet('front');
    face.querySelector('.portrait').loading = 'eager';
    front.append(face);
    face.style.transform = `scaleY(${spread.height / (pageWidth * 784 / 554)})`;
    seq.animate(face.querySelector('.gloss'), [{opacity:+face.querySelector('.gloss').style.opacity},
      {opacity:.45},{opacity:0}], 0, .47);
    const fly = sheet('flyleaf');
    const number = document.createElement('b');
    number.textContent = String(index + 1).padStart(2, '0');
    fly.append(number);
    seq.hinge(front, false, 36, angle, 180, .08, .78);
    if (small) seq.hinge(fly, false, 4, 0, 180, .23, .97);
    if (!small) {
      const inside = sheet('logo', true);
      inside.append(face.querySelector('.imprint').cloneNode(true));
      seq.hinge(inside, true, 1, 180 - angle, 0, .08, .78);
      seq.curl(fly, article.querySelector('.plate'), false, .23, .97);
      seq.shade(article.querySelector('.copy'), false, .2, .88);
      seq.shade(inside, true, .46, .88, true);
    } else {
      seq.shade(article, false, .18, .85);
    }
    seq.play(open ? 'open' : 'close');
  }

  function turn(previous, step) {
    const next = profiles[current];
    const small = single();
    const old = profiles[previous];
    old.classList.add('old');
    const seq = sequence(small ? 370 : 525, false, returning => {
      old.classList.remove('old');
      if (returning) select(previous);
    });
    const back = step < 0;
    if (small) {
      const top = back ? next : old;
      const under = back ? old : next;
      // On a single page the far side is off screen. Keep the visible part
      // under the finger throughout the swipe, right up to the spine.
      seq.hinge(top, false, 3, back ? 96 : 0, back ? 0 : 96, 0, 1);
      seq.shade(under, false, 0, 1, back);
    } else {
      seq.curl(old.querySelector(back ? '.plate' : '.copy'), next.querySelector(back ? '.copy' : '.plate'), back, 0, 1);
      seq.shade(next.querySelector(back ? '.plate' : '.copy'), back, 0, .86);
      seq.shade(old.querySelector(back ? '.copy' : '.plate'), !back, .32, .91, true);
    }
    seq.play(step);
  }

  const books = entries.map(bindBook);
  function select(index) {
    current = (index + entries.length) % entries.length;
    profiles.forEach((article, i) => {
      article.hidden = false;
      article.inert = current !== i;
      entries[i].setAttribute('aria-expanded', String(i === current));
    });
  }

  function reveal(element) {
    const target = section.offsetHeight <= innerHeight ? section : element;
    const rect = target.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > innerHeight) {
      target.scrollIntoView({block:rect.height > innerHeight ? 'start' : 'center', behavior:'instant'});
    }
  }

  function show(open, index) {
    books.forEach(item => item.reset());
    if (open) select(index);
    else entries[current].setAttribute('aria-expanded', 'false');
    shelf.hidden = open;
    reader.hidden = !open;
    const target = open ? reader : entries[current];
    target.focus({preventScroll:true});
    reveal(target);
  }

  entries.forEach((entry, index) => {
    entry.onclick = event => {
      if (canMove(event) && motion?.kind === 'close' && index === current) return motion.release(false);
      motion?.finish();
      if (canMove(event)) unfold(true, index);
      else show(true, index);
    };
  });
  function close(animate) {
    endDrag();
    if (animate && motion?.kind === 'open') return motion.release(false);
    motion?.finish();
    if (reader.hidden) return;
    if (animate) unfold(false, current);
    else show(false, current);
  }
  function browse(step, animate) {
    endDrag();
    if (animate && motion?.kind === -step && !motion.returning) return motion.release(false);
    motion?.finish();
    if (reader.hidden) return;
    const old = current;
    select(current + step);
    reveal(reader);
    if (animate) turn(old, step);
  }

  // Touch anywhere on the spread. With a mouse, keep the body text selectable.
  pages.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || motion || reader.inert || drag) return;
    if (event.pointerType === 'mouse' && !event.target.closest('.plate') && !event.target.matches('.copy')) return;
    // A drag starting in the margin must not select the new page's text on release.
    if (event.pointerType === 'mouse') event.preventDefault();
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, time:event.timeStamp,
      width:pages.offsetWidth, step:0, animate:animated()};
    pages.setPointerCapture(event.pointerId);
  });
  pages.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = drag.x - event.clientX;
    if (!drag.step) {
      const dy = Math.abs(event.clientY - drag.y);
      if (Math.max(Math.abs(dx), dy) < 9) return;
      if (Math.abs(dx) < dy * 1.3) return endDrag();
      drag.step = Math.sign(dx);
      pages.classList.add('grabbing');
      if (drag.animate) {
        const old = current;
        select(current + drag.step);
        turn(old, drag.step);
      }
    }
    if (drag.animate) motion.seek(.04 + dx * drag.step / drag.width);
  });
  function endDrag(event) {
    if (!drag || (event && event.pointerId !== drag.id)) return;
    const grip = drag;
    drag = null;
    pages.classList.remove('grabbing');
    if (pages.hasPointerCapture(grip.id)) pages.releasePointerCapture(grip.id);
    if (!grip.step) return;
    const distance = event?.type === 'pointerup' ? (grip.x - event.clientX) * grip.step : 0;
    const commit = distance > grip.width * .18 ||
      (distance > 34 && event.timeStamp - grip.time < 235);
    if (grip.animate) motion.release(commit);
    else if (commit) browse(grip.step, false);
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) pages.addEventListener(name, endDrag);

  find('#close').onclick = event => close(canMove(event));
  find('#prev').onclick = event => browse(-1, canMove(event));
  find('#next').onclick = event => browse(1, canMove(event));
  reader.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || document.fullscreenElement) return;
    if (event.key === 'Escape') close(false);
    else if (event.key === 'ArrowLeft') browse(-1, false);
    else if (event.key === 'ArrowRight') browse(1, false);
    else return;
    event.preventDefault();
  });
  function settle() {
    endDrag();
    motion?.finish();
    books.forEach(book => book.reset());
  }
  window.addEventListener('resize', settle);
  reduce.addEventListener('change', settle);
  pointer.addEventListener('change', settle);
  document.addEventListener('visibilitychange', settle);
  find('#language').addEventListener('click', settle);
})();
