/**
 * OPUS Ecosystem — Interactive Product Demos & Showcases Engine
 * 1. Compact Horizontal DMBIM 3-Pillar Radar Diagnostics (Profiles A, B, C)
 * 2. BIM Clashes Auto-Playing Carousel with Hover Pause & Per-Slide Descriptions
 * (SyncBuild 4D real IFC + 3D terrain map runs in /assets/syncbuild-map4d.js)
 */
(function () {
  'use strict';

  const scriptUrl = (document.currentScript && document.currentScript.src) || window.location.href;
  const ASSETS_BASE = new URL('./', scriptUrl).href;

  const htmlLang = (document.documentElement.lang || 'pt-BR').toLowerCase();
  const LOCALE = htmlLang.startsWith('en') ? 'en' : htmlLang.startsWith('es') ? 'es' : 'pt';

  /* ========================================================================
     LOCALIZATION TABLES (PT / EN / ES)
     ======================================================================== */
  const I18N = {
    pt: {
      dmbim: {
        maxLbl: 'Máximo',
        goalLbl: 'Meta',
        currLbl: 'Atual',
        avgScore: 'SCORE',
        detailPrefix: 'Competências',
        goalShort: 'Meta',
        currentLevelPrefix: 'Nível atual',
        pillars: {
          tech: {
            title: 'Tecnologia',
            axes: ['Software', 'Hardware', 'Rede', 'Integração']
          },
          proc: {
            title: 'Processos',
            axes: ['Pessoas', 'Entregas', 'Liderança', 'Infraestrutura']
          },
          pol: {
            title: 'Políticas',
            axes: ['Preparatória', 'Regulatória', 'Contratual']
          }
        },
        levels: [
          { tag: 'N0', name: 'Inicial', desc: 'Adoção isolada sem padronização formal.' },
          { tag: 'N1', name: 'Definido', desc: 'Modelagem estruturada com entregáveis iniciais.' },
          { tag: 'N2', name: 'Gerenciado', desc: 'Processos padronizados e acompanhados por metas.' },
          { tag: 'N3', name: 'Integrado', desc: 'Colaboração multidisciplinar em ambiente comum de dados.' },
          { tag: 'N4', name: 'Otimizado', desc: 'Melhoria contínua orientada por dados no ciclo de vida.' }
        ],
        presets: [
          { id: 'a', code: 'A', label: 'Empresa A · 54%', level: 2, tech: [58, 56, 48, 58], techGoal: [76, 72, 68, 78], proc: [44, 48, 46, 42], procGoal: [72, 70, 74, 72], pol: [68, 60, 61], polGoal: [82, 78, 80] },
          { id: 'b', code: 'B', label: 'Empresa B · 74%', level: 3, tech: [82, 76, 74, 80], techGoal: [92, 88, 88, 92], proc: [74, 72, 70, 72], procGoal: [88, 86, 88, 86], pol: [76, 70, 73], polGoal: [90, 86, 88] },
          { id: 'c', code: 'C', label: 'Empresa C · 36%', level: 1, tech: [48, 44, 34, 42], techGoal: [72, 68, 64, 70], proc: [32, 36, 30, 26], procGoal: [64, 66, 62, 60], pol: [38, 32, 35], polGoal: [68, 64, 66] }
        ]
      },
      clashes: {
        paused: 'Pausado',
        playing: 'Automático',
        prevAria: 'Imagem anterior do BIM Clashes',
        nextAria: 'Próxima imagem do BIM Clashes',
        slides: [
          {
            src: 'bim-clashes/slide-01.webp',
            title: 'Portal BIM Clashes & Inteligência Integrada',
            desc: 'Ambiente colaborativo alinhado à ABNT NBR 15965, ISO 19650 e BCF 2.1, integrando Agente BIM, Chat técnico e diagnósticos automáticos.',
            alt: 'Tela inicial do sistema BIM Clashes com recursos de inteligência integrada, gestão BCF 2.1 e analytics'
          },
          {
            src: 'bim-clashes/slide-02.webp',
            title: 'Relatório Gerencial de Interferências',
            desc: 'Painel executivo consolidando total de interferências por severidade (críticas, moderadas e baixas), taxa de resolução e ranking tático por disciplina.',
            alt: 'Relatório gerencial do BIM Clashes com indicadores de criticidade e gráfico por disciplinas'
          },
          {
            src: 'bim-clashes/slide-03.webp',
            title: 'Matriz Disciplina × Criticidade',
            desc: 'Cruzamento detalhado entre Estrutura, Sanitário, Automação, Hidráulica e HVAC para priorizar as frentes de maior impacto antes da obra.',
            alt: 'Matriz disciplina por criticidade e cards quantitativos de interferências no BIM Clashes'
          },
          {
            src: 'bim-clashes/slide-04.webp',
            title: 'Conformidade da Informação — ISO 19650 / NBR 15965',
            desc: 'Auditoria automática da parametrização dos elementos do modelo (Element ID, Pavimento, Item Name e Item Type) acompanhada de ações recomendadas.',
            alt: 'Painel de conformidade da informação ISO 19650 e NBR 15965 com ações recomendadas'
          },
          {
            src: 'bim-clashes/slide-05.webp',
            title: 'Detalhamento Técnico com Visualização 3D',
            desc: 'Inspeção de cada conflito com imagens 3D, distância de sobreposição, coordenadas exatas, elementos envolvidos, responsável e prazo sugerido.',
            alt: 'Detalhamento de clash 3D entre estrutura e sanitário com diagnóstico e recomendações'
          },
          {
            src: 'bim-clashes/slide-06.webp',
            title: 'Resumo por IA, Assistente BIM e Importação Navisworks',
            desc: 'Sumário executivo automático, assistente técnico orientado pela ISO 19650 e NBR 6118, além de importação em lote de múltiplos HTMLs do Navisworks.',
            alt: 'Resumo do projeto gerado por IA, assistente técnico BIM e importador em lote do Navisworks'
          },
          {
            src: 'bim-clashes/slide-07.webp',
            title: 'Recomendações de IA e Avaliação de Riscos',
            desc: 'Identificação de padrões sistêmicos de colisão por cota de elevação e lista priorizada para evitar furações indevidas e retrabalhos no canteiro.',
            alt: 'Recomendações de IA com avaliação de riscos críticos e ranking de clashes priorizados'
          },
          {
            src: 'bim-clashes/slide-08.webp',
            title: 'Agrupamento Inteligente por Rodada e Disciplina',
            desc: 'Organização de conflitos por rodada de compatibilização, agrupando interferências correlatas para acelerar decisões em reuniões de coordenação.',
            alt: 'Lista de clashes agrupados por pares de disciplinas na segunda rodada de coordenação'
          }
        ]
      }
    },
    en: {
      dmbim: {
        maxLbl: 'Max',
        goalLbl: 'Target',
        currLbl: 'Current',
        avgScore: 'SCORE',
        detailPrefix: 'Competencies',
        goalShort: 'Target',
        currentLevelPrefix: 'Current level',
        pillars: {
          tech: {
            title: 'Technology',
            axes: ['Software', 'Hardware', 'Network', 'Integration']
          },
          proc: {
            title: 'Processes',
            axes: ['People', 'Deliverables', 'Leadership', 'Infrastructure']
          },
          pol: {
            title: 'Policies',
            axes: ['Preparatory', 'Regulatory', 'Contractual']
          }
        },
        levels: [
          { tag: 'L0', name: 'Initial', desc: 'Isolated adoption with ad-hoc workflows.' },
          { tag: 'L1', name: 'Defined', desc: 'Structured modeling with baseline deliverables.' },
          { tag: 'L2', name: 'Managed', desc: 'Standardized BIM routines tracked against goals.' },
          { tag: 'L3', name: 'Integrated', desc: 'Multidisciplinary collaboration in a Common Data Environment.' },
          { tag: 'L4', name: 'Optimized', desc: 'Continuous data-driven optimization across the lifecycle.' }
        ],
        presets: [
          { id: 'a', code: 'A', label: 'Company A · 54%', level: 2, tech: [58, 56, 48, 58], techGoal: [76, 72, 68, 78], proc: [44, 48, 46, 42], procGoal: [72, 70, 74, 72], pol: [68, 60, 61], polGoal: [82, 78, 80] },
          { id: 'b', code: 'B', label: 'Company B · 74%', level: 3, tech: [82, 76, 74, 80], techGoal: [92, 88, 88, 92], proc: [74, 72, 70, 72], procGoal: [88, 86, 88, 86], pol: [76, 70, 73], polGoal: [90, 86, 88] },
          { id: 'c', code: 'C', label: 'Company C · 36%', level: 1, tech: [48, 44, 34, 42], techGoal: [72, 68, 64, 70], proc: [32, 36, 30, 26], procGoal: [64, 66, 62, 60], pol: [38, 32, 35], polGoal: [68, 64, 66] }
        ]
      },
      clashes: {
        paused: 'Paused',
        playing: 'Auto-play',
        prevAria: 'Previous BIM Clashes preview',
        nextAria: 'Next BIM Clashes preview',
        slides: [
          {
            src: 'bim-clashes/slide-01.webp',
            title: 'BIM Clashes Workspace & Integrated AI',
            desc: 'Collaborative clash coordination aligned with ISO 19650, ABNT NBR 15965, and BCF 2.1, uniting BIM Agent, technical chat, and automated diagnostics.',
            alt: 'BIM Clashes portal screen showing integrated AI agent, BCF 2.1 management, and 3-tier analytics'
          },
          {
            src: 'bim-clashes/slide-02.webp',
            title: 'Executive Clash Detection Report',
            desc: 'Management dashboard summarizing total clashes by severity (critical, moderate, low), resolution rate, and tactical ranking per discipline pair.',
            alt: 'BIM Clashes management report displaying severity KPIs and discipline breakdown chart'
          },
          {
            src: 'bim-clashes/slide-03.webp',
            title: 'Discipline × Criticality Matrix',
            desc: 'Full cross-discipline matrix across Structure, Plumbing, Automation, Hydraulics, and HVAC to prioritize high-impact coordination fronts.',
            alt: 'Cross-discipline criticality matrix and discipline clash summary cards'
          },
          {
            src: 'bim-clashes/slide-04.webp',
            title: 'Information Compliance — ISO 19650 / NBR 15965',
            desc: 'Automated audit of model element parameterization (Element ID, Level, Item Name, Item Type) paired with prioritized action items.',
            alt: 'ISO 19650 information compliance score and recommended coordination actions'
          },
          {
            src: 'bim-clashes/slide-05.webp',
            title: 'Technical Inspection with 3D Clash Views',
            desc: 'Per-clash breakdown with 3D snapshots, penetration distance, exact coordinates, conflicting items, assignee, and target turnaround.',
            alt: '3D clash detail card comparing structural beam and plumbing elements with action plan'
          },
          {
            src: 'bim-clashes/slide-06.webp',
            title: 'AI Project Summary, BIM Assistant & Navisworks Batch Import',
            desc: 'Automated executive brief, technical BIM assistant grounded in ISO 19650, and batch import for multiple Navisworks HTML reports and thousands of images.',
            alt: 'AI project brief, interactive BIM assistant, and Navisworks batch importer'
          },
          {
            src: 'bim-clashes/slide-07.webp',
            title: 'AI Risk Assessment & Automated Prioritization',
            desc: 'Detects systemic elevation-band collision patterns and ranks critical clashes first to prevent field rework and unapproved structural penetrations.',
            alt: 'AI risk evaluation highlighting systemic conflicts and ranked critical clashes'
          },
          {
            src: 'bim-clashes/slide-08.webp',
            title: 'Smart Grouping by Coordination Round',
            desc: 'Tracks clash rounds cleanly and groups related interferences per discipline pair to streamline coordination meetings.',
            alt: 'Detected clashes grouped by discipline pairs across coordination rounds'
          }
        ]
      }
    },
    es: {
      dmbim: {
        maxLbl: 'Máximo',
        goalLbl: 'Meta',
        currLbl: 'Actual',
        avgScore: 'SCORE',
        detailPrefix: 'Competencias',
        goalShort: 'Meta',
        currentLevelPrefix: 'Nivel actual',
        pillars: {
          tech: {
            title: 'Tecnología',
            axes: ['Software', 'Hardware', 'Red', 'Integración']
          },
          proc: {
            title: 'Procesos',
            axes: ['Personas', 'Entregables', 'Liderazgo', 'Infraestructura']
          },
          pol: {
            title: 'Políticas',
            axes: ['Preparatoria', 'Regulatoria', 'Contractual']
          }
        },
        levels: [
          { tag: 'N0', name: 'Inicial', desc: 'Adopción aislada sin estandarización formal.' },
          { tag: 'N1', name: 'Definido', desc: 'Modelado estructurado con entregables base.' },
          { tag: 'N2', name: 'Gestionado', desc: 'Procesos estandarizados con metas claras.' },
          { tag: 'N3', name: 'Integrado', desc: 'Colaboración multidisciplinaria en entorno común de datos.' },
          { tag: 'N4', name: 'Optimizado', desc: 'Mejora continua basada en datos en el ciclo de vida.' }
        ],
        presets: [
          { id: 'a', code: 'A', label: 'Empresa A · 54%', level: 2, tech: [58, 56, 48, 58], techGoal: [76, 72, 68, 78], proc: [44, 48, 46, 42], procGoal: [72, 70, 74, 72], pol: [68, 60, 61], polGoal: [82, 78, 80] },
          { id: 'b', code: 'B', label: 'Empresa B · 74%', level: 3, tech: [82, 76, 74, 80], techGoal: [92, 88, 88, 92], proc: [74, 72, 70, 72], procGoal: [88, 86, 88, 86], pol: [76, 70, 73], polGoal: [90, 86, 88] },
          { id: 'c', code: 'C', label: 'Empresa C · 36%', level: 1, tech: [48, 44, 34, 42], techGoal: [72, 68, 64, 70], proc: [32, 36, 30, 26], procGoal: [64, 66, 62, 60], pol: [38, 32, 35], polGoal: [68, 64, 66] }
        ]
      },
      clashes: {
        paused: 'Pausado',
        playing: 'Automático',
        prevAria: 'Imagen anterior de BIM Clashes',
        nextAria: 'Siguiente imagen de BIM Clashes',
        slides: [
          {
            src: 'bim-clashes/slide-01.webp',
            title: 'Portal BIM Clashes e Inteligencia Integrada',
            desc: 'Entorno colaborativo alineado con ISO 19650, ABNT NBR 15965 y BCF 2.1, uniendo Agente BIM, chat técnico y diagnósticos automáticos.',
            alt: 'Portal de BIM Clashes con agente de IA integrado, gestión BCF 2.1 y analítica en 3 niveles'
          },
          {
            src: 'bim-clashes/slide-02.webp',
            title: 'Informe Gerencial de Interferencias',
            desc: 'Panel ejecutivo con total de interferencias por severidad (críticas, moderadas y bajas), tasa de resolución y análisis táctico por disciplina.',
            alt: 'Informe gerencial de BIM Clashes con indicadores de criticidad y barras por disciplina'
          },
          {
            src: 'bim-clashes/slide-03.webp',
            title: 'Matriz Disciplina × Criticidad',
            desc: 'Cruce detallado entre Estructura, Sanitario, Automatización, Hidráulica y HVAC para priorizar los frentes de mayor impacto en obra.',
            alt: 'Matriz de disciplina por criticidad y tarjetas de interferencias en BIM Clashes'
          },
          {
            src: 'bim-clashes/slide-04.webp',
            title: 'Conformidad de la Información — ISO 19650 / NBR 15965',
            desc: 'Auditoría automática de la parametrización del modelo (Element ID, Nivel, Item Name e Item Type) junto con acciones recomendadas.',
            alt: 'Panel de conformidad de información ISO 19650 y acciones recomendadas'
          },
          {
            src: 'bim-clashes/slide-05.webp',
            title: 'Detalle Técnico con Visualización 3D',
            desc: 'Inspección por conflicto con vistas 3D, distancia de penetración, coordenadas exactas, elementos involucrados y plazo sugerido.',
            alt: 'Detalle de interferencia 3D entre estructura y sanitario con diagnóstico técnico'
          },
          {
            src: 'bim-clashes/slide-06.webp',
            title: 'Resumen por IA, Asistente BIM e Importación Navisworks',
            desc: 'Resumen ejecutivo automático, asistente técnico basado en ISO 19650 e importación por lotes de múltiples reportes HTML de Navisworks.',
            alt: 'Resumen generado por IA, asistente BIM e importador por lotes de Navisworks'
          },
          {
            src: 'bim-clashes/slide-07.webp',
            title: 'Recomendaciones de IA y Evaluación de Riesgos',
            desc: 'Identificación de patrones sistémicos de colisión por cota y priorización automática para evitar retrabajos en obra.',
            alt: 'Evaluación de riesgos con IA y listado priorizado de interferencias críticas'
          },
          {
            src: 'bim-clashes/slide-08.webp',
            title: 'Agrupación Inteligente por Ronda y Disciplina',
            desc: 'Seguimiento de interferencias por ronda de coordinación, agrupando choques relacionados para agilizar las reuniones técnicas.',
            alt: 'Listado de clashes agrupados por disciplina en la segunda ronda de coordinación'
          }
        ]
      }
    }
  };

  const T = I18N[LOCALE];

  /* ========================================================================
     1. COMPACT HORIZONTAL DMBIM 3-PILLAR RADAR DEMO (Profiles A, B, C)
     ======================================================================== */
  function buildRadarSVG(axes, currentVals, goalVals, strokeColor, fillColor) {
    const cx = 170;
    const cy = 108;
    const maxR = 60;
    const n = axes.length;
    const startAngle = -Math.PI / 2;

    const pt = (i, pct) => {
      const ang = startAngle + (i * 2 * Math.PI) / n;
      const r = (pct / 100) * maxR;
      return [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r];
    };

    const polyStr = (vals) => vals.map((v, i) => pt(i, v).map((c) => c.toFixed(1)).join(',')).join(' ');
    const ringStr = (lvl) => Array.from({ length: n }, (_, i) => pt(i, lvl).map((c) => c.toFixed(1)).join(',')).join(' ');

    let rings = '';
    [25, 50, 75, 100].forEach((lvl) => {
      const dash = lvl === 100 ? 'stroke-dasharray="3 3"' : '';
      rings += `<polygon points="${ringStr(lvl)}" fill="none" stroke="#e2e8f0" stroke-width="${lvl === 100 ? 1.2 : 1}" ${dash} />`;
    });

    let spokes = '';
    let labels = '';
    axes.forEach((lbl, i) => {
      const [x2, y2] = pt(i, 100);
      spokes += `<line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#e2e8f0" stroke-width="1" />`;

      const ang = startAngle + (i * 2 * Math.PI) / n;
      const lx = cx + Math.cos(ang) * (maxR + 12);
      const ly = cy + Math.sin(ang) * (maxR + 12);
      let anchor = 'middle';
      if (Math.cos(ang) > 0.25) anchor = 'start';
      else if (Math.cos(ang) < -0.25) anchor = 'end';
      const dy = Math.sin(ang) < -0.6 ? -3 : Math.sin(ang) > 0.6 ? 11 : 4;
      labels += `<text x="${lx.toFixed(1)}" y="${(ly + dy).toFixed(1)}" text-anchor="${anchor}" fill="#475569" font-size="11.5" font-weight="600" font-family="Plus Jakarta Sans, sans-serif">${lbl}</text>`;
    });

    const goalDots = goalVals
      .map((v, i) => {
        const [x, y] = pt(i, v);
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="#a855f7" stroke="#ffffff" stroke-width="1.2" />`;
      })
      .join('');

    const currDots = currentVals
      .map((v, i) => {
        const [x, y] = pt(i, v);
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.6" fill="${strokeColor}" stroke="#ffffff" stroke-width="1.4" />`;
      })
      .join('');

    return `
      <svg viewBox="0 0 340 218" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
        ${rings}
        ${spokes}
        <polygon points="${polyStr(goalVals)}" fill="rgba(168, 85, 247, 0.16)" stroke="#a855f7" stroke-width="1.5" />
        <polygon points="${polyStr(currentVals)}" fill="${fillColor}" stroke="${strokeColor}" stroke-width="2" />
        ${goalDots}
        ${currDots}
        ${labels}
      </svg>
    `;
  }

  function initDmbimDemo() {
    const grid = document.getElementById('dmbim-radar-grid');
    const presetsWrap = document.getElementById('dmbim-presets');
    const detailWrap = document.getElementById('dmbim-detail-strip');
    const levelsWrap = document.getElementById('maturity-levels');
    const summaryWrap = document.getElementById('maturity-summary');
    if (!grid || !presetsWrap) return;

    const D = T.dmbim;
    let activePreset = D.presets[0];
    let selectedPillar = 'tech';

    const avg = (arr) => Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);

    const renderPresets = () => {
      presetsWrap.innerHTML = D.presets
        .map(
          (p) =>
            `<button type="button" class="dmbim-preset-btn ${p.id === activePreset.id ? 'is-active' : ''}" data-preset="${p.id}">
              <span class="dmbim-preset-letter">${p.code}</span>
              <span>${p.label}</span>
            </button>`
        )
        .join('');
      presetsWrap.querySelectorAll('[data-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const found = D.presets.find((x) => x.id === btn.dataset.preset);
          if (found) {
            activePreset = found;
            renderAll();
          }
        });
      });
    };

    const renderCards = () => {
      const configs = [
        { key: 'tech', vals: activePreset.tech, goals: activePreset.techGoal, stroke: '#2563eb', fill: 'rgba(59, 130, 246, 0.40)', dot: 'tech' },
        { key: 'proc', vals: activePreset.proc, goals: activePreset.procGoal, stroke: '#16a34a', fill: 'rgba(34, 197, 94, 0.38)', dot: 'proc' },
        { key: 'pol', vals: activePreset.pol, goals: activePreset.polGoal, stroke: '#d97706', fill: 'rgba(217, 119, 6, 0.40)', dot: 'pol' }
      ];

      grid.innerHTML = configs
        .map((c) => {
          const meta = D.pillars[c.key];
          const score = avg(c.vals);
          return `
            <article class="radar-pillar-card ${selectedPillar === c.key ? 'is-selected' : ''}" data-pillar="${c.key}" tabindex="0" role="button" aria-pressed="${selectedPillar === c.key}">
              <div class="radar-card-top">
                <h4>${meta.title}</h4>
                <span class="radar-score-num radar-score-num--${c.dot}">${score}%</span>
              </div>
              <div class="radar-svg-wrap">
                ${buildRadarSVG(meta.axes, c.vals, c.goals, c.stroke, c.fill)}
              </div>
              <div class="radar-legend">
                <span><i class="legend-dot legend-dot--${c.dot}"></i>${D.currLbl}</span>
                <span><i class="legend-dot legend-dot--goal"></i>${D.goalLbl}</span>
                <span><i class="legend-dot legend-dot--max"></i>${D.maxLbl}</span>
              </div>
            </article>
          `;
        })
        .join('');

      grid.querySelectorAll('.radar-pillar-card').forEach((card) => {
        const select = () => {
          selectedPillar = card.dataset.pillar;
          renderCards();
          renderDetail();
        };
        card.addEventListener('click', select);
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            select();
          }
        });
      });
    };

    const renderDetail = () => {
      if (!detailWrap) return;
      const meta = D.pillars[selectedPillar];
      const vals = activePreset[selectedPillar];
      const goals = activePreset[selectedPillar + 'Goal'];
      detailWrap.innerHTML = `
        <div class="dmbim-detail-title">${D.detailPrefix} · ${meta.title}</div>
        <div class="dmbim-detail-metrics">
          ${meta.axes
            .map(
              (axis, i) => `
              <span class="dmbim-metric-chip">
                <span class="chip-axis">${axis}</span>
                <strong>${vals[i]}%</strong>
                <span class="chip-sep" aria-hidden="true">·</span>
                <em>${D.goalShort} ${goals[i]}%</em>
              </span>`
            )
            .join('')}
        </div>
      `;
    };

    const renderScale = () => {
      const overall = Math.round((avg(activePreset.tech) + avg(activePreset.proc) + avg(activePreset.pol)) / 3);
      if (levelsWrap) {
        levelsWrap.innerHTML = D.levels
          .map(
            (lvl, idx) => `
            <div class="maturity-level ${idx === activePreset.level ? 'is-current' : ''}" data-lvl="${idx}" title="${lvl.name}: ${lvl.desc}">
              <small>${lvl.tag}</small>
              <strong>${lvl.name}</strong>
            </div>`
          )
          .join('');
      }
      if (summaryWrap) {
        const cur = D.levels[activePreset.level];
        summaryWrap.innerHTML = `
          <strong>${D.currentLevelPrefix}: ${cur.name} (${overall}%)</strong>
          <span>${cur.desc}</span>
        `;
      }
    };

    const renderAll = () => {
      renderPresets();
      renderCards();
      renderDetail();
      renderScale();
    };

    renderAll();
  }

  /* ========================================================================
     2. BIM CLASHES AUTO-PLAYING CAROUSEL (Pause on Hover + Per-Slide Copy)
     ======================================================================== */
  function initClashesCarousel() {
    const root = document.getElementById('bim-clashes-carousel');
    if (!root) return;

    const stage = document.getElementById('clashes-stage');
    const imgEl = document.getElementById('clashes-img');
    const titleEl = document.getElementById('clashes-slide-title');
    const descEl = document.getElementById('clashes-slide-desc');
    const counterEl = document.getElementById('clashes-counter');
    const statusEl = document.getElementById('clashes-status');
    const dotsWrap = document.getElementById('clashes-dots');
    const prevBtn = document.getElementById('clashes-prev');
    const nextBtn = document.getElementById('clashes-next');
    if (!stage || !imgEl || !dotsWrap) return;

    const slides = T.clashes.slides.map((s) => ({
      ...s,
      src: new URL(s.src, ASSETS_BASE).href
    }));
    let index = 0;
    let paused = false;
    let timer = null;
    const INTERVAL_MS = 4500;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Preload images quietly so transitions are crisp and instant
    slides.forEach((s) => {
      const pre = new Image();
      pre.src = s.src;
    });

    const renderDots = () => {
      dotsWrap.innerHTML = slides
        .map(
          (s, i) =>
            `<button type="button" class="clashes-dot ${i === index ? 'is-active' : ''}" data-slide="${i}" aria-label="${i + 1} / ${slides.length}: ${s.title}" aria-current="${i === index ? 'true' : 'false'}"></button>`
        )
        .join('');
      dotsWrap.querySelectorAll('[data-slide]').forEach((btn) => {
        btn.addEventListener('click', () => {
          goTo(Number(btn.dataset.slide));
        });
      });
    };

    const syncStatus = () => {
      if (!statusEl) return;
      statusEl.textContent = paused ? T.clashes.paused : T.clashes.playing;
      statusEl.classList.toggle('is-paused', paused);
    };

    const renderSlide = () => {
      const s = slides[index];
      imgEl.classList.add('is-swapping');
      window.setTimeout(() => {
        imgEl.src = s.src;
        imgEl.alt = s.alt;
        imgEl.classList.remove('is-swapping');
      }, reduceMotion ? 0 : 120);

      if (titleEl) titleEl.textContent = s.title;
      if (descEl) descEl.textContent = s.desc;
      if (counterEl) counterEl.textContent = `${String(index + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
      renderDots();
    };

    const startAuto = () => {
      if (reduceMotion) return;
      stopAuto();
      timer = window.setInterval(() => {
        if (!paused) {
          index = (index + 1) % slides.length;
          renderSlide();
        }
      }, INTERVAL_MS);
    };

    const stopAuto = () => {
      if (timer) {
        window.clearInterval(timer);
        timer = null;
      }
    };

    const goTo = (nextIndex) => {
      index = (nextIndex + slides.length) % slides.length;
      renderSlide();
      if (!paused) startAuto();
    };

    const setPaused = (state) => {
      paused = state;
      syncStatus();
    };

    // Pause automatically whenever pointer or keyboard focus is over the carousel
    root.addEventListener('mouseenter', () => setPaused(true));
    root.addEventListener('mouseleave', () => setPaused(false));
    root.addEventListener('focusin', () => setPaused(true));
    root.addEventListener('focusout', (e) => {
      if (!root.contains(e.relatedTarget)) setPaused(false);
    });

    if (prevBtn) {
      prevBtn.setAttribute('aria-label', T.clashes.prevAria);
      prevBtn.addEventListener('click', () => goTo(index - 1));
    }
    if (nextBtn) {
      nextBtn.setAttribute('aria-label', T.clashes.nextAria);
      nextBtn.addEventListener('click', () => goTo(index + 1));
    }

    root.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') goTo(index - 1);
      if (e.key === 'ArrowRight') goTo(index + 1);
    });

    renderSlide();
    syncStatus();

    if ('IntersectionObserver' in window && !reduceMotion) {
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            startAuto();
          } else {
            stopAuto();
          }
        },
        { threshold: 0.2 }
      );
      io.observe(root);
    } else {
      startAuto();
    }
  }

  /* ========================================================================
     BOOTSTRAP
     ======================================================================== */
  document.addEventListener('DOMContentLoaded', () => {
    initDmbimDemo();
    initClashesCarousel();
  });
})();
