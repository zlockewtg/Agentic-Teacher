/* ==========================================================================
   Agentic-Teacher Interactive Scripts
   Pure vanilla JS + inline SVGs (zero external chart/UI dependencies)
   All experimental numbers and curve vertices come verbatim from paper_source
   ========================================================================== */

(function () {
  'use strict';

  /* ---------- Shared Helpers: Human-Readable Task Names & Clean Descriptions ---------- */
  const TASK_DISPLAY_NAMES = {
    'soup-tomato': 'Soup & tomato sauce in basket',
    'cheese-butter': 'Cream cheese & butter in basket',
    'stove-moka': 'Turn on stove & place moka pot',
    'bowl-drawer': 'Black bowl in bottom drawer',
    'mugs-plates': 'Two mugs on left & right plates',
    'book-caddy': 'Book in back caddy',
    'mug-pudding': 'White mug & chocolate pudding',
    'soup-cheese': 'Soup & cream cheese in basket',
    'two-moka-stove': 'Two moka pots on stove',
    'mug-microwave': 'Mug in microwave & close',
    'reach-v3': 'Reach',
    'push-v3': 'Push',
    'pick-place-v3': 'Pick and place',
    'door-open-v3': 'Door open',
    'drawer-open-v3': 'Drawer open',
    'drawer-close-v3': 'Drawer close',
    'button-press-topdown-v3': 'Button press',
    'peg-insert-side-v3': 'Peg insert side',
    'window-open-v3': 'Window open',
    'window-close-v3': 'Window close',
    'CloseToasterOvenDoor': 'Close toaster oven door',
    'VeggieDipPrep': 'Veggie dip prep',
    'ClearCuttingBoard': 'Clear cutting board',
    'OpenMiddleDrawer': 'Open middle drawer'
  };

  function prettyTaskName(slug) {
    return TASK_DISPLAY_NAMES[slug] || String(slug || '').replace(/[-_]+/g, ' ');
  }

  function cleanMechanism(text) {
    let s = String(text || '').trim();
    if (!s) return '';
    // Remove internal frame/timestep annotations such as "from f=0", "at f975", "at f=1200", "(f=175)"
    s = s
      .replace(/\s*\(\s*f\s*=?\s*\d+\s*\)/gi, '')
      .replace(/\s*\b(?:from|at|after|before|around|near)\s+f\s*=?\s*\d+\b/gi, '')
      .replace(/\s*,\s*f\s*=?\s*\d+\b/gi, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+([.,;:])/g, '$1')
      .trim();
    if (!s) return '';
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function observeVisibility(el, onChange) {
    if (!el || typeof IntersectionObserver !== 'function') {
      onChange(true);
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => onChange(entry.isIntersecting));
    }, { threshold: 0.15 });
    io.observe(el);
  }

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

  /* ---------- 1. Sticky Frosted Topbar & Scrollspy ---------- */
  function initNavigation() {
    const topbar = document.getElementById('topbar');
    const navLinks = Array.from(document.querySelectorAll('#navLinks a'));
    const sections = navLinks
      .map((a) => document.querySelector(a.getAttribute('href')))
      .filter(Boolean);

    function onScroll() {
      const y = window.scrollY;
      if (topbar) topbar.classList.toggle('scrolled', y > 40);

      let currentId = sections[0] ? sections[0].id : '';
      for (const sec of sections) {
        if (sec.offsetTop - 220 <= y) {
          currentId = sec.id;
        }
      }
      navLinks.forEach((a) => {
        a.classList.toggle('active', a.getAttribute('href') === '#' + currentId);
      });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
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
          ? `<span>Waiting for intervention state t*</span>`
          : `<span>Repair starts from initialization</span>`;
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

  /* ---------- 3. Repair Cases: Simulation 3-Column Comparison Showcase ---------- */
  function initAtAGlance() {
    const catalog = window.AGENTIC_FM_CATALOG;

    const ICON_PAUSE = '<rect x="2" y="1.5" width="2.8" height="9" rx="0.8"/><rect x="7.2" y="1.5" width="2.8" height="9" rx="0.8"/>';
    const ICON_PLAY = '<path d="M3 1.8L10.5 6L3 10.2V1.8Z"/>';

    const stageCard = document.getElementById('glanceStageCard');
    const simStage = document.getElementById('glanceSimStage');
    const rwStage = document.getElementById('glanceRwStage');
    const tabs = Array.from(document.querySelectorAll('#glanceBenchTabs .tab-pill'));
    const taskSelect = document.getElementById('glanceTaskSelect');
    const fmSelect = document.getElementById('glanceFmSelect');
    const gTaskPrompt = document.getElementById('gTaskPrompt');
    const gTaskSr = document.getElementById('gTaskSr');
    const gTaskSrSub = document.getElementById('gTaskSrSub');
    const gTaskSrDelta = document.getElementById('gTaskSrDelta');

    const SIM_TASK_PROMPTS = {
      'soup-tomato': 'Put both the alphabet soup and the tomato sauce in the basket.',
      'cheese-butter': 'Put both the cream cheese box and the butter in the basket.',
      'stove-moka': 'Turn on the stove and put the moka pot on it.',
      'bowl-drawer': 'Put the black bowl in the bottom drawer of the cabinet and close it.',
      'mugs-plates': 'Put the white mug on the left plate and put the yellow and white mug on the right plate.',
      'book-caddy': 'Pick up the book and place it in the back compartment of the caddy.',
      'mug-pudding': 'Put the white mug on the plate and put the chocolate pudding to the right of the plate.',
      'soup-cheese': 'Put both the alphabet soup and the cream cheese box in the basket.',
      'two-moka-stove': 'Put both moka pots on the stove.',
      'mug-microwave': 'Put the yellow and white mug in the microwave and close it.',
      'reach-v3': 'Reach a goal position.',
      'push-v3': 'Push the puck to a goal.',
      'pick-place-v3': 'Pick and place a puck to a goal.',
      'peg-insert-side-v3': 'Insert a peg sideways.',
      'CloseToasterOvenDoor': 'Close the toaster oven door.',
      'VeggieDipPrep': 'Place the two vegetables and the dipping bowl onto the tray.',
      'ClearCuttingBoard': 'Clear the non-vegetable object off the cutting board and place the vegetables onto it.'
    };

    const failFrame = document.getElementById('gFailFrame');
    const repFrame = document.getElementById('gRepFrame');
    const vlaFrame = document.getElementById('gVlaFrame');
    const failVid = document.getElementById('gFailVideo');
    const repVid = document.getElementById('gRepVideo');
    const vlaVid = document.getElementById('gVlaVideo');
    const repStagePill = document.getElementById('gRepStagePill');

    const playBtn = document.getElementById('gPlayBtn');
    const playIcon = document.getElementById('gPlayIcon');
    const scrubber = document.getElementById('gScrubber');
    const splitTick = document.getElementById('gSplitTick');
    const causalTick = document.getElementById('gCausalTick');
    const gIntCard = document.getElementById('gIntCard');
    const gCauCard = document.getElementById('gCauCard');
    const gIntImg = document.getElementById('gIntImg');
    const gCauImg = document.getElementById('gCauImg');
    const clockEl = document.getElementById('gClock');
    const speedBtns = Array.from(document.querySelectorAll('#gSpeedGroup .speed-btn'));

    if (!tabs.length || !catalog) return;

    const benchMap = {};
    catalog.benchmarks.forEach((b) => { benchMap[b.id] = b; });

    let activeDomain = 'libero';
    let activeTaskSlug = 'two-moka-stove';
    let activeFmIdx = 0;
    let glanceInView = true;
    let simPlaying = true;
    let simUserPaused = false;
    let simRate = 2;
    let simStartFrame = 0;
    let simCausalFrame = 0;
    let simFailSteps = 520;
    let simAllDoneSince = 0;

    function escHtml(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function fmTitle(fm) {
      return fm.displayName || fm.label || fm.id;
    }

    function safeDur(v, fallback) {
      return (v && Number.isFinite(v.duration) && v.duration > 0.05) ? v.duration : fallback;
    }

    function simPairs() {
      return [
        [failVid, failFrame],
        [repVid, repFrame],
        [vlaVid, vlaFrame]
      ].filter(([v]) => Boolean(v));
    }

    function simVids() {
      return simPairs().map(([v]) => v);
    }

    function isVidFinished(v) {
      if (!v) return false;
      const vd = v.duration;
      return Boolean(v.ended || (Number.isFinite(vd) && vd > 0.12 && v.currentTime >= vd - 0.05));
    }

    function getSimTotalDur() {
      return Math.max(
        safeDur(failVid, 12.0),
        safeDur(repVid, 12.0),
        safeDur(vlaVid, 12.0)
      );
    }

    function getSimHandoffSec() {
      if (!simStartFrame || !simFailSteps || simFailSteps <= 0) return 0;
      const durF = safeDur(failVid, 12.0);
      return Math.max(0, Math.min(durF, (simStartFrame / simFailSteps) * durF));
    }

    function getSimCausalSec() {
      if (!simFailSteps || simFailSteps <= 0) return 0;
      const durF = safeDur(failVid, 12.0);
      const cf = simCausalFrame > simStartFrame
        ? simCausalFrame
        : Math.min(simFailSteps, simStartFrame + Math.max(12, Math.round(simFailSteps * 0.06)));
      return Math.max(0, Math.min(durF * 0.96, (cf / simFailSteps) * durF));
    }

    function applySimRate(r) {
      simRate = r;
      simVids().forEach((v) => { v.playbackRate = r; });
    }

    function updateSimPlayIcon() {
      if (playIcon) playIcon.innerHTML = simPlaying ? ICON_PAUSE : ICON_PLAY;
    }

    function seekSimAll(tSec, shouldPlay) {
      const durTot = getSimTotalDur();
      const t = Math.max(0, Math.min(durTot - 0.02, tSec));
      simAllDoneSince = 0;
      applySimRate(simRate);
      simPairs().forEach(([v, frame]) => {
        const vd = safeDur(v, 12.0);
        const target = Math.min(Math.max(0, vd - 0.04), t);
        if (v.readyState >= 1 || target > 0) v.currentTime = target;
        const done = t >= vd - 0.05;
        if (frame) frame.classList.toggle('vid-finished', done);
        if (shouldPlay && !done) v.play().catch(() => {});
        else v.pause();
      });
      simPlaying = Boolean(shouldPlay);
      updateSimPlayIcon();
      syncSimUI();
    }

    function pauseSimAll() {
      simPlaying = false;
      simAllDoneSince = 0;
      simVids().forEach((v) => v.pause());
      updateSimPlayIcon();
    }

    function resumeSimAll() {
      const cur = Math.max(...simVids().map((v) => (Number.isFinite(v.currentTime) ? v.currentTime : 0)));
      const durTot = getSimTotalDur();
      seekSimAll(cur >= durTot - 0.08 ? 0 : cur, true);
    }

    function syncSimUI() {
      const durTot = getSimTotalDur();
      const handoff = getSimHandoffSec();
      const causalSec = getSimCausalSec();
      const splitPct = durTot > 0 ? Math.max(0, Math.min(100, (handoff / durTot) * 100)) : 0;
      const causalPct = durTot > 0 ? Math.max(0, Math.min(100, (causalSec / durTot) * 100)) : 0;
      if (splitTick) {
        splitTick.style.display = handoff > 0.05 ? 'block' : 'none';
        splitTick.style.left = `${splitPct.toFixed(1)}%`;
      }
      if (causalTick) {
        causalTick.style.display = causalSec > 0.05 ? 'block' : 'none';
        causalTick.style.left = `${causalPct.toFixed(1)}%`;
      }

      const activeTimes = simVids().map((v) => {
        const vd = safeDur(v, 12.0);
        const ct = Number.isFinite(v.currentTime) ? v.currentTime : 0;
        return Math.min(vd, ct);
      });
      const curT = activeTimes.length ? Math.max(...activeTimes) : 0;

      if (gIntCard) gIntCard.classList.toggle('on', curT >= Math.max(0, handoff - 0.15) && curT < causalSec);
      if (gCauCard) gCauCard.classList.toggle('on', curT >= causalSec);

      if (scrubber) scrubber.value = (durTot > 0 ? Math.max(0, Math.min(100, (curT / durTot) * 100)) : 0).toFixed(1);
      if (clockEl) clockEl.textContent = `${curT.toFixed(1)}s / ${durTot.toFixed(1)}s`;

      // Dim any video column that has finished and reveal its ✓ / ✕ badge
      simPairs().forEach(([v, frame]) => {
        if (frame) frame.classList.toggle('vid-finished', isVidFinished(v));
      });

      if (repStagePill) {
        const repT = (repVid && Number.isFinite(repVid.currentTime)) ? repVid.currentTime : curT;
        if (simStartFrame <= 0) {
          repStagePill.style.display = 'none';
        } else {
          repStagePill.style.display = '';
          if (repT < handoff) {
            repStagePill.textContent = 'Base VLA rollout';
            repStagePill.classList.remove('code-active');
          } else {
            repStagePill.textContent = 'Code-policy takeover';
            repStagePill.classList.add('code-active');
          }
        }
      }

      // Hold the completed state briefly (~950ms) so readers see all ✓ / ✕ icons, then loop cleanly to 0
      const allEnded = simVids().every(isVidFinished);
      if (simPlaying && allEnded) {
        const now = performance.now();
        if (!simAllDoneSince) simAllDoneSince = now;
        else if (now - simAllDoneSince >= 950) {
          seekSimAll(0, true);
        }
      } else {
        simAllDoneSince = 0;
      }
    }

    simVids().forEach((v) => {
      v.addEventListener('loadedmetadata', () => {
        v.playbackRate = simRate;
        if (simPlaying && glanceInView) {
          v.play().catch(() => {});
        }
        syncSimUI();
      });
    });

    if (playBtn) {
      playBtn.addEventListener('click', () => {
        if (simPlaying) {
          simUserPaused = true;
          pauseSimAll();
        } else {
          simUserPaused = false;
          resumeSimAll();
        }
      });
    }

    if (scrubber) {
      scrubber.addEventListener('input', () => {
        const pct = Math.max(0, Math.min(1, parseFloat(scrubber.value) / 100));
        seekSimAll(pct * getSimTotalDur(), simPlaying);
      });
    }

    if (speedBtns.length) {
      speedBtns.forEach((b) => {
        b.addEventListener('click', () => {
          speedBtns.forEach((x) => x.classList.toggle('active', x === b));
          applySimRate(parseFloat(b.dataset.rate) || 2);
        });
      });
    }

    if (gIntCard) {
      gIntCard.addEventListener('click', () => {
        simUserPaused = true;
        seekSimAll(getSimHandoffSec(), false);
      });
    }
    if (gCauCard) {
      gCauCard.addEventListener('click', () => {
        simUserPaused = true;
        seekSimAll(getSimCausalSec(), false);
      });
    }

    function renderSimTriple() {
      const bench = benchMap[activeDomain];
      if (!bench) return;
      const task = bench.tasks.find((t) => t.slug === activeTaskSlug) || bench.tasks[0];
      if (!task) return;
      activeTaskSlug = task.slug;
      const fm = task.failureModes[activeFmIdx] || task.failureModes[0];
      if (!fm) return;

      const fullRepSrcRaw = fm.fullRepairVideo || fm.repairVideo;
      const fullRepSrc = fullRepSrcRaw && !fullRepSrcRaw.includes('?') ? `${fullRepSrcRaw}?v=65` : fullRepSrcRaw;
      const vlaSuccSrc = fm.vlaSuccessVideo || task.vlaSuccessVideo || fullRepSrc;

      if (failVid && failVid.getAttribute('src') !== fm.failVideo) {
        failVid.src = fm.failVideo;
        failVid.load();
      }
      if (repVid && repVid.getAttribute('src') !== fullRepSrc) {
        repVid.src = fullRepSrc;
        repVid.load();
      }
      if (vlaVid && vlaVid.getAttribute('src') !== vlaSuccSrc) {
        vlaVid.src = vlaSuccSrc;
        vlaVid.load();
      }

      if (gIntImg && fm.interventionImg) gIntImg.src = fm.interventionImg;
      if (gCauImg && fm.causalImg) gCauImg.src = fm.causalImg;

      const promptText = SIM_TASK_PROMPTS[task.slug] || task.title || prettyTaskName(task.slug);
      if (gTaskPrompt) {
        gTaskPrompt.textContent = promptText;
        gTaskPrompt.title = promptText;
      }
      if (gTaskSr && Number.isFinite(Number(task.oursSr))) {
        const bSr = Number(task.baseSr) || 0;
        const oSr = Number(task.oursSr) || 0;
        const dSr = +(oSr - bSr).toFixed(1);
        gTaskSr.textContent = `${oSr.toFixed(1)}%`;
        if (gTaskSrSub) gTaskSrSub.textContent = `from ${bSr.toFixed(1)}%`;
        if (gTaskSrDelta) {
          gTaskSrDelta.textContent = `${dSr >= 0 ? '+' : '−'}${Math.abs(dSr).toFixed(1)}%`;
          gTaskSrDelta.className = `glance-sr-delta ${dSr >= 0 ? 'pos' : 'neg'}`;
        }
      }

      simStartFrame = Number(fm.startFrame) || 0;
      simCausalFrame = (fm.causalFrame !== null && fm.causalFrame !== undefined) ? Number(fm.causalFrame) : 0;
      simFailSteps = Number(fm.failSteps) || 520;
      simUserPaused = false;
      seekSimAll(0, glanceInView);
    }

    function populateFmOptions(task, preferredFmId) {
      fmSelect.innerHTML = task.failureModes.map((fm, idx) => {
        const nm = fmTitle(fm);
        const shortLbl = nm.length > 68 ? nm.slice(0, 67) + '…' : nm;
        return `<option value="${idx}">${escHtml(shortLbl)}</option>`;
      }).join('');
      let idx = 0;
      if (preferredFmId) {
        const found = task.failureModes.findIndex((f) => f.id === preferredFmId);
        if (found >= 0) idx = found;
      }
      activeFmIdx = idx;
      fmSelect.value = String(idx);
    }

    function selectDomain(key) {
      activeDomain = key;
      tabs.forEach((b) => b.classList.toggle('active', b.dataset.domain === key));

      if (key === 'realworld') {
        pauseSimAll();
        if (simStage) simStage.style.display = 'none';
        if (rwStage) rwStage.style.display = 'block';
        if (typeof window.__setGlanceRwActive === 'function') {
          window.__setGlanceRwActive(true, glanceInView, true);
        }
        return;
      }

      if (typeof window.__setGlanceRwActive === 'function') {
        window.__setGlanceRwActive(false, false, false);
      }
      if (rwStage) rwStage.style.display = 'none';
      if (simStage) simStage.style.display = 'block';

      const bench = benchMap[key];
      if (!bench) return;
      taskSelect.innerHTML = bench.tasks.map((t) =>
        `<option value="${escHtml(t.slug)}">${escHtml(prettyTaskName(t.slug))}</option>`
      ).join('');
      const defTask = bench.tasks.find((t) => t.slug === bench.defaultTask) || bench.tasks[0];
      activeTaskSlug = defTask.slug;
      taskSelect.value = activeTaskSlug;
      const prefFm = (key === 'libero' && activeTaskSlug === 'two-moka-stove') ? 'open_alignment_lost' : null;
      populateFmOptions(defTask, prefFm);
      renderSimTriple();
    }

    tabs.forEach((b) => b.addEventListener('click', () => selectDomain(b.dataset.domain)));

    taskSelect.addEventListener('change', () => {
      const bench = benchMap[activeDomain];
      if (!bench) return;
      activeTaskSlug = taskSelect.value;
      const task = bench.tasks.find((t) => t.slug === activeTaskSlug) || bench.tasks[0];
      const prefFm = (activeDomain === 'libero' && task.slug === 'two-moka-stove') ? 'open_alignment_lost' : null;
      populateFmOptions(task, prefFm);
      renderSimTriple();
    });

    fmSelect.addEventListener('change', () => {
      activeFmIdx = Number(fmSelect.value) || 0;
      renderSimTriple();
    });

    observeVisibility(stageCard, (visible) => {
      glanceInView = visible;
      if (activeDomain === 'realworld') {
        if (typeof window.__setGlanceRwActive === 'function') {
          window.__setGlanceRwActive(true, visible, false);
        }
        return;
      }
      if (!visible) {
        pauseSimAll();
      } else if (!simUserPaused) {
        resumeSimAll();
      }
    });

    function syncGlanceClock() {
      if (activeDomain !== 'realworld') syncSimUI();
      requestAnimationFrame(syncGlanceClock);
    }

    selectDomain('libero');
    requestAnimationFrame(syncGlanceClock);
  }

  /* ---------- 4. Method Section: 3 Clickable Modules + Detailed Interactive Demos ---------- */
  function initMethodSection() {
    const catalog = window.AGENTIC_FM_CATALOG;

    const ICON_PAUSE = '<rect x="2" y="1.5" width="2.8" height="9" rx="0.8"/><rect x="7.2" y="1.5" width="2.8" height="9" rx="0.8"/>';
    const ICON_PLAY = '<path d="M3 1.8L10.5 6L3 10.2V1.8Z"/>';

    const methodDetailStage = document.getElementById('methodDetailStage');
    const modCards = Array.from(document.querySelectorAll('#methodPoints .method-card'));
    const modPanes = [1, 2, 3].map((k) => document.getElementById('methodDemo' + k));
    let activeMod = 1;
    let methodInView = true;

    /* ===== MODULE 1: Unified Failure-Mode Clustering & Single-Timeline Causal Frame Localization ===== */
    const m1BenchTabs = Array.from(document.querySelectorAll('#m1BenchTabs .tab-pill'));
    const m1TaskSelect = document.getElementById('m1TaskSelect');
    const m1FmSelect = document.getElementById('m1FmSelect');
    const m1VideoFrame = document.getElementById('m1VideoFrame');
    const m1PhasePill = document.getElementById('m1PhasePill');
    const m1FailVideo = document.getElementById('m1FailVideo');
    const m1Timeline = document.getElementById('m1Timeline');
    const m1SegPrefix = document.getElementById('m1SegPrefix');
    const m1SegCausal = document.getElementById('m1SegCausal');
    const m1SegFail = document.getElementById('m1SegFail');
    const m1PinCausal = document.getElementById('m1PinCausal');
    const m1PinFailure = document.getElementById('m1PinFailure');
    const m1Playhead = document.getElementById('m1Playhead');
    const m1PlayBtn = document.getElementById('m1PlayBtn');
    const m1PlayIcon = document.getElementById('m1PlayIcon');
    const m1Clock = document.getElementById('m1Clock');
    const m1SpeedBtn = document.getElementById('m1SpeedBtn');
    const m1FmHeading = document.getElementById('m1FmHeading');
    const m1PrefixText = document.getElementById('m1PrefixText');
    const m1CausalText = document.getElementById('m1CausalText');
    const m1FailText = document.getElementById('m1FailText');
    const m1StatCount = document.getElementById('m1StatCount');
    const m1StatShare = document.getElementById('m1StatShare');
    const m1IntCard = document.getElementById('m1IntCard');
    const m1CauCard = document.getElementById('m1CauCard');
    const m1IntImg = document.getElementById('m1IntImg');
    const m1CauImg = document.getElementById('m1CauImg');
    const m1StageCards = Array.from(document.querySelectorAll('#m1StageCards .m1-stage-card'));

    const m1BenchMap = {};
    if (catalog && catalog.benchmarks) {
      catalog.benchmarks.forEach((b) => { m1BenchMap[b.id] = b; });
    }

    let m1BenchId = 'libero';
    let m1TaskSlug = 'cheese-butter';
    let m1FmIdx = 0;
    let m1SplitStart = 0.30;   // normalized t* position in [0, 1]
    let m1SplitFail = 0.38;    // normalized failure divergence position in [0, 1]
    let m1UserPaused = false;

    function m1Esc(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function m1FmTitle(fm) {
      return fm.displayName || fm.label || fm.id;
    }

    function getM1Task() {
      const b = m1BenchMap[m1BenchId];
      if (!b) return null;
      return b.tasks.find((t) => t.slug === m1TaskSlug) || b.tasks[0] || null;
    }

    function layoutM1Timeline(fm) {
      const total = Math.max(1, Number(fm.failSteps) || 500);
      const sf = Math.max(0, Number(fm.startFrame) || 0);
      const hasExplicitCausal = (fm.causalFrame !== null && fm.causalFrame !== undefined && Number(fm.causalFrame) > sf);
      const cf = hasExplicitCausal
        ? Number(fm.causalFrame)
        : Math.min(total, sf + Math.max(12, Math.round(total * 0.05)));

      m1SplitStart = Math.max(0, Math.min(0.88, sf / total));
      m1SplitFail = Math.max(m1SplitStart + 0.015, Math.min(0.96, cf / total));

      const wPrefix = m1SplitStart * 100;
      const wCausal = Math.max(1.5, (m1SplitFail - m1SplitStart) * 100);
      const wFail = Math.max(0, 100 - wPrefix - wCausal);
      const pinFailPct = Math.min(98.5, wPrefix + wCausal);

      if (m1SegPrefix) m1SegPrefix.style.width = `${wPrefix.toFixed(1)}%`;
      if (m1SegCausal) m1SegCausal.style.width = `${wCausal.toFixed(1)}%`;
      if (m1SegFail) m1SegFail.style.width = `${wFail.toFixed(1)}%`;
      if (m1PinCausal) {
        m1PinCausal.style.left = `${wPrefix.toFixed(1)}%`;
        m1PinCausal.classList.toggle('flip-right', wPrefix < 26);
      }
      if (m1PinFailure) {
        m1PinFailure.style.left = `${pinFailPct.toFixed(1)}%`;
        m1PinFailure.classList.toggle('flip-left', pinFailPct > 74);
      }
    }

    function syncModule1UI() {
      if (!m1FailVideo) return;
      const dur = (Number.isFinite(m1FailVideo.duration) && m1FailVideo.duration > 0.05) ? m1FailVideo.duration : 16.0;
      const t = m1FailVideo.currentTime || 0;
      const pct = Math.max(0, Math.min(1, t / dur));

      if (m1Playhead) m1Playhead.style.left = `${(pct * 100).toFixed(2)}%`;
      if (m1Clock) m1Clock.textContent = `${t.toFixed(1)}s / ${dur.toFixed(1)}s`;

      let phase = 'prefix';
      if (m1SplitStart <= 0.01) {
        phase = pct < m1SplitFail ? 'causal' : 'fail';
      } else if (pct < m1SplitStart) {
        phase = 'prefix';
      } else if (pct < m1SplitFail) {
        phase = 'causal';
      } else {
        phase = 'fail';
      }

      if (m1VideoFrame) {
        m1VideoFrame.classList.toggle('phase-prefix', phase === 'prefix');
        m1VideoFrame.classList.toggle('phase-causal', phase === 'causal');
        m1VideoFrame.classList.toggle('phase-fail', phase === 'fail');
      }
      if (m1PhasePill) {
        if (phase === 'prefix') {
          m1PhasePill.className = 'frame-status-pill';
          m1PhasePill.textContent = 'Base VLA rollout';
        } else if (phase === 'causal') {
          m1PhasePill.className = 'frame-status-pill causal';
          m1PhasePill.textContent = 'Intervention point t*';
        } else {
          m1PhasePill.className = 'frame-status-pill fail';
          m1PhasePill.textContent = 'Causal frame → Failure';
        }
      }
      if (m1SegPrefix) m1SegPrefix.classList.toggle('lit', phase === 'prefix');
      if (m1SegCausal) m1SegCausal.classList.toggle('lit', phase === 'causal');
      if (m1SegFail) m1SegFail.classList.toggle('lit', phase === 'fail');
      if (m1IntCard) m1IntCard.classList.toggle('on', phase === 'causal');
      if (m1CauCard) m1CauCard.classList.toggle('on', phase === 'fail');

      m1StageCards.forEach((card) => {
        card.classList.toggle('active', card.dataset.stage === phase);
      });
    }

    function seekM1Pct(pct) {
      if (!m1FailVideo) return;
      const dur = (Number.isFinite(m1FailVideo.duration) && m1FailVideo.duration > 0.05) ? m1FailVideo.duration : 16.0;
      m1FailVideo.currentTime = Math.max(0, Math.min(dur - 0.04, pct * dur));
      syncModule1UI();
    }

    function pauseM1AtPct(pct) {
      if (!m1FailVideo) return;
      m1UserPaused = true;
      m1FailVideo.pause();
      seekM1Pct(pct);
      syncM1PlayIcon();
    }

    function conciseM1Text(text, maxChars) {
      let s = String(text || '').trim();
      if (!s) return '';
      // Fix missing spaces/zeros from upstream diagnosis export & remove raw frame indices
      s = s
        .replace(/\b(starts|ends|begins|peaks|from|to|at|near|stops at)\./gi, '$1 0.')
        .replace(/([a-z])\.(\d)/gi, '$1 0.$2')
        .replace(/\bunsuccessful the transition\b/gi, 'the failed transition')
        .replace(/\s*\(\s*f\s*=?\s*\d+\s*\)/gi, '')
        .replace(/\b(?:from|at|after|before|around|near)\s+f\s*=?\s*\d+\b/gi, '')
        .replace(/\s*-\d{2,4}\b/g, '')
        .replace(/\b\d{2,4}\s+onward\b/gi, 'Subsequent frames')
        .replace(/;\s*\d{2,4}\s+(starts|begins)\b/gi, '; then $1')
        .replace(/\s{2,}/g, ' ')
        .replace(/\s+([.,;:])/g, '$1')
        .trim();
      const sentences = s.split(/(?<=[.!?])\s+/).filter(Boolean);
      let out = sentences[0] || s;
      if (out.length < 52 && sentences[1]) {
        let s2 = sentences[1];
        const semi2 = s2.indexOf(';');
        if (semi2 > 20 && (out.length + semi2 + 2) <= maxChars) {
          s2 = s2.slice(0, semi2).trim() + '.';
        }
        if ((out.length + s2.length + 1) <= maxChars + 24) {
          out = `${out} ${s2}`;
        }
      }
      if (out.length > maxChars) {
        const semi = out.indexOf(';');
        if (semi > 42 && semi <= maxChars) {
          out = out.slice(0, semi).trim() + '.';
        } else {
          out = out.slice(0, maxChars).replace(/\s+\S*$/, '').replace(/[,;:\s]+$/, '') + '.';
        }
      }
      return out.charAt(0).toUpperCase() + out.slice(1);
    }

    function selectM1Fm(idx, shouldPlay) {
      const task = getM1Task();
      if (!task || !task.failureModes.length) return;
      m1FmIdx = Math.max(0, Math.min(task.failureModes.length - 1, idx));
      const fm = task.failureModes[m1FmIdx];
      const name = m1FmTitle(fm);

      if (m1FmSelect) m1FmSelect.value = String(m1FmIdx);

      if (m1FmHeading) m1FmHeading.textContent = name;
      const hasPrefix = (Number(fm.startFrame) || 0) > 0;
      if (m1PrefixText) {
        m1PrefixText.textContent = fm.prefixReason || (hasPrefix
          ? 'Base π₀ completes earlier task prerequisites cleanly with the scene intact.'
          : 'Zero-base task: no valid rollout prefix can be reused prior to intervention.');
      }
      if (m1CausalText) {
        m1CausalText.textContent = fm.causalReason || (hasPrefix
          ? 'Intervene at t* while the target object and arm pose remain cleanly recoverable.'
          : 'Intervene at initialization so the code policy controls the full task from the start.');
      }
      if (m1FailText) {
        m1FailText.textContent = fm.failReason || cleanMechanism(fm.mechanism || fm.label || name);
      }

      // Compute exact trajectory count & share of all failures in this task
      const fmCount = Number(fm.frequency) || (Array.isArray(fm.episodes) ? fm.episodes.length : 0);
      const taskTotalFail = task.failureModes.reduce((sum, f) => {
        return sum + (Number(f.frequency) || (Array.isArray(f.episodes) ? f.episodes.length : 0));
      }, 0);
      const sharePct = taskTotalFail > 0 ? ((fmCount / taskTotalFail) * 100) : 0;
      if (m1StatCount) {
        m1StatCount.textContent = `${fmCount} ${fmCount === 1 ? 'trajectory' : 'trajectories'}`;
      }
      if (m1StatShare) {
        m1StatShare.textContent = `${sharePct.toFixed(1)}% (${fmCount} / ${taskTotalFail})`;
      }

      if (m1IntImg && fm.interventionImg) m1IntImg.src = fm.interventionImg;
      if (m1CauImg && fm.causalImg) m1CauImg.src = fm.causalImg;

      layoutM1Timeline(fm);

      if (m1FailVideo) {
        if (m1FailVideo.getAttribute('src') !== fm.failVideo) {
          m1FailVideo.src = fm.failVideo;
          m1FailVideo.load();
        }
        m1FailVideo.currentTime = 0;
        if (shouldPlay) m1UserPaused = false;
        if (shouldPlay && activeMod === 1 && methodInView) {
          m1FailVideo.play().catch(() => {});
        } else {
          m1FailVideo.pause();
        }
        syncM1PlayIcon();
      }
      syncModule1UI();
    }

    function selectM1Task(slug, shouldPlay) {
      const bench = m1BenchMap[m1BenchId];
      if (!bench) return;
      const task = bench.tasks.find((t) => t.slug === slug) || bench.tasks[0];
      if (!task) return;
      m1TaskSlug = task.slug;
      if (m1TaskSelect) m1TaskSelect.value = m1TaskSlug;

      const prefIdx = (m1BenchId === 'libero' && task.slug === 'two-moka-stove')
        ? Math.max(0, task.failureModes.findIndex((f) => f.id === 'open_alignment_lost'))
        : 0;

      if (m1FmSelect) {
        m1FmSelect.innerHTML = task.failureModes.map((fm, i) => {
          const nm = m1FmTitle(fm);
          const shortLbl = nm.length > 68 ? nm.slice(0, 67) + '…' : nm;
          return `<option value="${i}">${m1Esc(shortLbl)}</option>`;
        }).join('');
        m1FmSelect.value = String(prefIdx);
      }
      selectM1Fm(prefIdx, shouldPlay);
    }

    function selectM1Bench(benchId, shouldPlay) {
      const bench = m1BenchMap[benchId];
      if (!bench) return;
      m1BenchId = benchId;
      m1BenchTabs.forEach((b) => b.classList.toggle('active', b.dataset.bench === benchId));
      if (m1TaskSelect) {
        m1TaskSelect.innerHTML = bench.tasks.map((t) =>
          `<option value="${m1Esc(t.slug)}">${m1Esc(prettyTaskName(t.slug))}</option>`
        ).join('');
      }
      const preferredDefault = benchId === 'libero' ? 'cheese-butter' : (bench.defaultTask || bench.tasks[0].slug);
      selectM1Task(preferredDefault, shouldPlay);
    }

    function syncM1PlayIcon() {
      if (!m1PlayIcon || !m1FailVideo) return;
      m1PlayIcon.innerHTML = m1FailVideo.paused ? ICON_PLAY : ICON_PAUSE;
    }

    m1BenchTabs.forEach((b) => b.addEventListener('click', () => selectM1Bench(b.dataset.bench, true)));
    if (m1TaskSelect) {
      m1TaskSelect.addEventListener('change', () => selectM1Task(m1TaskSelect.value, true));
    }
    if (m1FmSelect) {
      m1FmSelect.addEventListener('change', () => selectM1Fm(Number(m1FmSelect.value) || 0, true));
    }

    if (m1FailVideo) {
      m1FailVideo.playbackRate = 2;
      m1FailVideo.addEventListener('play', syncM1PlayIcon);
      m1FailVideo.addEventListener('pause', syncM1PlayIcon);
    }
    if (m1PlayBtn && m1FailVideo) {
      m1PlayBtn.addEventListener('click', () => {
        if (m1FailVideo.paused) {
          m1UserPaused = false;
          m1FailVideo.play().catch(() => {});
        } else {
          m1UserPaused = true;
          m1FailVideo.pause();
        }
        syncM1PlayIcon();
      });
    }
    if (m1SpeedBtn && m1FailVideo) {
      m1SpeedBtn.addEventListener('click', () => {
        const next = m1FailVideo.playbackRate >= 1.5 ? 1 : 2;
        m1FailVideo.playbackRate = next;
        m1SpeedBtn.textContent = `${next}×`;
      });
    }
    if (m1Timeline) {
      const seekFromEvent = (e) => {
        const rect = m1Timeline.getBoundingClientRect();
        const p = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        seekM1Pct(p);
      };
      let dragging = false;
      m1Timeline.addEventListener('pointerdown', (e) => {
        dragging = true;
        m1Timeline.setPointerCapture(e.pointerId);
        seekFromEvent(e);
      });
      m1Timeline.addEventListener('pointermove', (e) => {
        if (dragging) seekFromEvent(e);
      });
      m1Timeline.addEventListener('pointerup', () => { dragging = false; });
      m1Timeline.addEventListener('pointercancel', () => { dragging = false; });
    }
    if (m1PinCausal) {
      m1PinCausal.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        seekM1Pct(m1SplitStart + 0.002);
      });
    }
    if (m1PinFailure) {
      m1PinFailure.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        seekM1Pct(m1SplitFail + 0.002);
      });
    }
    if (m1IntCard) {
      m1IntCard.addEventListener('click', () => pauseM1AtPct(m1SplitStart + 0.002));
    }
    if (m1CauCard) {
      m1CauCard.addEventListener('click', () => pauseM1AtPct(m1SplitFail + 0.002));
    }
    m1StageCards.forEach((card) => {
      card.addEventListener('click', () => {
        const st = card.dataset.stage;
        if (st === 'prefix') seekM1Pct(Math.min(0.05, m1SplitStart * 0.3));
        else if (st === 'causal') seekM1Pct(m1SplitStart + 0.002);
        else seekM1Pct(m1SplitFail + 0.002);
      });
    });

    if (m1BenchMap.libero) {
      selectM1Bench('libero', false);
    }

    /* ===== MODULE 2: Animated Closed-Loop Repair Synthesis (Real soup-cheese ep23 c0001 -> c0002 -> c0003) ===== */
    const M2_ITERS = [
      {
        idx: 0,
        success: false,
        video: 'assets/videos/demo/soup_ep23_c0001_wide.mp4',
        phaseRun: 'Executing policy · Iter 1',
        phaseEnd: 'Failure detected · Reading execution log',
        logText: 'FAIL · Guarded grasp descent stalled (1.82 cm residual); asymmetric finger contact [0.0351, -0.0400] before close.',
        diagText: 'Fixed top-down jaw orientation collides with the adjacent red tomato can sitting right beside the blue alphabet soup can.',
        patchTag: 'Next Code Patch → Iter 2',
        patchText: 'Detect the neighboring tomato can with SAM3 and rotate grasp yaw perpendicular to the center-to-neighbor axis.',
        codeTitle: 'Key code policy · Iteration 1 (fixed top-down grasp yaw)',
        lines: [
          { cls: '', html: '<span class="ck-cm"># Acquire blue alphabet soup can &amp; place both items in basket</span>' },
          { cls: '', html: 'quat = np.array([<span class="ck-str">0.0</span>, <span class="ck-str">1.0</span>, <span class="ck-str">0.0</span>, <span class="ck-str">0.0</span>])  <span class="ck-cm"># fixed top-down yaw</span>' },
          { cls: '', html: 'contact = np.array([center[<span class="ck-str">0</span>], center[<span class="ck-str">1</span>], bounds[<span class="ck-str">1</span>, <span class="ck-str">2</span>] - <span class="ck-str">0.03</span>])' },
          { cls: '', html: 'res = <span class="ck-fn">grasp_if_unheld</span>(obs, PROMPTS[<span class="ck-str">"soup"</span>], contact + [<span class="ck-str">0</span>, <span class="ck-str">0</span>, <span class="ck-str">0.10</span>], contact, quat)' },
          { cls: '', html: '<span class="ck-fn">move</span>(safe_lift_pose, quat, gripper=<span class="ck-str">1.0</span>)' },
          { cls: '', html: '<span class="ck-kw">if</span> <span class="ck-fn">estimate_grasp_state</span>(obs, PROMPTS[<span class="ck-str">"soup"</span>])[<span class="ck-str">"state"</span>] != <span class="ck-str">"held"</span>: <span class="ck-kw">return False</span>' },
          { cls: '', html: '<span class="ck-fn">place_in_basket_and_fetch_cheese</span>(obs, target_basket)' }
        ]
      },
      {
        idx: 1,
        success: false,
        video: 'assets/videos/demo/soup_ep23_c0002_wide.mp4',
        phaseRun: 'Executing patched policy · Iter 2',
        phaseEnd: 'Aborted over basket · Reading execution log',
        logText: 'FAIL · Neighbor-clear yaw grasped & lifted soup cleanly, but held-check aborted after basket view-shift (can out of frame).',
        diagText: 'Rotating jaw yaw clears the adjacent can, yet keeping that sideways yaw during transport pushes the held can outside camera visibility.',
        patchTag: 'Next Code Patch → Iter 3',
        patchText: 'After lifting clear of the table, rotate the wrist back to the verified observable transport quaternion before approaching the basket.',
        codeTitle: 'Key code policy · Iteration 2 (+ neighbor-clear grasp yaw)',
        lines: [
          { cls: '', html: 'quat = np.array([<span class="ck-str">0.0</span>, <span class="ck-str">1.0</span>, <span class="ck-str">0.0</span>, <span class="ck-str">0.0</span>])' },
          { cls: 'added', html: '<span class="ck-plus">+</span> <span class="ck-kw">for</span> cand <span class="ck-kw">in</span> <span class="ck-fn">segment_sam3_text_prompt</span>(rgb, <span class="ck-str">"red and green tomato soup can"</span>):' },
          { cls: 'added', html: '<span class="ck-plus">+</span>     delta = np.median(pts, axis=<span class="ck-str">0</span>)[:<span class="ck-str">2</span>] - center[:<span class="ck-str">2</span>]' },
          { cls: 'added', html: '<span class="ck-plus">+</span>     <span class="ck-kw">if</span> <span class="ck-str">0.04</span> &lt; np.linalg.norm(delta) &lt; <span class="ck-str">0.16</span>: axis = delta / np.linalg.norm(delta)' },
          { cls: 'added', html: '<span class="ck-plus">+</span> quat = <span class="ck-fn">rotation_matrix_to_quaternion</span>([[axis[<span class="ck-str">0</span>], axis[<span class="ck-str">1</span>], <span class="ck-str">0</span>], [axis[<span class="ck-str">1</span>], -axis[<span class="ck-str">0</span>], <span class="ck-str">0</span>], [<span class="ck-str">0</span>, <span class="ck-str">0</span>, -<span class="ck-str">1</span>]])' },
          { cls: '', html: 'res = <span class="ck-fn">grasp_if_unheld</span>(obs, PROMPTS[<span class="ck-str">"soup"</span>], pre_pose, contact, quat)' },
          { cls: '', html: '<span class="ck-fn">move</span>(safe_lift_pose, quat, gripper=<span class="ck-str">1.0</span>)' },
          { cls: '', html: '<span class="ck-fn">place_in_basket_and_fetch_cheese</span>(obs, target_basket)' }
        ]
      },
      {
        idx: 2,
        success: true,
        video: 'assets/videos/demo/soup_ep23_c0003_wide.mp4?v=65',
        phaseRun: 'Executing patched policy · Iter 3',
        phaseEnd: 'Verified · Soup & cream cheese placed in basket',
        logText: 'SUCCESS · Neighbor-clear grasp + observable transport posture with continuous streaming waypoints; both soup and cream cheese placed smoothly in basket.',
        diagText: 'Decoupling acquisition yaw (clearing the adjacent can) from transport posture (preserving camera visibility) resolves the entire rollout.',
        patchTag: 'Verified Policy',
        patchText: 'Accepted into the repair dataset (soup_open_approach_obstructed) and expanded across the failure cluster.',
        codeTitle: 'Key code policy · Iteration 3 (+ post-lift observable transport posture)',
        lines: [
          { cls: 'kept-added', html: '  axis = <span class="ck-fn">find_adjacent_can_axis</span>(obs, <span class="ck-str">"red and green tomato soup can"</span>, center)' },
          { cls: 'kept-added', html: '  quat = <span class="ck-fn">rotation_matrix_to_quaternion</span>([[axis[<span class="ck-str">0</span>], axis[<span class="ck-str">1</span>], <span class="ck-str">0</span>], [axis[<span class="ck-str">1</span>], -axis[<span class="ck-str">0</span>], <span class="ck-str">0</span>], [<span class="ck-str">0</span>, <span class="ck-str">0</span>, -<span class="ck-str">1</span>]])' },
          { cls: '', html: '  res = <span class="ck-fn">grasp_if_unheld</span>(obs, PROMPTS[<span class="ck-str">"soup"</span>], pre_pose, contact, quat)' },
          { cls: '', html: '  <span class="ck-fn">move</span>(safe_lift_pose, quat, gripper=<span class="ck-str">1.0</span>)' },
          { cls: 'added', html: '<span class="ck-plus">+</span> <span class="ck-kw">if</span> kind == <span class="ck-str">"soup"</span>:' },
          { cls: 'added', html: '<span class="ck-plus">+</span>     quat = np.array([-<span class="ck-str">0.037</span>, <span class="ck-str">0.924</span>, -<span class="ck-str">0.370</span>, -<span class="ck-str">0.087</span>])  <span class="ck-cm"># verified transport pose</span>' },
          { cls: 'added', html: '<span class="ck-plus">+</span>     <span class="ck-fn">move</span>(<span class="ck-fn">get_robot_state</span>(obs)[<span class="ck-str">"motion_target_position"</span>], quat, gripper=<span class="ck-str">1.0</span>)' },
          { cls: '', html: '  <span class="ck-fn">place_in_basket_and_fetch_cheese</span>(obs, target_basket)' }
        ]
      }
    ];

    const m2IterTabs = Array.from(document.querySelectorAll('#m2IterTabs .m2-step-pill'));
    const m2LoopFrame = document.getElementById('m2LoopFrame');
    const m2LoopVid = document.getElementById('m2LoopVid');
    const m2PhasePill = document.getElementById('m2PhasePill');
    const m2OutcomeBadge = document.getElementById('m2OutcomeBadge');
    const m2OutcomeSvg = document.getElementById('m2OutcomeSvg');
    const m2OutcomeLbl = document.getElementById('m2OutcomeLbl');
    const m2PlayBtn = document.getElementById('m2PlayBtn');
    const m2PlayIcon = document.getElementById('m2PlayIcon');
    const m2Scrubber = document.getElementById('m2Scrubber');
    const m2Clock = document.getElementById('m2Clock');
    const m2SpeedBtn = document.getElementById('m2SpeedBtn');
    const m2FbLog = document.getElementById('m2FbLog');
    const m2FbDiag = document.getElementById('m2FbDiag');
    const m2FbPatch = document.getElementById('m2FbPatch');
    const m2StatusBadge = document.getElementById('m2StatusBadge');
    const m2LogText = document.getElementById('m2LogText');
    const m2DiagText = document.getElementById('m2DiagText');
    const m2PatchTag = document.getElementById('m2PatchTag');
    const m2PatchText = document.getElementById('m2PatchText');
    const m2CodeTitle = document.getElementById('m2CodeTitle');
    const m2CodeBody = document.getElementById('m2CodeBody');
    const m2LiveAgentBadge = document.getElementById('m2LiveAgentBadge');

    let m2IterIdx = 0;
    let m2Playing = true;
    let m2UserPaused = false;
    let m2Rate = 2;
    let m2HoldSince = 0;

    function updateM2PlayIcon() {
      if (m2PlayIcon) m2PlayIcon.innerHTML = m2Playing ? ICON_PAUSE : ICON_PLAY;
    }

    function setM2FeedbackState(stage) {
      const it = M2_ITERS[m2IterIdx] || M2_ITERS[0];
      if (!m2FbLog || !m2FbDiag || !m2FbPatch) return;
      m2FbLog.className = 'm2-fb-step';
      m2FbDiag.className = 'm2-fb-step';
      m2FbPatch.className = 'm2-fb-step';
      if (stage === 'running') {
        m2FbLog.classList.add('lit');
      } else if (stage === 'log') {
        m2FbLog.classList.add(it.success ? 'lit-ok' : 'lit-fail');
        m2FbDiag.classList.add('lit');
      } else if (stage === 'patch') {
        m2FbLog.classList.add(it.success ? 'lit-ok' : 'lit-fail');
        m2FbDiag.classList.add('lit');
        m2FbPatch.classList.add(it.success ? 'lit-ok' : 'lit');
      }
    }

    function loadM2Iter(idx, shouldPlay) {
      m2IterIdx = ((idx % M2_ITERS.length) + M2_ITERS.length) % M2_ITERS.length;
      const it = M2_ITERS[m2IterIdx];
      m2HoldSince = 0;

      m2IterTabs.forEach((b) => b.classList.toggle('active', Number(b.dataset.iter) === m2IterIdx));
      if (m2LoopFrame) m2LoopFrame.classList.remove('vid-finished');
      if (m2PhasePill) {
        m2PhasePill.className = 'm2-phase-pill';
        m2PhasePill.textContent = it.phaseRun;
      }
      if (m2LiveAgentBadge) {
        m2LiveAgentBadge.className = 'm2-job-live';
        m2LiveAgentBadge.textContent = `Iter ${m2IterIdx + 1} · Running`;
      }
      if (m2OutcomeBadge && m2OutcomeSvg && m2OutcomeLbl) {
        m2OutcomeBadge.className = `vid-outcome-badge ${it.success ? 'ok' : 'fail'}`;
        m2OutcomeSvg.innerHTML = it.success
          ? '<path d="M5 13L10 18L19 7"/>'
          : '<path d="M6 6L18 18M18 6L6 18"/>';
        m2OutcomeLbl.textContent = it.success ? 'Success' : 'Failed';
      }
      if (m2StatusBadge) {
        m2StatusBadge.className = `m2-fb-status ${it.success ? 'ok' : 'fail'}`;
        m2StatusBadge.textContent = it.success ? 'SUCCESS' : 'FAIL';
      }
      if (m2LogText) m2LogText.textContent = it.logText;
      if (m2DiagText) m2DiagText.textContent = it.diagText;
      if (m2PatchTag) m2PatchTag.textContent = it.patchTag;
      if (m2PatchText) m2PatchText.textContent = it.patchText;
      if (m2CodeTitle) m2CodeTitle.textContent = it.codeTitle;
      if (m2CodeBody) {
        m2CodeBody.innerHTML = it.lines
          .map((ln) => `<span class="m2-code-line ${ln.cls}">${ln.html}</span>`)
          .join('');
      }
      setM2FeedbackState('running');

      if (m2LoopVid) {
        if (m2LoopVid.getAttribute('src') !== it.video) {
          m2LoopVid.src = it.video;
          m2LoopVid.load();
        }
        m2LoopVid.currentTime = 0;
        m2LoopVid.playbackRate = m2Rate;
        if (shouldPlay && activeMod === 2 && methodInView && !m2UserPaused) {
          m2Playing = true;
          m2LoopVid.play().catch(() => {});
        } else {
          m2Playing = false;
          m2LoopVid.pause();
        }
      }
      updateM2PlayIcon();
    }

    function syncModule2Videos() {
      const m2On = (activeMod === 2 && methodInView);
      if (!m2LoopVid) return;
      if (m2On && !m2UserPaused) {
        m2Playing = true;
        m2LoopVid.playbackRate = m2Rate;
        if (!m2HoldSince) m2LoopVid.play().catch(() => {});
      } else {
        m2Playing = false;
        m2HoldSince = 0;
        m2LoopVid.pause();
      }
      updateM2PlayIcon();
    }

    function syncModule2Loop() {
      if (!m2LoopVid) return;
      const it = M2_ITERS[m2IterIdx] || M2_ITERS[0];
      const dur = (Number.isFinite(m2LoopVid.duration) && m2LoopVid.duration > 0.1) ? m2LoopVid.duration : 10.0;
      const ct = Number.isFinite(m2LoopVid.currentTime) ? m2LoopVid.currentTime : 0;
      const ended = Boolean(m2LoopVid.ended || (Number.isFinite(m2LoopVid.duration) && m2LoopVid.duration > 0.2 && ct >= m2LoopVid.duration - 0.05));

      if (m2Scrubber) {
        const pctStr = Math.max(0, Math.min(100, (ct / dur) * 100)).toFixed(1);
        m2Scrubber.value = pctStr;
        m2Scrubber.style.setProperty('--pct', `${pctStr}%`);
      }
      if (m2Clock) m2Clock.textContent = `${ct.toFixed(1)}s / ${dur.toFixed(1)}s`;
      if (m2LoopFrame) m2LoopFrame.classList.toggle('vid-finished', ended);

      if (ended) {
        if (m2Playing && activeMod === 2 && methodInView) {
          const now = performance.now();
          if (!m2HoldSince) m2HoldSince = now;
          const elapsed = now - m2HoldSince;
          if (elapsed < 1050) {
            setM2FeedbackState('log');
            if (m2PhasePill) {
              m2PhasePill.className = `m2-phase-pill ${it.success ? 'verified' : 'analyzing'}`;
              m2PhasePill.textContent = it.phaseEnd;
            }
            if (m2LiveAgentBadge) {
              m2LiveAgentBadge.className = `m2-job-live ${it.success ? 'is-ok' : 'is-fail'}`;
              m2LiveAgentBadge.textContent = it.success ? `Iter ${m2IterIdx + 1} · Verified ✓` : `Iter ${m2IterIdx + 1} · Smoke fail`;
            }
          } else if (elapsed < 2250) {
            setM2FeedbackState('patch');
            if (m2PhasePill) {
              m2PhasePill.className = `m2-phase-pill ${it.success ? 'verified' : 'patching'}`;
              m2PhasePill.textContent = it.success ? 'Verified · Policy saved' : `Applying patch → Iter ${m2IterIdx + 2}`;
            }
            if (m2LiveAgentBadge) {
              m2LiveAgentBadge.className = `m2-job-live ${it.success ? 'is-ok' : ''}`;
              m2LiveAgentBadge.textContent = it.success ? 'Promoted ✓' : `Patching → Iter ${m2IterIdx + 2}`;
            }
          } else {
            loadM2Iter(m2IterIdx + 1, true);
          }
        } else {
          setM2FeedbackState('patch');
        }
      } else {
        m2HoldSince = 0;
        setM2FeedbackState('running');
        if (m2PhasePill) {
          m2PhasePill.className = 'm2-phase-pill';
          m2PhasePill.textContent = it.phaseRun;
        }
      }
    }

    m2IterTabs.forEach((b) => {
      b.addEventListener('click', () => {
        m2UserPaused = false;
        loadM2Iter(Number(b.dataset.iter) || 0, true);
      });
    });

    if (m2PlayBtn && m2LoopVid) {
      m2PlayBtn.addEventListener('click', () => {
        if (m2Playing) {
          m2UserPaused = true;
          m2Playing = false;
          m2HoldSince = 0;
          m2LoopVid.pause();
        } else {
          m2UserPaused = false;
          m2Playing = true;
          m2HoldSince = 0;
          if (m2LoopVid.ended) m2LoopVid.currentTime = 0;
          m2LoopVid.playbackRate = m2Rate;
          m2LoopVid.play().catch(() => {});
        }
        updateM2PlayIcon();
      });
    }

    if (m2Scrubber && m2LoopVid) {
      m2Scrubber.addEventListener('input', () => {
        const dur = (Number.isFinite(m2LoopVid.duration) && m2LoopVid.duration > 0.1) ? m2LoopVid.duration : 10.0;
        m2HoldSince = 0;
        m2LoopVid.currentTime = Math.max(0, Math.min(dur - 0.04, (parseFloat(m2Scrubber.value) / 100) * dur));
        syncModule2Loop();
      });
    }

    if (m2SpeedBtn && m2LoopVid) {
      m2SpeedBtn.addEventListener('click', () => {
        m2Rate = m2Rate >= 1.5 ? 1 : 2;
        m2LoopVid.playbackRate = m2Rate;
        m2SpeedBtn.textContent = `${m2Rate}×`;
      });
    }

    if (m2LoopVid) {
      m2LoopVid.addEventListener('loadedmetadata', () => {
        m2LoopVid.playbackRate = m2Rate;
        if (m2Playing && activeMod === 2 && methodInView && !m2UserPaused) {
          m2LoopVid.play().catch(() => {});
        }
        syncModule2Loop();
      });
    }

    loadM2Iter(0, false);

    /* ===== MODULE 3: 3-Step Tabbed Repair-Data Curation Studio ===== */
    const m3Data = window.AGENTIC_CURATION_DIST && window.AGENTIC_CURATION_DIST.module3;
    const m3Tabs = Array.from(document.querySelectorAll('#m3SubTabs .m3-step-pill'));
    const m3Panes = {
      noise: document.getElementById('m3PaneNoise'),
      idle: document.getElementById('m3PaneIdle'),
      filter: document.getElementById('m3PaneFilter'),
      analysis: document.getElementById('m3PaneAnalysis')
    };
    let m3CurMode = 'noise';

    // Step 1 refs
    const m3s1VidClean = document.getElementById('m3s1VidClean');
    const m3s1VidNoisy = document.getElementById('m3s1VidNoisy');
    const m3s1PlayBtn = document.getElementById('m3s1PlayBtn');
    const m3s1PlayIcon = document.getElementById('m3s1PlayIcon');
    const m3s1SpeedBtn = document.getElementById('m3s1SpeedBtn');
    const m3s1Scrubber = document.getElementById('m3s1Scrubber');
    const m3s1Clock = document.getElementById('m3s1Clock');
    const m3s1PillL = document.getElementById('m3s1PillL');
    const m3s1PillR = document.getElementById('m3s1PillR');
    const m3s1TransHost = document.getElementById('m3s1TransHost');
    const m3s1RotHost = document.getElementById('m3s1RotHost');
    const m3s1ScatterGrid = document.getElementById('m3s1ScatterGrid');

    // Step 2 refs
    const m3s2Vid = document.getElementById('m3s2Vid');
    const m3s2PlayBtn = document.getElementById('m3s2PlayBtn');
    const m3s2PlayIcon = document.getElementById('m3s2PlayIcon');
    const m3s2SpeedBtn = document.getElementById('m3s2SpeedBtn');
    const m3s2Scrubber = document.getElementById('m3s2Scrubber');
    const m3s2Clock = document.getElementById('m3s2Clock');
    const m3s2StepLbl = document.getElementById('m3s2StepLbl');
    const m3s2Banner = document.getElementById('m3s2Banner');
    const m3s2TransVal = document.getElementById('m3s2TransVal');
    const m3s2RotVal = document.getElementById('m3s2RotVal');
    const m3s2FingerVal = document.getElementById('m3s2FingerVal');
    const m3s2CombinedHost = document.getElementById('m3s2CombinedHost');
    const m3s2FrameCount = document.getElementById('m3s2FrameCount');
    const m3s2Filmstrip = document.getElementById('m3s2Filmstrip');

    // Step 3 refs
    const m3s3VidWide = document.getElementById('m3s3VidWide');
    const m3s3PlayBtn = document.getElementById('m3s3PlayBtn');
    const m3s3PlayIcon = document.getElementById('m3s3PlayIcon');
    const m3s3SpeedBtn = document.getElementById('m3s3SpeedBtn');
    const m3s3Scrubber = document.getElementById('m3s3Scrubber');
    const m3s3Clock = document.getElementById('m3s3Clock');
    const m3s3StepRange = document.getElementById('m3s3StepRange');
    const m3s3BigLoss = document.getElementById('m3s3BigLoss');
    const m3s3LossSub = document.getElementById('m3s3LossSub');
    const m3s3WaveHost = document.getElementById('m3s3WaveHost');

    if (m3s1VidClean) m3s1VidClean.playbackRate = 2;
    if (m3s1VidNoisy) m3s1VidNoisy.playbackRate = 2;
    if (m3s2Vid) m3s2Vid.playbackRate = 1;
    if (m3s3VidWide) m3s3VidWide.playbackRate = 2;

    // Build Step 1, Step 2, and Step 3 static SVG charts (proportioned cleanly for side-by-side right column)
    const M3_S1_W = 326, M3_S1_H = 356, M3_S1_PL = 52, M3_S1_PR = 10;
    const M3_S1_GROUPS = [
      {
        id: 'trans',
        host: m3s1TransHost,
        title: 'Translation (X / Y / Z)',
        yLim: 1.0,
        yLbl: '1.0',
        lanes: [
          { key: 'x', label: 'X', color: '#7D63A8', y0: 32,  h: 86 },
          { key: 'y', label: 'Y', color: '#368757', y0: 130, h: 86 },
          { key: 'z', label: 'Z', color: '#4f70b8', y0: 228, h: 86 }
        ]
      },
      {
        id: 'rot',
        host: m3s1RotHost,
        title: 'Rotation (Roll / Pitch / Yaw)',
        yLim: 0.14,
        yLbl: '0.14',
        lanes: [
          { key: 'roll',  label: 'Roll',  color: '#7D63A8', y0: 32,  h: 86 },
          { key: 'pitch', label: 'Pitch', color: '#368757', y0: 130, h: 86 },
          { key: 'yaw',   label: 'Yaw',   color: '#4f70b8', y0: 228, h: 86 }
        ]
      }
    ];
    const M3_S1_SCAT_W = 280, M3_S1_SCAT_H = 232, M3_S1_SCAT_PL = 46, M3_S1_SCAT_PR = 14, M3_S1_SCAT_PT = 12, M3_S1_SCAT_PB = 34;
    const M3_S1_MODALITY_CFG = {
      xIdx: 3, yIdx: 5, lim: 0.13, ticks: [-0.12, 0, 0.12],
      xLbl: 'Roll (rad)', yLbl: 'Yaw (rad)',
      fmtTick: (v) => (v === 0 ? '0' : (v > 0 ? '+' : '') + v.toFixed(2)),
      statText: (st) => `${st.nearZeroRY.toFixed(1)}% near 0 · ‖ω‖̄=${st.meanRotNorm.toFixed(3)}`
    };
    const M3_S2_W = 660, M3_S2_H = 228, M3_S2_PL = 46, M3_S2_PR = 14, M3_S2_PT = 16, M3_S2_PB = 26;
    const M3_S3_W = 660, M3_S3_H = 224, M3_S3_PL = 38, M3_S3_PR = 14, M3_S3_PT = 22, M3_S3_PB = 26;
    const m3s2NormY = (ratio) => {
      const r = Math.max(0, Math.min(50, ratio));
      const ch = M3_S2_H - M3_S2_PT - M3_S2_PB;
      const frac = Math.log(1 + 2.5 * r) / Math.log(1 + 2.5 * 50);
      return M3_S2_PT + (1 - frac) * ch;
    };

    function attachDragScrub(hostEl, viewW, padL, padR, onPct) {
      if (!hostEl) return;
      const calc = (e) => {
        const rect = hostEl.getBoundingClientRect();
        const svgX = ((e.clientX - rect.left) / rect.width) * viewW;
        return Math.max(0, Math.min(1, (svgX - padL) / (viewW - padL - padR)));
      };
      let dragging = false;
      hostEl.addEventListener('pointerdown', (e) => {
        dragging = true;
        try { hostEl.setPointerCapture(e.pointerId); } catch (_) {}
        onPct(calc(e));
      });
      hostEl.addEventListener('pointermove', (e) => {
        if (dragging) onPct(calc(e));
      });
      hostEl.addEventListener('pointerup', () => { dragging = false; });
      hostEl.addEventListener('pointercancel', () => { dragging = false; });
    }

    function initModule3StaticCharts() {
      if (!m3Data) return;

      // Step 1: Side-by-side 6-DoF Action Comparison SVGs (Translation X/Y/Z + Rotation Roll/Pitch/Yaw)
      const s1 = m3Data.step1.series;
      const dofMap = m3Data.step1.dofSeries || m3Data.step1.rotSeries || {};
      const fps1 = m3Data.step1.fps || 20;
      const dur1 = s1.length / fps1;
      const W = M3_S1_W, H = M3_S1_H, pL = M3_S1_PL, pR = M3_S1_PR;
      const cw = W - pL - pR;
      const nPts = s1.length;
      const sx = (i) => pL + (i / (nPts - 1)) * cw;
      const tickCount = 3;
      const tickSecs = Array.from({ length: tickCount + 1 }, (_, k) => (k / tickCount) * dur1);

      M3_S1_GROUPS.forEach((grp) => {
        if (!grp.host) return;
        const yLim = grp.yLim;
        const laneMarkup = grp.lanes.map((ln) => {
          const arr = dofMap[ln.key] || s1.map((r) => [r[0], r[1]]);
          const sy = (v) => ln.y0 + (1 - (Math.max(-yLim, Math.min(yLim, v)) + yLim) / (2 * yLim)) * ln.h;
          const dCode = arr.map((pair, i) => `${i === 0 ? 'M' : 'L'}${sx(i).toFixed(1)},${sy(pair[0]).toFixed(1)}`).join(' ');
          const dExec = arr.map((pair, i) => `${i === 0 ? 'M' : 'L'}${sx(i).toFixed(1)},${sy(pair[1]).toFixed(1)}`).join(' ');
          const yZero = sy(0).toFixed(1);
          const yMid = (ln.y0 + ln.h / 2 + 5).toFixed(1);
          return `
            <rect x="${pL}" y="${ln.y0}" width="${cw}" height="${ln.h}" rx="6" fill="#ffffff" stroke="#ede9f6" stroke-width="1" />
            <line x1="${pL}" y1="${yZero}" x2="${W - pR}" y2="${yZero}" stroke="#dfdaec" stroke-width="1" stroke-dasharray="3 4" />
            <path d="${dCode}" fill="none" stroke="#a6a0b5" stroke-width="1.45" opacity="0.88" stroke-linejoin="round" />
            <path d="${dExec}" fill="none" stroke="${ln.color}" stroke-width="1.9" stroke-linejoin="round" />
            <text x="${pL - 8}" y="${yMid}" text-anchor="end" font-family="Space Grotesk, sans-serif" font-size="14.5" font-weight="700" fill="${ln.color}">${ln.label}</text>
            <text x="${pL + 6}" y="${ln.y0 + 15}" font-family="Space Mono, monospace" font-size="11.5" fill="#736d86" style="paint-order:stroke;stroke:#ffffff;stroke-width:3px;stroke-linejoin:round;">+${grp.yLbl}</text>
            <text x="${pL + 6}" y="${ln.y0 + ln.h - 5}" font-family="Space Mono, monospace" font-size="11.5" fill="#736d86" style="paint-order:stroke;stroke:#ffffff;stroke-width:3px;stroke-linejoin:round;">-${grp.yLbl}</text>
            <text id="m3s1Lbl_${ln.key}" x="${W - pR - 6}" y="${ln.y0 + 15}" text-anchor="end" font-family="Space Mono, monospace" font-size="12.5" font-weight="700" fill="${ln.color}" style="paint-order:stroke;stroke:#ffffff;stroke-width:3.2px;stroke-linejoin:round;">+0.000</text>
          `;
        }).join('');

        const dotsMarkup = grp.lanes.map((ln) => {
          const arr = dofMap[ln.key] || s1.map((r) => [r[0], r[1]]);
          const sy0 = ln.y0 + (1 - (Math.max(-yLim, Math.min(yLim, arr[0][1])) + yLim) / (2 * yLim)) * ln.h;
          return `<circle id="m3s1Dot_${ln.key}" cx="${pL}" cy="${sy0.toFixed(1)}" r="4.2" fill="#ffffff" stroke="${ln.color}" stroke-width="2.2" />`;
        }).join('');

        grp.host.innerHTML = `
          <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${grp.title} action comparison">
            <text x="${pL}" y="21" font-family="Space Grotesk, sans-serif" font-size="15.2" font-weight="700" fill="#2b2838">${grp.title}</text>
            ${laneMarkup}
            <line id="m3s1Cursor_${grp.id}" x1="${pL}" y1="30" x2="${pL}" y2="316" stroke="#17161d" stroke-width="1.35" />
            ${dotsMarkup}
            ${tickSecs.map((sec, idx) => `<text x="${(pL + (idx / tickCount) * cw).toFixed(1)}" y="${H - 11}" text-anchor="middle" font-family="Space Mono, monospace" font-size="12.8" fill="#635d75">${sec.toFixed(0)}s</text>`).join('')}
          </svg>`;

        attachDragScrub(grp.host, W, pL, pR, (p) => {
          if (!m3s1VidClean) return;
          const d = m3s1VidClean.duration || dur1;
          m3s1VidClean.currentTime = p * d;
          if (m3s1VidNoisy && m3s1VidNoisy.readyState >= 1) m3s1VidNoisy.currentTime = p * d;
          syncModule3Telemetry();
        });
      });

      // Step 1 Row 2: Static Roll vs. Yaw Action Modality Scatter Plot
      renderStep1ModalityScatter();

      // Step 2: Single Unified Full-Width Multi-Signal Threshold Chart (Translation + Rotation + Gripper normalized by threshold) + Filmstrip
      if (m3s2CombinedHost) {
        const s2 = m3Data.step2.series;
        const W = M3_S2_W, H = M3_S2_H, pL = M3_S2_PL, pR = M3_S2_PR, pT = M3_S2_PT, pB = M3_S2_PB;
        const cw = W - pL - pR, ch = H - pT - pB;
        const sx = (i) => pL + (i / (s2.length - 1)) * cw;
        const ty1 = m3s2NormY(1.0);

        // Background vertical shading for removed idle spans (st === 0)
        const idleSpans = [];
        let idleStart = -1;
        for (let i = 0; i <= s2.length; i++) {
          const isIdle = i < s2.length && s2[i][2] === 0;
          if (isIdle && idleStart < 0) idleStart = i;
          else if (!isIdle && idleStart >= 0) {
            const x0 = sx(idleStart);
            const x1 = sx(Math.min(s2.length - 1, i));
            idleSpans.push(`<rect x="${x0.toFixed(1)}" y="${pT}" width="${Math.max(2, x1 - x0).toFixed(1)}" height="${ch}" fill="#FDECEB" opacity="0.65" />`);
            idleStart = -1;
          }
        }

        const pathFor = (colIdx, thresh) => s2.map((row, i) => {
          const y = m3s2NormY((row[colIdx] || 0) / thresh);
          return `${i === 0 ? 'M' : 'L'}${sx(i).toFixed(1)},${y.toFixed(1)}`;
        }).join(' ');

        const dTrans = pathFor(0, 1.0);
        const dRot = pathFor(1, 0.005);
        const dFinger = pathFor(3, 0.1);
        const yTicks = [
          { r: 50, lbl: '50×' },
          { r: 20, lbl: '20×' },
          { r: 5,  lbl: '5×' },
          { r: 1,  lbl: '1×' },
          { r: 0,  lbl: '0' }
        ];
        const stepTicks = [0, 75, 150, 225, 300, s2.length];

        m3s2CombinedHost.innerHTML = `
          <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Unified translation, rotation, and gripper finger change normalized to retention threshold">
            ${idleSpans.join('')}
            <rect x="${pL}" y="${ty1.toFixed(1)}" width="${cw}" height="${(pT + ch - ty1).toFixed(1)}" fill="#FDECEB" opacity="0.58" />
            ${yTicks.filter((tk) => tk.r > 1).map((tk) => `<line x1="${pL}" y1="${m3s2NormY(tk.r).toFixed(1)}" x2="${W - pR}" y2="${m3s2NormY(tk.r).toFixed(1)}" stroke="#ece8f4" stroke-width="1" stroke-dasharray="3 4" />`).join('')}
            <line x1="${pL}" y1="${ty1.toFixed(1)}" x2="${W - pR}" y2="${ty1.toFixed(1)}" stroke="#c4534d" stroke-width="1.5" stroke-dasharray="6 4" />
            <text x="${W - pR - 6}" y="${(ty1 - 5).toFixed(1)}" text-anchor="end" font-family="Space Mono, monospace" font-size="10.5" font-weight="700" fill="#b84a44" paint-order="stroke" stroke="#ffffff" stroke-width="4" stroke-linejoin="round">Retention threshold (1×)</text>
            <line x1="${pL}" y1="${pT + ch}" x2="${W - pR}" y2="${pT + ch}" stroke="#c9c2d8" stroke-width="1.15" />
            <path d="${dFinger}" fill="none" stroke="#4f70b8" stroke-width="1.95" stroke-linejoin="round" opacity="0.92" />
            <path d="${dRot}" fill="none" stroke="#368757" stroke-width="1.85" stroke-linejoin="round" opacity="0.9" />
            <path d="${dTrans}" fill="none" stroke="#7D63A8" stroke-width="2.1" stroke-linejoin="round" />
            <line id="m3s2Cursor" x1="${pL}" y1="${pT}" x2="${pL}" y2="${pT + ch}" stroke="#17161d" stroke-width="1.4" />
            <circle id="m3s2FingerDot" cx="${pL}" cy="${m3s2NormY((s2[0][3] || 0) / 0.1).toFixed(1)}" r="4.2" fill="#ffffff" stroke="#4f70b8" stroke-width="2.2" />
            <circle id="m3s2RotDot" cx="${pL}" cy="${m3s2NormY((s2[0][1] || 0) / 0.005).toFixed(1)}" r="4.2" fill="#ffffff" stroke="#368757" stroke-width="2.2" />
            <circle id="m3s2TransDot" cx="${pL}" cy="${m3s2NormY((s2[0][0] || 0) / 1.0).toFixed(1)}" r="4.5" fill="#ffffff" stroke="#7D63A8" stroke-width="2.4" />
            ${yTicks.map((tk) => `<text x="${pL - 9}" y="${(m3s2NormY(tk.r) + 4).toFixed(1)}" text-anchor="end" font-family="Space Mono, monospace" font-size="11" font-weight="${tk.r === 1 ? '700' : '400'}" fill="${tk.r === 1 ? '#b84a44' : '#7a748a'}">${tk.lbl}</text>`).join('')}
            ${stepTicks.map((st) => `<text x="${(pL + (st / s2.length) * cw).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-family="Space Mono, monospace" font-size="11" fill="#7a748a">${st}</text>`).join('')}
          </svg>`;

        if (m3s2FrameCount) {
          const rm = m3Data.step2.totalFrames - m3Data.step2.keptFrames;
          const rmPct = ((rm / m3Data.step2.totalFrames) * 100).toFixed(1);
          m3s2FrameCount.textContent = `${m3Data.step2.totalFrames} → ${m3Data.step2.keptFrames} frames (−${rmPct}% idle)`;
        }
        if (m3s2Filmstrip) {
          const fW = M3_S2_W, fH = 34, fpL = M3_S2_PL, fpR = M3_S2_PR;
          const fcw = fW - fpL - fpR;
          const barY = 10, barH = 14, barRx = 7;
          const rects = [];
          let segStart = 0;
          for (let i = 1; i <= s2.length; i++) {
            if (i === s2.length || s2[i][2] !== s2[segStart][2]) {
              const st = s2[segStart][2];
              const x0 = fpL + (segStart / s2.length) * fcw;
              const x1 = fpL + (i / s2.length) * fcw;
              const rw = Math.max(1.2, x1 - x0);
              if (st === 0) {
                rects.push(`<rect x="${x0.toFixed(2)}" y="${barY}" width="${rw.toFixed(2)}" height="${barH}" fill="rgba(196,83,77,0.14)" />`);
                rects.push(`<rect x="${x0.toFixed(2)}" y="${barY}" width="${rw.toFixed(2)}" height="${barH}" fill="url(#m3s2IdleHatch)" />`);
              } else {
                const fill = st === 2 ? 'rgba(79,112,184,0.40)' : 'rgba(54,135,87,0.34)';
                rects.push(`<rect x="${x0.toFixed(2)}" y="${barY}" width="${rw.toFixed(2)}" height="${barH}" fill="${fill}" />`);
              }
              segStart = i;
            }
          }
          m3s2Filmstrip.innerHTML = `
            <svg viewBox="0 0 ${fW} ${fH}" role="img" aria-label="Frame-accurate idle-frame removal timeline across all ${s2.length} frames">
              <defs>
                <clipPath id="m3s2BarClip">
                  <rect x="${fpL}" y="${barY}" width="${fcw}" height="${barH}" rx="${barRx}" />
                </clipPath>
                <pattern id="m3s2IdleHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(196,83,77,0.30)" stroke-width="1.15" />
                </pattern>
              </defs>
              <text x="${fpL - 9}" y="${barY + barH / 2 + 3.5}" text-anchor="end" font-family="Space Mono, monospace" font-size="10.5" fill="#8b859a">Frames</text>
              <rect x="${fpL}" y="${barY}" width="${fcw}" height="${barH}" rx="${barRx}" fill="#f5f3fa" />
              <g clip-path="url(#m3s2BarClip)">
                ${rects.join('')}
              </g>
              <rect x="${fpL}" y="${barY}" width="${fcw}" height="${barH}" rx="${barRx}" fill="none" stroke="rgba(125,99,168,0.16)" stroke-width="1" />
              <g id="m3s2FilmCur" transform="translate(${fpL}, 0)">
                <line x1="0" y1="6" x2="0" y2="28" stroke="#2c2838" stroke-width="1.75" stroke-linecap="round" />
                <circle cx="0" cy="6" r="3.4" fill="#ffffff" stroke="#2c2838" stroke-width="1.75" />
              </g>
            </svg>`;
        }

        const seekStep2 = (p) => {
          if (!m3s2Vid) return;
          const dur = m3s2Vid.duration || (s2.length / (m3Data.step2.fps || 20));
          m3s2Vid.currentTime = p * dur;
          syncModule3Telemetry(m3s2Vid.currentTime);
        };
        attachDragScrub(m3s2CombinedHost, W, pL, pR, seekStep2);
        attachDragScrub(m3s2Filmstrip, W, pL, pR, seekStep2);
      }

      // Step 3: Full-width Flow Matching Loss Timeline SVG (1000x212, ProgressFlip proportions)
      if (m3s3WaveHost) {
        const s3 = m3Data.step3.lossSeries;
        const nSteps3 = m3Data.step3.numSteps || m3Data.numSteps;
        const spikes = m3Data.step3.spikes || [];
        const W = M3_S3_W, H = M3_S3_H, pL = M3_S3_PL, pR = M3_S3_PR, pT = M3_S3_PT, pB = M3_S3_PB;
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
          return `<rect x="${x0.toFixed(1)}" y="${pT}" width="${Math.max(8, x1 - x0).toFixed(1)}" height="${ch}" rx="4" fill="#FDECEB" opacity="0.88" />`;
        }).join('');
        m3s3WaveHost.innerHTML = `
          <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Flow matching loss across detour trajectory">
            ${spikeBands}
            <line x1="${pL}" y1="${sy(3.0).toFixed(1)}" x2="${W - pR}" y2="${sy(3.0).toFixed(1)}" stroke="#ece8f4" stroke-width="1" stroke-dasharray="3 4" />
            <line x1="${pL}" y1="${sy(2.0).toFixed(1)}" x2="${W - pR}" y2="${sy(2.0).toFixed(1)}" stroke="#ece8f4" stroke-width="1" stroke-dasharray="3 4" />
            <line x1="${pL}" y1="${sy(1.0).toFixed(1)}" x2="${W - pR}" y2="${sy(1.0).toFixed(1)}" stroke="#ece8f4" stroke-width="1" stroke-dasharray="3 4" />
            <rect id="m3s3WinBox" x="${pL}" y="${pT}" width="${winW}" height="${ch}" rx="5" fill="rgba(93,127,184,0.18)" stroke="#5D7FB8" stroke-width="1.8" />
            <text id="m3s3WinLbl" x="${pL}" y="15" font-family="Space Mono, monospace" font-size="11.5" font-weight="700" fill="#41649B">Action horizon</text>
            <path d="${dPath}" fill="none" stroke="#4770b3" stroke-width="2.1" stroke-linejoin="round" />
            <circle id="m3s3Dot" cx="${pL}" cy="${sy(s3[0]).toFixed(1)}" r="4.8" fill="#ffffff" stroke="#4770b3" stroke-width="2.4" />
            <line x1="${pL}" y1="${pT + ch}" x2="${W - pR}" y2="${pT + ch}" stroke="#c9c2d8" stroke-width="1.2" />
            <text x="${pL - 10}" y="${(sy(3.0) + 4).toFixed(1)}" text-anchor="end" font-family="Space Mono, monospace" font-size="11.5" fill="#7a748a">3</text>
            <text x="${pL - 10}" y="${(sy(2.0) + 4).toFixed(1)}" text-anchor="end" font-family="Space Mono, monospace" font-size="11.5" fill="#7a748a">2</text>
            <text x="${pL - 10}" y="${(sy(1.0) + 4).toFixed(1)}" text-anchor="end" font-family="Space Mono, monospace" font-size="11.5" fill="#7a748a">1</text>
            <text x="${pL - 10}" y="${(pT + ch + 4).toFixed(1)}" text-anchor="end" font-family="Space Mono, monospace" font-size="11.5" fill="#7a748a">0</text>
            ${[0, 100, 200, 300, 400, nSteps3].map((st) => `<text x="${sxStep(st).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-family="Space Mono, monospace" font-size="11.5" fill="#7a748a">${st}</text>`).join('')}
          </svg>`;
        attachDragScrub(m3s3WaveHost, W, pL, pR, (p) => {
          if (!m3s3VidWide) return;
          const d = m3s3VidWide.duration || 25.8;
          m3s3VidWide.currentTime = p * d;
          syncModule3Telemetry();
        });
      }
    }

    function renderStep1ModalityScatter() {
      if (!m3s1ScatterGrid || !m3Data || !m3Data.step1 || !m3Data.step1.modalityScatter) return;
      const ms = m3Data.step1.modalityScatter;
      const cfg = M3_S1_MODALITY_CFG;
      const W = M3_S1_SCAT_W, H = M3_S1_SCAT_H;
      const pL = M3_S1_SCAT_PL, pR = M3_S1_SCAT_PR, pT = M3_S1_SCAT_PT, pB = M3_S1_SCAT_PB;
      const cw = W - pL - pR, ch = H - pT - pB;
      const lim = cfg.lim;
      const clamp = (v) => Math.max(-lim, Math.min(lim, v));
      const sx = (v) => pL + ((clamp(v) + lim) / (2 * lim)) * cw;
      const sy = (v) => pT + (1 - (clamp(v) + lim) / (2 * lim)) * ch;
      const x0 = sx(0), y0 = sy(0);

      const panels = [
        { key: 'clean', title: 'Without noise', cardCls: '', color: '#7d7792', pts: ms.clean, stat: ms.stats.clean },
        { key: 'noisy', title: 'With correlated noise', cardCls: 'is-noisy', color: '#7D63A8', pts: ms.noisy, stat: ms.stats.noisy },
        { key: 'vla',   title: 'Base VLA (π₀)', cardCls: 'is-vla', color: '#368757', pts: ms.vla, stat: ms.stats.vla }
      ];

      const buildEllipse = (pts, color) => {
        if (!pts || pts.length < 3) return '';
        const px = pts.map((r) => sx(r[cfg.xIdx]));
        const py = pts.map((r) => sy(r[cfg.yIdx]));
        const n = px.length;
        const mx = px.reduce((a, b) => a + b, 0) / n;
        const my = py.reduce((a, b) => a + b, 0) / n;
        let sxx = 0, syy = 0, sxy = 0;
        for (let i = 0; i < n; i++) {
          const dx = px[i] - mx, dy = py[i] - my;
          sxx += dx * dx; syy += dy * dy; sxy += dx * dy;
        }
        sxx /= n; syy /= n; sxy /= n;
        const tr = sxx + syy;
        const disc = Math.sqrt(Math.max(0, (sxx - syy) * (sxx - syy) + 4 * sxy * sxy));
        const l1 = Math.max(4, (tr + disc) / 2);
        const l2 = Math.max(4, (tr - disc) / 2);
        const rx = Math.sqrt(l1), ry = Math.sqrt(l2);
        const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy) * (180 / Math.PI);
        return `<ellipse cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" transform="rotate(${ang.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)})" fill="${color}" fill-opacity="0.11" stroke="${color}" stroke-width="1.6" stroke-dasharray="4 3" />`;
      };

      m3s1ScatterGrid.innerHTML = panels.map((p) => {
        const dots = p.pts.map((r) =>
          `<circle cx="${sx(r[cfg.xIdx]).toFixed(1)}" cy="${sy(r[cfg.yIdx]).toFixed(1)}" r="2.75" fill="${p.color}" fill-opacity="0.46" />`
        ).join('');
        const xTicks = cfg.ticks.map((tv) =>
          `<text x="${sx(tv).toFixed(1)}" y="${pT + ch + 14}" text-anchor="middle" font-family="Space Mono, monospace" font-size="10.5" fill="#767089">${cfg.fmtTick(tv)}</text>`
        ).join('');
        const yTicks = cfg.ticks.map((tv) =>
          `<text x="${pL - 6}" y="${(sy(tv) + 3.5).toFixed(1)}" text-anchor="end" font-family="Space Mono, monospace" font-size="10.5" fill="#767089">${cfg.fmtTick(tv)}</text>`
        ).join('');
        const gridLines = cfg.ticks.filter((tv) => tv !== 0).map((tv) => `
          <line x1="${sx(tv).toFixed(1)}" y1="${pT}" x2="${sx(tv).toFixed(1)}" y2="${pT + ch}" stroke="#efecf7" stroke-width="1" />
          <line x1="${pL}" y1="${sy(tv).toFixed(1)}" x2="${pL + cw}" y2="${sy(tv).toFixed(1)}" stroke="#efecf7" stroke-width="1" />
        `).join('');

        return `
          <div class="m3-s1-scat-card ${p.cardCls}">
            <div class="m3-s1-scat-top">
              <span class="m3-s1-scat-name"><i class="m3-s1-scat-dot" style="background:${p.color};"></i>${p.title}</span>
              <span class="m3-s1-scat-stat">${cfg.statText(p.stat)}</span>
            </div>
            <div class="m3-s1-scat-svg-wrap">
              <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${p.title} ${cfg.xLbl} vs ${cfg.yLbl} scatter">
                <rect x="${pL}" y="${pT}" width="${cw}" height="${ch}" rx="7" fill="#ffffff" stroke="#e9e4f4" stroke-width="1" />
                ${gridLines}
                <line x1="${x0.toFixed(1)}" y1="${pT}" x2="${x0.toFixed(1)}" y2="${pT + ch}" stroke="#d6d0e6" stroke-width="1.15" stroke-dasharray="3 3" />
                <line x1="${pL}" y1="${y0.toFixed(1)}" x2="${pL + cw}" y2="${y0.toFixed(1)}" stroke="#d6d0e6" stroke-width="1.15" stroke-dasharray="3 3" />
                ${buildEllipse(p.pts, p.color)}
                ${dots}
                ${xTicks}
                ${yTicks}
                <text x="${(pL + cw / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="11.5" font-weight="600" fill="#544f66">${cfg.xLbl}</text>
                <text x="12" y="${(pT + ch / 2).toFixed(1)}" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="11.5" font-weight="600" fill="#544f66" transform="rotate(-90 12 ${(pT + ch / 2).toFixed(1)})">${cfg.yLbl}</text>
              </svg>
            </div>
          </div>`;
      }).join('');
    }

    initModule3StaticCharts();

    // Real-time 60fps synchronization of Module 3 live telemetry with its active step video!
    let m3s2LastMediaTime = null;
    function syncModule3Telemetry(explicitStep2Time) {
      if (!m3Data || activeMod !== 3) return;

      if (m3CurMode === 'noise' && m3s1VidClean && m3s1VidClean.duration) {
        const dur = m3s1VidClean.duration || 13.3;
        const t = m3s1VidClean.currentTime || 0;
        const pct = Math.max(0, Math.min(1, t / dur));
        if (m3s1VidNoisy && m3s1VidNoisy.readyState >= 2 && Math.abs(m3s1VidNoisy.currentTime - t) > 0.14) {
          m3s1VidNoisy.currentTime = t;
        }
        if (m3s1Scrubber) {
          const pctStr = (pct * 100).toFixed(1);
          m3s1Scrubber.value = pctStr;
          m3s1Scrubber.style.setProperty('--pct', `${pctStr}%`);
        }
        if (m3s1Clock) m3s1Clock.textContent = `${t.toFixed(1)}s / ${dur.toFixed(1)}s`;
        if (m3s1PillL) m3s1PillL.style.display = pct >= 0.87 ? 'block' : 'none';
        if (m3s1PillR) m3s1PillR.style.display = pct >= 0.87 ? 'block' : 'none';

        const s1 = m3Data.step1.series;
        const dofMap = m3Data.step1.dofSeries || m3Data.step1.rotSeries || {};
        const idx = Math.min(s1.length - 1, Math.floor(pct * (s1.length - 1)));
        const row = s1[idx];
        const fmtS = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(4)}`;
        const fmt3 = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(3)}`;

        const x1 = (M3_S1_PL + pct * (M3_S1_W - M3_S1_PL - M3_S1_PR)).toFixed(1);
        M3_S1_GROUPS.forEach((grp) => {
          const cur = document.getElementById('m3s1Cursor_' + grp.id);
          if (cur) { cur.setAttribute('x1', x1); cur.setAttribute('x2', x1); }
          const yLim = grp.yLim;
          grp.lanes.forEach((ln) => {
            const pair = dofMap[ln.key] && dofMap[ln.key][idx];
            const val = pair ? pair[1] : 0;
            const dot = document.getElementById('m3s1Dot_' + ln.key);
            if (dot) {
              const clamped = Math.max(-yLim, Math.min(yLim, val));
              const cy = ln.y0 + (1 - (clamped + yLim) / (2 * yLim)) * ln.h;
              dot.setAttribute('cx', x1);
              dot.setAttribute('cy', cy.toFixed(1));
            }
            const lbl = document.getElementById('m3s1Lbl_' + ln.key);
            if (lbl) lbl.textContent = fmt3(val);
          });
        });
      }
      if (m3CurMode === 'idle' && m3s2Vid && m3s2Vid.duration) {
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
        if (m3s2Scrubber) {
          const pctStr = ((t / dur) * 100).toFixed(1);
          m3s2Scrubber.value = pctStr;
          m3s2Scrubber.style.setProperty('--pct', `${pctStr}%`);
        }
        if (m3s2Clock) m3s2Clock.textContent = `${t.toFixed(1)}s / ${dur.toFixed(1)}s`;
        if (m3s2StepLbl) m3s2StepLbl.textContent = `Step ${frameIdx} / ${s2.length}`;

        const [trMm, rotRad, st, fingerMm = 0] = s2[frameIdx];
        if (m3s2TransVal) m3s2TransVal.textContent = `${trMm.toFixed(3)} mm`;
        if (m3s2RotVal) m3s2RotVal.textContent = `${rotRad.toFixed(5)} rad`;
        if (m3s2FingerVal) m3s2FingerVal.textContent = `${fingerMm.toFixed(3)} mm`;
        if (m3s2Banner) {
          m3s2Banner.className = 'm3-status-pill ' + (st === 2 ? 'gripper' : (st === 0 ? 'remove' : 'motion'));
          m3s2Banner.textContent = st === 2 ? 'GRIPPER ACTION · KEEP' : (st === 0 ? 'IDLE PAUSE · REMOVE' : 'ACTIVE MOTION · KEEP');
        }
        const x = (M3_S2_PL + exactPct * (M3_S2_W - M3_S2_PL - M3_S2_PR)).toFixed(1);
        const s2Cur = document.getElementById('m3s2Cursor');
        if (s2Cur) { s2Cur.setAttribute('x1', x); s2Cur.setAttribute('x2', x); }
        const tDot = document.getElementById('m3s2TransDot');
        if (tDot) {
          tDot.setAttribute('cx', x);
          tDot.setAttribute('cy', m3s2NormY(trMm / 1.0).toFixed(1));
        }
        const rDot = document.getElementById('m3s2RotDot');
        if (rDot) {
          rDot.setAttribute('cx', x);
          rDot.setAttribute('cy', m3s2NormY(rotRad / 0.005).toFixed(1));
        }
        const fDot = document.getElementById('m3s2FingerDot');
        if (fDot) {
          fDot.setAttribute('cx', x);
          fDot.setAttribute('cy', m3s2NormY(fingerMm / 0.1).toFixed(1));
        }
        const filmCur = document.getElementById('m3s2FilmCur');
        if (filmCur) {
          const fx = (M3_S2_PL + ((frameIdx + 0.5) / s2.length) * (M3_S2_W - M3_S2_PL - M3_S2_PR)).toFixed(1);
          filmCur.setAttribute('transform', `translate(${fx}, 0)`);
        }
      }
      if (m3CurMode === 'filter' && m3s3VidWide && m3s3VidWide.duration) {
        const dur = m3s3VidWide.duration || 25.8;
        const t = m3s3VidWide.currentTime || 0;
        const pct = Math.max(0, Math.min(1, t / dur));
        if (m3s3Scrubber) {
          const pctStr = (pct * 100).toFixed(1);
          m3s3Scrubber.value = pctStr;
          m3s3Scrubber.style.setProperty('--pct', `${pctStr}%`);
        }
        if (m3s3Clock) m3s3Clock.textContent = `${t.toFixed(1)}s / ${dur.toFixed(1)}s`;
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
        if (m3s3LossSub) m3s3LossSub.textContent = `Flow matching loss · Action steps ${rngStr}`;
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
        const s3Dot = document.getElementById('m3s3Dot');
        if (winBox) {
          const cw = M3_S3_W - M3_S3_PL - M3_S3_PR;
          const ch3 = M3_S3_H - M3_S3_PT - M3_S3_PB;
          const ww = (20 / nSteps3) * cw;
          const wx = M3_S3_PL + pct * (cw - ww);
          const isSp = lossVal >= 1.25;
          winBox.setAttribute('x', wx.toFixed(1));
          winBox.setAttribute('stroke', isSp ? '#c4534d' : '#5D7FB8');
          winBox.setAttribute('fill', isSp ? 'rgba(196,83,77,0.22)' : 'rgba(93,127,184,0.18)');
          if (winLbl) {
            winLbl.setAttribute('x', Math.min(M3_S3_W - 108, wx).toFixed(1));
            winLbl.setAttribute('fill', isSp ? '#c4534d' : '#41649B');
          }
          if (s3Dot) {
            s3Dot.setAttribute('cx', (M3_S3_PL + pct * cw).toFixed(1));
            s3Dot.setAttribute('cy', (M3_S3_PT + (1 - Math.min(1, lossVal / 3.0)) * ch3).toFixed(1));
            s3Dot.setAttribute('stroke', isSp ? '#c4534d' : '#4770b3');
          }
        }
      }
    }

    function syncM3PlayIcons() {
      if (m3s1PlayIcon && m3s1VidClean) m3s1PlayIcon.innerHTML = m3s1VidClean.paused ? ICON_PLAY : ICON_PAUSE;
      if (m3s2PlayIcon && m3s2Vid) m3s2PlayIcon.innerHTML = m3s2Vid.paused ? ICON_PLAY : ICON_PAUSE;
      if (m3s3PlayIcon && m3s3VidWide) m3s3PlayIcon.innerHTML = m3s3VidWide.paused ? ICON_PLAY : ICON_PAUSE;
    }

    [m3s1VidClean, m3s2Vid, m3s3VidWide].forEach((v) => {
      if (!v) return;
      v.addEventListener('play', syncM3PlayIcons);
      v.addEventListener('pause', syncM3PlayIcons);
    });

    // Mini transport controls for Step 1, Step 2, Step 3
    if (m3s1PlayBtn && m3s1VidClean && m3s1VidNoisy) {
      m3s1PlayBtn.addEventListener('click', () => {
        if (m3s1VidClean.paused) {
          m3s1VidClean.play().catch(() => {}); m3s1VidNoisy.play().catch(() => {});
        } else {
          m3s1VidClean.pause(); m3s1VidNoisy.pause();
        }
        syncM3PlayIcons();
      });
    }
    if (m3s1Scrubber && m3s1VidClean && m3s1VidNoisy) {
      m3s1Scrubber.addEventListener('input', () => {
        const p = parseFloat(m3s1Scrubber.value) / 100;
        const d = m3s1VidClean.duration || 13.3;
        m3s1VidClean.currentTime = p * d;
        if (m3s1VidNoisy.readyState >= 1) m3s1VidNoisy.currentTime = p * d;
        syncModule3Telemetry();
      });
    }
    if (m3s1SpeedBtn && m3s1VidClean && m3s1VidNoisy) {
      m3s1SpeedBtn.addEventListener('click', () => {
        const nextRate = m3s1VidClean.playbackRate >= 1.5 ? 1 : 2;
        m3s1VidClean.playbackRate = nextRate;
        m3s1VidNoisy.playbackRate = nextRate;
        m3s1SpeedBtn.textContent = `${nextRate}×`;
      });
    }
    if (m3s2PlayBtn && m3s2Vid) {
      m3s2PlayBtn.addEventListener('click', () => {
        if (m3s2Vid.paused) m3s2Vid.play().catch(() => {});
        else m3s2Vid.pause();
        syncM3PlayIcons();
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
        if (activeMod === 3 && m3CurMode === 'idle') syncModule3Telemetry(meta.mediaTime);
        m3s2Vid.requestVideoFrameCallback(onStep2VideoFrame);
      };
      m3s2Vid.requestVideoFrameCallback(onStep2VideoFrame);
    }
    if (m3s2Scrubber && m3s2Vid) {
      m3s2Scrubber.addEventListener('input', () => {
        const p = parseFloat(m3s2Scrubber.value) / 100;
        const targetT = p * (m3s2Vid.duration || ((m3Data && m3Data.step2 ? m3Data.step2.series.length / (m3Data.step2.fps || 20) : 18.75)));
        m3s2Vid.currentTime = targetT;
        m3s2LastMediaTime = targetT;
        syncModule3Telemetry(targetT);
      });
    }
    if (m3s3PlayBtn && m3s3VidWide) {
      m3s3PlayBtn.addEventListener('click', () => {
        if (m3s3VidWide.paused) m3s3VidWide.play().catch(() => {});
        else m3s3VidWide.pause();
        syncM3PlayIcons();
      });
    }
    if (m3s3Scrubber && m3s3VidWide) {
      m3s3Scrubber.addEventListener('input', () => {
        const p = parseFloat(m3s3Scrubber.value) / 100;
        const d = m3s3VidWide.duration || 25.8;
        m3s3VidWide.currentTime = p * d;
        syncModule3Telemetry();
      });
    }
    if (m3s3SpeedBtn && m3s3VidWide) {
      m3s3SpeedBtn.addEventListener('click', () => {
        const nextRate = m3s3VidWide.playbackRate >= 1.5 ? 1 : 2;
        m3s3VidWide.playbackRate = nextRate;
        m3s3SpeedBtn.textContent = `${nextRate}×`;
      });
    }
    document.querySelectorAll('#m3s3SpikeChips .m3-spike-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!m3s3VidWide) return;
        const targetStep = Number(btn.dataset.step) || 0;
        const nSteps3 = (m3Data && m3Data.step3 && m3Data.step3.numSteps) || 517;
        const d = m3s3VidWide.duration || 25.8;
        const t = Math.max(0, Math.min(d - 0.1, (targetStep / nSteps3) * d));
        m3s3VidWide.currentTime = t;
        m3s3VidWide.play().catch(() => {});
        syncM3PlayIcons();
        syncModule3Telemetry();
      });
    });

    function syncModule3Videos() {
      const m3On = (activeMod === 3 && methodInView);
      const playNoise = m3On && m3CurMode === 'noise';
      const playIdle = m3On && m3CurMode === 'idle';
      const playFilter = m3On && m3CurMode === 'filter';

      if (playNoise) {
        if (m3s1VidClean) m3s1VidClean.play().catch(() => {});
        if (m3s1VidNoisy) m3s1VidNoisy.play().catch(() => {});
      } else {
        if (m3s1VidClean) m3s1VidClean.pause();
        if (m3s1VidNoisy) m3s1VidNoisy.pause();
      }

      if (playIdle) {
        if (m3s2Vid) m3s2Vid.play().catch(() => {});
      } else {
        if (m3s2Vid) m3s2Vid.pause();
      }

      if (playFilter) {
        if (m3s3VidWide) m3s3VidWide.play().catch(() => {});
      } else {
        if (m3s3VidWide) m3s3VidWide.pause();
      }
      syncM3PlayIcons();
    }

    function renderModule3(mode) {
      m3CurMode = mode || m3CurMode;
      m3Tabs.forEach((b) => b.classList.toggle('active', b.dataset.cur === m3CurMode));
      Object.keys(m3Panes).forEach((k) => {
        if (m3Panes[k]) m3Panes[k].classList.toggle('active', k === m3CurMode);
      });
      syncModule3Videos();
      syncModule3Telemetry();
    }

    m3Tabs.forEach((b) => b.addEventListener('click', () => renderModule3(b.dataset.cur)));
    renderModule3('noise');

    /* ===== Module Video Playback Coordination ===== */
    function syncPlaybackState() {
      if (m1FailVideo) {
        if (activeMod === 1 && methodInView && !m1UserPaused) {
          m1FailVideo.play().catch(() => {});
        } else {
          m1FailVideo.pause();
        }
        syncM1PlayIcon();
      }
      syncModule2Videos();
      syncModule3Videos();
    }

    observeVisibility(methodDetailStage, (visible) => {
      methodInView = visible;
      syncPlaybackState();
    });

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

    function rafLoop() {
      if (activeMod === 1) syncModule1UI();
      if (activeMod === 2) syncModule2Loop();
      if (activeMod === 3) syncModule3Telemetry();
      requestAnimationFrame(rafLoop);
    }

    selectModule(1);
    requestAnimationFrame(rafLoop);
  }

  /* ---------- 5. Real-World Showcase: Part 1 Aligned Repair Pairs + Part 2 Standalone Post-Trained VLA ---------- */
  function initRealWorldShowcase() {
    const ICON_PAUSE = '<rect x="2" y="1.5" width="2.8" height="9" rx="0.8"/><rect x="7.2" y="1.5" width="2.8" height="9" rx="0.8"/>';
    const ICON_PLAY = '<path d="M3 1.8L10.5 6L3 10.2V1.8Z"/>';

    /* ----- Part 1: Strictly Aligned Failure -> Code-Policy Repair Pairs (from official real-world demo) ----- */
    const RW_REPAIR_CATALOG = [
      {
        slug: 'water-pouring',
        label: 'Water pouring',
        prompt: 'Grasp the kettle handle, lift and align the spout, and pour water into the glass mug.',
        baseSr: 10,
        oursSr: 90,
        aspect4x3: false,
        failureModes: [
          {
            id: 'handle_grasp',
            label: 'Handle grasp: missed kettle handle',
            failVideo: 'assets/videos/rw_pouring_grasp_fail_aligned.mp4?v=72',
            repVideo: 'assets/videos/rw_pouring_grasp_repair_aligned.mp4?v=72'
          },
          {
            id: 'spout_alignment',
            label: 'Pouring alignment: spout off-center',
            failVideo: 'assets/videos/rw_pouring_align_fail_aligned.mp4?v=72',
            repVideo: 'assets/videos/rw_pouring_align_repair_aligned.mp4?v=72'
          }
        ]
      },
      {
        slug: 'corn-roasting',
        label: 'Corn roasting',
        prompt: 'Open the air fryer basket, place the corn inside, close the basket, and turn the timer knob.',
        baseSr: 30,
        oursSr: 100,
        aspect4x3: true,
        failureModes: [
          {
            id: 'corn_grasp',
            label: 'Corn grasp: object not secured',
            failVideo: 'assets/videos/rw_corn_grasp_fail_aligned.mp4?v=72',
            repVideo: 'assets/videos/rw_corn_grasp_repair_aligned.mp4?v=72'
          },
          {
            id: 'handle_collision',
            label: 'Door closing: handle collision during descent',
            failVideo: 'assets/videos/rw_corn_door_fail_aligned.mp4?v=72',
            repVideo: 'assets/videos/rw_corn_door_repair_aligned.mp4?v=72'
          }
        ]
      },
      {
        slug: 'tabletop-tidying',
        label: 'Tabletop tidying',
        prompt: 'Pick up the chili, snack pack, and scrubber from the table and place them into the bin.',
        baseSr: 50,
        oursSr: 100,
        aspect4x3: true,
        failureModes: [
          {
            id: 'scrubber_left_behind',
            label: 'Object collection: scrubber left behind',
            failVideo: 'assets/videos/rw_tidying_scrubber_fail_aligned.mp4?v=72',
            repVideo: 'assets/videos/rw_tidying_scrubber_repair_aligned.mp4?v=72'
          }
        ]
      }
    ];

    const repCard = document.getElementById('glanceRwStage') || document.getElementById('rwRepairStageCard');
    const repPairGrid = document.getElementById('rwRepairPairGrid');
    const repTaskSel = document.getElementById('rwRepTaskSelect');
    const repFmSel = document.getElementById('rwRepFmSelect');
    const rwTaskPrompt = document.getElementById('rwTaskPrompt');
    const rwTaskSr = document.getElementById('rwTaskSr');
    const rwTaskSrSub = document.getElementById('rwTaskSrSub');
    const rwTaskSrDelta = document.getElementById('rwTaskSrDelta');
    const repFailFrame = document.getElementById('rwRepFailFrame');
    const repAfterFrame = document.getElementById('rwRepAfterFrame');
    const repFailVid = document.getElementById('rwRepFailVideo');
    const repAfterVid = document.getElementById('rwRepAfterVideo');
    const repPlayBtn = document.getElementById('rwRepPlayBtn');
    const repPlayIcon = document.getElementById('rwRepPlayIcon');
    const repScrubber = document.getElementById('rwRepScrubber');
    const repClock = document.getElementById('rwRepClock');
    const repSpeedBtns = Array.from(document.querySelectorAll('#rwRepSpeedGroup .speed-btn'));

    if (repCard && repTaskSel && repFmSel && repFailVid && repAfterVid) {
      let repTaskIdx = 0;
      let repFmIdx = 0;
      let repTabActive = false;
      let repInView = false;
      let repPlaying = false;
      let repUserPaused = false;
      let repRate = 1;
      let repAllDoneSince = 0;

      const escH = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const safeD = (v, fb) => (v && Number.isFinite(v.duration) && v.duration > 0.05) ? v.duration : fb;
      const isVidEnd = (v) => Boolean(v && (v.ended || (Number.isFinite(v.duration) && v.duration > 0.12 && v.currentTime >= v.duration - 0.05)));
      const durFail = () => safeD(repFailVid, 3.0);
      const durAfter = () => safeD(repAfterVid, 6.0);
      const totDur = () => durFail() + durAfter();
      let repPhase = 'fail'; // 'fail' = playing left (right standby at 0), 'repair' = left failed+dimmed, playing right

      function updateRepIcon() {
        if (repPlayIcon) repPlayIcon.innerHTML = repPlaying ? ICON_PAUSE : ICON_PLAY;
      }

      function applyRepRate(r) {
        repRate = r;
        repFailVid.playbackRate = r;
        repAfterVid.playbackRate = r;
      }

      function seekRepPair(tSec, shouldPlay) {
        const dF = durFail();
        const dA = durAfter();
        const dt = dF + dA;
        const t = Math.max(0, Math.min(dt - 0.02, tSec));
        repAllDoneSince = 0;
        applyRepRate(repRate);

        if (t < dF - 0.04) {
          repPhase = 'fail';
          if (repFailVid.readyState >= 1 || t > 0) repFailVid.currentTime = Math.max(0, t);
          if (repAfterVid.readyState >= 1) repAfterVid.currentTime = 0;
          repAfterVid.pause();
          if (repFailFrame) repFailFrame.classList.remove('vid-finished');
          if (repAfterFrame) repAfterFrame.classList.remove('vid-finished');
          if (shouldPlay) repFailVid.play().catch(() => {});
          else repFailVid.pause();
        } else {
          repPhase = 'repair';
          const rT = Math.max(0, Math.min(dA - 0.04, t - dF));
          const afterDone = rT >= dA - 0.05;
          repFailVid.pause();
          if (repFailVid.readyState >= 1) repFailVid.currentTime = Math.max(0, dF - 0.04);
          if (repFailFrame) repFailFrame.classList.add('vid-finished');
          if (repAfterVid.readyState >= 1 || rT > 0) repAfterVid.currentTime = rT;
          if (repAfterFrame) repAfterFrame.classList.toggle('vid-finished', afterDone);
          if (shouldPlay && !afterDone) repAfterVid.play().catch(() => {});
          else repAfterVid.pause();
        }

        repPlaying = Boolean(shouldPlay);
        updateRepIcon();
        syncRepUI();
      }

      function pauseRepPair() {
        repPlaying = false;
        repAllDoneSince = 0;
        repFailVid.pause();
        repAfterVid.pause();
        updateRepIcon();
      }

      function currentGlobalTime() {
        const dF = durFail();
        const dA = durAfter();
        if (repPhase === 'fail') {
          return Math.min(dF, Number.isFinite(repFailVid.currentTime) ? repFailVid.currentTime : 0);
        }
        const rT = Math.min(dA, Number.isFinite(repAfterVid.currentTime) ? repAfterVid.currentTime : 0);
        return dF + rT;
      }

      function resumeRepPair() {
        const cur = currentGlobalTime();
        const dt = totDur();
        seekRepPair(cur >= dt - 0.08 ? 0 : cur, true);
      }

      function syncRepUI() {
        const dF = durFail();
        const dA = durAfter();
        const dt = dF + dA;

        // Sequential handoff: wait until Left finishes & shows Failed, then start Right!
        if (repPhase === 'fail' && isVidEnd(repFailVid)) {
          repPhase = 'repair';
          repFailVid.pause();
          if (repFailFrame) repFailFrame.classList.add('vid-finished');
          if (repAfterVid.readyState >= 1) repAfterVid.currentTime = 0;
          if (repPlaying) {
            applyRepRate(repRate);
            repAfterVid.play().catch(() => {});
          }
        }

        const curT = currentGlobalTime();
        if (repScrubber) repScrubber.value = (dt > 0 ? Math.max(0, Math.min(100, (curT / dt) * 100)) : 0).toFixed(1);
        if (repClock) repClock.textContent = `${curT.toFixed(1)}s / ${dt.toFixed(1)}s`;

        const leftDone = repPhase === 'repair' || isVidEnd(repFailVid);
        const rightDone = repPhase === 'repair' && isVidEnd(repAfterVid);
        if (repFailFrame) repFailFrame.classList.toggle('vid-finished', leftDone);
        if (repAfterFrame) repAfterFrame.classList.toggle('vid-finished', rightDone);

        if (repPlaying && leftDone && rightDone) {
          const now = performance.now();
          if (!repAllDoneSince) repAllDoneSince = now;
          else if (now - repAllDoneSince >= 950) {
            seekRepPair(0, true);
          }
        } else {
          repAllDoneSince = 0;
        }
      }

      function populateRepFms(tIdx, fIdx) {
        const task = RW_REPAIR_CATALOG[tIdx] || RW_REPAIR_CATALOG[0];
        repFmSel.innerHTML = task.failureModes.map((f, i) => `<option value="${i}">${escH(f.label)}</option>`).join('');
        repFmIdx = Math.max(0, Math.min(task.failureModes.length - 1, fIdx || 0));
        repFmSel.value = String(repFmIdx);
      }

      function loadRepPair(shouldPlay) {
        const task = RW_REPAIR_CATALOG[repTaskIdx] || RW_REPAIR_CATALOG[0];
        const fm = task.failureModes[repFmIdx] || task.failureModes[0];
        if (repPairGrid) repPairGrid.classList.toggle('aspect-4x3', Boolean(task.aspect4x3));

        if (rwTaskPrompt && task.prompt) {
          rwTaskPrompt.textContent = task.prompt;
          rwTaskPrompt.title = task.prompt;
        }
        if (rwTaskSr && Number.isFinite(Number(task.oursSr))) {
          const dSr = task.oursSr - task.baseSr;
          rwTaskSr.textContent = `${task.oursSr}%`;
          if (rwTaskSrSub) rwTaskSrSub.textContent = `from ${task.baseSr}%`;
          if (rwTaskSrDelta) {
            rwTaskSrDelta.textContent = `+${dSr}%`;
            rwTaskSrDelta.className = 'glance-sr-delta pos';
          }
        }

        if (repFailVid.getAttribute('src') !== fm.failVideo) {
          repFailVid.src = fm.failVideo;
          repFailVid.load();
        }
        if (repAfterVid.getAttribute('src') !== fm.repVideo) {
          repAfterVid.src = fm.repVideo;
          repAfterVid.load();
        }
        repUserPaused = !shouldPlay;
        seekRepPair(0, shouldPlay && repTabActive && repInView);
      }

      repTaskSel.innerHTML = RW_REPAIR_CATALOG.map((t, i) => `<option value="${i}">${escH(t.label)}</option>`).join('');
      populateRepFms(0, 0);

      repTaskSel.addEventListener('change', () => {
        repTaskIdx = Number(repTaskSel.value) || 0;
        populateRepFms(repTaskIdx, 0);
        loadRepPair(true);
      });

      repFmSel.addEventListener('change', () => {
        repFmIdx = Number(repFmSel.value) || 0;
        loadRepPair(true);
      });

      [repFailVid, repAfterVid].forEach((v) => {
        v.addEventListener('loadedmetadata', () => {
          v.playbackRate = repRate;
          if (v === repFailVid && repPhase === 'fail' && repPlaying && repTabActive && repInView && !isVidEnd(v)) {
            v.play().catch(() => {});
          } else if (v === repAfterVid) {
            if (repPhase === 'repair' && repPlaying && repTabActive && repInView && !isVidEnd(v)) {
              v.play().catch(() => {});
            } else {
              v.pause();
              v.currentTime = 0;
            }
          }
          syncRepUI();
        });
      });

      if (repPlayBtn) {
        repPlayBtn.addEventListener('click', () => {
          if (repPlaying) {
            repUserPaused = true;
            pauseRepPair();
          } else {
            repUserPaused = false;
            resumeRepPair();
          }
        });
      }

      if (repScrubber) {
        repScrubber.addEventListener('input', () => {
          const pct = Math.max(0, Math.min(1, parseFloat(repScrubber.value) / 100));
          seekRepPair(pct * totDur(), repPlaying);
        });
      }

      if (repSpeedBtns.length) {
        repSpeedBtns.forEach((b) => {
          b.addEventListener('click', () => {
            repSpeedBtns.forEach((x) => x.classList.toggle('active', x === b));
            applyRepRate(parseFloat(b.dataset.rate) || 1);
          });
        });
      }

      window.__setGlanceRwActive = (isActive, inView, restart) => {
        repTabActive = Boolean(isActive);
        repInView = Boolean(inView);
        if (!repTabActive || !repInView) {
          pauseRepPair();
        } else if (restart) {
          repUserPaused = false;
          seekRepPair(0, true);
        } else if (!repUserPaused) {
          resumeRepPair();
        }
      };

      function tickRepPair() {
        if (repTabActive) syncRepUI();
        requestAnimationFrame(tickRepPair);
      }

      loadRepPair(false);
      requestAnimationFrame(tickRepPair);
    }

    /* ----- Part 2: Post-Trained VLA Rollouts (with ProgressFlip-Style Stage Keyframe Selector) ----- */
    const TASKS = {
      pouring: {
        name: 'Water pouring',
        baseSpeed: 7,
        durHint: 13.7,
        poster: 'assets/images/rw_task3_frame1.png',
        wideVideo: 'assets/videos/rw_pouring_ours_wide.mp4',
        stages: [
          { t: 0.0,  title: '1. Approach kettle',   img: 'assets/images/rw_stages/pouring_s1.jpg' },
          { t: 7.0,  title: '2. Grasp handle',      img: 'assets/images/rw_stages/pouring_s2.jpg' },
          { t: 9.0,  title: '3. Lift & align spout', img: 'assets/images/rw_stages/pouring_s3.jpg' },
          { t: 11.5, title: '4. Pour into mug',     img: 'assets/images/rw_stages/pouring_s4.jpg' }
        ]
      },
      corn: {
        name: 'Corn roasting',
        baseSpeed: 7,
        durHint: 51.4,
        poster: 'assets/images/rw_task1_frame1.png',
        wideVideo: 'assets/videos/rw_corn_ours_wide.mp4',
        stages: [
          { t: 0.0,  title: '1. Pull open basket',  img: 'assets/images/rw_stages/corn_s1.jpg' },
          { t: 13.5, title: '2. Grasp corn',        img: 'assets/images/rw_stages/corn_s2.jpg' },
          { t: 26.0, title: '3. Place in fryer',    img: 'assets/images/rw_stages/corn_s3.jpg' },
          { t: 33.0, title: '4. Close basket',      img: 'assets/images/rw_stages/corn_s4.jpg' },
          { t: 43.0, title: '5. Turn timer knob',   img: 'assets/images/rw_stages/corn_s5.jpg' }
        ]
      },
      tidying: {
        name: 'Tabletop tidying',
        baseSpeed: 7,
        durHint: 17.7,
        poster: 'assets/images/rw_task2_frame1.png',
        wideVideo: 'assets/videos/rw_tidying_ours_wide.mp4',
        stages: [
          { t: 0.0,  title: '1. Pick up chili',     img: 'assets/images/rw_stages/tidying_s1.jpg' },
          { t: 6.0,  title: '2. Collect snack pack', img: 'assets/images/rw_stages/tidying_s2.jpg' },
          { t: 11.2, title: '3. Grasp scrubber',    img: 'assets/images/rw_stages/tidying_s3.jpg' },
          { t: 15.2, title: '4. Place all in bin',  img: 'assets/images/rw_stages/tidying_s4.jpg' }
        ]
      }
    };

    const autoStage = document.getElementById('rwAutoStage');
    const tabs = Array.from(document.querySelectorAll('#rwAutoTabs .tab-pill'));
    const mainPoster = document.getElementById('rwMainPoster');
    const mainVideo = document.getElementById('rwMainVideo');
    const mainCaption = document.getElementById('rwMainCaption');
    const clockEl = document.getElementById('rwClock');
    const scrubber = document.getElementById('rwScrubber');
    const stageTicksEl = document.getElementById('rwStageTicks');
    const phaseStripEl = document.getElementById('rwPhaseStrip');
    const playBtn = document.getElementById('rwPlayBtn');
    const speedBtns = Array.from(document.querySelectorAll('#rwSpeedGroup .speed-btn'));

    if (!mainVideo || !tabs.length) return;

    let currentTask = 'pouring';
    let rwInView = false;
    let rwUserPaused = false;
    let phaseBtns = [];

    function fmtSpeed(val) {
      const rounded = Math.round(val * 10) / 10;
      return Number.isInteger(rounded) ? `${rounded}×` : `${rounded.toFixed(1)}×`;
    }

    function fmtStageClock(sec) {
      const s = Math.max(0, Math.round(sec));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${m}:${String(r).padStart(2, '0')}`;
    }

    function updateRwSpeedLabels(baseSpeed) {
      speedBtns.forEach((b) => {
        const mult = parseFloat(b.dataset.rate) || 1;
        b.textContent = fmtSpeed(baseSpeed * mult);
      });
    }

    function renderRwTicks(task) {
      if (!stageTicksEl || !task || !task.stages) return;
      const dur = (Number.isFinite(mainVideo.duration) && mainVideo.duration > 0.5) ? mainVideo.duration : (task.durHint || 15);
      stageTicksEl.innerHTML = task.stages
        .filter((st) => st.t > 0.1 && st.t < dur - 0.1)
        .map((st) => `<span class="scrubber-tick" style="left:${((st.t / dur) * 100).toFixed(2)}%;"></span>`)
        .join('');
    }

    function syncActivePhase(curTime) {
      const task = TASKS[currentTask];
      if (!task || !task.stages || !phaseBtns.length) return;
      let activeIdx = 0;
      for (let i = 0; i < task.stages.length; i++) {
        if (curTime + 0.15 >= task.stages[i].t) activeIdx = i;
      }
      phaseBtns.forEach((btn, i) => btn.classList.toggle('on', i === activeIdx));
    }

    function renderPhaseStrip(task) {
      if (!phaseStripEl || !task || !task.stages) return;
      phaseStripEl.style.setProperty('--rw-cols', String(task.stages.length));
      phaseStripEl.innerHTML = task.stages.map((st, idx) => `
        <button class="rw-phase${idx === 0 ? ' on' : ''}" type="button" data-stage-idx="${idx}" data-t="${st.t}">
          <img src="${st.img}" alt="${st.title}" loading="lazy" />
          <b>${st.title}</b>
          <small>${fmtStageClock(st.t)}</small>
        </button>`).join('');
      phaseBtns = Array.from(phaseStripEl.querySelectorAll('.rw-phase'));
      phaseBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetT = parseFloat(btn.dataset.t) || 0;
          const hasVid = mainVideo.closest('.video-slot-host').classList.contains('has-video');
          if (hasVid) {
            const dur = Number.isFinite(mainVideo.duration) && mainVideo.duration > 0.5 ? mainVideo.duration : (task.durHint || 15);
            mainVideo.currentTime = Math.min(dur - 0.08, targetT);
            rwUserPaused = false;
            mainVideo.play().catch(() => {});
            syncActivePhase(targetT);
          }
        });
      });
    }

    function loadTask(key) {
      currentTask = key;
      const t = TASKS[key];
      tabs.forEach((b) => b.classList.toggle('active', b.dataset.task === key));

      if (mainCaption) mainCaption.textContent = t.name;
      if (mainPoster) mainPoster.src = t.poster;
      if (scrubber) scrubber.value = '0';
      if (clockEl) clockEl.textContent = `0.0s / ${(t.durHint || 0).toFixed(1)}s`;
      updateRwSpeedLabels(t.baseSpeed || 7);
      speedBtns.forEach((b) => b.classList.toggle('active', parseFloat(b.dataset.rate) === 1));
      mainVideo.playbackRate = 1;
      renderPhaseStrip(t);
      renderRwTicks(t);
      attachAutoVideo(mainVideo, t.wideVideo);
      rwUserPaused = false;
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
      if (clockEl && mainVideo.duration) {
        clockEl.textContent = `${mainVideo.currentTime.toFixed(1)}s / ${mainVideo.duration.toFixed(1)}s`;
      }
      renderRwTicks(TASKS[currentTask]);
      syncActivePhase(mainVideo.currentTime || 0);
      if (rwInView && !rwUserPaused) mainVideo.play().catch(() => {});
      updateRwPlayIcon();
    });
    mainVideo.addEventListener('play', updateRwPlayIcon);
    mainVideo.addEventListener('pause', updateRwPlayIcon);
    mainVideo.addEventListener('timeupdate', () => {
      if (!mainVideo.duration) return;
      const pct = (mainVideo.currentTime / mainVideo.duration) * 100;
      scrubber.value = pct.toFixed(1);
      clockEl.textContent = `${mainVideo.currentTime.toFixed(1)}s / ${mainVideo.duration.toFixed(1)}s`;
      syncActivePhase(mainVideo.currentTime);
    });
    mainVideo.addEventListener('seeked', () => {
      syncActivePhase(mainVideo.currentTime || 0);
    });

    scrubber.addEventListener('input', () => {
      const val = parseFloat(scrubber.value);
      const hasVid = mainVideo.closest('.video-slot-host').classList.contains('has-video');
      if (hasVid && mainVideo.duration) {
        mainVideo.currentTime = (val / 100) * mainVideo.duration;
      }
    });

    playBtn.addEventListener('click', () => {
      const hasVid = mainVideo.closest('.video-slot-host').classList.contains('has-video');
      if (hasVid) {
        if (mainVideo.paused) {
          rwUserPaused = false;
          mainVideo.play().catch(() => {});
        } else {
          rwUserPaused = true;
          mainVideo.pause();
        }
        updateRwPlayIcon();
      }
    });

    speedBtns.forEach((b) => {
      b.addEventListener('click', () => {
        const rate = parseFloat(b.dataset.rate);
        speedBtns.forEach((x) => x.classList.toggle('active', x === b));
        mainVideo.playbackRate = rate;
      });
    });

    observeVisibility(autoStage, (visible) => {
      rwInView = visible;
      if (!visible) {
        mainVideo.pause();
      } else if (!rwUserPaused && mainVideo.readyState >= 1) {
        mainVideo.play().catch(() => {});
      }
    });

    loadTask('pouring');
  }

  /* ---------- 6. Trajectory Adaptation Interactive Stepper ---------- */
  function initAblationStepper() {
    const DETAILS = [
      {
        badge: 'BASELINE · RAW CODE POLICIES',
        title: 'Raw code-policy data',
        sr: '0.0% SR',
        trajs: '120 trajectories',
        frames: '33,787 frames',
        desc: 'Deterministic code policies follow nearly identical trajectories with near-constant end-effector orientations and frequent stationary pauses (<strong>12.9%</strong> near-zero frames, frozen-base loss <strong>0.689</strong>). Even small prediction errors push the learned VLA into out-of-distribution states, collapsing standalone success to <strong>0.0%</strong>.',
        jumpCur: 'analysis',
        jumpLabel: 'View raw vs. processed analysis in Data Curation'
      },
      {
        badge: 'STEP 1 · COVERAGE EXPANSION',
        title: '+ Action noise injection',
        sr: '68.0% SR',
        trajs: '120 trajectories',
        frames: '32,443 frames',
        desc: 'Re-runs verified repair policies while injecting clipped discrete Ornstein–Uhlenbeck noise (&rho;&thinsp;=&thinsp;0.85, &sigma;&thinsp;=&thinsp;0.02, <em>c</em><sub>max</sub>&thinsp;=&thinsp;0.09 trans / 0.06 rot) into 6-DoF arm actions (leaving gripper commands unchanged). We execute clip(<em>a<sub>t</sub></em>&thinsp;+&thinsp;&eta;<sub><em>t</em></sub>) in the environment while recording the unperturbed nominal action <em>a<sub>t</sub></em> as the training target—lifting standalone VLA success from 0.0% to <strong>68.0%</strong>.',
        jumpCur: 'noise',
        jumpLabel: 'View Step 1 (Noise injection) in Data Curation'
      },
      {
        badge: 'STEP 2 · TEMPORAL ALIGNMENT',
        title: '+ Idle-frame removal',
        sr: '84.0% SR',
        trajs: '120 trajectories',
        frames: '31,243 frames',
        desc: 'Removes stationary pause frames below our motion thresholds (&le;1&thinsp;mm translation, &le;5&thinsp;mrad rotation, &le;0.1&thinsp;mm finger motion) while preserving all gripper transitions—cutting near-zero frames from <strong>12.9%</strong> to <strong>0.9%</strong> (vs. 0.8% VLA). Because removed pauses involve negligible motion (median 0.3–1.2&thinsp;mm vs. 5.6–7.9&thinsp;mm between active frames), remaining frames group directly into action chunks without recalculating actions, raising standalone VLA success to <strong>84.0%</strong>.',
        jumpCur: 'idle',
        jumpLabel: 'View Step 2 (Idle-frame removal) in Data Curation'
      },
      {
        badge: 'STEP 3 · DEFAULT PIPELINE (10% FILTER)',
        title: '+ Flow-matching loss filtering (10%)',
        sr: '95.0% SR',
        trajs: '108 / 120 trajectories',
        frames: '28,547 frames',
        desc: 'Scores each candidate trajectory over the retained frames of its corrective segment under the frozen base VLA\'s flow-matching loss (<em>s</em><sub>base</sub>(&tau;), <em>K</em>&thinsp;=&thinsp;4 equal temporal bins, <em>H</em>&thinsp;=&thinsp;50, 32 Monte Carlo samples) and discards the highest-loss 10% outlier trajectories (sharp detours, workspace-limit oscillations, or unnatural wrist flips)—retaining 108 of 120 trajectories and lifting standalone VLA success to <strong>95.0%</strong>.',
        jumpCur: 'filter',
        jumpLabel: 'View Step 3 (Flow matching loss filter) in Data Curation'
      }
    ];

    const cards = Array.from(document.querySelectorAll('#ablationSteps .ablation-step-card'));
    const detailBox = document.getElementById('ablationDetailBox');

    function jumpToDataCuration(curTab) {
      const m3Card = document.querySelector('#methodPoints .method-card[data-module="3"]');
      if (m3Card) m3Card.click();
      const subBtn = document.querySelector(`#m3SubTabs .m3-step-pill[data-cur="${curTab}"]`);
      if (subBtn) subBtn.click();
      const target = document.getElementById('methodDetailStage') || document.getElementById('method');
      if (target) {
        const y = target.getBoundingClientRect().top + window.scrollY - 82;
        window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      }
    }

    function renderDetail(item) {
      if (!detailBox || !item) return;
      detailBox.innerHTML = `
        <div class="ablation-detail-head">
          <span class="ablation-detail-badge">${item.badge}</span>
          <h4 class="ablation-detail-title">${item.title}</h4>
          <div class="ablation-detail-stats">
            <span class="ablation-stat-pill accent">${item.sr}</span>
            <span class="ablation-stat-pill">${item.trajs}</span>
            <span class="ablation-stat-pill">${item.frames}</span>
          </div>
        </div>
        <p class="ablation-detail-desc">${item.desc}</p>
        <div class="ablation-detail-foot">
          <button type="button" class="ablation-curation-link" data-jump-cur="${item.jumpCur}">
            <span>${item.jumpLabel}</span>
            <span aria-hidden="true">&rarr;</span>
          </button>
        </div>
      `;
    }

    const curationSection = document.getElementById('curation');
    if (curationSection) {
      curationSection.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-jump-cur]');
        if (btn && btn.dataset.jumpCur) {
          jumpToDataCuration(btn.dataset.jumpCur);
        }
      });
    }

    function selectStep(s) {
      cards.forEach((x) => x.classList.toggle('active', Number(x.dataset.step) === s));
      if (DETAILS[s]) renderDetail(DETAILS[s]);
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

    selectStep(3);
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

    const W = 420, H = 204;
    const pL = 50, pR = 16, pT = 30, pB = 30;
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
      const boxW = 48;
      let body = '';
      ORDER.forEach((g, i) => {
        const s = data[g];
        const c = COLORS[g];
        const cx = pL + colW * (i + 0.5);
        const yWlo = yOf(s.wlo), yWhi = yOf(s.whi);
        const yQ1 = yOf(s.q1), yQ3 = yOf(s.q3), yMed = yOf(s.median);
        const labelY = Math.max(16, yWhi - 8);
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
            <text x="${cx}" y="${H - 8}" text-anchor="middle" font-family="Inter, sans-serif" font-size="12.5" font-weight="600" fill="#32303c">${g}</text>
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
            <text x="${cx}" y="${H - 8}" text-anchor="middle" font-family="Inter, sans-serif" font-size="12.5" font-weight="600" fill="#32303c">${g}</text>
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

    renderBoxplot(hostD, DATA_D, 1.18, [0, 0.4, 0.8], (v) => v.toFixed(3));
    renderBoxplot(hostE, DATA_E, 0.155, [0, 0.05, 0.10, 0.15], (v) => v.toFixed(3));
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
      { label: 'LIBERO-10', base: 79.4, rft: 81.4, fullCode: 76.0, ours: 89.8, rftNote: '81.4%', fullCodeNote: '76.0%' },
      { label: 'MetaWorld-10', base: 80.4, rft: 85.2, fullCode: 86.2, ours: 90.6, rftNote: '85.2%', fullCodeNote: '86.2%' },
      { label: 'RoboCasa (3 tasks)', base: 0.0, rft: 0.0, fullCode: 30.0, ours: 30.0, rftNote: '0.0% (N/A)', fullCodeNote: '30.0% (equivalent under 0% base SR)' }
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
    const barW = 35;
    const gap = 8;

    let bars = '';
    groups.forEach((g, gi) => {
      const cx = padL + groupW * (gi + 0.5);
      const startX = cx - (barW * 4 + gap * 3) / 2;

      const items = [
        { key: 'Base checkpoint (π₀)', val: g.base, fill: '#819CC8', stroke: '#5D7FB8', text: g.base.toFixed(1), tip: `${g.base.toFixed(1)}%`, bold: false },
        { key: 'RFT', val: g.rft, fill: '#98B8A7', stroke: '#7AA38D', text: g.rft.toFixed(1), tip: g.rftNote, bold: false },
        { key: 'Full Code-Policy', val: g.fullCode, fill: '#D3A87C', stroke: '#B68452', text: g.fullCode.toFixed(1), tip: g.fullCodeNote, bold: false },
        { key: 'Agentic-Teacher', val: g.ours, fill: '#A898C2', stroke: '#7D63A8', text: g.ours.toFixed(1), tip: `${g.ours.toFixed(1)}%`, bold: true }
      ];

      items.forEach((it, bi) => {
        const bx = startX + bi * (barW + gap);
        const by = yOf(it.val);
        const bh = Math.max(2, yOf(0) - by);
        bars += `
          <g class="bar-hover-item" data-tip="${g.label} · ${it.key}: ${it.tip}">
            <rect x="${bx}" y="${by}" width="${barW}" height="${bh}" rx="5" fill="${it.fill}" stroke="${it.stroke}" stroke-width="${it.bold ? 1.6 : 1}" />
            <text x="${bx + barW / 2}" y="${by - 8}" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="${it.bold ? 13 : 12}" font-weight="${it.bold ? 700 : 600}" fill="${it.bold ? '#5E4787' : '#474454'}">${it.text}</text>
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
        note: 'The base &pi;<sub>0</sub> model achieves 79.4% average success, RFT adds only a small gain to 81.4%, and Full Code-Policy drops to 76.0% because replacing valid VLA prefixes with full code-policy trajectories increases trajectory length and widens distribution shift. In contrast, Agentic-Teacher raises average success to <strong>89.8%</strong> (+10.4%), improving or matching performance on <strong>9 of the 10</strong> tasks—led by <strong>two-moka-stove</strong> (<strong>24% &rarr; 94%</strong>), <strong>mug-pudding</strong> (<strong>70% &rarr; 84%</strong>), and <strong>cheese-butter</strong> (<strong>86% &rarr; 98%</strong>), with only a slight decrease on <em>book-caddy</em> (&minus;4%).',
        rows: [
          ['soup-tomato', 88, 94],
          ['cheese-butter', 86, 98],
          ['stove-moka', 86, 86],
          ['bowl-drawer', 96, 96],
          ['mugs-plates', 76, 80],
          ['book-caddy', 96, 92],
          ['mug-pudding', 70, 84],
          ['soup-cheese', 94, 96],
          ['two-moka-stove', 24, 94],
          ['mug-microwave', 78, 78]
        ],
        avg: [79.4, 89.8]
      },
      metaworld: {
        note: 'RFT improves average success from 80.4% to 85.2% and Full Code-Policy reaches 86.2%, whereas Agentic-Teacher achieves <strong>90.6%</strong> (+10.2%). It preserves near-perfect performance on the six tasks where base &pi;<sub>0</sub> already reaches 100% (98–100%), while substantially improving the remaining four tasks: <strong>reach-v3</strong> (<strong>40% &rarr; 84%</strong>), <strong>push-v3</strong> (<strong>58% &rarr; 84%</strong>), <strong>pick-place-v3</strong> (<strong>48% &rarr; 70%</strong>), and <strong>peg-insert-side-v3</strong> (<strong>58% &rarr; 70%</strong>).',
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
        note: 'On the three kitchen tasks, base &pi;<sub>0</sub> starts at <strong>0.0%</strong> success, leaving RFT with no successful rollouts to train on. By synthesizing and curating 184 code-policy trajectories across the three tasks, Agentic-Teacher lifts average success from 0.0% to <strong>30.0%</strong>, reaching <strong>48%</strong> on <em>CloseToasterOvenDoor</em>, <strong>30%</strong> on <em>VeggieDipPrep</em>, and <strong>12%</strong> on <em>ClearCuttingBoard</em>.',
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
      const padL = 208, padR = 148, padT = 24, padB = 34;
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
        const displayLabel = isAvg ? 'Average' : prettyTaskName(name);
        const y = padT + idx * rowH;
        const delta = ours - base;
        const pairStr = isAvg ? `${base.toFixed(1)}→${ours.toFixed(1)}` : `${base}→${ours}`;
        const deltaStr = (delta > 0 ? '+' : '') + (isAvg ? delta.toFixed(1) : delta);
        const deltaColor = delta > 0 ? '#368757' : delta < 0 ? '#B84A44' : '#7c778c';

        if (isAvg) {
          content += `<rect x="4" y="${y - 2}" width="${W - 8}" height="${rowH - 2}" rx="6" fill="#f2eef9" />`;
        }

        content += `<text x="${padL - 12}" y="${y + 17}" text-anchor="end" font-family="${isAvg ? 'Space Grotesk' : 'Inter'}, sans-serif" font-size="${isAvg ? 13 : 11.8}" font-weight="${isAvg ? 700 : 500}" fill="${isAvg ? '#5E4787' : '#32303c'}">${displayLabel}</text>`;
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

  /* ---------- 9. 3-Benchmark Per-Task Expandable Failure-Mode Table (from qh01 Audits & Paired 50-Seed Evals) ---------- */
  function initFmReductionTable() {
    const thead = document.getElementById('fmRedThead');
    const tbody = document.getElementById('fmRedTbody');
    const tabs = Array.from(document.querySelectorAll('#fmRedTabs .seg-btn'));
    const note = document.getElementById('fmRedNote');
    if (!thead || !tbody) return;

    const FM_BENCH_DATA = {
      libero: {
        name: 'LIBERO-10',
        maxModePct: 24.0,
        note: 'Fine-tuning eliminates almost all targeted stage-specific errors: on <em>two-moka-stove</em>, for example, handle misalignment (22.0%), first-pot approach obstruction (12.0%), second-pot transport deviation (12.0%), and first-pot setdown rotation (8.0%) all fall to 0.0%. Task rows report overall LIBERO-10 task failure rates over 50 held-out rollouts per task (89.8% average success); expandable rows show diagnosed base failure-mode reductions.',
        tasks: [
          {
            slug: 'two-moka-stove',
            task: 'Put both moka pots on the stove',
            beforeFail: 76.0,
            afterFail: 6.0,
            modes: [
              { name: 'Handle misalignment before grasp', before: 22.0, after: 0.0 },
              { name: 'First-pot approach obstruction', before: 12.0, after: 0.0 },
              { name: 'Second-pot transport deviation', before: 12.0, after: 0.0 },
              { name: 'First-pot setdown rotation', before: 8.0, after: 0.0 },
              { name: 'First-pot offset edge support', before: 8.0, after: 0.0 },
              { name: 'First-pot press against table', before: 2.0, after: 0.0 }
            ]
          },
          {
            slug: 'mugs-plates',
            task: 'Put white mug on left plate and yellow mug on right plate',
            beforeFail: 24.0,
            afterFail: 20.0,
            modes: [
              { name: 'White setdown terminated before stable placement', before: 14.0, after: 0.0 },
              { name: 'White mug offset support at setdown', before: 4.0, after: 2.0 },
              { name: 'White mug first grasp descent obstructed', before: 2.0, after: 0.0 }
            ]
          },
          {
            slug: 'cheese-butter',
            task: 'Put cream cheese box and butter in the basket',
            beforeFail: 14.0,
            afterFail: 2.0,
            modes: [
              { name: 'Butter approach obstruction', before: 8.0, after: 2.0 },
              { name: 'Basket-rim collision', before: 4.0, after: 0.0 },
              { name: 'Cheese slippage during transfer', before: 2.0, after: 0.0 }
            ]
          },
          {
            slug: 'stove-moka',
            task: 'Turn on the stove and put the moka pot on it',
            beforeFail: 14.0,
            afterFail: 14.0,
            modes: [
              { name: 'Open descent obstructed in moka/pan-handle corridor', before: 10.0, after: 4.0 },
              { name: 'Terminal descent ends before handle acquisition', before: 2.0, after: 0.0 },
              { name: 'Moka rotates within grasp during retained lift', before: 2.0, after: 0.0 }
            ]
          },
          {
            slug: 'mug-pudding',
            task: 'Put white mug on plate and chocolate pudding to the right',
            beforeFail: 30.0,
            afterFail: 16.0,
            modes: [
              { name: 'First pudding grasp fails to retain box for lift', before: 18.0, after: 4.0 },
              { name: 'Open-hand terminal approach obstructed before acquisition', before: 8.0, after: 2.0 }
            ]
          },
          {
            slug: 'soup-cheese',
            task: 'Put alphabet soup and cream cheese box in the basket',
            beforeFail: 6.0,
            afterFail: 4.0,
            modes: [
              { name: 'Incomplete soup-can release', before: 2.0, after: 0.0 },
              { name: 'Soup-can approach obstruction', before: 2.0, after: 0.0 },
              { name: 'Cheese approach obstruction', before: 2.0, after: 0.0 }
            ]
          },
          {
            slug: 'soup-tomato',
            task: 'Put alphabet soup and tomato sauce in the basket',
            beforeFail: 12.0,
            afterFail: 6.0,
            modes: [
              { name: 'Soup descent blocked above can', before: 6.0, after: 0.0 },
              { name: 'Soup approach obstructed by adjacent carton', before: 4.0, after: 2.0 },
              { name: 'Tomato closure deflects can and misses', before: 2.0, after: 0.0 }
            ]
          },
          {
            slug: 'bowl-drawer',
            task: 'Put black bowl in bottom drawer and close it',
            beforeFail: 4.0,
            afterFail: 4.0,
            modes: [
              { name: 'Drawer-closing push stalls at cabinet edge', before: 4.0, after: 0.0 }
            ]
          },
          {
            slug: 'book-caddy',
            task: 'Pick up book and place in back compartment of caddy',
            beforeFail: 4.0,
            afterFail: 8.0,
            modes: [
              { name: 'Open-hand descent pushes standing book before acquisition', before: 2.0, after: 0.0 }
            ]
          },
          {
            slug: 'mug-microwave',
            task: 'Put yellow-and-white mug in microwave and close it',
            beforeFail: 12.0,
            afterFail: 22.0,
            modes: [
              { name: 'Open-hand final descent obstructed at mug handle', before: 2.0, after: 2.0 }
            ]
          }
        ]
      },
      metaworld: {
        name: 'MetaWorld-10',
        maxModePct: 30.0,
        note: 'Paired 50-seed failure-mode recovery across all 4 base-failing MetaWorld-10 tasks (6 remaining tasks start at 100% base success); task rows report overall task failure rate.',
        tasks: [
          {
            slug: 'reach-v3',
            task: 'reach-v3',
            beforeFail: 60.0,
            afterFail: 16.0,
            modes: [
              { name: 'Close target pass followed by retreat', before: 30.0, after: 4.0 },
              { name: 'Offset approach turns away before close alignment', before: 18.0, after: 4.0 },
              { name: 'Prolonged near-target oscillation or stall', before: 12.0, after: 4.0 }
            ]
          },
          {
            slug: 'push-v3',
            task: 'push-v3',
            beforeFail: 42.0,
            afterFail: 16.0,
            modes: [
              { name: 'Misaligned push drives puck away from goal', before: 20.0, after: 6.0 },
              { name: 'Near-goal pass followed by overshoot or disengagement', before: 10.0, after: 2.0 },
              { name: 'Contact attempt produces no or weak puck motion', before: 12.0, after: 6.0 }
            ]
          },
          {
            slug: 'pick-place-v3',
            task: 'pick-place-v3',
            beforeFail: 52.0,
            afterFail: 30.0,
            modes: [
              { name: 'Gripper closes without establishing lifted puck grasp', before: 18.0, after: 8.0 },
              { name: 'Lifted puck follows off-target transport trajectory', before: 18.0, after: 10.0 },
              { name: 'Near-goal placement loses or carries puck away', before: 16.0, after: 8.0 }
            ]
          },
          {
            slug: 'peg-insert-side-v3',
            task: 'peg-insert-side-v3',
            beforeFail: 42.0,
            afterFail: 30.0,
            modes: [
              { name: 'Retained peg remains misaligned with side insertion', before: 18.0, after: 4.0 },
              { name: 'Lifted peg is dropped before insertion', before: 14.0, after: 8.0 },
              { name: 'Gripper closes without stable lifted peg grasp', before: 10.0, after: 6.0 }
            ]
          }
        ]
      },
      robocasa: {
        name: 'RoboCasa',
        maxModePct: 100.0,
        note: 'Paired 50-seed (seeds 7–56) failure-category recovery across all 3 RoboCasa tasks starting from 0.0% base success.',
        tasks: [
          {
            slug: 'CloseToasterOvenDoor',
            task: 'CloseToasterOvenDoor',
            beforeFail: 100.0,
            afterFail: 52.0,
            modes: [
              { name: 'Door approach misses latch trajectory and stalls before closing', before: 100.0, after: 52.0 }
            ]
          },
          {
            slug: 'VeggieDipPrep',
            task: 'VeggieDipPrep',
            beforeFail: 100.0,
            afterFail: 70.0,
            modes: [
              { name: 'Early departure / diffuse non-progress before completion', before: 58.0, after: 46.0 },
              { name: 'Grasp alignment misses target vegetable or bowl', before: 20.0, after: 12.0 },
              { name: 'Wrong-object acquisition / tray collision', before: 4.0, after: 0.0 },
              { name: 'Retained vegetable lost during lift and transfer', before: 10.0, after: 8.0 },
              { name: 'Grasp acquisition without retained lift', before: 2.0, after: 2.0 },
              { name: 'Other unlocalized base failures', before: 6.0, after: 2.0 }
            ]
          },
          {
            slug: 'ClearCuttingBoard',
            task: 'ClearCuttingBoard',
            beforeFail: 100.0,
            afterFail: 88.0,
            modes: [
              { name: 'Premature gripper opening before retention', before: 30.0, after: 24.0 },
              { name: 'Early drift away from cutting board', before: 52.0, after: 50.0 },
              { name: 'Grasp alignment offset on board object', before: 4.0, after: 2.0 },
              { name: 'Grasp retention / placement / premature stage transition', before: 6.0, after: 6.0 },
              { name: 'Other unlocalized base failures', before: 8.0, after: 6.0 }
            ]
          }
        ]
      }
    };

    const expandedSlugs = new Set();

    function esc(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function buildSubTable(row, maxPct) {
      const scaleMax = Math.max(10, maxPct || 40);
      const subRows = row.modes.map((m) => {
        const delta = +(m.after - m.before).toFixed(1);
        const wBefore = m.before > 0 ? Math.min(100, Math.max(5, (m.before / scaleMax) * 100)) : 0;
        const wAfter = m.after > 0 ? Math.min(100, Math.max(5, (m.after / scaleMax) * 100)) : 0;
        let badgeHtml = '';
        if (m.before > 0 && m.after === 0) {
          badgeHtml = `<span class="badge success">&minus;${Math.abs(delta).toFixed(1)}% &middot; ELIMINATED</span>`;
        } else if (delta < 0) {
          badgeHtml = `<span class="badge success">&minus;${Math.abs(delta).toFixed(1)}%</span>`;
        } else if (delta === 0) {
          badgeHtml = `<span class="mono-tag">0.0%</span>`;
        } else if (m.isNew) {
          badgeHtml = `<span class="badge fail">New +${delta.toFixed(1)}%</span>`;
        } else {
          badgeHtml = `<span class="badge fail">+${delta.toFixed(1)}%</span>`;
        }
        const afterStyle = delta <= 0 ? 'color:var(--at-dark);font-weight:700;' : 'color:#b44640;font-weight:700;';
        return `
          <tr>
            <td><div style="font-weight:600;color:${m.isNew ? 'var(--muted)' : 'var(--ink)'};">${esc(m.name)}</div></td>
            <td class="num">${m.before.toFixed(1)}%</td>
            <td class="num" style="${afterStyle}">${m.after.toFixed(1)}%</td>
            <td>
              <span class="fm-bar">
                <span class="fm-track"><span class="fm-fill-before" style="width:${wBefore}%;"></span><span class="fm-fill-after" style="width:${wAfter}%;"></span></span>
                ${badgeHtml}
              </span>
            </td>
          </tr>`;
      }).join('');

      return `
        <table class="fm-subtable">
          <thead>
            <tr>
              <th>Failure Mode</th>
              <th class="num">Before (%)</th>
              <th class="num">After (%)</th>
              <th>Reduction</th>
            </tr>
          </thead>
          <tbody>${subRows}</tbody>
        </table>`;
    }

    function render(view) {
      const bench = FM_BENCH_DATA[view] || FM_BENCH_DATA.libero;
      tabs.forEach((b) => b.classList.toggle('active', b.dataset.fmview === view));

      thead.innerHTML = `
        <tr>
          <th>Task (${esc(bench.name)})</th>
          <th class="num">Failure Modes</th>
          <th class="num">Before (%) &darr;</th>
          <th class="num">After (%) &darr;</th>
        </tr>`;

      tbody.innerHTML = bench.tasks.map((r) => {
        const isOpen = expandedSlugs.has(r.slug);
        const baseModeCount = r.modes.filter((m) => !m.isNew).length;
        const afterCls = r.afterFail <= r.beforeFail ? 'b' : 'drop';
        return `
          <tr class="fm-task-row ${isOpen ? 'expanded' : ''}" data-slug="${esc(r.slug)}">
            <td>
              <div style="font-weight: 600; color: var(--ink);"><span class="fm-chev">&#9656;</span>${esc(r.task)}</div>
            </td>
            <td class="num"><span class="mono-tag">${baseModeCount} ${baseModeCount === 1 ? 'mode' : 'modes'}</span></td>
            <td class="num">${r.beforeFail.toFixed(1)}%</td>
            <td class="num ${afterCls}">${r.afterFail.toFixed(1)}%</td>
          </tr>
          <tr class="fm-detail-row ${isOpen ? 'open' : ''}" data-detail-for="${esc(r.slug)}">
            <td colspan="4">${buildSubTable(r, bench.maxModePct)}</td>
          </tr>`;
      }).join('');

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
        });
      });

      if (note) note.innerHTML = bench.note;
    }

    tabs.forEach((b) => b.addEventListener('click', () => render(b.dataset.fmview)));
    render('libero');
  }

  /* ---------- 10. Redesigned Interactive Web-Native Analysis Charts & Rollout Videos ---------- */
  function buildInteractiveLineChart(host, opts) {
    const { series, xMax, yMax, xTicks, yTicks, xLabel, yLabel, xUnit, yUnit, callout } = opts;
    const W = opts.width || 460, H = opts.height || 248;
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
      grid += `<text x="${padL - 8}" y="${yy + 4}" text-anchor="end" font-family="Space Mono, monospace" font-size="11.2" fill="#6b667a">${yv}</text>`;
    }
    for (const xv of xTicks) {
      const xx = xOf(xv);
      grid += `<line x1="${xx}" y1="${yOf(0)}" x2="${xx}" y2="${yOf(0) + 4}" stroke="#9da6b8" stroke-width="1.2" />`;
      grid += `<text x="${xx}" y="${yOf(0) + 18}" text-anchor="middle" font-family="Space Mono, monospace" font-size="11.2" fill="#6b667a">${xv}</text>`;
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
      paths += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.dash ? 2.2 : 3.0}" stroke-linecap="round" stroke-linejoin="round" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''} />`;
      const last = s.points[s.points.length - 1];
      if (s.endLabel !== undefined) {
        const lx = xOf(last[0]);
        const ly = yOf(last[1]);
        paths += `<circle cx="${lx}" cy="${ly}" r="4.4" fill="${s.color}" stroke="#ffffff" stroke-width="1.6" />`;
        paths += `<rect x="${lx - 42}" y="${ly + (s.endDy || -18) - 12}" width="40" height="17" rx="5" fill="#ffffff" opacity="0.9" />`;
        paths += `<text x="${lx - 5}" y="${ly + (s.endDy || -18)}" text-anchor="end" font-family="Space Grotesk, sans-serif" font-size="12.6" font-weight="700" fill="${s.color}">${s.endLabel}</text>`;
      }
    });

    let calloutSvg = '';
    if (callout) {
      const cx = xOf(callout.x);
      const cy = yOf(callout.y);
      calloutSvg = `
        <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${yOf(0)}" stroke="${callout.color}" stroke-width="1.3" stroke-dasharray="4 3" opacity="0.75" />
        <circle cx="${cx}" cy="${cy}" r="4.6" fill="${callout.color}" stroke="#ffffff" stroke-width="1.8" />
        <rect x="${cx + 8}" y="${cy - 5}" width="${callout.w || 116}" height="22" rx="6" fill="#ffffff" stroke="${callout.color}" stroke-width="1.1" opacity="0.96" />
        <text x="${cx + 14}" y="${cy + 10}" font-family="Space Mono, monospace" font-size="10.4" font-weight="700" fill="${callout.color}">${callout.text}</text>`;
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
        <text x="${padL + cw / 2}" y="${H - 5}" text-anchor="middle" font-family="Inter, sans-serif" font-size="12.2" font-weight="600" fill="#474454">${xLabel}</text>
        <text x="14" y="${padT + ch / 2}" text-anchor="middle" transform="rotate(-90 14 ${padT + ch / 2})" font-family="Inter, sans-serif" font-size="12.2" font-weight="600" fill="#474454">${yLabel}</text>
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
    const f6Legend = document.getElementById('fig6Legend');
    const f6Cap = document.getElementById('fig6Caption');
    const f6Tabs = Array.from(document.querySelectorAll('#fig6Tabs .seg-btn'));

    function renderFig6(panel) {
      f6Tabs.forEach((b) => b.classList.toggle('active', b.dataset.panel === panel));
      if (panel === 'a') {
        f6Title.textContent = 'Sample efficiency vs. PPO';
        f6Legend.innerHTML = `
          <span class="legend-item"><span class="legend-swatch" style="background: #7D63A8;"></span>Agentic-Teacher (139)</span>
          <span class="legend-item"><span class="legend-swatch dashed" style="color: #5D7FB8;"></span>PPO (0)</span>`;
        f6Cap.innerHTML = 'When the base VLA starts at 0% success under sparse binary rewards, reinforcement learning faces a severe exploration bottleneck. Within <strong>400 environment attempts</strong> per task on two zero-success RoboCasa tasks (<em>ClearCuttingBoard</em> and <em>VeggieDipPrep</em>), PPO in RLinf-VLA fails to find any positive-reward trajectory (<strong>0</strong> successes), whereas Agentic-Teacher collects an average of <strong>139 successful trajectories</strong> per task (counting both failed and successful debugging rollouts) through failure diagnosis, skill reuse, and iterative code refinement.';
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
        f6Title.textContent = 'Per-task sample efficiency';
        f6Legend.innerHTML = `
          <span class="legend-item"><span class="legend-swatch" style="background: #7D63A8;"></span>Open middle drawer (336)</span>
          <span class="legend-item"><span class="legend-swatch" style="background: #5D7FB8;"></span>Clear cutting board (178)</span>
          <span class="legend-item"><span class="legend-swatch" style="background: #589474;"></span>Veggie dip prep (100)</span>`;
        f6Cap.innerHTML = 'Cumulative successful trajectories across tasks of varying difficulty over 400 environment attempts. On the simpler LIBERO-Goal <strong>Open middle drawer</strong> task (<strong>336</strong> successes), the agent quickly synthesizes a working policy; on the more complex RoboCasa tasks (<em>ClearCuttingBoard</em>, <strong>178</strong>; <em>VeggieDipPrep</em>, <strong>100</strong>), it spends more initial attempts tuning perception and control parameters before steadily accumulating successful trajectories.';
        buildInteractiveLineChart(f6Host, {
          xMax: 400, yMax: 400,
          xTicks: [0, 100, 200, 300, 400],
          yTicks: [0, 100, 200, 300, 400],
          xLabel: 'Attempts', yLabel: 'Success samples',
          xUnit: 'attempts', yUnit: ' samples',
          series: [
            { name: 'Open middle drawer', color: '#7D63A8', area: true, points: fig6.OpenMiddleDrawer, endLabel: '336', endDy: -10 },
            { name: 'Clear cutting board', color: '#5D7FB8', points: fig6.ClearCuttingBoard, endLabel: '178', endDy: -10 },
            { name: 'Veggie dip prep', color: '#589474', points: fig6.VeggieDipPrep, endLabel: '100', endDy: 16 }
          ]
        });
      }
    }

    f6Tabs.forEach((b) => b.addEventListener('click', () => renderFig6(b.dataset.panel)));
    renderFig6('a');

    // Role of References Card + Auto-Playing Repaired Trajectory Player
    const f7Host = document.getElementById('fig7ChartBox');
    const f7Title = document.getElementById('fig7Title');
    const f7VidBox = document.getElementById('fig7VideoBox');
    const f7Vid = document.getElementById('fig7Video');
    const f7VidBar = document.getElementById('fig7VideoBar');
    const f7PhotoCap = document.getElementById('fig7PhotoCap');
    const f7Cap = document.getElementById('fig7Caption');
    const f7Tabs = Array.from(document.querySelectorAll('#fig7Tabs .seg-btn'));
    let f7InView = false;
    let f7UserPaused = false;

    function syncF7VidUI() {
      if (!f7Vid || !f7VidBox) return;
      const isPlaying = !f7Vid.paused && !f7Vid.ended;
      f7VidBox.classList.toggle('playing', isPlaying);
    }

    if (f7VidBox && f7Vid) {
      f7VidBox.addEventListener('click', () => {
        if (f7Vid.paused) {
          f7UserPaused = false;
          f7Vid.play().catch(() => {});
        } else {
          f7UserPaused = true;
          f7Vid.pause();
        }
        syncF7VidUI();
      });
      f7Vid.addEventListener('play', syncF7VidUI);
      f7Vid.addEventListener('pause', syncF7VidUI);
      f7Vid.addEventListener('loadedmetadata', () => {
        if (f7InView && !f7UserPaused) f7Vid.play().catch(() => {});
        syncF7VidUI();
      });
      f7Vid.addEventListener('timeupdate', () => {
        if (f7VidBar && f7Vid.duration) {
          f7VidBar.style.width = `${((f7Vid.currentTime / f7Vid.duration) * 100).toFixed(1)}%`;
        }
      });
      observeVisibility(f7VidBox, (visible) => {
        f7InView = visible;
        if (!visible) {
          f7Vid.pause();
        } else if (!f7UserPaused) {
          f7Vid.play().catch(() => {});
        }
        syncF7VidUI();
      });
    }

    function renderFig7(panel) {
      f7Tabs.forEach((b) => b.classList.toggle('active', b.dataset.panel === panel));
      f7UserPaused = false;
      if (panel === 'a') {
        f7Title.textContent = 'Open middle drawer';
        if (f7Vid) {
          const src = 'assets/videos/demo/ref_open_middle_drawer.mp4';
          if (f7Vid.getAttribute('src') !== src) {
            f7Vid.pause();
            f7Vid.src = src;
            f7Vid.load();
          }
          if (f7InView) f7Vid.play().catch(() => {});
          if (f7VidBar) f7VidBar.style.width = '0%';
          syncF7VidUI();
        }
        if (f7PhotoCap) f7PhotoCap.textContent = 'Open middle drawer';
        f7Cap.innerHTML = 'On LIBERO-Goal middle-drawer opening, successful reference trajectories directly indicate the target handle\'s spatial location and pulling direction—reaching <strong>100%</strong> repair coverage in <strong>~49 min</strong> versus <strong>40.0%</strong> at 240 min without references.';
        buildInteractiveLineChart(f7Host, {
          xMax: 240, yMax: 108,
          xTicks: [0, 60, 120, 180, 240],
          yTicks: [0, 25, 50, 75, 100],
          xLabel: 'Repair time (min)', yLabel: 'Repair coverage (%)',
          xUnit: 'min', yUnit: '%',
          callout: { x: 49, y: 100, color: '#7D63A8', text: '100% in ~49 min', w: 102 },
          series: [
            { name: 'With reference', color: '#7D63A8', area: true, points: fig7.drawer_with_ref, endLabel: '100%', endDy: 16 },
            { name: 'Without reference', color: '#5D7FB8', dash: '6 4', points: fig7.drawer_no_ref, endLabel: '40%', endDy: -10 }
          ]
        });
      } else {
        f7Title.textContent = 'Pick and place';
        if (f7Vid) {
          const src = 'assets/videos/demo/ref_pick_and_place.mp4';
          if (f7Vid.getAttribute('src') !== src) {
            f7Vid.pause();
            f7Vid.src = src;
            f7Vid.load();
          }
          if (f7InView) f7Vid.play().catch(() => {});
          if (f7VidBar) f7VidBar.style.width = '0%';
          syncF7VidUI();
        }
        if (f7PhotoCap) f7PhotoCap.textContent = 'Pick and place';
        f7Cap.innerHTML = 'On LIBERO-Object pick-and-place, where failures stem from millimeter-level gripper misalignment, closed-loop execution feedback drives fine-tuning—reaching <strong>82.6%</strong> coverage without references vs. <strong>84.8%</strong> with references.';
        buildInteractiveLineChart(f7Host, {
          xMax: 360, yMax: 108,
          xTicks: [0, 90, 180, 270, 360],
          yTicks: [0, 25, 50, 75, 100],
          xLabel: 'Repair time (min)', yLabel: 'Repair coverage (%)',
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
