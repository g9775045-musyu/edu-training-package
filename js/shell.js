/**
 * ============================================================================
 * js/shell.js - 공통 셸 UI, 모달/토스트, 상단 상태바 및 overview 탭 렌더링
 * ============================================================================
 * 이 파일은 모든 탭에서 공통으로 보이는 껍데기(상단 상태바, 모달, 토스트)와
 * 첫 번째 탭인 'overview(연수 개요 & 타임테이블)' 화면을 담당합니다.
 *
 * 전역 객체: window.TrainingShell
 */
(function (global) {
  'use strict';

  /**
   * HTML 특수문자를 안전한 문자열로 변환(이스케이프)합니다.
   * 사용자가 입력한 텍스트가 HTML 태그로 오인되어 화면이 깨지거나 보안 문제가 생기는 것을 막아줍니다.
   */
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * 공통 확인/알림 모달을 화면에 띄웁니다.
   * @param {Object} options - { title, message, confirmText, cancelText, onConfirm, onCancel }
   */
  function showModal(options) {
    var opts = options || {};
    var backdrop = document.getElementById('common-modal-backdrop');
    var titleEl = document.getElementById('common-modal-title');
    var msgEl = document.getElementById('common-modal-message');
    var confirmBtn = document.getElementById('common-modal-confirm');
    var cancelBtn = document.getElementById('common-modal-cancel');

    if (!backdrop || !titleEl || !msgEl || !confirmBtn || !cancelBtn) return;

    titleEl.textContent = opts.title || '알림';
    msgEl.textContent = opts.message || '';
    confirmBtn.textContent = opts.confirmText || '확인';
    cancelBtn.textContent = opts.cancelText || '취소';

    // cancelText가 명시적으로 null/false이면 취소 버튼을 숨겨 단순 알림창으로도 활용 가능
    if (opts.cancelText === null || opts.cancelText === false) {
      cancelBtn.classList.add('hidden');
    } else {
      cancelBtn.classList.remove('hidden');
    }

    function close() {
      backdrop.classList.add('hidden');
      confirmBtn.onclick = null;
      cancelBtn.onclick = null;
      backdrop.onclick = null;
    }

    confirmBtn.onclick = function () {
      close();
      if (typeof opts.onConfirm === 'function') {
        opts.onConfirm();
      }
    };

    cancelBtn.onclick = function () {
      close();
      if (typeof opts.onCancel === 'function') {
        opts.onCancel();
      }
    };

    // 모달 바깥 어두운 배경을 클릭하면 닫히도록 처리
    backdrop.onclick = function (e) {
      if (e.target === backdrop) {
        close();
        if (typeof opts.onCancel === 'function') {
          opts.onCancel();
        }
      }
    };

    backdrop.classList.remove('hidden');
  }

  /**
   * 화면 우측 하단에 짧은 안내 메시지(토스트)를 잠깐 띄웠다가 사라지게 합니다.
   * @param {string} message - 표시할 메시지
   * @param {string} type - 'info' | 'success' | 'warning' | 'error'
   */
  function showToast(message, type) {
    var container = document.getElementById('toast-container');
    if (!container) return;

    var toast = document.createElement('div');
    var toastType = type || 'info';
    toast.className = 'toast-item toast-' + toastType;
    toast.textContent = message;

    container.appendChild(toast);

    // 2.6초 후 자동으로 제거
    setTimeout(function () {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 2600);
  }

  /**
   * 상단 상태바(연수 주제, 수준, 목표 시간 버튼, 배정 시간 배지)와
   * 인쇄용 헤더를 현재 store 상태에 맞게 최신화합니다.
   */
  function syncTopbar(store) {
    var meta = store.getMeta();
    var assigned = store.getTotalAssignedMinutes();
    var target = Number(meta.targetMinutes) || 60;
    var diff = assigned - target;

    // 1. 연수 주제 입력창 (사용자가 타이핑 중일 때는 커서가 튀지 않도록 값이 다를 때만 반영)
    var topicInput = document.getElementById('header-topic-input');
    if (topicInput && topicInput.value !== meta.topic) {
      topicInput.value = meta.topic || '';
    }

    // 2. 대상 그룹 및 수준 셀렉트
    var audienceSelect = document.getElementById('header-audience-select');
    if (audienceSelect && audienceSelect.value !== (meta.audience || '교직원')) {
      audienceSelect.value = meta.audience || '교직원';
    }

    var levelSelect = document.getElementById('header-level-select');
    if (levelSelect && levelSelect.value !== meta.level) {
      levelSelect.value = meta.level || '입문';
    }

    // 3. 목표 시간 버튼 그룹 활성화 표시
    var segButtons = document.querySelectorAll('#header-duration-group .seg-btn');
    segButtons.forEach(function (btn) {
      var mins = Number(btn.getAttribute('data-minutes'));
      if (mins === target) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    // 4. 실제 배정 시간 vs 목표 시간 배지 업데이트
    var badge = document.getElementById('header-time-badge');
    var badgeText = document.getElementById('header-time-text');
    var badgeState = document.getElementById('header-time-state');

    if (badge && badgeText && badgeState) {
      badgeText.textContent = '배정 ' + assigned + '분 / 목표 ' + target + '분';
      badge.classList.remove('badge-match', 'badge-over', 'badge-under');

      if (diff === 0) {
        badge.classList.add('badge-match');
        badgeState.textContent = '시간 일치';
      } else if (diff > 0) {
        badge.classList.add('badge-over');
        badgeState.textContent = '+' + diff + '분 초과';
      } else {
        badge.classList.add('badge-under');
        badgeState.textContent = Math.abs(diff) + '분 부족';
      }
    }

    // 5. 인쇄 전용 헤더 최신화
    var printTitle = document.getElementById('print-topic-title');
    var printMeta = document.getElementById('print-meta-summary');
    if (printTitle) {
      printTitle.textContent = meta.topic || '교직원 연수 패키지';
    }
    if (printMeta) {
      printMeta.textContent =
        '대상: ' + (meta.audience || '교직원') +
        ' (' + (meta.level || '입문') + ')' +
        ' | 목표 시간: ' + target + '분' +
        ' | 슬라이드+실습 배정 시간: ' + assigned + '분';
    }

    // 6. 좌측 사이드바의 실습 워크시트 메뉴에 타임테이블 구성 상태 반영
    var wsNavLabel = document.querySelector('#sidebar-nav .nav-item[data-tab="worksheet"] .nav-label');
    if (wsNavLabel && typeof store.getTimetableBreakdown === 'function') {
      var tb = store.getTimetableBreakdown();
      wsNavLabel.textContent = tb.hasPractice ? '실습 워크시트' : '실습 워크시트 (미포함)';
    }

    // 7. 좌측 하단 저장 시각 표시 업데이트
    updateSaveIndicator();
  }

  /**
   * 좌측 하단의 자동 저장 상태 표시줄에 마지막 저장 시각을 표시합니다.
   */
  function updateSaveIndicator() {
    var saveTextEl = document.querySelector('#save-indicator .save-text');
    if (!saveTextEl) return;
    var now = new Date();
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    saveTextEl.textContent = '저장됨 · ' + pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());
  }

  /**
   * 상단 상태바의 버튼·입력 요소에 이벤트 리스너를 연결합니다.
   * 앱 시작 시 한 번만 호출됩니다.
   */
  function bindTopbarEvents(store, app) {
    // 연수 주제 입력 시 즉시 저장
    var topicInput = document.getElementById('header-topic-input');
    if (topicInput) {
      topicInput.addEventListener('input', function (e) {
        store.updateMeta({ topic: e.target.value });
      });
    }

    // 대상 그룹(교직원/학생/학부모) 변경 시 즉시 저장 및 현재 탭 반영
    var audienceSelect = document.getElementById('header-audience-select');
    if (audienceSelect) {
      audienceSelect.addEventListener('change', function (e) {
        store.updateMeta({ audience: e.target.value });
        app.renderCurrentTab();
        showToast('대상 그룹이 "' + e.target.value + '"(으)로 변경되었습니다.', 'info');
      });
    }

    // 대상 수준 변경 시 즉시 저장, 현재 탭 UI 반영 및 안내 토스트
    var levelSelect = document.getElementById('header-level-select');
    if (levelSelect) {
      levelSelect.addEventListener('change', function (e) {
        store.updateMeta({ level: e.target.value });
        app.renderCurrentTab();
        showToast('대상 수준이 "' + e.target.value + '"(으)로 변경되었습니다.', 'info');
      });
    }

    // 목표 강의 시간(30/60/90/120분) 전환 버튼: 타임테이블 표준 배분도 함께 갱신하고 현재 탭 재렌더링
    var durationGroup = document.getElementById('header-duration-group');
    if (durationGroup) {
      durationGroup.addEventListener('click', function (e) {
        var btn = e.target.closest('.seg-btn');
        if (!btn) return;
        var nextMinutes = Number(btn.getAttribute('data-minutes'));
        if (!nextMinutes) return;

        store.applyRecommendedTimetable(nextMinutes);
        app.renderCurrentTab();
        showToast('목표 강의 시간이 ' + nextMinutes + '분으로 변경되어 타임테이블에 반영되었습니다.', 'info');
      });
    }

    // 주제 맞춤 생성 모달 열기 버튼
    var genBtn = document.getElementById('btn-open-generator');
    if (genBtn) {
      genBtn.addEventListener('click', function () {
        if (global.TrainingGenerator && typeof global.TrainingGenerator.openModal === 'function') {
          global.TrainingGenerator.openModal();
        } else {
          showToast('맞춤 생성 모듈을 불러오는 중입니다.', 'warning');
        }
      });
    }

    // 수동 저장·적용 확인 버튼
    var saveAllBtn = document.getElementById('btn-save-all');
    if (saveAllBtn) {
      saveAllBtn.addEventListener('click', function () {
        store.save();
        syncTopbar(store);
        app.renderCurrentTab();
        showToast('모든 변경 내용이 안전하게 저장·적용되었습니다.', 'success');
      });
    }

    // store 변경 시마다 좌측 하단 저장 시각 실시간 갱신
    if (typeof store.subscribe === 'function') {
      store.subscribe(function () {
        updateSaveIndicator();
      });
    }

    // 전체 인쇄 버튼
    var printBtn = document.getElementById('btn-print-all');
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        syncTopbar(store);
        global.print();
      });
    }

    // 데이터 초기화 버튼 (실수 방지를 위해 공통 확인 모달 띄우기)
    var resetBtn = document.getElementById('btn-reset-all');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        showModal({
          title: '전체 데이터 초기화',
          message: '작성 중인 연수 개요, 슬라이드, 스크립트, 워크시트, 설문지 데이터가 모두 초기 상태로 돌아갑니다.\n계속하시겠습니까?',
          confirmText: '초기화 실행',
          cancelText: '취소',
          onConfirm: function () {
            store.reset();
            app.renderCurrentTab();
            showToast('모든 데이터가 초기화되었습니다.', 'warning');
          }
        });
      });
    }
  }

  /**
   * 1번 탭: 'overview (연수 개요 & 타임테이블)' 화면을 직접 렌더링합니다.
   * @param {HTMLElement} container - #module-container 요소
   * @param {Object} store - window.TrainingStore
   * @param {Object} app - window.TrainingApp
   */
  function renderOverview(container, store, app) {
    var state = store.getState();
    var meta = state.meta;
    var breakdown = store.getAssignedBreakdown();
    var timetableTotal = store.getTimetableMinutes();
    var target = Number(meta.targetMinutes) || 60;
    var timetableDiff = timetableTotal - target;

    var diffLabel = timetableDiff === 0
      ? '목표 시간과 일치합니다'
      : (timetableDiff > 0 ? '+' + timetableDiff + '분 초과' : Math.abs(timetableDiff) + '분 부족');

    var rowsHtml = (meta.timetable || []).map(function (row, idx) {
      var phases = ['도입', '이론', '실습', '마무리'];
      var optionsHtml = phases.map(function (p) {
        var selected = row.phase === p ? ' selected' : '';
        return '<option value="' + p + '"' + selected + '>' + p + '</option>';
      }).join('');

      return (
        '<tr data-row-index="' + idx + '">' +
          '<td style="width: 110px;">' +
            '<select class="input-select tt-field" data-field="phase">' + optionsHtml + '</select>' +
          '</td>' +
          '<td>' +
            '<input type="text" class="input-text tt-field" data-field="title" value="' + escapeHtml(row.title) + '" placeholder="세부 활동 내용" />' +
          '</td>' +
          '<td style="width: 95px;">' +
            '<input type="number" min="0" max="300" class="input-number tt-field" data-field="minutes" value="' + (Number(row.minutes) || 0) + '" />' +
          '</td>' +
          '<td style="width: 120px;">' +
            '<input type="text" class="input-text tt-field" data-field="owner" value="' + escapeHtml(row.owner) + '" placeholder="담당자" />' +
          '</td>' +
          '<td>' +
            '<input type="text" class="input-text tt-field" data-field="notes" value="' + escapeHtml(row.notes) + '" placeholder="진행 메모 및 준비물" />' +
          '</td>' +
          '<td style="width: 72px; text-align: center;" class="no-print">' +
            '<button type="button" class="btn btn-sm btn-danger-outline tt-delete-btn" data-index="' + idx + '">삭제</button>' +
          '</td>' +
        '</tr>'
      );
    }).join('');

    container.innerHTML =
      '<div class="page-header">' +
        '<div>' +
          '<h2 class="page-title">연수 개요 &amp; 타임테이블</h2>' +
          '<p class="page-desc">연수의 기본 정보와 도입·이론·실습·마무리 시간 배분을 한눈에 설계합니다.</p>' +
        '</div>' +
        '<div class="page-actions no-print">' +
          '<button type="button" class="btn btn-secondary" id="btn-apply-lecture-preset" title="도입과 이론만으로 타임테이블을 구성하고 슬라이드 시간을 100%로 정리합니다">' +
            '도입·이론형(실습 없음)' +
          '</button>' +
          '<button type="button" class="btn btn-secondary" id="btn-apply-preset">' +
            target + '분 표준형(실습 포함)' +
          '</button>' +
          '<button type="button" class="btn btn-secondary" id="btn-sync-modules-time" title="현재 타임테이블의 이론/실습 시간에 맞춰 슬라이드·워크시트 분량을 정리합니다">' +
            '소요시간 자동 정리' +
          '</button>' +
          '<button type="button" class="btn btn-primary" id="btn-add-tt-row">' +
            '+ 일정 행 추가' +
          '</button>' +
        '</div>' +
      '</div>' +

      '<!-- 상단 4칸 요약 지표 -->' +
      '<div class="grid-4" style="margin-bottom: 16px;">' +
        '<div class="stat-box">' +
          '<div class="stat-label">목표 강의 시간</div>' +
          '<div class="stat-value">' + target + '분</div>' +
          '<div class="stat-sub">대상: ' + escapeHtml(meta.audience || '교직원') + ' (' + escapeHtml(meta.level) + ')</div>' +
        '</div>' +
        '<div class="stat-box">' +
          '<div class="stat-label">슬라이드 + 실습 배정</div>' +
          '<div class="stat-value">' + breakdown.total + '분</div>' +
          '<div class="stat-sub">슬라이드 ' + breakdown.slides + '분 + 워크시트 ' + breakdown.worksheet + '분</div>' +
        '</div>' +
        '<div class="stat-box">' +
          '<div class="stat-label">타임테이블 합계</div>' +
          '<div class="stat-value">' + timetableTotal + '분</div>' +
          '<div class="stat-sub">' + diffLabel + '</div>' +
        '</div>' +
        '<div class="stat-box">' +
          '<div class="stat-label">모듈 작성 항목 수</div>' +
          '<div class="stat-value">' +
            (state.slides.length + state.script.sections.length + state.worksheet.length + state.survey.length) + '개' +
          '</div>' +
          '<div class="stat-sub">슬라이드 ' + state.slides.length + ' · 스크립트 ' + state.script.sections.length + ' · 실습 ' + state.worksheet.length + ' · 설문 ' + state.survey.length + '</div>' +
        '</div>' +
      '</div>' +

      '<!-- 타임테이블 편집 카드 -->' +
      '<section class="card">' +
        '<div class="card-header">' +
          '<h3 class="card-title">연수 타임테이블 (도입 · 이론 · 실습 · 마무리)</h3>' +
          '<span class="badge badge-primary">총 ' + timetableTotal + '분 / 목표 ' + target + '분</span>' +
        '</div>' +
        '<div class="table-wrap">' +
          '<table class="data-table" id="timetable-table">' +
            '<thead>' +
              '<tr>' +
                '<th>구분</th>' +
                '<th>세부 내용</th>' +
                '<th>소요(분)</th>' +
                '<th>담당</th>' +
                '<th>비고 / 준비사항</th>' +
                '<th class="no-print" style="text-align: center;">관리</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody>' +
              (rowsHtml || '<tr><td colspan="6" style="text-align:center; color: var(--text-muted); padding: 24px;">등록된 일정이 없습니다. "+ 일정 행 추가" 버튼을 눌러 추가해 주세요.</td></tr>') +
            '</tbody>' +
          '</table>' +
        '</div>' +
      '</section>' +

      '<!-- 하위 모듈 빠른 이동 안내 -->' +
      '<section class="card no-print">' +
        '<div class="card-header">' +
          '<h3 class="card-title">연수 패키지 구성 모듈 바로가기</h3>' +
          '<span class="badge ' + (store.getTimetableBreakdown().hasPractice ? 'badge-primary' : '') + '">' +
            (store.getTimetableBreakdown().hasPractice ? '표준형 (이론 + 실습 구성)' : '도입·이론형 (실습 미포함)') +
          '</span>' +
        '</div>' +
        '<div class="grid-4">' +
          '<button type="button" class="btn btn-secondary quick-nav-btn" data-go="slides">02. 슬라이드 구성안 (' + state.slides.length + '장 · ' + breakdown.slides + '분)</button>' +
          '<button type="button" class="btn btn-secondary quick-nav-btn" data-go="script">03. 발표자 스크립트 (' + state.script.sections.length + '구간)</button>' +
          '<button type="button" class="btn btn-secondary quick-nav-btn" data-go="worksheet"' +
            (!store.getTimetableBreakdown().hasPractice ? ' style="opacity:0.65;"' : '') + '>' +
            (store.getTimetableBreakdown().hasPractice
              ? '04. 실습 워크시트 (' + state.worksheet.length + '개 · ' + breakdown.worksheet + '분)'
              : '04. 실습 워크시트 (미포함 · 0분)') +
          '</button>' +
          '<button type="button" class="btn btn-secondary quick-nav-btn" data-go="survey">05. 사후 설문지 (' + state.survey.length + '문항)</button>' +
        '</div>' +
      '</section>';

    // --- overview 내부 이벤트 연결 ---

    // 도입·이론형(실습 없음) 적용 버튼: 타임테이블과 4개 모듈 구성을 모두 도입·이론형으로 즉시 재구성
    var lecturePresetBtn = document.getElementById('btn-apply-lecture-preset');
    if (lecturePresetBtn) {
      lecturePresetBtn.addEventListener('click', function () {
        var curMeta = store.getMeta();
        store.applyLectureOnlyTimetable(target);
        if (global.TrainingGenerator && typeof global.TrainingGenerator.generateBySmartTemplate === 'function') {
          global.TrainingGenerator.generateBySmartTemplate(store, curMeta.topic, curMeta.audience, curMeta.level, target);
        } else {
          store.syncModulesWithTimetable();
        }
        syncTopbar(store);
        renderOverview(container, store, app);
        showToast(target + '분 도입·이론형으로 타임테이블과 전체 모듈(슬라이드 100%, 실습 미포함)을 재구성했습니다.', 'success');
      });
    }

    // 표준 배분(실습 포함) 적용 버튼: 타임테이블과 4개 모듈 구성을 모두 표준형으로 즉시 재구성
    var presetBtn = document.getElementById('btn-apply-preset');
    if (presetBtn) {
      presetBtn.addEventListener('click', function () {
        var curMeta = store.getMeta();
        store.applyRecommendedTimetable(target);
        if (global.TrainingGenerator && typeof global.TrainingGenerator.generateBySmartTemplate === 'function') {
          global.TrainingGenerator.generateBySmartTemplate(store, curMeta.topic, curMeta.audience, curMeta.level, target);
        } else {
          store.syncModulesWithTimetable();
        }
        syncTopbar(store);
        renderOverview(container, store, app);
        showToast(target + '분 표준형(이론 + 실습)으로 타임테이블과 전체 모듈을 재구성했습니다.', 'success');
      });
    }

    // 현재 타임테이블 구성에 맞춰 슬라이드·워크시트 소요시간 및 모듈 구성 자동 정리 버튼
    var syncTimeBtn = document.getElementById('btn-sync-modules-time');
    if (syncTimeBtn) {
      syncTimeBtn.addEventListener('click', function () {
        var curMeta = store.getMeta();
        var tb = store.getTimetableBreakdown();
        var hadNoWorksheet = (store.getSection('worksheet') || []).length === 0;
        var hasPracticeSlide = (store.getSection('slides') || []).some(function (s) { return s.phase === '실습 안내'; });

        // 실습 유무가 바뀐 경우 모듈 내용까지 맞춰 재구성하고, 같은 유형 내에서는 소요시간만 비례 정리
        if ((!tb.hasPractice && (hasPracticeSlide || !hadNoWorksheet)) || (tb.hasPractice && hadNoWorksheet)) {
          if (global.TrainingGenerator && typeof global.TrainingGenerator.generateBySmartTemplate === 'function') {
            global.TrainingGenerator.generateBySmartTemplate(store, curMeta.topic, curMeta.audience, curMeta.level, tb.totalMinutes || target);
          } else {
            store.syncModulesWithTimetable();
          }
        } else {
          store.syncModulesWithTimetable();
        }

        syncTopbar(store);
        renderOverview(container, store, app);
        if (!tb.hasPractice) {
          showToast('실습이 없으므로 슬라이드 ' + tb.lectureMinutes + '분(100%) 및 강연형 모듈로 정리했습니다.', 'success');
        } else {
          showToast('타임테이블 기준(이론/도입 ' + tb.lectureMinutes + '분, 실습 ' + tb.practiceMinutes + '분)으로 정리했습니다.', 'success');
        }
      });
    }

    // 일정 행 추가 버튼
    var addRowBtn = document.getElementById('btn-add-tt-row');
    if (addRowBtn) {
      addRowBtn.addEventListener('click', function () {
        var nextList = (store.getMeta().timetable || []).slice();
        nextList.push({
          id: store.generateId('tt'),
          phase: '이론',
          title: '새 연수 활동',
          minutes: 10,
          owner: '강사',
          notes: ''
        });
        store.updateMeta({ timetable: nextList });
        renderOverview(container, store, app);
      });
    }

    // 테이블 내 입력값 변경 시 즉시 store에 반영
    var table = document.getElementById('timetable-table');
    if (table) {
      table.addEventListener('input', function (e) {
        var fieldEl = e.target.closest('.tt-field');
        if (!fieldEl) return;
        var rowEl = fieldEl.closest('tr');
        var idx = Number(rowEl.getAttribute('data-row-index'));
        var field = fieldEl.getAttribute('data-field');
        var list = (store.getMeta().timetable || []).slice();
        if (!list[idx]) return;

        list[idx] = Object.assign({}, list[idx]);
        list[idx][field] = field === 'minutes' ? (Number(fieldEl.value) || 0) : fieldEl.value;
        store.updateMeta({ timetable: list });

        // 소요 시간 숫자가 바뀌면 전체 재렌더 대신 상단 요약만 가볍게 업데이트하거나 포커스 유지
        if (field === 'minutes') {
          var newTotal = store.getTimetableMinutes();
          var badgeEl = container.querySelector('.card-header .badge-primary');
          if (badgeEl) {
            badgeEl.textContent = '총 ' + newTotal + '분 / 목표 ' + target + '분';
          }
        }
      });

      // 행 삭제 버튼
      table.addEventListener('click', function (e) {
        var delBtn = e.target.closest('.tt-delete-btn');
        if (!delBtn) return;
        var idx = Number(delBtn.getAttribute('data-index'));
        var list = (store.getMeta().timetable || []).slice();
        list.splice(idx, 1);
        store.updateMeta({ timetable: list });
        renderOverview(container, store, app);
        showToast('타임테이블 행이 삭제되었습니다.', 'info');
      });
    }

    // 빠른 이동 버튼
    container.querySelectorAll('.quick-nav-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var targetTab = btn.getAttribute('data-go');
        if (targetTab && app && typeof app.navigate === 'function') {
          app.navigate(targetTab);
        }
      });
    });
  }

  // 전역 객체로 공개
  global.TrainingShell = {
    escapeHtml: escapeHtml,
    showModal: showModal,
    showToast: showToast,
    syncTopbar: syncTopbar,
    bindTopbarEvents: bindTopbarEvents,
    renderOverview: renderOverview
  };
})(window);
