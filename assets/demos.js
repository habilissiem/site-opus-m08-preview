/**
 * OPUS Ecosystem — Interactive Product Demos Engine
 * 1) DMBIM Original 3-Pillar Radar Diagnostics + Maturity Scale
 * 2) SyncBuild 4D Georeferenced Urban Map + 8-Stage 4D Building Simulation + Solar Study + 4D AI Agent
 * Pure Vanilla JS (zero external runtime dependencies, PT / EN / ES localized)
 */
(function () {
  'use strict';

  const htmlLang = (document.documentElement.lang || 'pt-BR').toLowerCase();
  const LOCALE = htmlLang.startsWith('en') ? 'en' : htmlLang.startsWith('es') ? 'es' : 'pt';

  /* ========================================================================
     LOCALIZATION TABLES
     ======================================================================== */
  const I18N = {
    pt: {
      dmbim: {
        clickHint: 'Clique em um gráfico para destacá-lo e ver o detalhamento por competência',
        maxLbl: 'Máximo Alcançável',
        goalLbl: 'Meta Desejada',
        currLbl: 'Situação Atual',
        avgScore: 'SCORE MÉDIO',
        detailPrefix: 'Detalhamento do pilar',
        goalShort: 'Meta',
        currentLevelPrefix: 'Nível atual da organização',
        pillars: {
          tech: {
            title: 'Tecnologia',
            sub: 'Competências relacionadas a ferramentas, hardware e infraestrutura BIM',
            axes: ['Software', 'Hardware', 'Rede', 'Integração']
          },
          proc: {
            title: 'Processos',
            sub: 'Workflows, metodologias e práticas colaborativas BIM',
            axes: ['Recursos Humanos', 'Produtos/Serviços', 'Liderança', 'Infraestrutura']
          },
          pol: {
            title: 'Políticas',
            sub: 'Diretrizes, padrões e governança organizacional BIM',
            axes: ['Preparatória', 'Regulatória', 'Contratual']
          }
        },
        levels: [
          { tag: 'NÍVEL 0', name: 'Inicial', desc: 'Adoção isolada e processos ainda não padronizados' },
          { tag: 'NÍVEL 1', name: 'Definido', desc: 'Modelagem estruturada com entregas e padrões iniciais' },
          { tag: 'NÍVEL 2', name: 'Gerenciado', desc: 'Processos estruturados e padronizados' },
          { tag: 'NÍVEL 3', name: 'Integrado', desc: 'Colaboração multidisciplinar integrada em ambiente comum de dados' },
          { tag: 'NÍVEL 4', name: 'Otimizado', desc: 'Melhoria contínua orientada por dados em todo o ciclo de vida' }
        ],
        presets: [
          { id: 'alpha', label: 'Construtora Alpha (54%)', level: 2, tech: [58, 56, 48, 58], techGoal: [76, 72, 68, 78], proc: [44, 48, 46, 42], procGoal: [72, 70, 74, 72], pol: [68, 60, 61], polGoal: [82, 78, 80] },
          { id: 'beta', label: 'Incorporadora Beta (74%)', level: 3, tech: [82, 76, 74, 80], techGoal: [92, 88, 88, 92], proc: [74, 72, 70, 72], procGoal: [88, 86, 88, 86], pol: [76, 70, 73], polGoal: [90, 86, 88] },
          { id: 'gamma', label: 'Escritório Gamma (36%)', level: 1, tech: [48, 44, 34, 42], techGoal: [72, 68, 64, 70], proc: [32, 36, 30, 26], procGoal: [64, 66, 62, 60], pol: [38, 32, 35], polGoal: [68, 64, 66] }
        ]
      },
      sb: {
        siteName: 'Residencial Mirante das Árvores',
        siteSub: 'Caminho das Árvores · Salvador, BA · 12°58\'53"S 38°27\'21"W',
        plannedLbl: 'Planejado',
        actualLbl: 'Realizado',
        monthPrefix: 'Mês',
        ofMonths: 'de 24',
        vacantLbl: 'Terreno livre',
        ave1: 'AV. TANCREDO NEVES',
        ave2: 'AL. SALVADOR',
        delayTag: 'Laje 6º Pav · Desvio -3d',
        stages: [
          { short: '01 Canteiro', name: 'Etapa 01 · Mobilização, Topografia e Canteiro', eap: 'EAP 1.0 · Canteiro & Terraplenagem', ifc: '142 elem. IFC' },
          { short: '02 Fundações', name: 'Etapa 02 · Fundações Profundas e Contenções', eap: 'EAP 2.0 · Estacas & Blocos', ifc: '468 elem. IFC' },
          { short: '03 Subsolo', name: 'Etapa 03 · Subsolo, Garagem e Laje de Transição', eap: 'EAP 3.0 · Embasamento & Núcleo', ifc: '1.120 elem. IFC' },
          { short: '04 Torre 1–6', name: 'Etapa 04 · Superestrutura Pavimentos Tipo (1º ao 6º)', eap: 'EAP 4.1 · Estrutura Pav. 01–06', ifc: '2.840 elem. IFC' },
          { short: '05 Torre 7–10', name: 'Etapa 05 · Superestrutura Superior e Cobertura', eap: 'EAP 4.2 · Estrutura Pav. 07–10 + Barrilete', ifc: '4.190 elem. IFC' },
          { short: '06 Alv. & MEP', name: 'Etapa 06 · Alvenaria, Vedações e Instalações MEP', eap: 'EAP 5.0 · Vedações + IFC Federado', ifc: '6.540 elem. IFC' },
          { short: '07 Fachada', name: 'Etapa 07 · Fachada, Pele de Vidro e Acabamentos', eap: 'EAP 6.0 · Envoltória & Esquadrias', ifc: '8.120 elem. IFC' },
          { short: '08 Entrega', name: 'Etapa 08 · Paisagismo, Urbanização e Entrega As-Built', eap: 'EAP 7.0 · Urbanização & Handover', ifc: '8.960 elem. IFC' }
        ],
        aiWelcome: 'Olá! Sou o <strong>Agente de IA do SyncBuild 4D</strong>. Já li o modelo IFC federado, a georreferência em Salvador/BA e o cronograma de 24 meses. Use os atalhos abaixo ou me pergunte sobre EAP, desvios, estudo solar ou medições.',
        aiResponses: {
          eap: '<strong>EAP e Vínculo 4D concluídos.</strong> Agrupei <strong>8.960 elementos IFC</strong> em 8 macros de obra (da mobilização à entrega As-Built) e iniciei a simulação cronológica automática no mapa.',
          compare: '<strong>Modo Planejado × Real ativado.</strong> Identifiquei um desvio de <strong>-3 dias</strong> na concretagem da <strong>Laje do 6º Pavimento</strong> (destacada em âmbar no modelo). Recomendo antecipar a frente de fôrmas da prumada leste para recuperar o prazo sem custo extra.',
          solar: '<strong>Estudo Solar ajustado para 15:00.</strong> A incidência oeste projeta sombra da torre sobre a praça sudeste e a Av. Tancredo Neves. Os brises da fachada poente reduzem a carga térmica nos pavimentos tipo em até 28%.',
          measure: '<strong>Medição recebida por foto e voz em campo:</strong> "Concretagem e cura da Laje do 6º Pavimento concluídas 100%, armadura conferida conforme IFC."<br>Deseja aprovar o lançamento no cronograma 4D?',
          approveBtn: '✓ Aprovar medição (Laje 6º Pav.)',
          approvedBtn: '✓ Medição aprovada no 4D',
          approvedReply: '<strong>Medição aprovada!</strong> Laje do 6º Pavimento atualizada para <strong>100% realizada</strong>. O desvio foi zerado e o modelo 4D agora reflete o avanço sincronizado com o campo.',
          lots: '<strong>Camada de Terrenos Livres destacada no mapa.</strong> Identifiquei 2 lotes vizinhos disponíveis (1.850 m² e 2.400 m²) com potencial para expansão ou apoio logístico.',
          fallback: 'Entendi! Sincronizei a leitura do modelo IFC com a <strong>{stage}</strong> ({pct}% de avanço). Você pode testar o comparativo <strong>Planejado × Real</strong>, ajustar a hora do <strong>Estudo Solar</strong> ou aprovar uma medição de campo por aqui.'
        }
      }
    },
    en: {
      dmbim: {
        clickHint: 'Click any radar chart to highlight it and inspect competency scores',
        maxLbl: 'Max Achievable',
        goalLbl: 'Target Goal',
        currLbl: 'Current State',
        avgScore: 'AVG SCORE',
        detailPrefix: 'Pillar breakdown',
        goalShort: 'Target',
        currentLevelPrefix: 'Current organization level',
        pillars: {
          tech: {
            title: 'Technology',
            sub: 'Competencies across BIM software, hardware and infrastructure',
            axes: ['Software', 'Hardware', 'Network', 'Integration']
          },
          proc: {
            title: 'Processes',
            sub: 'Collaborative BIM workflows, methodologies and routines',
            axes: ['Human Resources', 'Products/Services', 'Leadership', 'Infrastructure']
          },
          pol: {
            title: 'Policies',
            sub: 'Organizational BIM guidelines, standards and governance',
            axes: ['Preparatory', 'Regulatory', 'Contractual']
          }
        },
        levels: [
          { tag: 'LEVEL 0', name: 'Initial', desc: 'Isolated adoption with ad-hoc workflows' },
          { tag: 'LEVEL 1', name: 'Defined', desc: 'Structured modeling with baseline deliverables' },
          { tag: 'LEVEL 2', name: 'Managed', desc: 'Structured and standardized BIM processes' },
          { tag: 'LEVEL 3', name: 'Integrated', desc: 'Multidisciplinary collaboration in a Common Data Environment' },
          { tag: 'LEVEL 4', name: 'Optimized', desc: 'Continuous data-driven optimization across the lifecycle' }
        ],
        presets: [
          { id: 'alpha', label: 'Alpha Builders (54%)', level: 2, tech: [58, 56, 48, 58], techGoal: [76, 72, 68, 78], proc: [44, 48, 46, 42], procGoal: [72, 70, 74, 72], pol: [68, 60, 61], polGoal: [82, 78, 80] },
          { id: 'beta', label: 'Beta Developers (74%)', level: 3, tech: [82, 76, 74, 80], techGoal: [92, 88, 88, 92], proc: [74, 72, 70, 72], procGoal: [88, 86, 88, 86], pol: [76, 70, 73], polGoal: [90, 86, 88] },
          { id: 'gamma', label: 'Gamma Studio (36%)', level: 1, tech: [48, 44, 34, 42], techGoal: [72, 68, 64, 70], proc: [32, 36, 30, 26], procGoal: [64, 66, 62, 60], pol: [38, 32, 35], polGoal: [68, 64, 66] }
        ]
      },
      sb: {
        siteName: 'Mirante das Árvores Tower',
        siteSub: 'Caminho das Árvores · Salvador, BA · 12°58\'53"S 38°27\'21"W',
        plannedLbl: 'Planned',
        actualLbl: 'Actual',
        monthPrefix: 'Month',
        ofMonths: 'of 24',
        vacantLbl: 'Available lot',
        ave1: 'TANCREDO NEVES AVE',
        ave2: 'AL. SALVADOR',
        delayTag: '6th Floor Slab · -3d',
        stages: [
          { short: '01 Site', name: 'Stage 01 · Mobilization, Survey & Site Setup', eap: 'WBS 1.0 · Site & Earthworks', ifc: '142 IFC elem.' },
          { short: '02 Found.', name: 'Stage 02 · Deep Foundations & Retaining Walls', eap: 'WBS 2.0 · Piles & Caps', ifc: '468 IFC elem.' },
          { short: '03 Podium', name: 'Stage 03 · Basement, Parking & Transfer Slab', eap: 'WBS 3.0 · Podium & Core', ifc: '1,120 IFC elem.' },
          { short: '04 Lvl 1–6', name: 'Stage 04 · Superstructure Typical Floors (1–6)', eap: 'WBS 4.1 · Structure Lvl 01–06', ifc: '2,840 IFC elem.' },
          { short: '05 Lvl 7–10', name: 'Stage 05 · Upper Tower & Roof Penthouse', eap: 'WBS 4.2 · Structure Lvl 07–10', ifc: '4,190 IFC elem.' },
          { short: '06 MEP', name: 'Stage 06 · Masonry & Federated MEP Systems', eap: 'WBS 5.0 · Partitions + MEP', ifc: '6,540 IFC elem.' },
          { short: '07 Facade', name: 'Stage 07 · Curtain Wall, Louvers & Finishes', eap: 'WBS 6.0 · Envelope & Glazing', ifc: '8,120 IFC elem.' },
          { short: '08 Handover', name: 'Stage 08 · Landscaping, Plaza & As-Built Handover', eap: 'WBS 7.0 · Urbanization & Handover', ifc: '8,960 IFC elem.' }
        ],
        aiWelcome: 'Hi! I am the <strong>SyncBuild 4D AI Agent</strong>. I have parsed the federated IFC model, Salvador/BA georeferencing, and the 24-month schedule. Try a quick prompt below or ask about WBS, variance, solar study, or field logs.',
        aiResponses: {
          eap: '<strong>WBS & 4D Linking complete.</strong> Mapped <strong>8,960 IFC elements</strong> across all 8 construction stages and started automated 4D playback on the urban map.',
          compare: '<strong>Planned vs. Actual mode active.</strong> Detected a <strong>-3 day variance</strong> on the <strong>6th Floor Slab</strong> (highlighted in amber). Reallocating east-wing formwork recovers the critical path with zero cost overrun.',
          solar: '<strong>Solar Study moved to 15:00.</strong> Afternoon western sun projects tower shadows across the southeast plaza. West-facing louvers reduce facade thermal gain by up to 28%.',
          measure: '<strong>Field capture received (photo & voice):</strong> "6th Floor Slab pour & curing 100% complete, rebar checked against IFC."<br>Approve this progress entry into the 4D schedule?',
          approveBtn: '✓ Approve field log (6th Floor)',
          approvedBtn: '✓ Progress approved in 4D',
          approvedReply: '<strong>Measurement approved!</strong> 6th Floor Slab updated to <strong>100% complete</strong>. Schedule variance cleared and synced live on the 4D model.',
          lots: '<strong>Nearby vacant lots highlighted on the map.</strong> Identified 2 adjacent buildable parcels (1,850 m² and 2,400 m²) suitable for logistics or expansion.',
          fallback: 'Got it! Synced the IFC model with <strong>{stage}</strong> ({pct}% progress). Try toggling <strong>Planned × Actual</strong>, adjusting the <strong>Solar Study</strong> hour, or approving a field progress capture.'
        }
      }
    },
    es: {
      dmbim: {
        clickHint: 'Haz clic en un gráfico para destacarlo y ver el detalle por competencia',
        maxLbl: 'Máximo Alcanzable',
        goalLbl: 'Meta Deseada',
        currLbl: 'Situación Actual',
        avgScore: 'SCORE MEDIO',
        detailPrefix: 'Detalle del pilar',
        goalShort: 'Meta',
        currentLevelPrefix: 'Nivel actual de la organización',
        pillars: {
          tech: {
            title: 'Tecnología',
            sub: 'Competencias relacionadas con herramientas, hardware e infraestructura BIM',
            axes: ['Software', 'Hardware', 'Red', 'Integración']
          },
          proc: {
            title: 'Procesos',
            sub: 'Flujos de trabajo, metodologías y prácticas colaborativas BIM',
            axes: ['Recursos Humanos', 'Productos/Servicios', 'Liderazgo', 'Infraestructura']
          },
          pol: {
            title: 'Políticas',
            sub: 'Directrices, estándares y gobernanza organizacional BIM',
            axes: ['Preparatoria', 'Regulatoria', 'Contractual']
          }
        },
        levels: [
          { tag: 'NIVEL 0', name: 'Inicial', desc: 'Adopción aislada y procesos aún no estandarizados' },
          { tag: 'NIVEL 1', name: 'Definido', desc: 'Modelado estructurado con entregables iniciales' },
          { tag: 'NIVEL 2', name: 'Gestionado', desc: 'Procesos estructurados y estandarizados' },
          { tag: 'NIVEL 3', name: 'Integrado', desc: 'Colaboración multidisciplinaria en entorno común de datos' },
          { tag: 'NIVEL 4', name: 'Optimizado', desc: 'Mejora continua basada en datos en todo el ciclo de vida' }
        ],
        presets: [
          { id: 'alpha', label: 'Constructora Alpha (54%)', level: 2, tech: [58, 56, 48, 58], techGoal: [76, 72, 68, 78], proc: [44, 48, 46, 42], procGoal: [72, 70, 74, 72], pol: [68, 60, 61], polGoal: [82, 78, 80] },
          { id: 'beta', label: 'Promotora Beta (74%)', level: 3, tech: [82, 76, 74, 80], techGoal: [92, 88, 88, 92], proc: [74, 72, 70, 72], procGoal: [88, 86, 88, 86], pol: [76, 70, 73], polGoal: [90, 86, 88] },
          { id: 'gamma', label: 'Estudio Gamma (36%)', level: 1, tech: [48, 44, 34, 42], techGoal: [72, 68, 64, 70], proc: [32, 36, 30, 26], procGoal: [64, 66, 62, 60], pol: [38, 32, 35], polGoal: [68, 64, 66] }
        ]
      },
      sb: {
        siteName: 'Residencial Mirante das Árvores',
        siteSub: 'Caminho das Árvores · Salvador, BA · 12°58\'53"S 38°27\'21"W',
        plannedLbl: 'Previsto',
        actualLbl: 'Ejecutado',
        monthPrefix: 'Mes',
        ofMonths: 'de 24',
        vacantLbl: 'Terreno libre',
        ave1: 'AV. TANCREDO NEVES',
        ave2: 'AL. SALVADOR',
        delayTag: 'Losa 6º Piso · -3d',
        stages: [
          { short: '01 Obra', name: 'Etapa 01 · Movilización, Topografía y Obra', eap: 'EDT 1.0 · Obra y Movimiento', ifc: '142 elem. IFC' },
          { short: '02 Ciment.', name: 'Etapa 02 · Cimentaciones y Contenciones', eap: 'EDT 2.0 · Pilotes y Cabezales', ifc: '468 elem. IFC' },
          { short: '03 Sótano', name: 'Etapa 03 · Sótano, Garaje y Losa de Transición', eap: 'EDT 3.0 · Basamento y Núcleo', ifc: '1.120 elem. IFC' },
          { short: '04 Niv. 1–6', name: 'Etapa 04 · Superestructura Plantas Tipo (1º a 6º)', eap: 'EDT 4.1 · Estructura Niv. 01–06', ifc: '2.840 elem. IFC' },
          { short: '05 Niv. 7–10', name: 'Etapa 05 · Superestructura Superior y Cubierta', eap: 'EDT 4.2 · Estructura Niv. 07–10', ifc: '4.190 elem. IFC' },
          { short: '06 MEP', name: 'Etapa 06 · Albañilería e Instalaciones MEP', eap: 'EDT 5.0 · Tabiquería + IFC', ifc: '6.540 elem. IFC' },
          { short: '07 Fachada', name: 'Etapa 07 · Fachada, Muro Cortina y Acabados', eap: 'EDT 6.0 · Envolvente y Vidrio', ifc: '8.120 elem. IFC' },
          { short: '08 Entrega', name: 'Etapa 08 · Paisajismo, Urbanización y Entrega', eap: 'EDT 7.0 · Urbanización As-Built', ifc: '8.960 elem. IFC' }
        ],
        aiWelcome: '¡Hola! Soy el <strong>Agente de IA de SyncBuild 4D</strong>. Leí el modelo IFC federado, la georreferencia en Salvador/BA y el cronograma de 24 meses. Usa los accesos rápidos o pregúntame sobre EDT, desvíos, estudio solar o mediciones.',
        aiResponses: {
          eap: '<strong>EDT y Vínculo 4D completados.</strong> Vinculé <strong>8.960 elementos IFC</strong> a las 8 etapas completas de obra e inicié la simulación 4D automática en el mapa.',
          compare: '<strong>Modo Previsto × Real activado.</strong> Detecté un desvío de <strong>-3 días</strong> en la <strong>Losa del 6º Piso</strong> (en ámbar en el modelo). Reasignar encofrados recupera la ruta crítica sin sobrecosto.',
          solar: '<strong>Estudio Solar ajustado a las 15:00.</strong> El sol de tarde proyecta la sombra sobre la plaza sureste. Los parasoles reducen la ganancia térmica de fachada hasta un 28%.',
          measure: '<strong>Medición recibida por foto y voz en obra:</strong> "Hormigonado de Losa 6º Piso 100% completado, armadura verificada contra IFC."<br>¿Apruebas el registro en el cronograma 4D?',
          approveBtn: '✓ Aprobar medición (Losa 6º)',
          approvedBtn: '✓ Medición aprobada en 4D',
          approvedReply: '<strong>¡Medición aprobada!</strong> Losa del 6º Piso actualizada al <strong>100% ejecutado</strong>. El desvío quedó corregido en tiempo real en el modelo 4D.',
          lots: '<strong>Terrenos libres cercanos destacados en el mapa.</strong> Identifiqué 2 parcelas vecinas disponibles (1.850 m² y 2.400 m²) para logística o expansión.',
          fallback: '¡Listo! Sincronicé el IFC con la <strong>{stage}</strong> ({pct}% de avance). Prueba activar <strong>Previsto × Real</strong>, mover el <strong>Estudio Solar</strong> o aprobar una medición de campo.'
        }
      }
    }
  };

  const T = I18N[LOCALE];

  /* ========================================================================
     PART 1: DMBIM ORIGINAL 3-PILLAR RADAR DEMO
     ======================================================================== */
  function buildRadarSVG(axes, currentVals, goalVals, strokeColor, fillColor) {
    const cx = 190;
    const cy = 132;
    const maxR = 68;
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
      const lx = cx + Math.cos(ang) * (maxR + 14);
      const ly = cy + Math.sin(ang) * (maxR + 14);
      let anchor = 'middle';
      if (Math.cos(ang) > 0.25) anchor = 'start';
      else if (Math.cos(ang) < -0.25) anchor = 'end';
      const dy = Math.sin(ang) < -0.6 ? -4 : Math.sin(ang) > 0.6 ? 12 : 4;
      labels += `<text x="${lx.toFixed(1)}" y="${(ly + dy).toFixed(1)}" text-anchor="${anchor}" fill="#475569" font-size="11.5" font-weight="600" font-family="Plus Jakarta Sans, sans-serif">${lbl}</text>`;
    });

    const goalDots = goalVals
      .map((v, i) => {
        const [x, y] = pt(i, v);
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2" fill="#a855f7" stroke="#ffffff" stroke-width="1.2" />`;
      })
      .join('');

    const currDots = currentVals
      .map((v, i) => {
        const [x, y] = pt(i, v);
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.8" fill="${strokeColor}" stroke="#ffffff" stroke-width="1.4" />`;
      })
      .join('');

    return `
      <svg viewBox="0 0 380 264" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
        ${rings}
        ${spokes}
        <polygon points="${polyStr(goalVals)}" fill="rgba(168, 85, 247, 0.16)" stroke="#a855f7" stroke-width="1.6" />
        <polygon points="${polyStr(currentVals)}" fill="${fillColor}" stroke="${strokeColor}" stroke-width="2.1" />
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
            `<button type="button" class="dmbim-preset-btn ${p.id === activePreset.id ? 'is-active' : ''}" data-preset="${p.id}">${p.label}</button>`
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
        { key: 'tech', vals: activePreset.tech, goals: activePreset.techGoal, stroke: '#2563eb', fill: 'rgba(59, 130, 246, 0.42)', dot: 'tech' },
        { key: 'proc', vals: activePreset.proc, goals: activePreset.procGoal, stroke: '#16a34a', fill: 'rgba(34, 197, 94, 0.40)', dot: 'proc' },
        { key: 'pol', vals: activePreset.pol, goals: activePreset.polGoal, stroke: '#d97706', fill: 'rgba(217, 119, 6, 0.42)', dot: 'pol' }
      ];

      grid.innerHTML = configs
        .map((c) => {
          const meta = D.pillars[c.key];
          const score = avg(c.vals);
          return `
            <article class="radar-pillar-card ${selectedPillar === c.key ? 'is-selected' : ''}" data-pillar="${c.key}" tabindex="0" role="button" aria-pressed="${selectedPillar === c.key}">
              <h4>${meta.title}</h4>
              <p class="radar-pillar-sub">${meta.sub}</p>
              <div class="radar-legend">
                <span><i class="legend-dot legend-dot--max"></i>${D.maxLbl}</span>
                <span><i class="legend-dot legend-dot--goal"></i>${D.goalLbl}</span>
                <span><i class="legend-dot legend-dot--${c.dot}"></i>${D.currLbl}</span>
              </div>
              <div class="radar-svg-wrap">
                ${buildRadarSVG(meta.axes, c.vals, c.goals, c.stroke, c.fill)}
              </div>
              <div class="radar-score">
                <span class="radar-score-num radar-score-num--${c.dot}">${score}%</span>
                <span class="radar-score-lbl">${D.avgScore}</span>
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
        <div class="dmbim-detail-title">${D.detailPrefix}: ${meta.title}</div>
        <div class="dmbim-detail-metrics">
          ${meta.axes
            .map(
              (axis, i) => `
              <span class="dmbim-metric-chip">
                <span>${axis}</span>
                <strong>${vals[i]}%</strong>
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
            <div class="maturity-level ${idx === activePreset.level ? 'is-current' : ''}" data-lvl="${idx}">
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
     PART 2: SYNCBUILD 4D — GEOREFERENCED MAP + 8-STAGE 4D + SOLAR + AI AGENT
     ======================================================================== */
  function initSyncBuildDemo() {
    const canvas = document.getElementById('sb-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const S = T.sb;

    // UI elements
    const playBtn = document.getElementById('sb-play');
    const progressRange = document.getElementById('sb-progress');
    const stageLabel = document.getElementById('sb-stage-name');
    const monthLabel = document.getElementById('sb-month-label');
    const stepsWrap = document.getElementById('sb-stage-steps');
    const solarRange = document.getElementById('sb-solar-range');
    const solarTimeEl = document.getElementById('sb-solar-time');
    const telPlanned = document.getElementById('sb-tel-planned');
    const telActual = document.getElementById('sb-tel-actual');
    const telIfc = document.getElementById('sb-tel-ifc');
    const aiContext = document.getElementById('sb-ai-context');
    const aiFeed = document.getElementById('sb-ai-feed');
    const aiForm = document.getElementById('sb-ai-form');
    const aiInput = document.getElementById('sb-ai-input');

    const modeSimBtn = document.getElementById('sb-mode-sim');
    const modeCmpBtn = document.getElementById('sb-mode-cmp');
    const layerLotsBtn = document.getElementById('sb-layer-lots');
    const layerSolarBtn = document.getElementById('sb-layer-solar');
    const layerMepBtn = document.getElementById('sb-layer-mep');

    // Simulation state
    const state = {
      progress: 56, // Start at vibrant active tower construction stage!
      playing: true,
      compareMode: false,
      showLots: true,
      showSolar: true,
      showMep: true,
      solarHour: 10.5, // 10:30 AM default
      targetSolarHour: 10.5,
      delayApproved: false,
      time: 0
    };

    const stageBounds = [0, 12, 24, 36, 58, 70, 82, 93, 100];

    const getStageIndex = (p) => {
      for (let i = 0; i < 8; i++) {
        if (p < stageBounds[i + 1] || i === 7) return i;
      }
      return 7;
    };

    const getActualProgress = (p) => {
      if (state.delayApproved || p < 44 || p > 88) return Math.round(p);
      return Math.max(0, Math.round(p - 3));
    };

    // Build clickable 8-stage step pills
    if (stepsWrap) {
      stepsWrap.innerHTML = S.stages
        .map((st, idx) => `<button type="button" class="sb-step-btn" data-step="${idx}">${st.short}</button>`)
        .join('');
      stepsWrap.querySelectorAll('[data-step]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.step);
          const mid = idx === 7 ? 100 : Math.round((stageBounds[idx] + stageBounds[idx + 1]) / 2);
          state.progress = mid;
          state.playing = false;
          syncUI();
        });
      });
    }

    const formatHour = (h) => {
      const hh = Math.floor(h);
      const mm = Math.round((h - hh) * 60);
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    };

    const updatePlayIcon = () => {
      if (!playBtn) return;
      playBtn.innerHTML = state.playing
        ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
    };

    const syncUI = () => {
      const idx = getStageIndex(state.progress);
      const st = S.stages[idx];
      const month = Math.max(1, Math.min(24, Math.ceil((state.progress / 100) * 24)));
      const actual = getActualProgress(state.progress);

      if (progressRange) progressRange.value = String(Math.round(state.progress));
      if (stageLabel) stageLabel.textContent = st.name;
      if (monthLabel) monthLabel.textContent = `${S.monthPrefix} ${String(month).padStart(2, '0')} ${S.ofMonths} · ${Math.round(state.progress)}%`;
      if (telPlanned) telPlanned.textContent = `${Math.round(state.progress)}%`;
      if (telActual) telActual.textContent = `${actual}%`;
      if (telIfc) telIfc.textContent = st.ifc;
      if (aiContext) aiContext.textContent = `${st.eap} · ${S.plannedLbl} ${Math.round(state.progress)}% / ${S.actualLbl} ${actual}%`;

      if (stepsWrap) {
        stepsWrap.querySelectorAll('.sb-step-btn').forEach((b, i) => {
          b.classList.toggle('is-active', i === idx);
          b.classList.toggle('is-done', i < idx);
        });
      }

      if (solarTimeEl) solarTimeEl.textContent = formatHour(state.solarHour);
      if (solarRange) solarRange.value = String(state.solarHour);

      if (modeSimBtn) modeSimBtn.classList.toggle('is-active', !state.compareMode);
      if (modeCmpBtn) modeCmpBtn.classList.toggle('is-active', state.compareMode);
      if (layerLotsBtn) layerLotsBtn.classList.toggle('is-active', state.showLots);
      if (layerSolarBtn) layerSolarBtn.classList.toggle('is-active', state.showSolar);
      if (layerMepBtn) layerMepBtn.classList.toggle('is-active', state.showMep);

      updatePlayIcon();
    };

    /* --- Controls Listeners --- */
    if (playBtn) {
      playBtn.addEventListener('click', () => {
        if (state.progress >= 99.5) state.progress = 0;
        state.playing = !state.playing;
        syncUI();
      });
    }

    if (progressRange) {
      progressRange.addEventListener('input', () => {
        state.progress = Number(progressRange.value);
        state.playing = false;
        syncUI();
      });
    }

    if (solarRange) {
      solarRange.addEventListener('input', () => {
        state.solarHour = Number(solarRange.value);
        state.targetSolarHour = state.solarHour;
        state.showSolar = true;
        syncUI();
      });
    }

    if (modeSimBtn) modeSimBtn.addEventListener('click', () => { state.compareMode = false; syncUI(); });
    if (modeCmpBtn) modeCmpBtn.addEventListener('click', () => { state.compareMode = true; syncUI(); });
    if (layerLotsBtn) layerLotsBtn.addEventListener('click', () => { state.showLots = !state.showLots; syncUI(); });
    if (layerSolarBtn) layerSolarBtn.addEventListener('click', () => { state.showSolar = !state.showSolar; syncUI(); });
    if (layerMepBtn) layerMepBtn.addEventListener('click', () => { state.showMep = !state.showMep; syncUI(); });

    /* --- AI Agent Chat Engine --- */
    const appendMsg = (role, html, extraHtml = '') => {
      if (!aiFeed) return null;
      const el = document.createElement('div');
      el.className = `ai-msg ai-msg--${role}`;
      el.innerHTML = html + extraHtml;
      aiFeed.appendChild(el);
      aiFeed.scrollTop = aiFeed.scrollHeight;
      return el;
    };

    if (aiFeed) {
      appendMsg('bot', S.aiWelcome);
    }

    const runAiAction = (actionKey, userText) => {
      if (userText) appendMsg('user', userText);
      const R = S.aiResponses;

      if (actionKey === 'eap') {
        state.compareMode = false;
        state.progress = 4;
        state.playing = true;
        syncUI();
        appendMsg('bot', R.eap, `<div class="ai-msg-meta">IFC ↔ 4D · 8 etapas · 24 meses</div>`);
      } else if (actionKey === 'compare') {
        state.compareMode = true;
        state.progress = 56;
        state.playing = false;
        syncUI();
        appendMsg('bot', R.compare, `<div class="ai-msg-meta">EAP 4.1 · ${S.plannedLbl} 56% × ${S.actualLbl} ${getActualProgress(56)}%</div>`);
      } else if (actionKey === 'solar') {
        state.showSolar = true;
        state.targetSolarHour = 15.0;
        if (state.progress < 75) state.progress = 88;
        state.playing = false;
        syncUI();
        appendMsg('bot', R.solar, `<div class="ai-msg-meta">12°58'53"S · Azimute Oeste · 15:00</div>`);
      } else if (actionKey === 'measure') {
        state.compareMode = true;
        state.progress = 56;
        state.playing = false;
        syncUI();
        const msgEl = appendMsg(
          'bot',
          R.measure,
          `<br><button type="button" class="ai-approve-btn" ${state.delayApproved ? 'disabled' : ''}>${state.delayApproved ? R.approvedBtn : R.approveBtn}</button>`
        );
        const approveBtn = msgEl && msgEl.querySelector('.ai-approve-btn');
        if (approveBtn && !state.delayApproved) {
          approveBtn.addEventListener('click', () => {
            state.delayApproved = true;
            state.progress = 62;
            approveBtn.disabled = true;
            approveBtn.textContent = R.approvedBtn;
            syncUI();
            appendMsg('bot', R.approvedReply, `<div class="ai-msg-meta">${S.plannedLbl} 62% × ${S.actualLbl} 62% (0d)</div>`);
          });
        }
      } else if (actionKey === 'lots') {
        state.showLots = true;
        syncUI();
        appendMsg('bot', R.lots);
      } else {
        const idx = getStageIndex(state.progress);
        const txt = R.fallback
          .replace('{stage}', S.stages[idx].name)
          .replace('{pct}', String(Math.round(state.progress)));
        appendMsg('bot', txt);
      }
    };

    document.querySelectorAll('[data-ai-action]').forEach((chip) => {
      chip.addEventListener('click', () => {
        runAiAction(chip.dataset.aiAction, chip.textContent.trim());
      });
    });

    if (aiForm && aiInput) {
      aiForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = aiInput.value.trim();
        if (!q) return;
        aiInput.value = '';
        const low = q.toLowerCase();
        if (low.includes('eap') || low.includes('wbs') || low.includes('edt') || low.includes('cronograma') || low.includes('schedule')) {
          runAiAction('eap', q);
        } else if (low.includes('desvio') || low.includes('atraso') || low.includes('real') || low.includes('compar') || low.includes('variance')) {
          runAiAction('compare', q);
        } else if (low.includes('sol') || low.includes('sombra') || low.includes('shadow') || low.includes('15')) {
          runAiAction('solar', q);
        } else if (low.includes('medi') || low.includes('foto') || low.includes('voz') || low.includes('log') || low.includes('photo')) {
          runAiAction('measure', q);
        } else if (low.includes('terreno') || low.includes('lote') || low.includes('mapa') || low.includes('lot')) {
          runAiAction('lots', q);
        } else if (low.includes('funda') || low.includes('found') || low.includes('ciment')) {
          state.progress = 18; state.playing = false; syncUI();
          runAiAction('fallback', q);
        } else if (low.includes('fachada') || low.includes('facade')) {
          state.progress = 88; state.playing = false; syncUI();
          runAiAction('fallback', q);
        } else if (low.includes('entrega') || low.includes('handover') || low.includes('pront')) {
          state.progress = 100; state.playing = false; syncUI();
          runAiAction('fallback', q);
        } else {
          runAiAction('fallback', q);
        }
      });
    }

    /* --- Isometric 3D/4D Map & Building Renderer --- */
    let W = 800;
    let H = 530;

    const resizeCanvas = () => {
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(320, rect.width);
      H = Math.max(340, rect.height);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Isometric Projection (world coords centered at site origin 0,0,0)
    const iso = (x, y, z = 0) => {
      const scale = Math.min(W / 26, H / 19.2);
      const ox = W * 0.50;
      const oy = H * 0.71;
      return {
        x: ox + (x - y) * scale * 0.88,
        y: oy + (x + y) * scale * 0.44 - z * scale * 0.84
      };
    };

    const drawPoly = (pts, fill, stroke, lineWidth = 1, dash = null) => {
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        if (dash) ctx.setLineDash(dash);
        ctx.stroke();
        if (dash) ctx.setLineDash([]);
      }
    };

    // Compute dynamic solar shadow offset vector from solarHour (6.5 -> 17.5)
    const getShadowVec = () => {
      if (!state.showSolar) return { sx: 0.45, sy: 0.25, alpha: 0.08 };
      const t = (state.solarHour - 6.5) / 11; // 0 (morning east) -> 1 (afternoon west)
      const angle = (t - 0.5) * Math.PI * 0.92;
      const len = 0.35 + Math.abs(t - 0.5) * 2.1;
      return {
        sx: Math.sin(angle) * len,
        sy: Math.cos(angle) * len * 0.55 - 0.2,
        alpha: 0.11 + (1 - Math.abs(t - 0.5) * 1.4) * 0.07
      };
    };

    // Draw cast shadow on ground plane z=0 for any box (x, y, dx, dy, h)
    const drawShadow = (x, y, dx, dy, h, sv) => {
      if (h <= 0.05) return;
      const ox = sv.sx * h;
      const oy = sv.sy * h;
      const base = [
        iso(x, y, 0),
        iso(x + dx, y, 0),
        iso(x + dx, y + dy, 0),
        iso(x, y + dy, 0)
      ];
      const topProj = [
        iso(x + ox, y + oy, 0),
        iso(x + dx + ox, y + oy, 0),
        iso(x + dx + ox, y + dy + oy, 0),
        iso(x + ox, y + dy + oy, 0)
      ];
      // Simple convex hull of base + projected top corners
      const all = base.concat(topProj);
      all.sort((a, b) => a.x - b.x || a.y - b.y);
      const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
      const lower = [];
      for (const p of all) {
        while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
        lower.push(p);
      }
      const upper = [];
      for (let i = all.length - 1; i >= 0; i--) {
        const p = all[i];
        while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
        upper.push(p);
      }
      upper.pop();
      lower.pop();
      drawPoly(lower.concat(upper), `rgba(30, 27, 56, ${sv.alpha.toFixed(3)})`, null);
    };

    // Draw isometric 3D box (x, y, z, dx, dy, dz)
    const drawBox = (x, y, z, dx, dy, dz, topC, leftC, rightC, strokeC = null, lw = 0.75) => {
      const p000 = iso(x, y, z);
      const p100 = iso(x + dx, y, z);
      const p110 = iso(x + dx, y + dy, z);
      const p010 = iso(x, y + dy, z);

      const p001 = iso(x, y, z + dz);
      const p101 = iso(x + dx, y, z + dz);
      const p111 = iso(x + dx, y + dy, z + dz);
      const p011 = iso(x, y + dy, z + dz);

      // Left visible face (+y side: p010 -> p110 -> p111 -> p011)
      drawPoly([p010, p110, p111, p011], leftC, strokeC, lw);
      // Right visible face (+x side: p100 -> p110 -> p111 -> p101)
      drawPoly([p100, p110, p111, p101], rightC, strokeC, lw);
      // Top face
      drawPoly([p001, p101, p111, p011], topC, strokeC, lw);
    };

    const drawTree = (x, y, scale = 1) => {
      const trunkBase = iso(x, y, 0);
      const trunkTop = iso(x, y, 0.35 * scale);
      ctx.strokeStyle = '#8b6f55';
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.moveTo(trunkBase.x, trunkBase.y);
      ctx.lineTo(trunkTop.x, trunkTop.y);
      ctx.stroke();

      const c = iso(x, y, 0.65 * scale);
      const r = Math.min(W, H) * 0.017 * scale;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#52b788';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(c.x - r * 0.28, c.y - r * 0.22, r * 0.65, 0, Math.PI * 2);
      ctx.fillStyle = '#74c69d';
      ctx.fill();
    };

    const drawSolarCompass = () => {
      if (!state.showSolar) return;
      const cx = W - 56;
      const cy = H - 54;
      const r = 30;
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.strokeStyle = '#e2ddf2';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Sun arc path
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(cx, cy + 4, r - 6, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.setLineDash([]);

      const t = (state.solarHour - 6.5) / 11;
      const ang = Math.PI * 1.12 + t * (Math.PI * 0.76);
      const sx = cx + Math.cos(ang) * (r - 6);
      const sy = cy + 4 + Math.sin(ang) * (r - 6);

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#514c66';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('N', cx, cy - r + 4);
      ctx.fillText(formatHour(state.solarHour), cx, cy + 20);
      ctx.restore();
    };

    const renderScene = () => {
      // Subtle daytime sky warmth tint based on solar hour
      const noonFactor = 1 - Math.abs((state.solarHour - 12) / 5.5);
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, noonFactor > 0.45 ? '#eef4fc' : '#f7f1ec');
      bgGrad.addColorStop(1, '#f4f2fa');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      const sv = getShadowVec();
      const p = state.progress;

      // 1. Urban GIS Map Base Ground Tile
      drawPoly(
        [iso(-11, -11), iso(11, -11), iso(11, 11), iso(-11, 11)],
        '#edf0f7',
        '#dce1ee',
        1
      );

      // Subtle topographic contour lines (relevo e entorno)
      ctx.strokeStyle = 'rgba(124, 119, 148, 0.14)';
      ctx.lineWidth = 1;
      [-9, -6.5, 6.8, 9.2].forEach((offset) => {
        ctx.beginPath();
        const a = iso(-10.5, offset);
        const b = iso(0, offset + 0.6);
        const c = iso(10.5, offset - 0.5);
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(b.x, b.y, c.x, c.y);
        ctx.stroke();
      });

      // 2. Main Avenues (Av. Tancredo Neves & Al. Salvador)
      drawPoly([iso(-11, 3.6), iso(11, 3.6), iso(11, 5.4), iso(-11, 5.4)], '#cfd6e4', '#bcc5d6', 1);
      drawPoly([iso(3.6, -11), iso(5.4, -11), iso(5.4, 11), iso(3.6, 11)], '#cfd6e4', '#bcc5d6', 1);

      // Road centerlines
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      const r1a = iso(-10.5, 4.5);
      const r1b = iso(10.5, 4.5);
      ctx.moveTo(r1a.x, r1a.y);
      ctx.lineTo(r1b.x, r1b.y);
      const r2a = iso(4.5, -10.5);
      const r2b = iso(4.5, 10.5);
      ctx.moveTo(r2a.x, r2a.y);
      ctx.lineTo(r2b.x, r2b.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Moving subtle urban commuter dots
      const carPos1 = ((state.time * 1.4) % 20) - 10;
      const car1 = iso(carPos1, 4.15, 0.08);
      ctx.fillStyle = '#6c1fd6';
      ctx.beginPath();
      ctx.arc(car1.x, car1.y, 2.7, 0, Math.PI * 2);
      ctx.fill();
      const carPos2 = 10 - ((state.time * 1.1) % 20);
      const car2 = iso(4.85, carPos2, 0.08);
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.arc(car2.x, car2.y, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Street labels
      const lbl1 = iso(-3.2, 4.55);
      ctx.fillStyle = '#5c6478';
      ctx.font = '700 8.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(S.ave1, lbl1.x, lbl1.y + 3);

      // 3. Nearby Vacant Lots ("Terrenos livres próximos")
      if (state.showLots) {
        const lot1 = [iso(6.0, -2.5), iso(9.2, -2.5), iso(9.2, 2.5), iso(6.0, 2.5)];
        drawPoly(lot1, 'rgba(22, 163, 74, 0.10)', '#16a34a', 1.5, [5, 4]);
        const lc1 = iso(7.6, 0.0);
        ctx.fillStyle = '#15803d';
        ctx.font = '700 9px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${S.vacantLbl} · 1.850 m²`, lc1.x, lc1.y);

        const lot2 = [iso(-3.2, 6.0), iso(2.4, 6.0), iso(2.4, 9.0), iso(-3.2, 9.0)];
        drawPoly(lot2, 'rgba(108, 31, 214, 0.08)', '#7c3aed', 1.5, [5, 4]);
        const lc2 = iso(-0.4, 7.5);
        ctx.fillStyle = '#6c1fd6';
        ctx.fillText(`${S.vacantLbl} · 2.400 m²`, lc2.x, lc2.y);
      }

      // 4. Neighborhood Park & Green Strip
      drawPoly([iso(-9.6, -2.8), iso(-4.4, -2.8), iso(-4.4, 2.6), iso(-9.6, 2.6)], '#dff2e6', '#c2e5cf', 1);

      // 5. Surrounding Context Buildings (with dynamic solar shadows)
      const neighbors = [
        { x: -8.6, y: -8.2, dx: 3.1, dy: 2.6, h: 2.8 },
        { x: -3.6, y: -8.8, dx: 3.4, dy: 2.8, h: 4.1 },
        { x: 0.6, y: -8.4, dx: 2.4, dy: 2.6, h: 2.3 },
        { x: 6.2, y: -8.4, dx: 3.0, dy: 3.2, h: 3.4 },
        { x: 6.2, y: 6.2, dx: 2.8, dy: 2.6, h: 2.6 }
      ];

      neighbors.forEach((b) => drawShadow(b.x, b.y, b.dx, b.dy, b.h, sv));
      neighbors.forEach((b) => {
        drawBox(b.x, b.y, 0, b.dx, b.dy, b.h, '#ffffff', '#e4e8f2', '#d2d8e8', '#c3cadc', 0.8);
      });

      // Park trees
      [[-8.4, -1.5], [-6.8, -1.8], [-8.2, 0.8], [-5.8, 1.4], [-7.2, 0.1]].forEach(([tx, ty]) => drawTree(tx, ty, 0.9));

      // 6. MAIN CONSTRUCTION PARCEL (Canteiro Georreferenciado: x -3.2..3.0, y -3.2..3.0)
      const isFinished = p >= 93;
      drawPoly(
        [iso(-3.2, -3.2), iso(3.0, -3.2), iso(3.0, 3.0), iso(-3.2, 3.0)],
        isFinished ? '#f6f7fb' : '#ebe5d9',
        isFinished ? '#c8d1e4' : '#c7bba5',
        1.4
      );

      // Excavation / Foundation pit in Stages 1–3
      if (p >= 4 && p < 32) {
        const pitDepth = Math.min(1, (p - 4) / 10);
        drawPoly(
          [iso(-2.1, -2.1), iso(2.0, -2.1), iso(2.0, 2.0), iso(-2.1, 2.0)],
          `rgba(186, 166, 140, ${0.45 + pitDepth * 0.35})`,
          '#9c8568',
          1.2
        );
      }

      // Site Hoarding / Tapume & Site Logistics (Stages 1–7, removed at Stage 8 handover)
      if (!isFinished && p >= 2) {
        const fenceH = 0.24;
        // Back edges of hoarding
        drawPoly([iso(-3.2, -3.2, 0), iso(3.0, -3.2, 0), iso(3.0, -3.2, fenceH), iso(-3.2, -3.2, fenceH)], '#6c1fd6', '#4c1499', 0.7);
        drawPoly([iso(-3.2, -3.2, 0), iso(-3.2, 3.0, 0), iso(-3.2, 3.0, fenceH), iso(-3.2, -3.2, fenceH)], '#5b16b8', '#4c1499', 0.7);

        // Site Office Container (Escritório de Obra)
        drawBox(-2.9, 1.6, 0, 1.4, 0.75, 0.52, '#ffffff', '#dfd1fa', '#c4b5fd', '#7c3aed', 0.8);
        // Material laydown / rebar bay
        drawBox(1.85, 1.85, 0, 0.9, 0.8, 0.22, '#cbd5e1', '#94a3b8', '#64748b', '#475569', 0.7);

        // Concrete mixer truck during foundation/superstructure stages
        if (p >= 14 && p <= 74) {
          drawBox(-2.6, -0.4, 0, 0.55, 1.05, 0.42, '#f8fafc', '#fbbf24', '#d97706', '#b45309', 0.7);
        }
      }

      // STAGE 2: Foundation Piles & Grade Beams (12–28%)
      if (p >= 12 && p < 34) {
        const fProg = Math.min(1, (p - 12) / 12);
        const cols = [-1.6, -0.55, 0.55, 1.55];
        let count = 0;
        const maxCount = Math.ceil(fProg * 16);
        for (const cx of cols) {
          for (const cy of cols) {
            if (count++ < maxCount) {
              drawBox(cx - 0.16, cy - 0.16, 0, 0.32, 0.32, 0.24, '#cbd5e1', '#94a3b8', '#64748b', '#475569', 0.6);
            }
          }
        }
      }

      // Compute current constructed tower height for dynamic cast shadow!
      const totalFloors = 10;
      const podiumH = p >= 24 ? Math.min(1.05, ((p - 24) / 12) * 1.05) : 0;
      let builtFloors = 0;
      if (p >= 36) {
        builtFloors = Math.min(totalFloors, ((p - 36) / 32) * totalFloors);
      }
      const floorH = 0.54;
      const roofH = p >= 66 ? Math.min(0.62, ((p - 66) / 6) * 0.62) : 0;
      const currentTotalH = podiumH + builtFloors * floorH + roofH;

      // Cast building shadow onto map!
      if (podiumH > 0.1) {
        drawShadow(-2.0, -2.0, 4.0, 3.8, podiumH, sv);
      }
      if (builtFloors > 0.1) {
        drawShadow(-1.45, -1.55, 2.9, 2.8, currentTotalH, sv);
      }

      // STAGE 3: Podium / Basement / Transfer Slab (24–100%)
      if (p >= 24) {
        const podClad = p >= 82;
        drawBox(
          -2.0, -2.0, 0, 4.0, 3.8, podiumH,
          podClad ? '#f1f5f9' : '#d8dde8',
          podClad ? '#cbd5e1' : '#b8c0d0',
          podClad ? '#94a3b8' : '#9aa4b8',
          '#64748b',
          0.75
        );
        // Podium entrance glazing once cladding starts
        if (p >= 82) {
          drawBox(-1.1, 1.72, 0.08, 2.2, 0.12, 0.65, '#bae6fd', '#38bdf8', '#0284c7', '#0369a1', 0.6);
        }
      }

      // STAGES 4–8: 10-Story Tower Floor-by-Floor Construction
      if (builtFloors > 0) {
        const fullCount = Math.floor(builtFloors);
        const frac = builtFloors - fullCount;
        const masonryProg = p >= 70 ? Math.min(1, (p - 70) / 12) : 0;
        const facadeProg = p >= 82 ? Math.min(1, (p - 82) / 11) : 0;
        const masonryFloors = masonryProg * totalFloors;
        const facadeFloors = facadeProg * totalFloors;

        for (let f = 0; f < Math.ceil(builtFloors); f++) {
          const z0 = podiumH + f * floorH;
          const isPartial = f === fullCount && frac > 0.02;
          const thisH = isPartial ? floorH * frac : floorH;
          const isActivePour = (f === fullCount || (frac === 0 && f === fullCount - 1)) && p < 70;
          const isDelayedFloor = state.compareMode && !state.delayApproved && f === 5 && p >= 50 && p <= 88;
          const hasMasonry = f < masonryFloors;
          const hasFacade = f < facadeFloors;

          // Structural Columns (visible before facade closes)
          if (!hasFacade) {
            const colCoords = [
              [-1.4, -1.5], [0, -1.5], [1.32, -1.5],
              [-1.4, 0], [1.32, 0],
              [-1.4, 1.12], [0, 1.12], [1.32, 1.12]
            ];
            const colColorL = isDelayedFloor ? '#f59e0b' : isActivePour ? '#7c3aed' : '#94a3b8';
            const colColorR = isDelayedFloor ? '#d97706' : isActivePour ? '#5b16b8' : '#7c879b';
            colCoords.forEach(([cx, cy]) => {
              drawBox(cx, cy, z0, 0.14, 0.14, thisH * 0.85, '#e2e8f0', colColorL, colColorR, null);
            });

            // Central Elevator Core
            drawBox(-0.42, -0.42, z0, 0.84, 0.78, thisH, '#cbd5e1', '#94a3b8', '#64748b', '#475569', 0.5);
          }

          // STAGE 6: Masonry Infill + Federated MEP Risers
          if (hasMasonry && !hasFacade) {
            drawBox(-1.32, -1.42, z0 + 0.02, 2.64, 2.54, thisH * 0.82, '#f8fafc', '#e6ded5', '#d5c9bc', '#b8aa9b', 0.5);
            if (state.showMep) {
              // Hydraulic blue + Electrical orange + HVAC cyan risers along exterior shaft
              drawBox(1.22, -0.8, z0, 0.14, 0.14, thisH, '#60a5fa', '#2563eb', '#1d4ed8');
              drawBox(1.22, -0.5, z0, 0.14, 0.14, thisH, '#fb923c', '#ea580c', '#c2410c');
              drawBox(-1.36, 0.3, z0, 0.16, 0.22, thisH, '#22d3ee', '#0891b2', '#0e7490');
            }
          }

          // STAGE 7: Curtain Wall Glass Facade, Balconies & Brises
          if (hasFacade) {
            const leftGlass = isDelayedFloor ? '#fbbf24' : '#bfdbfe';
            const rightGlass = isDelayedFloor ? '#d97706' : '#93c5fd';
            drawBox(-1.42, -1.52, z0, 2.84, 2.74, thisH * 0.86, '#f8fafc', leftGlass, rightGlass, '#64748b', 0.6);

            // Architectural mullions & vertical brises
            for (let m = -1.0; m <= 1.0; m += 0.5) {
              const a = iso(m, 1.22, z0);
              const b = iso(m, 1.22, z0 + thisH * 0.86);
              ctx.strokeStyle = 'rgba(255,255,255,0.75)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }

          // Floor Slab Deck (Top of every floor)
          let slabTop = '#eef2f6';
          let slabL = '#cbd5e1';
          let slabR = '#94a3b8';
          let slabStroke = '#64748b';

          if (isDelayedFloor) {
            slabTop = '#fef08a';
            slabL = '#f59e0b';
            slabR = '#d97706';
            slabStroke = '#b45309';
          } else if (isActivePour) {
            slabTop = '#d8b4fe';
            slabL = '#8b3dff';
            slabR = '#6c1fd6';
            slabStroke = '#5514a8';
          } else if (state.compareMode && !hasFacade) {
            slabTop = '#dcfce7';
            slabL = '#4ade80';
            slabR = '#16a34a';
            slabStroke = '#15803d';
          } else if (hasFacade) {
            slabTop = '#ffffff';
            slabL = '#e2e8f0';
            slabR = '#cbd5e1';
            slabStroke = '#94a3b8';
          }

          if (!isPartial || frac > 0.55) {
            drawBox(-1.48, -1.58, z0 + thisH * 0.82, 2.96, 2.86, 0.11, slabTop, slabL, slabR, slabStroke, 0.65);
          }
        }
      }

      // STAGE 5+: Mechanical Penthouse / Barrilete & Roof Garden
      if (roofH > 0.05) {
        const zRoof = podiumH + totalFloors * floorH;
        drawBox(-0.85, -0.9, zRoof, 1.7, 1.6, roofH, '#ffffff', '#e2e8f0', '#cbd5e1', '#94a3b8', 0.75);
        if (p >= 93) {
          // Rooftop green crown terrace
          drawPoly(
            [iso(-1.3, -1.4, zRoof + 0.02), iso(1.3, -1.4, zRoof + 0.02), iso(1.3, 1.1, zRoof + 0.02), iso(-1.3, 1.1, zRoof + 0.02)],
            'rgba(82, 183, 136, 0.35)',
            '#40916c',
            0.8
          );
        }
      }

      // ARTICULATED TOWER CRANE (Stages 2–7, demobilized at Stage 8!)
      if (p >= 16 && p < 93) {
        const craneX = 2.25;
        const craneY = -2.2;
        const mastH = Math.max(3.2, currentTotalH + 1.5);
        // Lattice mast
        drawBox(craneX - 0.14, craneY - 0.14, 0, 0.28, 0.28, mastH, '#fde047', '#eab308', '#ca8a04', '#a16207', 0.75);

        // Rotating Jib
        const slew = Math.sin(state.time * 0.55) * 0.45 + 2.35;
        const jibLen = 4.2;
        const counterLen = 1.4;
        const mastTop = iso(craneX, craneY, mastH);
        const jibTip = iso(craneX + Math.cos(slew) * jibLen, craneY + Math.sin(slew) * jibLen, mastH + 0.12);
        const counterTip = iso(craneX - Math.cos(slew) * counterLen, craneY - Math.sin(slew) * counterLen, mastH + 0.05);
        const apex = iso(craneX, craneY, mastH + 0.72);

        // Guy cables
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(apex.x, apex.y);
        ctx.lineTo(jibTip.x, jibTip.y);
        ctx.moveTo(apex.x, apex.y);
        ctx.lineTo(counterTip.x, counterTip.y);
        ctx.stroke();

        // Jib boom
        ctx.strokeStyle = '#eab308';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(counterTip.x, counterTip.y);
        ctx.lineTo(jibTip.x, jibTip.y);
        ctx.stroke();

        // Trolley & vertical hoist hook
        const trolleyFrac = 0.58 + Math.sin(state.time * 0.8) * 0.16;
        const hx = craneX + Math.cos(slew) * jibLen * trolleyFrac;
        const hy = craneY + Math.sin(slew) * jibLen * trolleyFrac;
        const hookTop = iso(hx, hy, mastH + 0.08);
        const hookBot = iso(hx, hy, Math.max(currentTotalH + 0.2, 1.2));
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(hookTop.x, hookTop.y);
        ctx.lineTo(hookBot.x, hookBot.y);
        ctx.stroke();

        ctx.fillStyle = '#6c1fd6';
        ctx.beginPath();
        ctx.arc(hookBot.x, hookBot.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // STAGE 8: Landscaping, Reflecting Pool & Completed Plaza (93–100%)
      if (isFinished) {
        // Reflecting pool & entry walkway
        drawPoly([iso(-1.3, 2.0), iso(1.3, 2.0), iso(1.3, 2.7), iso(-1.3, 2.7)], '#bae6fd', '#38bdf8', 1);
        drawPoly([iso(-2.8, -2.8), iso(-2.2, -2.8), iso(-2.2, 2.8), iso(-2.8, 2.8)], '#d8f3dc', '#95d5b2', 0.8);
        [[-2.5, -2.0], [-2.5, 0.2], [-2.5, 2.3], [2.4, 2.3], [2.4, -1.8]].forEach(([tx, ty]) => drawTree(tx, ty, 0.95));
      }

      // Floating Variance Callout Badge on 6th Floor when Compare Mode active & unapproved
      if (state.compareMode && !state.delayApproved && p >= 50 && p <= 88) {
        const pin = iso(1.55, 0.2, podiumH + 5.6 * floorH);
        ctx.save();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(pin.x, pin.y);
        ctx.lineTo(pin.x + 22, pin.y - 18);
        ctx.stroke();

        const bx = pin.x + 22;
        const by = pin.y - 30;
        ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
        const tw = ctx.measureText(S.delayTag).width + 18;
        ctx.fillStyle = '#fef3c7';
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(bx, by, tw, 22, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#92400e';
        ctx.textAlign = 'left';
        ctx.fillText(S.delayTag, bx + 9, by + 14.5);
        ctx.restore();
      }

      // Solar Compass Overlay
      drawSolarCompass();
    };

    /* --- 60fps Animation Loop --- */
    let lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      state.time += dt;

      // Smoothly glide solar hour when commanded by AI Agent
      if (Math.abs(state.targetSolarHour - state.solarHour) > 0.03) {
        state.solarHour += (state.targetSolarHour - state.solarHour) * Math.min(1, dt * 5);
        if (solarTimeEl) solarTimeEl.textContent = formatHour(state.solarHour);
        if (solarRange) solarRange.value = String(state.solarHour.toFixed(1));
      }

      if (state.playing) {
        state.progress += dt * 4.8; // Complete 0->100% cycle in ~21 seconds
        if (state.progress >= 100) {
          state.progress = 100;
          state.playing = false;
        }
        syncUI();
      }

      renderScene();
      requestAnimationFrame(tick);
    };

    syncUI();
    requestAnimationFrame(tick);
  }

  /* ========================================================================
     BOOTSTRAP
     ======================================================================== */
  document.addEventListener('DOMContentLoaded', () => {
    initDmbimDemo();
    initSyncBuildDemo();
  });
})();
