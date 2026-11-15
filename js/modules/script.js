/**
 * ============================================================================
 * js/modules/script.js - 발표자 스크립트(강연 대본 & Q&A) 관리 모듈
 * ============================================================================
 * 이 파일은 교직원 연수 패키지 빌더의 '발표자 스크립트' 탭을 담당합니다.
 *
 * [주요 기능]
 * 1. 구어체 강연 대본 섹션 관리 (구간, 소제목, 예상 소요 시간, 대본, 발화 팁)
 * 2. 예상 질문(Q&A) 및 모범 답변 관리 (질문 카테고리, 질문, 답변)
 * 3. 대본 섹션 및 Q&A 추가 · 수정 · 삭제 (삭제 시 app.showModal로 재확인)
 * 4. 총 대본 예상 시간 자동 계산 및 연수 목표 시간과의 비교 표시
 * 5. 전체 대본 / 구간별 대본 클립보드 복사 및 인쇄(.no-print 활용)
 * 6. 초기 데이터가 비어 있을 때 실전 교직원 연수용 샘플 데이터 자동 제공
 *
 * [연동 규약]
 * - window.TrainingApp.registerModule({ id: 'script', ... }) 로 등록합니다.
 * - 모든 변경 사항은 store.setSection('script', { sections, qna }) 로 즉시 저장되어
 *   브라우저를 새로고침해도 localStorage에 그대로 유지됩니다.
 */
(function (global) {
  'use strict';

  // 대본 구간 선택지 (연수 흐름 순서대로 구성)
  var STAGE_OPTIONS = ['도입', '핵심 설명', '실습 안내', '마무리'];

  // Q&A 카테고리 선택지 (교직원 연수에서 자주 나오는 질문 주제)
  var QNA_CATEGORIES = [
    '보안·개인정보',
    '수업 적용',
    '업무 경감',
    '도구·비용',
    '기타'
  ];

  // 구간별 배지 색상을 구분하기 위한 보조 스타일 매핑
  var STAGE_BADGE_STYLES = {
    '도입': 'background-color:#eff6ff;color:#1d4ed8;border-color:#bfdbfe;',
    '핵심 설명': 'background-color:#f0fdf4;color:#15803d;border-color:#bbf7d0;',
    '실습 안내': 'background-color:#fffbeb;color:#b45309;border-color:#fde68a;',
    '마무리': 'background-color:#f5f3ff;color:#6d28d9;border-color:#ddd6fe;'
  };

  /**
   * 초기 데이터가 비어 있을 때 제공할 실전 교직원 연수용 샘플 데이터를 생성합니다.
   * - store.generateId()를 사용해 각 항목마다 겹치지 않는 고유 ID를 부여합니다.
   *
   * @param {Object} store - window.TrainingStore 객체
   * @returns {{ sections: Array, qna: Array }} 샘플 대본과 Q&A 데이터
   */
  function createDefaultScriptData(store) {
    var makeId = function (prefix, fallbackIndex) {
      if (store && typeof store.generateId === 'function') {
        return store.generateId(prefix);
      }
      return prefix + '_' + Date.now() + '_' + fallbackIndex;
    };

    var sections = [
      {
        id: makeId('sec', 1),
        stage: '도입',
        title: '인사 및 연수 목표 안내 (공감대 형성)',
        duration: 8,
        scriptText:
          '선생님들, 바쁘신 학기 중에도 귀한 시간 내어 함께해 주셔서 감사합니다.\n\n' +
          '오늘 우리가 다룰 주제는 "거창한 AI 기술"이 아닙니다. 바로 내일 아침 출근해서 가정통신문 한 장, 학급 공지 하나, 수업 활동지 한 장을 만들 때 30분 걸리던 일을 5분으로 줄여주는 실용적인 도구 활용법입니다.\n\n' +
          '혹시 "나는 컴퓨터를 잘 못 다루는데 따라갈 수 있을까?" 걱정하시는 분 계실까요? 오늘 연수는 코딩이나 어려운 용어 없이, 평소 쓰시는 한국어 문장 그대로 입력해서 결과를 얻는 방식으로만 진행합니다. 편안한 마음으로 따라와 주세요.',
        tip: '처음 2분은 시선을 맞추고 천천히 말하며 긴장을 풀어주세요. "30분을 5분으로" 부분에서 손짓으로 강조하면 집중도가 올라갑니다.'
      },
      {
        id: makeId('sec', 2),
        stage: '핵심 설명',
        title: '생성형 AI의 원리와 교직 활용 3원칙',
        duration: 15,
        scriptText:
          '먼저 생성형 AI를 잘 쓰기 위한 아주 간단한 핵심 원리 한 가지만 짚고 넘어가겠습니다.\n\n' +
          'AI는 정답을 검색하는 백과사전이 아니라, 우리가 준 역할과 맥락에 맞춰 가장 그럴듯한 초안을 빠르게 써주는 "성실한 인턴 조교"라고 생각하시면 됩니다.\n\n' +
          '그래서 첫째, "역할(누구인지)"을 정해주고, 둘째, "대상(학생·학부모 등)"을 알려주고, 셋째, "형식(표, 3줄 요약 등)"을 지정하면 결과물의 품질이 확 달라집니다.\n\n' +
          '단, 가장 중요한 원칙이 있습니다. 학생의 실명, 연락처, 성적 등 개인정보는 절대 입력하지 않는 것입니다. 항상 "김OO"이나 "중학교 2학년 학생"처럼 비식별화해서 입력해야 안전합니다.',
        tip: '비식별화(개인정보 보호) 원칙은 목소리 톤을 한 단계 낮추어 분명하고 단호하게 전달하세요.'
      },
      {
        id: makeId('sec', 3),
        stage: '실습 안내',
        title: '실전 프롬프트 작성 및 결과물 다듬기 실습',
        duration: 25,
        scriptText:
          '자, 이제 직접 화면을 보면서 함께 실습해 보겠습니다. 나눠드린 실습 워크시트의 1번 예제를 함께 입력해 볼까요?\n\n' +
          '지금부터는 "초안 생성 -> 검토 및 수정 요청 -> 최종 다듬기" 순서로 3단계 대화를 해볼 겁니다. 한 번에 완벽한 글이 나오지 않더라도 실망하지 마세요. 옆에 있는 동료 선생님께 "조금 더 부드러운 말투로 고쳐줘"라고 부탁하듯, AI에게도 그대로 추가 요청을 하시면 됩니다.\n\n' +
          '진행하시다가 화면이 다르거나 막히시는 분은 바로 손을 들어 주세요. 제가 자리로 직접 가서 함께 봐드리겠습니다. 15분 동안 실습을 진행하고, 잘 만들어진 사례 두 분 정도를 함께 공유해 보겠습니다.',
        tip: '실습 시작 후 3분 안에 자리 사이를 돌며 로그인이나 화면 접속이 막힌 선생님이 없는지 빠르게 확인하세요.'
      },
      {
        id: makeId('sec', 4),
        stage: '마무리',
        title: '핵심 요약, 윤리 점검 및 사후 설문 안내',
        duration: 7,
        scriptText:
          '오늘 실습해 보시니 어떠셨나요? 처음에는 낯설어도 두세 번만 직접 써보시면 내 업무 스타일에 맞는 나만의 프롬프트가 금방 쌓이게 됩니다.\n\n' +
          '오늘 기억하실 세 가지만 다시 짚겠습니다. 첫째, AI 결과물은 반드시 선생님의 눈으로 사실 여부를 최종 확인한다. 둘째, 학생 개인정보는 절대 입력하지 않는다. 셋째, 거창한 활용보다 당장 내일 쓸 작은 업무 하나부터 적용해 본다.\n\n' +
          '마지막으로 화면에 띄워진 사후 설문 링크에 오늘 소감과 추가로 배우고 싶은 주제를 남겨주시면, 다음 연수를 준비할 때 적극 반영하겠습니다. 오늘 수고 많으셨습니다!',
        tip: '마무리 멘트 후 사후 설문 QR코드 또는 링크 안내 화면을 최소 2분간 유지해 주세요.'
      }
    ];

    var qna = [
      {
        id: makeId('qna', 1),
        category: '보안·개인정보',
        question: '학생 생활기록부나 상담 내용을 AI에 넣어서 다듬어도 되나요?',
        answer:
          '학생의 실명, 학번, 연락처, 구체적인 가정사 등 개인을 식별할 수 있는 정보는 절대 입력하시면 안 됩니다. 활용하실 때는 반드시 이름을 제거하거나 "고1 학생 A"처럼 비식별화하고, 민감한 정보는 제외한 핵심 행동 특성 키워드만 입력해 문장 구성의 참고용으로만 사용하시기 바랍니다.'
      },
      {
        id: makeId('qna', 2),
        category: '수업 적용',
        question: 'AI가 가끔 사실과 다른 정보(환각 현상)를 그럴듯하게 말하는데 어떻게 구분하나요?',
        answer:
          '생성형 AI는 통계적으로 자연스러운 문장을 만드는 도구이므로 법령, 연도, 통계 수치, 교육과정 성취기준 번호 등은 부정확할 수 있습니다. 따라서 공문서나 수업 자료에 반영하기 전에는 반드시 원문 자료(교육부 고시, 학교 내부 규정 등)로 교차 검증하는 습관이 필요합니다.'
      },
      {
        id: makeId('qna', 3),
        category: '업무 경감',
        question: '프롬프트를 매번 길게 쓰기가 번거로운데, 더 쉽게 쓰는 방법이 있을까요?',
        answer:
          '자주 쓰는 요청 문장(예: 가정통신문 작성용, 평가 루브릭 생성용)을 메모장이나 한글 파일에 "템플릿"으로 저장해 두고, [주제]와 [대상] 부분만 바꿔서 복사·붙여넣기 하시면 10초 만에 일관된 고품질 초안을 얻으실 수 있습니다.'
      },
      {
        id: makeId('qna', 4),
        category: '도구·비용',
        question: '유료 버전을 결제해야만 오늘 배운 내용을 쓸 수 있나요?',
        answer:
          '아닙니다. 오늘 연수에서 다룬 문서 초안 작성, 요약, 수업 아이디어 발상, 퀴즈 문항 생성 등은 주요 서비스의 무료 버전만으로도 충분히 활용 가능합니다. 학교나 교육청에서 지원하는 계정이 있는지 먼저 확인해 보시고, 무료 버전으로 충분히 익히신 뒤 필요할 때 유료 기능을 검토하셔도 늦지 않습니다.'
      }
    ];

    return {
      sections: sections,
      qna: qna
    };
  }

  /**
   * 인쇄 및 강연 대본 가독성을 높이기 위한 모듈 전용 보조 스타일을 <head>에 한 번만 삽입합니다.
   * - 인쇄 시 textarea 내부 스크롤 때문에 대본이 잘리는 문제를 막기 위해
   *   화면에서는 편집용 textarea를 보여주고, 인쇄(@media print) 시에는 전체 텍스트 블록을 출력합니다.
   */
  function ensureModuleStyles() {
    if (document.getElementById('script-module-styles')) return;

    var styleEl = document.createElement('style');
    styleEl.id = 'script-module-styles';
    styleEl.textContent =
      '.script-section-card { border-left: 4px solid var(--primary); }\n' +
      '.script-print-only { display: none; white-space: pre-wrap; line-height: 1.7; font-size: 13.5px; color: var(--text-primary); background: #f8fafc; padding: 12px 14px; border-radius: 6px; border: 1px solid #e2e8f0; }\n' +
      '.script-tip-box { background-color: var(--warning-soft); border: 1px solid #fde68a; border-radius: var(--radius-sm); padding: 10px 12px; margin-top: 8px; }\n' +
      '.script-tip-box .form-label { color: #92400e; }\n' +
      '.qna-item-card { background-color: var(--bg-muted); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 14px 16px; margin-bottom: 12px; }\n' +
      '.script-filter-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }\n' +
      '@media print {\n' +
      '  .script-edit-only { display: none !important; }\n' +
      '  .script-print-only { display: block !important; }\n' +
      '  .script-section-card, .qna-item-card { break-inside: avoid; page-break-inside: avoid; }\n' +
      '}\n';
    document.head.appendChild(styleEl);
  }

  /**
   * 숫자로 변환 가능한 소요 시간(분)을 안전하게 정제합니다.
   * 음수나 NaN이 들어오지 않도록 0 이상의 정수로 맞춥니다.
   */
  function sanitizeMinutes(val) {
    var num = parseInt(val, 10);
    if (isNaN(num) || num < 0) return 0;
    return num;
  }

  /**
   * 모든 대본 섹션의 예상 소요 시간(분)을 합산합니다.
   */
  function calculateTotalMinutes(sections) {
    if (!Array.isArray(sections)) return 0;
    return sections.reduce(function (sum, sec) {
      return sum + sanitizeMinutes(sec.duration);
    }, 0);
  }

  /**
   * 클립보드에 텍스트를 복사하는 유틸리티 함수입니다.
   * 최신 브라우저의 navigator.clipboard API를 우선 사용하고,
   * 로컬 파일(file://) 환경 등에서 제한될 경우 임시 textarea를 이용한 폴백을 실행합니다.
   */
  function copyTextToClipboard(text, app, successMsg) {
    if (!text) {
      app.showToast('복사할 내용이 없습니다.', 'warning');
      return;
    }

    var onSuccess = function () {
      app.showToast(successMsg || '클립보드에 복사되었습니다.', 'success');
    };

    var fallbackCopy = function () {
      try {
        var tempArea = document.createElement('textarea');
        tempArea.value = text;
        tempArea.setAttribute('readonly', '');
        tempArea.style.position = 'fixed';
        tempArea.style.left = '-9999px';
        document.body.appendChild(tempArea);
        tempArea.select();
        var copied = document.execCommand('copy');
        document.body.removeChild(tempArea);
        if (copied) {
          onSuccess();
        } else {
          app.showToast('복사에 실패했습니다. 직접 선택해 복사해 주세요.', 'error');
        }
      } catch (err) {
        app.showToast('복사 중 오류가 발생했습니다.', 'error');
      }
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(onSuccess).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
  }

  /**
   * 전체 대본과 Q&A를 강연자가 그대로 읽기 좋은 순수 텍스트 형태로 조합합니다.
   */
  function buildFullScriptText(data, meta) {
    var lines = [];
    var topic = (meta && meta.topic) ? meta.topic : '교직원 AI 활용 연수';

    lines.push('==================================================');
    lines.push('[발표자 강연 스크립트] ' + topic);
    lines.push('총 대본 예상 시간: ' + calculateTotalMinutes(data.sections) + '분');
    lines.push('==================================================\n');

    data.sections.forEach(function (sec, idx) {
      lines.push((idx + 1) + '. [' + (sec.stage || '기타') + '] ' + (sec.title || '제목 없음') + ' (' + sanitizeMinutes(sec.duration) + '분)');
      lines.push('--------------------------------------------------');
      lines.push(sec.scriptText || '(대본 내용 없음)');
      if (sec.tip && sec.tip.trim()) {
        lines.push('\n* 발화 팁: ' + sec.tip.trim());
      }
      lines.push('\n');
    });

    if (data.qna && data.qna.length > 0) {
      lines.push('==================================================');
      lines.push('[예상 질문(Q&A) 및 모범 답변]');
      lines.push('==================================================\n');
      data.qna.forEach(function (item, idx) {
        lines.push('Q' + (idx + 1) + '. [' + (item.category || '기타') + '] ' + (item.question || ''));
        lines.push('A. ' + (item.answer || '') + '\n');
      });
    }

    return lines.join('\n');
  }

  /**
   * 발표자 스크립트 모듈의 메인 렌더링 함수입니다.
   * container 내부를 비우고 현재 store 데이터를 바탕으로 전체 UI를 그립니다.
   */
  function renderScriptModule(container, store, app) {
    ensureModuleStyles();

    // 1. store에서 현재 script 데이터 불러오기
    var rawData = store.getSection('script');
    var hasSections = rawData && Array.isArray(rawData.sections) && rawData.sections.length > 0;
    var hasQna = rawData && Array.isArray(rawData.qna) && rawData.qna.length > 0;

    // 2. 초기 데이터가 완전히 비어 있으면 실전 교직원 연수용 샘플 데이터를 즉시 저장
    if (!hasSections && !hasQna) {
      rawData = createDefaultScriptData(store);
      store.setSection('script', rawData);
    }

    // 작업용 사본 객체 (배열이 누락된 경우 방어 처리)
    var scriptData = {
      sections: Array.isArray(rawData.sections) ? rawData.sections : [],
      qna: Array.isArray(rawData.qna) ? rawData.qna : []
    };

    // 현재 선택된 구간 필터 상태 ('전체' | '도입' | '핵심 설명' | '실습 안내' | '마무리')
    var activeStageFilter = container.getAttribute('data-stage-filter') || '전체';

    // 3. 요약 통계 계산
    var meta = store.getMeta ? store.getMeta() : { targetMinutes: 60 };
    var targetMinutes = sanitizeMinutes(meta.targetMinutes || 60);
    var totalScriptMinutes = calculateTotalMinutes(scriptData.sections);
    var timeDiff = totalScriptMinutes - targetMinutes;
    var diffLabel = timeDiff === 0
      ? '목표 시간과 정확히 일치'
      : (timeDiff > 0 ? '목표보다 ' + timeDiff + '분 초과' : '목표보다 ' + Math.abs(timeDiff) + '분 여유');

    // 필터링된 대본 섹션 목록
    var visibleSections = scriptData.sections.filter(function (sec) {
      return activeStageFilter === '전체' || sec.stage === activeStageFilter;
    });

    // 4. 화면 HTML 조립 (모든 사용자 데이터에는 app.escapeHtml 적용!)
    var html = '';

    // 4-1. 페이지 상단 헤더 및 액션 버튼
    html +=
      '<div class="page-header">' +
        '<div>' +
          '<h2 class="page-title">발표자 스크립트 & Q&A</h2>' +
          '<p class="page-desc">실제 강연에서 바로 읽을 수 있는 구어체 대본, 발화 팁, 교직원 예상 질문을 관리합니다.</p>' +
        '</div>' +
        '<div class="page-actions no-print">' +
          '<button type="button" class="btn btn-secondary" id="btn-copy-all-script">전체 대본 복사</button>' +
          '<button type="button" class="btn btn-secondary" id="btn-print-script">인쇄하기</button>' +
          '<button type="button" class="btn btn-secondary" id="btn-reset-sample-script">샘플 복원</button>' +
          '<button type="button" class="btn btn-primary" id="btn-add-script-section">+ 대본 구간 추가</button>' +
        '</div>' +
      '</div>';

    // 4-2. 상단 요약 통계 카드 (총 대본 예상 시간, 목표 대비 차이, 구간 수, Q&A 수)
    html +=
      '<div class="grid-4" style="margin-bottom:16px;">' +
        '<div class="stat-box">' +
          '<div class="stat-label">총 대본 예상 시간</div>' +
          '<div class="stat-value" id="stat-total-script-minutes">' + totalScriptMinutes + '분</div>' +
          '<div class="stat-sub" id="stat-time-diff">' + app.escapeHtml(diffLabel) + '</div>' +
        '</div>' +
        '<div class="stat-box">' +
          '<div class="stat-label">연수 목표 시간</div>' +
          '<div class="stat-value">' + targetMinutes + '분</div>' +
          '<div class="stat-sub">연수 개요 설정 기준</div>' +
        '</div>' +
        '<div class="stat-box">' +
          '<div class="stat-label">대본 구간 수</div>' +
          '<div class="stat-value">' + scriptData.sections.length + '개</div>' +
          '<div class="stat-sub">도입 · 핵심 · 실습 · 마무리</div>' +
        '</div>' +
        '<div class="stat-box">' +
          '<div class="stat-label">예상 질문(Q&A)</div>' +
          '<div class="stat-value">' + scriptData.qna.length + '개</div>' +
          '<div class="stat-sub">자주 묻는 질문 대비</div>' +
        '</div>' +
      '</div>';

    // 4-3. 구간 필터 바 (.no-print)
    html +=
      '<div class="card no-print" style="padding:12px 16px;">' +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">' +
          '<div class="script-filter-bar">' +
            '<span style="font-size:12.5px;font-weight:600;color:var(--text-secondary);margin-right:4px;">구간 필터:</span>';

    ['전체'].concat(STAGE_OPTIONS).forEach(function (stageName) {
      var isActive = activeStageFilter === stageName;
      var btnClass = isActive ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
      html += '<button type="button" class="' + btnClass + ' js-stage-filter" data-stage="' + app.escapeHtml(stageName) + '">' + app.escapeHtml(stageName) + '</button>';
    });

    html +=
          '</div>' +
          '<span style="font-size:12px;color:var(--text-muted);">* 입력한 내용은 자동으로 즉시 저장됩니다.</span>' +
        '</div>' +
      '</div>';

    // 4-4. 구어체 강연 대본 섹션 목록
    if (visibleSections.length === 0) {
      html +=
        '<div class="empty-state" style="margin-bottom:16px;">' +
          '<h3>표시할 대본 구간이 없습니다.</h3>' +
          '<p>새로운 대본 구간을 추가하거나 다른 구간 필터를 선택해 보세요.</p>' +
          '<button type="button" class="btn btn-primary no-print" id="btn-empty-add-section">+ 대본 구간 추가</button>' +
        '</div>';
    } else {
      visibleSections.forEach(function (sec) {
        // 전체 배열에서의 실제 순번(1부터 시작)을 계산해 표시
        var realIndex = scriptData.sections.findIndex(function (item) { return item.id === sec.id; });
        var badgeStyle = STAGE_BADGE_STYLES[sec.stage] || '';

        html +=
          '<div class="card script-section-card" data-section-id="' + app.escapeHtml(sec.id) + '">' +
            '<div class="card-header">' +
              '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
                '<span class="badge" style="' + badgeStyle + '">' + app.escapeHtml(sec.stage || '도입') + '</span>' +
                '<strong style="font-size:14.5px;">#' + (realIndex + 1) + ' ' + app.escapeHtml(sec.title || '제목 없는 구간') + '</strong>' +
                '<span class="badge badge-primary js-sec-duration-badge">' + sanitizeMinutes(sec.duration) + '분</span>' +
              '</div>' +
              '<div class="page-actions no-print">' +
                '<button type="button" class="btn btn-secondary btn-sm js-move-sec-up" data-id="' + app.escapeHtml(sec.id) + '" ' + (realIndex === 0 ? 'disabled' : '') + ' title="위로 이동">↑</button>' +
                '<button type="button" class="btn btn-secondary btn-sm js-move-sec-down" data-id="' + app.escapeHtml(sec.id) + '" ' + (realIndex === scriptData.sections.length - 1 ? 'disabled' : '') + ' title="아래로 이동">↓</button>' +
                '<button type="button" class="btn btn-secondary btn-sm js-copy-sec" data-id="' + app.escapeHtml(sec.id) + '">구간 복사</button>' +
                '<button type="button" class="btn btn-danger-outline btn-sm js-delete-sec" data-id="' + app.escapeHtml(sec.id) + '">삭제</button>' +
              '</div>' +
            '</div>' +

            // 편집용 입력 영역 (화면에서 표시, 인쇄 시 숨김)
            '<div class="script-edit-only">' +
              '<div class="grid-3" style="margin-bottom:10px;">' +
                '<div class="form-group" style="margin-bottom:0;">' +
                  '<label class="form-label">구간 구분</label>' +
                  '<select class="input-select js-sec-field" data-id="' + app.escapeHtml(sec.id) + '" data-field="stage">';

        STAGE_OPTIONS.forEach(function (opt) {
          html += '<option value="' + app.escapeHtml(opt) + '"' + (sec.stage === opt ? ' selected' : '') + '>' + app.escapeHtml(opt) + '</option>';
        });

        html +=
                  '</select>' +
                '</div>' +
                '<div class="form-group" style="margin-bottom:0;">' +
                  '<label class="form-label">구간 소제목</label>' +
                  '<input type="text" class="input-text js-sec-field" data-id="' + app.escapeHtml(sec.id) + '" data-field="title" value="' + app.escapeHtml(sec.title || '') + '" placeholder="예: 인사 및 연수 목표 안내" />' +
                '</div>' +
                '<div class="form-group" style="margin-bottom:0;">' +
                  '<label class="form-label">예상 소요 시간 (분)</label>' +
                  '<input type="number" min="0" max="300" class="input-number js-sec-field" data-id="' + app.escapeHtml(sec.id) + '" data-field="duration" value="' + sanitizeMinutes(sec.duration) + '" />' +
                '</div>' +
              '</div>' +

              '<div class="form-group">' +
                '<label class="form-label">실제 강연용 구어체 대본</label>' +
                '<textarea class="input-textarea js-sec-field" data-id="' + app.escapeHtml(sec.id) + '" data-field="scriptText" rows="6" placeholder="청중에게 직접 말하듯 자연스러운 구어체로 작성하세요...">' + app.escapeHtml(sec.scriptText || '') + '</textarea>' +
              '</div>' +

              '<div class="script-tip-box">' +
                '<div class="form-group" style="margin-bottom:0;">' +
                  '<label class="form-label">발화 팁 (강조 포인트 / 주의사항)</label>' +
                  '<input type="text" class="input-text js-sec-field" data-id="' + app.escapeHtml(sec.id) + '" data-field="tip" value="' + app.escapeHtml(sec.tip || '') + '" placeholder="예: 시선을 맞추고 천천히 말하기, 개인정보 보호 원칙 강조" style="background:#ffffff;" />' +
                '</div>' +
              '</div>' +
            '</div>' +

            // 인쇄 전용 읽기 영역 (화면에서는 숨기고 인쇄 시에만 전체 대본이 잘리지 않게 출력)
            '<div class="script-print-only">' +
              app.escapeHtml(sec.scriptText || '(대본 내용 없음)') +
              (sec.tip ? '\n\n[발화 팁] ' + app.escapeHtml(sec.tip) : '') +
            '</div>' +
          '</div>';
      });
    }

    // 4-5. 예상 질문(Q&A) 및 모범 답변 관리 카드
    html +=
      '<div class="card">' +
        '<div class="card-header">' +
          '<div>' +
            '<h3 class="card-title">예상 질문(Q&A) 및 모범 답변</h3>' +
            '<p class="page-desc">질의응답 시간에 자주 나오는 교직원 질문에 대비한 모범 답변을 정리합니다.</p>' +
          '</div>' +
          '<button type="button" class="btn btn-primary btn-sm no-print" id="btn-add-qna">+ 예상 질문 추가</button>' +
        '</div>';

    if (scriptData.qna.length === 0) {
      html +=
        '<div class="empty-state" style="padding:28px 16px;">' +
          '<h3>등록된 예상 질문이 없습니다.</h3>' +
          '<p>보안, 수업 적용, 업무 경감 등 자주 묻는 질문을 추가해 보세요.</p>' +
        '</div>';
    } else {
      scriptData.qna.forEach(function (item, qIndex) {
        html +=
          '<div class="qna-item-card" data-qna-id="' + app.escapeHtml(item.id) + '">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;flex-wrap:wrap;">' +
              '<div style="display:flex;align-items:center;gap:8px;">' +
                '<span class="badge badge-primary">Q' + (qIndex + 1) + '</span>' +
                '<span class="badge">' + app.escapeHtml(item.category || '기타') + '</span>' +
              '</div>' +
              '<button type="button" class="btn btn-danger-outline btn-sm no-print js-delete-qna" data-id="' + app.escapeHtml(item.id) + '">삭제</button>' +
            '</div>' +

            '<div class="script-edit-only">' +
              '<div class="grid-3" style="margin-bottom:10px;">' +
                '<div class="form-group" style="margin-bottom:0;">' +
                  '<label class="form-label">질문 분야</label>' +
                  '<select class="input-select js-qna-field" data-id="' + app.escapeHtml(item.id) + '" data-field="category">';

        QNA_CATEGORIES.forEach(function (cat) {
          html += '<option value="' + app.escapeHtml(cat) + '"' + (item.category === cat ? ' selected' : '') + '>' + app.escapeHtml(cat) + '</option>';
        });

        html +=
                  '</select>' +
                '</div>' +
                '<div class="form-group" style="margin-bottom:0;grid-column:span 2;">' +
                  '<label class="form-label">예상 질문</label>' +
                  '<input type="text" class="input-text js-qna-field" data-id="' + app.escapeHtml(item.id) + '" data-field="question" value="' + app.escapeHtml(item.question || '') + '" placeholder="예: 학생 개인정보를 입력해도 괜찮나요?" />' +
                '</div>' +
              '</div>' +
              '<div class="form-group" style="margin-bottom:0;">' +
                '<label class="form-label">모범 답변</label>' +
                '<textarea class="input-textarea js-qna-field" data-id="' + app.escapeHtml(item.id) + '" data-field="answer" rows="3" placeholder="질문에 대한 명쾌하고 친절한 답변을 작성하세요...">' + app.escapeHtml(item.answer || '') + '</textarea>' +
              '</div>' +
            '</div>' +

            '<div class="script-print-only">' +
              '<strong>Q. ' + app.escapeHtml(item.question || '') + '</strong>\n' +
              'A. ' + app.escapeHtml(item.answer || '') +
            '</div>' +
          '</div>';
      });
    }

    html += '</div>'; // Q&A 카드 끝

    container.innerHTML = html;

    // 5. 이벤트 연결 (저장, 추가, 삭제, 순서 이동, 복사, 인쇄)
    bindScriptEvents(container, store, app, scriptData, targetMinutes);
  }

  /**
   * 화면에 그려진 버튼과 입력 필드에 이벤트 리스너를 연결합니다.
   * - 입력(input/change) 시에는 화면 전체를 다시 그리지 않고(포커스 유지)
   *   store에 즉시 저장한 뒤 상단 요약 시간과 배지만 부드럽게 갱신합니다.
   */
  function bindScriptEvents(container, store, app, scriptData, targetMinutes) {
    // 현재 scriptData를 store에 저장하는 헬퍼
    var saveAll = function () {
      store.setSection('script', {
        sections: scriptData.sections,
        qna: scriptData.qna
      });
    };

    // 상단 총 대본 시간 및 목표 시간 차이 문구만 부분 업데이트하는 헬퍼
    var refreshDurationSummary = function () {
      var total = calculateTotalMinutes(scriptData.sections);
      var diff = total - targetMinutes;
      var diffText = diff === 0
        ? '목표 시간과 정확히 일치'
        : (diff > 0 ? '목표보다 ' + diff + '분 초과' : '목표보다 ' + Math.abs(diff) + '분 여유');

      var totalEl = container.querySelector('#stat-total-script-minutes');
      var diffEl = container.querySelector('#stat-time-diff');
      if (totalEl) totalEl.textContent = total + '분';
      if (diffEl) diffEl.textContent = diffText;
    };

    // (1) 대본 섹션 추가 버튼
    var addSectionHandler = function () {
      var newId = store.generateId ? store.generateId('sec') : 'sec_' + Date.now();
      scriptData.sections.push({
        id: newId,
        stage: '핵심 설명',
        title: '새 대본 구간',
        duration: 5,
        scriptText: '',
        tip: ''
      });
      saveAll();
      // 새 구간이 바로 보이도록 필터를 '전체'로 맞추고 다시 그립니다.
      container.setAttribute('data-stage-filter', '전체');
      renderScriptModule(container, store, app);
      app.showToast('새 대본 구간이 추가되었습니다.', 'success');
    };

    var btnAddSec = container.querySelector('#btn-add-script-section');
    var btnEmptyAddSec = container.querySelector('#btn-empty-add-section');
    if (btnAddSec) btnAddSec.addEventListener('click', addSectionHandler);
    if (btnEmptyAddSec) btnEmptyAddSec.addEventListener('click', addSectionHandler);

    // (2) 전체 대본 복사 버튼
    var btnCopyAll = container.querySelector('#btn-copy-all-script');
    if (btnCopyAll) {
      btnCopyAll.addEventListener('click', function () {
        var meta = store.getMeta ? store.getMeta() : {};
        var fullText = buildFullScriptText(scriptData, meta);
        copyTextToClipboard(fullText, app, '전체 강연 대본과 Q&A가 클립보드에 복사되었습니다.');
      });
    }

    // (3) 인쇄하기 버튼
    var btnPrint = container.querySelector('#btn-print-script');
    if (btnPrint) {
      btnPrint.addEventListener('click', function () {
        window.print();
      });
    }

    // (4) 샘플 데이터 복원 버튼 (실수로 지웠을 때를 대비한 안전장치)
    var btnResetSample = container.querySelector('#btn-reset-sample-script');
    if (btnResetSample) {
      btnResetSample.addEventListener('click', function () {
        app.showModal({
          title: '샘플 대본 복원',
          message: '현재 작성된 대본과 Q&A가 교직원 연수 기본 샘플 데이터로 교체됩니다. 계속하시겠습니까?',
          confirmText: '샘플로 복원',
          cancelText: '취소',
          onConfirm: function () {
            var sample = createDefaultScriptData(store);
            store.setSection('script', sample);
            container.setAttribute('data-stage-filter', '전체');
            renderScriptModule(container, store, app);
            app.showToast('기본 샘플 대본과 Q&A로 복원되었습니다.', 'info');
          }
        });
      });
    }

    // (5) 구간 필터 버튼
    container.querySelectorAll('.js-stage-filter').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var stage = btn.getAttribute('data-stage') || '전체';
        container.setAttribute('data-stage-filter', stage);
        renderScriptModule(container, store, app);
      });
    });

    // (6) 대본 섹션 입력 필드 실시간 저장
    container.querySelectorAll('.js-sec-field').forEach(function (fieldEl) {
      var eventName = fieldEl.tagName === 'SELECT' ? 'change' : 'input';
      fieldEl.addEventListener(eventName, function () {
        var secId = fieldEl.getAttribute('data-id');
        var fieldName = fieldEl.getAttribute('data-field');
        var targetSec = scriptData.sections.find(function (s) { return s.id === secId; });
        if (!targetSec) return;

        if (fieldName === 'duration') {
          targetSec.duration = sanitizeMinutes(fieldEl.value);
          // 해당 카드 상단의 소요 시간 배지 텍스트도 함께 갱신
          var card = fieldEl.closest('.script-section-card');
          var badge = card ? card.querySelector('.js-sec-duration-badge') : null;
          if (badge) badge.textContent = targetSec.duration + '분';
          refreshDurationSummary();
        } else {
          targetSec[fieldName] = fieldEl.value;
        }

        // 인쇄용 미리보기 영역도 최신 내용으로 동기화
        var parentCard = fieldEl.closest('.script-section-card');
        var printBox = parentCard ? parentCard.querySelector('.script-print-only') : null;
        if (printBox) {
          printBox.textContent =
            (targetSec.scriptText || '(대본 내용 없음)') +
            (targetSec.tip ? '\n\n[발화 팁] ' + targetSec.tip : '');
        }

        saveAll();

        // 구간(stage)이 바뀐 경우에는 배지 색상을 반영하기 위해 다시 렌더링
        if (fieldName === 'stage') {
          renderScriptModule(container, store, app);
        }
      });
    });

    // (7) 대본 섹션 순서 위로/아래로 이동
    container.querySelectorAll('.js-move-sec-up, .js-move-sec-down').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var secId = btn.getAttribute('data-id');
        var idx = scriptData.sections.findIndex(function (s) { return s.id === secId; });
        if (idx === -1) return;

        var isUp = btn.classList.contains('js-move-sec-up');
        var swapIdx = isUp ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= scriptData.sections.length) return;

        var temp = scriptData.sections[idx];
        scriptData.sections[idx] = scriptData.sections[swapIdx];
        scriptData.sections[swapIdx] = temp;

        saveAll();
        renderScriptModule(container, store, app);
      });
    });

    // (8) 개별 대본 구간 복사
    container.querySelectorAll('.js-copy-sec').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var secId = btn.getAttribute('data-id');
        var targetSec = scriptData.sections.find(function (s) { return s.id === secId; });
        if (!targetSec) return;

        var text =
          '[' + (targetSec.stage || '기타') + '] ' + (targetSec.title || '') + ' (' + sanitizeMinutes(targetSec.duration) + '분)\n\n' +
          (targetSec.scriptText || '') +
          (targetSec.tip ? '\n\n* 발화 팁: ' + targetSec.tip : '');
        copyTextToClipboard(text, app, '"' + (targetSec.title || '선택한 구간') + '" 대본이 복사되었습니다.');
      });
    });

    // (9) 대본 구간 삭제 (app.showModal 확인 필수)
    container.querySelectorAll('.js-delete-sec').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var secId = btn.getAttribute('data-id');
        var targetSec = scriptData.sections.find(function (s) { return s.id === secId; });
        var title = targetSec ? targetSec.title : '이 구간';

        app.showModal({
          title: '대본 구간 삭제',
          message: '"' + title + '" 대본 구간을 삭제하시겠습니까? 삭제 후에는 되돌릴 수 없습니다.',
          confirmText: '삭제',
          cancelText: '취소',
          onConfirm: function () {
            scriptData.sections = scriptData.sections.filter(function (s) { return s.id !== secId; });
            saveAll();
            renderScriptModule(container, store, app);
            app.showToast('대본 구간이 삭제되었습니다.', 'info');
          }
        });
      });
    });

    // (10) 예상 질문(Q&A) 추가
    var btnAddQna = container.querySelector('#btn-add-qna');
    if (btnAddQna) {
      btnAddQna.addEventListener('click', function () {
        var newId = store.generateId ? store.generateId('qna') : 'qna_' + Date.now();
        scriptData.qna.push({
          id: newId,
          category: '수업 적용',
          question: '',
          answer: ''
        });
        saveAll();
        renderScriptModule(container, store, app);
        app.showToast('새 예상 질문이 추가되었습니다.', 'success');
      });
    }

    // (11) 예상 질문(Q&A) 입력 필드 실시간 저장
    container.querySelectorAll('.js-qna-field').forEach(function (fieldEl) {
      var eventName = fieldEl.tagName === 'SELECT' ? 'change' : 'input';
      fieldEl.addEventListener(eventName, function () {
        var qnaId = fieldEl.getAttribute('data-id');
        var fieldName = fieldEl.getAttribute('data-field');
        var targetQna = scriptData.qna.find(function (q) { return q.id === qnaId; });
        if (!targetQna) return;

        targetQna[fieldName] = fieldEl.value;

        // 인쇄 전용 영역도 최신 질문/답변 내용으로 동기화
        var qnaCard = fieldEl.closest('.qna-item-card');
        var qnaPrintBox = qnaCard ? qnaCard.querySelector('.script-print-only') : null;
        if (qnaPrintBox) {
          qnaPrintBox.innerHTML =
            '<strong>Q. ' + app.escapeHtml(targetQna.question || '') + '</strong>\n' +
            'A. ' + app.escapeHtml(targetQna.answer || '');
        }

        saveAll();

        if (fieldName === 'category') {
          renderScriptModule(container, store, app);
        }
      });
    });

    // (12) 예상 질문(Q&A) 삭제 (app.showModal 확인 필수)
    container.querySelectorAll('.js-delete-qna').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var qnaId = btn.getAttribute('data-id');
        var targetQna = scriptData.qna.find(function (q) { return q.id === qnaId; });
        var qPreview = (targetQna && targetQna.question) ? targetQna.question : '이 예상 질문';

        app.showModal({
          title: '예상 질문 삭제',
          message: '"' + qPreview + '" 항목을 삭제하시겠습니까?',
          confirmText: '삭제',
          cancelText: '취소',
          onConfirm: function () {
            scriptData.qna = scriptData.qna.filter(function (q) { return q.id !== qnaId; });
            saveAll();
            renderScriptModule(container, store, app);
            app.showToast('예상 질문이 삭제되었습니다.', 'info');
          }
        });
      });
    });
  }

  // ============================================================================
  // 애플리케이션에 'script' 모듈 등록
  // ============================================================================
  if (global.TrainingApp && typeof global.TrainingApp.registerModule === 'function') {
    global.TrainingApp.registerModule({
      id: 'script',
      title: '발표자 스크립트',
      render: renderScriptModule
    });
  } else {
    console.warn('[script.js] window.TrainingApp을 찾을 수 없어 모듈을 등록하지 못했습니다.');
  }
})(window);
