(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var rootEl = document.documentElement;
  var topbar = document.getElementById('topbar');
  var cover = document.getElementById('cover');
  var glow = document.getElementById('glow');
  var ghostEl = document.getElementById('ghost-no');
  var parallaxEls = Array.prototype.slice.call(document.querySelectorAll('[data-parallax]'));
  var groundEls = Array.prototype.slice.call(document.querySelectorAll('[data-ground]')).filter(function (el) { return el !== rootEl; });

  /* ---------- 滚动：地面切换、顶栏、封面视差、展品切换、图片视差 ---------- */

  var ticking = false;
  var lastGround = '';

  function measure() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset || 0;
    var vh = window.innerHeight || 1;
    if (cover) {
      var range = Math.max(1, cover.offsetHeight);
      var p = Math.min(1, Math.max(0, y / range));
      cover.style.setProperty('--p', p.toFixed(4));
      if (topbar) topbar.classList.toggle('is-on', y > cover.offsetHeight * 0.6);
    }

    var probe = vh * 0.32;
    var ground = 'night';
    for (var g = 0; g < groundEls.length; g++) {
      var gr = groundEls[g].getBoundingClientRect();
      if (gr.top <= probe && gr.bottom > probe) {
        ground = groundEls[g].getAttribute('data-ground') || 'night';
        break;
      }
    }
    if (ground !== lastGround) {
      lastGround = ground;
      rootEl.setAttribute('data-ground', ground);
    }

    if (reelEl && angles && angles.length && !reduce.matches) {
      var span = reelEl.offsetHeight - worksMain.offsetHeight;
      var wp = span > 0 ? -reelEl.getBoundingClientRect().top / span : 0;
      target = Math.max(0, Math.min(1, wp)) * (count - 1);
      start();
    }

    for (var i = 0; i < parallaxEls.length; i++) {
      var el = parallaxEls[i];
      if (reduce.matches) { el.style.setProperty('--py', '0px'); continue; }
      var r = el.getBoundingClientRect();
      if (r.bottom < -120 || r.top > vh + 120) continue;
      var s = parseFloat(el.getAttribute('data-parallax')) || 0;
      var d = (r.top + r.height / 2 - vh / 2) / vh;
      d = Math.max(-1, Math.min(1, d));
      el.style.setProperty('--py', (-d * s * r.height).toFixed(1) + 'px');
    }
  }

  function wantMeasure() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(measure);
    }
  }

  window.addEventListener('scroll', wantMeasure, { passive: true });
  window.addEventListener('resize', wantMeasure, { passive: true });
  measure();

  /* ---------- 指针聚光 ---------- */

  if (glow && window.matchMedia('(hover: hover)').matches) {
    var gx = 0;
    var gy = 0;
    var gt = false;
    window.addEventListener('pointermove', function (e) {
      gx = e.clientX;
      gy = e.clientY;
      if (!gt) {
        gt = true;
        requestAnimationFrame(function () {
          gt = false;
          glow.style.setProperty('--mx', gx + 'px');
          glow.style.setProperty('--my', gy + 'px');
        });
      }
    }, { passive: true });
  }

  /* ---------- 滚动显现 ---------- */

  var revealEls = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));

  if (reduce.matches || !('IntersectionObserver' in window)) {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting || en.boundingClientRect.top < 0) {
          en.target.classList.add('is-in');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach(function (el) { io.observe(el); });
  }

  /* ---------- 展品横排（随滚动逐件切换） ---------- */

  var carousel = document.getElementById('carousel');
  if (!carousel) return;

  var cards = Array.prototype.slice.call(carousel.querySelectorAll('.card'));
  var count = cards.length;
  var prevBtn = document.getElementById('prev');
  var nextBtn = document.getElementById('next');
  var nameEl = document.getElementById('now-name');
  var byEl = document.getElementById('now-by');
  var worksSec = document.getElementById('works');
  var reelEl = document.getElementById('works-reel');
  var worksMain = carousel.closest('.works__main');
  var unitsEl = document.getElementById('plan-units');
  var footEl = worksMain ? worksMain.querySelector('.works__foot') : null;
  var planEl = carousel.querySelector('.carousel__plan');
  var trackEl = document.getElementById('carousel-track');

  var works = cards.map(function (card) {
    return {
      no: card.querySelector('.card__no').textContent,
      name: card.querySelector('.card__name').textContent,
      by: card.querySelector('.card__by').textContent
    };
  });

  var pos = 0;      // 连续位置，单位为卡片
  var target = 0;   // 目标位置（整数）
  var active = -1;
  var raf = 0;
  var dragging = false;
  var angles = [];
  var stepPx = 400;
  var sMax = 1.18;

  function round(n) { return ((n % count) + count) % count; }

  function wrap(v) {
    v = round(v);
    return v > count / 2 ? v - count : v;
  }

  function layout() {
    var cw = carousel.clientWidth;
    if (!cw) return;
    var flat = carousel.classList.contains('carousel--flat');
    var small = cw < 640;
    var pw = Math.round(Math.min(cw * (small ? 0.8 : 0.62), 860));
    var lh = Math.round(Math.round(cw * (small ? 0.82 : 0.48)) * 9 / 16);
    sMax = small ? 1.08 : 1.18;
    carousel.style.setProperty('--pw', pw + 'px');

    function m(el, prop) { return el ? (parseFloat(getComputedStyle(el)[prop]) || 0) : 0; }
    var gapRaw = getComputedStyle(worksSec).getPropertyValue('--gap').trim() || '0.75rem';
    var gap = (parseFloat(gapRaw) || 0.75) * (gapRaw.indexOf('rem') > -1 ? (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) : 1);
    var mainH = worksMain ? worksMain.clientHeight : (window.innerHeight || 900);
    var nowEl = nameEl ? nameEl.parentNode : null;
    if (nowEl && footEl) {
      var probe = nowEl.cloneNode(true), pn = probe.querySelector('.works__name'), pb = probe.querySelector('.works__by'), nowH = 0;
      probe.removeAttribute('aria-live');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;box-sizing:border-box;width:' + nowEl.offsetWidth + 'px';
      footEl.appendChild(probe);
      for (var k = 0; k < works.length; k++) {
        pn.textContent = works[k].name;
        pb.textContent = works[k].by;
        nowH = Math.max(nowH, probe.offsetHeight);
      }
      footEl.removeChild(probe);
      footEl.style.setProperty('--now-h', Math.ceil(nowH) + 'px');
    }
    var labelGap = m(trackEl, 'marginTop');
    var footGap = m(footEl, 'marginTop');
    var rowBudget = mainH - m(worksMain, 'paddingTop') - m(worksMain, 'paddingBottom')
      - planEl.offsetHeight - m(unitsEl, 'marginTop') - unitsEl.offsetHeight
      - labelGap - footGap - (footEl ? footEl.offsetHeight : 0);

    var posterHt, posterTop, trackH;
    if (!flat) {
      rowBudget = Math.max(120, rowBudget);
      lh = Math.min(lh, Math.floor(rowBudget / sMax));
    }
    var w = Math.round(lh * 16 / 9);
    if (carousel.parentNode) carousel.parentNode.style.setProperty('--hang', Math.round(lh * sMax * 0.09 + 8) + 'px');
    var centreH = lh * sMax;
    var capH = Math.round(cw * (small ? 0.94 : 0.5) * 1491 / 1055);
    if (flat) {
      posterHt = Math.round(centreH);
      posterTop = 0;
      trackH = centreH;
    } else if (small || mainH > cw) {
      posterHt = Math.min(capH, Math.round(rowBudget + footGap - gap));
      trackH = Math.max(centreH, posterHt + gap - footGap);
      posterTop = 0;
    } else {
      trackH = centreH;
      var topH = centreH + footGap - gap;
      var symH = centreH + 2 * (Math.min(labelGap, footGap) - gap);
      if (symH >= topH * 0.8) {
        posterHt = Math.min(capH, Math.round(symH));
        posterTop = Math.round(centreH / 2 - posterHt / 2);
      } else {
        posterHt = Math.min(capH, Math.round(topH));
        posterTop = 0;
      }
    }
    var pbW = Math.round(posterHt * 1055 / 1491 / sMax);
    var pbH = Math.round(posterHt / sMax);
    carousel.style.setProperty('--lh', lh + 'px');
    carousel.style.setProperty('--track-h', Math.round(trackH) + 'px');
    cards.forEach(function (c) {
      var poster = c.classList.contains('card--poster');
      c.style.setProperty('--cw', (poster ? pbW : w) + 'px');
      c.style.setProperty('--ch', (poster ? pbH : lh) + 'px');
      if (poster) {
        c.style.setProperty('--ps', Math.min(1, lh / pbH).toFixed(3));
        c.style.setProperty('--pt', posterTop + 'px');
      }
    });
    angles = cards.map(function () { return 0; });
    stepPx = w * (small ? 0.74 : 0.58);
    carousel.style.setProperty('--step-px', stepPx.toFixed(1) + 'px');
    apply();
    wantMeasure();
  }

  function apply() {
    var flat = carousel.classList.contains('carousel--flat');
    for (var i = 0; i < count; i++) {
      var d = wrap(i - pos);
      var card = cards[i];
      card.style.setProperty('--d', d.toFixed(4));
      card.style.setProperty('--ad', Math.abs(d).toFixed(4));
      if (flat) {
        card.style.opacity = '';
        card.classList.toggle('is-far', Math.abs(d) > 3.5);
        card.style.zIndex = String(Math.round(100 - Math.abs(d) * 10));
        continue;
      }
      var ad = Math.abs(d);
      var t = Math.min(1, ad / 2.4);
      var v = Math.max(0, 1 - Math.max(0, ad - 1) / 1.4);
      var f = 0.5 * t;
      var s = sMax - (sMax - 0.42) * Math.pow(t, 0.85);
      card.style.setProperty('--f', f.toFixed(3));
      card.style.setProperty('--s', s.toFixed(3));
      card.style.setProperty('--b', (9 * Math.pow(t, 1.15)).toFixed(2));
      card.style.zIndex = String(Math.round(100 - ad * 10));
      card.style.opacity = v.toFixed(3);
      card.classList.toggle('is-far', ad > 2.4);
    }
  }

  function setActive(i) {
    if (i === active) return;
    active = i;
    nameEl.textContent = works[i].name;
    byEl.textContent = works[i].by;
    if (ghostEl) ghostEl.textContent = works[i].no;
    setHall(i < 1 ? 0 : i < 4 ? 1 : i < 7 ? 2 : 3);
  }

  var hallActive = -2;
  function setHall(h) {
    if (!unitsEl || h === hallActive) return;
    hallActive = h;
    unitsEl.classList.toggle('is-hall', h >= 0);
    for (var k = 0; k < unitsEl.children.length; k++) {
      unitsEl.children[k].classList.toggle('is-on', k === h);
    }
  }

  function tick() {
    raf = 0;
    if (dragging) return;
    var delta = target - pos;
    if (reduce.matches || Math.abs(delta) < 0.002) {
      pos = target;
    } else {
      pos += delta * 0.16;
    }
    apply();
    setActive(round(Math.round(pos)));
    if (pos !== target) raf = requestAnimationFrame(tick);
  }

  function start() {
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function goTo(index) {
    target = pos + wrap(index - pos);
    start();
  }

  function reelSpan() {
    if (!reelEl || !worksMain) return 0;
    return reelEl.offsetHeight - worksMain.offsetHeight;
  }

  function scrollToIndex(i) {
    var span = reduce.matches ? 0 : reelSpan();
    if (span <= 0) {
      goTo(i);
      worksSec.scrollIntoView({ behavior: 'auto', block: 'center' });
      return;
    }
    var idx = pos + wrap(i - pos);
    if (idx < 0) idx += count;
    if (idx > count - 1) idx -= count;
    var top = reelEl.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0);
    window.scrollTo({ top: Math.round(top + idx / (count - 1) * span), behavior: 'smooth' });
  }

  prevBtn.addEventListener('click', function () { scrollToIndex(round(Math.round(pos)) - 1); });
  nextBtn.addEventListener('click', function () { scrollToIndex(round(Math.round(pos)) + 1); });

  carousel.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { scrollToIndex(round(Math.round(pos)) - 1); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { scrollToIndex(round(Math.round(pos)) + 1); e.preventDefault(); }
    else if (e.key === 'Home') { scrollToIndex(0); e.preventDefault(); }
    else if (e.key === 'End') { scrollToIndex(count - 1); e.preventDefault(); }
  });

  carousel.addEventListener('dragstart', function (e) { e.preventDefault(); });

  /* 拖拽 */

  var startX = 0;
  var startPos = 0;
  var moved = 0;
  var pointerId = null;
  var downEl = null;

  carousel.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    dragging = true;
    pointerId = e.pointerId;
    startX = e.clientX;
    startPos = pos;
    moved = 0;
    downEl = e.target.closest ? e.target.closest('.card, .spot') : null;
    carousel.classList.add('is-drag');
    if (carousel.setPointerCapture) carousel.setPointerCapture(pointerId);
  });

  carousel.addEventListener('pointermove', function (e) {
    if (!dragging || e.pointerId !== pointerId) return;
    var dx = e.clientX - startX;
    moved = Math.max(moved, Math.abs(dx));
    pos = startPos - dx / stepPx;
    apply();
    setActive(round(Math.round(pos)));
  });

  function endDrag(e) {
    if (!dragging || (e && e.pointerId !== pointerId)) return;
    dragging = false;
    carousel.classList.remove('is-drag');
    if (carousel.releasePointerCapture && pointerId !== null) {
      try { carousel.releasePointerCapture(pointerId); } catch (_) {}
    }
    pointerId = null;
    scrollToIndex(Math.round(pos));
  }

  carousel.addEventListener('pointerup', endDrag);
  carousel.addEventListener('pointercancel', endDrag);

  carousel.addEventListener('click', function (e) {
    var target = downEl;
    downEl = null;
    if (moved > 6) { moved = 0; return; }
    if (!target) return;
    var i = target.classList.contains('spot') ? parseInt(target.dataset.work, 10) : cards.indexOf(target);
    if (i >= 0) scrollToIndex(i);
  });

  /* 横向滚轮 / 触控板 */

  var wheelAcc = 0;
  var wheelIdx = null;

  carousel.addEventListener('wheel', function (e) {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 4) return;
    e.preventDefault();
    if (wheelIdx === null) wheelIdx = Math.round(pos);
    wheelAcc += e.deltaX;
    var limit = stepPx * 0.45;
    while (Math.abs(wheelAcc) >= limit) {
      var dir = wheelAcc > 0 ? 1 : -1;
      wheelAcc -= dir * limit;
      wheelIdx += dir;
    }
    scrollToIndex(wheelIdx);
    window.clearTimeout(wheelTimer);
    wheelTimer = window.setTimeout(function () { wheelIdx = null; }, 240);
  }, { passive: false });

  var wheelTimer = 0;

  /* 竖向滚轮：一次滚轮走一张，自动停到下一件展品；到两端交还给页面 */
  var stepLock = 0;
  var stepAcc = 0;
  var stepTimer = 0;

  function stepBy(dir) {
    var cur = Math.round(target);
    var next = Math.max(0, Math.min(count - 1, cur + dir));
    if (next === cur) return false;
    target = next;
    var span = reelSpan();
    if (span > 0) {
      var top = reelEl.getBoundingClientRect().top + (window.scrollY || window.pageYOffset || 0);
      window.scrollTo({ top: Math.round(top + next * span / (count - 1)), behavior: 'instant' });
    }
    start();
    return true;
  }

  window.addEventListener('wheel', function (e) {
    if (reduce.matches || !reelEl || !worksMain || !angles.length || e.ctrlKey) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    var dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? (window.innerHeight || 900) : 1);
    if (!dy) return;
    var r = reelEl.getBoundingClientRect();
    if (r.top > 0.5 || r.bottom < worksMain.offsetHeight - 0.5) return;
    var cur = Math.round(target);
    var dir = dy > 0 ? 1 : -1;
    if ((cur <= 0 && dir < 0) || (cur >= count - 1 && dir > 0)) return;
    e.preventDefault();
    var now = (window.performance && window.performance.now) ? window.performance.now() : Date.now();
    if (Math.abs(dy) >= 50) {
      if (now - stepLock < 150) return;
      if (stepBy(dir)) stepLock = now;
      return;
    }
    if (now - stepLock < 480) return;
    stepAcc += dy;
    window.clearTimeout(stepTimer);
    stepTimer = window.setTimeout(function () { stepAcc = 0; }, 160);
    if (Math.abs(stepAcc) < 30) return;
    dir = stepAcc > 0 ? 1 : -1;
    stepAcc = 0;
    if (stepBy(dir)) stepLock = now;
  }, { passive: false });

  function onMode() {
    carousel.classList.toggle('carousel--flat', reduce.matches);
    worksSec.classList.toggle('is-flat', reduce.matches);
    layout();
    wantMeasure();
  }

  if (reduce.addEventListener) reduce.addEventListener('change', onMode);
  else if (reduce.addListener) reduce.addListener(onMode);

  if ('ResizeObserver' in window) {
    new ResizeObserver(function () { layout(); }).observe(carousel);
  } else {
    window.addEventListener('resize', function () { layout(); }, { passive: true });
  }

  setActive(0);
  layout();
  if (reduce.matches) onMode();

  /* ---------- 平面图点位：联动展品 ---------- */

  var spots = Array.prototype.slice.call(document.querySelectorAll('.spot'));

  spots.forEach(function (spot) {
    var i = parseInt(spot.dataset.work, 10);
    function show() {
      nameEl.textContent = works[i].name;
      byEl.textContent = works[i].by;
    }
    function hide() {
      if (active >= 0) {
        nameEl.textContent = works[active].name;
        byEl.textContent = works[active].by;
      }
    }
    spot.addEventListener('mouseenter', show);
    spot.addEventListener('mouseleave', hide);
    spot.addEventListener('focus', show);
    spot.addEventListener('blur', hide);
  });
})();
