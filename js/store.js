/**
 * ============================================================================
 * js/store.js - 연수 패키지 중앙 데이터 저장소 (localStorage 영속성 관리)
 * ============================================================================
 * 이 파일은 애플리케이션의 모든 데이터를 한곳에서 관리하고,
 * 브라우저의 localStorage에 자동으로 저장·복원하는 역할을 합니다.
 *
 * 전역 객체: window.TrainingStore
 */
(function (global) {
  'use strict';

  // 브라우저 저장소(localStorage)에 사용할 고유 키 이름
  var STORAGE_KEY = 'edu_training_package_v1';

  /**
   * 목표 강의 시간(30/60/90/120분)에 맞춰 표준 타임테이블(도입·이론·실습·마무리)을
   * 자동으로 만들어 주는 도우미 함수입니다.
   * @param {number} targetMinutes - 목표 강의 시간 (30, 60, 90, 120 중 하나)
   * @returns {Array} 타임테이블 항목 배열
   */
  function buildRecommendedTimetable(targetMinutes) {
    var total = Number(targetMinutes) || 60;

    // 시간대별 권장 비율 배분 (도입 약 10%, 이론 약 30%, 실습 약 45%, 마무리 약 15%)
    var presets = {
      30: [5, 10, 10, 5],
      60: [5, 20, 25, 10],
      90: [10, 25, 45, 10],
      120: [10, 35, 60, 15]
    };

    var mins = presets[total] || [
      Math.max(5, Math.round(total * 0.1)),
      Math.max(5, Math.round(total * 0.3)),
      Math.max(5, Math.round(total * 0.45)),
      Math.max(5, total - Math.round(total * 0.1) - Math.round(total * 0.3) - Math.round(total * 0.45))
    ];

    return [
      {
        id: 'tt-1',
        phase: '도입',
        title: '연수 안내 및 아이스브레이킹',
        minutes: mins[0],
        owner: '진행자',
        notes: '연수 목표, 일정 공유 및 참여자 기대 확인'
      },
      {
        id: 'tt-2',
        phase: '이론',
        title: '핵심 개념 및 학교 현장 사례 이해',
        minutes: mins[1],
        owner: '강사',
        notes: '교직원 수준에 맞춘 핵심 원리 설명'
      },
      {
        id: 'tt-3',
        phase: '실습',
        title: '워크시트 기반 실전 실습',
        minutes: mins[2],
        owner: '강사/참여자',
        notes: '직접 도구를 다루고 결과물 작성'
      },
      {
        id: 'tt-4',
        phase: '마무리',
        title: '질의응답, 핵심 정리 및 사후 설문',
        minutes: mins[3],
        owner: '진행자',
        notes: '현장 적용 계획 공유 및 만족도 설문'
      }
    ];
  }

  /**
   * 목표 강의 시간(30/60/90/120분)에 맞춰 '도입·이론 중심(실습 없음)' 타임테이블을
   * 만들어 주는 도우미 함수입니다.
   * @param {number} targetMinutes - 목표 강의 시간
   * @returns {Array} 타임테이블 항목 배열 (도입 + 이론 구성)
   */
  function buildLectureTimetable(targetMinutes) {
    var total = Number(targetMinutes) || 90;
    var introMin = Math.max(5, Math.round(total * 0.15));
    var theoryMin = Math.max(5, total - introMin);

    return [
      {
        id: 'tt-1',
        phase: '도입',
        title: '연수 안내 및 주제 공감대 열기',
        minutes: introMin,
        owner: '진행자',
        notes: '목표 공유 및 핵심 질문 던지기'
      },
      {
        id: 'tt-2',
        phase: '이론',
        title: '핵심 개념, 사례 심층 탐구 및 질의응답',
        minutes: theoryMin,
        owner: '강사',
        notes: '실습 없이 강연·사례·질의응답 중심으로 진행'
      }
    ];
  }

  /**
   * 처음 앱을 열었거나 '초기화' 버튼을 눌렀을 때 사용할 기본 데이터 구조입니다.
   * @returns {Object} 초기 상태 객체
   */
  function createDefaultState() {
    return {
      meta: {
        topic: '생성형 AI 활용 교직원 역량 강화 연수',
        audience: '교직원', // '교직원' | '학생' | '학부모'
        level: '입문', // '입문' | '기본' | '심화'
        targetMinutes: 90, // 30 | 60 | 90 | 120 (기본 샘플 슬라이드 45분 + 워크시트 45분 = 90분 기준)
        timetable: buildRecommendedTimetable(90)
      },
      // 슬라이드 구성안 모듈에서 관리하는 배열
      // 권장 항목 구조: { id, order, title, duration, keyMessage, visualGuide, speakerNote }
      slides: [],
      // 발표자 스크립트 모듈에서 관리하는 객체
      // sections 권장 구조: { id, phase, title, duration, content, cue }
      // qna 권장 구조: { id, category, question, answer }
      script: {
        sections: [],
        qna: []
      },
      // 실습 워크시트 모듈에서 관리하는 배열
      // 권장 항목 구조: { id, order, title, duration, objective, steps, promptExample, checklist }
      worksheet: [],
      // 사후 설문지 모듈에서 관리하는 배열
      // 권장 항목 구조: { id, order, type, question, required, options }
      survey: []
    };
  }

  /**
   * 저장된 데이터가 손상되었거나 일부 필드가 빠져 있을 때
   * 기본 구조와 안전하게 합쳐주는(보정하는) 함수입니다.
   */
  function normalizeState(raw) {
    var defaults = createDefaultState();
    if (!raw || typeof raw !== 'object') {
      return defaults;
    }

    var meta = raw.meta && typeof raw.meta === 'object' ? raw.meta : {};
    var script = raw.script && typeof raw.script === 'object' ? raw.script : {};

    return {
      meta: {
        topic: typeof meta.topic === 'string' ? meta.topic : defaults.meta.topic,
        audience: ['교직원', '학생', '학부모'].indexOf(meta.audience) !== -1 ? meta.audience : defaults.meta.audience,
        level: ['입문', '기본', '심화'].indexOf(meta.level) !== -1 ? meta.level : defaults.meta.level,
        targetMinutes: [30, 60, 90, 120].indexOf(Number(meta.targetMinutes)) !== -1
          ? Number(meta.targetMinutes)
          : defaults.meta.targetMinutes,
        timetable: Array.isArray(meta.timetable) && meta.timetable.length > 0
          ? meta.timetable
          : defaults.meta.timetable
      },
      slides: Array.isArray(raw.slides) ? raw.slides : [],
      script: {
        sections: Array.isArray(script.sections) ? script.sections : [],
        qna: Array.isArray(script.qna) ? script.qna : []
      },
      worksheet: Array.isArray(raw.worksheet) ? raw.worksheet : [],
      survey: Array.isArray(raw.survey) ? raw.survey : []
    };
  }

  /**
   * localStorage에서 데이터를 읽어옵니다.
   * JSON 파싱 중 오류가 발생해도 앱이 멈추지 않도록 try-catch로 감쌉니다.
   */
  function loadFromStorage() {
    try {
      var saved = global.localStorage.getItem(STORAGE_KEY);
      if (!saved) {
        return createDefaultState();
      }
      return normalizeState(JSON.parse(saved));
    } catch (err) {
      console.warn('[TrainingStore] 저장된 데이터를 불러오는 중 오류가 발생하여 기본값으로 시작합니다:', err);
      return createDefaultState();
    }
  }

  // 메모리에 유지되는 현재 상태와 구독자(변경 알림을 받을 함수) 목록
  var state = loadFromStorage();
  var listeners = [];

  /**
   * 현재 상태를 localStorage에 즉시 저장합니다.
   */
  function persist() {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('[TrainingStore] localStorage 저장 실패:', err);
    }
  }

  /**
   * 상태가 바뀌었을 때 등록된 모든 구독자(상단 상태바, 화면 등)에게 알립니다.
   */
  function notify(changedKey) {
    listeners.forEach(function (fn) {
      try {
        fn(state, changedKey);
      } catch (err) {
        console.error('[TrainingStore] 구독자 실행 중 오류:', err);
      }
    });
  }

  /**
   * 외부(셸 및 4개 모듈)에 공개할 Store API 객체
   */
  var TrainingStore = {
    STORAGE_KEY: STORAGE_KEY,

    /**
     * 고유 ID를 만들어 주는 유틸리티 (예: generateId('slide') -> 'slide-1700000000000-ab12')
     */
    generateId: function (prefix) {
      var head = prefix || 'item';
      var rand = Math.random().toString(36).slice(2, 6);
      return head + '-' + Date.now() + '-' + rand;
    },

    /**
     * 현재 전체 상태 객체를 반환합니다.
     */
    getState: function () {
      return state;
    },

    /**
     * 연수 메타 정보(topic, level, targetMinutes, timetable)를 반환합니다.
     */
    getMeta: function () {
      return state.meta;
    },

    /**
     * 특정 영역('slides', 'script', 'worksheet', 'survey', 'meta') 데이터를 반환합니다.
     */
    getSection: function (key) {
      return state[key];
    },

    /**
     * 연수 메타 정보를 부분 업데이트하고 즉시 저장합니다.
     * 예: store.updateMeta({ topic: '새 주제' })
     */
    updateMeta: function (partialMeta) {
      if (!partialMeta || typeof partialMeta !== 'object') return;
      Object.keys(partialMeta).forEach(function (k) {
        state.meta[k] = partialMeta[k];
      });
      persist();
      notify('meta');
    },

    /**
     * 특정 영역('slides', 'script', 'worksheet', 'survey')의 데이터를 새 값으로 교체하고 저장합니다.
     * 예: store.setSection('slides', newSlidesArray)
     */
    setSection: function (key, value) {
      if (!Object.prototype.hasOwnProperty.call(state, key)) {
        console.warn('[TrainingStore] 알 수 없는 섹션 키입니다:', key);
        return;
      }
      state[key] = value;
      persist();
      notify(key);
    },

    /**
     * 콜백 함수를 통해 특정 영역 데이터를 수정하고 즉시 저장합니다.
     * 예: store.updateSection('slides', function (slides) { return [...slides, newItem]; })
     */
    updateSection: function (key, updaterFn) {
      if (typeof updaterFn !== 'function') return;
      var nextValue = updaterFn(state[key]);
      if (typeof nextValue !== 'undefined') {
        state[key] = nextValue;
      }
      persist();
      notify(key);
    },

    /**
     * 슬라이드 소요 시간 합계 + 실습 워크시트 소요 시간 합계를 분 단위로 반환합니다.
     * @returns {number} 총 배정 시간(분)
     */
    getTotalAssignedMinutes: function () {
      var slidesMinutes = (state.slides || []).reduce(function (sum, item) {
        return sum + (Number(item && item.duration) || 0);
      }, 0);

      var worksheetMinutes = (state.worksheet || []).reduce(function (sum, item) {
        return sum + (Number(item && item.duration) || 0);
      }, 0);

      return slidesMinutes + worksheetMinutes;
    },

    /**
     * 슬라이드와 워크시트 각각의 배정 시간 합계를 분리해서 반환합니다.
     */
    getAssignedBreakdown: function () {
      var slidesMinutes = (state.slides || []).reduce(function (sum, item) {
        return sum + (Number(item && item.duration) || 0);
      }, 0);

      var worksheetMinutes = (state.worksheet || []).reduce(function (sum, item) {
        return sum + (Number(item && item.duration) || 0);
      }, 0);

      return {
        slides: slidesMinutes,
        worksheet: worksheetMinutes,
        total: slidesMinutes + worksheetMinutes
      };
    },

    /**
     * overview 탭의 타임테이블 합계(분)를 계산합니다.
     */
    getTimetableMinutes: function () {
      return (state.meta.timetable || []).reduce(function (sum, row) {
        return sum + (Number(row && row.minutes) || 0);
      }, 0);
    },

    /**
     * 타임테이블의 '실습' 시간과 '실습 외(도입·이론·마무리)' 시간을 구분해 반환합니다.
     * 타임테이블을 도입+이론만으로 구성한 경우 practiceMinutes가 0이 됩니다.
     */
    getTimetableBreakdown: function () {
      var lectureMinutes = 0;
      var practiceMinutes = 0;
      (state.meta.timetable || []).forEach(function (row) {
        var m = Number(row && row.minutes) || 0;
        if (row && row.phase === '실습') {
          practiceMinutes += m;
        } else {
          lectureMinutes += m;
        }
      });
      return {
        lectureMinutes: lectureMinutes,
        practiceMinutes: practiceMinutes,
        totalMinutes: lectureMinutes + practiceMinutes,
        hasPractice: practiceMinutes > 0
      };
    },

    /**
     * 현재 목표 시간(또는 지정한 시간)에 맞는 표준 타임테이블을 적용하고 저장합니다.
     */
    applyRecommendedTimetable: function (targetMinutes) {
      var mins = Number(targetMinutes) || state.meta.targetMinutes || 60;
      state.meta.targetMinutes = mins;
      state.meta.timetable = buildRecommendedTimetable(mins);
      persist();
      notify('meta');
    },

    /**
     * 도입+이론 중심(실습 없음) 타임테이블을 적용하고 저장합니다.
     */
    applyLectureOnlyTimetable: function (targetMinutes) {
      var mins = Number(targetMinutes) || state.meta.targetMinutes || 90;
      state.meta.targetMinutes = mins;
      state.meta.timetable = buildLectureTimetable(mins);
      persist();
      notify('meta');
    },

    /**
     * 현재 타임테이블 구성(도입·이론 vs 실습 비율)에 맞춰
     * 슬라이드와 실습 워크시트의 소요 시간(duration)을 자동으로 정리합니다.
     * - 타임테이블에 실습이 0분이면 실습 워크시트를 비우고(0분), 슬라이드 총합을 타임테이블 합계(또는 목표 시간)에 맞춥니다.
     */
    syncModulesWithTimetable: function () {
      var tb = this.getTimetableBreakdown();
      var targetTotal = tb.totalMinutes > 0 ? tb.totalMinutes : (Number(state.meta.targetMinutes) || 90);
      var lectureTarget = tb.totalMinutes > 0 ? tb.lectureMinutes : targetTotal;
      var practiceTarget = tb.totalMinutes > 0 ? tb.practiceMinutes : 0;

      // 1. 슬라이드 소요 시간 재분배
      if (Array.isArray(state.slides) && state.slides.length > 0) {
        if (lectureTarget <= 0) {
          state.slides = state.slides.map(function (s) {
            return Object.assign({}, s, { duration: 0 });
          });
        } else {
          var currentSlideSum = state.slides.reduce(function (acc, s) {
            return acc + Math.max(1, Number(s.duration) || 1);
          }, 0);
          var assigned = 0;
          var nextSlides = state.slides.map(function (s, idx) {
            var base = Math.max(1, Number(s.duration) || 1);
            var scaled = Math.max(1, Math.round((base / currentSlideSum) * lectureTarget));
            assigned += scaled;
            return Object.assign({}, s, { duration: scaled, _idx: idx });
          });
          var diff = lectureTarget - assigned;
          if (nextSlides.length > 0 && diff !== 0) {
            var adjustIdx = nextSlides.length > 1 ? 1 : 0;
            nextSlides[adjustIdx].duration = Math.max(1, nextSlides[adjustIdx].duration + diff);
          }
          state.slides = nextSlides.map(function (s) {
            delete s._idx;
            return s;
          });
        }
      }

      // 2. 실습 워크시트 소요 시간 재분배 (실습 0분이면 실습 목록 비우기)
      if (practiceTarget <= 0) {
        state.worksheet = [];
      } else if (Array.isArray(state.worksheet) && state.worksheet.length > 0) {
        var currentWsSum = state.worksheet.reduce(function (acc, w) {
          return acc + Math.max(1, Number(w.duration) || 1);
        }, 0);
        var wsAssigned = 0;
        var nextWs = state.worksheet.map(function (w) {
          var base = Math.max(1, Number(w.duration) || 1);
          var scaled = Math.max(1, Math.round((base / currentWsSum) * practiceTarget));
          wsAssigned += scaled;
          return Object.assign({}, w, { duration: scaled });
        });
        var wsDiff = practiceTarget - wsAssigned;
        if (nextWs.length > 0 && wsDiff !== 0) {
          nextWs[0].duration = Math.max(1, nextWs[0].duration + wsDiff);
        }
        state.worksheet = nextWs;
      }

      persist();
      notify('sync');
    },

    /**
     * 현재 상태를 수동으로 저장하고 싶을 때 호출합니다.
     */
    save: function () {
      persist();
      notify('manual');
    },

    /**
     * 모든 데이터를 초기 상태로 되돌리고 localStorage를 갱신합니다.
     */
    reset: function () {
      state = createDefaultState();
      persist();
      notify('reset');
    },

    /**
     * 상태 변경 알림을 구독합니다. 반환되는 함수를 호출하면 구독이 해제됩니다.
     */
    subscribe: function (listener) {
      if (typeof listener !== 'function') return function () {};
      listeners.push(listener);
      return function unsubscribe() {
        listeners = listeners.filter(function (fn) {
          return fn !== listener;
        });
      };
    }
  };

  // 전역 window 객체에 등록
  global.TrainingStore = TrainingStore;
})(window);
