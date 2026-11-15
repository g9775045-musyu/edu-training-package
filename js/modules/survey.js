/**
 * ============================================================================
 * js/modules/survey.js - 사후 설문지 빌더 및 배포/인쇄 미리보기 모듈
 * ============================================================================
 * 이 파일은 교직원 연수 종료 후 참여자의 만족도와 현장 적용 수요를 조사하는
 * 사후 설문지를 만들고, 수정하고, 실제 설문지처럼 미리보거나 인쇄/복사할 수
 * 있는 기능을 담당합니다.
 *
 * [제공하는 주요 기능]
 * 1. 연수 사후 설문 표준 문항 자동 생성 (데이터가 비어 있을 때)
 * 2. 4가지 문항 유형 지원:
 *    - likert   : 5점 리커트 척도 (1점 ~ 5점)
 *    - single   : 객관식 단일선택 (라디오 버튼, 옵션 편집 가능)
 *    - multiple : 객관식 다중선택 (체크박스, 옵션 편집 가능)
 *    - text     : 주관식 서술형 (자유 입력)
 * 3. 문항 추가, 내용 수정, 순서 위/아래 이동, 삭제 (삭제 시 확인 모달 표시)
 * 4. '편집 모드'와 '배포/인쇄 미리보기 모드' 전환
 * 5. 설문 문항 텍스트 클립보드 복사 및 .txt 파일 내보내기
 * 6. 모든 변경 사항은 TrainingStore를 통해 브라우저 localStorage에 즉시 저장
 */
(function (global) {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. 모듈 내부 상태 변수 (화면 모드 및 미리보기 임시 응답 보관)
  // --------------------------------------------------------------------------

  // 현재 화면 모드: 'edit' (문항 편집) 또는 'preview' (배포/인쇄 미리보기)
  var currentMode = 'edit';

  // 미리보기 모드에서 사용자가 테스트로 선택/입력해 본 응답을 임시로 저장하는 객체
  // 예: { 'q-1': 5, 'q-4': ['수업 설계 및 학생 평가 활용'], 'q-6': '유익했습니다.' }
  var previewResponses = {};

  // 사용자가 의도적으로 모든 문항을 삭제한 직후에는 표준 문항을 자동으로
  // 다시 채우지 않도록 구분하기 위한 상태 플래그
  var clearedByUser = false;

  // 온라인 설문 접속 URL(구글 폼/네이버 폼 등)을 저장할 localStorage 키
  var SURVEY_URL_KEY = 'edu_training_survey_url_v1';

  /**
   * 저장된 온라인 설문 URL을 불러옵니다.
   */
  function loadSurveyUrl() {
    try {
      return global.localStorage.getItem(SURVEY_URL_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  /**
   * 온라인 설문 URL을 localStorage에 저장합니다.
   */
  function saveSurveyUrl(url) {
    try {
      global.localStorage.setItem(SURVEY_URL_KEY, String(url || '').trim());
    } catch (e) {
      // 무시
    }
  }

  /**
   * 지정한 canvas 또는 img 컨테이너에 QR코드를 그립니다.
   */
  function drawQrToElement(canvasEl, fallbackImgEl, urlText) {
    var trimmed = String(urlText || '').trim();
    if (!canvasEl) return;

    if (!trimmed) {
      var ctx = canvasEl.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
      canvasEl.classList.add('hidden');
      if (fallbackImgEl) fallbackImgEl.classList.add('hidden');
      return;
    }

    if (global.QRCode && typeof global.QRCode.toCanvas === 'function') {
      canvasEl.classList.remove('hidden');
      if (fallbackImgEl) fallbackImgEl.classList.add('hidden');
      global.QRCode.toCanvas(
        canvasEl,
        trimmed,
        { width: 156, margin: 1, color: { dark: '#0f172a', light: '#ffffff' } },
        function (err) {
          if (err && fallbackImgEl) {
            canvasEl.classList.add('hidden');
            fallbackImgEl.src = 'https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=' + encodeURIComponent(trimmed);
            fallbackImgEl.classList.remove('hidden');
          }
        }
      );
    } else if (fallbackImgEl) {
      canvasEl.classList.add('hidden');
      fallbackImgEl.src = 'https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=' + encodeURIComponent(trimmed);
      fallbackImgEl.classList.remove('hidden');
    }
  }

  // 기본 5점 리커트 척도 라벨
  var DEFAULT_LIKERT_LABELS = [
    '매우 그렇지 않다',
    '그렇지 않다',
    '보통이다',
    '그렇다',
    '매우 그렇다'
  ];

  // 문항 유형 코드와 화면 표시 이름 매핑
  var TYPE_LABELS = {
    likert: '객관식 (5점 리커트 척도)',
    single: '객관식 (단일선택)',
    multiple: '객관식 (다중선택)',
    text: '주관식 (서술형)'
  };

  // --------------------------------------------------------------------------
  // 2. 모듈 전용 CSS 스타일 주입 (한 번만 실행)
  // --------------------------------------------------------------------------

  /**
   * 설문지 모듈에서만 사용하는 전용 디자인(리커트 척도 표, 미리보기 용지 등)을
   * <head>에 한 번만 추가합니다. 공통 styles.css를 건드리지 않기 위한 방법입니다.
   */
  function ensureModuleStyles() {
    if (document.getElementById('survey-module-styles')) {
      return;
    }

    var style = document.createElement('style');
    style.id = 'survey-module-styles';
    style.textContent = [
      /* 편집/미리보기 전환 바 */
      '.survey-toolbar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; margin-bottom: 16px; }',
      '.survey-mode-switch { display: inline-flex; background: var(--bg-muted); border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 3px; gap: 3px; }',
      '.survey-mode-btn { border: none; background: transparent; padding: 6px 14px; border-radius: 4px; font-family: inherit; font-size: 13px; font-weight: 600; color: var(--text-secondary); cursor: pointer; transition: all 0.15s ease; }',
      '.survey-mode-btn.active { background: var(--primary); color: #ffffff; box-shadow: var(--shadow-sm); }',
      '',
      /* 편집 모드 문항 카드 */
      '.survey-q-card { margin-bottom: 14px; transition: border-color 0.15s ease; }',
      '.survey-q-card:hover { border-color: var(--border-strong); }',
      '.survey-q-top { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; padding-bottom: 12px; margin-bottom: 12px; border-bottom: 1px solid var(--border-color); }',
      '.survey-q-top-left { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }',
      '.survey-q-top-right { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }',
      '.survey-q-num { display: inline-flex; align-items: center; justify-content: center; min-width: 34px; height: 26px; padding: 0 8px; border-radius: 6px; background: var(--primary-soft); color: var(--primary); font-weight: 700; font-size: 12.5px; }',
      '.survey-required-toggle { display: inline-flex; align-items: center; gap: 5px; font-size: 12.5px; font-weight: 600; color: var(--text-secondary); cursor: pointer; user-select: none; padding: 4px 8px; border-radius: var(--radius-sm); background: var(--bg-muted); border: 1px solid var(--border-color); }',
      '.survey-required-toggle input { margin: 0; cursor: pointer; }',
      '',
      /* 선택지(옵션) 편집 영역 */
      '.survey-options-box { margin-top: 10px; padding: 12px; background: var(--bg-muted); border: 1px solid var(--border-color); border-radius: var(--radius-sm); }',
      '.survey-options-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; font-size: 12.5px; font-weight: 600; color: var(--text-secondary); }',
      '.survey-option-row { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }',
      '.survey-option-row:last-child { margin-bottom: 0; }',
      '.survey-option-bullet { width: 24px; text-align: center; font-size: 12px; font-weight: 700; color: var(--text-muted); flex-shrink: 0; }',
      '.survey-likert-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }',
      '.survey-likert-edit-item { display: flex; flex-direction: column; gap: 4px; }',
      '.survey-likert-score { font-size: 11.5px; font-weight: 700; color: var(--primary); text-align: center; }',
      '',
      /* 배포/인쇄 미리보기 모드 */
      '.survey-paper { background: var(--bg-surface); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 28px 32px; box-shadow: var(--shadow-sm); max-width: 860px; margin: 0 auto; }',
      '.survey-paper-header { border-bottom: 2px solid var(--text-primary); padding-bottom: 16px; margin-bottom: 22px; }',
      '.survey-paper-title { margin: 0 0 6px; font-size: 20px; font-weight: 800; color: var(--text-primary); }',
      '.survey-paper-meta { margin: 0 0 10px; font-size: 13px; color: var(--text-secondary); }',
      '.survey-paper-notice { margin: 0; font-size: 12.5px; color: var(--text-muted); background: var(--bg-muted); padding: 10px 12px; border-radius: var(--radius-sm); border-left: 3px solid var(--primary); }',
      '.survey-preview-item { padding: 16px 0; border-bottom: 1px solid var(--border-color); break-inside: avoid; }',
      '.survey-preview-item:last-child { border-bottom: none; }',
      '.survey-preview-q { font-size: 14.5px; font-weight: 700; color: var(--text-primary); margin: 0 0 6px; display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }',
      '.survey-preview-help { margin: 0 0 10px; font-size: 12.5px; color: var(--text-muted); }',
      '.survey-req-badge { font-size: 11px; font-weight: 700; color: var(--danger); background: var(--danger-soft); padding: 1px 6px; border-radius: 4px; }',
      '.survey-opt-badge { font-size: 11px; font-weight: 600; color: var(--text-muted); background: var(--bg-muted); padding: 1px 6px; border-radius: 4px; }',
      '',
      /* 미리보기 리커트 5점 척도 */
      '.survey-preview-likert { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; margin-top: 8px; }',
      '.survey-likert-choice { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 10px 6px; border: 1px solid var(--border-color); border-radius: var(--radius-sm); cursor: pointer; text-align: center; font-size: 12px; color: var(--text-secondary); background: var(--bg-surface); transition: all 0.15s ease; }',
      '.survey-likert-choice:hover { border-color: var(--primary); background: var(--primary-soft); }',
      '.survey-likert-choice.selected { border-color: var(--primary); background: var(--primary-soft); color: var(--primary); font-weight: 700; }',
      '.survey-likert-choice input { margin: 0; cursor: pointer; }',
      '',
      /* 미리보기 객관식 선택지 */
      '.survey-preview-options { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }',
      '.survey-choice-label { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border: 1px solid var(--border-color); border-radius: var(--radius-sm); cursor: pointer; font-size: 13.5px; transition: all 0.15s ease; }',
      '.survey-choice-label:hover { border-color: var(--primary); background: var(--bg-muted); }',
      '.survey-choice-label.selected { border-color: var(--primary); background: var(--primary-soft); font-weight: 600; }',
      '.survey-choice-label input { margin: 0; cursor: pointer; }',
      '',
      /* 반응형 및 인쇄 보정 */
      '.survey-qr-card { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px; margin-bottom: 16px; }',
      '.survey-qr-left { flex: 1; min-width: 260px; display: flex; flex-direction: column; gap: 8px; }',
      '.survey-qr-input-row { display: flex; gap: 8px; flex-wrap: wrap; }',
      '.survey-qr-preview-box { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 10px 14px; border: 1px dashed var(--border-strong); border-radius: var(--radius-sm); background: var(--bg-muted); min-width: 176px; min-height: 176px; }',
      '.survey-qr-empty { font-size: 12px; color: var(--text-muted); text-align: center; line-height: 1.5; }',
      '.survey-paper-header-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }',
      '.survey-paper-qr { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px; border: 1px solid var(--border-color); border-radius: 6px; background: #ffffff; flex-shrink: 0; }',
      '.survey-paper-qr-label { font-size: 10.5px; font-weight: 700; color: var(--text-secondary); text-align: center; }',
      '@media (max-width: 780px) {',
      '  .survey-likert-grid, .survey-preview-likert { grid-template-columns: 1fr; }',
      '  .survey-paper { padding: 18px 16px; }',
      '}',
      '@media print {',
      '  .survey-paper { border: none; box-shadow: none; padding: 0; max-width: 100%; }',
      '  .survey-likert-choice, .survey-choice-label { border-color: #94a3b8; }',
      '}'
    ].join('\n');

    document.head.appendChild(style);
  }

  // --------------------------------------------------------------------------
  // 3. 기본 표준 설문 문항 생성 및 데이터 정규화 도우미
  // --------------------------------------------------------------------------

  /**
   * 교직원 연수 종료 후 바로 사용할 수 있는 표준 사후 설문 6문항을 생성합니다.
   * @param {Object} store - window.TrainingStore 객체
   * @returns {Array} 표준 설문 문항 배열
   */
  function createDefaultSurveyQuestions(store) {
    return [
      {
        id: store.generateId('q'),
        order: 1,
        type: 'likert',
        question: '이번 연수의 전반적인 내용과 진행에 만족하십니까?',
        required: true,
        options: DEFAULT_LIKERT_LABELS.slice(),
        helpText: '1점(매우 그렇지 않다)부터 5점(매우 그렇다) 중 하나를 선택해 주세요.'
      },
      {
        id: store.generateId('q'),
        order: 2,
        type: 'likert',
        question: '연수 내용의 난이도와 구성은 본인의 현재 수준에 적절했습니까?',
        required: true,
        options: DEFAULT_LIKERT_LABELS.slice(),
        helpText: ''
      },
      {
        id: store.generateId('q'),
        order: 3,
        type: 'likert',
        question: '오늘 배운 내용을 실제 수업 또는 학교 행정 업무에 적용해 볼 의향이 있으십니까?',
        required: true,
        options: DEFAULT_LIKERT_LABELS.slice(),
        helpText: ''
      },
      {
        id: store.generateId('q'),
        order: 4,
        type: 'single',
        question: '이번 연수에서 가장 유익했던 영역을 하나 선택해 주세요.',
        required: true,
        options: [
          '핵심 개념 및 학교 현장 사례 이해',
          '실습 워크시트 기반 직접 체험',
          '질의응답 및 현장 고민 토의',
          '연수 자료 및 현장 적용 가이드'
        ],
        helpText: '가장 도움이 되었던 항목 1개를 선택해 주세요.'
      },
      {
        id: store.generateId('q'),
        order: 5,
        type: 'multiple',
        question: '향후 심화 또는 후속 연수로 희망하는 주제를 모두 선택해 주세요.',
        required: false,
        options: [
          '교과 수업 설계 및 학생 평가 활용',
          '교무·행정 업무 효율화 및 문서 작성',
          '에듀테크·AI 도구 실전 심화 실습',
          '정보 윤리·개인정보 보호 및 안전 가이드',
          '기타 (아래 서술형 문항에 의견 작성)'
        ],
        helpText: '해당하는 항목을 모두 선택할 수 있습니다. (복수 응답 가능)'
      },
      {
        id: store.generateId('q'),
        order: 6,
        type: 'text',
        question: '연수 소감, 개선 건의사항 또는 학교 현장에 적용해 보고 싶은 계획을 자유롭게 작성해 주세요.',
        required: false,
        options: [],
        helpText: '작성해 주신 소중한 의견은 다음 연수 기획에 적극 반영하겠습니다.'
      }
    ];
  }

  /**
   * 문항 배열의 order(순번)를 1, 2, 3... 으로 깔끔하게 다시 정렬하고
   * 누락된 필드가 있으면 기본값으로 채워 안전하게 반환합니다.
   */
  function normalizeQuestions(list, store) {
    if (!Array.isArray(list)) return [];
    return list.map(function (item, idx) {
      var type = TYPE_LABELS[item && item.type] ? item.type : 'likert';
      var options = Array.isArray(item && item.options) ? item.options.slice() : [];

      if (type === 'likert' && options.length !== 5) {
        options = DEFAULT_LIKERT_LABELS.slice();
      } else if ((type === 'single' || type === 'multiple') && options.length === 0) {
        options = ['선택지 1', '선택지 2'];
      } else if (type === 'text') {
        options = [];
      }

      return {
        id: item && item.id ? item.id : store.generateId('q'),
        order: idx + 1,
        type: type,
        question: typeof (item && item.question) === 'string' ? item.question : '',
        required: Boolean(item && item.required),
        options: options,
        helpText: typeof (item && item.helpText) === 'string' ? item.helpText : ''
      };
    });
  }

  /**
   * 변경된 문항 배열을 정규화한 뒤 store.setSection('survey', ...)에 즉시 저장합니다.
   */
  function saveQuestions(store, list) {
    var normalized = normalizeQuestions(list, store);
    store.setSection('survey', normalized);
    return normalized;
  }

  // --------------------------------------------------------------------------
  // 4. 텍스트 내보내기(복사 / 다운로드) 생성 도우미
  // --------------------------------------------------------------------------

  /**
   * 현재 설문 문항 목록을 사람이 읽기 좋은 일반 텍스트(.txt) 형식으로 변환합니다.
   * 구글 폼, 네이버 폼, 한글 문서 등에 바로 붙여 넣을 때 유용합니다.
   */
  function buildPlainTextSurvey(questions, meta) {
    var lines = [];
    lines.push('==================================================');
    lines.push('[사후 설문지] ' + (meta.topic || '교직원 연수'));
    lines.push('대상 수준: ' + (meta.level || '입문') + ' | 목표 시간: ' + (meta.targetMinutes || 60) + '분');
    lines.push('==================================================');
    lines.push('안내: 본 설문은 연수 품질 개선과 후속 연수 기획을 위한 자료로 활용됩니다.');
    lines.push('');

    questions.forEach(function (q, index) {
      var reqLabel = q.required ? '[필수]' : '[선택]';
      var typeLabel = TYPE_LABELS[q.type] || q.type;
      lines.push((index + 1) + '. ' + reqLabel + ' ' + (q.question || '(문항 내용 없음)') + '  <' + typeLabel + '>');
      if (q.helpText) {
        lines.push('   ※ ' + q.helpText);
      }

      if (q.type === 'likert') {
        var likertLine = q.options.map(function (opt, i) {
          return '  (' + (i + 1) + ') ' + opt;
        }).join('  ');
        lines.push(likertLine);
      } else if (q.type === 'single') {
        q.options.forEach(function (opt) {
          lines.push('   ○ ' + opt);
        });
      } else if (q.type === 'multiple') {
        q.options.forEach(function (opt) {
          lines.push('   □ ' + opt);
        });
      } else if (q.type === 'text') {
        lines.push('   [서술형 답변란]');
      }
      lines.push('');
    });

    return lines.join('\n');
  }

  /**
   * 텍스트를 클립보드에 복사합니다.
   * 최신 navigator.clipboard API가 막힌 환경(file:// 등)을 대비해 폴백(textarea)도 제공합니다.
   */
  function copyTextToClipboard(text, app) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(function () {
        app.showToast('설문 문항 텍스트가 클립보드에 복사되었습니다.', 'success');
      }).catch(function () {
        fallbackCopyText(text, app);
      });
    } else {
      fallbackCopyText(text, app);
    }
  }

  function fallbackCopyText(text, app) {
    var tempArea = document.createElement('textarea');
    tempArea.value = text;
    tempArea.style.position = 'fixed';
    tempArea.style.left = '-9999px';
    document.body.appendChild(tempArea);
    tempArea.select();
    try {
      document.execCommand('copy');
      app.showToast('설문 문항 텍스트가 클립보드에 복사되었습니다.', 'success');
    } catch (err) {
      app.showToast('복사에 실패했습니다. 텍스트 파일 다운로드를 이용해 주세요.', 'error');
    }
    document.body.removeChild(tempArea);
  }

  /**
   * 설문 문항을 .txt 파일로 다운로드합니다.
   */
  function downloadTextFile(text, meta, app) {
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    var safeTopic = (meta.topic || '연수_사후설문지').replace(/[\\/:*?"<>|]/g, '_');
    a.href = url;
    a.download = safeTopic + '_사후설문지.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    app.showToast('사후 설문지 텍스트 파일(.txt)이 다운로드되었습니다.', 'success');
  }

  // --------------------------------------------------------------------------
  // 5. 화면 렌더링 (편집 모드 & 배포/인쇄 미리보기 모드)
  // --------------------------------------------------------------------------

  /**
   * 상단 요약 통계 박스(전체 문항 수, 필수 문항 수, 유형별 개수) HTML을 만듭니다.
   */
  function renderStatsHtml(questions) {
    var totalCount = questions.length;
    var requiredCount = questions.filter(function (q) { return q.required; }).length;
    var likertCount = questions.filter(function (q) { return q.type === 'likert'; }).length;
    var choiceCount = questions.filter(function (q) { return q.type === 'single' || q.type === 'multiple'; }).length;
    var textCount = questions.filter(function (q) { return q.type === 'text'; }).length;

    return (
      '<div class="grid-4 no-print" style="margin-bottom: 16px;">' +
        '<div class="stat-box">' +
          '<div class="stat-label">전체 문항</div>' +
          '<div class="stat-value">' + totalCount + '문항</div>' +
          '<div class="stat-sub">필수 ' + requiredCount + ' · 선택 ' + (totalCount - requiredCount) + '</div>' +
        '</div>' +
        '<div class="stat-box">' +
          '<div class="stat-label">5점 리커트 척도</div>' +
          '<div class="stat-value">' + likertCount + '개</div>' +
          '<div class="stat-sub">만족도·난이도·적용 의향</div>' +
        '</div>' +
        '<div class="stat-box">' +
          '<div class="stat-label">객관식 (선택형)</div>' +
          '<div class="stat-value">' + choiceCount + '개</div>' +
          '<div class="stat-sub">단일선택 · 다중선택</div>' +
        '</div>' +
        '<div class="stat-box">' +
          '<div class="stat-label">주관식 (서술형)</div>' +
          '<div class="stat-value">' + textCount + '개</div>' +
          '<div class="stat-sub">건의사항 · 현장 계획</div>' +
        '</div>' +
      '</div>'
    );
  }

  /**
   * 편집 모드: 개별 문항 카드의 선택지/척도 편집 영역 HTML을 생성합니다.
   */
  function renderEditorOptionsHtml(q, index, esc) {
    if (q.type === 'likert') {
      var likertInputs = q.options.map(function (opt, optIdx) {
        return (
          '<div class="survey-likert-edit-item">' +
            '<span class="survey-likert-score">' + (optIdx + 1) + '점</span>' +
            '<input type="text" class="input-text js-q-option" ' +
              'data-index="' + index + '" data-opt-index="' + optIdx + '" ' +
              'value="' + esc(opt) + '" placeholder="' + (optIdx + 1) + '점 라벨" />' +
          '</div>'
        );
      }).join('');

      return (
        '<div class="survey-options-box">' +
          '<div class="survey-options-header">' +
            '<span>5점 리커트 척도 라벨 설정</span>' +
            '<button type="button" class="btn btn-secondary btn-sm js-reset-likert" data-index="' + index + '">기본 라벨 복원</button>' +
          '</div>' +
          '<div class="survey-likert-grid">' + likertInputs + '</div>' +
        '</div>'
      );
    }

    if (q.type === 'single' || q.type === 'multiple') {
      var bullet = q.type === 'single' ? '○' : '□';
      var optionRows = q.options.map(function (opt, optIdx) {
        return (
          '<div class="survey-option-row">' +
            '<span class="survey-option-bullet">' + bullet + '</span>' +
            '<input type="text" class="input-text js-q-option" style="flex: 1;" ' +
              'data-index="' + index + '" data-opt-index="' + optIdx + '" ' +
              'value="' + esc(opt) + '" placeholder="선택지 내용을 입력하세요" />' +
            '<button type="button" class="btn btn-danger-outline btn-sm js-del-option" ' +
              'data-index="' + index + '" data-opt-index="' + optIdx + '" title="선택지 삭제">삭제</button>' +
          '</div>'
        );
      }).join('');

      return (
        '<div class="survey-options-box">' +
          '<div class="survey-options-header">' +
            '<span>' + (q.type === 'single' ? '단일선택 보기 목록' : '다중선택 보기 목록 (복수 응답)') + '</span>' +
            '<button type="button" class="btn btn-secondary btn-sm js-add-option" data-index="' + index + '">+ 선택지 추가</button>' +
          '</div>' +
          optionRows +
        '</div>'
      );
    }

    // 주관식(text)인 경우
    return (
      '<div class="survey-options-box">' +
        '<div style="font-size: 12.5px; color: var(--text-muted);">' +
          '주관식(서술형) 문항입니다. 미리보기 및 인쇄 시 응답자가 자유롭게 의견을 적을 수 있는 서술란이 표시됩니다.' +
        '</div>' +
      '</div>'
    );
  }

  /**
   * 편집 모드 전체 HTML을 생성합니다.
   */
  function renderEditModeHtml(questions, esc) {
    if (questions.length === 0) {
      return (
        '<div class="empty-state">' +
          '<h3>등록된 설문 문항이 없습니다.</h3>' +
          '<p>새로운 문항을 추가하거나 교직원 연수 표준 설문 문항(6개)을 불러와 시작해 보세요.</p>' +
          '<div style="display: flex; justify-content: center; gap: 8px; flex-wrap: wrap;">' +
            '<button type="button" class="btn btn-primary" id="btn-empty-add-q">+ 새 문항 추가</button>' +
            '<button type="button" class="btn btn-secondary" id="btn-empty-load-default">표준 문항 불러오기</button>' +
          '</div>' +
        '</div>'
      );
    }

    var cards = questions.map(function (q, idx) {
      var isFirst = idx === 0;
      var isLast = idx === questions.length - 1;

      return (
        '<article class="card survey-q-card" data-q-index="' + idx + '">' +
          '<div class="survey-q-top">' +
            '<div class="survey-q-top-left">' +
              '<span class="survey-q-num">Q' + (idx + 1) + '</span>' +
              '<select class="input-select js-q-type" data-index="' + idx + '" aria-label="문항 유형">' +
                '<option value="likert"' + (q.type === 'likert' ? ' selected' : '') + '>객관식 (5점 리커트 척도)</option>' +
                '<option value="single"' + (q.type === 'single' ? ' selected' : '') + '>객관식 (단일선택)</option>' +
                '<option value="multiple"' + (q.type === 'multiple' ? ' selected' : '') + '>객관식 (다중선택)</option>' +
                '<option value="text"' + (q.type === 'text' ? ' selected' : '') + '>주관식 (서술형)</option>' +
              '</select>' +
              '<label class="survey-required-toggle">' +
                '<input type="checkbox" class="js-q-required" data-index="' + idx + '"' + (q.required ? ' checked' : '') + ' />' +
                '<span>필수 응답</span>' +
              '</label>' +
            '</div>' +
            '<div class="survey-q-top-right">' +
              '<button type="button" class="btn btn-secondary btn-sm js-move-up" data-index="' + idx + '"' + (isFirst ? ' disabled' : '') + ' title="위로 이동">▲</button>' +
              '<button type="button" class="btn btn-secondary btn-sm js-move-down" data-index="' + idx + '"' + (isLast ? ' disabled' : '') + ' title="아래로 이동">▼</button>' +
              '<button type="button" class="btn btn-danger-outline btn-sm js-delete-q" data-index="' + idx + '">삭제</button>' +
            '</div>' +
          '</div>' +

          '<div class="form-group">' +
            '<label class="form-label">질문 내용</label>' +
            '<input type="text" class="input-text js-q-title" data-index="' + idx + '" ' +
              'value="' + esc(q.question) + '" placeholder="예: 이번 연수의 전반적인 내용에 만족하십니까?" />' +
          '</div>' +

          '<div class="form-group" style="margin-bottom: 0;">' +
            '<label class="form-label">응답자 안내 문구 (선택)</label>' +
            '<input type="text" class="input-text js-q-help" data-index="' + idx + '" ' +
              'value="' + esc(q.helpText) + '" placeholder="예: 해당하는 항목을 모두 선택해 주세요." />' +
          '</div>' +

          renderEditorOptionsHtml(q, idx, esc) +
        '</article>'
      );
    }).join('');

    return (
      cards +
      '<div style="display: flex; justify-content: center; margin-top: 8px;" class="no-print">' +
        '<button type="button" class="btn btn-primary" id="btn-bottom-add-q">+ 새 문항 추가하기</button>' +
      '</div>'
    );
  }

  /**
   * 배포/인쇄 미리보기 모드 HTML을 생성합니다.
   * 실제 설문지처럼 응답을 클릭하거나 서술형 답변을 입력해 볼 수 있습니다.
   */
  function renderPreviewModeHtml(questions, meta, esc) {
    if (questions.length === 0) {
      return (
        '<div class="empty-state">' +
          '<h3>미리볼 설문 문항이 없습니다.</h3>' +
          '<p>편집 모드로 이동하여 문항을 먼저 추가해 주세요.</p>' +
          '<button type="button" class="btn btn-primary" id="btn-back-to-edit">편집 모드로 돌아가기</button>' +
        '</div>'
      );
    }

    var questionItemsHtml = questions.map(function (q, idx) {
      var savedVal = previewResponses[q.id];
      var reqBadge = q.required
        ? '<span class="survey-req-badge">필수</span>'
        : '<span class="survey-opt-badge">선택</span>';

      var answerBody = '';

      if (q.type === 'likert') {
        var likertChoices = q.options.map(function (opt, optIdx) {
          var score = optIdx + 1;
          var isSelected = Number(savedVal) === score;
          return (
            '<label class="survey-likert-choice' + (isSelected ? ' selected' : '') + '">' +
              '<input type="radio" name="preview_' + esc(q.id) + '" class="js-preview-likert" ' +
                'data-qid="' + esc(q.id) + '" value="' + score + '"' + (isSelected ? ' checked' : '') + ' />' +
              '<span style="font-weight: 700;">' + score + '점</span>' +
              '<span>' + esc(opt) + '</span>' +
            '</label>'
          );
        }).join('');
        answerBody = '<div class="survey-preview-likert">' + likertChoices + '</div>';
      } else if (q.type === 'single') {
        var singleChoices = q.options.map(function (opt) {
          var isSelected = savedVal === opt;
          return (
            '<label class="survey-choice-label' + (isSelected ? ' selected' : '') + '">' +
              '<input type="radio" name="preview_' + esc(q.id) + '" class="js-preview-single" ' +
                'data-qid="' + esc(q.id) + '" value="' + esc(opt) + '"' + (isSelected ? ' checked' : '') + ' />' +
              '<span>' + esc(opt) + '</span>' +
            '</label>'
          );
        }).join('');
        answerBody = '<div class="survey-preview-options">' + singleChoices + '</div>';
      } else if (q.type === 'multiple') {
        var selectedArr = Array.isArray(savedVal) ? savedVal : [];
        var multiChoices = q.options.map(function (opt) {
          var isSelected = selectedArr.indexOf(opt) !== -1;
          return (
            '<label class="survey-choice-label' + (isSelected ? ' selected' : '') + '">' +
              '<input type="checkbox" class="js-preview-multiple" ' +
                'data-qid="' + esc(q.id) + '" value="' + esc(opt) + '"' + (isSelected ? ' checked' : '') + ' />' +
              '<span>' + esc(opt) + '</span>' +
            '</label>'
          );
        }).join('');
        answerBody = '<div class="survey-preview-options">' + multiChoices + '</div>';
      } else {
        var textVal = typeof savedVal === 'string' ? savedVal : '';
        answerBody = (
          '<textarea class="input-textarea js-preview-text" data-qid="' + esc(q.id) + '" ' +
            'rows="3" placeholder="여기에 자유롭게 의견을 작성해 주세요.">' + esc(textVal) + '</textarea>'
        );
      }

      return (
        '<div class="survey-preview-item">' +
          '<div class="survey-preview-q">' +
            '<span>' + (idx + 1) + '. ' + esc(q.question || '(질문 내용 없음)') + '</span>' +
            reqBadge +
          '</div>' +
          (q.helpText ? '<p class="survey-preview-help">' + esc(q.helpText) + '</p>' : '') +
          answerBody +
        '</div>'
      );
    }).join('');

    return (
      '<div class="card no-print" style="margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px;">' +
        '<div style="font-size: 13px; color: var(--text-secondary);">' +
          '<strong>배포/인쇄 미리보기:</strong> 실제 설문지처럼 응답을 눌러 테스트하거나 인쇄 버튼으로 출력할 수 있습니다.' +
        '</div>' +
        '<div style="display: flex; gap: 8px;">' +
          '<button type="button" class="btn btn-secondary btn-sm" id="btn-clear-preview-resp">모의 응답 지우기</button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="btn-submit-preview-test">응답 점검하기</button>' +
        '</div>' +
      '</div>' +
      '<section class="survey-paper">' +
        '<div class="survey-paper-header">' +
          '<div class="survey-paper-header-row">' +
            '<div style="flex: 1;">' +
              '<h2 class="survey-paper-title">' + esc(meta.topic || '교직원 연수') + ' 사후 설문지</h2>' +
              '<p class="survey-paper-meta">' +
                '대상: ' + esc(meta.audience || '교직원') + ' (' + esc(meta.level || '입문') + ') · 연수 시간: ' + esc(String(meta.targetMinutes || 90)) + '분 · 총 ' + questions.length + '문항' +
              '</p>' +
              '<p class="survey-paper-notice">' +
                '바쁘신 가운데 참여해 주셔서 감사합니다. 본 설문 결과는 만족도 분석 및 향후 맞춤형 프로그램 기획을 위한 기초 자료로만 활용됩니다.' +
              '</p>' +
            '</div>' +
            (loadSurveyUrl()
              ? '<div class="survey-paper-qr">' +
                  '<canvas id="survey-paper-qr-canvas" width="110" height="110"></canvas>' +
                  '<img id="survey-paper-qr-img" alt="설문 접속 QR코드" class="hidden" style="width:110px; height:110px;" />' +
                  '<span class="survey-paper-qr-label">모바일 바로 응답</span>' +
                '</div>'
              : '') +
          '</div>' +
        '</div>' +
        '<div>' + questionItemsHtml + '</div>' +
      '</section>'
    );
  }

  // --------------------------------------------------------------------------
  // 6. 메인 render 함수 및 이벤트 연결
  // --------------------------------------------------------------------------

  function render(container, store, app) {
    ensureModuleStyles();

    var esc = app.escapeHtml;
    var meta = store.getMeta();
    var rawSurvey = store.getSection('survey');

    // 초기 데이터가 비어 있는 경우(최초 접속 또는 전체 초기화 직후),
    // 교직원 연수 사후 설문 표준 6문항을 자동으로 채워 저장합니다.
    if ((!Array.isArray(rawSurvey) || rawSurvey.length === 0) && !clearedByUser) {
      rawSurvey = saveQuestions(store, createDefaultSurveyQuestions(store));
    }

    var questions = normalizeQuestions(rawSurvey, store);

    // 전체 페이지 골격 조립
    container.innerHTML =
      '<div class="page-header no-print">' +
        '<div>' +
          '<h2 class="page-title">사후 설문지</h2>' +
          '<p class="page-desc">연수 만족도 및 후속 연수 수요 조사용 문항을 설계하고 배포·인쇄용 설문지를 확인합니다.</p>' +
        '</div>' +
        '<div class="page-actions">' +
          '<button type="button" class="btn btn-secondary" id="btn-survey-copy">텍스트 복사</button>' +
          '<button type="button" class="btn btn-secondary" id="btn-survey-download">.txt 다운로드</button>' +
          '<button type="button" class="btn btn-secondary" id="btn-survey-print">설문지 인쇄</button>' +
          '<button type="button" class="btn btn-secondary" id="btn-survey-restore">표준 문항 복원</button>' +
          '<button type="button" class="btn btn-primary" id="btn-survey-add">+ 문항 추가</button>' +
        '</div>' +
      '</div>' +

      renderStatsHtml(questions) +

      '<!-- 설문 접속 QR코드 생성 패널 -->' +
      '<section class="card survey-qr-card no-print">' +
        '<div class="survey-qr-left">' +
          '<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">' +
            '<h3 class="card-title" style="margin:0;">온라인 설문 접속 QR코드 만들기</h3>' +
            '<span class="badge badge-primary">인쇄 미리보기 자동 연동</span>' +
          '</div>' +
          '<p style="margin:0; font-size:12.5px; color:var(--text-secondary);">' +
            '구글 폼, 네이버 폼 등 온라인 설문지 주소(URL)를 입력하면 스마트폰으로 바로 스캔해 접속할 수 있는 QR코드가 생성됩니다.' +
          '</p>' +
          '<div class="survey-qr-input-row">' +
            '<input type="url" id="survey-qr-url-input" class="input-text" style="flex:1; min-width:220px;" ' +
              'value="' + esc(loadSurveyUrl()) + '" placeholder="예: https://forms.gle/abcdef123456" />' +
            '<button type="button" class="btn btn-primary btn-sm" id="btn-survey-qr-generate">QR코드 생성</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" id="btn-survey-qr-download">QR 이미지(.png) 저장</button>' +
            '<button type="button" class="btn btn-secondary btn-sm" id="btn-survey-qr-copy-url">링크 복사</button>' +
          '</div>' +
        '</div>' +
        '<div class="survey-qr-preview-box">' +
          '<canvas id="survey-qr-canvas" width="156" height="156" class="hidden"></canvas>' +
          '<img id="survey-qr-img" alt="설문 접속 QR코드" class="hidden" style="width:156px; height:156px;" />' +
          '<span id="survey-qr-empty" class="survey-qr-empty">설문 URL을 입력하면<br/>여기에 QR코드가 표시됩니다.</span>' +
        '</div>' +
      '</section>' +

      '<div class="survey-toolbar no-print">' +
        '<div class="survey-mode-switch" role="tablist" aria-label="설문지 화면 모드">' +
          '<button type="button" class="survey-mode-btn' + (currentMode === 'edit' ? ' active' : '') + '" data-mode="edit">편집 모드</button>' +
          '<button type="button" class="survey-mode-btn' + (currentMode === 'preview' ? ' active' : '') + '" data-mode="preview">배포 / 인쇄 미리보기</button>' +
        '</div>' +
        '<span class="badge badge-primary">' + (currentMode === 'edit' ? '수정 내용이 자동 저장됩니다' : '실제 응답 및 인쇄 화면') + '</span>' +
      '</div>' +

      '<div id="survey-body-area">' +
        (currentMode === 'edit'
          ? renderEditModeHtml(questions, esc)
          : renderPreviewModeHtml(questions, meta, esc)) +
      '</div>';

    // ------------------------------------------------------------------------
    // 이벤트 핸들러 연결
    // ------------------------------------------------------------------------

    // 0) 온라인 설문 QR코드 초기화 및 이벤트 연결
    var qrUrlInput = container.querySelector('#survey-qr-url-input');
    var qrCanvas = container.querySelector('#survey-qr-canvas');
    var qrImg = container.querySelector('#survey-qr-img');
    var qrEmpty = container.querySelector('#survey-qr-empty');
    var qrPaperCanvas = container.querySelector('#survey-paper-qr-canvas');
    var qrPaperImg = container.querySelector('#survey-paper-qr-img');

    function syncQrVisuals(urlStr) {
      var trimmed = String(urlStr || '').trim();
      if (qrEmpty) {
        qrEmpty.classList.toggle('hidden', Boolean(trimmed));
      }
      drawQrToElement(qrCanvas, qrImg, trimmed);
      if (qrPaperCanvas) {
        drawQrToElement(qrPaperCanvas, qrPaperImg, trimmed);
      }
    }

    syncQrVisuals(loadSurveyUrl());

    var qrGenBtn = container.querySelector('#btn-survey-qr-generate');
    if (qrGenBtn && qrUrlInput) {
      qrGenBtn.addEventListener('click', function () {
        var val = qrUrlInput.value.trim();
        saveSurveyUrl(val);
        syncQrVisuals(val);
        if (val) {
          app.showToast('설문 접속 QR코드가 생성되었습니다!', 'success');
        } else {
          app.showToast('설문 URL이 비워져 QR코드를 초기화했습니다.', 'info');
        }
      });
    }

    if (qrUrlInput) {
      qrUrlInput.addEventListener('input', function () {
        saveSurveyUrl(qrUrlInput.value);
        syncQrVisuals(qrUrlInput.value);
      });
    }

    var qrDownloadBtn = container.querySelector('#btn-survey-qr-download');
    if (qrDownloadBtn) {
      qrDownloadBtn.addEventListener('click', function () {
        var currentUrl = loadSurveyUrl();
        if (!currentUrl) {
          app.showToast('먼저 설문 URL을 입력하고 QR코드를 생성해 주세요.', 'warning');
          return;
        }
        if (qrCanvas && !qrCanvas.classList.contains('hidden')) {
          var link = document.createElement('a');
          link.download = '사후설문_접속_QR코드.png';
          link.href = qrCanvas.toDataURL('image/png');
          link.click();
          app.showToast('QR코드 이미지(.png)가 다운로드되었습니다.', 'success');
        } else if (qrImg && qrImg.src) {
          global.open(qrImg.src, '_blank');
        }
      });
    }

    var qrCopyUrlBtn = container.querySelector('#btn-survey-qr-copy-url');
    if (qrCopyUrlBtn) {
      qrCopyUrlBtn.addEventListener('click', function () {
        var currentUrl = loadSurveyUrl();
        if (!currentUrl) {
          app.showToast('복사할 설문 URL이 없습니다.', 'warning');
          return;
        }
        copyTextToClipboard(currentUrl, app);
      });
    }

    // 1) 모드 전환 버튼 (편집 모드 <-> 배포/인쇄 미리보기)
    container.querySelectorAll('.survey-mode-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextMode = btn.getAttribute('data-mode');
        if (nextMode && nextMode !== currentMode) {
          currentMode = nextMode;
          render(container, store, app);
        }
      });
    });

    // 2) 새 문항 추가 공통 함수
    function handleAddQuestion() {
      clearedByUser = false;
      var updated = questions.slice();
      updated.push({
        id: store.generateId('q'),
        order: updated.length + 1,
        type: 'single',
        question: '',
        required: false,
        options: ['선택지 1', '선택지 2'],
        helpText: ''
      });
      saveQuestions(store, updated);
      currentMode = 'edit';
      render(container, store, app);
      app.showToast('새 설문 문항이 추가되었습니다.', 'success');
    }

    var addBtn = container.querySelector('#btn-survey-add');
    var bottomAddBtn = container.querySelector('#btn-bottom-add-q');
    var emptyAddBtn = container.querySelector('#btn-empty-add-q');
    if (addBtn) addBtn.addEventListener('click', handleAddQuestion);
    if (bottomAddBtn) bottomAddBtn.addEventListener('click', handleAddQuestion);
    if (emptyAddBtn) emptyAddBtn.addEventListener('click', handleAddQuestion);

    // 3) 표준 문항 복원 (확인 모달 포함)
    function handleRestoreDefaults() {
      app.showModal({
        title: '표준 문항 복원',
        message: '현재 작성된 설문 문항을 교직원 연수 표준 6문항으로 되돌리시겠습니까?\n기존에 수정한 문항은 덮어쓰기 됩니다.',
        confirmText: '표준 문항 불러오기',
        cancelText: '취소',
        onConfirm: function () {
          clearedByUser = false;
          previewResponses = {};
          saveQuestions(store, createDefaultSurveyQuestions(store));
          render(container, store, app);
          app.showToast('교직원 연수 표준 설문 문항이 복원되었습니다.', 'success');
        }
      });
    }

    var restoreBtn = container.querySelector('#btn-survey-restore');
    var emptyRestoreBtn = container.querySelector('#btn-empty-load-default');
    if (restoreBtn) restoreBtn.addEventListener('click', handleRestoreDefaults);
    if (emptyRestoreBtn) {
      emptyRestoreBtn.addEventListener('click', function () {
        clearedByUser = false;
        saveQuestions(store, createDefaultSurveyQuestions(store));
        render(container, store, app);
        app.showToast('교직원 연수 표준 설문 문항을 불러왔습니다.', 'success');
      });
    }

    // 4) 텍스트 복사 / 다운로드 / 인쇄
    var copyBtn = container.querySelector('#btn-survey-copy');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var plainText = buildPlainTextSurvey(questions, meta);
        copyTextToClipboard(plainText, app);
      });
    }

    var downloadBtn = container.querySelector('#btn-survey-download');
    if (downloadBtn) {
      downloadBtn.addEventListener('click', function () {
        var plainText = buildPlainTextSurvey(questions, meta);
        downloadTextFile(plainText, meta, app);
      });
    }

    var printBtn = container.querySelector('#btn-survey-print');
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        if (currentMode !== 'preview') {
          currentMode = 'preview';
          render(container, store, app);
        }
        // 화면이 미리보기 모드로 그려진 직후 브라우저 인쇄 창을 엽니다.
        setTimeout(function () {
          global.print();
        }, 60);
      });
    }

    // ------------------------------------------------------------------------
    // 편집 모드 전용 이벤트 (입력 시 포커스 유지를 위해 DOM 재렌더링 없이 저장)
    // ------------------------------------------------------------------------
    if (currentMode === 'edit') {
      // 질문 제목 입력
      container.querySelectorAll('.js-q-title').forEach(function (input) {
        input.addEventListener('input', function () {
          var idx = Number(input.getAttribute('data-index'));
          if (questions[idx]) {
            questions[idx].question = input.value;
            store.setSection('survey', questions);
          }
        });
      });

      // 안내 문구 입력
      container.querySelectorAll('.js-q-help').forEach(function (input) {
        input.addEventListener('input', function () {
          var idx = Number(input.getAttribute('data-index'));
          if (questions[idx]) {
            questions[idx].helpText = input.value;
            store.setSection('survey', questions);
          }
        });
      });

      // 선택지(옵션) 및 리커트 라벨 입력
      container.querySelectorAll('.js-q-option').forEach(function (input) {
        input.addEventListener('input', function () {
          var idx = Number(input.getAttribute('data-index'));
          var optIdx = Number(input.getAttribute('data-opt-index'));
          if (questions[idx] && Array.isArray(questions[idx].options)) {
            questions[idx].options[optIdx] = input.value;
            store.setSection('survey', questions);
          }
        });
      });

      // 문항 유형 변경 (유형이 바뀌면 옵션 UI가 달라지므로 다시 그림)
      container.querySelectorAll('.js-q-type').forEach(function (select) {
        select.addEventListener('change', function () {
          var idx = Number(select.getAttribute('data-index'));
          var nextType = select.value;
          if (!questions[idx]) return;

          questions[idx].type = nextType;
          if (nextType === 'likert') {
            questions[idx].options = DEFAULT_LIKERT_LABELS.slice();
          } else if (nextType === 'single' || nextType === 'multiple') {
            if (!Array.isArray(questions[idx].options) || questions[idx].options.length === 0 || questions[idx].options.length === 5 && questions[idx].options[0] === DEFAULT_LIKERT_LABELS[0]) {
              questions[idx].options = ['선택지 1', '선택지 2', '선택지 3'];
            }
          } else {
            questions[idx].options = [];
          }

          saveQuestions(store, questions);
          render(container, store, app);
        });
      });

      // 필수 응답 여부 토글
      container.querySelectorAll('.js-q-required').forEach(function (checkbox) {
        checkbox.addEventListener('change', function () {
          var idx = Number(checkbox.getAttribute('data-index'));
          if (questions[idx]) {
            questions[idx].required = checkbox.checked;
            saveQuestions(store, questions);
            render(container, store, app);
          }
        });
      });

      // 선택지 추가
      container.querySelectorAll('.js-add-option').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(btn.getAttribute('data-index'));
          if (questions[idx]) {
            questions[idx].options.push('선택지 ' + (questions[idx].options.length + 1));
            saveQuestions(store, questions);
            render(container, store, app);
          }
        });
      });

      // 선택지 삭제 (최소 1개는 남기도록 안내)
      container.querySelectorAll('.js-del-option').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(btn.getAttribute('data-index'));
          var optIdx = Number(btn.getAttribute('data-opt-index'));
          if (!questions[idx]) return;
          if (questions[idx].options.length <= 1) {
            app.showToast('객관식 문항에는 최소 1개의 선택지가 필요합니다.', 'warning');
            return;
          }
          questions[idx].options.splice(optIdx, 1);
          saveQuestions(store, questions);
          render(container, store, app);
        });
      });

      // 리커트 기본 라벨 복원
      container.querySelectorAll('.js-reset-likert').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(btn.getAttribute('data-index'));
          if (questions[idx]) {
            questions[idx].options = DEFAULT_LIKERT_LABELS.slice();
            saveQuestions(store, questions);
            render(container, store, app);
            app.showToast('5점 리커트 기본 라벨로 복원했습니다.', 'info');
          }
        });
      });

      // 문항 위로 이동
      container.querySelectorAll('.js-move-up').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(btn.getAttribute('data-index'));
          if (idx > 0) {
            var temp = questions[idx - 1];
            questions[idx - 1] = questions[idx];
            questions[idx] = temp;
            saveQuestions(store, questions);
            render(container, store, app);
          }
        });
      });

      // 문항 아래로 이동
      container.querySelectorAll('.js-move-down').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(btn.getAttribute('data-index'));
          if (idx < questions.length - 1) {
            var temp = questions[idx + 1];
            questions[idx + 1] = questions[idx];
            questions[idx] = temp;
            saveQuestions(store, questions);
            render(container, store, app);
          }
        });
      });

      // 문항 삭제 (app.showModal 확인 후 삭제)
      container.querySelectorAll('.js-delete-q').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(btn.getAttribute('data-index'));
          var target = questions[idx];
          if (!target) return;

          app.showModal({
            title: '설문 문항 삭제',
            message: 'Q' + (idx + 1) + '. "' + (target.question || '제목 없는 문항') + '"\n이 문항을 삭제하시겠습니까?',
            confirmText: '삭제',
            cancelText: '취소',
            onConfirm: function () {
              questions.splice(idx, 1);
              delete previewResponses[target.id];
              if (questions.length === 0) {
                clearedByUser = true;
              }
              saveQuestions(store, questions);
              render(container, store, app);
              app.showToast('문항이 삭제되었습니다.', 'info');
            }
          });
        });
      });
    }

    // ------------------------------------------------------------------------
    // 배포/인쇄 미리보기 모드 전용 이벤트
    // ------------------------------------------------------------------------
    if (currentMode === 'preview') {
      var backToEditBtn = container.querySelector('#btn-back-to-edit');
      if (backToEditBtn) {
        backToEditBtn.addEventListener('click', function () {
          currentMode = 'edit';
          render(container, store, app);
        });
      }

      // 리커트 선택
      container.querySelectorAll('.js-preview-likert').forEach(function (radio) {
        radio.addEventListener('change', function () {
          var qid = radio.getAttribute('data-qid');
          previewResponses[qid] = Number(radio.value);
          render(container, store, app);
        });
      });

      // 단일선택
      container.querySelectorAll('.js-preview-single').forEach(function (radio) {
        radio.addEventListener('change', function () {
          var qid = radio.getAttribute('data-qid');
          previewResponses[qid] = radio.value;
          render(container, store, app);
        });
      });

      // 다중선택
      container.querySelectorAll('.js-preview-multiple').forEach(function (checkbox) {
        checkbox.addEventListener('change', function () {
          var qid = checkbox.getAttribute('data-qid');
          var arr = Array.isArray(previewResponses[qid]) ? previewResponses[qid].slice() : [];
          if (checkbox.checked) {
            if (arr.indexOf(checkbox.value) === -1) arr.push(checkbox.value);
          } else {
            arr = arr.filter(function (v) { return v !== checkbox.value; });
          }
          previewResponses[qid] = arr;
          render(container, store, app);
        });
      });

      // 서술형 입력 (포커스 유지를 위해 재렌더링하지 않음)
      container.querySelectorAll('.js-preview-text').forEach(function (textarea) {
        textarea.addEventListener('input', function () {
          var qid = textarea.getAttribute('data-qid');
          previewResponses[qid] = textarea.value;
        });
      });

      // 모의 응답 초기화
      var clearRespBtn = container.querySelector('#btn-clear-preview-resp');
      if (clearRespBtn) {
        clearRespBtn.addEventListener('click', function () {
          previewResponses = {};
          render(container, store, app);
          app.showToast('미리보기 모의 응답이 초기화되었습니다.', 'info');
        });
      }

      // 필수 문항 응답 여부 점검 테스트
      var checkRespBtn = container.querySelector('#btn-submit-preview-test');
      if (checkRespBtn) {
        checkRespBtn.addEventListener('click', function () {
          var missing = [];
          questions.forEach(function (q, idx) {
            if (!q.required) return;
            var val = previewResponses[q.id];
            var isEmpty =
              val === undefined ||
              val === null ||
              val === '' ||
              (Array.isArray(val) && val.length === 0);
            if (isEmpty) {
              missing.push('Q' + (idx + 1));
            }
          });

          if (missing.length > 0) {
            app.showToast('필수 문항(' + missing.join(', ') + ')에 응답이 선택되지 않았습니다.', 'warning');
          } else {
            app.showToast('모든 필수 문항에 정상적으로 응답했습니다! (미리보기 테스트 완료)', 'success');
          }
        });
      }
    }
  }

  // --------------------------------------------------------------------------
  // 7. TrainingApp에 'survey' 모듈 등록
  // --------------------------------------------------------------------------
  if (global.TrainingApp && typeof global.TrainingApp.registerModule === 'function') {
    global.TrainingApp.registerModule({
      id: 'survey',
      title: '사후 설문지',
      render: render
    });
  } else {
    console.error('[survey.js] TrainingApp.registerModule을 찾을 수 없습니다.');
  }
})(window);
