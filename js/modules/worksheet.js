/**
 * ============================================================================
 * js/modules/worksheet.js - 실습 워크시트 모듈
 * ============================================================================
 * 교직원들이 연수 현장에서 바로 따라 할 수 있는 실습 과제 목록을 관리하고,
 * 프롬프트 원클릭 복사·체크리스트 관리·인쇄용 워크시트 출력을 제공합니다.
 *
 * [연동 규약]
 * - window.TrainingApp.registerModule({ id: 'worksheet', ... }) 로 등록됩니다.
 * - 모든 데이터 변경은 store.setSection('worksheet', ...) 를 통해 즉시 저장됩니다.
 * - 각 실습 과제 항목은 시간 합산 계산을 위해 duration(숫자, 분) 필드를 반드시 포함합니다.
 */
(function (global) {
  'use strict';

  // 현재 추가 또는 수정 중인 과제 ID ('__new__'는 새 과제 추가, null은 폼 닫힘)
  var editingId = null;
  // 사용자가 현재 세션에서 모든 과제를 직접 삭제했는지 여부
  var userClearedAll = false;

  /**
   * 워크시트 모듈 전용 스타일을 문서 <head>에 한 번만 추가합니다.
   * 공통 styles.css를 건드리지 않고도 프롬프트 박스와 체크리스트, 인쇄용 메모란을
   * 깔끔하게 꾸미기 위한 도우미 함수입니다.
   */
  function ensureModuleStyles() {
    if (document.getElementById('worksheet-module-styles')) {
      return;
    }
    var style = document.createElement('style');
    style.id = 'worksheet-module-styles';
    style.textContent =
      '.ws-card { border-left: 4px solid var(--primary, #2563eb); }' +
      '.ws-meta-badges { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }' +
      '.ws-objective { background: var(--bg-muted, #f8fafc); border-radius: 6px; padding: 10px 12px; font-size: 13px; color: var(--text-secondary, #475569); margin-bottom: 12px; }' +
      '.ws-prompt-box { background: #0f172a; color: #f8fafc; border-radius: 8px; padding: 12px 14px; margin-bottom: 14px; }' +
      '.ws-prompt-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; font-size: 12px; color: #94a3b8; }' +
      '.ws-prompt-text { margin: 0; white-space: pre-wrap; word-break: break-word; font-family: inherit; font-size: 13px; line-height: 1.6; color: #f1f5f9; }' +
      '.ws-checklist { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }' +
      '.ws-check-item { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 10px; border: 1px solid var(--border-color, #e2e8f0); border-radius: 6px; background: var(--bg-surface, #ffffff); }' +
      '.ws-check-label { display: flex; align-items: center; gap: 10px; cursor: pointer; flex: 1; font-size: 13.5px; color: var(--text-primary, #0f172a); }' +
      '.ws-check-label input[type="checkbox"] { width: 16px; height: 16px; accent-color: var(--primary, #2563eb); cursor: pointer; flex-shrink: 0; }' +
      '.ws-check-done { text-decoration: line-through; color: var(--text-muted, #94a3b8); }' +
      '.ws-quick-add { display: flex; gap: 8px; margin-top: 10px; }' +
      '.ws-print-memo { display: none; margin-top: 12px; padding: 10px 12px; border: 1px dashed #94a3b8; border-radius: 6px; font-size: 12px; color: #475569; min-height: 54px; }' +
      '@media print {' +
        '.ws-card { border-left: 3px solid #1e293b; page-break-inside: avoid; break-inside: avoid; margin-bottom: 14px; }' +
        '.ws-prompt-box { background: #f8fafc !important; color: #0f172a !important; border: 1px solid #cbd5e1; }' +
        '.ws-prompt-header { color: #334155 !important; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }' +
        '.ws-prompt-text { color: #0f172a !important; }' +
        '.ws-check-item { border: none; border-bottom: 1px solid #e2e8f0; border-radius: 0; padding: 5px 2px; }' +
        '.ws-print-memo { display: block; }' +
      '}';
    document.head.appendChild(style);
  }

  /**
   * 초기 데이터가 비어 있을 때 자동으로 채워줄 교직원 연수용 실전 실습지 3개입니다.
   * 총 소요 시간: 15분 + 15분 + 15분 = 45분 (기본 90분 연수의 실습 시간과 일치)
   *
   * @param {Object} store - TrainingStore 인스턴스 (고유 ID 생성용)
   * @returns {Array} 기본 실습 과제 배열
   */
  function createDefaultWorksheets(store) {
    return [
      {
        id: store.generateId('ws'),
        order: 1,
        title: '실습 1. 학부모 안내 가정통신문 초안 작성',
        tool: '챗GPT / 제미나이',
        duration: 15,
        objective: '행사 안내, 준비물, 유의사항을 담은 공손하고 명확한 가정통신문 초안을 5분 안에 완성합니다.',
        promptTemplate:
          '당신은 초등학교 교사입니다. 아래 조건에 맞춰 학부모님께 보낼 가정통신문 초안을 작성해 주세요.\n' +
          '- 행사명: 2학기 현장체험학습 안내\n' +
          '- 대상 및 일시: 5학년 전체, 10월 24일(금) 09:00~15:00\n' +
          '- 장소: 국립중앙박물관\n' +
          '- 포함 내용: 인사말, 일정 요약(표 형태), 준비물, 안전 유의사항, 회신서 양식\n' +
          '- 어조: 정중하고 따뜻하며 핵심이 한눈에 들어오게 작성',
        checklist: [
          { id: store.generateId('chk'), text: '생성형 AI(챗GPT 또는 제미나이)에 로그인하기', done: false },
          { id: store.generateId('chk'), text: '위 프롬프트를 복사해 붙여넣고 [행사명/일시]를 우리 반에 맞게 고쳐 실행하기', done: false },
          { id: store.generateId('chk'), text: '"분량을 A4 1페이지 이내로 줄여줘"라고 추가 요청해 다듬기', done: false },
          { id: store.generateId('chk'), text: '학교 실제 규정·날짜와 틀린 부분이 없는지 최종 검토하기', done: false }
        ]
      },
      {
        id: store.generateId('ws'),
        order: 2,
        title: '실습 2. 수업 활동지 아이디어 및 문항 구성',
        tool: '제미나이 / 챗GPT',
        duration: 15,
        objective: '단원 성취기준과 학생 수준에 맞춘 모둠 활동지 아이디어와 단계별 질문을 설계합니다.',
        promptTemplate:
          '당신은 수업 설계 전문가입니다. 아래 수업에 활용할 수 있는 40분 차시 수업 활동지 구성을 제안해 주세요.\n' +
          '- 학교급/학년: 중학교 2학년 (또는 담당 학년으로 수정)\n' +
          '- 교과/단원: 사회 / 인권과 헌법\n' +
          '- 학생 수준: 기초 이해가 필요한 학생과 심화 학생이 섞여 있음\n' +
          '- 요청 사항: 도입 질문 2개, 모둠 토의 주제 1개, 수준별 선택 과제(기본/심화) 각 1개, 자기평가 체크리스트 3항목',
        checklist: [
          { id: store.generateId('chk'), text: '프롬프트의 [학교급/학년]과 [교과/단원]을 내 담당 수업으로 바꾸기', done: false },
          { id: store.generateId('chk'), text: 'AI가 제안한 토의 주제 중 실제 수업에 쓸 만한 1가지 고르기', done: false },
          { id: store.generateId('chk'), text: '"학생들이 이해하기 쉬운 예시 사례를 2개만 더 추가해줘"라고 후속 질문하기', done: false },
          { id: store.generateId('chk'), text: '완성된 문항을 복사해 한글/워드 활동지 문서에 옮겨 보기', done: false }
        ]
      },
      {
        id: store.generateId('ws'),
        order: 3,
        title: '실습 3. 교직원 회의록 핵심 요약 및 후속 조치 정리',
        tool: '챗GPT / 클로드',
        duration: 15,
        objective: '길게 기록된 회의 메모에서 결정 사항, 담당자, 기한을 표로 깔끔하게 추출합니다.',
        promptTemplate:
          '아래는 교직원 회의 중 급하게 적은 메모입니다. 개인정보(실명 등)는 익명(교사A, 교사B 등)으로 유지한 채 다음 형식으로 정리해 주세요.\n' +
          '1) 회의 핵심 안건 3줄 요약\n' +
          '2) 결정된 사항 목록\n' +
          '3) 후속 조치 표 (열: 할 일 | 담당 | 기한 | 비고)\n\n' +
          '[여기에 회의 메모 붙여넣기: 10월 학예회 부스 운영 논의. 체육관은 3,4학년, 운동장은 5,6학년 사용하기로 함. 방송 장비 점검은 다음 주 수요일까지 교사A가 확인. 안내 가정통신문 초안은 금요일까지 교사B가 작성 예정.]',
        checklist: [
          { id: store.generateId('chk'), text: '실제 학생·학부모 개인정보(이름, 연락처 등)가 포함되지 않았는지 먼저 확인하기', done: false },
          { id: store.generateId('chk'), text: '프롬프트를 복사해 AI에 입력하고 표 형태의 요약 결과 확인하기', done: false },
          { id: store.generateId('chk'), text: '"공유용 메신저 공지문 3줄 버전도 만들어줘"라고 추가 요청해 보기', done: false },
          { id: store.generateId('chk'), text: '담당자와 기한이 원문과 일치하는지 최종 검수하기', done: false }
        ]
      }
    ];
  }

  /**
   * 개별 실습 과제 객체가 필요한 모든 필드를 안전하게 갖추도록 보정합니다.
   * 특히 duration(소요 시간, 숫자)과 checklist(배열)가 누락되지 않게 보장합니다.
   */
  function normalizeItem(raw, index, store) {
    var item = raw && typeof raw === 'object' ? raw : {};
    var checklist = Array.isArray(item.checklist) ? item.checklist : [];

    return {
      id: item.id || store.generateId('ws'),
      order: Number(item.order) || index + 1,
      title: String(item.title || '제목 없는 실습 과제'),
      tool: String(item.tool || '챗GPT'),
      duration: Math.max(1, Number(item.duration) || 15),
      objective: String(item.objective || ''),
      promptTemplate: String(item.promptTemplate || item.promptExample || ''),
      checklist: checklist.map(function (chk) {
        return {
          id: (chk && chk.id) || store.generateId('chk'),
          text: String((chk && chk.text) || ''),
          done: Boolean(chk && chk.done)
        };
      }).filter(function (chk) {
        return chk.text.trim() !== '';
      })
    };
  }

  /**
   * 저장소에서 실습 워크시트 목록을 가져옵니다.
   * 만약 초기 데이터가 비어 있다면 기본 실전 실습지 3개(총 45분)를 자동 저장합니다.
   */
  function loadOrInitWorksheets(store) {
    var rawList = store.getSection('worksheet');
    if (!Array.isArray(rawList) || rawList.length === 0) {
      if (userClearedAll) {
        return [];
      }
      var defaults = createDefaultWorksheets(store);
      store.setSection('worksheet', defaults);
      return defaults;
    }
    userClearedAll = false;
    return rawList.map(function (item, idx) {
      return normalizeItem(item, idx, store);
    });
  }

  /**
   * 실습 과제 목록을 order 순서대로 정렬하여 저장소에 즉시 반영합니다.
   */
  function saveWorksheets(store, list) {
    var normalized = list.map(function (item, idx) {
      var next = normalizeItem(item, idx, store);
      next.order = idx + 1;
      return next;
    });
    store.setSection('worksheet', normalized);
  }

  /**
   * 프롬프트 텍스트를 클립보드에 복사하고 토스트 알림을 띄웁니다.
   * 최신 브라우저(navigator.clipboard)를 우선 사용하고,
   * 로컬 파일(file://) 등 미지원 환경에서는 임시 textarea를 이용한 폴백을 실행합니다.
   */
  function copyPromptText(text, app) {
    if (!text) {
      app.showToast('복사할 프롬프트 내용이 없습니다.', 'warning');
      return;
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(function () {
        app.showToast('프롬프트가 클립보드에 복사되었습니다.', 'success');
      }).catch(function () {
        fallbackCopy(text, app);
      });
      return;
    }

    fallbackCopy(text, app);
  }

  /**
   * navigator.clipboard를 사용할 수 없을 때 사용하는 보조 복사 함수입니다.
   */
  function fallbackCopy(text, app) {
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
        app.showToast('프롬프트가 클립보드에 복사되었습니다.', 'success');
      } else {
        app.showToast('복사에 실패했습니다. 프롬프트를 직접 선택해 복사해 주세요.', 'error');
      }
    } catch (err) {
      app.showToast('복사 기능을 사용할 수 없는 환경입니다.', 'error');
    }
  }

  /**
   * 실습 과제 추가 및 수정에 사용하는 입력 폼 HTML을 생성합니다.
   */
  function renderEditForm(targetItem, app) {
    var isNew = !targetItem;
    var item = targetItem || {
      title: '',
      tool: '챗GPT / 제미나이',
      duration: 15,
      objective: '',
      promptTemplate: '',
      checklist: []
    };

    // 초보자도 쉽게 여러 체크리스트를 한 번에 입력/수정할 수 있도록 줄바꿈 텍스트로 변환합니다.
    var checklistLines = (item.checklist || []).map(function (c) {
      return c.text;
    }).join('\n');

    return (
      '<div class="card no-print" id="ws-editor-card">' +
        '<div class="card-header">' +
          '<h3 class="card-title">' + (isNew ? '새 실습 과제 추가' : '실습 과제 수정') + '</h3>' +
          '<button type="button" class="btn btn-secondary btn-sm" id="ws-btn-cancel-edit">닫기</button>' +
        '</div>' +
        '<form id="ws-editor-form">' +
          '<div class="grid-3">' +
            '<div class="form-group">' +
              '<label class="form-label" for="ws-input-title">실습 제목 *</label>' +
              '<input type="text" id="ws-input-title" class="input-text" required placeholder="예: 실습 4. 학급 행사 안내문 만들기" value="' + app.escapeHtml(item.title) + '" />' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label" for="ws-input-tool">활용 도구 *</label>' +
              '<input type="text" id="ws-input-tool" class="input-text" required placeholder="예: 챗GPT, 제미나이, 클로드" value="' + app.escapeHtml(item.tool) + '" />' +
            '</div>' +
            '<div class="form-group">' +
              '<label class="form-label" for="ws-input-duration">예상 소요 시간(분) *</label>' +
              '<input type="number" id="ws-input-duration" class="input-number" min="1" max="180" required value="' + app.escapeHtml(String(item.duration)) + '" />' +
            '</div>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label" for="ws-input-objective">실습 목표</label>' +
            '<input type="text" id="ws-input-objective" class="input-text" placeholder="교직원들이 이 실습을 통해 얻어갈 핵심 결과물을 적어주세요." value="' + app.escapeHtml(item.objective) + '" />' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label" for="ws-input-prompt">프롬프트 템플릿 *</label>' +
            '<textarea id="ws-input-prompt" class="input-textarea" rows="5" required placeholder="참여자가 복사해서 바로 붙여넣을 수 있는 프롬프트 예시를 작성하세요.">' + app.escapeHtml(item.promptTemplate) + '</textarea>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label" for="ws-input-checklist">단계별 실습 체크리스트 (한 줄에 한 항목씩 입력)</label>' +
            '<textarea id="ws-input-checklist" class="input-textarea" rows="4" placeholder="1단계: 도구 접속하기&#10;2단계: 프롬프트 입력하기&#10;3단계: 결과 검토하기">' + app.escapeHtml(checklistLines) + '</textarea>' +
          '</div>' +
          '<div class="page-actions" style="justify-content: flex-end;">' +
            '<button type="button" class="btn btn-secondary" id="ws-btn-cancel-edit-bottom">취소</button>' +
            '<button type="submit" class="btn btn-primary">' + (isNew ? '실습 과제 등록' : '수정 내용 저장') + '</button>' +
          '</div>' +
        '</form>' +
      '</div>'
    );
  }

  /**
   * 개별 실습 과제 카드 HTML을 생성합니다.
   */
  function renderWorksheetCard(item, index, app) {
    var totalChecks = item.checklist.length;
    var doneChecks = item.checklist.filter(function (c) { return c.done; }).length;

    var checklistHtml = '';
    if (totalChecks === 0) {
      checklistHtml = '<p style="font-size: 13px; color: var(--text-muted); margin: 6px 0;">등록된 체크리스트가 없습니다. 아래 입력창에서 단계를 추가해 보세요.</p>';
    } else {
      checklistHtml = '<ul class="ws-checklist">';
      item.checklist.forEach(function (chk) {
        checklistHtml +=
          '<li class="ws-check-item">' +
            '<label class="ws-check-label">' +
              '<input type="checkbox" class="ws-chk-toggle" data-ws-id="' + app.escapeHtml(item.id) + '" data-chk-id="' + app.escapeHtml(chk.id) + '"' + (chk.done ? ' checked' : '') + ' />' +
              '<span class="' + (chk.done ? 'ws-check-done' : '') + '">' + app.escapeHtml(chk.text) + '</span>' +
            '</label>' +
            '<button type="button" class="btn btn-secondary btn-sm no-print ws-btn-del-chk" data-ws-id="' + app.escapeHtml(item.id) + '" data-chk-id="' + app.escapeHtml(chk.id) + '" title="항목 삭제">삭제</button>' +
          '</li>';
      });
      checklistHtml += '</ul>';
    }

    return (
      '<div class="card ws-card" data-ws-card-id="' + app.escapeHtml(item.id) + '">' +
        '<div class="card-header">' +
          '<div>' +
            '<div class="ws-meta-badges" style="margin-bottom: 6px;">' +
              '<span class="badge badge-primary">과제 ' + (index + 1) + '</span>' +
              '<span class="badge">' + app.escapeHtml(item.tool) + '</span>' +
              '<span class="badge">' + app.escapeHtml(String(item.duration)) + '분</span>' +
              '<span class="badge no-print">체크 ' + doneChecks + '/' + totalChecks + '</span>' +
            '</div>' +
            '<h3 class="card-title" style="font-size: 16px;">' + app.escapeHtml(item.title) + '</h3>' +
          '</div>' +
          '<div class="page-actions no-print">' +
            '<button type="button" class="btn btn-secondary btn-sm ws-btn-edit" data-ws-id="' + app.escapeHtml(item.id) + '">수정</button>' +
            '<button type="button" class="btn btn-danger-outline btn-sm ws-btn-delete" data-ws-id="' + app.escapeHtml(item.id) + '">삭제</button>' +
          '</div>' +
        '</div>' +
        (item.objective
          ? '<div class="ws-objective"><strong>실습 목표:</strong> ' + app.escapeHtml(item.objective) + '</div>'
          : '') +
        '<div class="ws-prompt-box">' +
          '<div class="ws-prompt-header">' +
            '<span>프롬프트 템플릿 (그대로 복사해 사용해 보세요)</span>' +
            '<button type="button" class="btn btn-primary btn-sm no-print ws-btn-copy" data-ws-id="' + app.escapeHtml(item.id) + '">프롬프트 복사</button>' +
          '</div>' +
          '<pre class="ws-prompt-text">' + app.escapeHtml(item.promptTemplate) + '</pre>' +
        '</div>' +
        '<div>' +
          '<div style="font-size: 13px; font-weight: 700; margin-bottom: 8px; color: var(--text-primary);">단계별 실습 체크리스트</div>' +
          checklistHtml +
          '<div class="ws-quick-add no-print">' +
            '<input type="text" class="input-text ws-quick-input" data-ws-id="' + app.escapeHtml(item.id) + '" placeholder="새 체크리스트 단계를 입력하고 추가 버튼을 누르세요..." />' +
            '<button type="button" class="btn btn-secondary btn-sm ws-btn-add-chk" data-ws-id="' + app.escapeHtml(item.id) + '">항목 추가</button>' +
          '</div>' +
        '</div>' +
        '<div class="ws-print-memo">실습 메모 / 적용 아이디어:</div>' +
      '</div>'
    );
  }

  /**
   * 화면 전체를 렌더링하고 모든 버튼·입력창 이벤트를 연결합니다.
   *
   * @param {HTMLElement} container - 모듈이 그려질 DOM 영역
   * @param {Object} store - window.TrainingStore
   * @param {Object} app - window.TrainingApp
   */
  function render(container, store, app) {
    ensureModuleStyles();

    var worksheets = loadOrInitWorksheets(store);
    var breakdown = store.getAssignedBreakdown();
    var meta = store.getMeta();

    // 전체 체크리스트 진행률 계산
    var totalChecklistCount = 0;
    var doneChecklistCount = 0;
    var totalWorksheetMinutes = 0;

    worksheets.forEach(function (ws) {
      totalWorksheetMinutes += Number(ws.duration) || 0;
      ws.checklist.forEach(function (chk) {
        totalChecklistCount += 1;
        if (chk.done) doneChecklistCount += 1;
      });
    });

    // 현재 수정 중인 항목 찾기 (새 과제 추가 모드일 때는 null)
    var editingItem = null;
    if (editingId && editingId !== '__new__') {
      editingItem = worksheets.find(function (w) { return w.id === editingId; }) || null;
      if (!editingItem) {
        editingId = null;
      }
    }

    // 1. 페이지 헤더 영역
    var html =
      '<div class="page-header no-print">' +
        '<div>' +
          '<h2 class="page-title">실습 워크시트</h2>' +
          '<p class="page-desc">교직원들이 현장에서 바로 따라 하는 실습 과제, 프롬프트 템플릿, 단계별 체크리스트를 관리합니다.</p>' +
        '</div>' +
        '<div class="page-actions">' +
          '<button type="button" class="btn btn-primary" id="ws-btn-new">+ 새 실습 과제 추가</button>' +
          '<button type="button" class="btn btn-secondary" id="ws-btn-reset-defaults">기본 실습지 복원</button>' +
          '<button type="button" class="btn btn-secondary" id="ws-btn-print">워크시트 인쇄</button>' +
        '</div>' +
      '</div>';

    // 2. 요약 통계 영역 (화면 전용, 인쇄 시 숨김)
    html +=
      '<div class="grid-4 no-print" style="margin-bottom: 16px;">' +
        '<div class="stat-box">' +
          '<div class="stat-label">실습 과제 수</div>' +
          '<div class="stat-value">' + worksheets.length + '개</div>' +
          '<div class="stat-sub">현장 따라하기 카드</div>' +
        '</div>' +
        '<div class="stat-box">' +
          '<div class="stat-label">실습 총 소요 시간</div>' +
          '<div class="stat-value">' + totalWorksheetMinutes + '분</div>' +
          '<div class="stat-sub">과제별 duration 합계</div>' +
        '</div>' +
        '<div class="stat-box">' +
          '<div class="stat-label">체크리스트 완료율</div>' +
          '<div class="stat-value">' + doneChecklistCount + ' / ' + totalChecklistCount + '</div>' +
          '<div class="stat-sub">' + (totalChecklistCount > 0 ? Math.round((doneChecklistCount / totalChecklistCount) * 100) : 0) + '% 진행됨</div>' +
        '</div>' +
        '<div class="stat-box">' +
          '<div class="stat-label">연수 전체 시간 배정</div>' +
          '<div class="stat-value">' + breakdown.total + '분 / ' + (meta.targetMinutes || 60) + '분</div>' +
          '<div class="stat-sub">슬라이드 ' + breakdown.slides + '분 + 실습 ' + breakdown.worksheet + '분</div>' +
        '</div>' +
      '</div>';

    // 3. 추가/수정 폼 영역 (열려 있을 때만 표시)
    if (editingId !== null) {
      html += renderEditForm(editingItem, app);
    }

    // 4. 실습 과제 카드 목록 영역
    if (worksheets.length === 0) {
      html +=
        '<div class="empty-state">' +
          '<h3>등록된 실습 과제가 없습니다.</h3>' +
          '<p>새 실습 과제를 추가하거나 기본 실습지 3종을 불러올 수 있습니다.</p>' +
        '</div>';
    } else {
      worksheets.forEach(function (item, idx) {
        html += renderWorksheetCard(item, idx, app);
      });
    }

    container.innerHTML = html;

    // ------------------------------------------------------------------------
    // 이하 이벤트 연결 (DOM에 그려진 버튼과 입력창에 동작을 연결합니다)
    // ------------------------------------------------------------------------

    // 새 실습 과제 추가 버튼
    var btnNew = document.getElementById('ws-btn-new');
    if (btnNew) {
      btnNew.addEventListener('click', function () {
        editingId = '__new__';
        render(container, store, app);
      });
    }

    // 기본 실습지 복원 버튼
    var btnResetDefaults = document.getElementById('ws-btn-reset-defaults');
    if (btnResetDefaults) {
      btnResetDefaults.addEventListener('click', function () {
        app.showModal({
          title: '기본 실습지 복원',
          message: '현재 작성된 실습 과제를 모두 지우고, 교직원 연수용 기본 실습지 3개(총 45분)로 되돌리시겠습니까?',
          confirmText: '복원하기',
          cancelText: '취소',
          onConfirm: function () {
            editingId = null;
            userClearedAll = false;
            var defaults = createDefaultWorksheets(store);
            store.setSection('worksheet', defaults);
            app.showToast('기본 실습지 3종(45분)으로 복원되었습니다.', 'success');
            render(container, store, app);
          }
        });
      });
    }

    // 워크시트 인쇄 버튼
    var btnPrint = document.getElementById('ws-btn-print');
    if (btnPrint) {
      btnPrint.addEventListener('click', function () {
        global.print();
      });
    }

    // 추가/수정 폼 닫기/취소 버튼 및 저장 처리
    var btnCancelTop = document.getElementById('ws-btn-cancel-edit');
    var btnCancelBottom = document.getElementById('ws-btn-cancel-edit-bottom');
    [btnCancelTop, btnCancelBottom].forEach(function (btn) {
      if (btn) {
        btn.addEventListener('click', function () {
          editingId = null;
          render(container, store, app);
        });
      }
    });

    var editorForm = document.getElementById('ws-editor-form');
    if (editorForm) {
      editorForm.addEventListener('submit', function (e) {
        e.preventDefault();

        var titleVal = document.getElementById('ws-input-title').value.trim();
        var toolVal = document.getElementById('ws-input-tool').value.trim();
        var durationVal = Math.max(1, parseInt(document.getElementById('ws-input-duration').value, 10) || 15);
        var objectiveVal = document.getElementById('ws-input-objective').value.trim();
        var promptVal = document.getElementById('ws-input-prompt').value.trim();
        var checklistRaw = document.getElementById('ws-input-checklist').value;

        if (!titleVal || !toolVal || !promptVal) {
          app.showToast('실습 제목, 활용 도구, 프롬프트 템플릿은 필수 입력 항목입니다.', 'warning');
          return;
        }

        // 줄바꿈으로 입력된 체크리스트를 객체 배열로 변환 (기존 완료 상태는 텍스트 기준으로 보존)
        var existingMap = {};
        if (editingItem) {
          editingItem.checklist.forEach(function (c) {
            existingMap[c.text] = c;
          });
        }

        var parsedChecklist = checklistRaw.split(/\r?\n/).map(function (line) {
          return line.trim();
        }).filter(function (line) {
          return line.length > 0;
        }).map(function (line) {
          if (existingMap[line]) {
            return existingMap[line];
          }
          return {
            id: store.generateId('chk'),
            text: line,
            done: false
          };
        });

        var nextList = worksheets.slice();
        if (editingId === '__new__') {
          nextList.push({
            id: store.generateId('ws'),
            order: nextList.length + 1,
            title: titleVal,
            tool: toolVal,
            duration: durationVal,
            objective: objectiveVal,
            promptTemplate: promptVal,
            checklist: parsedChecklist
          });
          app.showToast('새 실습 과제가 추가되었습니다.', 'success');
        } else {
          nextList = nextList.map(function (w) {
            if (w.id !== editingId) return w;
            return {
              id: w.id,
              order: w.order,
              title: titleVal,
              tool: toolVal,
              duration: durationVal,
              objective: objectiveVal,
              promptTemplate: promptVal,
              checklist: parsedChecklist
            };
          });
          app.showToast('실습 과제가 수정되었습니다.', 'success');
        }

        editingId = null;
        saveWorksheets(store, nextList);
        render(container, store, app);
      });
    }

    // 프롬프트 원클릭 복사 버튼들
    container.querySelectorAll('.ws-btn-copy').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var wsId = btn.getAttribute('data-ws-id');
        var found = worksheets.find(function (w) { return w.id === wsId; });
        if (found) {
          copyPromptText(found.promptTemplate, app);
        }
      });
    });

    // 실습 과제 수정 버튼들
    container.querySelectorAll('.ws-btn-edit').forEach(function (btn) {
      btn.addEventListener('click', function () {
        editingId = btn.getAttribute('data-ws-id');
        render(container, store, app);
        var editorEl = document.getElementById('ws-editor-card');
        if (editorEl && typeof editorEl.scrollIntoView === 'function') {
          editorEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });

    // 실습 과제 삭제 버튼들 (app.showModal 확인 후 삭제)
    container.querySelectorAll('.ws-btn-delete').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var wsId = btn.getAttribute('data-ws-id');
        var found = worksheets.find(function (w) { return w.id === wsId; });
        if (!found) return;

        app.showModal({
          title: '실습 과제 삭제 확인',
          message: '"' + found.title + '" 과제를 삭제하시겠습니까?\n삭제된 과제는 복구할 수 없습니다.',
          confirmText: '삭제',
          cancelText: '취소',
          onConfirm: function () {
            if (editingId === wsId) {
              editingId = null;
            }
            var filtered = worksheets.filter(function (w) { return w.id !== wsId; });
            // 모두 삭제한 경우 빈 상태가 유지되도록 플래그 설정 후 저장
            userClearedAll = filtered.length === 0;
            store.setSection('worksheet', filtered);
            app.showToast('실습 과제가 삭제되었습니다.', 'info');
            render(container, store, app);
          }
        });
      });
    });

    // 체크리스트 항목 완료 토글
    container.querySelectorAll('.ws-chk-toggle').forEach(function (checkbox) {
      checkbox.addEventListener('change', function () {
        var wsId = checkbox.getAttribute('data-ws-id');
        var chkId = checkbox.getAttribute('data-chk-id');
        var nextList = worksheets.map(function (w) {
          if (w.id !== wsId) return w;
          return Object.assign({}, w, {
            checklist: w.checklist.map(function (c) {
              if (c.id !== chkId) return c;
              return Object.assign({}, c, { done: checkbox.checked });
            })
          });
        });
        saveWorksheets(store, nextList);
        render(container, store, app);
      });
    });

    // 체크리스트 개별 항목 삭제
    container.querySelectorAll('.ws-btn-del-chk').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var wsId = btn.getAttribute('data-ws-id');
        var chkId = btn.getAttribute('data-chk-id');
        var nextList = worksheets.map(function (w) {
          if (w.id !== wsId) return w;
          return Object.assign({}, w, {
            checklist: w.checklist.filter(function (c) { return c.id !== chkId; })
          });
        });
        saveWorksheets(store, nextList);
        app.showToast('체크리스트 항목을 삭제했습니다.', 'info');
        render(container, store, app);
      });
    });

    // 체크리스트 새 항목 빠르게 추가 (버튼 클릭 및 Enter 키 지원)
    function handleAddChecklistItem(wsId) {
      var input = container.querySelector('.ws-quick-input[data-ws-id="' + wsId + '"]');
      if (!input) return;
      var text = input.value.trim();
      if (!text) {
        app.showToast('추가할 체크리스트 내용을 입력해 주세요.', 'warning');
        return;
      }

      var nextList = worksheets.map(function (w) {
        if (w.id !== wsId) return w;
        var nextChecklist = w.checklist.concat([{
          id: store.generateId('chk'),
          text: text,
          done: false
        }]);
        return Object.assign({}, w, { checklist: nextChecklist });
      });

      saveWorksheets(store, nextList);
      app.showToast('체크리스트 항목이 추가되었습니다.', 'success');
      render(container, store, app);
    }

    container.querySelectorAll('.ws-btn-add-chk').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handleAddChecklistItem(btn.getAttribute('data-ws-id'));
      });
    });

    container.querySelectorAll('.ws-quick-input').forEach(function (input) {
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleAddChecklistItem(input.getAttribute('data-ws-id'));
        }
      });
    });
  }

  // TrainingApp에 'worksheet' 모듈 등록
  // initDefaults를 함께 등록해 첫 화면(overview) 로드 시에도 실습 기본 45분이 바로 합산됩니다.
  if (global.TrainingApp && typeof global.TrainingApp.registerModule === 'function') {
    global.TrainingApp.registerModule({
      id: 'worksheet',
      title: '실습 워크시트',
      initDefaults: loadOrInitWorksheets,
      render: render
    });
  }
})(window);
