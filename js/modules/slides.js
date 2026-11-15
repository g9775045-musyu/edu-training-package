/**
 * ============================================================================
 * js/modules/slides.js - 슬라이드 구성안 관리 모듈
 * ============================================================================
 * 교직원 연수에서 발표할 슬라이드를 시간대별(도입·이론·실습 안내·마무리)로
 * 기획하고, 발표 화면 텍스트·시각 자료 가이드·소요 시간을 편집하는 모듈입니다.
 *
 * [연동 규약]
 * - window.TrainingApp.registerModule({ id: 'slides', title: '슬라이드 구성안', render })
 * - 모든 변경 사항은 store.setSection('slides', updatedSlides)로 즉시 저장됩니다.
 */
(function (global) {
  'use strict';

  // 사용자가 슬라이드를 모두 삭제했을 때 다시 샘플이 자동 생성되지 않도록
  // 최초 샘플 삽입 여부를 기억해 두는 localStorage 키입니다.
  var INIT_FLAG_KEY = 'edu_training_slides_initialized_v1';

  // 선택 가능한 시간대 라벨 목록
  var PHASE_OPTIONS = ['도입', '이론', '실습 안내', '마무리'];

  /**
   * 최초 1회(슬라이드 데이터가 비어 있을 때) 자동으로 채워 줄
   * 교직원 AI/에듀테크 연수용 기본 샘플 슬라이드(7장, 총 45분)를 생성합니다.
   *
   * @param {Object} store - TrainingStore 인스턴스 (고유 ID 생성용)
   * @returns {Array} 샘플 슬라이드 객체 배열
   */
  function createSampleSlides(store) {
    var rawSamples = [
      {
        phase: '도입',
        title: '연수 오프닝: 왜 지금 학교 현장에 AI인가?',
        duration: 5,
        keyMessage:
          '• 오늘 연수 목표: 교무·수업 업무 부담을 줄이는 실전 AI 활용법 익히기\n• 핵심 메시지: AI는 교사를 대체하는 도구가 아니라 교사의 시간을 돌려주는 보조교사',
        visualGuide:
          '표지형 레이아웃: 교실 일러스트와 연수 제목, 좌측에 오늘의 핵심 키워드 3개(업무 경감·수업 설계·안전한 활용) 아이콘 배치',
        speakerNote:
          '참여 교직원분들의 최근 행정·수업 고민을 1~2가지 가볍게 여쭤보며 분위기를 엽니다.'
      },
      {
        phase: '이론',
        title: '생성형 AI의 원리와 교직원이 알아야 할 한계',
        duration: 7,
        keyMessage:
          '• 생성형 AI는 "정답 검색기"가 아니라 "문맥 기반 다음 단어 예측기"\n• 환각(Hallucination) 현상 이해: 그럴듯하지만 틀린 정보는 교사의 최종 검토가 필수',
        visualGuide:
          '2단 비교 카드: [기존 검색엔진 vs 생성형 AI] 차이점 표 + 하단에 "교사의 최종 확인(Human-in-the-loop)" 강조 배너',
        speakerNote:
          '공문서·학부모 안내문 작성 시 사실 확인이 왜 중요한지 실제 오답 사례로 설명합니다.'
      },
      {
        phase: '이론',
        title: '학교 현장을 바꾸는 에듀테크·AI 활용 3대 영역',
        duration: 8,
        keyMessage:
          '1) 행정·업무 자동화: 가정통신문, 회의록 요약, 행사 기획안 초안\n2) 수업·평가 설계: 수준별 읽기 자료, 루브릭, 형성평가 문항 생성\n3) 학생 맞춤형 지원: 다문화 가정 번역, 개별 피드백 초안',
        visualGuide:
          '3열 카드 레이아웃: 행정/수업/학생지원 영역별 대표 아이콘과 실제 산출물 캡처 썸네일 배치',
        speakerNote:
          '오늘 실습에서는 이 중 가장 체감 효과가 큰 1번과 2번 영역을 직접 다뤄봅니다.'
      },
      {
        phase: '이론',
        title: '원하는 결과를 얻는 프롬프트 작성 4원칙 (R-C-T-F)',
        duration: 8,
        keyMessage:
          '• Role(역할): "너는 10년 차 초등/중등 교사야"\n• Context(맥락): 대상 학년, 학생 수준, 상황 설명\n• Task(지시): 작성할 문서/활동의 구체적 행동\n• Format(형식): 표, 글머리 기호, 300자 이내 등 출력 형태 지정',
        visualGuide:
          '가로형 4단계 프로세스 다이어그램 + 하단에 Bad 프롬프트 vs Good 프롬프트 Before/After 비교 박스',
        speakerNote:
          '실습 전에 교직원분들이 가장 어려워하는 "질문하는 법"을 한눈에 익히도록 강조합니다.'
      },
      {
        phase: '이론',
        title: '학교 AI 활용 시 반드시 지킬 개인정보·저작권 수칙',
        duration: 5,
        keyMessage:
          '• 학생 실명, 주민번호, 연락처, 성적 원자료 등 민감정보 입력 절대 금지\n• 입력 전 "홍길동 → 학생 A" 형태로 비식별화 처리 습관화\n• AI 생성 결과물의 저작권·출처 표기 및 학교 보안 지침 준수',
        visualGuide:
          '신호등 체크리스트: 빨간색(입력 금지 항목) / 노란색(검토 필요) / 초록색(안전 활용) 3색 카드',
        speakerNote:
          '보안 사고 예방을 위해 연수 중 실습에서도 실제 학생 데이터를 쓰지 않도록 안내합니다.'
      },
      {
        phase: '실습 안내',
        title: '실습 가이드: AI로 가정통신문 & 수업 활동지 10분 만에 만들기',
        duration: 7,
        keyMessage:
          '• 미션 1: R-C-T-F 공식을 적용해 학부모 안내문 초안 생성하기\n• 미션 2: 교과 단원에 맞는 수준별 활동 질문 3가지 뽑아보기\n• 막힐 때는 실습 워크시트의 예시 프롬프트를 복사해 수정하기',
        visualGuide:
          '실습 화면 스크린샷(1~3단계 번호 말풍선 표시) + 우측에 제한 시간 타이머 안내 배지',
        speakerNote:
          '실습 워크시트 탭(또는 인쇄물)을 보며 진행하도록 안내하고 순회 지도를 시작합니다.'
      },
      {
        phase: '마무리',
        title: '핵심 요약 및 우리 학교 적용 다짐 (Q&A)',
        duration: 5,
        keyMessage:
          '• 오늘 배운 한 가지: "완벽한 프롬프트보다, 일단 시켜보고 고치기(대화형 수정)"\n• 내일 당장 업무에 적용해 볼 작은 시도 1가지 정하기\n• 질의응답 및 사후 만족도 설문 참여 안내',
        visualGuide:
          '요약 타임라인(도입-원리-프롬프트-보안-실습) + 하단 설문 참여 QR코드 영역 Placeholder',
        speakerNote:
          '질문을 받은 뒤 사후 설문지 참여를 안내하며 연수를 마무리합니다.'
      }
    ];

    // 각 샘플에 고유 id와 순서(order)를 부여하여 반환합니다.
    return rawSamples.map(function (item, index) {
      return {
        id: store.generateId('slide'),
        order: index + 1,
        phase: item.phase,
        title: item.title,
        duration: item.duration,
        keyMessage: item.keyMessage,
        visualGuide: item.visualGuide,
        speakerNote: item.speakerNote
      };
    });
  }

  /**
   * 모듈 전용 스타일을 document.head에 한 번만 삽입합니다.
   * 공통 styles.css를 건드리지 않고도 슬라이드 카드와 인쇄 뷰를 깔끔하게 표현합니다.
   */
  function ensureModuleStyles() {
    if (document.getElementById('slides-module-style')) return;

    var style = document.createElement('style');
    style.id = 'slides-module-style';
    style.textContent =
      '.slides-list { display: flex; flex-direction: column; gap: 14px; }\n' +
      '.slide-card { border-left: 4px solid var(--primary); transition: border-color 0.15s ease; }\n' +
      '.slide-card[data-phase="도입"] { border-left-color: #0ea5e9; }\n' +
      '.slide-card[data-phase="이론"] { border-left-color: #2563eb; }\n' +
      '.slide-card[data-phase="실습 안내"] { border-left-color: #16a34a; }\n' +
      '.slide-card[data-phase="마무리"] { border-left-color: #7c3aed; }\n' +
      '.slide-card-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 1px solid var(--border-color); }\n' +
      '.slide-card-left { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }\n' +
      '.slide-num-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 58px; height: 26px; padding: 0 10px; border-radius: 999px; background-color: var(--primary-soft); color: var(--primary); font-weight: 700; font-size: 12px; }\n' +
      '.slide-card-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }\n' +
      '.slide-meta-row { display: grid; grid-template-columns: 150px 1fr 110px; gap: 12px; margin-bottom: 12px; }\n' +
      '.slide-body-grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 12px; }\n' +
      '.slide-note-row { margin-top: 10px; }\n' +
      '.slides-status-banner { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 10px 14px; border-radius: var(--radius-sm); background-color: var(--primary-soft); border: 1px solid #bfdbfe; color: #1e3a8a; font-size: 13px; margin-bottom: 16px; }\n' +
      '.slides-status-banner.is-warning { background-color: var(--warning-soft); border-color: #fcd34d; color: #92400e; }\n' +
      '.slides-status-banner.is-success { background-color: var(--success-soft); border-color: #86efac; color: #166534; }\n' +
      '.slides-print-only { display: none; }\n' +
      '@media (max-width: 900px) {\n' +
      '  .slide-meta-row { grid-template-columns: 1fr; }\n' +
      '  .slide-body-grid { grid-template-columns: 1fr; }\n' +
      '}\n' +
      '@media print {\n' +
      '  .slides-edit-only { display: none !important; }\n' +
      '  .slides-print-only { display: block !important; }\n' +
      '  .slide-print-title { margin: 0 0 6px; font-size: 15px; font-weight: 700; color: #0f172a; }\n' +
      '  .slide-print-grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 12px; margin-top: 8px; }\n' +
      '  .slide-print-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; font-size: 12px; white-space: pre-line; }\n' +
      '  .slide-print-label { font-size: 11px; font-weight: 700; color: #475569; margin-bottom: 4px; }\n' +
      '}\n';

    document.head.appendChild(style);
  }

  /**
   * 최초 1회 자동 샘플 삽입 여부를 확인하고, 필요하면 샘플을 저장합니다.
   * 사용자가 이미 한 번 이상 확인한 뒤 모든 슬라이드를 직접 삭제한 경우에는
   * 다시 샘플을 덮어쓰지 않도록 플래그로 보호합니다.
   */
  function ensureInitialSlides(store) {
    var currentSlides = store.getSection('slides');
    if (Array.isArray(currentSlides) && currentSlides.length > 0) {
      try {
        global.localStorage.setItem(INIT_FLAG_KEY, '1');
      } catch (e) {
        // localStorage 접근이 제한된 환경에서도 앱이 멈추지 않도록 무시합니다.
      }
      return currentSlides;
    }

    var alreadyInitialized = false;
    try {
      alreadyInitialized = global.localStorage.getItem(INIT_FLAG_KEY) === '1';
    } catch (e) {
      alreadyInitialized = false;
    }

    if (!alreadyInitialized) {
      var sampleSlides = createSampleSlides(store);
      try {
        global.localStorage.setItem(INIT_FLAG_KEY, '1');
      } catch (e) {
        // 무시
      }
      store.setSection('slides', sampleSlides);
      return sampleSlides;
    }

    return Array.isArray(currentSlides) ? currentSlides : [];
  }

  /**
   * 슬라이드 배열의 order 값을 1, 2, 3... 순번으로 깔끔하게 재정렬합니다.
   */
  function normalizeSlideOrders(slides) {
    return slides.map(function (slide, idx) {
      return Object.assign({}, slide, { order: idx + 1 });
    });
  }

  /**
   * 슬라이드 총 소요 시간(분)을 계산합니다.
   */
  function getSlidesTotalMinutes(slides) {
    return (slides || []).reduce(function (sum, item) {
      return sum + (Number(item && item.duration) || 0);
    }, 0);
  }

  /**
   * 타임테이블과 목표 강의 시간을 바탕으로 슬라이드에 권장되는 목표 시간(분)을 계산합니다.
   * - 타임테이블에 '실습' 외의 시간(도입·이론·마무리)이 있으면 그 합계를 우선 사용합니다.
   * - 없으면 전체 목표 시간의 50%를 권장 시간으로 사용합니다.
   */
  function getRecommendedSlideTargetMinutes(meta) {
    var targetMinutes = Number(meta && meta.targetMinutes) || 60;
    var timetable = Array.isArray(meta && meta.timetable) ? meta.timetable : [];

    var lectureMinutes = timetable.reduce(function (sum, row) {
      if (!row || row.phase === '실습') return sum;
      return sum + (Number(row.minutes) || 0);
    }, 0);

    if (lectureMinutes > 0) {
      return lectureMinutes;
    }
    return Math.max(10, Math.round(targetMinutes * 0.5));
  }

  /**
   * 목표 시간에 맞춰 각 슬라이드의 소요 시간(분)을 비례 배분합니다.
   * 모든 슬라이드는 최소 1분 이상을 보장하며, 합계가 목표 슬라이드 시간과 정확히 일치하도록 보정합니다.
   */
  function autoDistributeDurations(slides, targetSlideMinutes) {
    if (!slides || slides.length === 0) return [];

    // 슬라이드 수가 목표 분수보다 많으면 최소 1분씩 배정합니다.
    if (targetSlideMinutes <= slides.length) {
      return slides.map(function (slide) {
        return Object.assign({}, slide, { duration: 1 });
      });
    }

    // 기존 시간 비율을 가중치로 사용 (모두 0이면 동일 비율)
    var totalWeight = slides.reduce(function (sum, slide) {
      return sum + Math.max(1, Number(slide.duration) || 1);
    }, 0);

    var distributed = slides.map(function (slide) {
      var weight = Math.max(1, Number(slide.duration) || 1);
      var rawMinutes = Math.round((weight / totalWeight) * targetSlideMinutes);
      return Object.assign({}, slide, {
        duration: Math.max(1, rawMinutes)
      });
    });

    // 반올림으로 생긴 오차(차이)를 이론/본문 슬라이드부터 1분씩 가감해 정확히 맞춥니다.
    var currentSum = getSlidesTotalMinutes(distributed);
    var diff = targetSlideMinutes - currentSum;
    var guard = 0;

    while (diff !== 0 && guard < 200) {
      for (var i = 0; i < distributed.length && diff !== 0; i++) {
        if (diff > 0) {
          distributed[i].duration += 1;
          diff -= 1;
        } else if (diff < 0 && distributed[i].duration > 1) {
          distributed[i].duration -= 1;
          diff += 1;
        }
      }
      guard += 1;
    }

    return distributed;
  }

  /**
   * 상단 요약 정보(총 슬라이드 수, 총 소요 시간, 목표 시간 대비 상태)를 계산해
   * HTML 문자열 대신 텍스트/클래스만 부분 갱신할 때 사용합니다.
   */
  function computeSummaryInfo(slides, store) {
    var meta = store.getMeta() || {};
    var targetMinutes = Number(meta.targetMinutes) || 60;
    var slideCount = slides.length;
    var slideMinutes = getSlidesTotalMinutes(slides);
    var recommendedMinutes = getRecommendedSlideTargetMinutes(meta);
    var breakdown = store.getAssignedBreakdown();
    var totalAssigned = breakdown.total;
    var ratio = targetMinutes > 0 ? Math.round((slideMinutes / targetMinutes) * 100) : 0;

    var bannerClass = 'slides-status-banner';
    var guideText = '';

    if (slideCount === 0) {
      bannerClass += ' is-warning';
      guideText = '아직 등록된 슬라이드가 없습니다. "+ 슬라이드 추가" 또는 "기본 샘플 불러오기"를 눌러 시작하세요.';
    } else if (totalAssigned > targetMinutes) {
      bannerClass += ' is-warning';
      guideText =
        '슬라이드(' +
        slideMinutes +
        '분)와 실습 워크시트(' +
        breakdown.worksheet +
        '분) 합계가 목표 강의 시간(' +
        targetMinutes +
        '분)을 ' +
        (totalAssigned - targetMinutes) +
        '분 초과했습니다. "목표 시간에 맞춰 자동 배분"을 눌러 조정해 보세요.';
    } else if (Math.abs(slideMinutes - recommendedMinutes) <= 5) {
      bannerClass += ' is-success';
      guideText =
        '적정 분량입니다! 타임테이블의 강의·도입·마무리 권장 시간(' +
        recommendedMinutes +
        '분)과 균형이 잘 맞습니다.';
    } else {
      guideText =
        '현재 슬라이드는 목표 강의 시간(' +
        targetMinutes +
        '분)의 ' +
        ratio +
        '%입니다. (타임테이블 기준 권장 슬라이드 시간: 약 ' +
        recommendedMinutes +
        '분)';
    }

    return {
      slideCount: slideCount,
      slideMinutes: slideMinutes,
      targetMinutes: targetMinutes,
      recommendedMinutes: recommendedMinutes,
      ratio: ratio,
      worksheetMinutes: breakdown.worksheet,
      bannerClass: bannerClass,
      guideText: guideText
    };
  }

  /**
   * 슬라이드 구성안 화면을 렌더링하는 메인 함수입니다.
   */
  function renderSlidesModule(container, store, app) {
    ensureModuleStyles();

    var slides = ensureInitialSlides(store);
    var summary = computeSummaryInfo(slides, store);
    var esc = app.escapeHtml;

    // 1. 인쇄 시에만 보이는 섹션 소제목 (공통 문서 헤더는 index.html의 #print-only-header 사용)
    var printSectionTitleHtml =
      '<h2 class="slides-print-only" style="margin:0 0 12px; font-size:16px; font-weight:700; color:#0f172a;">1. 슬라이드 구성안</h2>';

    // 2. 페이지 상단 헤더 및 주요 액션 버튼 (.no-print로 인쇄 시 숨김)
    var pageHeaderHtml =
      '<div class="page-header no-print">' +
        '<div>' +
          '<h2 class="page-title">슬라이드 구성안</h2>' +
          '<p class="page-desc">시간대별 슬라이드 흐름, 발표 화면 텍스트, 시각 자료 가이드를 설계합니다.</p>' +
        '</div>' +
        '<div class="page-actions">' +
          '<button type="button" class="btn btn-primary" id="btn-slides-copy-ai-prompt" title="현재 슬라이드 전체 내용을 담아 제미나이/ChatGPT에서 수정 가능한 PPT를 만들 수 있는 프롬프트를 복사합니다">슬라이드 제작 AI 프롬프트 복사</button>' +
          '<button type="button" class="btn btn-secondary" id="btn-slides-load-sample">기본 샘플 불러오기</button>' +
          '<button type="button" class="btn btn-secondary" id="btn-slides-auto-distribute">목표 시간에 맞춰 자동 배분</button>' +
          '<button type="button" class="btn btn-secondary" id="btn-slides-print">인쇄하기</button>' +
          '<button type="button" class="btn btn-secondary" id="btn-slides-add">+ 슬라이드 추가</button>' +
        '</div>' +
      '</div>';

    // 3. 상단 요약 통계 박스 4개
    var summaryCardsHtml =
      '<div class="card">' +
        '<div class="grid-4">' +
          '<div class="stat-box">' +
            '<div class="stat-label">총 슬라이드 수</div>' +
            '<div class="stat-value" id="slides-stat-count">' + esc(String(summary.slideCount)) + '장</div>' +
            '<div class="stat-sub">발표 순서 기준</div>' +
          '</div>' +
          '<div class="stat-box">' +
            '<div class="stat-label">슬라이드 총 소요 시간</div>' +
            '<div class="stat-value" id="slides-stat-minutes">' + esc(String(summary.slideMinutes)) + '분</div>' +
            '<div class="stat-sub" id="slides-stat-ratio">목표 시간 대비 ' + esc(String(summary.ratio)) + '%</div>' +
          '</div>' +
          '<div class="stat-box">' +
            '<div class="stat-label">권장 슬라이드 배분</div>' +
            '<div class="stat-value" id="slides-stat-recommended">' + esc(String(summary.recommendedMinutes)) + '분</div>' +
            '<div class="stat-sub">실습 제외 타임테이블 기준</div>' +
          '</div>' +
          '<div class="stat-box">' +
            '<div class="stat-label">연수 목표 강의 시간</div>' +
            '<div class="stat-value" id="slides-stat-target">' + esc(String(summary.targetMinutes)) + '분</div>' +
            '<div class="stat-sub" id="slides-stat-worksheet">실습 워크시트 ' + esc(String(summary.worksheetMinutes)) + '분 배정</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="' + esc(summary.bannerClass) + ' no-print" id="slides-status-banner">' +
        '<span id="slides-status-text">' + esc(summary.guideText) + '</span>' +
      '</div>';

    // 4. 슬라이드 목록 (비어 있을 때는 안내 화면, 있으면 카드 목록 렌더링)
    var listHtml = '';
    if (slides.length === 0) {
      listHtml =
        '<div class="empty-state no-print">' +
          '<h3>등록된 슬라이드가 없습니다</h3>' +
          '<p>새 슬라이드를 직접 추가하거나, 교직원 AI 연수용 기본 샘플(7장, 45분)을 불러와 바로 수정해 보세요.</p>' +
          '<div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">' +
            '<button type="button" class="btn btn-secondary" id="btn-empty-load-sample">기본 샘플 불러오기</button>' +
            '<button type="button" class="btn btn-primary" id="btn-empty-add-slide">+ 첫 슬라이드 추가</button>' +
          '</div>' +
        '</div>';
    } else {
      listHtml = '<div class="slides-list">' +
        slides.map(function (slide, index) {
          var phase = slide.phase || '이론';
          var orderNum = index + 1;
          var durationVal = Number(slide.duration) || 1;
          var isFirst = index === 0;
          var isLast = index === slides.length - 1;

          // 시간대 선택 옵션 HTML 생성
          var phaseOptionsHtml = PHASE_OPTIONS.map(function (opt) {
            var selectedAttr = opt === phase ? ' selected' : '';
            return '<option value="' + esc(opt) + '"' + selectedAttr + '>' + esc(opt) + '</option>';
          }).join('');

          return (
            '<div class="card slide-card" data-slide-id="' + esc(slide.id) + '" data-phase="' + esc(phase) + '">' +
              // 카드 상단 바: 슬라이드 번호, 시간대 배지, 이동/삭제 버튼
              '<div class="slide-card-top">' +
                '<div class="slide-card-left">' +
                  '<span class="slide-num-badge">SLIDE ' + esc(String(orderNum)) + '</span>' +
                  '<span class="badge badge-primary js-phase-badge">' + esc(phase) + '</span>' +
                  '<span class="badge js-duration-badge">' + esc(String(durationVal)) + '분</span>' +
                '</div>' +
                '<div class="slide-card-actions no-print">' +
                  '<button type="button" class="btn btn-secondary btn-sm js-move-up" data-index="' + index + '"' + (isFirst ? ' disabled' : '') + '>▲ 위로</button>' +
                  '<button type="button" class="btn btn-secondary btn-sm js-move-down" data-index="' + index + '"' + (isLast ? ' disabled' : '') + '>▼ 아래로</button>' +
                  '<button type="button" class="btn btn-danger-outline btn-sm js-delete-slide" data-index="' + index + '">삭제</button>' +
                '</div>' +
              '</div>' +

              // 편집용 입력 폼 (인쇄 시에는 숨김 처리)
              '<div class="slides-edit-only">' +
                '<div class="slide-meta-row">' +
                  '<div class="form-group" style="margin-bottom:0;">' +
                    '<label class="form-label">시간대 라벨</label>' +
                    '<select class="input-select js-slide-field" data-index="' + index + '" data-field="phase">' +
                      phaseOptionsHtml +
                    '</select>' +
                  '</div>' +
                  '<div class="form-group" style="margin-bottom:0;">' +
                    '<label class="form-label">슬라이드 제목</label>' +
                    '<input type="text" class="input-text js-slide-field" data-index="' + index + '" data-field="title" value="' + esc(slide.title || '') + '" placeholder="예: 생성형 AI의 원리와 한계" />' +
                  '</div>' +
                  '<div class="form-group" style="margin-bottom:0;">' +
                    '<label class="form-label">소요 시간(분)</label>' +
                    '<input type="number" min="1" max="120" class="input-number js-slide-field" data-index="' + index + '" data-field="duration" value="' + esc(String(durationVal)) + '" />' +
                  '</div>' +
                '</div>' +

                '<div class="slide-body-grid">' +
                  '<div class="form-group" style="margin-bottom:0;">' +
                    '<label class="form-label">발표 화면 텍스트 (슬라이드 핵심 문구)</label>' +
                    '<textarea class="input-textarea js-slide-field" rows="4" data-index="' + index + '" data-field="keyMessage" placeholder="청중에게 보여줄 핵심 요약 문장을 입력하세요.">' + esc(slide.keyMessage || '') + '</textarea>' +
                  '</div>' +
                  '<div class="form-group" style="margin-bottom:0;">' +
                    '<label class="form-label">시각 자료 가이드 (이미지·도표·배치 안내)</label>' +
                    '<textarea class="input-textarea js-slide-field" rows="4" data-index="' + index + '" data-field="visualGuide" placeholder="예: 좌측 비교표, 우측 현장 사진 배치">' + esc(slide.visualGuide || '') + '</textarea>' +
                  '</div>' +
                '</div>' +

                '<div class="slide-note-row">' +
                  '<div class="form-group" style="margin-bottom:0;">' +
                    '<label class="form-label">발표자 메모 (선택)</label>' +
                    '<input type="text" class="input-text js-slide-field" data-index="' + index + '" data-field="speakerNote" value="' + esc(slide.speakerNote || '') + '" placeholder="슬라이드를 넘길 때 참고할 간단한 진행 팁을 적어두세요." />' +
                  '</div>' +
                '</div>' +
              '</div>' +

              // 인쇄 전용 깔끔한 읽기 뷰 (화면에서는 숨기고 인쇄 시에만 표시)
              '<div class="slides-print-only">' +
                '<h3 class="slide-print-title js-print-title">' + esc(slide.title || '(제목 없음)') + '</h3>' +
                '<div class="slide-print-grid">' +
                  '<div class="slide-print-box">' +
                    '<div class="slide-print-label">발표 화면 텍스트</div>' +
                    '<div class="js-print-keyMessage">' + esc(slide.keyMessage || '-') + '</div>' +
                  '</div>' +
                  '<div class="slide-print-box">' +
                    '<div class="slide-print-label">시각 자료 가이드</div>' +
                    '<div class="js-print-visualGuide">' + esc(slide.visualGuide || '-') + '</div>' +
                  '</div>' +
                '</div>' +
                (slide.speakerNote
                  ? '<div class="slide-print-box" style="margin-top:8px;"><div class="slide-print-label">발표자 메모</div><div class="js-print-speakerNote">' + esc(slide.speakerNote) + '</div></div>'
                  : '') +
              '</div>' +
            '</div>'
          );
        }).join('') +
      '</div>';
    }

    container.innerHTML = printSectionTitleHtml + pageHeaderHtml + summaryCardsHtml + listHtml;

    // ------------------------------------------------------------------------
    // 이벤트 연결 영역
    // ------------------------------------------------------------------------

    /**
     * 입력 중 포커스(커서)가 끊기지 않도록 전체 재렌더링 대신
     * 상단 요약 숫자와 안내 배너, 해당 카드의 배지/인쇄 미리보기만 부분 갱신합니다.
     */
    function refreshSummaryAndCardBadges(updatedSlides, cardEl, changedSlide) {
      var nextSummary = computeSummaryInfo(updatedSlides, store);

      var countEl = document.getElementById('slides-stat-count');
      var minsEl = document.getElementById('slides-stat-minutes');
      var ratioEl = document.getElementById('slides-stat-ratio');
      var recEl = document.getElementById('slides-stat-recommended');
      var targetEl = document.getElementById('slides-stat-target');
      var wsEl = document.getElementById('slides-stat-worksheet');
      var bannerEl = document.getElementById('slides-status-banner');
      var statusTextEl = document.getElementById('slides-status-text');

      if (countEl) countEl.textContent = nextSummary.slideCount + '장';
      if (minsEl) minsEl.textContent = nextSummary.slideMinutes + '분';
      if (ratioEl) ratioEl.textContent = '목표 시간 대비 ' + nextSummary.ratio + '%';
      if (recEl) recEl.textContent = nextSummary.recommendedMinutes + '분';
      if (targetEl) targetEl.textContent = nextSummary.targetMinutes + '분';
      if (wsEl) wsEl.textContent = '실습 워크시트 ' + nextSummary.worksheetMinutes + '분 배정';
      if (bannerEl) bannerEl.className = nextSummary.bannerClass + ' no-print';
      if (statusTextEl) statusTextEl.textContent = nextSummary.guideText;

      if (cardEl && changedSlide) {
        cardEl.setAttribute('data-phase', changedSlide.phase || '이론');
        var phaseBadge = cardEl.querySelector('.js-phase-badge');
        var durBadge = cardEl.querySelector('.js-duration-badge');
        if (phaseBadge) phaseBadge.textContent = changedSlide.phase || '이론';
        if (durBadge) durBadge.textContent = (Number(changedSlide.duration) || 1) + '분';

        var printTitle = cardEl.querySelector('.js-print-title');
        var printMsg = cardEl.querySelector('.js-print-keyMessage');
        var printVisual = cardEl.querySelector('.js-print-visualGuide');
        if (printTitle) printTitle.textContent = changedSlide.title || '(제목 없음)';
        if (printMsg) printMsg.textContent = changedSlide.keyMessage || '-';
        if (printVisual) printVisual.textContent = changedSlide.visualGuide || '-';
      }
    }

    // 새 슬라이드를 1장 추가하고 화면을 다시 그립니다.
    function handleAddSlide() {
      var current = store.getSection('slides') || [];
      var newSlide = {
        id: store.generateId('slide'),
        order: current.length + 1,
        phase: '이론',
        title: '새 슬라이드 ' + (current.length + 1),
        duration: 5,
        keyMessage: '',
        visualGuide: '',
        speakerNote: ''
      };
      var nextSlides = normalizeSlideOrders(current.concat([newSlide]));
      store.setSection('slides', nextSlides);
      app.showToast('새 슬라이드를 추가했습니다.', 'success');
      renderSlidesModule(container, store, app);
    }

    // 기본 샘플 슬라이드를 불러옵니다. (기존 항목이 있으면 모달로 확인)
    function handleLoadSample() {
      var current = store.getSection('slides') || [];
      var applySample = function () {
        var samples = createSampleSlides(store);
        try {
          global.localStorage.setItem(INIT_FLAG_KEY, '1');
        } catch (e) {
          // 무시
        }
        store.setSection('slides', samples);
        app.showToast('교직원 AI 연수 기본 샘플(7장, 45분)을 불러왔습니다.', 'success');
        renderSlidesModule(container, store, app);
      };

      if (current.length === 0) {
        applySample();
        return;
      }

      app.showModal({
        title: '기본 샘플 불러오기',
        message: '현재 작성된 슬라이드 ' + current.length + '장을 지우고 기본 샘플(7장, 45분)로 대체할까요?',
        confirmText: '샘플로 대체',
        cancelText: '취소',
        onConfirm: applySample
      });
    }

    // 목표 시간에 맞춰 자동 배분 버튼 동작
    function handleAutoDistribute() {
      var current = store.getSection('slides') || [];
      var currentMeta = store.getMeta() || {};
      var recommendedSlideMinutes = getRecommendedSlideTargetMinutes(currentMeta);

      // 슬라이드가 0장일 때는 샘플을 먼저 생성해 배분합니다.
      if (current.length === 0) {
        current = createSampleSlides(store);
      }

      var distributed = normalizeSlideOrders(autoDistributeDurations(current, recommendedSlideMinutes));
      store.setSection('slides', distributed);
      app.showToast(
        '목표 강의 시간(' + (currentMeta.targetMinutes || 60) + '분) 기준으로 슬라이드 시간을 ' + recommendedSlideMinutes + '분에 맞춰 배분했습니다.',
        'success'
      );
      renderSlidesModule(container, store, app);
    }

    // 현재 슬라이드 전체 내용을 담아 제미나이/ChatGPT에서 수정 가능한 PPT를 제작할 수 있는 프롬프트 생성 및 복사
    function handleCopyFinalSlidePrompt() {
      var current = store.getSection('slides') || [];
      if (current.length === 0) {
        app.showToast('먼저 슬라이드를 1장 이상 추가하거나 생성해 주세요.', 'warning');
        return;
      }
      var meta = store.getMeta() || {};
      var audience = meta.audience || '교직원';
      var level = meta.level || '입문';
      var topic = meta.topic || '교육 연수';
      var targetMinutes = Number(meta.targetMinutes) || 90;

      var slideDetails = current.map(function (s, idx) {
        return [
          '### 슬라이드 ' + (idx + 1) + ' [' + (s.phase || '이론') + ' / ' + (Number(s.duration) || 0) + '분]',
          '- 제목: ' + (s.title || ''),
          '- 발표 화면 핵심 텍스트:\n' + (s.keyMessage || '(내용 없음)'),
          '- 시각 자료 / 레이아웃 가이드: ' + (s.visualGuide || '(지정 없음)'),
          '- 발표자 메모: ' + (s.speakerNote || '(없음)')
        ].join('\n');
      }).join('\n\n');

      var promptText = [
        '당신은 대한민국 교육 현장(' + audience + ' 대상)의 최고 수준 프레젠테이션 디자이너이자 교육 콘텐츠 전문가입니다.',
        '아래 [연수 개요]와 [슬라이드별 구성안]을 바탕으로, 제가 바로 열어서 디자인과 문구를 수정할 수 있는 고품질 16:9 PPT 프레젠테이션을 제작해 주세요.',
        '',
        '[연수 개요]',
        '- 연수 주제: ' + topic,
        '- 대상 및 수준: ' + audience + ' (' + level + ' 수준)',
        '- 전체 강의 시간: ' + targetMinutes + '분 (총 ' + current.length + '장)',
        '',
        '[시각 디자인 & 콘텐츠 풍부화 지침]',
        '1. 정보 디자인 원칙: 단순한 글머리 기호(Bullet) 나열을 피하고, 각 슬라이드의 성격에 맞게 [2단 비교 카드(Before/After)], [3~4단계 가로 프로세스], [신호등 체크리스트(금지·주의·권장)], [상황극/대화 말풍선], [핵심 요약 하단 배너]로 시각적으로 구조화해 주세요.',
        '2. 콘텐츠 확장: 아래 구성안의 핵심 내용을 그대로 복붙만 하지 말고, 대상(' + audience + ', ' + level + ')의 눈높이에 맞는 구체적인 학교/생활 사례 문구, 실천 팁 박스, 기억해야 할 핵심 한 줄 메시지를 풍성하게 보완해 주세요.',
        '3. 타이포그래피와 여백: 16:9 와이드 비율 기준으로 제목(24~28pt Bold), 소제목(18pt Bold), 본문(14~16pt), 여백 35% 이상을 유지하며 깔끔한 교육용 팔레트(딥 네이비 + 민트 + 슬레이트 + 포인트 코랄/앰버)를 적용해 주세요.',
        '4. 발표자 노트(Speaker Notes): 각 슬라이드마다 강사가 바로 읽을 수 있는 자연스러운 구어체 설명과 청중에게 던질 상호작용 질문을 3~4문장 이상 풍부하게 채워 주세요.',
        '5. 수정 가능한 출력 형태:',
        '   - (A) 제미나이 Canvas / Google Slides에서 바로 열어서 편집할 수 있는 슬라이드별 완성본 구조로 출력하고,',
        '   - (B) 필요 시 PowerPoint(.pptx) 파일로 즉시 변환·수정할 수 있는 Python(python-pptx) 전체 실행 코드 또는 Google Apps Script 코드도 함께 제공해 주세요.',
        '',
        '[슬라이드별 구성안]',
        slideDetails
      ].join('\n');

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(promptText).then(function () {
          app.showToast('수정 가능한 PPT 제작용 AI 프롬프트(' + current.length + '장 포함)가 복사되었습니다! 제미나이/ChatGPT에 붙여넣으세요.', 'success');
        }).catch(function () {
          app.showModal({
            title: '슬라이드 제작 AI 프롬프트',
            message: promptText,
            confirmText: '닫기',
            cancelText: null
          });
        });
      } else {
        app.showModal({
          title: '슬라이드 제작 AI 프롬프트',
          message: promptText,
          confirmText: '닫기',
          cancelText: null
        });
      }
    }

    // 상단 버튼 이벤트 연결
    var copyAiPromptBtn = document.getElementById('btn-slides-copy-ai-prompt');
    var addBtn = document.getElementById('btn-slides-add');
    var loadSampleBtn = document.getElementById('btn-slides-load-sample');
    var autoDistBtn = document.getElementById('btn-slides-auto-distribute');
    var printBtn = document.getElementById('btn-slides-print');
    var emptyLoadBtn = document.getElementById('btn-empty-load-sample');
    var emptyAddBtn = document.getElementById('btn-empty-add-slide');

    if (copyAiPromptBtn) copyAiPromptBtn.addEventListener('click', handleCopyFinalSlidePrompt);
    if (addBtn) addBtn.addEventListener('click', handleAddSlide);
    if (loadSampleBtn) loadSampleBtn.addEventListener('click', handleLoadSample);
    if (autoDistBtn) autoDistBtn.addEventListener('click', handleAutoDistribute);
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        global.print();
      });
    }
    if (emptyLoadBtn) emptyLoadBtn.addEventListener('click', handleLoadSample);
    if (emptyAddBtn) emptyAddBtn.addEventListener('click', handleAddSlide);

    // 각 슬라이드 카드의 입력 필드 수정 이벤트 연결 (입력 즉시 localStorage 저장)
    var fieldEls = container.querySelectorAll('.js-slide-field');
    fieldEls.forEach(function (el) {
      var eventName = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(eventName, function () {
        var idx = Number(el.getAttribute('data-index'));
        var field = el.getAttribute('data-field');
        var current = (store.getSection('slides') || []).slice();
        if (!current[idx]) return;

        var nextItem = Object.assign({}, current[idx]);
        if (field === 'duration') {
          var parsed = parseInt(el.value, 10);
          nextItem.duration = isNaN(parsed) || parsed < 1 ? 1 : parsed;
        } else {
          nextItem[field] = el.value;
        }

        current[idx] = nextItem;
        store.setSection('slides', current);

        var cardEl = el.closest('.slide-card');
        refreshSummaryAndCardBadges(current, cardEl, nextItem);
      });

      // 숫자 입력 칸에서 포커스를 잃었을 때 빈 값/0이면 1로 보정해 보여줍니다.
      if (el.getAttribute('data-field') === 'duration') {
        el.addEventListener('blur', function () {
          var parsed = parseInt(el.value, 10);
          if (isNaN(parsed) || parsed < 1) {
            el.value = '1';
          }
        });
      }
    });

    // 위/아래 순서 이동 버튼 이벤트 연결
    container.querySelectorAll('.js-move-up').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = Number(btn.getAttribute('data-index'));
        var current = (store.getSection('slides') || []).slice();
        if (idx <= 0 || idx >= current.length) return;

        var temp = current[idx - 1];
        current[idx - 1] = current[idx];
        current[idx] = temp;

        store.setSection('slides', normalizeSlideOrders(current));
        renderSlidesModule(container, store, app);
      });
    });

    container.querySelectorAll('.js-move-down').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = Number(btn.getAttribute('data-index'));
        var current = (store.getSection('slides') || []).slice();
        if (idx < 0 || idx >= current.length - 1) return;

        var temp = current[idx + 1];
        current[idx + 1] = current[idx];
        current[idx] = temp;

        store.setSection('slides', normalizeSlideOrders(current));
        renderSlidesModule(container, store, app);
      });
    });

    // 삭제 버튼 이벤트 연결 (반드시 app.showModal로 확인 후 삭제)
    container.querySelectorAll('.js-delete-slide').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = Number(btn.getAttribute('data-index'));
        var current = (store.getSection('slides') || []).slice();
        var target = current[idx];
        if (!target) return;

        app.showModal({
          title: '슬라이드 삭제 확인',
          message:
            'SLIDE ' +
            (idx + 1) +
            ' (' +
            (target.title || '제목 없음') +
            ')을(를) 삭제하시겠습니까?\n삭제한 내용은 되돌릴 수 없습니다.',
          confirmText: '삭제',
          cancelText: '취소',
          onConfirm: function () {
            current.splice(idx, 1);
            store.setSection('slides', normalizeSlideOrders(current));
            app.showToast('슬라이드를 삭제했습니다.', 'info');
            renderSlidesModule(container, store, app);
          }
        });
      });
    });
  }

  // 공통 셸(TrainingApp)에 'slides' 모듈을 등록합니다.
  if (global.TrainingApp && typeof global.TrainingApp.registerModule === 'function') {
    global.TrainingApp.registerModule({
      id: 'slides',
      title: '슬라이드 구성안',
      initDefaults: ensureInitialSlides,
      render: renderSlidesModule
    });
  } else {
    console.error('[slides.js] window.TrainingApp을 찾을 수 없어 모듈을 등록하지 못했습니다.');
  }
})(window);
