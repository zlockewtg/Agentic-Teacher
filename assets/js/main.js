/* ==========================================================================
   Agentic-Teacher Interactive Scripts
   Pure vanilla JS + inline SVGs (zero external chart/UI dependencies)
   All experimental numbers and curve vertices come verbatim from paper_source
   ========================================================================== */

(function () {
  'use strict';

  /* ---------- Helper: Probe drop-in videos gracefully ---------- */
  function attachAutoVideo(videoEl, src) {
    if (!videoEl) return;
    const host = videoEl.closest('.video-slot-host, .hero-slide');
    if (host) host.classList.remove('has-video');
    videoEl.removeAttribute('src');
    videoEl.load();

    if (!src) return;
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.muted = true;
    probe.onloadedmetadata = () => {
      videoEl.src = src;
      videoEl.load();
      if (host) host.classList.add('has-video');
      if (videoEl.closest('.hero-slide.active')) {
        videoEl.play().catch(() => {});
      }
    };
    probe.onerror = () => {
      if (host) host.classList.remove('has-video');
    };
    probe.src = src;
  }

  function initAllAutoVideos() {
    document.querySelectorAll('video.auto-video[data-src]').forEach((v) => {
      attachAutoVideo(v, v.getAttribute('data-src'));
    });
  }

  /* ---------- 1. Sticky Frosted Topbar, Detailed Left Page Guide & Scrollspy ---------- */
  function initNavigation() {
    const topbar = document.getElementById('topbar');
    const navLinks = Array.from(document.querySelectorAll('#navLinks a'));
    const sideToc = document.getElementById('sideToc');
    const sideGroups = Array.from(document.querySelectorAll('#sideTocList .toc-group'));
    const sideLinks = Array.from(document.querySelectorAll('#sideTocList .side-toc-link'));
    const sideSubLinks = Array.from(document.querySelectorAll('#sideTocList .side-toc-sublink'));
    const sideBar = document.getElementById('sideTocBar');
    const sidePct = document.getElementById('sideTocPct');
    const sections = navLinks
      .map((a) => document.querySelector(a.getAttribute('href')))
      .filter(Boolean);

    let activeMethodMod = 1;
    let activeAblationStep = 3;

    // Collect unique scroll targets for sub-links
    const subTargetIds = Array.from(new Set(sideSubLinks.map((a) => a.dataset.subTarget).filter(Boolean)));
    const subTargets = subTargetIds
      .map((id) => ({ id, el: document.getElementById(id) }))
      .filter((item) => item.el);

    function getAbsTop(el) {
      let top = 0;
      let node = el;
      while (node) {
        top += node.offsetTop || 0;
        node = node.offsetParent;
      }
      return top;
    }

    function onScroll() {
      const y = window.scrollY;
      topbar.classList.toggle('scrolled', y > 40);

      // Show left page guide cleanly once past the full-bleed dark hero
      if (sideToc) {
        sideToc.classList.toggle('visible', y > 320);
      }
      const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.max(0, Math.min(100, Math.round((y / docH) * 100)));
      if (sideBar) sideBar.style.width = `${pct}%`;
      if (sidePct) sidePct.textContent = `${pct}%`;

      let currentId = sections[0] ? sections[0].id : '';
      for (const sec of sections) {
        if (sec.offsetTop - 220 <= y) {
          currentId = sec.id;
        }
      }

      // Determine active sub-module inside current section
      let currentSubId = '';
      for (const item of subTargets) {
        if (getAbsTop(item.el) - 260 <= y) {
          currentSubId = item.id;
        }
      }

      navLinks.forEach((a) => {
        const active = a.getAttribute('href') === '#' + currentId;
        a.classList.toggle('active', active);
      });
      sideGroups.forEach((g) => {
        g.classList.toggle('is-active', g.dataset.groupSec === currentId);
      });
      sideLinks.forEach((a) => {
        const active = a.dataset.sec === currentId;
        a.classList.toggle('active', active);
      });
      sideSubLinks.forEach((a) => {
        if (a.dataset.sec !== currentId) {
          a.classList.remove('active');
          return;
        }
        if (a.dataset.jumpMod) {
          const onDetail = currentSubId === 'methodDetailStage';
          a.classList.toggle('active', onDetail && Number(a.dataset.jumpMod) === activeMethodMod);
        } else if (a.dataset.jumpStep) {
          const onAbl = currentSubId === 'curationAblation';
          a.classList.toggle('active', onAbl && Number(a.dataset.jumpStep) === activeAblationStep);
        } else {
          a.classList.toggle('active', a.dataset.subTarget === currentSubId);
        }
      });
    }

    // Clicking Method sub-links switches the active Method module and scrolls cleanly
    // Clicking Data Curation step links activates the matching curation step and scrolls cleanly
    sideSubLinks.forEach((a) => {
      if (a.dataset.jumpMod) {
        a.addEventListener('click', (e) => {
          e.preventDefault();
          const modNum = Number(a.dataset.jumpMod);
          activeMethodMod = modNum;
          window.dispatchEvent(new CustomEvent('agentic:select-method-module', { detail: { module: modNum } }));
          const target = document.getElementById('methodDetailStage');
          if (target) {
            const top = getAbsTop(target) - 76;
            window.scrollTo({ top, behavior: 'smooth' });
          }
          onScroll();
        });
      } else if (a.dataset.jumpStep) {
        a.addEventListener('click', (e) => {
          e.preventDefault();
          const stepNum = Number(a.dataset.jumpStep);
          activeAblationStep = stepNum;
          window.dispatchEvent(new CustomEvent('agentic:select-ablation-step', { detail: { step: stepNum } }));
          const target = document.getElementById('curationAblation');
          if (target) {
            const top = getAbsTop(target) - 84;
            window.scrollTo({ top, behavior: 'smooth' });
          }
          onScroll();
        });
      } else if (a.dataset.openDetails) {
        a.addEventListener('click', (e) => {
          e.preventDefault();
          const det = document.getElementById(a.dataset.openDetails);
          if (det) det.open = true;
          const target = document.getElementById(a.dataset.subTarget);
          if (target) {
            const top = getAbsTop(target) - 80;
            window.scrollTo({ top, behavior: 'smooth' });
          }
          onScroll();
        });
      }
    });

    // Keep collapsible-card pill label in sync with open/closed state
    document.querySelectorAll('.collapsible-card').forEach((det) => {
      const pill = det.querySelector('.cs-pill');
      if (!pill) return;
      const syncPill = () => { pill.textContent = det.open ? 'Click to collapse' : 'Click to expand'; };
      det.addEventListener('toggle', syncPill);
      syncPill();
    });

    window.addEventListener('agentic:method-module-changed', (e) => {
      if (e.detail && e.detail.module) {
        activeMethodMod = Number(e.detail.module);
        onScroll();
      }
    });

    window.addEventListener('agentic:ablation-step-changed', (e) => {
      if (e.detail && e.detail.step !== undefined) {
        activeAblationStep = Number(e.detail.step);
        onScroll();
      }
    });

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- 2. Hero Showcase Carousel ---------- */
  function initHeroCarousel() {
    const slides = Array.from(document.querySelectorAll('#heroMedia .hero-slide'));
    const dots = Array.from(document.querySelectorAll('#heroDots .hero-dot'));
    const titleEl = document.getElementById('heroSlideTitle');
    const toggleBtn = document.getElementById('heroPlayToggle');
    const iconEl = document.getElementById('heroPlayIcon');

    const SLIDE_MS = 5500;
    let idx = 0;
    let playing = true;
    let elapsed = 0;
    let lastTs = performance.now();

    function activateSlide(newIdx) {
      idx = (newIdx + slides.length) % slides.length;
      elapsed = 0;
      slides.forEach((s, i) => {
        const on = i === idx;
        s.classList.toggle('active', on);
        const vid = s.querySelector('video');
        if (vid && s.classList.contains('has-video')) {
          if (on) {
            vid.currentTime = 0;
            vid.play().catch(() => {});
          } else {
            vid.pause();
          }
        }
      });
      if (titleEl) {
        titleEl.textContent = slides[idx].getAttribute('data-title') || '';
      }
      dots.forEach((d, i) => {
        d.classList.toggle('done', i < idx);
        const fill = d.querySelector('.hero-dot-fill');
        if (fill) fill.style.width = i < idx ? '100%' : '0%';
      });
    }

    dots.forEach((d) => {
      d.addEventListener('click', () => activateSlide(Number(d.dataset.slide)));
    });

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        playing = !playing;
        iconEl.innerHTML = playing
          ? '<rect x="2" y="1.5" width="2.8" height="9" rx="0.8"/><rect x="7.2" y="1.5" width="2.8" height="9" rx="0.8"/>'
          : '<path d="M3 1.8L10.5 6L3 10.2V1.8Z"/>';
      });
    }

    function tick(now) {
      const dt = now - lastTs;
      lastTs = now;
      if (playing) {
        elapsed += dt;
        const pct = Math.min(100, (elapsed / SLIDE_MS) * 100);
        const fill = dots[idx] && dots[idx].querySelector('.hero-dot-fill');
        if (fill) fill.style.width = pct + '%';
        if (elapsed >= SLIDE_MS) {
          activateSlide(idx + 1);
        }
      }
      requestAnimationFrame(tick);
    }

    activateSlide(0);
    requestAnimationFrame(tick);
  }

  /* ---------- Shared Helper: t* Intervention-Frame Branching Pair Controller ---------- */
  function createSequentialPairController(cfg) {
    const ICON_PAUSE = '<rect x="2" y="1.5" width="2.8" height="9" rx="0.8"/><rect x="7.2" y="1.5" width="2.8" height="9" rx="0.8"/>';
    const ICON_PLAY = '<path d="M3 1.8L10.5 6L3 10.2V1.8Z"/>';

    const {
      failVideo, repVideo, repWristVideo, hasWristFn,
      failFrame, repFrame, waitOverlay,
      playBtn, playIcon, scrubber, splitTick, clockEl, speedBtns,
      onPhaseTick
    } = cfg;

    let startFrame = 0;
    let failSteps = 520;
    let branched = false; // false = left playing prefix [0 .. t*], right standby; true = BOTH playing from t* onward!
    let playing = false;
    let rate = 2;

    function isWristOn() {
      return Boolean(repWristVideo && (!hasWristFn || hasWristFn()));
    }

    function safeDur(v, fallback) {
      return (v && Number.isFinite(v.duration) && v.duration > 0.05) ? v.duration : fallback;
    }

    function getHandoffTime() {
      const durF = safeDur(failVideo, 12.0);
      if (!startFrame || !failSteps || failSteps <= 0) return 0;
      const ratio = Math.max(0, Math.min(0.95, startFrame / failSteps));
      return ratio * durF;
    }

    function applyRate(r) {
      rate = r;
      if (failVideo) failVideo.playbackRate = r;
      if (repVideo) repVideo.playbackRate = r;
      if (repWristVideo) repWristVideo.playbackRate = r;
    }

    function updateWaitText() {
      if (waitOverlay) {
        waitOverlay.innerHTML = startFrame > 0
          ? `<span>&#9203; Waiting for left rollout to reach t* (f=${startFrame}) · Click to branch now</span>`
          : `<span>&#9203; Branching from f=0</span>`;
      }
    }

    function updateFrameClasses(leftEnded) {
      if (failFrame) {
        failFrame.classList.toggle('seq-active', !leftEnded);
        failFrame.classList.toggle('seq-done', Boolean(leftEnded));
      }
      if (repFrame) {
        repFrame.classList.toggle('seq-standby', !branched);
        repFrame.classList.toggle('seq-active', branched);
      }
    }

    function updatePlayIcon() {
      if (playIcon) playIcon.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
    }

    function seekGlobal(gT, shouldPlay) {
      const durF = safeDur(failVideo, 12.0);
      const durR = safeDur(repVideo, 12.0);
      const handoff = getHandoffTime();
      const durTot = Math.max(durF, handoff + durR);
      const t = Math.max(0, Math.min(durTot - 0.02, gT));

      applyRate(rate);
      const leftDone = t >= durF - 0.04;
      branched = (t >= handoff - 0.02) || (handoff <= 0.05);

      if (failVideo) {
        const fT = Math.min(durF - 0.04, t);
        if (failVideo.readyState >= 1 || fT > 0) failVideo.currentTime = Math.max(0, fT);
        if (shouldPlay && !leftDone) {
          failVideo.play().catch(() => {});
        } else {
          failVideo.pause();
        }
      }

      if (repVideo) {
        if (!branched) {
          repVideo.pause();
          if (repVideo.readyState >= 1) repVideo.currentTime = 0;
          if (repWristVideo) {
            repWristVideo.pause();
            if (repWristVideo.readyState >= 1) repWristVideo.currentTime = 0;
          }
        } else {
          const rT = Math.max(0, Math.min(durR - 0.04, t - handoff));
          const repDone = rT >= durR - 0.05;
          if (repVideo.readyState >= 1 || rT > 0) repVideo.currentTime = rT;
          if (isWristOn() && repWristVideo && repWristVideo.readyState >= 1) repWristVideo.currentTime = rT;
          if (shouldPlay && !repDone) {
            repVideo.play().catch(() => {});
            if (isWristOn() && repWristVideo) repWristVideo.play().catch(() => {});
          } else {
            repVideo.pause();
            if (repWristVideo) repWristVideo.pause();
          }
        }
      }

      playing = Boolean(shouldPlay);
      updateFrameClasses(leftDone);
      updatePlayIcon();
      syncUI();
    }

    function pauseAll() {
      playing = false;
      if (failVideo) failVideo.pause();
      if (repVideo) repVideo.pause();
      if (repWristVideo) repWristVideo.pause();
      updatePlayIcon();
    }

    function resumeCurrent() {
      const durF = safeDur(failVideo, 12.0);
      const handoff = getHandoffTime();
      let gT = 0;
      if (!branched) {
        gT = (failVideo && Number.isFinite(failVideo.currentTime)) ? failVideo.currentTime : 0;
      } else {
        const rT = (repVideo && Number.isFinite(repVideo.currentTime)) ? repVideo.currentTime : 0;
        const fT = (failVideo && Number.isFinite(failVideo.currentTime)) ? failVideo.currentTime : durF;
        gT = Math.max(fT, handoff + rT);
      }
      seekGlobal(gT, true);
    }

    function syncUI() {
      const durF = safeDur(failVideo, 12.0);
      const durR = safeDur(repVideo, 12.0);
      const handoff = getHandoffTime();
      const durTot = Math.max(durF, handoff + durR);
      const splitPct = durTot > 0 ? (handoff / durTot) * 100 : 0;
      if (splitTick) splitTick.style.left = `${splitPct.toFixed(1)}%`;

      const fT = (failVideo && Number.isFinite(failVideo.currentTime)) ? failVideo.currentTime : 0;
      const rT = (repVideo && Number.isFinite(repVideo.currentTime)) ? repVideo.currentTime : 0;

      // Trigger simultaneous branching the exact instant left reaches intervention frame t*!
      if (!branched && playing && (handoff <= 0.05 || fT >= handoff - 0.03)) {
        branched = true;
        if (repVideo) {
          applyRate(rate);
          if (repVideo.readyState >= 1) repVideo.currentTime = 0;
          repVideo.play().catch(() => {});
        }
        if (isWristOn() && repWristVideo) {
          if (repWristVideo.readyState >= 1) repWristVideo.currentTime = 0;
          repWristVideo.play().catch(() => {});
        }
      }

      const leftEnded = Boolean(failVideo && (failVideo.ended || (Number.isFinite(failVideo.duration) && failVideo.duration > 0.2 && fT >= failVideo.duration - 0.04)));
      const repEnded = Boolean(branched && repVideo && (repVideo.ended || (Number.isFinite(repVideo.duration) && repVideo.duration > 0.2 && rT >= repVideo.duration - 0.04)));
      updateFrameClasses(leftEnded);

      // Keep wrist PiP locked to repair video
      if (branched && isWristOn() && repWristVideo && repWristVideo.readyState >= 2 && Math.abs(repWristVideo.currentTime - rT) > 0.14) {
        repWristVideo.currentTime = rT;
      }

      // Compute unified global time
      let gT = fT;
      if (branched) {
        gT = leftEnded ? (handoff + rT) : Math.max(fT, handoff + rT);
      }
      const globalPct = durTot > 0 ? Math.max(0, Math.min(100, (gT / durTot) * 100)) : 0;
      if (scrubber) scrubber.value = globalPct.toFixed(1);

      if (clockEl) {
        if (!branched) {
          clockEl.textContent = `Prefix ${fT.toFixed(1)}s → t* ${handoff.toFixed(1)}s`;
        } else {
          clockEl.textContent = `t* Branch · +${rT.toFixed(1)}s / ${durR.toFixed(1)}s`;
        }
      }

      if (onPhaseTick) {
        if (!branched) {
          onPhaseTick('fail', handoff > 0 ? Math.min(1, fT / handoff) : 0, fT, handoff);
        } else {
          onPhaseTick('repair', durR > 0 ? Math.min(1, rT / durR) : 0, rT, durR);
        }
      }

      // When BOTH left failure AND right repair have finished, loop cleanly back to 0!
      if (playing && leftEnded && repEnded) {
        seekGlobal(0, true);
      }
    }

    if (failVideo) {
      failVideo.addEventListener('loadedmetadata', () => {
        applyRate(rate);
        if (playing && getHandoffTime() <= 0.05 && !branched) {
          branched = true;
          if (repVideo) repVideo.play().catch(() => {});
          if (isWristOn() && repWristVideo) repWristVideo.play().catch(() => {});
        }
        syncUI();
      });
    }
    if (repVideo) {
      repVideo.addEventListener('loadedmetadata', () => {
        applyRate(rate);
        if (!branched) {
          repVideo.pause();
          repVideo.currentTime = 0;
        }
        syncUI();
      });
    }

    // Click right standby video to jump directly to t* and watch both branch side-by-side
    if (repFrame) {
      repFrame.addEventListener('click', () => {
        if (!branched) seekGlobal(getHandoffTime(), true);
      });
    }

    if (playBtn) {
      playBtn.addEventListener('click', () => {
        if (playing) pauseAll();
        else resumeCurrent();
      });
    }

    if (scrubber) {
      scrubber.addEventListener('input', () => {
        const pct = parseFloat(scrubber.value) / 100;
        const durF = safeDur(failVideo, 12.0);
        const durR = safeDur(repVideo, 12.0);
        const handoff = getHandoffTime();
        const durTot = Math.max(durF, handoff + durR);
        seekGlobal(pct * durTot, playing);
      });
    }

    if (speedBtns && speedBtns.length) {
      speedBtns.forEach((b) => {
        b.addEventListener('click', () => {
          speedBtns.forEach((x) => x.classList.toggle('active', x === b));
          applyRate(parseFloat(b.dataset.rate));
        });
      });
    }

    applyRate(rate);
    updateWaitText();
    updateFrameClasses(false);

    return {
      setHandoff: (sf, fs) => {
        startFrame = Number(sf) || 0;
        failSteps = Number(fs) || 520;
        updateWaitText();
      },
      resetAndPlay: (shouldPlay) => seekGlobal(0, Boolean(shouldPlay)),
      jumpToBranch: (shouldPlay) => seekGlobal(getHandoffTime(), Boolean(shouldPlay)),
      pauseAll,
      resumeCurrent,
      setRate: applyRate,
      syncUI,
      isBranched: () => branched,
      isPlaying: () => playing
    };
  }

  /* ---------- 3. At a Glance: 4-Domain Multi-Benchmark Repair Showcase ---------- */
  function initAtAGlance() {
    const catalog = window.AGENTIC_FM_CATALOG;

    const tabs = Array.from(document.querySelectorAll('#glanceBenchTabs .tab-pill'));
    const domainTag = document.getElementById('glanceDomainTag');
    const simStage = document.getElementById('glanceSimStage');
    const realStage = document.getElementById('glanceRealStage');
    const metaBar = document.getElementById('glanceMetaBar');
    const taskSelect = document.getElementById('glanceTaskSelect');
    const fmSelect = document.getElementById('glanceFmSelect');

    const failTitle = document.getElementById('gFailTitle');
    const failBadge = document.getElementById('gFailBadge');
    const failCam = document.getElementById('gFailCamTag');
    const failPill = document.getElementById('gFailPill');
    const failFrame = document.getElementById('gFailFrame');
    const failVid = document.getElementById('gFailVideo');

    const repTitle = document.getElementById('gRepTitle');
    const repBadge = document.getElementById('gRepBadge');
    const repCam = document.getElementById('gRepCamTag');
    const repPill = document.getElementById('gRepPill');
    const repFrame = document.getElementById('gRepFrame');
    const repVid = document.getElementById('gRepVideo');
    const repWristWrap = document.getElementById('gRepWristWrap');
    const repWristVid = document.getElementById('gRepWristVideo');
    const waitOverlay = document.getElementById('gWaitOverlay');

    const playBtn = document.getElementById('gPlayBtn');
    const playIcon = document.getElementById('gPlayIcon');
    const scrubber = document.getElementById('gScrubber');
    const splitTick = document.getElementById('gSplitTick');
    const clockEl = document.getElementById('gClock');
    const speedBtns = Array.from(document.querySelectorAll('#gSpeedGroup .speed-btn'));

    if (!tabs.length || !catalog) return;

    const benchMap = {};
    catalog.benchmarks.forEach((b) => { benchMap[b.id] = b; });

    let activeDomain = 'libero';
    let activeTaskSlug = 'two-moka-stove';
    let activeFmIdx = 0;
    let hasWrist = false;

    const gSeq = createSequentialPairController({
      failVideo: failVid,
      repVideo: repVid,
      repWristVideo: repWristVid,
      hasWristFn: () => hasWrist,
      failFrame,
      repFrame,
      waitOverlay,
      playBtn,
      playIcon,
      scrubber,
      splitTick,
      clockEl,
      speedBtns
    });

    function escHtml(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function fmTitle(fm) {
      return fm.displayName || fm.label || fm.id;
    }

    function renderSimPair() {
      const bench = benchMap[activeDomain];
      if (!bench) return;
      const task = bench.tasks.find((t) => t.slug === activeTaskSlug) || bench.tasks[0];
      if (!task) return;
      activeTaskSlug = task.slug;
      const fm = task.failureModes[activeFmIdx] || task.failureModes[0];
      if (!fm) return;

      const deltaPp = task.oursSr - task.baseSr;
      const deltaStr = deltaPp >= 0 ? `+${deltaPp}` : `${deltaPp}`;
      domainTag.textContent = `${bench.name} · ${task.slug}: ${task.baseSr}% → ${task.oursSr}% (${deltaStr})`;

      const epTag = `ep${String(fm.repEpisode).padStart(2, '0')}`;
      const name = fmTitle(fm);
      failTitle.innerHTML = `Before Repair · Base &pi;<sub>0</sub> (<code>${epTag}</code>)`;
      failBadge.textContent = `FAIL · ${fm.frequency} ep${fm.frequency > 1 ? 's' : ''}`;
      failCam.textContent = `${bench.name} · Base π₀`;
      failPill.textContent = name.length > 34 ? name.slice(0, 33) + '…' : name;
      if (failVid.getAttribute('src') !== fm.failVideo) {
        failVid.src = fm.failVideo;
        failVid.load();
      }

      repTitle.innerHTML = `After Repair · Code Policy (<code>t* = f${fm.startFrame}</code>)`;
      repBadge.textContent = fm.repairSteps ? `SUCCESS · ${fm.repairSteps} steps` : `SUCCESS · ${fm.programId}`;
      repCam.textContent = `${bench.name} · ${fm.programId}`;
      repPill.textContent = `Branches at f=${fm.startFrame} ✓`;
      if (repVid.getAttribute('src') !== fm.repairVideo) {
        repVid.src = fm.repairVideo;
        repVid.load();
      }

      hasWrist = (activeDomain === 'libero' && task.slug === 'two-moka-stove' && fm.id === 'open_alignment_lost');
      if (hasWrist) {
        const wSrc = 'assets/videos/demo/moka_ep04_f155_repair_wrist.mp4';
        repWristWrap.style.display = 'block';
        if (repWristVid.getAttribute('src') !== wSrc) {
          repWristVid.src = wSrc;
          repWristVid.load();
        }
      } else {
        repWristWrap.style.display = 'none';
        repWristVid.pause();
      }

      metaBar.innerHTML = `<span><strong>${escHtml(bench.name)} · ${escHtml(task.slug)} — ${escHtml(name)}:</strong> ${escHtml(fm.mechanism)}</span><a href="#method" style="font-family: var(--font-mono); font-size: 11.5px; font-weight: 700; white-space: nowrap;">Explore all 49 FMs &darr;</a>`;

      // Branching lockstep playback: left runs prefix [0..t*], then BOTH run side-by-side from t*!
      gSeq.setHandoff(fm.startFrame, fm.failSteps);
      gSeq.resetAndPlay(true);
    }

    function populateFmOptions(task, preferredFmId) {
      fmSelect.innerHTML = task.failureModes.map((fm, idx) => {
        const nm = fmTitle(fm);
        const shortLbl = nm.length > 62 ? nm.slice(0, 61) + '…' : nm;
        return `<option value="${idx}">${escHtml(shortLbl)} (t* = f${fm.startFrame})</option>`;
      }).join('');
      let idx = 0;
      if (preferredFmId) {
        const found = task.failureModes.findIndex((f) => f.id === preferredFmId);
        if (found >= 0) idx = found;
      }
      activeFmIdx = idx;
      fmSelect.value = String(idx);
    }

    // Real-World Task + Failure-Mode paired repair catalog inside Repair Cases
    const RW_GLANCE_CATALOG = [
      {
        slug: 'water-pouring',
        label: 'Water pouring (10% → 90% · 2 FMs)',
        domainTag: 'Real World · Water pouring: 10% → 90% (+80)',
        failureModes: [
          {
            id: 'spout_alignment',
            label: 'Pouring alignment: spout off-center (53.64 → 2.91 mm)',
            failTitle: 'Before Repair · Base &pi;<sub>0</sub> (Spout off-center: 53.64 mm)',
            failBadge: 'FAIL · 10% Base SR',
            failCam: 'RealSense D435i · Base π₀',
            failPill: 'Spout off-center',
            failVideo: 'assets/videos/rw_pouring_align_base.mp4',
            repTitle: 'After Repair · Code Policy (Align 2.91 mm, pour &amp; level)',
            repBadge: 'REPAIRED · 90% SR',
            repCam: 'Franka + Robotiq · Code Policy',
            repPill: 'Error 53.64 → 2.91 mm ✓',
            repVideo: 'assets/videos/rw_pouring_align_repair.mp4',
            showFig2: false,
            meta: '<span><strong>Real World · Water pouring (Pouring alignment):</strong> Base &pi;<sub>0</sub> reaches the mug with a 53.64&nbsp;mm spout offset; Agentic-Teacher restores the pre-pour pose, centers the spout within <strong>2.91&nbsp;mm</strong>, completes the pour, and returns the kettle upright—lifting standalone &pi;<sub>0</sub> from 10% to <strong>90%</strong>.</span><a href="#real-world" style="font-family: var(--font-mono); font-size: 11.5px; font-weight: 700; white-space: nowrap;">Real-world section &darr;</a>'
          },
          {
            id: 'handle_grasp',
            label: 'Handle grasp: missed kettle handle',
            failTitle: 'Before Repair · Base &pi;<sub>0</sub> (Handle grasp: missed handle)',
            failBadge: 'FAIL · 10% Base SR',
            failCam: 'RealSense D435i · Base π₀',
            failPill: 'Missed kettle handle',
            failVideo: 'assets/videos/rw_pouring_grasp_base.mp4',
            repTitle: 'After Repair · Code Policy (Retract, align, close &amp; lift)',
            repBadge: 'REPAIRED · 90% SR',
            repCam: 'Franka + Robotiq · Code Policy',
            repPill: 'Verified handle grasp ✓',
            repVideo: 'assets/videos/rw_pouring_grasp_repair.mp4',
            showFig2: false,
            meta: '<span><strong>Real World · Water pouring (Handle grasp):</strong> Base &pi;<sub>0</sub> closes off the kettle handle; local code-policy repair retracts and opens the gripper, aligns with the handle, closes, verifies grip, and lifts cleanly.</span><a href="#real-world" style="font-family: var(--font-mono); font-size: 11.5px; font-weight: 700; white-space: nowrap;">Real-world section &darr;</a>'
          }
        ]
      },
      {
        slug: 'corn-roasting',
        label: 'Corn roasting (30% → 100% · 2 FMs)',
        domainTag: 'Real World · Corn roasting: 30% → 100% (+70)',
        failureModes: [
          {
            id: 'handle_collision',
            label: 'Door closing: handle collision during descent',
            failTitle: 'Before Repair · Base &pi;<sub>0</sub> (Door closing: handle collision)',
            failBadge: 'FAIL · 30% Base SR',
            failCam: 'RealSense D435i · Base π₀',
            failPill: 'Handle collision',
            failVideo: 'assets/videos/rw_corn_door_base.mp4',
            repTitle: 'After Repair · Code Policy (Move outward 15 mm &amp; close)',
            repBadge: 'REPAIRED · 100% SR',
            repCam: 'Franka + Robotiq · Code Policy',
            repPill: 'Drawer closed cleanly ✓',
            repVideo: 'assets/videos/rw_corn_door_repair.mp4',
            showFig2: false,
            meta: '<span><strong>Real World · Corn roasting (Door closing):</strong> While closing the air-fryer drawer, base &pi;<sub>0</sub> collides with the drawer handle during descent; Agentic-Teacher moves outward 15&nbsp;mm, descends below the handle, and closes the drawer—lifting standalone &pi;<sub>0</sub> from 30% to <strong>100%</strong>.</span><a href="#real-world" style="font-family: var(--font-mono); font-size: 11.5px; font-weight: 700; white-space: nowrap;">Real-world section &darr;</a>'
          },
          {
            id: 'corn_grasp',
            label: 'Corn grasp: object not secured',
            failTitle: 'Before Repair · Base &pi;<sub>0</sub> (Corn grasp: object not secured)',
            failBadge: 'FAIL · 30% Base SR',
            failCam: 'RealSense D435i · Base π₀',
            failPill: 'Empty corn grasp',
            failVideo: 'assets/videos/rw_corn_base.mp4',
            repTitle: 'After Repair · Code Policy (Restore pose, align &amp; lift)',
            repBadge: 'REPAIRED · 100% SR',
            repCam: 'Franka + Robotiq · Code Policy',
            repPill: 'Verified corn lift ✓',
            repVideo: 'assets/videos/rw_corn_ours.mp4',
            showFig2: true,
            meta: '<span><strong>Real World · Corn roasting (Corn grasp):</strong> Base &pi;<sub>0</sub> closes above grasp height on the corn cob; synthesized code policy restores a safe intervention pose, aligns and secures the corn, and completes placement.</span><a href="#real-world" style="font-family: var(--font-mono); font-size: 11.5px; font-weight: 700; white-space: nowrap;">Real-world section &darr;</a>'
          }
        ]
      },
      {
        slug: 'tabletop-tidying',
        label: 'Tabletop tidying (50% → 100% · 2 FMs)',
        domainTag: 'Real World · Tabletop tidying: 50% → 100% (+50)',
        failureModes: [
          {
            id: 'scrubber_left_behind',
            label: 'Object collection: scrubber left behind (ep12)',
            failTitle: 'Before Repair · Base &pi;<sub>0</sub> (Scrubber left behind · ep12)',
            failBadge: 'FAIL · 50% Base SR',
            failCam: 'RealSense D435i · Base π₀',
            failPill: 'Scrubber missed',
            failVideo: 'assets/videos/rw_tidying_scrubber_base.mp4',
            repTitle: 'After Repair · Code Policy (Relocalize, re-grasp &amp; bin)',
            repBadge: 'REPAIRED · 100% SR',
            repCam: 'Franka + Robotiq · Code Policy',
            repPill: 'Verified bin release ✓',
            repVideo: 'assets/videos/rw_tidying_scrubber_repair.mp4',
            showFig2: false,
            meta: '<span><strong>Real World · Tabletop tidying (Scrubber recovery):</strong> After placing the pepper and snack, base &pi;<sub>0</sub> leaves the steel-wool scrubber behind; code-policy repair relocalizes the scrubber, re-grasps it cleanly, and releases it into the storage bin—lifting standalone &pi;<sub>0</sub> from 50% to <strong>100%</strong>.</span><a href="#real-world" style="font-family: var(--font-mono); font-size: 11.5px; font-weight: 700; white-space: nowrap;">Real-world section &darr;</a>'
          },
          {
            id: 'pepper_grasp',
            label: 'Object grasp: gripper misaligned with pepper',
            failTitle: 'Before Repair · Base &pi;<sub>0</sub> (Off-center pepper grasp)',
            failBadge: 'FAIL · 50% Base SR',
            failCam: 'RealSense D435i · Base π₀',
            failPill: 'Pepper misaligned',
            failVideo: 'assets/videos/rw_tidying_base.mp4',
            repTitle: 'After Repair · Code Policy (Relocalized grasp &amp; release)',
            repBadge: 'REPAIRED · 100% SR',
            repCam: 'Franka + Robotiq · Code Policy',
            repPill: 'Verified repair ✓',
            repVideo: 'assets/videos/rw_tidying_ours.mp4',
            showFig2: false,
            meta: '<span><strong>Real World · Tabletop tidying (Pepper grasp):</strong> Base &pi;<sub>0</sub> misaligns with the plush red pepper during tabletop clearing; code-policy repair resets, centers the grasp, and releases it into the white storage bin.</span><a href="#real-world" style="font-family: var(--font-mono); font-size: 11.5px; font-weight: 700; white-space: nowrap;">Real-world section &darr;</a>'
          }
        ]
      }
    ];

    const rwTaskSelect = document.getElementById('glanceRwTaskSelect');
    const rwFmSelect = document.getElementById('glanceRwFmSelect');
    const gRwFailTitle = document.getElementById('gRwFailTitle');
    const gRwFailBadge = document.getElementById('gRwFailBadge');
    const gRwFailCam = document.getElementById('gRwFailCam');
    const gRwFailPill = document.getElementById('gRwFailPill');
    const gRwFailVideo = document.getElementById('gRwFailVideo');
    const gRwRepTitle = document.getElementById('gRwRepTitle');
    const gRwRepBadge = document.getElementById('gRwRepBadge');
    const gRwRepCam = document.getElementById('gRwRepCam');
    const gRwRepPill = document.getElementById('gRwRepPill');
    const gRwRepVideo = document.getElementById('gRwRepVideo');
    const glanceRealFig2Wrap = document.getElementById('glanceRealFig2Wrap');
    let activeRwTaskIdx = 0;
    let activeRwFmIdx = 0;

    if (rwTaskSelect) {
      rwTaskSelect.innerHTML = RW_GLANCE_CATALOG.map((t, i) =>
        `<option value="${i}">${escHtml(t.label)}</option>`
      ).join('');
    }

    function populateRwFmOptions(taskIdx, fmIdx) {
      const task = RW_GLANCE_CATALOG[taskIdx] || RW_GLANCE_CATALOG[0];
      if (rwFmSelect) {
        rwFmSelect.innerHTML = task.failureModes.map((f, i) =>
          `<option value="${i}">${escHtml(f.label)}</option>`
        ).join('');
        rwFmSelect.value = String(fmIdx || 0);
      }
      activeRwFmIdx = fmIdx || 0;
    }

    function renderRwGlancePair(shouldPlay) {
      const task = RW_GLANCE_CATALOG[activeRwTaskIdx] || RW_GLANCE_CATALOG[0];
      const cfg = task.failureModes[activeRwFmIdx] || task.failureModes[0];
      if (rwTaskSelect) rwTaskSelect.value = String(activeRwTaskIdx);
      if (rwFmSelect) rwFmSelect.value = String(activeRwFmIdx);
      if (activeDomain === 'realworld') {
        domainTag.textContent = task.domainTag;
        metaBar.innerHTML = cfg.meta;
      }
      if (gRwFailTitle) gRwFailTitle.innerHTML = cfg.failTitle;
      if (gRwFailBadge) gRwFailBadge.textContent = cfg.failBadge;
      if (gRwFailCam) gRwFailCam.textContent = cfg.failCam;
      if (gRwFailPill) gRwFailPill.textContent = cfg.failPill;
      if (gRwRepTitle) gRwRepTitle.innerHTML = cfg.repTitle;
      if (gRwRepBadge) gRwRepBadge.textContent = cfg.repBadge;
      if (gRwRepCam) gRwRepCam.textContent = cfg.repCam;
      if (gRwRepPill) gRwRepPill.textContent = cfg.repPill;
      if (glanceRealFig2Wrap) glanceRealFig2Wrap.style.display = cfg.showFig2 ? 'block' : 'none';

      if (gRwFailVideo) {
        if (gRwFailVideo.getAttribute('src') !== cfg.failVideo) {
          gRwFailVideo.src = cfg.failVideo;
          gRwFailVideo.load();
        }
        gRwFailVideo.currentTime = 0;
        if (shouldPlay) gRwFailVideo.play().catch(() => {});
        else gRwFailVideo.pause();
      }
      if (gRwRepVideo) {
        if (gRwRepVideo.getAttribute('src') !== cfg.repVideo) {
          gRwRepVideo.src = cfg.repVideo;
          gRwRepVideo.load();
        }
        gRwRepVideo.currentTime = 0;
        if (shouldPlay) gRwRepVideo.play().catch(() => {});
        else gRwRepVideo.pause();
      }
    }

    populateRwFmOptions(0, 0);

    if (rwTaskSelect) {
      rwTaskSelect.addEventListener('change', () => {
        activeRwTaskIdx = Number(rwTaskSelect.value) || 0;
        populateRwFmOptions(activeRwTaskIdx, 0);
        renderRwGlancePair(true);
      });
    }
    if (rwFmSelect) {
      rwFmSelect.addEventListener('change', () => {
        activeRwFmIdx = Number(rwFmSelect.value) || 0;
        renderRwGlancePair(true);
      });
    }

    function selectDomain(key) {
      activeDomain = key;
      tabs.forEach((b) => b.classList.toggle('active', b.dataset.domain === key));

      if (key === 'realworld') {
        simStage.style.display = 'none';
        realStage.style.display = 'block';
        gSeq.pauseAll();
        populateRwFmOptions(activeRwTaskIdx, activeRwFmIdx);
        renderRwGlancePair(true);
        return;
      }

      if (gRwFailVideo) gRwFailVideo.pause();
      if (gRwRepVideo) gRwRepVideo.pause();
      realStage.style.display = 'none';
      simStage.style.display = 'block';

      const bench = benchMap[key];
      if (!bench) return;
      taskSelect.innerHTML = bench.tasks.map((t) =>
        `<option value="${escHtml(t.slug)}">${escHtml(t.slug)} (${t.baseSr}% → ${t.oursSr}% · ${t.failureModes.length} FM${t.failureModes.length > 1 ? 's' : ''})</option>`
      ).join('');
      const defTask = bench.tasks.find((t) => t.slug === bench.defaultTask) || bench.tasks[0];
      activeTaskSlug = defTask.slug;
      taskSelect.value = activeTaskSlug;
      const prefFm = (key === 'libero' && activeTaskSlug === 'two-moka-stove') ? 'open_alignment_lost' : null;
      populateFmOptions(defTask, prefFm);
      renderSimPair();
    }

    tabs.forEach((b) => b.addEventListener('click', () => selectDomain(b.dataset.domain)));

    taskSelect.addEventListener('change', () => {
      const bench = benchMap[activeDomain];
      if (!bench) return;
      activeTaskSlug = taskSelect.value;
      const task = bench.tasks.find((t) => t.slug === activeTaskSlug) || bench.tasks[0];
      const prefFm = (activeDomain === 'libero' && task.slug === 'two-moka-stove') ? 'open_alignment_lost' : null;
      populateFmOptions(task, prefFm);
      renderSimPair();
    });

    fmSelect.addEventListener('change', () => {
      activeFmIdx = Number(fmSelect.value) || 0;
      renderSimPair();
    });

    function syncGlanceClock() {
      if (activeDomain !== 'realworld') gSeq.syncUI();
      requestAnimationFrame(syncGlanceClock);
    }

    selectDomain('libero');
    requestAnimationFrame(syncGlanceClock);
  }

  /* ---------- 4. Method Section: 3 Clickable Modules + Detailed Interactive Demos ---------- */
  function initMethodSection() {
    const demo = window.AGENTIC_DEMO;
    if (!demo) return;

    const ICON_PAUSE = '<rect x="2" y="1.5" width="2.8" height="9" rx="0.8"/><rect x="7.2" y="1.5" width="2.8" height="9" rx="0.8"/>';
    const ICON_PLAY = '<path d="M3 1.8L10.5 6L3 10.2V1.8Z"/>';

    const modCards = Array.from(document.querySelectorAll('#methodPoints .method-card'));
    const modPanes = [1, 2, 3].map((k) => document.getElementById('methodDemo' + k));
    let activeMod = 1;
    let m1Sub = 'inspect';
    let m2Sub = 'code';

    /* ===== MODULE 1a: Failure & Agent Inspection ===== */
    const a1Wide = document.getElementById('a1WideVideo');
    const a1Wrist = document.getElementById('a1WristVideo');
    const a1WaveHost = document.getElementById('a1WaveformHost');
    const a1StatusPill = document.getElementById('a1StatusPill');
    const a1Readout = document.getElementById('a1ReadoutChip');
    const a1Scrubber = document.getElementById('a1Scrubber');
    const a1Clock = document.getElementById('a1Clock');
    const a1PlayBtn = document.getElementById('a1PlayBtn');
    const a1PlayIcon = document.getElementById('a1PlayIcon');
    const a1SpeedBtns = Array.from(document.querySelectorAll('#a1SpeedGroup .speed-btn'));
    const a1LogEntries = Array.from(document.querySelectorAll('#a1LogFeed .log-entry'));

    const ep4 = demo.ep4;
    const W1 = 560, H1 = 152, pL1 = 36, pR1 = 12, pT1 = 14, pB1 = 22;
    const cw1 = W1 - pL1 - pR1;
    const ch1 = H1 - pT1 - pB1;

    function buildWaveformSvg() {
      const nPts = ep4.z.length;
      const xAt = (i) => pL1 + (i / (nPts - 1)) * cw1;
      const xFrame = (f) => pL1 + (f / ep4.numSteps) * cw1;
      const zMin = 0.90, zMax = 1.25, rMax = 0.85;
      const yZ = (v) => pT1 + (1 - Math.max(0, Math.min(1, (v - zMin) / (zMax - zMin)))) * (ch1 * 0.44);
      const yR = (v) => pT1 + ch1 * 0.50 + (1 - Math.max(0, Math.min(1, v / rMax))) * (ch1 * 0.24);
      const yG = (v) => pT1 + ch1 * 0.82 + (v > 0 ? ch1 * 0.14 : 0);

      const dZ = ep4.z.map((v, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yZ(v).toFixed(1)}`).join(' ');
      const dR = ep4.rot.map((v, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yR(v).toFixed(1)}`).join(' ');
      const dG = ep4.grip.map((v, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yG(v).toFixed(1)}`).join(' ');
      const x155 = xFrame(155).toFixed(1);
      const x185 = xFrame(185).toFixed(1);
      const x229 = xFrame(229).toFixed(1);

      a1WaveHost.innerHTML = `
        <svg viewBox="0 0 ${W1} ${H1}" role="img" aria-label="Real 520-frame action and state traces for episode 4">
          <rect x="${x155}" y="${pT1}" width="${(xFrame(185) - xFrame(155)).toFixed(1)}" height="${ch1}" fill="#FCF4E5" opacity="0.85" />
          <rect x="${x185}" y="${pT1}" width="${(W1 - pR1 - xFrame(185)).toFixed(1)}" height="${ch1}" fill="#FEF2F0" opacity="0.65" />
          <line x1="${pL1}" y1="${pT1 + ch1 * 0.47}" x2="${W1 - pR1}" y2="${pT1 + ch1 * 0.47}" stroke="#ece9f3" stroke-width="1" />
          <line x1="${pL1}" y1="${pT1 + ch1 * 0.77}" x2="${W1 - pR1}" y2="${pT1 + ch1 * 0.77}" stroke="#ece9f3" stroke-width="1" />
          <text x="4" y="${pT1 + 16}" font-family="Space Mono, monospace" font-size="9.5" font-weight="700" fill="#5D7FB8">z(t)</text>
          <text x="4" y="${pT1 + ch1 * 0.65}" font-family="Space Mono, monospace" font-size="9.5" font-weight="700" fill="#7D63A8">||&Delta;r||</text>
          <text x="4" y="${pT1 + ch1 * 0.92}" font-family="Space Mono, monospace" font-size="9.5" font-weight="700" fill="#368757">grip</text>
          <path d="${dZ}" fill="none" stroke="#5D7FB8" stroke-width="1.8" />
          <path d="${dR}" fill="none" stroke="#7D63A8" stroke-width="1.6" />
          <path d="${dG}" fill="none" stroke="#368757" stroke-width="1.7" />
          <line x1="${x155}" y1="${pT1}" x2="${x155}" y2="${H1 - pB1}" stroke="#9A6329" stroke-width="1.3" stroke-dasharray="3 2" />
          <text x="${x155}" y="10" text-anchor="middle" font-family="Space Mono, monospace" font-size="9" font-weight="700" fill="#9A6329">f=155 t*</text>
          <line x1="${x185}" y1="${pT1}" x2="${x185}" y2="${H1 - pB1}" stroke="#B84A44" stroke-width="1.3" stroke-dasharray="3 2" />
          <text x="${(Number(x185) + 18).toFixed(1)}" y="10" text-anchor="middle" font-family="Space Mono, monospace" font-size="9" font-weight="700" fill="#B84A44">f=185</text>
          <line x1="${x229}" y1="${pT1}" x2="${x229}" y2="${H1 - pB1}" stroke="#5f6f82" stroke-width="1.1" stroke-dasharray="2 3" />
          ${[0, 100, 200, 300, 400, 520].map((f) => `<text x="${xFrame(f).toFixed(1)}" y="${H1 - 5}" text-anchor="middle" font-family="Space Mono, monospace" font-size="9" fill="#7c778c">${f}</text>`).join('')}
          <line id="a1Playhead" x1="${pL1}" y1="${pT1 - 2}" x2="${pL1}" y2="${H1 - pB1}" stroke="#17161d" stroke-width="2" />
          <circle id="a1PlayheadDot" cx="${pL1}" cy="${pT1}" r="3.5" fill="#17161d" />
        </svg>`;
    }

    buildWaveformSvg();

    function syncAnim1UI() {
      const dur = a1Wide.duration || 26.0;
      const t = a1Wide.currentTime || 0;
      const ratio = Math.max(0, Math.min(1, t / dur));
      const frame = Math.min(ep4.numSteps - 1, Math.round(ratio * ep4.numSteps));
      const idx = Math.min(ep4.z.length - 1, Math.floor(frame / 2));

      const xPos = (pL1 + ratio * cw1).toFixed(1);
      const ph = document.getElementById('a1Playhead');
      const pd = document.getElementById('a1PlayheadDot');
      if (ph) { ph.setAttribute('x1', xPos); ph.setAttribute('x2', xPos); }
      if (pd) { pd.setAttribute('cx', xPos); }

      a1Scrubber.value = String(frame);
      a1Clock.textContent = `Frame ${frame} / ${ep4.numSteps}`;
      a1Readout.textContent = `z = ${ep4.z[idx].toFixed(3)} · ||Δr|| = ${ep4.rot[idx].toFixed(3)} · grip = ${ep4.grip[idx].toFixed(2)}`;

      if (frame < 155) {
        a1StatusPill.className = 'frame-status-pill';
        a1StatusPill.textContent = `f = ${frame} · VLA Prefix`;
      } else if (frame < 185) {
        a1StatusPill.className = 'frame-status-pill causal';
        a1StatusPill.textContent = `f = ${frame} · Intervention window t*`;
      } else if (frame < 229) {
        a1StatusPill.className = 'frame-status-pill fail';
        a1StatusPill.textContent = `f = ${frame} · Alignment lost`;
      } else {
        a1StatusPill.className = 'frame-status-pill fail';
        a1StatusPill.textContent = `f = ${frame} · FAIL (pot tipped)`;
      }

      const activeLogIdx = frame < 155 ? 0 : frame < 185 ? 1 : frame < 229 ? 2 : 3;
      a1LogEntries.forEach((el, i) => el.classList.toggle('active', i === activeLogIdx));
      if (a1Wrist.readyState >= 2 && Math.abs(a1Wrist.currentTime - t) > 0.12) {
        a1Wrist.currentTime = t;
      }
    }

    function seekAnim1(frame) {
      const dur = a1Wide.duration || 26.0;
      const t = (frame / ep4.numSteps) * dur;
      a1Wide.currentTime = t;
      if (a1Wrist.readyState >= 1) a1Wrist.currentTime = t;
      syncAnim1UI();
    }

    a1Wide.playbackRate = 2;
    a1Wrist.playbackRate = 2;
    a1Scrubber.addEventListener('input', () => seekAnim1(Number(a1Scrubber.value)));
    a1LogEntries.forEach((el) => el.addEventListener('click', () => seekAnim1(Number(el.dataset.frame))));
    a1PlayBtn.addEventListener('click', () => {
      if (a1Wide.paused) {
        a1Wide.play().catch(() => {});
        a1Wrist.play().catch(() => {});
        a1PlayIcon.innerHTML = ICON_PAUSE;
      } else {
        a1Wide.pause();
        a1Wrist.pause();
        a1PlayIcon.innerHTML = ICON_PLAY;
      }
    });
    a1SpeedBtns.forEach((b) => {
      b.addEventListener('click', () => {
        const rate = parseFloat(b.dataset.rate);
        a1SpeedBtns.forEach((x) => x.classList.toggle('active', x === b));
        a1Wide.playbackRate = rate;
        a1Wrist.playbackRate = rate;
      });
    });

    /* ===== MODULE 1b: Failure Mode Clustering & Paired Repair Explorer (All 3 Benchmarks) ===== */
    const catalog = window.AGENTIC_FM_CATALOG;
    const clBenchTabs = Array.from(document.querySelectorAll('#clusterBenchTabs .tab-pill'));
    const clBenchStat = document.getElementById('clusterBenchStat');
    const clTaskStrip = document.getElementById('clusterTaskStrip');
    const a2RouterText = document.getElementById('a2RouterText');
    const a2ClusterGrid = document.getElementById('a2ClusterGrid');
    const a2PlayToggle = document.getElementById('a2PlayToggle');
    const a2NextBtn = document.getElementById('a2NextBtn');
    const m1HeaderEyebrow = document.getElementById('m1HeaderEyebrow');

    const clMechHead = document.getElementById('clMechanismHead');
    const clMechBadge = document.getElementById('clMechanismBadge');
    const clMechText = document.getElementById('clMechanismText');
    const clFailTitle = document.getElementById('clFailTitle');
    const clFailBadge = document.getElementById('clFailBadge');
    const clFailCam = document.getElementById('clFailCamTag');
    const clFailPill = document.getElementById('clFailPill');
    const clFailFrame = document.getElementById('clFailFrame');
    const clFailVid = document.getElementById('clFailVideo');
    const clRepTitle = document.getElementById('clRepTitle');
    const clRepBadge = document.getElementById('clRepBadge');
    const clRepCam = document.getElementById('clRepCamTag');
    const clRepPill = document.getElementById('clRepPill');
    const clRepFrame = document.getElementById('clRepFrame');
    const clRepVid = document.getElementById('clRepVideo');
    const clWaitOverlay = document.getElementById('clWaitOverlay');
    const clPlayBtn = document.getElementById('clPlayBtn');
    const clPlayIcon = document.getElementById('clPlayIcon');
    const clScrubber = document.getElementById('clScrubber');
    const clSplitTick = document.getElementById('clSplitTick');
    const clClock = document.getElementById('clClock');
    const clSpeedBtns = Array.from(document.querySelectorAll('#clSpeedGroup .speed-btn'));

    const clSeq = createSequentialPairController({
      failVideo: clFailVid,
      repVideo: clRepVid,
      failFrame: clFailFrame,
      repFrame: clRepFrame,
      waitOverlay: clWaitOverlay,
      playBtn: clPlayBtn,
      playIcon: clPlayIcon,
      scrubber: clScrubber,
      splitTick: clSplitTick,
      clockEl: clClock,
      speedBtns: clSpeedBtns
    });

    const clBenchMap = {};
    if (catalog && catalog.benchmarks) {
      catalog.benchmarks.forEach((b) => { clBenchMap[b.id] = b; });
    }

    let clActiveBenchId = 'libero';
    let clActiveTaskSlug = 'two-moka-stove';
    let clActiveFmIdx = 0;
    let clAutoCycle = false;

    function clEsc(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function clFmTitle(fm) {
      return fm.displayName || fm.label || fm.id;
    }

    function getCurrentClTask() {
      const b = clBenchMap[clActiveBenchId];
      if (!b) return null;
      return b.tasks.find((t) => t.slug === clActiveTaskSlug) || b.tasks[0] || null;
    }

    function selectClusterFm(fmIdx, shouldPlay) {
      const bench = clBenchMap[clActiveBenchId];
      const task = getCurrentClTask();
      if (!bench || !task || !task.failureModes.length) return;
      clActiveFmIdx = ((fmIdx % task.failureModes.length) + task.failureModes.length) % task.failureModes.length;
      const fm = task.failureModes[clActiveFmIdx];
      const name = clFmTitle(fm);

      a2ClusterGrid.querySelectorAll('.cluster-card').forEach((card, i) => {
        card.classList.toggle('active', i === clActiveFmIdx);
      });

      const epStr = `ep${String(fm.repEpisode).padStart(2, '0')}`;
      a2RouterText.innerHTML = `<strong>${clEsc(bench.name)} · ${clEsc(task.slug)}</strong> (${task.baseSr}% &rarr; ${task.oursSr}%): <code>${epStr}</code> routed to <strong>${clEsc(name)}</strong> &rarr; repair branches at <code>t* = f${fm.startFrame}</code> (${clEsc(fm.programId)}).`;

      clMechHead.textContent = name;
      clMechBadge.textContent = `${epStr} · t* = f${fm.startFrame}${fm.causalFrame ? ` · causal f${fm.causalFrame}` : ''} · ${fm.programId}`;
      clMechText.textContent = fm.mechanism || fm.label;

      clFailTitle.innerHTML = `Before Repair · Base &pi;<sub>0</sub> (<code>${epStr}</code>)`;
      clFailBadge.textContent = `FAIL · ${fm.frequency} ep${fm.frequency > 1 ? 's' : ''}`;
      clFailCam.textContent = `${bench.name} · Base π₀`;
      clFailPill.textContent = name.length > 32 ? name.slice(0, 31) + '…' : name;

      clRepTitle.innerHTML = `After Repair · Code Policy (<code>t* = f${fm.startFrame}</code>)`;
      clRepBadge.textContent = fm.repairSteps ? `SUCCESS · ${fm.repairSteps} steps` : `SUCCESS · ${fm.programId}`;
      clRepCam.textContent = `${bench.name} · ${fm.programId}`;
      clRepPill.textContent = `Branches at f=${fm.startFrame} ✓`;

      if (clFailVid.getAttribute('src') !== fm.failVideo) {
        clFailVid.src = fm.failVideo;
        clFailVid.load();
      }
      if (clRepVid.getAttribute('src') !== fm.repairVideo) {
        clRepVid.src = fm.repairVideo;
        clRepVid.load();
      }

      clSeq.setHandoff(fm.startFrame, fm.failSteps);
      clSeq.resetAndPlay(Boolean(shouldPlay && activeMod === 1 && m1Sub === 'cluster'));
    }

    function renderClusterCards(task) {
      a2ClusterGrid.innerHTML = task.failureModes.map((fm, idx) => {
        const eps = Array.isArray(fm.episodes) && fm.episodes.length ? fm.episodes : [fm.repEpisode];
        const showEps = eps.slice(0, 4);
        const name = clFmTitle(fm);
        const showSubDesc = fm.label && fm.label.toLowerCase() !== name.toLowerCase();
        return `
          <div class="cluster-card ${idx === clActiveFmIdx ? 'active' : ''}" data-fmidx="${idx}">
            <div class="cluster-head">
              <span class="cluster-cat">${clEsc(fm.category)}</span>
              <span class="cluster-repair-pill">Repaired ✓</span>
            </div>
            <h4>${clEsc(name)}</h4>
            <div class="cluster-id-code">ep${String(fm.repEpisode).padStart(2, '0')} · t* = f${fm.startFrame} · ${fm.frequency} ep${fm.frequency > 1 ? 's' : ''} · ${clEsc(fm.programId)}</div>
            ${showSubDesc ? `<p class="cluster-desc">${clEsc(fm.label)}</p>` : ''}
            <div class="cluster-chips">
              ${showEps.map((n) => `<span class="ep-chip ${Number(n) === Number(fm.repEpisode) ? 'matched' : ''}">ep${String(n).padStart(2, '0')}</span>`).join('')}
              ${eps.length > 4 ? `<span class="ep-chip">+${eps.length - 4}</span>` : ''}
            </div>
          </div>`;
      }).join('');

      a2ClusterGrid.querySelectorAll('.cluster-card').forEach((card) => {
        card.addEventListener('click', () => {
          selectClusterFm(Number(card.dataset.fmidx), true);
        });
      });
    }

    function selectClusterTask(taskSlug, shouldPlay) {
      const bench = clBenchMap[clActiveBenchId];
      if (!bench) return;
      const task = bench.tasks.find((t) => t.slug === taskSlug) || bench.tasks[0];
      if (!task) return;
      clActiveTaskSlug = task.slug;
      clTaskStrip.querySelectorAll('.fm-task-pill').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.task === clActiveTaskSlug);
      });
      const prefIdx = (clActiveBenchId === 'libero' && task.slug === 'two-moka-stove')
        ? Math.max(0, task.failureModes.findIndex((f) => f.id === 'open_alignment_lost'))
        : 0;
      clActiveFmIdx = prefIdx;
      renderClusterCards(task);
      selectClusterFm(prefIdx, shouldPlay);
    }

    function selectClusterBench(benchId, shouldPlay) {
      const bench = clBenchMap[benchId];
      if (!bench) return;
      clActiveBenchId = benchId;
      clBenchTabs.forEach((b) => b.classList.toggle('active', b.dataset.bench === benchId));
      const totalFms = bench.tasks.reduce((acc, t) => acc + t.failureModes.length, 0);
      clBenchStat.textContent = `${bench.name} · ${bench.tasks.length} failing tasks · ${totalFms} paired FMs`;

      let html = bench.tasks.map((t) => `
        <button class="fm-task-pill" data-task="${clEsc(t.slug)}">
          <span>${clEsc(t.slug)}</span>
          <span class="t-sr">${t.baseSr}%&rarr;${t.oursSr}%</span>
          <span class="t-cnt">${t.failureModes.length} FM${t.failureModes.length > 1 ? 's' : ''}</span>
        </button>`).join('');

      if (bench.perfectTasks && bench.perfectTasks.length) {
        html += `<div class="fm-perfect-row"><span><strong>Already 100% Base &pi;<sub>0</sub> SR (0 failures to repair):</strong></span>${bench.perfectTasks.map((pt) => `<span class="fm-perfect-chip">${clEsc(pt.slug)} · 100%</span>`).join('')}</div>`;
      }
      clTaskStrip.innerHTML = html;

      clTaskStrip.querySelectorAll('.fm-task-pill').forEach((btn) => {
        btn.addEventListener('click', () => selectClusterTask(btn.dataset.task, true));
      });

      selectClusterTask(bench.defaultTask || bench.tasks[0].slug, shouldPlay);
    }

    clBenchTabs.forEach((b) => {
      b.addEventListener('click', () => selectClusterBench(b.dataset.bench, true));
    });

    if (a2PlayToggle) {
      a2PlayToggle.addEventListener('click', () => {
        clAutoCycle = !clAutoCycle;
        a2PlayToggle.classList.toggle('active', clAutoCycle);
        a2PlayToggle.textContent = clAutoCycle ? 'Pause cycle' : 'Auto-cycle FMs';
      });
    }
    if (a2NextBtn) {
      a2NextBtn.addEventListener('click', () => selectClusterFm(clActiveFmIdx + 1, true));
    }

    setInterval(() => {
      if (clAutoCycle && activeMod === 1 && m1Sub === 'cluster') {
        selectClusterFm(clActiveFmIdx + 1, true);
      }
    }, 12000);

    if (clBenchMap.libero) {
      selectClusterBench('libero', false);
    }

    /* ===== MODULE 2: Real Simulation Iterative Exploration (LIBERO-10 two-moka-stove ep20) ===== */
    const m2Iter1Vid = document.getElementById('m2Iter1Vid');
    const m2Iter2Vid = document.getElementById('m2Iter2Vid');
    const m2Iter3Vid = document.getElementById('m2Iter3Vid');
    const m2Iter3Wrist = document.getElementById('m2Iter3Wrist');

    function syncModule2Videos() {
      const m2On = (activeMod === 2);
      const vids = [m2Iter1Vid, m2Iter2Vid, m2Iter3Vid, m2Iter3Wrist];
      vids.forEach((v) => {
        if (!v) return;
        if (m2On) {
          v.playbackRate = 2.0;
          v.play().catch(() => {});
        } else {
          v.pause();
        }
      });
    }

    function syncModule2Wrist() {
      if (activeMod !== 2 || !m2Iter3Vid || !m2Iter3Wrist) return;
      if (m2Iter3Wrist.readyState >= 2 && Math.abs(m2Iter3Wrist.currentTime - m2Iter3Vid.currentTime) > 0.18) {
        m2Iter3Wrist.currentTime = m2Iter3Vid.currentTime;
      }
      if (m2Iter3Vid.paused && !m2Iter3Wrist.paused) m2Iter3Wrist.pause();
      else if (!m2Iter3Vid.paused && m2Iter3Wrist.paused) m2Iter3Wrist.play().catch(() => {});
    }

    /* ===== MODULE 3: Video-Inspired 3-Step Animated Repair-Data Curation Studio ===== */
    const m3Data = window.AGENTIC_CURATION_DIST && window.AGENTIC_CURATION_DIST.module3;
    const m3Tabs = Array.from(document.querySelectorAll('#m3SubTabs .m3-step-pill'));
    const m3Panes = {
      noise: document.getElementById('m3PaneNoise'),
      idle: document.getElementById('m3PaneIdle'),
      filter: document.getElementById('m3PaneFilter')
    };
    const m3FunnelRows = Array.from(document.querySelectorAll('#m3FunnelList .m3-funnel-item'));
    let m3CurMode = 'noise';

    // Step 1 refs
    const m3s1VidClean = document.getElementById('m3s1VidClean');
    const m3s1VidNoisy = document.getElementById('m3s1VidNoisy');
    const m3s1PlayBtn = document.getElementById('m3s1PlayBtn');
    const m3s1PlayIcon = document.getElementById('m3s1PlayIcon');
    const m3s1Scrubber = document.getElementById('m3s1Scrubber');
    const m3s1Clock = document.getElementById('m3s1Clock');
    const m3s1TimeL = document.getElementById('m3s1TimeL');
    const m3s1TimeR = document.getElementById('m3s1TimeR');
    const m3s1PillL = document.getElementById('m3s1PillL');
    const m3s1PillR = document.getElementById('m3s1PillR');
    const m3s1WaveHost = document.getElementById('m3s1WaveHost');
    const m3s1CodeVal = document.getElementById('m3s1CodeVal');
    const m3s1ExecVal = document.getElementById('m3s1ExecVal');
    const m3s1DofBars = document.getElementById('m3s1DofBars');
    const m3s1ScatterHost = document.getElementById('m3s1ScatterHost');
    const m3s1PdfHost = document.getElementById('m3s1PdfHost');

    // Step 2 refs
    const m3s2Vid = document.getElementById('m3s2Vid');
    const m3s2PlayBtn = document.getElementById('m3s2PlayBtn');
    const m3s2PlayIcon = document.getElementById('m3s2PlayIcon');
    const m3s2SpeedBtn = document.getElementById('m3s2SpeedBtn');
    const m3s2Scrubber = document.getElementById('m3s2Scrubber');
    const m3s2StepLbl = document.getElementById('m3s2StepLbl');
    const m3s2Banner = document.getElementById('m3s2Banner');
    const m3s2TransVal = document.getElementById('m3s2TransVal');
    const m3s2RotVal = document.getElementById('m3s2RotVal');
    const m3s2FingerVal = document.getElementById('m3s2FingerVal');
    const m3s2TransHost = document.getElementById('m3s2TransHost');
    const m3s2RotHost = document.getElementById('m3s2RotHost');
    const m3s2FingerHost = document.getElementById('m3s2FingerHost');
    const m3s2FrameCount = document.getElementById('m3s2FrameCount');
    const m3s2Filmstrip = document.getElementById('m3s2Filmstrip');

    // Step 3 refs
    const m3s3VidWide = document.getElementById('m3s3VidWide');
    const m3s3VidWrist = document.getElementById('m3s3VidWrist');
    const m3s3PlayBtn = document.getElementById('m3s3PlayBtn');
    const m3s3PlayIcon = document.getElementById('m3s3PlayIcon');
    const m3s3Scrubber = document.getElementById('m3s3Scrubber');
    const m3s3StepRange = document.getElementById('m3s3StepRange');
    const m3s3BigLoss = document.getElementById('m3s3BigLoss');
    const m3s3LossSub = document.getElementById('m3s3LossSub');
    const m3s3WaveHost = document.getElementById('m3s3WaveHost');
    const m3s3RankModes = Array.from(document.querySelectorAll('#m3s3RankModes .seg-btn'));
    const m3s3RankBars = document.getElementById('m3s3RankBars');
    const m3s3RetainTag = document.getElementById('m3s3RetainTag');

    if (m3s1VidClean) m3s1VidClean.playbackRate = 2;
    if (m3s1VidNoisy) m3s1VidNoisy.playbackRate = 2;
    if (m3s2Vid) m3s2Vid.playbackRate = 1;
    if (m3s3VidWide) m3s3VidWide.playbackRate = 2;
    if (m3s3VidWrist) m3s3VidWrist.playbackRate = 2;

    const DOF_NAMES = ['x', 'y', 'z', 'r_x', 'r_y', 'r_z'];
    if (m3s1DofBars) {
      m3s1DofBars.innerHTML = DOF_NAMES.map((lbl, i) => `
        <div class="m3-dof-row">
          <span class="m3-dof-lbl">${lbl}</span>
          <div class="m3-dof-track">
            <span class="m3-dof-mid"></span>
            <span class="m3-dof-fill" id="m3DofFill${i}" style="left:50%;width:0%;"></span>
          </div>
          <span class="m3-dof-val" id="m3DofVal${i}">+0.0000</span>
        </div>`).join('');
    }

    // Build Step 1 static bottom charts (3 Rotational Scatters + Rotation Magnitude PDF) + base Wave SVG
    function initModule3StaticCharts() {
      if (!m3Data) return;

      // 1A: Action comparison r_z SVG scaffold
      if (m3s1WaveHost) {
        const s1 = m3Data.step1.series;
        const W = 380, H = 92, pL = 28, pR = 8, pT = 10, pB = 18;
        const cw = W - pL - pR, ch = H - pT - pB;
        const yLim = 0.28;
        const sx = (i) => pL + (i / (s1.length - 1)) * cw;
        const sy = (v) => pT + (1 - (Math.max(-yLim, Math.min(yLim, v)) + yLim) / (2 * yLim)) * ch;
        const dClean = s1.map((row, i) => `${i === 0 ? 'M' : 'L'}${sx(i).toFixed(1)},${sy(row[0]).toFixed(1)}`).join(' ');
        const dNoisy = s1.map((row, i) => `${i === 0 ? 'M' : 'L'}${sx(i).toFixed(1)},${sy(row[1]).toFixed(1)}`).join(' ');
        m3s1WaveHost.innerHTML = `
          <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Action comparison r_z with and without noise">
            <line x1="${pL}" y1="${sy(0).toFixed(1)}" x2="${W - pR}" y2="${sy(0).toFixed(1)}" stroke="#e3dff0" stroke-width="1" stroke-dasharray="3 2" />
            <path d="${dClean}" fill="none" stroke="#9e99ad" stroke-width="1.35" opacity="0.75" />
            <path d="${dNoisy}" fill="none" stroke="#6d54a3" stroke-width="1.6" />
            <line id="m3s1Cursor" x1="${pL}" y1="${pT}" x2="${pL}" y2="${pT + ch}" stroke="#17161d" stroke-width="1.6" />
            <text x="4" y="${pT + 9}" font-family="Space Mono, monospace" font-size="8.5" fill="#8b859a">+0.25</text>
            <text x="4" y="${pT + ch}" font-family="Space Mono, monospace" font-size="8.5" fill="#8b859a">-0.25</text>
            ${[0, 6, 12, 18, 24].map((sec, idx) => `<text x="${(pL + (idx / 4) * cw).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-family="Space Mono, monospace" font-size="8.5" fill="#8b859a">${sec}s</text>`).join('')}
          </svg>`;
      }

      // 1B-Left: 3 Side-by-Side Rotational Action Scatter Plots (Without noise | With noise | Successful VLA)
      if (m3s1ScatterHost) {
        const W = 440, H = 158, panelW = 128, gap = 16, startX = 12, topY = 22, boxH = 116;
        const lim = 0.16;
        const panels = [
          { title: 'Without noise', pts: m3Data.step1.scatterRaw, col: '#95a0b3' },
          { title: 'With noise', pts: m3Data.step1.scatterNoisy, col: '#5D7FB8' },
          { title: 'Successful VLA', pts: m3Data.step1.scatterVla, col: '#7D63A8' }
        ];
        const svgPanels = panels.map((p, idx) => {
          const x0 = startX + idx * (panelW + gap);
          const cx = x0 + panelW / 2, cy = topY + boxH / 2;
          const dots = p.pts.map(([rx, rz]) => {
            const dx = x0 + ((Math.max(-lim, Math.min(lim, rx)) + lim) / (2 * lim)) * panelW;
            const dy = topY + (1 - (Math.max(-lim, Math.min(lim, rz)) + lim) / (2 * lim)) * boxH;
            return `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="2.1" fill="${p.col}" opacity="0.62" />`;
          }).join('');
          return `
            <text x="${cx}" y="13" text-anchor="middle" font-family="Inter, sans-serif" font-size="10.5" font-weight="600" fill="#17161d">${p.title}</text>
            <rect x="${x0}" y="${topY}" width="${panelW}" height="${boxH}" rx="6" fill="#faf9fd" stroke="#e4e0ef" />
            <line x1="${cx}" y1="${topY + 4}" x2="${cx}" y2="${topY + boxH - 4}" stroke="#ded9ec" stroke-width="1" />
            <line x1="${x0 + 4}" y1="${cy}" x2="${x0 + panelW - 4}" y2="${cy}" stroke="#ded9ec" stroke-width="1" />
            ${dots}
            <text x="${x0 + panelW - 5}" y="${cy - 4}" text-anchor="end" font-family="Space Mono, monospace" font-size="8" fill="#8b859a">r_x</text>
            <text x="${cx + 4}" y="${topY + 12}" font-family="Space Mono, monospace" font-size="8" fill="#8b859a">r_z</text>`;
        }).join('');
        m3s1ScatterHost.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Rotational action samples across without noise, with noise, and successful VLA">${svgPanels}</svg>`;
      }

      // 1B-Right: Rotation Magnitude Distribution PDF
      if (m3s1PdfHost) {
        const W = 440, H = 158, pL = 36, pR = 14, pT = 22, pB = 26;
        const cw = W - pL - pR, ch = H - pT - pB;
        const rRaw = m3Data.step1.rotHistRaw, rNoisy = m3Data.step1.rotHistNoisy, rVla = m3Data.step1.rotHistVla;
        const yMax = Math.max(45, ...rRaw, ...rNoisy, ...rVla);
        const mkLine = (arr) => arr.map((v, i) => {
          const x = pL + ((i + 0.5) / arr.length) * cw;
          const y = pT + (1 - Math.min(1, v / yMax)) * ch;
          return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
        }).join(' ');
        m3s1PdfHost.innerHTML = `
          <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Rotation magnitude distribution">
            <line x1="${pL}" y1="${pT + ch}" x2="${W - pR}" y2="${pT + ch}" stroke="#A4B0C2" stroke-width="1.1" />
            <line x1="${pL}" y1="${pT}" x2="${pL}" y2="${pT + ch}" stroke="#A4B0C2" stroke-width="1.1" />
            <path d="${mkLine(rRaw)}" fill="none" stroke="#9aa3b5" stroke-width="1.7" />
            <path d="${mkLine(rNoisy)}" fill="none" stroke="#5D7FB8" stroke-width="2.1" stroke-dasharray="4 2" />
            <path d="${mkLine(rVla)}" fill="none" stroke="#7D63A8" stroke-width="2.2" />
            <g transform="translate(${pL + 10}, 6)">
              <line x1="0" y1="5" x2="14" y2="5" stroke="#9aa3b5" stroke-width="2" /><text x="18" y="8" font-family="Inter, sans-serif" font-size="9.5" fill="#565166">Without noise</text>
              <line x1="98" y1="5" x2="112" y2="5" stroke="#5D7FB8" stroke-width="2" stroke-dasharray="3 2" /><text x="116" y="8" font-family="Inter, sans-serif" font-size="9.5" fill="#41649B">With noise</text>
              <line x1="184" y1="5" x2="198" y2="5" stroke="#7D63A8" stroke-width="2.2" /><text x="202" y="8" font-family="Inter, sans-serif" font-size="9.5" fill="#5E4787">Successful VLA</text>
            </g>
            ${[0.00, 0.05, 0.10, 0.15].map((v, i) => `<text x="${(pL + (i / 3) * cw).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-family="Space Mono, monospace" font-size="8.5" fill="#8b859a">${v.toFixed(2)}</text>`).join('')}
          </svg>`;
      }

      // Step 2: Translation, Rotation & Gripper Finger Threshold Waveforms + Frame-Accurate 484-frame Filmstrip
      if (m3s2TransHost && m3s2RotHost) {
        const s2 = m3Data.step2.series;
        const W = 430, H = 58, pL = 26, pR = 8, pT = 6, pB = 8;
        const cw = W - pL - pR, ch = H - pT - pB;

        const mkThreshSvg = (colIdx, yMax, thresh, cursorId, threshCol, bandFill) => {
          const sx = (i) => pL + (i / (s2.length - 1)) * cw;
          const sy = (v) => pT + (1 - Math.min(1, v / yMax)) * ch;
          const ty = sy(thresh).toFixed(1);
          let segs = '';
          for (let i = 1; i < s2.length; i++) {
            const st = s2[i][2];
            const stroke = st === 2 ? '#4f70b8' : (st === 0 ? '#c4534d' : '#2d2b38');
            segs += `<line x1="${sx(i - 1).toFixed(1)}" y1="${sy(s2[i - 1][colIdx] || 0).toFixed(1)}" x2="${sx(i).toFixed(1)}" y2="${sy(s2[i][colIdx] || 0).toFixed(1)}" stroke="${stroke}" stroke-width="1.5" />`;
          }
          return `
            <svg viewBox="0 0 ${W} ${H}" role="img">
              <rect x="${pL}" y="${ty}" width="${cw}" height="${(pT + ch - Number(ty)).toFixed(1)}" fill="${bandFill}" opacity="0.6" />
              <line x1="${pL}" y1="${ty}" x2="${W - pR}" y2="${ty}" stroke="${threshCol}" stroke-width="1.15" stroke-dasharray="4 3" />
              ${segs}
              <line id="${cursorId}" x1="${pL}" y1="${pT}" x2="${pL}" y2="${pT + ch}" stroke="#17161d" stroke-width="1.6" />
              <circle id="${cursorId}Dot" cx="${pL}" cy="${pT + ch}" r="3.2" fill="#17161d" />
            </svg>`;
        };
        const yMaxTrans = m3Data.step2.yMaxTrans || 14.0;
        const yMaxRot = m3Data.step2.yMaxRot || 0.035;
        const yMaxFinger = m3Data.step2.yMaxFinger || 6.0;
        m3s2TransHost.innerHTML = mkThreshSvg(0, yMaxTrans, 1.0, 'm3s2TransCur', '#c4534d', '#fdeceb');
        m3s2RotHost.innerHTML = mkThreshSvg(1, yMaxRot, 0.003, 'm3s2RotCur', '#c4534d', '#fdeceb');
        if (m3s2FingerHost) {
          m3s2FingerHost.innerHTML = mkThreshSvg(3, yMaxFinger, 0.1, 'm3s2FingerCur', '#4f70b8', '#eef3fc');
        }

        if (m3s2FrameCount) {
          m3s2FrameCount.textContent = `${m3Data.step2.totalFrames} → ${m3Data.step2.keptFrames} frames`;
        }
        if (m3s2Filmstrip) {
          // Exact 1:1 484-frame contiguous timeline SVG (zero point-sampling error)
          const fW = 430, fH = 28, fpL = 26, fpR = 8;
          const fcw = fW - fpL - fpR;
          const rects = [];
          let segStart = 0;
          for (let i = 1; i <= s2.length; i++) {
            if (i === s2.length || s2[i][2] !== s2[segStart][2]) {
              const st = s2[segStart][2];
              const x0 = fpL + (segStart / s2.length) * fcw;
              const x1 = fpL + (i / s2.length) * fcw;
              const rw = Math.max(0.8, x1 - x0);
              const fill = st === 2 ? '#4f70b8' : (st === 0 ? 'rgba(196,83,77,0.45)' : 'rgba(54,135,87,0.72)');
              const ry = st === 0 ? 11 : 4;
              const rh = st === 0 ? 10 : 20;
              rects.push(`<rect x="${x0.toFixed(2)}" y="${ry}" width="${rw.toFixed(2)}" height="${rh}" fill="${fill}" />`);
              segStart = i;
            }
          }
          m3s2Filmstrip.innerHTML = `
            <svg viewBox="0 0 ${fW} ${fH}" role="img" aria-label="Frame-accurate idle-frame removal timeline across all 484 frames">
              <rect x="${fpL}" y="4" width="${fcw}" height="20" rx="3" fill="#f7f6fb" stroke="#e4e0ef" stroke-width="0.8" />
              ${rects.join('')}
              <line id="m3s2FilmCur" x1="${fpL}" y1="1" x2="${fpL}" y2="${fH - 1}" stroke="#17161d" stroke-width="2" />
            </svg>`;
        }

        // Click-to-seek on any Step 2 waveform or the frame-accurate timeline
        const attachStep2Seek = (el) => {
          if (!el || !m3s2Vid) return;
          el.addEventListener('click', (e) => {
            const rect = el.getBoundingClientRect();
            const svgX = ((e.clientX - rect.left) / rect.width) * 430;
            const p = Math.max(0, Math.min(1, (svgX - 26) / (430 - 26 - 8)));
            const dur = m3s2Vid.duration || (s2.length / (m3Data.step2.fps || 20));
            m3s2Vid.currentTime = p * dur;
            syncModule3Telemetry(m3s2Vid.currentTime);
          });
        };
        attachStep2Seek(m3s2TransHost);
        attachStep2Seek(m3s2RotHost);
        attachStep2Seek(m3s2FingerHost);
        attachStep2Seek(m3s2Filmstrip);
      }

      // Step 3: Flow Matching Loss Timeline SVG with shaded anomaly regions + sliding Horizon-20 box
      if (m3s3WaveHost) {
        const s3 = m3Data.step3.lossSeries;
        const nSteps3 = m3Data.step3.numSteps || m3Data.numSteps;
        const spikes = m3Data.step3.spikes || [];
        const W = 420, H = 118, pL = 28, pR = 10, pT = 18, pB = 20;
        const cw = W - pL - pR, ch = H - pT - pB;
        const yMax = 3.0;
        const sx = (i) => pL + (i / (s3.length - 1)) * cw;
        const sxStep = (st) => pL + (st / nSteps3) * cw;
        const sy = (v) => pT + (1 - Math.min(1, v / yMax)) * ch;
        const dPath = s3.map((v, i) => `${i === 0 ? 'M' : 'L'}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(' ');
        const winW = ((20 / nSteps3) * cw).toFixed(1);
        const spikeBands = spikes.map((sp) => {
          const x0 = sxStep(sp.s0);
          const x1 = sxStep(sp.s1);
          return `<rect x="${x0.toFixed(1)}" y="${pT}" width="${Math.max(4, x1 - x0).toFixed(1)}" height="${ch}" fill="#FDECEB" opacity="0.85" />`;
        }).join('');
        m3s3WaveHost.innerHTML = `
          <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Flow matching loss across mugs-plates detour trajectory">
            ${spikeBands}
            <line x1="${pL}" y1="${sy(1.0).toFixed(1)}" x2="${W - pR}" y2="${sy(1.0).toFixed(1)}" stroke="#ece8f4" stroke-width="1" />
            <line x1="${pL}" y1="${sy(2.0).toFixed(1)}" x2="${W - pR}" y2="${sy(2.0).toFixed(1)}" stroke="#ece8f4" stroke-width="1" />
            <rect id="m3s3WinBox" x="${pL}" y="${pT}" width="${winW}" height="${ch}" rx="4" fill="rgba(93,127,184,0.18)" stroke="#5D7FB8" stroke-width="1.4" />
            <text id="m3s3WinLbl" x="${pL}" y="11" font-family="Space Mono, monospace" font-size="8.5" font-weight="700" fill="#41649B">Horizon 20</text>
            <path d="${dPath}" fill="none" stroke="#4770b3" stroke-width="1.65" />
            <line x1="${pL}" y1="${pT + ch}" x2="${W - pR}" y2="${pT + ch}" stroke="#A4B0C2" stroke-width="1" />
            <text x="6" y="${sy(2.0).toFixed(1)}" font-family="Space Mono, monospace" font-size="8.5" fill="#8b859a">2</text>
            <text x="6" y="${sy(1.0).toFixed(1)}" font-family="Space Mono, monospace" font-size="8.5" fill="#8b859a">1</text>
            <text x="6" y="${(pT + ch).toFixed(1)}" font-family="Space Mono, monospace" font-size="8.5" fill="#8b859a">0</text>
            ${[0, 130, 260, 390, nSteps3].map((st) => `<text x="${sxStep(st).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-family="Space Mono, monospace" font-size="8.5" fill="#8b859a">${st}</text>`).join('')}
          </svg>`;
      }
    }

    // Step 3B: Interactive Trajectory Ranking & High-Loss Pruning Bars
    let m3RankMode = 'pruned';
    function renderRankBars(mode) {
      if (!m3Data || !m3s3RankBars) return;
      m3RankMode = mode;
      m3s3RankModes.forEach((b) => b.classList.toggle('active', b.dataset.rmode === mode));
      const sorted = m3Data.step3.trajLossesSorted;
      const order = m3Data.step3.trajUnsortedOrder;
      const kept = m3Data.step3.keptCount;
      const vals = mode === 'unsorted' ? order.map((idx) => ({ val: sorted[idx], isHigh: idx >= kept })) : sorted.map((val, idx) => ({ val, isHigh: idx >= kept }));
      const maxV = 1.35;
      const cutoffPct = (kept / sorted.length) * 100;

      const barsHtml = vals.map((item) => {
        const hPct = Math.max(12, Math.round((item.val / maxV) * 100));
        let cls = 'm3-rbar';
        if (mode === 'ranked' && item.isHigh) cls += ' high';
        if (mode === 'pruned' && item.isHigh) cls += ' pruned';
        return `<div class="${cls}" style="height: ${hPct}%;" title="Mean block loss: ${item.val.toFixed(3)}"></div>`;
      }).join('');

      const cutHtml = mode !== 'unsorted'
        ? `<div class="m3-cutoff-line" style="left: ${cutoffPct.toFixed(1)}%;"></div><span class="m3-cutoff-tag">${mode === 'pruned' ? '10 high-loss pruned' : 'Cutoff (top 10 high-loss)'}</span>`
        : '';
      m3s3RankBars.innerHTML = barsHtml + cutHtml;

      if (m3s3RetainTag) {
        if (mode === 'unsorted') m3s3RetainTag.textContent = '120 processed code-policy trajectories · 31,243 frames (mean loss 0.689)';
        else if (mode === 'ranked') m3s3RetainTag.textContent = 'Ranked ascending by frozen π₀ flow matching loss';
        else m3s3RetainTag.textContent = 'Retained low-loss → Training Data (110 / 120 · 28,547 frames · 95.0% SR)';
      }
    }

    m3s3RankModes.forEach((b) => b.addEventListener('click', () => renderRankBars(b.dataset.rmode)));
    initModule3StaticCharts();
    renderRankBars('pruned');

    // Real-time 60fps synchronization of Module 3 live telemetry with its active video!
    let m3s2LastMediaTime = null;
    function syncModule3Telemetry(explicitStep2Time) {
      if (!m3Data || activeMod !== 3) return;

      if (m3s1VidClean && m3s1VidClean.duration) {
        const dur = m3s1VidClean.duration || 24.2;
        const t = m3s1VidClean.currentTime || 0;
        const pct = Math.max(0, Math.min(1, t / dur));
        if (m3s1VidNoisy && m3s1VidNoisy.readyState >= 2 && Math.abs(m3s1VidNoisy.currentTime - t) > 0.14) {
          m3s1VidNoisy.currentTime = t;
        }
        if (m3s1Scrubber) m3s1Scrubber.value = (pct * 100).toFixed(1);
        const ts = `${t.toFixed(2).padStart(5, '0')}s`;
        if (m3s1Clock) m3s1Clock.textContent = `${ts} / ${dur.toFixed(2)}s`;
        if (m3s1TimeL) m3s1TimeL.textContent = ts;
        if (m3s1TimeR) m3s1TimeR.textContent = ts;
        if (m3s1PillL) m3s1PillL.style.display = pct >= 0.87 ? 'block' : 'none';
        if (m3s1PillR) m3s1PillR.style.display = pct >= 0.87 ? 'block' : 'none';

        const s1 = m3Data.step1.series;
        const idx = Math.min(s1.length - 1, Math.floor(pct * (s1.length - 1)));
        const row = s1[idx];
        const fmtS = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(4)}`;
        if (m3s1CodeVal) m3s1CodeVal.textContent = fmtS(row[0]);
        if (m3s1ExecVal) m3s1ExecVal.textContent = fmtS(row[1]);
        const cur = document.getElementById('m3s1Cursor');
        if (cur) {
          const x = (28 + pct * (380 - 28 - 8)).toFixed(1);
          cur.setAttribute('x1', x); cur.setAttribute('x2', x);
        }
        for (let k = 0; k < 6; k++) {
          const nv = row[2 + k];
          const fill = document.getElementById('m3DofFill' + k);
          const valEl = document.getElementById('m3DofVal' + k);
          if (fill) {
            const w = Math.min(48, Math.abs(nv / 0.09) * 48);
            fill.style.left = nv >= 0 ? '50%' : `${(50 - w).toFixed(1)}%`;
            fill.style.width = `${w.toFixed(1)}%`;
          }
          if (valEl) valEl.textContent = fmtS(nv);
        }
      }
      if (m3s2Vid && m3s2Vid.duration) {
        const s2 = m3Data.step2.series;
        const fps = m3Data.step2.fps || 20;
        const dur = m3s2Vid.duration || (s2.length / fps);
        const yMaxTrans = m3Data.step2.yMaxTrans || 14.0;
        const yMaxRot = m3Data.step2.yMaxRot || 0.035;
        const yMaxFinger = m3Data.step2.yMaxFinger || 6.0;
        const t = (typeof explicitStep2Time === 'number')
          ? explicitStep2Time
          : ((m3s2LastMediaTime !== null && !m3s2Vid.paused && Math.abs(m3s2LastMediaTime - m3s2Vid.currentTime) < 0.15)
            ? m3s2LastMediaTime
            : (m3s2Vid.currentTime || 0));
        const frameIdx = Math.max(0, Math.min(s2.length - 1, Math.floor(t * fps + 1e-4)));
        const exactPct = frameIdx / (s2.length - 1);
        if (m3s2Scrubber) m3s2Scrubber.value = ((t / dur) * 100).toFixed(1);
        if (m3s2StepLbl) m3s2StepLbl.textContent = `Step ${frameIdx} / ${s2.length}`;

        const [trMm, rotRad, st, fingerMm = 0] = s2[frameIdx];
        if (m3s2TransVal) m3s2TransVal.textContent = `${trMm.toFixed(3)} mm`;
        if (m3s2RotVal) m3s2RotVal.textContent = `${rotRad.toFixed(5)} rad`;
        if (m3s2FingerVal) m3s2FingerVal.textContent = `${fingerMm.toFixed(3)} mm`;
        if (m3s2Banner) {
          m3s2Banner.className = 'm3-status-banner ' + (st === 2 ? 'gripper' : (st === 0 ? 'remove' : 'motion'));
          m3s2Banner.textContent = st === 2 ? 'GRIPPER EVENT · KEEP' : (st === 0 ? 'NEAR ZERO · REMOVE' : 'MOTION · KEEP');
        }
        const x = (26 + exactPct * (430 - 26 - 8)).toFixed(1);
        const ch = 58 - 6 - 8;
        const tCur = document.getElementById('m3s2TransCur');
        const tDot = document.getElementById('m3s2TransCurDot');
        if (tCur) { tCur.setAttribute('x1', x); tCur.setAttribute('x2', x); }
        if (tDot) {
          tDot.setAttribute('cx', x);
          tDot.setAttribute('cy', (6 + (1 - Math.min(1, trMm / yMaxTrans)) * ch).toFixed(1));
        }
        const rCur = document.getElementById('m3s2RotCur');
        const rDot = document.getElementById('m3s2RotCurDot');
        if (rCur) { rCur.setAttribute('x1', x); rCur.setAttribute('x2', x); }
        if (rDot) {
          rDot.setAttribute('cx', x);
          rDot.setAttribute('cy', (6 + (1 - Math.min(1, rotRad / yMaxRot)) * ch).toFixed(1));
        }
        const fCur = document.getElementById('m3s2FingerCur');
        const fDot = document.getElementById('m3s2FingerCurDot');
        if (fCur) { fCur.setAttribute('x1', x); fCur.setAttribute('x2', x); }
        if (fDot) {
          fDot.setAttribute('cx', x);
          fDot.setAttribute('cy', (6 + (1 - Math.min(1, fingerMm / yMaxFinger)) * ch).toFixed(1));
        }
        const filmCur = document.getElementById('m3s2FilmCur');
        if (filmCur) {
          const fx = (26 + ((frameIdx + 0.5) / s2.length) * (430 - 26 - 8)).toFixed(1);
          filmCur.setAttribute('x1', fx);
          filmCur.setAttribute('x2', fx);
        }
      }
      if (m3s3VidWide && m3s3VidWide.duration) {
        const dur = m3s3VidWide.duration || 25.8;
        const t = m3s3VidWide.currentTime || 0;
        const pct = Math.max(0, Math.min(1, t / dur));
        if (m3s3VidWrist && m3s3VidWrist.readyState >= 2 && Math.abs(m3s3VidWrist.currentTime - t) > 0.14) {
          m3s3VidWrist.currentTime = t;
        }
        if (m3s3Scrubber) m3s3Scrubber.value = (pct * 100).toFixed(1);
        const s3 = m3Data.step3.lossSeries;
        const nSteps3 = m3Data.step3.numSteps || m3Data.numSteps;
        const idx = Math.min(s3.length - 1, Math.floor(pct * (s3.length - 1)));
        const lossVal = s3[idx];
        const st0 = Math.min(nSteps3 - 20, Math.round(pct * (nSteps3 - 20))) + 1;
        const st1 = st0 + 19;
        const rngStr = `${String(st0).padStart(3, '0')}–${String(st1).padStart(3, '0')}`;
        if (m3s3StepRange) m3s3StepRange.textContent = `Steps ${rngStr}`;
        if (m3s3BigLoss) {
          m3s3BigLoss.textContent = lossVal.toFixed(4);
          m3s3BigLoss.classList.toggle('spike', lossVal >= 1.25);
        }
        if (m3s3LossSub) m3s3LossSub.textContent = `FM base loss · Action steps ${rngStr}`;
        const anomalyTag = document.getElementById('m3s3AnomalyTag');
        const spikes = m3Data.step3.spikes || [];
        const activeSp = spikes.find((sp) => st0 <= sp.s1 && st1 >= sp.s0);
        if (anomalyTag) {
          anomalyTag.textContent = activeSp ? `⚠ Anomaly detected: ${activeSp.label}` : 'Higher loss → lower compatibility';
          anomalyTag.style.color = activeSp ? '#c4534d' : '';
        }
        document.querySelectorAll('#m3s3SpikeChips .m3-spike-btn').forEach((btn) => {
          const st = Number(btn.dataset.step);
          btn.classList.toggle('active', Math.abs(st0 - st) < 28);
        });
        const winBox = document.getElementById('m3s3WinBox');
        const winLbl = document.getElementById('m3s3WinLbl');
        if (winBox) {
          const cw = 420 - 28 - 10;
          const ww = (20 / nSteps3) * cw;
          const wx = 28 + pct * (cw - ww);
          winBox.setAttribute('x', wx.toFixed(1));
          winBox.setAttribute('stroke', lossVal >= 1.25 ? '#c4534d' : '#5D7FB8');
          winBox.setAttribute('fill', lossVal >= 1.25 ? 'rgba(196,83,77,0.22)' : 'rgba(93,127,184,0.18)');
          if (winLbl) winLbl.setAttribute('x', Math.min(420 - 58, wx).toFixed(1));
        }
      }
    }

    // Mini transport controls for Step 1, Step 2, Step 3
    if (m3s1PlayBtn) {
      m3s1PlayBtn.addEventListener('click', () => {
        if (m3s1VidClean.paused) {
          m3s1VidClean.play().catch(() => {}); m3s1VidNoisy.play().catch(() => {});
          m3s1PlayIcon.innerHTML = ICON_PAUSE;
        } else {
          m3s1VidClean.pause(); m3s1VidNoisy.pause();
          m3s1PlayIcon.innerHTML = ICON_PLAY;
        }
      });
    }
    if (m3s1Scrubber) {
      m3s1Scrubber.addEventListener('input', () => {
        const p = parseFloat(m3s1Scrubber.value) / 100;
        const d = m3s1VidClean.duration || 24.2;
        m3s1VidClean.currentTime = p * d;
        if (m3s1VidNoisy.readyState >= 1) m3s1VidNoisy.currentTime = p * d;
        syncModule3Telemetry();
      });
    }
    if (m3s2PlayBtn) {
      m3s2PlayBtn.addEventListener('click', () => {
        if (m3s2Vid.paused) { m3s2Vid.play().catch(() => {}); m3s2PlayIcon.innerHTML = ICON_PAUSE; }
        else { m3s2Vid.pause(); m3s2PlayIcon.innerHTML = ICON_PLAY; }
      });
    }
    if (m3s2SpeedBtn && m3s2Vid) {
      m3s2SpeedBtn.addEventListener('click', () => {
        const nextRate = m3s2Vid.playbackRate >= 1.5 ? 1 : 2;
        m3s2Vid.playbackRate = nextRate;
        m3s2SpeedBtn.textContent = `${nextRate}×`;
      });
    }
    if (m3s2Vid && typeof m3s2Vid.requestVideoFrameCallback === 'function') {
      const onStep2VideoFrame = (_now, meta) => {
        m3s2LastMediaTime = meta.mediaTime;
        if (activeMod === 3) syncModule3Telemetry(meta.mediaTime);
        m3s2Vid.requestVideoFrameCallback(onStep2VideoFrame);
      };
      m3s2Vid.requestVideoFrameCallback(onStep2VideoFrame);
    }
    if (m3s2Scrubber) {
      m3s2Scrubber.addEventListener('input', () => {
        const p = parseFloat(m3s2Scrubber.value) / 100;
        const targetT = p * (m3s2Vid.duration || ((m3Data && m3Data.step2 ? m3Data.step2.series.length / (m3Data.step2.fps || 20) : 18.75)));
        m3s2Vid.currentTime = targetT;
        m3s2LastMediaTime = targetT;
        syncModule3Telemetry(targetT);
      });
    }
    if (m3s3PlayBtn) {
      m3s3PlayBtn.addEventListener('click', () => {
        if (m3s3VidWide.paused) {
          m3s3VidWide.play().catch(() => {}); m3s3VidWrist.play().catch(() => {});
          m3s3PlayIcon.innerHTML = ICON_PAUSE;
        } else {
          m3s3VidWide.pause(); m3s3VidWrist.pause();
          m3s3PlayIcon.innerHTML = ICON_PLAY;
        }
      });
    }
    if (m3s3Scrubber) {
      m3s3Scrubber.addEventListener('input', () => {
        const p = parseFloat(m3s3Scrubber.value) / 100;
        const d = m3s3VidWide.duration || 25.8;
        m3s3VidWide.currentTime = p * d;
        if (m3s3VidWrist.readyState >= 1) m3s3VidWrist.currentTime = p * d;
        syncModule3Telemetry();
      });
    }
    document.querySelectorAll('#m3s3SpikeChips .m3-spike-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetStep = Number(btn.dataset.step) || 0;
        const nSteps3 = (m3Data && m3Data.step3 && m3Data.step3.numSteps) || 517;
        const d = m3s3VidWide.duration || 25.8;
        const t = Math.max(0, Math.min(d - 0.1, (targetStep / nSteps3) * d));
        m3s3VidWide.currentTime = t;
        if (m3s3VidWrist.readyState >= 1) m3s3VidWrist.currentTime = t;
        m3s3VidWide.play().catch(() => {});
        m3s3VidWrist.play().catch(() => {});
        if (m3s3PlayIcon) m3s3PlayIcon.innerHTML = ICON_PAUSE;
        syncModule3Telemetry();
      });
    });

    function syncModule3Videos() {
      const m3On = (activeMod === 3);
      if (m3On) {
        if (m3s1VidClean) m3s1VidClean.play().catch(() => {});
        if (m3s1VidNoisy) m3s1VidNoisy.play().catch(() => {});
        if (m3s1PlayIcon) m3s1PlayIcon.innerHTML = ICON_PAUSE;
        if (m3s2Vid) m3s2Vid.play().catch(() => {});
        if (m3s2PlayIcon) m3s2PlayIcon.innerHTML = ICON_PAUSE;
        if (m3s3VidWide) m3s3VidWide.play().catch(() => {});
        if (m3s3VidWrist) m3s3VidWrist.play().catch(() => {});
        if (m3s3PlayIcon) m3s3PlayIcon.innerHTML = ICON_PAUSE;
      } else {
        if (m3s1VidClean) m3s1VidClean.pause();
        if (m3s1VidNoisy) m3s1VidNoisy.pause();
        if (m3s2Vid) m3s2Vid.pause();
        if (m3s3VidWide) m3s3VidWide.pause();
        if (m3s3VidWrist) m3s3VidWrist.pause();
      }
    }

    function renderModule3(mode, shouldScroll) {
      m3CurMode = mode || m3CurMode;
      m3Tabs.forEach((b) => b.classList.toggle('active', b.dataset.cur === m3CurMode));
      Object.keys(m3Panes).forEach((k) => {
        if (m3Panes[k]) m3Panes[k].classList.add('active');
      });
      m3FunnelRows.forEach((r, idx) => {
        const on = (m3CurMode === 'noise' && idx === 1) || (m3CurMode === 'idle' && idx === 2) || (m3CurMode === 'filter' && idx === 3);
        r.classList.toggle('active', on);
      });
      syncModule3Videos();
      if (shouldScroll && m3Panes[m3CurMode]) {
        const top = m3Panes[m3CurMode].getBoundingClientRect().top + window.scrollY - 84;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    }

    m3Tabs.forEach((b) => b.addEventListener('click', () => renderModule3(b.dataset.cur, true)));
    m3FunnelRows.forEach((r) => r.addEventListener('click', () => renderModule3(r.dataset.cur, true)));
    renderModule3('noise', false);

    /* ===== Module & Sub-Tab Video Playback Coordination ===== */
    function syncPlaybackState() {
      // Module 1a videos
      if (activeMod === 1 && m1Sub === 'inspect') {
        a1Wide.play().catch(() => {});
        a1Wrist.play().catch(() => {});
        a1PlayIcon.innerHTML = ICON_PAUSE;
      } else {
        a1Wide.pause();
        a1Wrist.pause();
      }
      // Module 1b paired branching videos
      if (activeMod === 1 && m1Sub === 'cluster') {
        if (m1HeaderEyebrow) m1HeaderEyebrow.textContent = 'Rollout and Failure Diagnosis · All 3 Benchmarks · 17 Tasks · 49 Failure Modes';
        clSeq.resetAndPlay(true);
      } else {
        if (m1HeaderEyebrow && activeMod === 1) m1HeaderEyebrow.textContent = 'Rollout and Failure Diagnosis · LIBERO-10 two-moka-stove';
        clSeq.pauseAll();
      }
      // Module 2 real simulation iterative exploration videos
      syncModule2Videos();
      // Module 3 curation studio videos
      syncModule3Videos();
    }

    function selectModule(num) {
      activeMod = num;
      modCards.forEach((c) => {
        const on = Number(c.dataset.module) === num;
        c.classList.toggle('active', on);
        c.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      modPanes.forEach((p, idx) => p.classList.toggle('active', idx + 1 === num));
      syncPlaybackState();
      window.dispatchEvent(new CustomEvent('agentic:method-module-changed', { detail: { module: num } }));
    }

    modCards.forEach((c) => c.addEventListener('click', () => selectModule(Number(c.dataset.module))));
    window.addEventListener('agentic:select-method-module', (e) => {
      if (e.detail && e.detail.module) {
        selectModule(Number(e.detail.module));
      }
    });

    // Module 1 sub-tabs
    const m1SubBtns = Array.from(document.querySelectorAll('#m1SubTabs .seg-btn'));
    const m1Panes = {
      inspect: document.getElementById('m1PaneInspect'),
      cluster: document.getElementById('m1PaneCluster')
    };
    m1SubBtns.forEach((b) => {
      b.addEventListener('click', () => {
        m1Sub = b.dataset.sub;
        m1SubBtns.forEach((x) => x.classList.toggle('active', x === b));
        Object.keys(m1Panes).forEach((k) => m1Panes[k].classList.toggle('active', k === m1Sub));
        syncPlaybackState();
      });
    });

    function rafLoop() {
      if (activeMod === 1 && m1Sub === 'inspect') syncAnim1UI();
      if (activeMod === 1 && m1Sub === 'cluster') clSeq.syncUI();
      if (activeMod === 2) syncModule2Wrist();
      if (activeMod === 3) syncModule3Telemetry();
      requestAnimationFrame(rafLoop);
    }

    selectModule(1);
    requestAnimationFrame(rafLoop);
  }

  /* ---------- 5. Real-World Task Switcher & Stage Strip ---------- */
  function initRealWorldShowcase() {
    const TASKS = {
      corn: {
        name: 'Corn roasting',
        baseSr: '30%',
        oursSr: '100%',
        delta: '+70',
        wideVideo: 'assets/videos/rw_corn_ours_wide.mp4',
        wristVideo: 'assets/videos/rw_corn_ours_wrist.mp4',
        baseVideo: 'assets/videos/rw_corn_door_base.mp4',
        oursVideo: 'assets/videos/rw_corn_door_repair.mp4',
        baseNote: 'Base π₀ collides with the air-fryer handle while descending to close the drawer (30% base SR).',
        oursNote: 'Code-policy repair moves outward 15 mm, lowers below the handle, and closes the drawer cleanly—yielding 100% standalone post-trained SR.',
        frames: [
          { img: 'assets/images/rw_task1_frame1.png', label: '1. Open air-fryer drawer', step: 'Stage 1' },
          { img: 'assets/images/rw_task1_frame2.png', label: '2. Grasp & lift corn', step: 'Stage 2' },
          { img: 'assets/images/rw_task1_frame3.png', label: '3. Place corn in basket', step: 'Stage 3' },
          { img: 'assets/images/rw_task1_frame4.png', label: '4. Close drawer & finish', step: 'Stage 4' }
        ]
      },
      tidying: {
        name: 'Tabletop tidying',
        baseSr: '50%',
        oursSr: '100%',
        delta: '+50',
        wideVideo: 'assets/videos/rw_tidying_ours_wide.mp4',
        wristVideo: 'assets/videos/rw_tidying_ours_wrist.mp4',
        baseVideo: 'assets/videos/rw_tidying_scrubber_base.mp4',
        oursVideo: 'assets/videos/rw_tidying_scrubber_repair.mp4',
        baseNote: 'Base π₀ fails to pick up the steel-wool scrubber and leaves it behind on the tabletop (50% base SR).',
        oursNote: 'Code-policy repair (ep12 attempt 3) relocalizes the scrubber, re-grasps cleanly, and places it in the white bin—yielding 100% standalone SR.',
        frames: [
          { img: 'assets/images/rw_task2_frame1.png', label: '1. Approach first item', step: 'Stage 1' },
          { img: 'assets/images/rw_task2_frame2.png', label: '2. Grasp & transfer', step: 'Stage 2' },
          { img: 'assets/images/rw_task2_frame3.png', label: '3. Pick remaining object', step: 'Stage 3' },
          { img: 'assets/images/rw_task2_frame4.png', label: '4. Tabletop fully cleared', step: 'Stage 4' }
        ]
      },
      pouring: {
        name: 'Water pouring',
        baseSr: '10%',
        oursSr: '90%',
        delta: '+80',
        wideVideo: 'assets/videos/rw_pouring_ours_wide.mp4',
        wristVideo: 'assets/videos/rw_pouring_ours_wrist.mp4',
        baseVideo: 'assets/videos/rw_pouring_align_base.mp4',
        oursVideo: 'assets/videos/rw_pouring_align_repair.mp4',
        baseNote: 'Base π₀ reaches the glass mug off-center (53.64 mm spout offset; 10% base SR).',
        oursNote: 'Code-policy repair restores pre-pour pose, centers the spout within 2.91 mm, pours cleanly, and returns level—yielding 90% standalone SR.',
        frames: [
          { img: 'assets/images/rw_task3_frame1.png', label: '1. Grasp kettle handle', step: 'Stage 1' },
          { img: 'assets/images/rw_task3_frame2.png', label: '2. Lift & approach mug', step: 'Stage 2' },
          { img: 'assets/images/rw_task3_frame3.png', label: '3. Tilt & pour water', step: 'Stage 3' },
          { img: 'assets/images/rw_task3_frame4.png', label: '4. Return kettle safely', step: 'Stage 4' }
        ]
      }
    };

    const tabs = Array.from(document.querySelectorAll('#rwAutoTabs .tab-pill'));
    const phasesHost = document.getElementById('rwPhases');
    const mainPoster = document.getElementById('rwMainPoster');
    const wristPoster = document.getElementById('rwWristPoster');
    const mainVideo = document.getElementById('rwMainVideo');
    const wristVideo = document.getElementById('rwWristVideo');
    const mainCaption = document.getElementById('rwMainCaption');
    const mainFile = document.getElementById('rwMainFile');
    const wristFile = document.getElementById('rwWristFile');
    const cardTask = document.getElementById('rwCardTask');
    const cardDelta = document.getElementById('rwCardDelta');
    const cardDetail = document.getElementById('rwCardDetail');
    const clockEl = document.getElementById('rwClock');
    const scrubber = document.getElementById('rwScrubber');
    const playBtn = document.getElementById('rwPlayBtn');
    const speedBtns = Array.from(document.querySelectorAll('#rwSpeedGroup .speed-btn'));

    // Comparison elements
    const cmpBaseSr = document.getElementById('rwCmpBaseSr');
    const cmpOursSr = document.getElementById('rwCmpOursSr');
    const cmpBasePoster = document.getElementById('rwCmpBasePoster');
    const cmpOursPoster = document.getElementById('rwCmpOursPoster');
    const cmpBaseVideo = document.getElementById('rwCmpBaseVideo');
    const cmpOursVideo = document.getElementById('rwCmpOursVideo');
    const cmpBaseCap = document.getElementById('rwCmpBaseCaption');
    const cmpOursCap = document.getElementById('rwCmpOursCaption');
    const cmpBaseFile = document.getElementById('rwCmpBaseFile');
    const cmpOursFile = document.getElementById('rwCmpOursFile');
    const cmpBaseNote = document.getElementById('rwCmpBaseNote');
    const cmpOursNote = document.getElementById('rwCmpOursNote');

    let currentTask = 'corn';
    let currentPhase = 0;

    function selectPhase(i) {
      const t = TASKS[currentTask];
      currentPhase = i;
      if (mainPoster) mainPoster.src = t.frames[i].img;
      if (wristPoster) wristPoster.src = t.frames[(i + 1) % t.frames.length].img;
      clockEl.textContent = `Stage ${i + 1} / 4`;
      scrubber.value = String(Math.round((i / 3) * 100));

      phasesHost.querySelectorAll('.phase-btn').forEach((btn, idx) => {
        btn.classList.toggle('active', idx === i);
      });

      if (mainVideo.closest('.video-slot-host').classList.contains('has-video') && mainVideo.duration) {
        const targetTime = (i / 4) * mainVideo.duration;
        mainVideo.currentTime = targetTime;
        if (wristVideo && wristVideo.duration) wristVideo.currentTime = Math.min(targetTime, wristVideo.duration);
      }
    }

    function loadTask(key) {
      currentTask = key;
      const t = TASKS[key];
      tabs.forEach((b) => b.classList.toggle('active', b.dataset.task === key));

      if (mainCaption) mainCaption.innerHTML = `${t.name} &middot; Autonomous Agentic-Teacher &pi;<sub>0</sub>`;
      if (mainFile) mainFile.textContent = 'Wide camera';
      if (wristFile) wristFile.textContent = 'Preview frame';
      if (cardTask) cardTask.textContent = t.name;
      if (cardDelta) cardDelta.textContent = t.delta;
      if (cardDetail) cardDetail.innerHTML = `&pi;<sub>0</sub> base <strong>${t.baseSr}</strong> &rarr; Agentic-Teacher <strong>${t.oursSr}</strong>`;

      attachAutoVideo(mainVideo, t.wideVideo);
      if (wristVideo) attachAutoVideo(wristVideo, t.wristVideo);

      // Update side-by-side comparison cards
      cmpBaseSr.textContent = `SR: ${t.baseSr}`;
      cmpOursSr.textContent = `SR: ${t.oursSr}`;
      cmpBasePoster.src = t.frames[1].img;
      cmpOursPoster.src = t.frames[3].img;
      cmpBaseCap.innerHTML = `${t.name} &middot; Base &pi;<sub>0</sub>`;
      cmpOursCap.textContent = `${t.name} · Agentic-Teacher (ours)`;
      cmpBaseFile.textContent = t.baseVideo;
      cmpOursFile.textContent = t.oursVideo;
      cmpBaseNote.textContent = t.baseNote;
      cmpOursNote.textContent = t.oursNote;
      attachAutoVideo(cmpBaseVideo, t.baseVideo);
      attachAutoVideo(cmpOursVideo, t.oursVideo);

      // Render 4 stage thumbnails
      phasesHost.innerHTML = t.frames
        .map(
          (f, i) => `
          <button class="phase-btn ${i === 0 ? 'active' : ''}" data-phase="${i}">
            <div class="phase-thumb"><img src="${f.img}" alt="${f.label}" /></div>
            <div class="phase-title">${f.label}</div>
            <div class="phase-step">${f.step}</div>
          </button>`
        )
        .join('');

      phasesHost.querySelectorAll('.phase-btn').forEach((btn) => {
        btn.addEventListener('click', () => selectPhase(Number(btn.dataset.phase)));
      });

      selectPhase(0);
    }

    tabs.forEach((b) => b.addEventListener('click', () => loadTask(b.dataset.task)));

    const PLAY_SVG = '<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><path d="M3 2L10 6L3 10V2Z"/></svg>';
    const PAUSE_SVG = '<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><rect x="2" y="1.5" width="2.8" height="9" rx="0.8"/><rect x="7.2" y="1.5" width="2.8" height="9" rx="0.8"/></svg>';

    function updateRwPlayIcon() {
      const hasVid = mainVideo.closest('.video-slot-host').classList.contains('has-video');
      if (!hasVid) {
        playBtn.innerHTML = PLAY_SVG;
        return;
      }
      playBtn.innerHTML = mainVideo.paused ? PLAY_SVG : PAUSE_SVG;
    }

    mainVideo.loop = true;
    mainVideo.addEventListener('loadedmetadata', () => {
      mainVideo.play().catch(() => {});
      updateRwPlayIcon();
    });
    mainVideo.addEventListener('play', updateRwPlayIcon);
    mainVideo.addEventListener('pause', updateRwPlayIcon);
    mainVideo.addEventListener('timeupdate', () => {
      if (!mainVideo.duration) return;
      const pct = (mainVideo.currentTime / mainVideo.duration) * 100;
      scrubber.value = pct.toFixed(1);
      const stIdx = Math.min(3, Math.floor((mainVideo.currentTime / mainVideo.duration) * 4));
      clockEl.textContent = `${mainVideo.currentTime.toFixed(1)}s / ${mainVideo.duration.toFixed(1)}s · Stage ${stIdx + 1}/4`;
      phasesHost.querySelectorAll('.phase-btn').forEach((btn, idx) => {
        btn.classList.toggle('active', idx === stIdx);
      });
    });

    cmpBaseVideo.addEventListener('loadedmetadata', () => {
      cmpBaseVideo.play().catch(() => {});
    });
    cmpOursVideo.addEventListener('loadedmetadata', () => {
      cmpOursVideo.play().catch(() => {});
    });

    scrubber.addEventListener('input', () => {
      const val = parseFloat(scrubber.value);
      const hasVid = mainVideo.closest('.video-slot-host').classList.contains('has-video');
      if (hasVid && mainVideo.duration) {
        const tm = (val / 100) * mainVideo.duration;
        mainVideo.currentTime = tm;
        if (wristVideo && wristVideo.duration) wristVideo.currentTime = Math.min(tm, wristVideo.duration);
      } else {
        const idx = Math.min(3, Math.floor((val / 100) * 4));
        selectPhase(idx);
      }
    });

    playBtn.addEventListener('click', () => {
      const hasVid = mainVideo.closest('.video-slot-host').classList.contains('has-video');
      if (hasVid) {
        if (mainVideo.paused) {
          mainVideo.play().catch(() => {});
          if (wristVideo && wristVideo.closest('.video-slot-host').classList.contains('has-video')) {
            wristVideo.play().catch(() => {});
          }
        } else {
          mainVideo.pause();
          if (wristVideo) wristVideo.pause();
        }
        updateRwPlayIcon();
      } else {
        selectPhase((currentPhase + 1) % 4);
      }
    });

    speedBtns.forEach((b) => {
      b.addEventListener('click', () => {
        const rate = parseFloat(b.dataset.rate);
        speedBtns.forEach((x) => x.classList.toggle('active', x === b));
        mainVideo.playbackRate = rate;
        if (wristVideo) wristVideo.playbackRate = rate;
      });
    });

    loadTask('corn');
  }

  /* ---------- 6. Trajectory Adaptation Interactive Stepper ---------- */
  function initAblationStepper() {
    const DETAILS = [
      '<strong>Raw code-policy data (0.0% SR · 120 traj · 33,787 frames):</strong> Deterministic programmatic demonstrations have narrow state-action coverage, long idle pauses (12.9% near-zero transitions), and high flow matching loss (0.689) under the base VLA, failing to transfer directly.',
      '<strong>+ Noise injection (81.0% SR · 120 traj · 32,443 frames):</strong> Re-executes validated code policies with temporally correlated AR(1) arm-action noise (<code>&rho; = 0.85</code>, translation <code>&sigma; = 0.03</code>, rotation <code>&sigma; = 0.02</code>, componentwise bounds <code>c_max = 3&sigma;</code> in normalized OSC units) while keeping gripper commands unchanged.',
      '<strong>+ Idle-frame removal (89.0% SR · 120 traj · 31,243 frames):</strong> Retains boundary frames <code>{0, T&minus;1}</code> and every frame satisfying <code>||&Delta;p_t||_&infin; &gt; 1 mm</code>, <code>||&Delta;r_t||_&infin; &gt; 3 mrad</code>, <code>||&Delta;g_t||_&infin; &gt; 0.1 mm</code>, or <code>&Delta;q_t &ne; 0</code>—cutting near-zero transitions from 12.9% down to 0.9% while preserving gripper transitions.',
      '<strong>+ Flow matching loss filter (95.0% SR · 110 traj · 28,547 frames):</strong> Evaluates each processed trajectory under the frozen base VLA across <code>K = 4</code> temporally binned chunks (horizon <code>H = 50</code>, <code>M_MC = 32</code> Monte Carlo draws, <code>z ~ Beta(1.5, 1)</code>) and excludes anomalous high-loss trajectories—retaining 110 of 120 trajectories while pushing VLA success to <strong>95.0%</strong>.'
    ];

    const cards = Array.from(document.querySelectorAll('#ablationSteps .ablation-step-card'));
    const detailBox = document.getElementById('ablationDetailBox');

    function selectStep(s) {
      cards.forEach((x) => x.classList.toggle('active', Number(x.dataset.step) === s));
      if (detailBox && DETAILS[s]) detailBox.innerHTML = DETAILS[s];
      window.dispatchEvent(new CustomEvent('agentic:ablation-step-changed', { detail: { step: s } }));
    }

    cards.forEach((c) => {
      c.addEventListener('click', () => selectStep(Number(c.dataset.step)));
    });

    window.addEventListener('agentic:select-ablation-step', (e) => {
      if (e.detail && e.detail.step !== undefined) {
        selectStep(Number(e.detail.step));
      }
    });
  }

  /* ---------- 6b. Web-Native Interactive Figure 3 Charts ((d)-(g)) ---------- */
  function initFigure3Web() {
    const hostD = document.getElementById('fig3ChartD');
    const hostE = document.getElementById('fig3ChartE');
    const hostF = document.getElementById('fig3ChartF');
    const hostG = document.getElementById('fig3ChartG');
    if (!hostD || !hostE || !hostF || !hostG) return;

    const COLORS = {
      Initial:   { fill: '#C8BCD8', edge: '#8F7AB0', dark: '#5E4787' },
      Processed: { fill: '#B6CBE5', edge: '#5D7FB8', dark: '#3D5E96' },
      VLA:       { fill: '#98B8A7', edge: '#7AA38D', dark: '#3E6F57' }
    };
    const ORDER = ['Initial', 'Processed', 'VLA'];

    // Exact published statistics extracted from Figure3_Revised.png / Figure3_Bold_Left.pdf
    const DATA_D = {
      Initial:   { wlo: 0.000, q1: 0.031, median: 0.277, q3: 0.702, whi: 1.000, mean: 0.380 },
      Processed: { wlo: 0.062, q1: 0.343, median: 0.550, q3: 0.809, whi: 0.905, mean: 0.542 },
      VLA:       { wlo: 0.065, q1: 0.284, median: 0.459, q3: 0.676, whi: 0.918, mean: 0.479 }
    };
    const DATA_E = {
      Initial:   { wlo: 0.000, q1: 0.003, median: 0.011, q3: 0.029, whi: 0.060, mean: 0.019 },
      Processed: { wlo: 0.000, q1: 0.016, median: 0.027, q3: 0.043, whi: 0.084, mean: 0.033 },
      VLA:       { wlo: 0.009, q1: 0.024, median: 0.039, q3: 0.057, whi: 0.098, mean: 0.043 }
    };
    const DATA_F = {
      Initial:   { mean: 12.9, ci_lo: 10.0, ci_hi: 14.9 },
      Processed: { mean: 0.9,  ci_lo: 0.0,  ci_hi: 2.5 },
      VLA:       { mean: 0.8,  ci_lo: 0.5,  ci_hi: 1.1 }
    };
    const DATA_G = {
      Initial:   { mean: 0.689, ci_lo: 0.579, ci_hi: 0.757 },
      Processed: { mean: 0.580, ci_lo: 0.462, ci_hi: 0.671 },
      VLA:       { mean: 0.134, ci_lo: 0.096, ci_hi: 0.159 }
    };

    const W = 420, H = 200;
    const pL = 44, pR = 16, pT = 26, pB = 30;
    const cw = W - pL - pR;
    const ch = H - pT - pB;

    function wireTooltips(host) {
      const tip = host.querySelector('.svg-tooltip');
      host.querySelectorAll('.fig3-series').forEach((el) => {
        el.addEventListener('mouseenter', () => {
          tip.innerHTML = el.getAttribute('data-tip');
          tip.classList.add('show');
        });
        el.addEventListener('mousemove', (e) => {
          const rect = host.getBoundingClientRect();
          tip.style.left = Math.min(rect.width - 75, Math.max(75, e.clientX - rect.left)) + 'px';
          tip.style.top = Math.max(36, e.clientY - rect.top) + 'px';
        });
        el.addEventListener('mouseleave', () => tip.classList.remove('show'));
      });
    }

    function renderBoxplot(host, data, yMax, yTicks, fmt) {
      const yOf = (v) => pT + ch * (1 - v / yMax);
      let grid = '';
      for (const v of yTicks) {
        const yy = yOf(v);
        grid += `<line x1="${pL}" y1="${yy}" x2="${W - pR}" y2="${yy}" stroke="${v === 0 ? '#A4B0C2' : '#ECE9F3'}" stroke-width="${v === 0 ? 1.2 : 1}" />`;
        grid += `<text x="${pL - 8}" y="${yy + 3.5}" text-anchor="end" font-family="Space Mono, monospace" font-size="10" fill="#7c778c">${v === 0 ? '0' : v}</text>`;
      }

      const colW = cw / 3;
      const boxW = 54;
      let body = '';
      ORDER.forEach((g, i) => {
        const s = data[g];
        const c = COLORS[g];
        const cx = pL + colW * (i + 0.5);
        const yWlo = yOf(s.wlo), yWhi = yOf(s.whi);
        const yQ1 = yOf(s.q1), yQ3 = yOf(s.q3), yMed = yOf(s.median);
        const labelY = Math.max(14, yWhi - 9);
        const tip = `<strong>${g}</strong><br/>Weighted mean: <strong>${fmt(s.mean)}</strong><br/>Median: ${fmt(s.median)} · IQR: [${fmt(s.q1)}, ${fmt(s.q3)}]<br/>Range: [${fmt(s.wlo)}, ${fmt(s.whi)}]`;

        body += `
          <g class="fig3-series" data-group="${g}" data-tip="${tip}">
            <rect x="${cx - boxW / 2 - 8}" y="${pT}" width="${boxW + 16}" height="${ch}" fill="transparent" />
            <!-- Whisker stems & caps -->
            <line x1="${cx}" y1="${yWhi}" x2="${cx}" y2="${yQ3}" stroke="${c.edge}" stroke-width="1.8" />
            <line x1="${cx}" y1="${yQ1}" x2="${cx}" y2="${yWlo}" stroke="${c.edge}" stroke-width="1.8" />
            <line x1="${cx - 14}" y1="${yWhi}" x2="${cx + 14}" y2="${yWhi}" stroke="${c.edge}" stroke-width="1.8" stroke-linecap="round" />
            <line x1="${cx - 14}" y1="${yWlo}" x2="${cx + 14}" y2="${yWlo}" stroke="${c.edge}" stroke-width="1.8" stroke-linecap="round" />
            <!-- IQR Box -->
            <rect x="${cx - boxW / 2}" y="${yQ3}" width="${boxW}" height="${Math.max(3, yQ1 - yQ3)}" rx="4" fill="${c.fill}" fill-opacity="0.88" stroke="${c.edge}" stroke-width="1.6" />
            <!-- Median line -->
            <line x1="${cx - boxW / 2}" y1="${yMed}" x2="${cx + boxW / 2}" y2="${yMed}" stroke="${c.dark}" stroke-width="2.6" stroke-linecap="round" />
            <!-- Mean diamond -->
            <polygon points="${cx},${yOf(s.mean) - 4.2} ${cx + 4.2},${yOf(s.mean)} ${cx},${yOf(s.mean) + 4.2} ${cx - 4.2},${yOf(s.mean)}" fill="${c.dark}" stroke="#ffffff" stroke-width="1" />
            <!-- Value label -->
            <text x="${cx}" y="${labelY}" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="13" font-weight="700" fill="${c.dark}">${fmt(s.mean)}</text>
            <!-- X label -->
            <text x="${cx}" y="${H - 8}" text-anchor="middle" font-family="Inter, sans-serif" font-size="12" font-weight="600" fill="#32303c">${g === 'Initial' ? 'Init.' : g === 'Processed' ? 'Proc.' : 'VLA'}</text>
          </g>`;
      });

      host.innerHTML = `
        <svg viewBox="0 0 ${W} ${H}">
          ${grid}
          <line x1="${pL}" y1="${pT}" x2="${pL}" y2="${yOf(0)}" stroke="#A4B0C2" stroke-width="1.2" />
          ${body}
        </svg>
        <div class="svg-tooltip"></div>`;
      wireTooltips(host);
    }

    function renderBarCI(host, data, yMax, yTicks, fmt, showDiamond) {
      const yOf = (v) => pT + ch * (1 - v / yMax);
      let grid = '';
      for (const v of yTicks) {
        const yy = yOf(v);
        grid += `<line x1="${pL}" y1="${yy}" x2="${W - pR}" y2="${yy}" stroke="${v === 0 ? '#A4B0C2' : '#ECE9F3'}" stroke-width="${v === 0 ? 1.2 : 1}" />`;
        grid += `<text x="${pL - 8}" y="${yy + 3.5}" text-anchor="end" font-family="Space Mono, monospace" font-size="10" fill="#7c778c">${v === 0 ? '0' : v}</text>`;
      }

      const colW = cw / 3;
      const barW = 54;
      let body = '';
      ORDER.forEach((g, i) => {
        const s = data[g];
        const c = COLORS[g];
        const cx = pL + colW * (i + 0.5);
        const yMean = yOf(s.mean);
        const bh = Math.max(3, yOf(0) - yMean);
        const yLo = yOf(s.ci_lo), yHi = yOf(s.ci_hi);
        const labelY = Math.max(14, yHi - 9);
        const tip = `<strong>${g}</strong><br/>Mean: <strong>${fmt(s.mean)}</strong><br/>95% CI: [${fmt(s.ci_lo)}, ${fmt(s.ci_hi)}]`;

        body += `
          <g class="fig3-series" data-group="${g}" data-tip="${tip}">
            <rect x="${cx - barW / 2 - 8}" y="${pT}" width="${barW + 16}" height="${ch}" fill="transparent" />
            <!-- Bar -->
            <rect x="${cx - barW / 2}" y="${yMean}" width="${barW}" height="${bh}" rx="4" fill="${c.fill}" fill-opacity="0.92" stroke="${c.edge}" stroke-width="1.5" />
            <!-- 95% CI Error bar -->
            <line x1="${cx}" y1="${yHi}" x2="${cx}" y2="${yLo}" stroke="${c.dark}" stroke-width="1.8" />
            <line x1="${cx - 12}" y1="${yHi}" x2="${cx + 12}" y2="${yHi}" stroke="${c.dark}" stroke-width="1.8" stroke-linecap="round" />
            <line x1="${cx - 12}" y1="${yLo}" x2="${cx + 12}" y2="${yLo}" stroke="${c.dark}" stroke-width="1.8" stroke-linecap="round" />
            ${showDiamond ? `<polygon points="${cx},${yMean - 4.5} ${cx + 4.5},${yMean} ${cx},${yMean + 4.5} ${cx - 4.5},${yMean}" fill="${c.dark}" stroke="#ffffff" stroke-width="1.1" />` : ''}
            <!-- Value label -->
            <text x="${cx}" y="${labelY}" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="13" font-weight="700" fill="${c.dark}">${fmt(s.mean)}</text>
            <!-- X label -->
            <text x="${cx}" y="${H - 8}" text-anchor="middle" font-family="Inter, sans-serif" font-size="12" font-weight="600" fill="#32303c">${g === 'Initial' ? 'Init.' : g === 'Processed' ? 'Proc.' : 'VLA'}</text>
          </g>`;
      });

      host.innerHTML = `
        <svg viewBox="0 0 ${W} ${H}">
          ${grid}
          <line x1="${pL}" y1="${pT}" x2="${pL}" y2="${yOf(0)}" stroke="#A4B0C2" stroke-width="1.2" />
          ${body}
        </svg>
        <div class="svg-tooltip"></div>`;
      wireTooltips(host);
    }

    renderBoxplot(hostD, DATA_D, 1.12, [0, 0.4, 0.8], (v) => v.toFixed(3));
    renderBoxplot(hostE, DATA_E, 0.15, [0, 0.05, 0.10, 0.15], (v) => v.toFixed(3));
    renderBarCI(hostF, DATA_F, 17.5, [0, 5, 10, 15], (v) => v.toFixed(1) + '%', false);
    renderBarCI(hostG, DATA_G, 0.90, [0, 0.2, 0.4, 0.6, 0.8], (v) => v.toFixed(3), true);

    // Interactive group filter across all 7 panels (a)-(g)
    const filterBtns = Array.from(document.querySelectorAll('#fig3GroupFilter .fig3-group-pill'));
    const webCard = document.getElementById('fig3WebCard');
    function applyGroupFilter(grp) {
      filterBtns.forEach((b) => b.classList.toggle('active', b.dataset.group === grp));
      webCard.querySelectorAll('.fig3-path-card, .fig3-series').forEach((el) => {
        el.classList.toggle('dimmed', grp !== 'all' && el.getAttribute('data-group') !== grp);
      });
    }
    filterBtns.forEach((b) => b.addEventListener('click', () => applyGroupFilter(b.dataset.group)));
  }

  /* ---------- 7. Interactive SVG Benchmark Chart (Figure 4) ---------- */
  function initBenchmarkChart() {
    const host = document.getElementById('benchmarkChartBox');
    if (!host) return;

    const groups = [
      { label: 'LIBERO-10', base: 79.4, rft: 81.4, ours: 87.8, rftNote: '81.4%' },
      { label: 'MetaWorld-10', base: 80.4, rft: 85.2, ours: 90.6, rftNote: '85.2%' },
      { label: 'RoboCasa (3 tasks)', base: 0.0, rft: 0.0, ours: 30.0, rftNote: '0.0% (N/A)' }
    ];

    const W = 760, H = 265;
    const padL = 56, padR = 24, padT = 26, padB = 42;
    const cw = W - padL - padR;
    const ch = H - padT - padB;
    const yOf = (v) => padT + ch * (1 - v / 100);

    let grid = '';
    for (const v of [0, 20, 40, 60, 80, 100]) {
      const y = yOf(v);
      grid += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${v === 0 ? '#A4B0C2' : '#E9E6F0'}" stroke-width="${v === 0 ? 1.2 : 1}" />`;
      grid += `<text x="${padL - 10}" y="${y + 4}" text-anchor="end" font-family="Space Mono, monospace" font-size="11" fill="#7c778c">${v}%</text>`;
    }

    const groupW = cw / groups.length;
    const barW = 42;
    const gap = 10;

    let bars = '';
    groups.forEach((g, gi) => {
      const cx = padL + groupW * (gi + 0.5);
      const startX = cx - (barW * 3 + gap * 2) / 2;

      const items = [
        { key: 'Base checkpoint (π₀)', val: g.base, fill: '#819CC8', stroke: '#5D7FB8', text: g.base.toFixed(1), bold: false },
        { key: 'RFT', val: g.rft, fill: '#98B8A7', stroke: '#7AA38D', text: g.rft.toFixed(1), bold: false },
        { key: 'Agentic-Teacher', val: g.ours, fill: '#A898C2', stroke: '#7D63A8', text: g.ours.toFixed(1), bold: true }
      ];

      items.forEach((it, bi) => {
        const bx = startX + bi * (barW + gap);
        const by = yOf(it.val);
        const bh = Math.max(2, yOf(0) - by);
        bars += `
          <g class="bar-hover-item" data-tip="${g.label} · ${it.key}: ${bi === 1 ? g.rftNote : it.text + '%'}">
            <rect x="${bx}" y="${by}" width="${barW}" height="${bh}" rx="5" fill="${it.fill}" stroke="${it.stroke}" stroke-width="${it.bold ? 1.6 : 1}" />
            <text x="${bx + barW / 2}" y="${by - 8}" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="${it.bold ? 13.5 : 12.5}" font-weight="${it.bold ? 700 : 600}" fill="${it.bold ? '#5E4787' : '#474454'}">${it.text}</text>
          </g>`;
      });

      bars += `<text x="${cx}" y="${H - 14}" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="14" font-weight="600" fill="#17161d">${g.label}</text>`;
    });

    host.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="VLA success rates across LIBERO-10, MetaWorld-10, and RoboCasa">
        ${grid}
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${yOf(0)}" stroke="#A4B0C2" stroke-width="1.2" />
        ${bars}
      </svg>
      <div class="svg-tooltip" id="benchTip"></div>`;

    const tip = host.querySelector('#benchTip');
    host.querySelectorAll('.bar-hover-item').forEach((el) => {
      el.addEventListener('mouseenter', () => {
        tip.textContent = el.getAttribute('data-tip');
        tip.classList.add('show');
      });
      el.addEventListener('mousemove', (e) => {
        const rect = host.getBoundingClientRect();
        tip.style.left = e.clientX - rect.left + 'px';
        tip.style.top = e.clientY - rect.top + 'px';
      });
      el.addEventListener('mouseleave', () => tip.classList.remove('show'));
    });
  }

  /* ---------- 8. Interactive Per-Task Paired Chart ---------- */
  function initPerTaskChart() {
    const DATA = {
      libero: {
        note: 'Improves 8 of 10 LIBERO-10 tasks—led by <code>two-moka-stove</code> (<strong>24% &rarr; 78%</strong>, +54)—raising the benchmark average from 79.4% to <strong>87.8%</strong> (with decreases on <code>book-caddy</code> and <code>mug-microwave</code>).',
        rows: [
          ['soup-tomato', 88, 94],
          ['cheese-butter', 86, 98],
          ['stove-moka', 86, 96],
          ['bowl-drawer', 96, 98],
          ['mugs-plates', 76, 90],
          ['book-caddy', 96, 88],
          ['mug-pudding', 70, 80],
          ['soup-cheese', 94, 100],
          ['two-moka-stove', 24, 78],
          ['mug-microwave', 78, 56]
        ],
        avg: [79.4, 87.8]
      },
      metaworld: {
        note: 'Improves all four base-failing MetaWorld-10 tasks—led by <code>reach-v3</code> (<strong>40% &rarr; 84%</strong>, +44) and <code>push-v3</code> (<strong>58% &rarr; 84%</strong>, +26)—while the six 100%-base tasks remain near ceiling (98–100%), lifting the average from 80.4% to <strong>90.6%</strong>.',
        rows: [
          ['reach-v3', 40, 84],
          ['push-v3', 58, 84],
          ['pick-place-v3', 48, 70],
          ['door-open-v3', 100, 100],
          ['drawer-open-v3', 100, 98],
          ['drawer-close-v3', 100, 100],
          ['button-press-topdown-v3', 100, 100],
          ['peg-insert-side-v3', 58, 70],
          ['window-open-v3', 100, 100],
          ['window-close-v3', 100, 100]
        ],
        avg: [80.4, 90.6]
      },
      robocasa: {
        note: 'Across three challenging RoboCasa tasks where Base &pi;<sub>0</sub> scores <strong>0%</strong> (preventing RFT), Agentic-Teacher reaches <strong>48%</strong> on <code>CloseToasterOvenDoor</code>, <strong>30%</strong> on <code>VeggieDipPrep</code>, and <strong>12%</strong> on <code>ClearCuttingBoard</code> (average <strong>30.0%</strong>).',
        rows: [
          ['CloseToasterOvenDoor', 0, 48],
          ['VeggieDipPrep', 0, 30],
          ['ClearCuttingBoard', 0, 12]
        ],
        avg: [0.0, 30.0]
      }
    };

    const host = document.getElementById('perTaskChartBox');
    const noteEl = document.getElementById('perTaskNote');
    const tabs = Array.from(document.querySelectorAll('#perTaskTabs .seg-btn'));

    function render(key) {
      const cfg = DATA[key];
      tabs.forEach((b) => b.classList.toggle('active', b.dataset.bench === key));
      if (noteEl) noteEl.innerHTML = cfg.note;

      const rowH = 30;
      const padL = 178, padR = 162, padT = 24, padB = 34;
      const W = 760;
      const H = padT + (cfg.rows.length + 1) * rowH + padB;
      const cw = W - padL - padR;
      const xOf = (v) => padL + (cw * v) / 100;

      let grid = '';
      for (const v of [0, 25, 50, 75, 100]) {
        const x = xOf(v);
        grid += `<line x1="${x}" y1="${padT - 4}" x2="${x}" y2="${H - padB}" stroke="${v === 0 ? '#A4B0C2' : '#ECE9F3'}" stroke-width="1" />`;
        grid += `<text x="${x}" y="${H - 12}" text-anchor="middle" font-family="Space Mono, monospace" font-size="10.5" fill="#7c778c">${v}%</text>`;
      }

      const allRows = [...cfg.rows, ['Average', cfg.avg[0], cfg.avg[1]]];
      let content = '';
      allRows.forEach(([name, base, ours], idx) => {
        const isAvg = idx === allRows.length - 1;
        const y = padT + idx * rowH;
        const delta = ours - base;
        const pairStr = isAvg ? `${base.toFixed(1)}→${ours.toFixed(1)}` : `${base}→${ours}`;
        const deltaStr = (delta > 0 ? '+' : '') + (isAvg ? delta.toFixed(1) : delta);
        const deltaColor = delta > 0 ? '#368757' : delta < 0 ? '#B84A44' : '#7c778c';

        if (isAvg) {
          content += `<rect x="4" y="${y - 2}" width="${W - 8}" height="${rowH - 2}" rx="6" fill="#f2eef9" />`;
        }

        content += `<text x="${padL - 12}" y="${y + 17}" text-anchor="end" font-family="${isAvg ? 'Space Grotesk' : 'Space Mono'}, sans-serif" font-size="${isAvg ? 13 : 11.5}" font-weight="${isAvg ? 700 : 400}" fill="${isAvg ? '#5E4787' : '#32303c'}">${name}</text>`;
        // Base bar (top thin)
        content += `<rect x="${padL}" y="${y + 4}" width="${Math.max(2, (cw * base) / 100)}" height="8" rx="4" fill="#819CC8" />`;
        // Ours bar (bottom thicker)
        content += `<rect x="${padL}" y="${y + 14}" width="${Math.max(2, (cw * ours) / 100)}" height="9" rx="4.5" fill="#7D63A8" />`;
        // Exact Base->Ours values + delta
        content += `<text x="${W - padR + 10}" y="${y + 16}" font-family="Space Mono, monospace" font-size="10.5" fill="#5b566b">${pairStr}</text>`;
        content += `<text x="${W - 10}" y="${y + 16}" text-anchor="end" font-family="Space Mono, monospace" font-size="10.8" font-weight="700" fill="${deltaColor}">${deltaStr}</text>`;
      });

      host.innerHTML = `
        <div class="chart-legend-row" style="margin-bottom: 6px;">
          <span class="legend-item"><span class="dot-inline" style="background: #819CC8; width: 10px; height: 8px; border-radius: 3px;"></span><span>Base &pi;<sub>0</sub></span></span>
          <span class="legend-item"><span class="dot-inline" style="background: #7D63A8; width: 10px; height: 8px; border-radius: 3px;"></span><span><strong>Agentic-Teacher (ours)</strong></span></span>
        </div>
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Per-task success rates for ${key}">
          ${grid}
          ${content}
        </svg>`;
    }

    tabs.forEach((b) => b.addEventListener('click', () => render(b.dataset.bench)));
    render('libero');
  }

  /* ---------- 9. All-Simulation Expandable Failure-Mode Reduction Table ---------- */
  function initFmReductionTable() {
    const catalog = window.AGENTIC_FM_CATALOG;
    const thead = document.getElementById('fmRedThead');
    const tbody = document.getElementById('fmRedTbody');
    const tabs = Array.from(document.querySelectorAll('#fmRedTabs .seg-btn'));
    const expandAllBtn = document.getElementById('fmExpandAllBtn');
    const eyebrow = document.getElementById('fmRedEyebrow');
    const title = document.getElementById('fmRedTitle');
    const note = document.getElementById('fmRedNote');
    if (!thead || !tbody || !catalog) return;

    // Exact Table 1 per-FM before/after audited counts (keyed by taskSlug::fmId)
    const AUDITED_AFTER_BY_ID = {
      'cheese-butter::FM01': { before: 8.0, after: 2.0 },
      'cheese-butter::FM02': { before: 4.0, after: 0.0 },
      'cheese-butter::FM03': { before: 2.0, after: 0.0 },
      'two-moka-stove::open_alignment_lost': { before: 22.0, after: 0.0 },
      'two-moka-stove::first_open_contact_obstruction': { before: 12.0, after: 0.0 },
      'two-moka-stove::second_retained_motion_deviation': { before: 12.0, after: 0.0 },
      'soup-cheese::soup_release_aborted': { before: 2.0, after: 0.0 },
      'soup-cheese::soup_open_approach_obstructed': { before: 2.0, after: 0.0 },
      'soup-cheese::cheese_open_approach_obstructed': { before: 2.0, after: 0.0 }
    };

    const AUDIT_ROWS = [
      { task: 'Put the cream cheese box and butter in the basket.', groupLen: 3, mode: 'Butter approach obstruction', before: 8.0, after: 2.0 },
      { task: null, mode: 'Basket-rim collision', before: 4.0, after: 0.0 },
      { task: null, mode: 'Cheese slippage', before: 2.0, after: 0.0 },
      { task: 'Put both moka pots on the stove.', groupLen: 4, mode: 'First-pot setdown rotation', before: 8.0, after: 0.0 },
      { task: null, mode: 'Handle misalignment', before: 22.0, after: 0.0 },
      { task: null, mode: 'First-pot approach obstruction', before: 12.0, after: 0.0 },
      { task: null, mode: 'Second-pot transport deviation', before: 12.0, after: 0.0 },
      { task: 'Put the alphabet soup and cream cheese box in the basket.', groupLen: 3, mode: 'Incomplete soup-can release', before: 2.0, after: 0.0 },
      { task: null, mode: 'Soup-can approach obstruction', before: 2.0, after: 0.0 },
      { task: null, mode: 'Cheese approach obstruction', before: 2.0, after: 0.0 }
    ];

    let currentView = 'all';
    const expandedSlugs = new Set();

    function esc(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function collectTasks(filterBench) {
      const rows = [];
      catalog.benchmarks.forEach((b) => {
        if (filterBench !== 'all' && b.id !== filterBench) return;
        b.tasks.forEach((t) => {
          const beforeFail = +(100 - t.baseSr).toFixed(1);
          const afterFail = +(100 - t.oursSr).toFixed(1);
          const delta = +(afterFail - beforeFail).toFixed(1);
          const modes = t.failureModes.map((fm) => {
            const key = `${t.slug}::${fm.id}`;
            const audited = AUDITED_AFTER_BY_ID[key] || null;
            const beforePct = audited ? audited.before : +((Number(fm.frequency || 0) / 50) * 100).toFixed(1);
            let afterPct = null;
            if (audited) afterPct = audited.after;
            else if (afterFail === 0) afterPct = 0.0;
            return {
              id: fm.id,
              name: fm.displayName || fm.label || fm.id,
              category: fm.category || 'repair',
              startFrame: fm.startFrame,
              frequency: fm.frequency,
              beforePct,
              afterPct,
              audited: Boolean(audited || afterFail === 0)
            };
          });
          // Add Table 1's 4th audited FM on two-moka-stove (first-pot setdown rotation: 8% -> 0%) for complete audit fidelity
          if (t.slug === 'two-moka-stove') {
            modes.unshift({
              id: 'first_setdown_rotation',
              name: 'First-pot setdown rotation',
              category: 'placement',
              startFrame: null,
              frequency: 4,
              beforePct: 8.0,
              afterPct: 0.0,
              audited: true
            });
          }
          rows.push({
            benchId: b.id,
            benchName: b.name,
            slug: t.slug,
            title: t.title,
            fmCount: t.failureModes.length,
            modes,
            beforeFail,
            afterFail,
            delta
          });
        });
      });
      rows.sort((a, b) => a.delta - b.delta);
      return rows;
    }

    function buildSubTable(row) {
      const subRows = row.modes.map((m) => {
        const metaParts = [m.category];
        if (m.startFrame !== null && m.startFrame !== undefined) metaParts.push(`t* = f${m.startFrame}`);
        if (m.frequency) metaParts.push(`${m.frequency}/50 base eps`);

        let afterCell = '';
        let statusCell = '';
        if (m.afterPct !== null) {
          const d = +(m.afterPct - m.beforePct).toFixed(1);
          afterCell = `<td class="num" style="color:var(--at-dark);font-weight:700;">${m.afterPct.toFixed(1)}%</td>`;
          const wBefore = Math.min(100, Math.max(6, m.beforePct * 2.5));
          const wAfter = Math.min(100, m.afterPct * 2.5);
          const badge = m.afterPct === 0
            ? '<span class="badge success">ELIMINATED</span>'
            : `<span class="badge success">&minus;${Math.abs(d).toFixed(1)}</span>`;
          statusCell = `
            <td>
              <span class="fm-bar">
                <span class="fm-track"><span class="fm-fill-before" style="width:${wBefore}%;"></span><span class="fm-fill-after" style="width:${wAfter}%;"></span></span>
                ${badge}
              </span>
            </td>`;
        } else {
          afterCell = `<td class="num" style="color:var(--muted);">Task: ${row.afterFail.toFixed(1)}%</td>`;
          const taskDelta = row.delta < 0
            ? `<span class="badge success">Repaired &checkmark; (task &minus;${Math.abs(row.delta).toFixed(1)})</span>`
            : `<span class="mono-tag">Code-policy repaired &checkmark;</span>`;
          statusCell = `<td>${taskDelta}</td>`;
        }

        return `
          <tr>
            <td>
              <div style="font-weight:600;color:var(--ink);">${esc(m.name)}</div>
              <div class="fm-sub-meta">${esc(metaParts.join(' · '))}</div>
            </td>
            <td class="num">${m.beforePct.toFixed(1)}%</td>
            ${afterCell}
            ${statusCell}
          </tr>`;
      }).join('');

      return `
        <table class="fm-subtable">
          <thead>
            <tr>
              <th>Diagnosed Failure Mode</th>
              <th class="num">Before (%)</th>
              <th class="num">After (%)</th>
              <th>Reduction / Repair Status</th>
            </tr>
          </thead>
          <tbody>${subRows}</tbody>
        </table>`;
    }

    function updateExpandBtn(rows) {
      if (!expandAllBtn) return;
      if (currentView === 'audit') {
        expandAllBtn.style.display = 'none';
        return;
      }
      expandAllBtn.style.display = 'inline-flex';
      const allOpen = rows.length > 0 && rows.every((r) => expandedSlugs.has(r.slug));
      expandAllBtn.textContent = allOpen ? 'Collapse all' : 'Expand all';
    }

    function render(view) {
      currentView = view;
      tabs.forEach((b) => b.classList.toggle('active', b.dataset.fmview === view));

      if (view === 'audit') {
        eyebrow.textContent = 'Fine-Grained Mode Audit · 3 LIBERO-10 Tasks · 50 Trials / Task';
        title.innerHTML = 'Per-failure-mode incidence before vs. after repair';
        thead.innerHTML = `
          <tr>
            <th>Task</th>
            <th>Failure mode</th>
            <th class="num">Before (%) &darr;</th>
            <th class="num">After (%) &darr;</th>
            <th>Reduction</th>
          </tr>`;
        tbody.innerHTML = AUDIT_ROWS.map((r) => {
          const wPct = Math.max(6, Math.round((r.before / 22.0) * 100));
          const wAfter = Math.round((r.after / 22.0) * 100);
          const delta = +(r.after - r.before).toFixed(1);
          const badge = r.after === 0
            ? '<span class="badge success">ELIMINATED</span>'
            : `<span class="badge success">&minus;${Math.abs(delta).toFixed(1)}</span>`;
          return `
            <tr>
              ${r.task ? `<td class="task-group" rowspan="${r.groupLen}">${esc(r.task)}</td>` : ''}
              <td>${esc(r.mode)}</td>
              <td class="num">${r.before.toFixed(1)}</td>
              <td class="num b">${r.after.toFixed(1)}</td>
              <td><span class="fm-bar"><span class="fm-track"><span class="fm-fill-before" style="width:${wPct}%;"></span><span class="fm-fill-after" style="width:${wAfter}%;"></span></span>${badge}</span></td>
            </tr>`;
        }).join('');
        note.innerHTML = 'Nine of ten audited failure modes drop to <strong>0.0%</strong> after Agentic-Teacher post-training, confirming targeted elimination of diagnosed failure mechanisms.';
        updateExpandBtn([]);
        return;
      }

      const rows = collectTasks(view);
      const totalFms = rows.reduce((acc, r) => acc + r.fmCount, 0);
      const avgBefore = rows.reduce((acc, r) => acc + r.beforeFail, 0) / Math.max(1, rows.length);
      const avgAfter = rows.reduce((acc, r) => acc + r.afterFail, 0) / Math.max(1, rows.length);
      const avgDelta = +(avgAfter - avgBefore).toFixed(1);

      const labelMap = {
        all: `All 17 Base-Failing Simulation Tasks · ${totalFms} Repaired Failure Modes`,
        libero: `LIBERO-10 · 10 Tasks · ${totalFms} Repaired Failure Modes`,
        metaworld: `MetaWorld-10 · 4 Base-Failing Tasks · ${totalFms} Repaired Failure Modes`,
        robocasa: `RoboCasa · 3 Zero-Base Tasks · ${totalFms} Repaired Failure Modes`
      };
      eyebrow.textContent = labelMap[view] || labelMap.all;
      title.innerHTML = 'Failure rate before vs. after repair <span style="font-size:12.5px;font-weight:500;color:var(--muted);margin-left:6px;">(click any task to expand FMs)</span>';

      thead.innerHTML = `
        <tr>
          <th>Benchmark</th>
          <th>Task &amp; Diagnosed Failure Modes</th>
          <th class="num">Before (%) &darr;</th>
          <th class="num">After (%) &darr;</th>
          <th>Failure Reduction</th>
        </tr>`;

      const bodyHtml = rows.map((r) => {
        const isOpen = expandedSlugs.has(r.slug);
        const previewModes = r.modes.slice(0, 2).map((m) => m.name).join('; ') + (r.modes.length > 2 ? `; +${r.modes.length - 2} more` : '');
        const afterCls = r.delta <= 0 ? 'b' : 'drop';
        let badgeHtml = '';
        if (r.afterFail === 0) {
          badgeHtml = '<span class="badge success">ELIMINATED</span>';
        } else if (r.delta < 0) {
          badgeHtml = `<span class="badge success">&minus;${Math.abs(r.delta).toFixed(1)}</span>`;
        } else {
          badgeHtml = `<span class="badge fail">+${r.delta.toFixed(1)}</span>`;
        }
        return `
          <tr class="fm-task-row ${isOpen ? 'expanded' : ''}" data-slug="${esc(r.slug)}">
            <td><span class="fm-bench-pill ${r.benchId}">${esc(r.benchName)}</span></td>
            <td>
              <div style="font-weight: 600; color: var(--ink);"><span class="fm-chev">&#9656;</span>${esc(r.slug)}</div>
              <div class="fm-mode-list" style="padding-left:25px;"><span class="fm-mode-count">${r.fmCount} FM${r.fmCount > 1 ? 's' : ''}</span>${esc(previewModes)}</div>
            </td>
            <td class="num">${r.beforeFail.toFixed(1)}</td>
            <td class="num ${afterCls}">${r.afterFail.toFixed(1)}</td>
            <td>
              <span class="fm-bar">
                <span class="fm-track" title="Before: ${r.beforeFail.toFixed(1)}% · After: ${r.afterFail.toFixed(1)}%">
                  <span class="fm-fill-before" style="width:${Math.min(100, r.beforeFail)}%;"></span>
                  <span class="fm-fill-after" style="width:${Math.min(100, r.afterFail)}%;"></span>
                </span>
                ${badgeHtml}
              </span>
            </td>
          </tr>
          <tr class="fm-detail-row ${isOpen ? 'open' : ''}" data-detail-for="${esc(r.slug)}">
            <td colspan="5">${buildSubTable(r)}</td>
          </tr>`;
      }).join('');

      const avgRowHtml = `
        <tr class="avg-row">
          <td>Summary</td>
          <td>${rows.length} failing tasks &middot; ${totalFms} repaired failure modes</td>
          <td class="num">${avgBefore.toFixed(1)}</td>
          <td class="num">${avgAfter.toFixed(1)}</td>
          <td><span class="badge success">&minus;${Math.abs(avgDelta).toFixed(1)} avg</span></td>
        </tr>`;

      tbody.innerHTML = bodyHtml + avgRowHtml;

      tbody.querySelectorAll('.fm-task-row').forEach((tr) => {
        tr.addEventListener('click', () => {
          const slug = tr.dataset.slug;
          const det = tbody.querySelector(`.fm-detail-row[data-detail-for="${CSS.escape(slug)}"]`);
          if (expandedSlugs.has(slug)) {
            expandedSlugs.delete(slug);
            tr.classList.remove('expanded');
            if (det) det.classList.remove('open');
          } else {
            expandedSlugs.add(slug);
            tr.classList.add('expanded');
            if (det) det.classList.add('open');
          }
          updateExpandBtn(rows);
        });
      });

      updateExpandBtn(rows);

      if (view === 'metaworld') {
        note.innerHTML = 'All four base-failing MetaWorld-10 tasks drop from <strong>49.0% to 23.0%</strong> failure rate (<strong>&minus;26.0</strong>), reducing the 10-task average failure rate from 19.6% to <strong>9.4% (&minus;10.2)</strong>.';
      } else if (view === 'all') {
        note.innerHTML = '';
      } else if (view === 'libero') {
        note.innerHTML = 'Across all 10 LIBERO-10 tasks (31 repaired failure modes), failure rate drops from <strong>20.6% to 12.2% (&minus;8.4)</strong>, led by <code>two-moka-stove</code> (76.0% &rarr; 22.0%, <strong>&minus;54.0</strong>).';
      } else {
        note.innerHTML = 'All 3 RoboCasa tasks start at <strong>100.0%</strong> base failure (0% base &amp; RFT success); Agentic-Teacher cuts failure rate to <strong>70.0% (&minus;30.0)</strong> directly from failed rollouts.';
      }
    }

    if (expandAllBtn) {
      expandAllBtn.addEventListener('click', () => {
        const rows = collectTasks(currentView);
        const allOpen = rows.length > 0 && rows.every((r) => expandedSlugs.has(r.slug));
        if (allOpen) rows.forEach((r) => expandedSlugs.delete(r.slug));
        else rows.forEach((r) => expandedSlugs.add(r.slug));
        render(currentView);
      });
    }

    tabs.forEach((b) => b.addEventListener('click', () => render(b.dataset.fmview)));
    render('all');
  }

  /* ---------- 10. Redesigned Interactive Web-Native Analysis Charts & Rollout Videos ---------- */
  function buildInteractiveLineChart(host, opts) {
    const { series, xMax, yMax, xTicks, yTicks, xLabel, yLabel, xUnit, yUnit, callout } = opts;
    const W = 460, H = 248;
    const padL = 50, padR = 34, padT = 18, padB = 42;
    const cw = W - padL - padR;
    const ch = H - padT - padB;
    const xOf = (x) => padL + (cw * x) / xMax;
    const yOf = (y) => padT + ch * (1 - y / yMax);
    const uid = 'ag_' + Math.random().toString(36).slice(2, 8);

    let defs = '';
    series.forEach((s, idx) => {
      if (s.area) {
        defs += `
          <linearGradient id="${uid}_grad_${idx}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${s.color}" stop-opacity="0.26" />
            <stop offset="100%" stop-color="${s.color}" stop-opacity="0.02" />
          </linearGradient>`;
      }
    });

    let grid = `<rect x="${padL}" y="${padT}" width="${cw}" height="${ch}" rx="6" fill="#fcfbfd" />`;
    for (const yv of yTicks) {
      const yy = yOf(yv);
      grid += `<line x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}" stroke="${yv === 0 ? '#9da6b8' : '#ece8f4'}" stroke-width="${yv === 0 ? 1.2 : 1}" ${yv > 0 ? 'stroke-dasharray="3 3"' : ''} />`;
      grid += `<text x="${padL - 8}" y="${yy + 3.5}" text-anchor="end" font-family="Space Mono, monospace" font-size="10.2" fill="#7c778c">${yv}</text>`;
    }
    for (const xv of xTicks) {
      const xx = xOf(xv);
      grid += `<line x1="${xx}" y1="${yOf(0)}" x2="${xx}" y2="${yOf(0) + 4}" stroke="#9da6b8" stroke-width="1.2" />`;
      grid += `<text x="${xx}" y="${yOf(0) + 17}" text-anchor="middle" font-family="Space Mono, monospace" font-size="10.2" fill="#7c778c">${xv}</text>`;
    }

    let paths = '';
    series.forEach((s, idx) => {
      const d = s.points.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xOf(pt[0]).toFixed(1)},${yOf(pt[1]).toFixed(1)}`).join(' ');
      if (s.area) {
        const firstX = xOf(s.points[0][0]).toFixed(1);
        const lastX = xOf(s.points[s.points.length - 1][0]).toFixed(1);
        const baseY = yOf(0).toFixed(1);
        paths += `<path d="${d} L${lastX},${baseY} L${firstX},${baseY} Z" fill="url(#${uid}_grad_${idx})" />`;
      }
      paths += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.dash ? 2.1 : 2.8}" stroke-linecap="round" stroke-linejoin="round" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''} />`;
      const last = s.points[s.points.length - 1];
      if (s.endLabel !== undefined) {
        const lx = xOf(last[0]);
        const ly = yOf(last[1]);
        paths += `<circle cx="${lx}" cy="${ly}" r="4.2" fill="${s.color}" stroke="#ffffff" stroke-width="1.6" />`;
        paths += `<rect x="${lx - 38}" y="${ly + (s.endDy || -18) - 11}" width="36" height="16" rx="5" fill="#ffffff" opacity="0.88" />`;
        paths += `<text x="${lx - 5}" y="${ly + (s.endDy || -18)}" text-anchor="end" font-family="Space Grotesk, sans-serif" font-size="11.8" font-weight="700" fill="${s.color}">${s.endLabel}</text>`;
      }
    });

    let calloutSvg = '';
    if (callout) {
      const cx = xOf(callout.x);
      const cy = yOf(callout.y);
      calloutSvg = `
        <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${yOf(0)}" stroke="${callout.color}" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.75" />
        <circle cx="${cx}" cy="${cy}" r="4.5" fill="${callout.color}" stroke="#ffffff" stroke-width="1.8" />
        <rect x="${cx + 7}" y="${cy - 4}" width="${callout.w || 108}" height="20" rx="6" fill="#ffffff" stroke="${callout.color}" stroke-width="1" opacity="0.95" />
        <text x="${cx + 13}" y="${cy + 9.5}" font-family="Space Mono, monospace" font-size="9.5" font-weight="700" fill="${callout.color}">${callout.text}</text>`;
    }

    host.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" class="line-svg">
        <defs>${defs}</defs>
        ${grid}
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${yOf(0)}" stroke="#9da6b8" stroke-width="1.2" />
        ${paths}
        ${calloutSvg}
        <line class="hover-guide" x1="0" y1="${padT}" x2="0" y2="${yOf(0)}" stroke="#7D63A8" stroke-width="1.2" stroke-dasharray="3 3" opacity="0" />
        <g class="hover-dots"></g>
        <rect class="hover-capture" x="${padL}" y="${padT}" width="${cw}" height="${ch}" fill="transparent" />
        <text x="${padL + cw / 2}" y="${H - 5}" text-anchor="middle" font-family="Inter, sans-serif" font-size="11.2" font-weight="600" fill="#474454">${xLabel}</text>
        <text x="14" y="${padT + ch / 2}" text-anchor="middle" transform="rotate(-90 14 ${padT + ch / 2})" font-family="Inter, sans-serif" font-size="11.2" font-weight="600" fill="#474454">${yLabel}</text>
      </svg>
      <div class="svg-tooltip"></div>`;

    const svg = host.querySelector('svg');
    const capture = host.querySelector('.hover-capture');
    const guide = host.querySelector('.hover-guide');
    const dotsLayer = host.querySelector('.hover-dots');
    const tip = host.querySelector('.svg-tooltip');

    function sampleAt(pts, targetX) {
      if (targetX <= pts[0][0]) return pts[0][1];
      if (targetX >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
      let lo = 0, hi = pts.length - 1;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (pts[mid][0] <= targetX) lo = mid;
        else hi = mid;
      }
      const [x0, y0] = pts[lo];
      const [x1, y1] = pts[hi];
      if (x1 === x0) return y1;
      return y0 + ((targetX - x0) / (x1 - x0)) * (y1 - y0);
    }

    capture.addEventListener('mousemove', (e) => {
      const rect = svg.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / rect.width) * W;
      const clampedX = Math.max(padL, Math.min(W - padR, sx));
      const dataX = ((clampedX - padL) / cw) * xMax;

      guide.setAttribute('x1', clampedX);
      guide.setAttribute('x2', clampedX);
      guide.setAttribute('opacity', '0.88');

      let dotsHtml = '';
      const lines = [`<strong>${Math.round(dataX)} ${xUnit}</strong>`];
      series.forEach((s) => {
        const yv = sampleAt(s.points, dataX);
        const cy = yOf(yv);
        dotsHtml += `<circle cx="${clampedX}" cy="${cy}" r="4.5" fill="${s.color}" stroke="#ffffff" stroke-width="1.8" />`;
        lines.push(`${s.name}: <strong>${yv.toFixed(yUnit === '%' ? 1 : 0)}${yUnit}</strong>`);
      });
      dotsLayer.innerHTML = dotsHtml;

      const hostRect = host.getBoundingClientRect();
      tip.innerHTML = lines.join('<br/>');
      tip.style.left = Math.min(hostRect.width - 70, Math.max(70, e.clientX - hostRect.left)) + 'px';
      tip.style.top = Math.max(36, e.clientY - hostRect.top) + 'px';
      tip.classList.add('show');
    });

    capture.addEventListener('mouseleave', () => {
      guide.setAttribute('opacity', '0');
      dotsLayer.innerHTML = '';
      tip.classList.remove('show');
    });
  }

  function initAnalysisCharts() {
    if (!window.AGENTIC_CURVES) return;
    const { fig6, fig7 } = window.AGENTIC_CURVES;

    // Collection Efficiency Card
    const f6Host = document.getElementById('fig6ChartBox');
    const f6Title = document.getElementById('fig6Title');
    const f6Kpis = document.getElementById('fig6Kpis');
    const f6Legend = document.getElementById('fig6Legend');
    const f6Cap = document.getElementById('fig6Caption');
    const f6Tabs = Array.from(document.querySelectorAll('#fig6Tabs .seg-btn'));

    function renderFig6(panel) {
      f6Tabs.forEach((b) => b.classList.toggle('active', b.dataset.panel === panel));
      if (panel === 'a') {
        f6Title.textContent = 'Sample efficiency vs. PPO (RoboCasa avg.)';
        if (f6Kpis) {
          f6Kpis.innerHTML = `
            <div class="analysis-kpi-pill accent"><span class="ak-val">139</span><span class="ak-lbl">Agentic-Teacher avg. successes</span></div>
            <div class="analysis-kpi-pill"><span class="ak-val">0</span><span class="ak-lbl">PPO successes (400 attempts)</span></div>`;
        }
        f6Legend.innerHTML = `
          <span class="legend-item"><span class="legend-swatch" style="background: #7D63A8;"></span>Agentic-Teacher (139)</span>
          <span class="legend-item"><span class="legend-swatch dashed" style="color: #5D7FB8;"></span>PPO (0)</span>`;
        f6Cap.innerHTML = 'Within 400 attempts per task, Agentic-Teacher produces an average of <strong>139 successful trajectories</strong> across the RoboCasa collection tasks, whereas PPO produces <strong>0</strong>.';
        buildInteractiveLineChart(f6Host, {
          xMax: 400, yMax: 200,
          xTicks: [0, 100, 200, 300, 400],
          yTicks: [0, 50, 100, 150, 200],
          xLabel: 'Attempts', yLabel: 'Success samples',
          xUnit: 'attempts', yUnit: ' samples',
          series: [
            { name: 'Agentic-Teacher', color: '#7D63A8', area: true, points: fig6.agentic_teacher_avg, endLabel: '139', endDy: -10 },
            { name: 'PPO', color: '#5D7FB8', dash: '6 4', points: fig6.ppo_avg, endLabel: '0', endDy: -10 }
          ]
        });
      } else {
        f6Title.textContent = 'Repair efficiency by individual task';
        if (f6Kpis) {
          f6Kpis.innerHTML = `
            <div class="analysis-kpi-pill accent"><span class="ak-val">336</span><span class="ak-lbl">OpenMiddleDrawer</span></div>
            <div class="analysis-kpi-pill"><span class="ak-val">178</span><span class="ak-lbl">ClearCuttingBoard</span></div>
            <div class="analysis-kpi-pill"><span class="ak-val">100</span><span class="ak-lbl">VeggieDipPrep</span></div>`;
        }
        f6Legend.innerHTML = `
          <span class="legend-item"><span class="legend-swatch" style="background: #7D63A8;"></span>OpenMiddleDrawer (336)</span>
          <span class="legend-item"><span class="legend-swatch" style="background: #5D7FB8;"></span>ClearCuttingBoard (178)</span>
          <span class="legend-item"><span class="legend-swatch" style="background: #589474;"></span>VeggieDipPrep (100)</span>`;
        f6Cap.innerHTML = 'Cumulative successful trajectories across 400 attempts: <code>OpenMiddleDrawer</code> yields <strong>336</strong>, <code>ClearCuttingBoard</code> yields <strong>178</strong>, and <code>VeggieDipPrep</code> yields <strong>100</strong>.';
        buildInteractiveLineChart(f6Host, {
          xMax: 400, yMax: 400,
          xTicks: [0, 100, 200, 300, 400],
          yTicks: [0, 100, 200, 300, 400],
          xLabel: 'Attempts', yLabel: 'Success samples',
          xUnit: 'attempts', yUnit: ' samples',
          series: [
            { name: 'OpenMiddleDrawer', color: '#7D63A8', area: true, points: fig6.OpenMiddleDrawer, endLabel: '336', endDy: -10 },
            { name: 'ClearCuttingBoard', color: '#5D7FB8', points: fig6.ClearCuttingBoard, endLabel: '178', endDy: -10 },
            { name: 'VeggieDipPrep', color: '#589474', points: fig6.VeggieDipPrep, endLabel: '100', endDy: 16 }
          ]
        });
      }
    }

    f6Tabs.forEach((b) => b.addEventListener('click', () => renderFig6(b.dataset.panel)));
    renderFig6('a');

    // Role of References Card + Clickable Repaired Trajectory Player
    const f7Host = document.getElementById('fig7ChartBox');
    const f7Title = document.getElementById('fig7Title');
    const f7Kpis = document.getElementById('fig7Kpis');
    const f7VidBox = document.getElementById('fig7VideoBox');
    const f7Vid = document.getElementById('fig7Video');
    const f7VidBadge = document.getElementById('fig7VideoBadge');
    const f7VidBar = document.getElementById('fig7VideoBar');
    const f7PhotoCap = document.getElementById('fig7PhotoCap');
    const f7Cap = document.getElementById('fig7Caption');
    const f7Tabs = Array.from(document.querySelectorAll('#fig7Tabs .seg-btn'));

    function syncF7VidUI() {
      if (!f7Vid || !f7VidBox) return;
      const isPlaying = !f7Vid.paused && !f7Vid.ended;
      f7VidBox.classList.toggle('playing', isPlaying);
      if (f7VidBadge) f7VidBadge.textContent = isPlaying ? 'Playing · click to pause' : 'Click to play';
    }

    if (f7VidBox && f7Vid) {
      f7VidBox.addEventListener('click', () => {
        if (f7Vid.paused) f7Vid.play().catch(() => {});
        else f7Vid.pause();
        syncF7VidUI();
      });
      f7Vid.addEventListener('play', syncF7VidUI);
      f7Vid.addEventListener('pause', syncF7VidUI);
      f7Vid.addEventListener('timeupdate', () => {
        if (f7VidBar && f7Vid.duration) {
          f7VidBar.style.width = `${((f7Vid.currentTime / f7Vid.duration) * 100).toFixed(1)}%`;
        }
      });
    }

    function renderFig7(panel) {
      f7Tabs.forEach((b) => b.classList.toggle('active', b.dataset.panel === panel));
      if (panel === 'a') {
        f7Title.textContent = 'Open middle drawer (LIBERO-Goal)';
        if (f7Kpis) {
          f7Kpis.innerHTML = `
            <div class="analysis-kpi-pill accent"><span class="ak-val">100% @ 49 min</span><span class="ak-lbl">With reference</span></div>
            <div class="analysis-kpi-pill"><span class="ak-val">40.0% @ 240 min</span><span class="ak-lbl">Without reference</span></div>`;
        }
        if (f7Vid) {
          const src = 'assets/videos/demo/ref_open_middle_drawer.mp4';
          if (f7Vid.getAttribute('src') !== src) {
            f7Vid.pause();
            f7Vid.src = src;
            f7Vid.load();
          }
          if (f7VidBar) f7VidBar.style.width = '0%';
          syncF7VidUI();
        }
        if (f7PhotoCap) f7PhotoCap.textContent = 'Open middle drawer · Repaired trajectory';
        f7Cap.innerHTML = 'On LIBERO-Goal middle-drawer opening, successful references guide handle location and motion strategy, reaching <strong>100% coverage in ~49 min</strong> versus <strong>40.0%</strong> at 240 min without references. Click the video to watch the repaired trajectory.';
        buildInteractiveLineChart(f7Host, {
          xMax: 240, yMax: 108,
          xTicks: [0, 60, 120, 180, 240],
          yTicks: [0, 25, 50, 75, 100],
          xLabel: 'Repair time (min)', yLabel: 'Coverage (%)',
          xUnit: 'min', yUnit: '%',
          callout: { x: 49, y: 100, color: '#7D63A8', text: '100% in ~49 min', w: 102 },
          series: [
            { name: 'With reference', color: '#7D63A8', area: true, points: fig7.drawer_with_ref, endLabel: '100%', endDy: 16 },
            { name: 'Without reference', color: '#5D7FB8', dash: '6 4', points: fig7.drawer_no_ref, endLabel: '40%', endDy: -10 }
          ]
        });
      } else {
        f7Title.textContent = 'Pick and place (LIBERO-Object)';
        if (f7Kpis) {
          f7Kpis.innerHTML = `
            <div class="analysis-kpi-pill accent"><span class="ak-val">84.8%</span><span class="ak-lbl">With reference (360 min)</span></div>
            <div class="analysis-kpi-pill"><span class="ak-val">82.6%</span><span class="ak-lbl">Without reference (360 min)</span></div>`;
        }
        if (f7Vid) {
          const src = 'assets/videos/demo/ref_pick_and_place.mp4';
          if (f7Vid.getAttribute('src') !== src) {
            f7Vid.pause();
            f7Vid.src = src;
            f7Vid.load();
          }
          if (f7VidBar) f7VidBar.style.width = '0%';
          syncF7VidUI();
        }
        if (f7PhotoCap) f7PhotoCap.textContent = 'Pick and place · Repaired trajectory';
        f7Cap.innerHTML = 'On LIBERO-Object pick-and-place, Agentic-Teacher autonomously reaches <strong>82.6%</strong> repair coverage even without references—closely matching the <strong>84.8%</strong> with-reference trajectory. Click the video to watch the repaired rollout.';
        buildInteractiveLineChart(f7Host, {
          xMax: 360, yMax: 108,
          xTicks: [0, 90, 180, 270, 360],
          yTicks: [0, 25, 50, 75, 100],
          xLabel: 'Repair time (min)', yLabel: 'Coverage (%)',
          xUnit: 'min', yUnit: '%',
          series: [
            { name: 'With reference', color: '#7D63A8', area: true, points: fig7.pick_with_ref, endLabel: '84.8%', endDy: -10 },
            { name: 'Without reference', color: '#5D7FB8', dash: '6 4', points: fig7.pick_no_ref, endLabel: '82.6%', endDy: 16 }
          ]
        });
      }
    }

    f7Tabs.forEach((b) => b.addEventListener('click', () => renderFig7(b.dataset.panel)));
    renderFig7('a');
  }

  /* ---------- 11. BibTeX Copy & Figure Lightbox ---------- */
  function initUtilities() {
    const copyBtn = document.getElementById('copyBibBtn');
    const bibCode = document.getElementById('bibtexCode');
    if (copyBtn && bibCode) {
      copyBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(bibCode.textContent.trim()).then(() => {
          copyBtn.textContent = 'Copied!';
          copyBtn.classList.add('copied');
          setTimeout(() => {
            copyBtn.textContent = 'Copy';
            copyBtn.classList.remove('copied');
          }, 1800);
        });
      });
    }

    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightboxImg');
    document.querySelectorAll('img.zoomable').forEach((img) => {
      img.addEventListener('click', () => {
        lightboxImg.src = img.src;
        lightboxImg.alt = img.alt;
        lightbox.classList.add('open');
      });
    });
    if (lightbox) {
      lightbox.addEventListener('click', () => lightbox.classList.remove('open'));
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') lightbox.classList.remove('open');
      });
    }
  }

  /* ---------- Bootstrap ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    initAllAutoVideos();
    initNavigation();
    initHeroCarousel();
    initAtAGlance();
    initMethodSection();
    initRealWorldShowcase();
    initAblationStepper();
    initFigure3Web();
    initBenchmarkChart();
    initPerTaskChart();
    initFmReductionTable();
    initAnalysisCharts();
    initUtilities();
  });
})();
