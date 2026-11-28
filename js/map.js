/* ==========================================================================
   《诸侯纷争与变法运动》 · 东周列国动态时空古舆图引擎 (SVG 2.5D Atlas)
   支持：六阶段疆域演变、三家分晋裂变动画、繻葛射王轨迹、华夏交融粒子流、点击调档
   ========================================================================== */

window.AtlasEngine = (function () {
  const NS = 'http://www.w3.org/2000/svg';

  /* 1200 x 780 古舆图坐标系（西起陇西，东至大海，北抵阴山辽东，南及江南会稽） */
  const COAST_LAND = `
    M 0,0 L 960,0
    L 955,48 L 912,82 L 882,66 L 842,46 L 802,68 L 784,112 L 810,152 L 848,162
    L 892,146 L 948,158 L 982,175 L 942,216 L 884,238 L 870,285 L 915,355
    L 962,430 L 998,478 L 965,492 L 946,515 L 985,535 L 962,578 L 938,635
    L 908,710 L 885,780 L 0,780 Z
  `;

  /* 主要水系 */
  const RIVERS = [
    {
      id: 'rv-yellow',
      name: '黄 河',
      labelPos: [380, 128],
      width: 4.2,
      d: 'M 75,345 C 135,315 178,265 215,195 C 242,140 265,96 325,92 C 388,88 438,94 462,126 C 480,152 475,225 470,295 C 466,352 462,390 482,402 C 525,412 595,392 655,358 C 718,322 768,255 812,182'
    },
    {
      id: 'rv-wei',
      name: '渭水',
      labelPos: [298, 392],
      width: 2.4,
      d: 'M 175,395 C 245,405 335,408 475,400'
    },
    {
      id: 'rv-fen',
      name: '汾水',
      labelPos: [534, 255],
      width: 2.1,
      d: 'M 548,182 C 538,242 522,312 472,368'
    },
    {
      id: 'rv-huai',
      name: '淮 水',
      labelPos: [742, 464],
      width: 2.6,
      d: 'M 575,478 C 655,472 755,458 912,425'
    },
    {
      id: 'rv-han',
      name: '汉水',
      labelPos: [485, 512],
      width: 2.5,
      d: 'M 365,468 C 448,492 528,538 618,588'
    },
    {
      id: 'rv-yangtze',
      name: '长 江',
      labelPos: [518, 636],
      width: 4.6,
      d: 'M 110,655 C 225,622 330,638 438,612 C 518,592 585,615 648,595 C 725,570 808,528 968,484'
    }
  ];

  /* 山脉纹理坐标 */
  const MOUNTAINS = [
    { name: '阴 山', pts: [[285,72],[320,65],[358,70],[395,66],[430,74]] },
    { name: '太行山', pts: [[588,185],[580,222],[572,260],[564,298],[556,335]] },
    { name: '秦 岭', pts: [[265,442],[308,448],[352,445],[396,448],[438,442]] },
    { name: '泰 山', pts: [[785,292],[812,286],[836,294]] }
  ];

  /* 战国北边长城 */
  const GREAT_WALLS = [
    'M 195,285 L 255,220 L 325,175 L 405,155', // 秦长城
    'M 435,122 L 515,112 L 595,118',           // 赵长城
    'M 645,105 L 745,82 L 855,65 L 925,88'     // 燕长城
  ];

  /* 疆域多边形定义 */
  const TERRITORIES = {
    early_chunqiu: [
      { key: 'zhou', label: '周王畿', cx: 536, cy: 398, color: '#d4af63', opacity: 0.34, d: 'M 506,384 L 574,380 L 584,418 L 516,428 Z' },
      { key: 'zheng', label: '郑', cx: 616, cy: 428, color: '#c44a38', opacity: 0.32, d: 'M 578,404 L 648,398 L 664,436 L 650,462 L 590,458 Z' },
      { key: 'qi', label: '齐(姜齐)', cx: 828, cy: 262, color: '#4d7c8a', opacity: 0.24, d: 'M 706,244 L 780,204 L 852,182 L 912,180 L 936,192 L 918,214 L 866,240 L 856,288 L 816,306 L 754,300 Z' },
      { key: 'jin', label: '晋', cx: 528, cy: 272, color: '#6b7d5c', opacity: 0.24, d: 'M 468,188 L 548,166 L 598,196 L 608,264 L 598,340 L 540,370 L 478,356 L 462,262 Z' },
      { key: 'qin', label: '秦', cx: 272, cy: 368, color: '#7a6348', opacity: 0.24, d: 'M 166,332 L 262,306 L 358,318 L 432,342 L 452,384 L 438,412 L 360,436 L 268,442 L 214,430 L 172,402 Z' },
      { key: 'chu', label: '楚', cx: 614, cy: 546, color: '#8a4f48', opacity: 0.22, d: 'M 486,470 L 600,460 L 700,468 L 744,518 L 736,600 L 640,642 L 538,632 L 490,568 Z' },
      { key: 'yan', label: '燕', cx: 706, cy: 116, color: '#5c6b82', opacity: 0.2, d: 'M 630,78 L 716,58 L 806,52 L 858,72 L 850,116 L 796,152 L 720,168 L 652,162 Z' }
    ],
    chunqiu5: [
      { key: 'qi', label: '齐(齐桓公)', cx: 826, cy: 250, color: '#3e8896', opacity: 0.38, hegemon: true, d: 'M 696,236 L 772,198 L 846,176 L 906,180 L 930,194 L 912,216 L 860,242 L 850,290 L 810,312 L 738,304 Z' },
      { key: 'jin', label: '晋(晋文公)', cx: 534, cy: 258, color: '#6c8c58', opacity: 0.38, hegemon: true, d: 'M 452,168 L 548,144 L 608,178 L 620,262 L 612,352 L 540,384 L 464,370 L 444,248 Z' },
      { key: 'chu', label: '楚(楚庄王)', cx: 620, cy: 556, color: '#a8463c', opacity: 0.38, hegemon: true, d: 'M 452,462 L 600,450 L 722,452 L 782,498 L 792,598 L 700,660 L 558,668 L 464,618 L 438,538 Z' },
      { key: 'wu_yue', label: '吴 · 越', cx: 888, cy: 540, color: '#4d8a72', opacity: 0.38, hegemon: true, d: 'M 796,462 L 890,452 L 936,478 L 948,540 L 922,610 L 852,646 L 800,606 L 786,528 Z' },
      { key: 'qin', label: '秦(秦穆公)', cx: 278, cy: 368, color: '#8c6f48', opacity: 0.28, d: 'M 170,318 L 272,296 L 372,310 L 446,332 L 464,386 L 450,418 L 372,442 L 268,448 L 214,436 L 166,408 Z' },
      { key: 'zhou', label: '周', cx: 516, cy: 384, color: '#d4af63', opacity: 0.26, d: 'M 500,380 L 568,378 L 574,418 L 506,424 Z' }
    ],
    split_jin: [
      { key: 'zhao', label: '赵', cx: 560, cy: 194, color: '#5b8266', opacity: 0.44, splitNew: true, d: 'M 446,140 L 566,118 L 652,138 L 672,204 L 640,262 L 560,272 L 480,256 L 440,204 Z' },
      { key: 'wei', label: '魏', cx: 582, cy: 322, color: '#7b6894', opacity: 0.44, splitNew: true, d: 'M 468,266 L 560,276 L 640,278 L 700,300 L 706,352 L 658,392 L 584,388 L 498,372 L 464,318 Z' },
      { key: 'han', label: '韩', cx: 590, cy: 424, color: '#c46a3b', opacity: 0.44, splitNew: true, d: 'M 518,378 L 640,374 L 690,404 L 682,452 L 588,466 L 520,452 Z' },
      { key: 'qi', label: '齐(田氏代齐)', cx: 826, cy: 254, color: '#3e8896', opacity: 0.4, splitNew: true, d: 'M 698,238 L 774,200 L 848,178 L 908,182 L 932,196 L 914,218 L 862,244 L 852,292 L 812,314 L 740,306 Z' },
      { key: 'qin', label: '秦', cx: 276, cy: 372, color: '#6b5b47', opacity: 0.26, d: 'M 162,300 L 280,282 L 388,300 L 452,336 L 466,392 L 452,424 L 370,450 L 262,456 L 206,442 L 158,406 Z' },
      { key: 'chu', label: '楚', cx: 632, cy: 562, color: '#8f443b', opacity: 0.26, d: 'M 436,470 L 600,456 L 736,456 L 822,494 L 830,604 L 716,668 L 556,672 L 450,620 L 428,536 Z' },
      { key: 'yan', label: '燕', cx: 752, cy: 114, color: '#526882', opacity: 0.26, d: 'M 634,74 L 724,54 L 812,50 L 866,72 L 856,116 L 800,152 L 726,170 L 656,164 Z' }
    ],
    warring7: [
      { key: 'qin', label: '秦', cx: 282, cy: 372, color: '#9e362b', opacity: 0.42, d: 'M 156,278 L 288,256 L 396,282 L 452,320 L 470,392 L 458,426 L 372,452 L 262,458 L 202,444 L 150,418 Z' },
      { key: 'zhao', label: '赵', cx: 564, cy: 192, color: '#588264', opacity: 0.36, d: 'M 440,132 L 566,110 L 668,132 L 686,200 L 650,268 L 564,280 L 478,264 L 436,198 Z' },
      { key: 'wei', label: '魏', cx: 588, cy: 326, color: '#796592', opacity: 0.36, d: 'M 470,272 L 566,282 L 650,286 L 708,308 L 714,362 L 664,400 L 582,396 L 496,378 L 466,326 Z' },
      { key: 'han', label: '韩', cx: 596, cy: 426, color: '#bf6c3d', opacity: 0.36, d: 'M 514,384 L 638,380 L 688,410 L 680,458 L 584,472 L 516,456 Z' },
      { key: 'qi', label: '齐', cx: 828, cy: 252, color: '#3b8291', opacity: 0.38, d: 'M 694,240 L 772,198 L 846,174 L 910,180 L 934,196 L 916,220 L 864,246 L 854,294 L 812,318 L 736,308 Z' },
      { key: 'yan', label: '燕', cx: 764, cy: 110, color: '#4f6888', opacity: 0.36, d: 'M 638,70 L 730,50 L 820,46 L 874,68 L 864,114 L 806,152 L 732,172 L 660,166 Z' },
      { key: 'chu', label: '楚', cx: 658, cy: 578, color: '#8a4940', opacity: 0.36, d: 'M 446,466 L 600,452 L 752,452 L 860,468 L 918,506 L 922,594 L 864,666 L 730,700 L 592,694 L 468,642 L 432,554 Z' }
    ]
  };

  /* 重要都城与历史地标 */
  const CITIES = [
    { id: 'haojing', name: '镐京', x: 346, y: 406, state: 'qin', eras: ['e770'] },
    { id: 'luoyi', name: '洛邑(洛阳)', x: 542, y: 404, state: 'zhou', capital: true, eras: ['e770','e707','echunqiu','e403','ezhanguo','ehuaxia'] },
    { id: 'xinzheng', name: '新郑/繻葛', x: 614, y: 424, state: 'zheng', eras: ['e770','e707','echunqiu','e403','ezhanguo'] },
    { id: 'linzi', name: '临淄', x: 828, y: 268, state: 'qi', capital: true, eras: ['e770','echunqiu','e403','ezhanguo','ehuaxia'] },
    { id: 'qufu', name: '曲阜(鲁)', x: 772, y: 356, state: 'qi', eras: ['echunqiu','ezhanguo'] },
    { id: 'xianyang', name: '咸阳', x: 336, y: 392, state: 'qin', capital: true, eras: ['e403','ezhanguo','ehuaxia'] },
    { id: 'handan', name: '邯郸', x: 626, y: 246, state: 'zhao', capital: true, eras: ['e403','ezhanguo','ehuaxia'] },
    { id: 'daliang', name: '大梁', x: 664, y: 374, state: 'wei', capital: true, eras: ['e403','ezhanguo','ehuaxia'] },
    { id: 'ji', name: '蓟', x: 726, y: 142, state: 'yan', capital: true, eras: ['e770','e403','ezhanguo','ehuaxia'] },
    { id: 'ying', name: '郢', x: 584, y: 576, state: 'chu', capital: true, eras: ['e770','echunqiu','e403','ezhanguo','ehuaxia'] },
    { id: 'gusu', name: '姑苏/会稽', x: 916, y: 528, state: 'wu_yue', eras: ['echunqiu'] },
    { id: 'hangu', name: '函谷关', x: 482, y: 404, state: 'qin', pass: true, eras: ['ezhanguo'] }
  ];

  /* 周边四夷（用于春秋对比与战国华夏交融动画） */
  const TRIBES = [
    { name: '北 狄', x: 495, y: 66, tx: 575, ty: 265 },
    { name: '西 戎', x: 138, y: 328, tx: 395, ty: 385 },
    { name: '东 夷', x: 895, y: 356, tx: 745, ty: 345 },
    { name: '南 蛮', x: 555, y: 708, tx: 605, ty: 525 }
  ];

  function el(tag, attrs = {}, text = '') {
    const node = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text) node.textContent = text;
    return node;
  }

  function init(svgEl, onSelectState) {
    svgEl.innerHTML = '';
    svgEl.setAttribute('viewBox', '0 0 1200 780');

    /* Defs: 古羊皮暗金肌理、海疆渐变、发光滤镜、箭头 */
    const defs = el('defs');
    defs.innerHTML = `
      <radialGradient id="landGrad" cx="48%" cy="46%" r="62%">
        <stop offset="0%" stop-color="#2a241b"/>
        <stop offset="60%" stop-color="#1c1813"/>
        <stop offset="100%" stop-color="#110f0c"/>
      </radialGradient>
      <linearGradient id="seaGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0d1317"/>
        <stop offset="100%" stop-color="#080b0e"/>
      </linearGradient>
      <radialGradient id="huaxiaHalo" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#e3c178" stop-opacity="0.34"/>
        <stop offset="55%" stop-color="#c28b42" stop-opacity="0.16"/>
        <stop offset="100%" stop-color="#c28b42" stop-opacity="0"/>
      </radialGradient>
      <filter id="mapGlow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="6" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
      <marker id="arrGold" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#e5c687"/>
      </marker>
      <marker id="arrRed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#de5040"/>
      </marker>
    `;
    svgEl.appendChild(defs);

    /* 1. 海洋底图与经纬古格网 */
    svgEl.appendChild(el('rect', { x: 0, y: 0, width: 1200, height: 780, fill: 'url(#seaGrad)' }));
    const coastRipple = el('path', { d: COAST_LAND, fill: 'none', stroke: 'rgba(130,165,180,0.12)', 'stroke-width': 22, class: 'layer-coast' });
    svgEl.appendChild(coastRipple);

    /* 2. 大陆底图 */
    svgEl.appendChild(el('path', { d: COAST_LAND, fill: 'url(#landGrad)', stroke: 'rgba(194,164,110,0.42)', 'stroke-width': 1.8, class: 'layer-coast' }));

    /* 古舆图方格网（计里画方） */
    const gridG = el('g', { opacity: '0.09' });
    for (let x = 120; x < 1200; x += 120) gridG.appendChild(el('line', { x1: x, y1: 0, x2: x, y2: 780, stroke: '#c2a46e', 'stroke-dasharray': '3 6' }));
    for (let y = 120; y < 780; y += 120) gridG.appendChild(el('line', { x1: 0, y1: y, x2: 1200, y2: y, stroke: '#c2a46e', 'stroke-dasharray': '3 6' }));
    svgEl.appendChild(gridG);

    /* 海域注记 */
    svgEl.appendChild(el('text', { x: 878, y: 125, fill: 'rgba(145,175,190,0.38)', 'font-size': 16, 'letter-spacing': 6 }, '渤 海'));
    svgEl.appendChild(el('text', { x: 1035, y: 365, fill: 'rgba(145,175,190,0.34)', 'font-size': 18, 'letter-spacing': 10 }, '东 海'));

    /* 3. 山脉层 */
    const mtnG = el('g', { class: 'atlas-mtns', opacity: '0.45' });
    MOUNTAINS.forEach(m => {
      m.pts.forEach(([mx, my]) => {
        mtnG.appendChild(el('path', {
          d: `M ${mx-16},${my+8} L ${mx},${my-9} L ${mx+16},${my+8}`,
          fill: 'none', stroke: '#8c7a5b', 'stroke-width': 1.6
        }));
      });
      const mid = m.pts[Math.floor(m.pts.length / 2)];
      mtnG.appendChild(el('text', { x: mid[0], y: mid[1] + 22, 'text-anchor': 'middle', fill: '#8a7a60', 'font-size': 13, 'letter-spacing': 3 }, m.name));
    });
    svgEl.appendChild(mtnG);

    /* 4. 宋刻《禹迹图》金墨叠影层（拟合至本沙盘坐标系） */
    const ancientImg = el('image', {
      href: 'assets/ancient_yujitu.png',
      x: 0, y: 0, width: 1200, height: 780,
      preserveAspectRatio: 'none',
      class: 'ancient-ink', opacity: '0'
    });
    /* 兼容旧版内核（希沃/安卓大屏）的 xlink 引用 */
    ancientImg.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', 'assets/ancient_yujitu.png');
    svgEl.appendChild(ancientImg);

    /* 5. 动态图层容器 */
    const huaxiaG = el('g', { id: 'layer-huaxia' });
    const polyG   = el('g', { id: 'layer-polys' });
    const riverG  = el('g', { id: 'layer-rivers', class: 'layer-rivers' });
    const wallG   = el('g', { id: 'layer-walls' });
    const eventG  = el('g', { id: 'layer-events' });
    const cityG   = el('g', { id: 'layer-cities' });
    svgEl.append(huaxiaG, polyG, riverG, wallG, eventG, cityG);

    /* 绘制水系（常驻） */
    RIVERS.forEach(rv => {
      riverG.appendChild(el('path', { d: rv.d, fill: 'none', stroke: 'rgba(92,138,156,0.55)', 'stroke-width': rv.width, 'stroke-linecap': 'round' }));
      riverG.appendChild(el('text', {
        x: rv.labelPos[0], y: rv.labelPos[1],
        fill: 'rgba(136,182,198,0.68)', 'font-size': 14, 'letter-spacing': 3
      }, rv.name));
    });

    function renderEra(era) {
      polyG.innerHTML = '';
      wallG.innerHTML = '';
      eventG.innerHTML = '';
      cityG.innerHTML = '';
      huaxiaG.innerHTML = '';

      /* A. 华夏认同光晕与四夷交融轨迹 */
      if (era.showHuaxia) {
        const halo = el('ellipse', {
          cx: 615, cy: 385, rx: 370, ry: 275,
          fill: 'url(#huaxiaHalo)', stroke: 'rgba(227,193,120,0.45)',
          'stroke-width': 1.5, 'stroke-dasharray': '8 6', class: 'huaxia-pulse'
        });
        huaxiaG.appendChild(halo);
        huaxiaG.appendChild(el('text', {
          x: 615, y: 332, 'text-anchor': 'middle', fill: '#f0d799',
          'font-size': 22, 'letter-spacing': 8, opacity: '0.88'
        }, '华 夏 认 同 圈 扩 展'));
      } else if (era.id === 'echunqiu') {
        huaxiaG.appendChild(el('ellipse', {
          cx: 625, cy: 365, rx: 195, ry: 135,
          fill: 'url(#huaxiaHalo)', stroke: 'rgba(227,193,120,0.32)', 'stroke-dasharray': '5 6'
        }));
      }

      /* B. 诸侯疆域多边形 */
      const list = TERRITORIES[era.mapMode] || TERRITORIES.early_chunqiu;
      list.forEach(st => {
        const g = el('g', { class: 'state-group' + (st.splitNew ? ' split-pop' : ''), style: 'cursor:pointer' });
        const path = el('path', {
          d: st.d,
          fill: st.color,
          'fill-opacity': st.opacity,
          stroke: st.hegemon ? '#e5c687' : 'rgba(225,205,168,0.48)',
          'stroke-width': st.hegemon ? 2.2 : 1.3,
          'stroke-linejoin': 'round',
          class: 'state-poly'
        });
        g.appendChild(path);

        const lbl = el('text', {
          x: st.cx, y: st.cy,
          'text-anchor': 'middle', 'dominant-baseline': 'central',
          fill: '#f3ead8',
          'font-size': st.label.length > 3 ? 20 : 28,
          'font-weight': '600',
          'letter-spacing': 3,
          class: 'state-label'
        }, st.label);
        g.appendChild(lbl);

        g.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (onSelectState && window.COURSE_DATA.states[st.key]) {
            onSelectState(st.key);
          }
        });
        polyG.appendChild(g);
      });

      /* C. 战国长城 */
      if (era.showWarring7) {
        GREAT_WALLS.forEach(wd => {
          wallG.appendChild(el('path', {
            d: wd, fill: 'none', stroke: '#b89b6a', 'stroke-width': 2.6, 'stroke-dasharray': '6 4', opacity: '0.78'
          }));
        });
        wallG.appendChild(el('text', { x: 525, y: 102, fill: '#cbb282', 'font-size': 13, 'letter-spacing': 4 }, '战国北边长城'));
      }

      /* D. 时代专属动态事件层 */
      if (era.showMigration) {
        // 犬戎攻镐京烽火 + 平王东迁轨迹
        eventG.appendChild(el('circle', { cx: 346, cy: 406, r: 18, fill: 'rgba(210,65,50,0.35)', class: 'pulse-ring' }));
        eventG.appendChild(el('path', {
          d: 'M 352,404 Q 445,362 530,400',
          fill: 'none', stroke: '#e5c687', 'stroke-width': 3.2, 'marker-end': 'url(#arrGold)', class: 'anim-dash'
        }));
        eventG.appendChild(el('text', { x: 442, y: 368, 'text-anchor': 'middle', fill: '#f3d999', 'font-size': 15, 'letter-spacing': 2 }, '前770 平王东迁 →'));
      }

      if (era.showZhugeArrow) {
        // 洛邑 -> 繻葛 交战 + 祝聃射王金红箭矢
        eventG.appendChild(el('circle', { cx: 592, cy: 414, r: 24, fill: 'rgba(222,80,64,0.38)', class: 'pulse-ring' }));
        eventG.appendChild(el('path', {
          d: 'M 622,426 Q 586,386 548,402',
          fill: 'none', stroke: '#de5040', 'stroke-width': 3.6, 'marker-end': 'url(#arrRed)', filter: 'url(#mapGlow)', class: 'anim-arrow-shot'
        }));
        eventG.appendChild(el('text', {
          x: 596, y: 376, 'text-anchor': 'middle', fill: '#ff8575', 'font-size': 16, 'font-weight': '600', 'letter-spacing': 2
        }, '⚔ 繻葛之战 · 祝聃射王中肩'));
      }

      if (era.showHegemons) {
        const battles = [
          [668, 368, '葵丘会盟(齐桓)'],
          [642, 312, '城濮之战(晋文)'],
          [556, 444, '问鼎中原(楚庄)']
        ];
        battles.forEach(([bx, by, bt]) => {
          eventG.appendChild(el('circle', { cx: bx, cy: by, r: 5, fill: '#f0cf88' }));
          eventG.appendChild(el('text', { x: bx, y: by - 11, 'text-anchor': 'middle', fill: '#e8cf96', 'font-size': 13 }, bt));
        });
      }

      if (era.showJinSplit) {
        // 三家分晋裂痕高亮线
        ['M 465,250 L 672,268', 'M 518,372 L 672,384'].forEach(cd => {
          eventG.appendChild(el('path', { d: cd, stroke: '#ff7b68', 'stroke-width': 2.6, 'stroke-dasharray': '5 4', filter: 'url(#mapGlow)' }));
        });
        eventG.appendChild(el('text', { x: 432, y: 295, 'text-anchor': 'end', fill: '#ff9c8a', 'font-size': 15, 'font-weight': '600' }, '前403 三家瓜分晋国 →'));
        eventG.appendChild(el('text', { x: 830, y: 175, 'text-anchor': 'middle', fill: '#9fe0eb', 'font-size': 15, 'font-weight': '600' }, '↓ 前386 田氏代齐'));
      }

      /* E. 周边四夷与华夏交融轨迹 */
      if (era.id === 'echunqiu' || era.showHuaxia) {
        TRIBES.forEach(tb => {
          const tg = el('g');
          tg.appendChild(el('rect', {
            x: tb.x - 38, y: tb.y - 15, width: 76, height: 30, rx: 15,
            fill: 'rgba(20,18,15,0.82)', stroke: era.showHuaxia ? '#e5c687' : 'rgba(194,164,110,0.45)', 'stroke-width': 1.2
          }));
          tg.appendChild(el('text', {
            x: tb.x, y: tb.y + 5, 'text-anchor': 'middle', fill: era.showHuaxia ? '#f5dfa3' : '#bfb299', 'font-size': 14, 'letter-spacing': 3
          }, tb.name));
          if (era.showHuaxia) {
            tg.appendChild(el('path', {
              d: `M ${tb.x},${tb.y} Q ${(tb.x+tb.tx)/2 + 18},${(tb.y+tb.ty)/2 - 18} ${tb.tx},${tb.ty}`,
              fill: 'none', stroke: '#e5c687', 'stroke-width': 2.2, 'stroke-dasharray': '6 6',
              'marker-end': 'url(#arrGold)', class: 'anim-dash'
            }));
          }
          eventG.appendChild(tg);
        });
      }

      /* F. 都城与关隘坐标点 */
      CITIES.filter(c => c.eras.includes(era.id)).forEach(c => {
        const cg = el('g', { style: 'cursor:pointer' });
        if (c.capital) {
          cg.appendChild(el('circle', { cx: c.x, cy: c.y, r: 6.5, fill: '#15120e', stroke: '#e5c687', 'stroke-width': 2 }));
          cg.appendChild(el('circle', { cx: c.x, cy: c.y, r: 2.5, fill: '#de5040' }));
        } else if (c.pass) {
          cg.appendChild(el('rect', { x: c.x - 5, y: c.y - 5, width: 10, height: 10, fill: '#de5040', stroke: '#f3ead8', transform: `rotate(45 ${c.x} ${c.y})` }));
        } else {
          cg.appendChild(el('circle', { cx: c.x, cy: c.y, r: 4.2, fill: '#d8c08e' }));
        }
        cg.appendChild(el('text', {
          x: c.x + 10, y: c.y + 4, fill: '#e8dec8', 'font-size': 13,
          style: 'text-shadow: 0 1px 4px #000, 0 0 8px #000'
        }, c.name));
        cg.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (onSelectState && window.COURSE_DATA.states[c.state]) onSelectState(c.state);
        });
        cityG.appendChild(cg);
      });
    }

    return {
      renderEra,
      /* 古图叠影：on 为开关，ink 为墨色浓淡（0~1） */
      setAncient(on, ink = 1) {
        ancientImg.setAttribute('opacity', on ? String(ink) : '0');
        svgEl.classList.toggle('ancient-on', !!on);
      }
    };
  }

  return { init };
})();
