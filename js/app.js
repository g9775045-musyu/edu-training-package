/**
 * ============================================================================
 * js/app.js - 애플리케이션 진입점, 탭 라우팅 및 모듈 등록 관리자
 * ============================================================================
 * 이 파일은 공통 셸(shell.js)과 데이터 저장소(store.js), 그리고
 * 4명의 병렬 워커가 제작할 개별 모듈(slides, script, worksheet, survey)을
 * 하나로 연결하는 중앙 허브 역할을 합니다.
 *
 * 전역 객체: window.TrainingApp
 */
(function (global) {
  'use strict';

  var Store = global.TrainingStore;
  var Shell = global.TrainingShell;

  // 등록된 모듈을 id별로 보관하는 저장소
  var modules = {};
  // 현재 화면에 열려 있는 탭 id (기본값: 'overview')
  var currentTab = 'overview';

  // 탭 id와 사람이 읽을 수 있는 기본 이름 매핑 (미등록 안내 메시지용)
  var TAB_LABELS = {
    overview: '연수 개요 & 타임테이블',
    slides: '슬라이드 구성안',
    script: '발표자 스크립트',
    worksheet: '실습 워크시트',
    survey: '사후 설문지'
  };

  /**
   * 4개 모듈 워커가 호출하는 등록 API입니다.
   * 사용 예시:
   *   window.TrainingApp.registerModule({
   *     id: 'slides',
   *     title: '슬라이드 구성안',
   *     render: function (container, store, app) { ... }
   *   });
   */
  function registerModule(moduleDef) {
    if (!moduleDef || !moduleDef.id || typeof moduleDef.render !== 'function') {
      console.warn('[TrainingApp] 올바르지 않은 모듈 등록 요청입니다:', moduleDef);
      return;
    }
    modules[moduleDef.id] = {
      id: moduleDef.id,
      title: moduleDef.title || TAB_LABELS[moduleDef.id] || moduleDef.id,
      render: moduleDef.render,
      // 첫 화면(overview) 로드 시에도 초기 샘플 데이터를 채울 수 있도록 initDefaults 지원
      initDefaults: typeof moduleDef.initDefaults === 'function' ? moduleDef.initDefaults : null
    };
  }

  /**
   * 등록된 모든 모듈의 initDefaults(store)를 안전하게 1회씩 호출합니다.
   * 이를 통해 overview 탭을 열자마자 슬라이드·실습 시간 합계(90분)가 정확히 계산됩니다.
   */
  function initAllModuleDefaults() {
    Object.keys(modules).forEach(function (id) {
      var mod = modules[id];
      if (mod && typeof mod.initDefaults === 'function') {
        try {
          mod.initDefaults(Store);
        } catch (err) {
          console.error('[TrainingApp] 모듈 기본값 초기화 중 오류 (' + id + '):', err);
        }
      }
    });
  }

  /**
   * 좌측 내비게이션 메뉴의 활성(active) 표시를 현재 탭에 맞게 갱신합니다.
   */
  function updateSidebarActiveState(tabId) {
    var navItems = document.querySelectorAll('#sidebar-nav .nav-item');
    navItems.forEach(function (btn) {
      if (btn.getAttribute('data-tab') === tabId) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  /**
   * 아직 모듈 파일(js/modules/*.js)이 로드되지 않았을 때
   * 오류 화면 대신 친절한 안내 메시지를 보여줍니다.
   */
  function renderMissingModuleNotice(container, tabId) {
    var label = TAB_LABELS[tabId] || tabId;
    container.innerHTML =
      '<div class="page-header">' +
        '<div>' +
          '<h2 class="page-title">' + Shell.escapeHtml(label) + '</h2>' +
          '<p class="page-desc">모듈 연동 대기 중</p>' +
        '</div>' +
      '</div>' +
      '<div class="empty-state">' +
        '<h3>"' + Shell.escapeHtml(label) + '" 모듈이 아직 등록되지 않았습니다.</h3>' +
        '<p>' +
          '<code>js/modules/' + Shell.escapeHtml(tabId) + '.js</code> 파일이 추가되고<br />' +
          '<code>window.TrainingApp.registerModule({ id: \'' + Shell.escapeHtml(tabId) + '\', ... })</code>가 실행되면 자동으로 활성화됩니다.' +
        '</p>' +
        '<button type="button" class="btn btn-primary" id="btn-back-overview">연수 개요로 돌아가기</button>' +
      '</div>';

    var backBtn = document.getElementById('btn-back-overview');
    if (backBtn) {
      backBtn.addEventListener('click', function () {
        navigate('overview');
      });
    }
  }

  /**
   * 지정한 탭으로 화면을 전환하고 해당 모듈의 render() 함수를 실행합니다.
   * @param {string} tabId - 'overview' | 'slides' | 'script' | 'worksheet' | 'survey'
   */
  function navigate(tabId) {
    var nextTab = TAB_LABELS[tabId] ? tabId : 'overview';
    currentTab = nextTab;
    updateSidebarActiveState(nextTab);

    var container = document.getElementById('module-container');
    if (!container) return;

    var mod = modules[nextTab];
    if (mod && typeof mod.render === 'function') {
      try {
        container.innerHTML = '';
        mod.render(container, Store, global.TrainingApp);
      } catch (err) {
        console.error('[TrainingApp] 모듈 렌더링 중 오류 (' + nextTab + '):', err);
        container.innerHTML =
          '<div class="empty-state">' +
            '<h3>화면을 그리는 중 오류가 발생했습니다.</h3>' +
            '<p>' + Shell.escapeHtml(err.message || String(err)) + '</p>' +
          '</div>';
      }
    } else {
      renderMissingModuleNotice(container, nextTab);
    }

    // 탭 이동 시 상단 상태바 배지도 함께 최신화
    Shell.syncTopbar(Store);
  }

  /**
   * 현재 열려 있는 탭을 다시 그립니다. (초기화나 외부 상태 변경 시 유용)
   */
  function renderCurrentTab() {
    navigate(currentTab);
  }

  /**
   * 외부 모듈과 셸이 공통으로 사용하는 window.TrainingApp 객체 정의
   */
  global.TrainingApp = {
    store: Store,
    registerModule: registerModule,
    getModule: function (id) {
      return modules[id] || null;
    },
    getCurrentTab: function () {
      return currentTab;
    },
    navigate: navigate,
    renderCurrentTab: renderCurrentTab,
    showModal: Shell.showModal,
    showToast: Shell.showToast,
    escapeHtml: Shell.escapeHtml,
    refreshHeader: function () {
      Shell.syncTopbar(Store);
    }
  };

  // 기본 내장 탭인 'overview' 모듈 등록
  registerModule({
    id: 'overview',
    title: '연수 개요 & 타임테이블',
    render: Shell.renderOverview
  });

  /**
   * HTML 문서와 모든 defer 스크립트(4개 모듈 포함)가 로드된 뒤
   * 앱을 초기화하고 첫 화면을 그립니다.
   */
  document.addEventListener('DOMContentLoaded', function () {
    // 등록된 모듈들의 기본 샘플 데이터 초기화 (첫 화면에서 90분 배정 합계 즉시 반영)
    initAllModuleDefaults();

    // 상단 상태바 이벤트 연결 및 초기 값 표시
    Shell.bindTopbarEvents(Store, global.TrainingApp);
    Shell.syncTopbar(Store);

    // store 데이터가 바뀔 때마다 상단 상태바(배정 시간 배지 등) 실시간 동기화
    Store.subscribe(function (state, changedKey) {
      if (changedKey === 'reset') {
        initAllModuleDefaults();
      }
      Shell.syncTopbar(Store);
    });

    // 좌측 사이드바 메뉴 클릭 시 탭 전환
    var sidebarNav = document.getElementById('sidebar-nav');
    if (sidebarNav) {
      sidebarNav.addEventListener('click', function (e) {
        var navBtn = e.target.closest('.nav-item');
        if (!navBtn) return;
        var tabId = navBtn.getAttribute('data-tab');
        if (tabId) {
          navigate(tabId);
        }
      });
    }

    // 첫 화면으로 overview 탭 렌더링
    navigate('overview');
  });
})(window);
