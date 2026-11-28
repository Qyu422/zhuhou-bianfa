/* ==========================================================================
   《诸侯纷争与变法运动》 · 主交互控制器 (app.js)
   包含：五幕导航、全景拖拽视差、古琴编钟泛音、文物3D探照台、井田沙盘、人物问对、稷下辩政、试剑闯关
   ========================================================================== */

(function () {
  const DATA = window.COURSE_DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const params = new URLSearchParams(location.search);
  if (params.has('noanim')) document.documentElement.classList.add('noanim');

  /* ==================== 1. WebAudio 雅乐泛音合成器（零外部音频依赖） ==================== */
  const SoundFX = (function () {
    let ctx = null;
    let enabled = true;
    const SCALE = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25]; // 宫商角徵羽

    function ensure() {
      if (!enabled) return null;
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
      }
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }

    function chime(idx = 2, vol = 0.055, dur = 0.9) {
      const c = ensure();
      if (!c) return;
      try {
        const now = c.currentTime;
        const osc = c.createOscillator();
        const over = c.createOscillator();
        const gain = c.createGain();
        const f = SCALE[idx % SCALE.length];
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        over.type = 'triangle';
        over.frequency.setValueAtTime(f * 2.0, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(vol, now + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        const g2 = c.createGain();
        g2.gain.value = 0.22;
        over.connect(g2);
        g2.connect(gain);
        osc.connect(gain);
        gain.connect(c.destination);

        osc.start(now);
        over.start(now);
        osc.stop(now + dur + 0.02);
        over.stop(now + dur + 0.02);
      } catch (_) {}
    }

    return {
      chime,
      toggle() { enabled = !enabled; if (enabled) chime(4, 0.06, 0.8); return enabled; },
      isEnabled: () => enabled
    };
  })();

  /* ==================== 2. 全局状态 ==================== */
  const isMobile = () => window.innerWidth <= 960;

  const state = {
    currentAct: 0,
    currentEraIdx: 1,
    tlTimer: null,
    tiltedMap: !isMobile(),
    ancientOn: false,
    visitedXianyang: new Set(),
    visitedJixia: new Set(),
    seenIntro2: false,
    seenIntro3: false,
    jingtianStep: 0,
    activeDebateIdx: 0,
    quizIdx: 0,
    quizSolved: new Set()
  };

  const ACT_TITLES = [
    '开卷 · 东周大变革导览',
    '第一幕 · 列国纷争与华夏认同',
    '第二幕 · 潜入前356年 · 秦都变法现场',
    '第三幕 · 潜入临淄 · 稷下学宫论道',
    '第四幕 · 历史脉络梳理与课堂试剑'
  ];

  /* ==================== 3. 幕切换与顶部 HUD ==================== */
  function switchAct(actIdx, skipIntro = false) {
    actIdx = Math.max(0, Math.min(4, Number(actIdx)));
    state.currentAct = actIdx;
    closeDialogue();
    closeModal();
    stopTimelinePlay();

    $$('.act-view').forEach((v, i) => v.classList.toggle('active', i === actIdx));
    $$('.rail-btn').forEach((b, i) => b.classList.toggle('active', i === actIdx));

    $('#hud-plaque-title').textContent = ACT_TITLES[actIdx];
    $('#top-hud').style.opacity = actIdx === 0 ? '0.92' : '1';

    updateHudTools();
    SoundFX.chime(actIdx + 1, 0.05, 0.85);

    if (actIdx === 2 && !state.seenIntro2 && !skipIntro && !params.has('noanim')) {
      state.seenIntro2 = true;
      openIntroModal(DATA.xianyangIntro);
    } else if (actIdx === 3 && !state.seenIntro3 && !skipIntro && !params.has('noanim')) {
      state.seenIntro3 = true;
      openIntroModal(DATA.jixiaIntro);
    }
  }

  function updateHudTools() {
    const box = $('#hud-dynamic-tools');
    box.innerHTML = '';
    const act = state.currentAct;

    if (act === 1) {
      const btnTilt = mkChip(state.tiltedMap ? '◇ 立体沙盘视角' : '□ 平面舆图视角', () => {
        state.tiltedMap = !state.tiltedMap;
        $('#atlas-board').classList.toggle('tilted', state.tiltedMap);
        updateHudTools();
      });
      btnTilt.classList.toggle('active', state.tiltedMap);

      const btnArt = mkChip('🏺 礼器与文物馆 (3)', () => openArtifactModal('ding'));

      const btnAncient = mkChip(state.ancientOn ? '🗺 收起宋刻禹迹图' : '🗺 叠映宋刻禹迹图', () => toggleAncient());
      btnAncient.classList.toggle('active', state.ancientOn);

      const btnMaps = mkChip('📜 古地图证史 (5)', () => openAncientMapModal());

      box.append(btnTilt, btnAncient, btnMaps, btnArt);
    } else if (act === 2) {
      const btnIntro = mkChip('📜 课标探究', () => openIntroModal(DATA.xianyangIntro));
      const btnArt = mkChip('🏺 检视变法实物', () => openArtifactModal('fangsheng'));
      const clue = document.createElement('span');
      clue.className = 'hud-chip';
      clue.innerHTML = `现场线索 <span class="clue-num">${state.visitedXianyang.size} / ${DATA.xianyangHotspots.length}</span>`;
      box.append(btnIntro, btnArt, clue);
    } else if (act === 3) {
      const btnIntro = mkChip('📜 课标探究', () => openIntroModal(DATA.jixiaIntro));
      const btnDebate = mkChip('⚔ 四家同台辩政', () => openDebateModal(0));
      const clue = document.createElement('span');
      clue.className = 'hud-chip';
      clue.innerHTML = `寻访诸子 <span class="clue-num">${state.visitedJixia.size} / ${DATA.jixiaHotspots.length}</span>`;
      box.append(btnIntro, btnDebate, clue);
    }
  }

  function mkChip(label, onClick) {
    const b = document.createElement('button');
    b.className = 'hud-chip';
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  /* 古图叠影：把宋刻《禹迹图》作为底卷压入沙盘 */
  function toggleAncient(force) {
    state.ancientOn = force === undefined ? !state.ancientOn : !!force;
    if (atlasInstance) atlasInstance.setAncient(state.ancientOn, 0.9);
    const cap = $('#ancient-caption');
    if (cap) cap.classList.toggle('show', state.ancientOn);
    SoundFX.chime(state.ancientOn ? 5 : 1, 0.05, 0.8);
    updateHudTools();
  }

  /* ==================== 4. 第一幕：舆图与时间轴 ==================== */
  let atlasInstance = null;

  function initAct1() {
    const svg = $('#eastzhou-map');
    $('#atlas-board').classList.toggle('tilted', state.tiltedMap);
    atlasInstance = window.AtlasEngine.init(svg, (stateKey) => {
      SoundFX.chime(3, 0.05, 0.7);
      openStateModal(stateKey);
    });

    const nodesBox = $('#tl-nodes');
    nodesBox.innerHTML = DATA.eras.map((e, i) => `
      <button class="tl-node" data-idx="${i}">
        <span class="dot"></span>
        <span class="yr">${e.year}</span>
        <span class="nm">${e.shortTitle}</span>
      </button>
    `).join('');

    $$('.tl-node', nodesBox).forEach(btn => {
      btn.addEventListener('click', () => {
        stopTimelinePlay();
        SoundFX.chime(Number(btn.dataset.idx), 0.05, 0.75);
        selectEra(Number(btn.dataset.idx));
      });
    });

    $('#tl-play').addEventListener('click', toggleTimelinePlay);
    selectEra(0);
  }

  function selectEra(idx) {
    idx = Math.max(0, Math.min(DATA.eras.length - 1, idx));
    state.currentEraIdx = idx;
    const era = DATA.eras[idx];

    $$('.tl-node').forEach((n, i) => n.classList.toggle('active', i === idx));
    atlasInstance.renderEra(era);

    const card = $('#era-card');
    card.innerHTML = `
      <div class="era-card-top">
        <span class="era-year-badge">${era.year}</span>
        <span class="era-tag-pill">${era.tag}</span>
      </div>
      <h3 class="era-headline">${era.headline}</h3>
      <p class="era-summary">${era.summary}</p>
      <div class="parchment-source-box">
        <span class="ps-label">原文史料</span>
        <p class="ps-quote">${era.sourceQuote}<span class="ps-cite">${era.sourceCite}</span></p>
      </div>
      <div class="era-interp"><strong>史料解读：</strong>${era.sourceNote}</div>
      ${era.artifactLink ? `<button class="era-artifact-cta" id="era-art-btn">🏺 ${era.artifactBtnText}</button>` : ''}
      <div class="era-hint-foot">✥ ${era.focusNote}</div>
    `;

    const artBtn = $('#era-art-btn', card);
    if (artBtn) artBtn.addEventListener('click', () => openArtifactModal(era.artifactLink));
  }

  function toggleTimelinePlay() {
    if (state.tlTimer) {
      stopTimelinePlay();
      return;
    }
    const btn = $('#tl-play');
    btn.classList.add('playing');
    btn.textContent = '❚❚';
    state.tlTimer = setInterval(() => {
      const next = (state.currentEraIdx + 1) % DATA.eras.length;
      SoundFX.chime(next, 0.04, 0.6);
      selectEra(next);
    }, 3600);
  }

  function stopTimelinePlay() {
    if (state.tlTimer) {
      clearInterval(state.tlTimer);
      state.tlTimer = null;
    }
    const btn = $('#tl-play');
    if (btn) {
      btn.classList.remove('playing');
      btn.textContent = '▶';
    }
  }

  function openStateModal(stateKey) {
    const st = DATA.states[stateKey];
    if (!st) return;
    openParchmentModal(`
      <span class="intro-badge">${st.badge}</span>
      <h3 class="intro-title">${st.name}</h3>
      <p style="font-size:13.5px;color:#665847;margin:-4px 0 14px;">
        <b>核心都城：</b>${st.capital} &nbsp;｜&nbsp; <b>存续纪年：</b>${st.period}
      </p>
      <p class="intro-lead" style="margin-bottom:16px;">${st.desc}</p>
      <div class="parchment-source-box">
        <span class="ps-label">文献钩沉</span>
        <p class="ps-quote">${st.quote}</p>
      </div>
    `);
  }

  /* ==================== 5. 全景拖拽引擎 (Act 2 & Act 3 · 兼容桌面鼠标与手机单指滑动) ==================== */
  function setupPanorama(wrapperEl, canvasEl) {
    let isDown = false;
    let startX = 0;
    let offset = 0;
    let moved = false;

    function clampOffset(val) {
      const vw = wrapperEl.clientWidth || window.innerWidth;
      const cw = canvasEl.offsetWidth || Math.max(vw * 1.42, 1480);
      const minX = Math.min(0, vw - cw);
      return Math.max(minX, Math.min(0, val));
    }

    function centerInitial() {
      const vw = wrapperEl.clientWidth || window.innerWidth;
      const cw = canvasEl.offsetWidth || Math.max(vw * 1.42, 1480);
      offset = clampOffset((vw - cw) * 0.45);
      canvasEl.style.transform = `translate3d(${offset}px, 0, 0)`;
    }

    wrapperEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.scene-hotspot, button')) return;
      isDown = true;
      moved = false;
      startX = e.clientX - offset;
      wrapperEl.classList.add('dragging');
      if (wrapperEl.setPointerCapture) {
        try { wrapperEl.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });

    wrapperEl.addEventListener('pointermove', (e) => {
      if (!isDown) return;
      const nx = clampOffset(e.clientX - startX);
      if (Math.abs(nx - offset) > 3) moved = true;
      offset = nx;
      canvasEl.style.transform = `translate3d(${offset}px, 0, 0)`;
    });

    function endDrag(e) {
      if (!isDown) return;
      isDown = false;
      wrapperEl.classList.remove('dragging');
      if (e && wrapperEl.releasePointerCapture) {
        try { wrapperEl.releasePointerCapture(e.pointerId); } catch (_) {}
      }
    }

    wrapperEl.addEventListener('pointerup', endDrag);
    wrapperEl.addEventListener('pointercancel', endDrag);

    window.addEventListener('resize', () => {
      offset = clampOffset(offset);
      canvasEl.style.transform = `translate3d(${offset}px, 0, 0)`;
    });

    requestAnimationFrame(centerInitial);
    return { wasDragged: () => moved, recenter: centerInitial };
  }

  function initAct2() {
    const canvas = $('#pano-xianyang-canvas');
    DATA.xianyangHotspots.forEach(h => {
      const btn = document.createElement('button');
      btn.className = 'scene-hotspot';
      btn.id = h.id;
      btn.style.left = h.x + '%';
      btn.style.top = h.y + '%';
      btn.innerHTML = `
        <span class="hs-ring"></span>
        <span class="hs-tag-box">
          <span class="hs-kicker">${h.tag}</span>
          <div class="hs-title">${h.label}</div>
          <div class="hs-sub">${h.sub}</div>
        </span>
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.visitedXianyang.add(h.id);
        btn.classList.add('visited');
        updateHudTools();
        SoundFX.chime(4, 0.055, 0.8);
        handleXianyangHotspot(h);
      });
      canvas.appendChild(btn);
    });
    setupPanorama($('#pano-xianyang'), canvas);

    $('#btn-xianyang-sandbox').addEventListener('click', () => openJingtianModal());
  }

  function handleXianyangHotspot(h) {
    closeDialogue();
    if (h.kind === 'npc') {
      openShangyangDialogue();
    } else if (h.kind === 'dossier') {
      openXianyangBackgroundModal();
    } else if (h.kind === 'sandbox') {
      openJingtianModal();
    } else if (h.kind === 'laws') {
      openLawsModal();
    } else if (h.kind === 'market') {
      openMarketCoinsModal();
    }
  }

  function initAct3() {
    const canvas = $('#pano-jixia-canvas');
    DATA.jixiaHotspots.forEach(h => {
      const btn = document.createElement('button');
      btn.className = 'scene-hotspot';
      btn.id = h.id;
      btn.style.left = h.x + '%';
      btn.style.top = h.y + '%';
      btn.innerHTML = `
        <span class="hs-ring"></span>
        <span class="hs-tag-box">
          <span class="hs-kicker">${h.tag}</span>
          <div class="hs-title">${h.label}</div>
          <div class="hs-sub">${h.sub}</div>
        </span>
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.visitedJixia.add(h.id);
        btn.classList.add('visited');
        updateHudTools();
        SoundFX.chime(5, 0.055, 0.85);
        if (h.kind === 'origin') {
          openBaijiaOriginModal();
        } else {
          openSageDialogue(h.sageId);
        }
      });
      canvas.appendChild(btn);
    });
    setupPanorama($('#pano-jixia'), canvas);

    $('#btn-jixia-debate').addEventListener('click', () => openDebateModal(0));
  }

  /* ==================== 6. 模态框与特色交互器 ==================== */
  const modalBackdrop = $('#modal-backdrop');
  const modalHolder = $('#modal-holder');

  function closeModal() {
    modalBackdrop.classList.remove('open');
    modalHolder.innerHTML = '';
  }

  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  function openParchmentModal(innerHtml, wide = false) {
    modalHolder.innerHTML = `
      <div class="parchment-modal ${wide ? 'wide' : ''}">
        <button class="modal-close" title="关闭">✕</button>
        ${innerHtml}
      </div>
    `;
    $('.modal-close', modalHolder).addEventListener('click', closeModal);
    modalBackdrop.classList.add('open');
  }

  function openIntroModal(intro) {
    openParchmentModal(`
      <span class="intro-badge">${intro.badge}</span>
      <h3 class="intro-title">${intro.title}</h3>
      <p class="intro-lead">${intro.lead}</p>
      <div class="intro-q-list">
        ${intro.questions.map((q, i) => `
          <div class="intro-q-item">
            <span class="qn">0${i + 1}</span>
            <div>${q}</div>
          </div>
        `).join('')}
      </div>
      <div style="text-align:right;">
        <button class="btn-primary-gold" id="intro-enter-btn">${intro.cta} →</button>
      </div>
    `);
    $('#intro-enter-btn', modalHolder).addEventListener('click', () => {
      SoundFX.chime(4, 0.06, 0.8);
      closeModal();
    });
  }

  /* ---- 0. 古地图证史 · 图版检视馆 ---- */
  function openAncientMapModal(startId) {
    const maps = DATA.ancientMaps || [];
    if (!maps.length) return;
    let activeId = startId || maps[0].id;

    modalHolder.innerHTML = `
      <div class="dark-museum-modal">
        <button class="modal-close" style="color:var(--ivory)" title="关闭">✕</button>
        <span class="gm-badge">史料实证 · 古地图</span>
        <h3 class="gm-title">五幅古地图里的“天下”</h3>
        <p class="gm-lead">
          从战国木板图、铜版陵园图，到汉初帛书地形图，再到宋人石刻的《禹迹图》《华夷图》——
          中国人画地图，先画山川骨架，再标州县城邑，最后写进“华夷”与“疆理”的秩序。
          看这五幅图，请始终追问三件事：<b>谁画的、什么时候画的、为什么画</b>。
        </p>
        <div class="gm-hero" id="gm-hero"></div>
        <div class="gm-gallery" id="gm-gallery"></div>
      </div>
    `;
    $('.modal-close', modalHolder).addEventListener('click', closeModal);
    modalBackdrop.classList.add('open');

    const heroBox = $('#gm-hero', modalHolder);
    const galleryBox = $('#gm-gallery', modalHolder);

    function paintHero() {
      const m = maps.find(x => x.id === activeId) || maps[0];
      heroBox.innerHTML = `
        <div class="gm-hero-img"><img src="${m.img}" alt="${m.name}"></div>
        <div class="gm-hero-info">
          <h4>${m.name}</h4>
          <div class="gm-sub">${m.era} · ${m.where}</div>
          <p>${m.desc}</p>
          <div class="gm-key">${m.key}</div>
        </div>
      `;
      $$('.gm-plate', galleryBox).forEach(b => b.classList.toggle('active', b.dataset.mid === m.id));
    }

    galleryBox.innerHTML = maps.map(m => `
      <button class="gm-plate${m.id === activeId ? ' active' : ''}" data-mid="${m.id}">
        <span class="gm-plate-thumb"><img src="${m.img}" alt="${m.name}"></span>
        <span class="gm-plate-cap"><b>${m.name}</b><span>${m.era.split(' · ')[0]}</span></span>
      </button>
    `).join('');

    $$('.gm-plate', galleryBox).forEach(btn => {
      btn.addEventListener('click', () => {
        activeId = btn.dataset.mid;
        SoundFX.chime(2, 0.04, 0.6);
        paintHero();
      });
    });

    paintHero();
  }

  /* ---- A. 出土实物 3D 检视馆（让实物活起来） ---- */
  function openArtifactModal(artId = 'ding') {
    const art = DATA.artifacts[artId] || DATA.artifacts.ding;
    let showingRubbing = false;
    let ladderIdx = 1;

    modalHolder.innerHTML = `
      <div class="dark-museum-modal">
        <button class="modal-close" style="color:var(--ivory)" title="关闭">✕</button>
        <div class="art-switcher-row">
          <button class="hud-chip ${art.id === 'ding' ? 'active' : ''}" data-aid="ding">① 新郑郑公·九鼎八簋</button>
          <button class="hud-chip ${art.id === 'plow_ox' ? 'active' : ''}" data-aid="plow_ox">② 春秋牛鼻牺尊与战国铁犁</button>
          <button class="hud-chip ${art.id === 'fangsheng' ? 'active' : ''}" data-aid="fangsheng">③ 秦·商鞅方升与拓片</button>
          ${art.rubbingImg ? `<button class="hud-chip" id="toggle-rubbing-btn" style="margin-left:auto;border-color:var(--vermilion-bright);color:#ffb3a8;">📜 切换墨拓片显影</button>` : ''}
        </div>

        <div class="artifact-layout">
          <div>
            <div class="artifact-stage-box" id="art-stage-box">
              <div class="artifact-tilt-card" id="art-tilt-card">
                <img id="art-main-img" src="${art.img}" alt="${art.name}">
                <div class="artifact-spotlight" id="art-spot"></div>
                <div id="art-pins-layer">
                  ${art.hotspots.map((hp, i) => `
                    <button class="art-pin ${i === 0 ? 'active' : ''}" data-pidx="${i}" style="left:${hp.x}%;top:${hp.y}%;">${i + 1}</button>
                  `).join('')}
                </div>
              </div>
            </div>
            <div class="art-pin-detail" id="art-pin-detail">
              <b style="color:var(--gold-bright);">【细节 ① · ${art.hotspots[0].label}】</b> ${art.hotspots[0].detail}
            </div>
            <div style="font-size:12px;color:var(--muted);margin-top:6px;">
              ✥ 移动鼠标可旋转器物光影探照灯 · 点击器物上数字标点检视考古细节
            </div>
          </div>

          <div style="background:linear-gradient(175deg,#f2e8d4,#e4d5b6);color:var(--ink-dark);padding:20px 22px;border:1px solid #b5955d;">
            <span class="ps-label">${art.coreTheme}</span>
            <h3 style="font-family:var(--serif);font-size:21px;margin:8px 0 4px;">${art.name}</h3>
            <div style="font-size:12px;color:var(--ink-muted);margin-bottom:12px;">${art.era} · ${art.museum}</div>
            <div class="parchment-source-box">
              <span class="ps-label">文献与铭文</span>
              <p class="ps-quote">${art.quote}<span class="ps-cite">${art.cite}</span></p>
            </div>
            <p style="font-size:13.5px;line-height:1.68;color:var(--ink-body);margin:0 0 10px;text-align:justify;">
              ${art.interpretation}
            </p>
            ${art.dingLadder ? `
              <div style="background:rgba(28,22,16,0.92);color:var(--ivory);padding:12px 14px;border:1px solid var(--gold);">
                <div style="font-size:12px;color:var(--gold-bright);margin-bottom:8px;font-weight:600;">交互验证：周代用鼎等级与政治权力下移</div>
                <div class="ding-sim-tabs" id="ding-sim-tabs">
                  ${art.dingLadder.map((ld, li) => `<button class="hud-chip ${li === 1 ? 'active' : ''}" data-li="${li}" style="padding:4px 10px;font-size:12px;">${ld.stage}</button>`).join('')}
                </div>
                <div id="ding-sim-body"></div>
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;

    $('.modal-close', modalHolder).addEventListener('click', closeModal);
    $$('[data-aid]', modalHolder).forEach(b => {
      b.addEventListener('click', () => {
        SoundFX.chime(2, 0.05, 0.7);
        openArtifactModal(b.dataset.aid);
      });
    });

    /* 3D 鼠标探照与微倾 */
    const stageBox = $('#art-stage-box', modalHolder);
    const tiltCard = $('#art-tilt-card', modalHolder);
    const spot = $('#art-spot', modalHolder);
    stageBox.addEventListener('pointermove', (e) => {
      const r = stageBox.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      spot.style.setProperty('--sx', (px * 100).toFixed(1) + '%');
      spot.style.setProperty('--sy', (py * 100).toFixed(1) + '%');
      const rx = ((0.5 - py) * 9).toFixed(2);
      const ry = ((px - 0.5) * 11).toFixed(2);
      tiltCard.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
    });
    stageBox.addEventListener('pointerleave', () => {
      tiltCard.style.transform = 'rotateX(0deg) rotateY(0deg)';
    });

    /* 器物细节标点 */
    $$('.art-pin', modalHolder).forEach(pin => {
      pin.addEventListener('click', () => {
        const idx = Number(pin.dataset.pidx);
        $$('.art-pin', modalHolder).forEach(p => p.classList.toggle('active', p === pin));
        const hp = art.hotspots[idx];
        $('#art-pin-detail', modalHolder).innerHTML = `<b style="color:var(--gold-bright);">【细节 ${idx + 1} · ${hp.label}】</b> ${hp.detail}`;
        SoundFX.chime(idx + 2, 0.05, 0.65);
      });
    });

    /* 商鞅方升墨拓片显影切换 */
    const rubBtn = $('#toggle-rubbing-btn', modalHolder);
    if (rubBtn) {
      rubBtn.addEventListener('click', () => {
        showingRubbing = !showingRubbing;
        $('#art-main-img', modalHolder).src = showingRubbing ? art.rubbingImg : art.img;
        $('#art-pins-layer', modalHolder).style.display = showingRubbing ? 'none' : 'block';
        rubBtn.textContent = showingRubbing ? '🏺 返回方升铜器原貌' : '📜 切换墨拓片显影';
        $('#art-pin-detail', modalHolder).innerHTML = showingRubbing
          ? `<b style="color:var(--gold-bright);">【上海博物馆藏 · 商鞅方升全形墨拓片】</b> 左侧竖行即前344年商鞅亲刻“十八年……大良造鞅，爰积十六尊五分尊之一为升”；中央大字为前221年秦始皇统一天下后加刻诏书：“廿六年，皇帝尽并兼天下诸侯……乃诏丞相状、绾，法度量则不壹嫌疑者，皆明壹之。”一器见证从商鞅变法到秦朝大一统的历史闭环！`
          : `<b style="color:var(--gold-bright);">【细节 ① · ${art.hotspots[0].label}】</b> ${art.hotspots[0].detail}`;
        SoundFX.chime(5, 0.055, 0.8);
      });
    }

    /* 九鼎等级对比阶梯 */
    if (art.dingLadder) {
      const renderDingSim = (li) => {
        ladderIdx = li;
        const d = art.dingLadder[li];
        const mkIcons = (cnt, isUsurp) => Array.from({ length: cnt }, (_, k) =>
          `<span class="ding-ico ${isUsurp && k >= 7 ? 'usurp' : ''}">鼎</span>`
        ).join('');
        $('#ding-sim-body', modalHolder).innerHTML = `
          <div style="font-size:13px;color:#ff9e92;font-family:var(--serif);margin-bottom:6px;">▶ ${d.rule}</div>
          <div class="ding-row"><span class="role">周天子</span><div class="ding-icons">${mkIcons(d.tianzi, false)}</div></div>
          <div class="ding-row"><span class="role">诸 侯</span><div class="ding-icons">${mkIcons(d.zhuhou, d.usurp !== 'none')}</div></div>
          <div class="ding-row"><span class="role">卿大夫</span><div class="ding-icons">${mkIcons(d.dafu, d.usurp === 'dafu')}</div></div>
          <div style="font-size:12px;color:var(--bone);margin-top:6px;">${d.note}</div>
        `;
      };
      $$('#ding-sim-tabs [data-li]', modalHolder).forEach(b => {
        b.addEventListener('click', () => {
          $$('#ding-sim-tabs [data-li]', modalHolder).forEach(x => x.classList.toggle('active', x === b));
          renderDingSim(Number(b.dataset.li));
          SoundFX.chime(Number(b.dataset.li) + 1, 0.045, 0.6);
        });
      });
      renderDingSim(ladderIdx);
    }

    modalBackdrop.classList.add('open');
  }

  /* ---- B. 井田制瓦解与“决裂阡陌”交互推演沙盘 ---- */
  function openJingtianModal() {
    openParchmentModal(`
      <div class="modal-head-flex">
        <div>
          <span class="intro-badge">交互沙盘 · 唯物史观动态推演</span>
          <h3 class="intro-title" style="margin:8px 0 2px;">从“方里而井”到“决裂阡陌”：土地制度之变</h3>
        </div>
        <button class="era-artifact-cta" id="jt-open-plow" style="width:auto;padding:8px 14px;">🐂 检视铁铧犁与牛鼻牺尊实物</button>
      </div>

      <div class="jt-tabs-row" id="jt-stage-btns">
        ${DATA.jingtianStages.map((st, i) => `
          <button class="q-pill ${i === state.jingtianStep ? 'active' : ''}" data-jti="${i}">
            ${st.era}
          </button>
        `).join('')}
      </div>

      <div class="jingtian-layout" id="jt-dynamic-body"></div>
    `, true);

    $('#jt-open-plow', modalHolder).addEventListener('click', () => openArtifactModal('plow_ox'));

    const renderJT = (idx) => {
      state.jingtianStep = idx;
      $$('#jt-stage-btns [data-jti]', modalHolder).forEach((b, i) => b.classList.toggle('active', i === idx));
      const st = DATA.jingtianStages[idx];
      $('#jt-dynamic-body', modalHolder).innerHTML = `
        <div>
          <div class="well-grid ${st.ridgeBroken ? 'broken' : ''}">
            ${st.cells.map(c => `
              <div class="well-cell ${c.type}">
                <b>${c.label}</b>
                <small>${c.sub}</small>
              </div>
            `).join('')}
          </div>
          <div style="text-align:center;font-size:12px;color:var(--ink-muted);margin-top:8px;">
            ${st.ridgeBroken ? '▲ 阡陌封疆已被铲除，公私田合一按亩征税' : '▲ “井”字形九宫沟洫田界示意图'}
          </div>
        </div>
        <div>
          <h4 style="font-family:var(--serif);font-size:21px;margin:0 0 10px;color:var(--vermilion);">${st.title}</h4>
          <div class="mc-item" style="margin-bottom:10px;"><b>生产工具（生产力）</b><p>${st.tools}</p></div>
          <div class="mc-item" style="margin-bottom:10px;"><b>土地形态（生产关系）</b><p>${st.landState}</p></div>
          <div class="mc-item" style="margin-bottom:12px;"><b>阶级关系演变</b><p>${st.classState}</p></div>
          <div style="padding:10px 14px;background:#1c1712;color:var(--gold-bright);font-family:var(--serif);font-size:14.5px;letter-spacing:0.06em;">
            唯物史观原理：生产力发展（铁犁牛耕） ➔ 生产关系变革（井田瓦解·土地私有） ➔ 上层建筑变革（新兴地主阶级推动变法）
          </div>
        </div>
      `;
    };

    $$('#jt-stage-btns [data-jti]', modalHolder).forEach(b => {
      b.addEventListener('click', () => {
        SoundFX.chime(Number(b.dataset.jti) + 2, 0.05, 0.7);
        renderJT(Number(b.dataset.jti));
      });
    });
    renderJT(state.jingtianStep);
  }

  /* ---- C. 变法背景与徙木立信档案 ---- */
  function openXianyangBackgroundModal() {
    openParchmentModal(`
      <span class="intro-badge">教学重点 · 多角度剖析变法必然性</span>
      <h3 class="intro-title">南门徙木立信 ＆ 战国变法运动兴起的原因</h3>
      <div class="parchment-source-box">
        <span class="ps-label">《史记·商君列传》· 徙木立信</span>
        <p class="ps-quote">令既具，未布，恐民之不信，已乃立三丈之木于国都市南门，募民有能徙置北门者予十金。民怪之，莫敢徙。复曰“能徙者予五十金”。有一人徙之，辄予五十金，以明不欺。卒下令。</p>
      </div>
      <div class="modal-grid-3">
        <div class="mc-item"><b>① 经济与阶级根源</b><p>铁犁牛耕推动井田瓦解、土地私有确立，新兴地主阶级要求废除奴隶主贵族世袭特权。</p></div>
        <div class="mc-item"><b>② 兼并战争现实压力</b><p>战国兼并惨烈，各国唯有“富国强兵”方能避免亡国灭种、进而在角逐中称雄。</p></div>
        <div class="mc-item"><b>③ 政治体制转型需求</b><p>打击宗法旧贵族势力，建立有利于君主集权的官僚与县制体系。</p></div>
      </div>
      <div style="background:rgba(138,108,62,0.11);padding:12px 16px;font-size:13.5px;line-height:1.65;">
        <b>列国变法潮流横向对比：</b>魏文侯任<b>李悝变法</b>（尽地力之教、编《法经》，魏国首强） · 楚悼王任<b>吴起变法</b>（明法审令、裁减冗官，悼王死后旧贵射杀吴起） · 秦孝公任<b>商鞅变法</b>（前356始，最为彻底，成效最卓著）。
      </div>
    `, true);
  }

  /* ---- D. 商鞅变法四维法令总卷 ---- */
  function openLawsModal() {
    openParchmentModal(`
      <div class="modal-head-flex">
        <div>
          <span class="intro-badge">商鞅变法（前356 / 前350）核心内容与评价</span>
          <h3 class="intro-title" style="margin:8px 0 0;">四维新法批阅卷 ＆ 史料实证探究</h3>
        </div>
        <button class="era-artifact-cta" id="laws-to-fs" style="width:auto;padding:8px 14px;">🏺 检视“商鞅方升”与拓片</button>
      </div>

      <div class="modal-grid-2" style="margin-bottom:14px;">
        ${DATA.shangyangLaws.map(lw => `
          <div style="background:rgba(255,252,245,0.72);border:1px solid rgba(138,108,62,0.35);padding:14px 16px;">
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
              <span class="seal-stamp">${lw.seal}</span>
              <b style="font-family:var(--serif);font-size:17px;color:var(--ink-dark);">${lw.domain} · ${lw.title}</b>
            </div>
            <ul style="margin:0 0 8px;padding-left:18px;font-size:13px;line-height:1.58;color:var(--ink-body);">
              ${lw.measures.map(m => `<li>${m}</li>`).join('')}
            </ul>
            <div style="font-size:12.5px;color:var(--vermilion);font-weight:600;">▶ 作用：${lw.effect}</div>
          </div>
        `).join('')}
      </div>

      <div class="modal-grid-2">
        <div class="parchment-source-box" style="margin:0;">
          <span class="ps-label">材料八 · 《战国策·秦策一》</span>
          <p class="ps-quote" style="font-size:13.5px;">商君治秦，法令至行，公平无私，罚不讳强大，赏不私亲近，法及太子，黥劓其傅。期年之后，道不拾遗，民不妄取，兵革大强，诸侯畏惧。</p>
        </div>
        <div class="era-interp" style="margin:0;">
          <strong>探究总结 · 特点与影响：</strong><br>
          <b>特点：</b>持续时间最长、涉及面最广、改革最为彻底。<br>
          <b>成效：</b>打击贵族特权，促进小农经济，秦国富国强兵，推动奴隶社会向封建社会及君主专制转型，为秦统一中国奠定基础（同时严刑峻法、连坐重赋亦埋下暴政隐患）。
        </div>
      </div>
    `, true);

    $('#laws-to-fs', modalHolder).addEventListener('click', () => openArtifactModal('fangsheng'));
  }

  /* ---- E. 临淄繁华与四大战国铸币图鉴 ---- */
  function openMarketCoinsModal() {
    openParchmentModal(`
      <span class="intro-badge">社会经济繁荣 · 商业都会与金属货币</span>
      <h3 class="intro-title">临淄车马如流 ＆ 战国四大货币体系</h3>
      <div class="parchment-source-box">
        <span class="ps-label">材料五 · 《史记·苏秦列传》</span>
        <p class="ps-quote">临淄甚富而实，其民无不吹竽鼓瑟，弹琴击筑，斗鸡走狗，六博蹋鞠者。临淄之途，车毂击，人肩摩，连衽成帷，举袂成幕，挥汗成雨，家殷人足，志高气扬。</p>
      </div>
      <p style="font-size:13.5px;color:var(--ink-body);margin:8px 0 14px;">
        <b>史料解读：</b>农业与手工业（冶铁、青铜、漆器、丝织）的发展推动了区域商业大都会（如齐都临淄、赵都邯郸、魏都大梁）空前繁荣，大商人吕不韦、范蠡崛起。但列国政权割据也导致货币形制各异，客观呼唤未来大一统的市场整合：
      </p>
      <div class="modal-grid-4" style="text-align:center;">
        <div class="mc-item" style="border-left:none;border-top:3px solid #4c7d6e;">
          <svg viewBox="0 0 120 90" width="96" height="72"><path d="M22,22 Q62,16 98,28 L92,42 Q58,34 32,38 L28,66 A10,10 0 1,1 18,66 Z" fill="#6b7f69" stroke="#2f3b2e" stroke-width="2"/><circle cx="23" cy="72" r="4" fill="#efe5d0"/></svg>
          <b>齐 · 燕：刀币</b><p>源于渔猎实用青铜削刀，“齐法化”流行东方</p>
        </div>
        <div class="mc-item" style="border-left:none;border-top:3px solid #7d684c;">
          <svg viewBox="0 0 120 90" width="96" height="72"><path d="M46,12 L74,12 L74,28 L86,34 L86,78 L68,66 L52,66 L34,78 L34,34 L46,28 Z" fill="#7c6b4f" stroke="#3b3020" stroke-width="2"/></svg>
          <b>三晋(韩赵魏)：布币</b><p>源于农具青铜铲“镈”，折射中原发达农耕</p>
        </div>
        <div class="mc-item" style="border-left:none;border-top:3px solid #9e2a22;">
          <svg viewBox="0 0 120 90" width="96" height="72"><circle cx="60" cy="45" r="30" fill="#8b6f47" stroke="#3b2c1a" stroke-width="2"/><rect x="51" y="36" width="18" height="18" fill="#efe5d0" stroke="#3b2c1a" stroke-width="1.5"/></svg>
          <b>秦国：圜钱(半两)</b><p>外圆内方便于穿绳流通，后成为秦统一全国币制</p>
        </div>
        <div class="mc-item" style="border-left:none;border-top:3px solid #5e6d82;">
          <svg viewBox="0 0 120 90" width="96" height="72"><ellipse cx="60" cy="46" rx="20" ry="28" fill="#6d6858" stroke="#2e2b24" stroke-width="2"/><circle cx="60" cy="28" r="3" fill="#efe5d0"/><path d="M52,44 Q60,38 68,44 M52,54 Q60,60 68,54" stroke="#2e2b24" stroke-width="2" fill="none"/></svg>
          <b>楚国：蚁鼻钱(铜贝)</b><p>沿袭南方海贝形态铸造，另通行黄金称量币“郢爰”</p>
        </div>
      </div>
    `, true);
  }

  /* ---- F. 百家争鸣成因与历史意义总卷 ---- */
  function openBaijiaOriginModal() {
    openParchmentModal(`
      <span class="intro-badge">教学难点突破 · 社会存在决定社会意识</span>
      <h3 class="intro-title">百家争鸣因何而起？又带来何种深远意义？</h3>
      <div class="modal-grid-2" style="margin-bottom:16px;">
        <div class="mc-item"><b>① 经济根源（根本原因）</b><p>铁犁牛耕推广，生产力飞跃，井田制崩溃，封建经济迅速兴起，为学术繁荣提供物质基础。</p></div>
        <div class="mc-item"><b>② 政治条件</b><p>分封宗法崩坏、列国争霸兼并激烈，各国统治者竞相礼贤下士（如齐国设稷下学宫），寻求治国强兵良策，舆论环境宽松。</p></div>
        <div class="mc-item"><b>③ 阶级基础</b><p>旧贵族没落，新兴地主阶级崛起；处于社会底层的<b>“士”阶层</b>空前活跃，纷纷著书立说干谒诸侯。</p></div>
        <div class="mc-item"><b>④ 文化教育条件</b><p>孔子等创办私学，打破“学在官府”的贵族文化垄断，培养了大批知识分子。</p></div>
      </div>
      <div style="background:#1c1712;color:var(--ivory);padding:16px 20px;border:1px solid var(--gold);">
        <div style="color:var(--gold-bright);font-family:var(--serif);font-size:17px;font-weight:700;margin-bottom:8px;">三大历史意义（课标必背核心）：</div>
        <p style="margin:0 0 6px;font-size:14px;">1. <b>性质定位：</b>是春秋战国社会大变革在意识形态上的反映，是中国历史上<b>第一次波澜壮阔的思想解放运动</b>。</p>
        <p style="margin:0 0 6px;font-size:14px;">2. <b>现实作用：</b>为新兴地主阶级登上历史舞台奠定了思想理论基础（法家更直接助力变法与秦统一）。</p>
        <p style="margin:0;font-size:14px;">3. <b>长远影响：</b>成为后世中华思想文化的<b>源头活水</b>（儒家孕育主流道德伦理、道家构筑哲学审美、法家塑造历代制度骨骼）。</p>
      </div>
    `, true);
  }

  /* ---- G. 稷下四家同台辩政模拟器 ---- */
  function openDebateModal(topicIdx = 0) {
    state.activeDebateIdx = topicIdx;
    const db = DATA.debates[topicIdx];

    modalHolder.innerHTML = `
      <div class="dark-museum-modal">
        <button class="modal-close" style="color:var(--ivory)" title="关闭">✕</button>
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap;padding-right:40px;">
          <span class="intro-badge">稷下辩政台 · 诸子活起来同台交锋</span>
          ${DATA.debates.map((d, i) => `
            <button class="hud-chip ${i === topicIdx ? 'active' : ''}" data-dbi="${i}">${d.topic}</button>
          `).join('')}
        </div>

        <div style="padding:12px 16px;background:rgba(197,166,110,0.12);border-left:3px solid var(--gold-bright);font-family:var(--serif);font-size:16px;color:var(--gold-bright);">
          👑 列国国君策问：${db.rulerAsk}
        </div>

        <div class="debate-grid">
          ${db.stances.map((st, si) => `
            <div class="debater-card ${si === 0 ? 'speaking' : ''}" data-si="${si}">
              <div class="debater-head">
                <img src="${st.portrait}" alt="${st.sage}">
                <div>
                  <div style="font-family:var(--serif);font-size:17px;font-weight:700;color:var(--gold-bright);">${st.sage}</div>
                  <div style="font-size:11.5px;color:#ff9d91;">${st.school} · ${st.badge}</div>
                </div>
              </div>
              <p class="debater-speech">${st.speech}</p>
            </div>
          `).join('')}
        </div>

        <div style="background:linear-gradient(175deg,#f2e8d4,#e4d5b6);color:var(--ink-dark);padding:15px 18px;border:1px solid #b5955d;">
          <div style="font-family:var(--serif);font-size:15.5px;font-weight:700;margin-bottom:10px;">${db.challenge.prompt}</div>
          <div class="db-opts-grid" id="db-opts">
            ${db.challenge.options.map((op, oi) => `<button class="quiz-opt" data-oi="${oi}" style="font-size:14px;padding:10px 12px;">${op}</button>`).join('')}
          </div>
          <div id="db-feedback" style="display:none;margin-top:10px;font-size:13.5px;color:var(--vermilion);font-weight:600;"></div>
        </div>
      </div>
    `;

    $('.modal-close', modalHolder).addEventListener('click', closeModal);
    $$('[data-dbi]', modalHolder).forEach(b => {
      b.addEventListener('click', () => {
        SoundFX.chime(3, 0.05, 0.7);
        openDebateModal(Number(b.dataset.dbi));
      });
    });

    $$('.debater-card', modalHolder).forEach(card => {
      card.addEventListener('click', () => {
        $$('.debater-card', modalHolder).forEach(c => c.classList.toggle('speaking', c === card));
        SoundFX.chime(Number(card.dataset.si) + 1, 0.045, 0.65);
      });
    });

    $$('#db-opts .quiz-opt', modalHolder).forEach(opt => {
      opt.addEventListener('click', () => {
        const oi = Number(opt.dataset.oi);
        const fb = $('#db-feedback', modalHolder);
        fb.style.display = 'block';
        if (oi === db.challenge.answer) {
          opt.classList.add('correct');
          fb.style.color = '#245e4b';
          fb.textContent = '✓ 辨析精准！' + db.challenge.explain;
          SoundFX.chime(5, 0.06, 0.9);
        } else {
          opt.classList.add('wrong');
          fb.style.color = 'var(--vermilion)';
          fb.textContent = '✕ 再细审其主张核心词——提示：留意阶级立场与关键字。';
          SoundFX.chime(0, 0.04, 0.4);
        }
      });
    });

    modalBackdrop.classList.add('open');
  }

  /* ==================== 7. 底部 RPG 人物跨时空问对台 ==================== */
  const npcDock = $('#npc-dialogue-dock');

  function closeDialogue() {
    npcDock.classList.remove('open');
  }

  function openShangyangDialogue() {
    const sy = DATA.shangyangDialogue;
    renderDialogueDock({
      name: sy.name,
      role: `${sy.role} · ${sy.era}`,
      portrait: sy.portrait,
      initialSpeech: sy.greeting,
      initialNote: '提示：点击下方任意问题向商鞅发问，探寻秦国变法立信与强兵之秘。',
      questions: sy.branches.map(b => ({ q: b.q, a: b.a, note: b.note }))
    });
  }

  function openSageDialogue(sageId) {
    const sg = DATA.sages[sageId];
    if (!sg) return;
    renderDialogueDock({
      name: sg.name,
      role: `${sg.school} · ${sg.era} ｜ 传世经典：${sg.work}`,
      portrait: sg.portrait,
      initialSpeech: sg.greeting,
      initialNote: `核心主张：【${sg.coreKeywords.join(' · ')}】 ｜ 阶级属性：${sg.classTag}`,
      questions: sg.qa.map(item => ({
        q: item.q,
        a: item.a,
        note: `核心关键词：${sg.coreKeywords.join(' · ')} （点击右上或底部按钮可发起“四家同台辩政”）`
      }))
    });
  }

  function renderDialogueDock(cfg) {
    npcDock.innerHTML = `
      <div class="npc-portrait-frame">
        <img src="${cfg.portrait}" alt="${cfg.name}">
      </div>
      <div class="npc-body">
        <button class="modal-close" id="npc-close-btn" style="color:var(--ivory);top:12px;right:14px;">✕</button>
        <div class="npc-header">
          <img class="npc-mobile-avatar" src="${cfg.portrait}" alt="${cfg.name}">
          <div>
            <div class="npc-name">${cfg.name}</div>
            <div class="npc-role">${cfg.role}</div>
          </div>
        </div>
        <p class="npc-speech" id="npc-speech-txt">${cfg.initialSpeech}</p>
        <div class="npc-note" id="npc-note-txt">${cfg.initialNote}</div>
        <div class="npc-questions">
          ${cfg.questions.map((item, idx) => `<button class="npc-q-btn" data-qidx="${idx}">${item.q}</button>`).join('')}
        </div>
      </div>
    `;

    $('#npc-close-btn', npcDock).addEventListener('click', closeDialogue);
    $$('.npc-q-btn', npcDock).forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.qidx);
        const item = cfg.questions[idx];
        $$('.npc-q-btn', npcDock).forEach(b => b.classList.toggle('active', b === btn));
        $('#npc-speech-txt', npcDock).textContent = item.a;
        $('#npc-note-txt', npcDock).textContent = item.note;
        SoundFX.chime(idx + 2, 0.05, 0.75);
      });
    });

    npcDock.classList.add('open');
  }

  /* ==================== 8. 第四幕：梳理曲线 · 矩阵 · 试剑真题 ==================== */
  function initAct4() {
    /* Sub-tabs */
    $$('.synth-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.stab;
        $$('.synth-tab').forEach(t => t.classList.toggle('active', t === tab));
        $$('.synth-panel').forEach(p => p.classList.toggle('active', p.id === 'spanel-' + target));
        SoundFX.chime(3, 0.05, 0.7);
      });
    });

    /* 4A: 变革曲线 */
    const deck = $('#curve-deck');
    const heights = ['310px', '365px', '420px', '480px', '540px'];
    const curveSvg = `
      <svg class="curve-svg-bg" viewBox="0 0 1000 500" preserveAspectRatio="none">
        <defs>
          <linearGradient id="cLineGrad" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stop-color="#c5a66e" stop-opacity="0.25"/>
            <stop offset="65%" stop-color="#e6cb94" stop-opacity="0.85"/>
            <stop offset="100%" stop-color="#de5040" stop-opacity="0.95"/>
          </linearGradient>
        </defs>
        <path d="M 80,260 C 280,235 520,145 920,28" fill="none" stroke="url(#cLineGrad)" stroke-width="3" stroke-dasharray="8 6"/>
        <circle cx="100" cy="256" r="5" fill="#e6cb94"/><circle cx="300" cy="214" r="5" fill="#e6cb94"/>
        <circle cx="500" cy="162" r="5.5" fill="#e6cb94"/><circle cx="700" cy="96" r="6" fill="#de5040"/>
        <circle cx="900" cy="34" r="7" fill="#de5040"/>
      </svg>
    `;
    deck.innerHTML = curveSvg + DATA.curveStages.map((cs, i) => `
      <div class="curve-card ${i === 3 ? 'highlight' : ''}" style="--ch:${heights[i]}">
        <div>
          <div class="cc-top">
            <span class="cc-tag">${cs.tag}</span>
            <span class="cc-span">${cs.span}</span>
          </div>
          <div class="cc-title">${cs.title}</div>
          <ul class="cc-list">
            ${cs.points.map(p => `<li>${p}</li>`).join('')}
          </ul>
        </div>
        <div style="font-size:11px;color:var(--ink-muted);text-align:right;margin-top:8px;">STAGE ${cs.idx}</div>
      </div>
    `).join('');

    /* 4B: 四维唯物史观矩阵 */
    $('#matrix-grid').innerHTML = DATA.synthesisMatrix.map(col => `
      <div class="matrix-col">
        <span class="mc-badge">${col.badge}</span>
        <h4 class="mc-title">${col.category}</h4>
        ${col.items.map(it => `
          <div class="mc-item">
            <b>${it.k}</b>
            <p>${it.v}</p>
          </div>
        `).join('')}
      </div>
    `).join('');

    /* 4C: 试剑真题 */
    renderQuiz(0);
  }

  function renderQuiz(qIdx) {
    state.quizIdx = qIdx;
    const q = DATA.quizzes[qIdx];
    const box = $('#quiz-container');
    const isSolved = state.quizSolved.has(q.id);

    box.innerHTML = `
      <div class="quiz-top-row">
        <div class="quiz-progress-pills">
          ${DATA.quizzes.map((item, i) => `
            <button class="q-pill ${i === qIdx ? 'active' : ''} ${state.quizSolved.has(item.id) ? 'done' : ''}" data-qi="${i}">
              第 ${i + 1} 题 ${state.quizSolved.has(item.id) ? '✓' : ''}
            </button>
          `).join('')}
        </div>
        <div style="font-size:13px;color:var(--ink-muted);font-weight:600;">
          已通关：<span style="color:var(--vermilion);font-size:16px;">${state.quizSolved.size}</span> / ${DATA.quizzes.length}
        </div>
      </div>

      <div style="font-size:12.5px;color:var(--vermilion);font-weight:700;letter-spacing:0.1em;margin-bottom:6px;">${q.num}</div>
      <div class="quiz-body">
        <div class="quiz-main">
          <p class="quiz-stem">${q.stem}</p>
          <div class="quiz-opts" style="${q.mapImg ? 'grid-template-columns:1fr;' : ''}">
            ${q.options.map((opt, oi) => `
              <button class="quiz-opt ${isSolved && oi === q.answer ? 'correct' : ''}" data-oi="${oi}">${opt}</button>
            `).join('')}
          </div>
        </div>
        ${q.mapImg ? `<div class="quiz-map-box"><img src="${q.mapImg}" alt="战国形势图"></div>` : ''}
      </div>
      <div class="quiz-explain" id="quiz-exp" style="display:${isSolved ? 'block' : 'none'};">
        <strong style="color:var(--vermilion);">【史料精析】</strong> ${q.explain}
      </div>
    `;

    $$('[data-qi]', box).forEach(b => {
      b.addEventListener('click', () => {
        SoundFX.chime(2, 0.045, 0.6);
        renderQuiz(Number(b.dataset.qi));
      });
    });

    $$('.quiz-opt', box).forEach(opt => {
      opt.addEventListener('click', () => {
        const oi = Number(opt.dataset.oi);
        if (oi === q.answer) {
          opt.classList.add('correct');
          state.quizSolved.add(q.id);
          SoundFX.chime(5, 0.065, 0.95);
          renderQuiz(qIdx);
        } else {
          opt.classList.add('wrong');
          const exp = $('#quiz-exp', box);
          exp.style.display = 'block';
          exp.innerHTML = `<strong style="color:var(--vermilion);">【审题提示】</strong> 此项不合题意，请结合时代特征再加甄别！`;
          SoundFX.chime(0, 0.04, 0.4);
        }
      });
    });
  }

  /* ==================== 9. 全局微尘金烬粒子画布 ==================== */
  function initAmbientCanvas() {
    const cv = $('#ambient-fx');
    const cx = cv.getContext('2d');
    let W = 0, H = 0;
    const pts = [];

    function resize() {
      W = cv.width = window.innerWidth;
      H = cv.height = window.innerHeight;
    }
    window.addEventListener('resize', resize);
    resize();

    for (let i = 0; i < 42; i++) {
      pts.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.7 + Math.random() * 1.6,
        vx: -0.15 - Math.random() * 0.25,
        vy: -0.12 - Math.random() * 0.30,
        a: 0.14 + Math.random() * 0.35,
        p: Math.random() * 6.28
      });
    }

    if (params.has('noanim')) return;

    function tick() {
      cx.clearRect(0, 0, W, H);
      for (const p of pts) {
        p.p += 0.018;
        p.x += p.vx + Math.sin(p.p) * 0.12;
        p.y += p.vy;
        if (p.x < -10) p.x = W + 10;
        if (p.y < -10) p.y = H + 10;
        const alpha = p.a * (0.65 + 0.35 * Math.sin(p.p * 1.8));
        cx.fillStyle = `rgba(228, 198, 140, ${alpha.toFixed(3)})`;
        cx.beginPath();
        cx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        cx.fill();
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ==================== 10. 启动初始化与 URL 深链支持 ==================== */
  function boot() {
    initAct1();
    initAct2();
    initAct3();
    initAct4();
    initAmbientCanvas();

    /* 导航轨与封面按钮 */
    $$('.rail-btn').forEach((btn, idx) => {
      btn.addEventListener('click', () => switchAct(idx));
    });
    $$('[data-go-act]').forEach(el => {
      el.addEventListener('click', () => switchAct(Number(el.dataset.goAct)));
    });

    /* 顶部音效与全屏 */
    const soundBtn = $('#btn-sound');
    soundBtn.addEventListener('click', () => {
      const on = SoundFX.toggle();
      soundBtn.textContent = on ? '♪ 雅乐' : '✕ 静音';
    });
    $('#btn-fullscreen').addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
      } else {
        document.exitFullscreen && document.exitFullscreen();
      }
    });

    /* 键盘快捷键 */
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeModal();
        closeDialogue();
      }
    });

    /* 解析查询参数用于精准定位或自动化校验 */
    const qAct = params.get('act');
    const qEra = params.get('era');
    const qModal = params.get('modal');
    const qTab = params.get('tab');

    if (qAct !== null) {
      switchAct(Number(qAct), true);
    } else {
      switchAct(0, true);
    }

    if (qEra !== null) selectEra(Number(qEra));
    if (params.get('ancient') === '1') toggleAncient(true);
    if (qTab) {
      const t = $(`.synth-tab[data-stab="${qTab}"]`);
      if (t) t.click();
    }
    if (qModal) {
      if (qModal.startsWith('artifact:')) openArtifactModal(qModal.split(':')[1]);
      else if (qModal === 'jingtian') openJingtianModal();
      else if (qModal === 'laws') openLawsModal();
      else if (qModal === 'market') openMarketCoinsModal();
      else if (qModal === 'shangyang') openShangyangDialogue();
      else if (qModal.startsWith('sage:')) openSageDialogue(qModal.split(':')[1]);
      else if (qModal === 'debate') openDebateModal(0);
      else if (qModal === 'ancientmaps') openAncientMapModal();
      else if (qModal === 'intro2') openIntroModal(DATA.xianyangIntro);
    }
  }

  window.addEventListener('DOMContentLoaded', boot);
})();
