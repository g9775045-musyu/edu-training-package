/**
 * ============================================================================
 * js/generator.js - 주제·대상·수준 맞춤 자동 생성 & AI 연동(1단계 -> 2단계) 모듈
 * ============================================================================
 * 이 파일은 [1단계: 즉시 기본 패키지 생성] -> [2단계: AI 프롬프트 복사 & JSON 일괄 적용]
 * 순차 워크플로를 통해 연수/교육 패키지 전체를 한 번에 구성합니다.
 *
 * [지원 기능]
 * 1. 대상 그룹 맞춤화: '교직원' | '학생' | '학부모' 별로 호칭, 예시, 실습, Q&A, 설문 문항을 맞춤 변환
 * 2. 타임테이블 연동: 현재 타임테이블에 '실습'이 없으면(도입·이론형) 슬라이드 100%, 실습 0분으로 정리
 * 3. 순차 흐름(1단계 -> 2단계): 1단계로 기본 뼈대를 먼저 만든 뒤, 2단계 프롬프트로 AI 고도화 가능
 *
 * 전역 객체: window.TrainingGenerator
 */
(function (global) {
  'use strict';

  /**
   * 대상 그룹(교직원 / 학생 / 학부모)별 호칭, 맥락, 예시 톤을 반환합니다.
   */
  function getAudienceProfile(audience) {
    var profiles = {
      '교직원': {
        label: '교직원',
        greeting: '선생님들',
        rolePhrase: '선생님',
        contextName: '학교 수업 및 교무·행정 현장',
        defaultTopic: '생성형 AI 활용 교직원 역량 강화 연수',
        qnaExtra: {
          category: '업무 경감',
          question: '수업 준비나 행정 업무 외에 동료 교사들과 자료를 나누는 좋은 방법이 있나요?',
          answer: '학교 공유 드라이브나 학년·교과 협의회에 오늘 만든 양식을 템플릿으로 모아두시면, 다른 선생님들도 주제와 학년만 바꿔 바로 활용하실 수 있습니다.'
        },
        surveyApplyTarget: '실제 수업 또는 학교 행정 업무'
      },
      '학생': {
        label: '학생',
        greeting: '학생 여러분',
        rolePhrase: '여러분',
        contextName: '교실 수업 및 자기주도 학습 활동',
        defaultTopic: 'AI와 함께하는 안전한 탐구·학습 역량 교육',
        qnaExtra: {
          category: '수업 적용',
          question: '과제나 탐구 활동을 할 때 AI의 답변을 그대로 베껴 써도 되나요?',
          answer: '아니요. AI는 아이디어를 넓히거나 초안을 다듬는 도우미로만 활용하고, 핵심 생각과 최종 정리는 반드시 여러분 자신의 말과 출처 확인을 거쳐 완성해야 합니다.'
        },
        surveyApplyTarget: '앞으로의 수업·과제 및 일상생활'
      },
      '학부모': {
        label: '학부모',
        greeting: '학부모님들',
        rolePhrase: '학부모님',
        contextName: '가정 내 자녀 교육 및 학교와의 소통',
        defaultTopic: '변화하는 미래 교육과 자녀 소통 학부모 연수',
        qnaExtra: {
          category: '기타',
          question: '가정에서 자녀와 오늘 배운 내용을 실천할 때 가장 중요한 점은 무엇인가요?',
          answer: '아이를 일방적으로 통제하기보다 함께 규칙을 정하고, 하루 10분이라도 자녀의 생각과 경험을 먼저 들어주는 대화를 시작하시는 것이 가장 효과적입니다.'
        },
        surveyApplyTarget: '가정 내 자녀 지도 및 일상 소통'
      }
    };
    return profiles[audience] || profiles['교직원'];
  }

  /**
   * 대상 수준(입문 / 기본 / 심화)별 교수·학습 톤과 난이도 가이드를 반환합니다.
   */
  function getLevelProfile(level) {
    var profiles = {
      '입문': {
        badge: '기초 이해 · 쉬운 따라하기',
        focus: '어려운 전문 용어 없이 핵심 개념을 쉽게 이해하고, 안내된 예시를 그대로 따라 해보는 데 집중합니다.',
        scriptTone: '처음 접하시는 분도 부담 없이 따라오실 수 있도록 천천히, 쉬운 예시부터 함께 살펴보겠습니다.',
        practiceVerb: '안내된 예시를 그대로 따라 해보고 핵심 한 줄을 내 상황에 맞게 바꿔보기'
      },
      '기본': {
        badge: '실무 적용 · 현장 바로 쓰기',
        focus: '실제 생활·현장 맥락에 맞춰 핵심 방법을 응용하고 결과물을 다듬는 데 집중합니다.',
        scriptTone: '기초 개념을 바탕으로 오늘은 실제 현장에서 바로 써먹을 수 있는 실전 노하우에 집중해 보겠습니다.',
        practiceVerb: '본인의 실제 상황과 조건을 넣어 직접 적용해 보고 스스로 보완해 보기'
      },
      '심화': {
        badge: '설계·확산 · 심화 활용',
        focus: '단순 활용을 넘어 스스로 기준과 절차를 설계하고 주변과 나누는 심화 전략을 다룹니다.',
        scriptTone: '이미 기본 경험이 있으신 만큼, 오늘은 한 단계 더 깊이 구조를 설계하고 적용 기준을 세워보는 시간을 갖겠습니다.',
        practiceVerb: '단계별 기준을 직접 설계해 보고, 발생할 수 있는 예외 상황과 해결책까지 도출하기'
      }
    };
    return profiles[level] || profiles['기본'];
  }

  /**
   * 주제 키워드와 대상 그룹을 조합해 자연스러운 실습/핵심 영역 힌트를 만듭니다.
   */
  function detectDomainHints(topic, audience) {
    var t = String(topic || '').trim();
    if (audience === '학생') {
      return {
        domainName: '학교 생활 및 탐구 학습',
        practice1Title: '실습 1. "' + t + '" 핵심 개념 퀴즈 및 내 생각 정리하기',
        practice2Title: '실습 2. "' + t + '" 실제 상황 사례 해결 미션',
        practice3Title: '실습 3. 나만의 실천 약속 카드 만들기',
        sampleTool: '활동지 / 태블릿 학습 도구'
      };
    }
    if (audience === '학부모') {
      return {
        domainName: '가정 내 자녀 소통 및 교육 지원',
        practice1Title: '실습 1. "' + t + '" 우리 아이 상황 점검 체크리스트',
        practice2Title: '실습 2. 가정에서 바로 쓰는 대화 문장 연습하기',
        practice3Title: '실습 3. 우리 가족 실천 규칙 3가지 정하기',
        sampleTool: '가정 실천 워크시트 / 스마트폰 메모'
      };
    }
    if (/학급|생활|상담|폭력|학부모|소통|인성/.test(t)) {
      return {
        domainName: '학급 경영 및 학생·학부모 소통',
        practice1Title: '실습 1. ' + t + ' 관련 학부모 안내·소통 문안 작성',
        practice2Title: '실습 2. 상황별 학생 지도 시나리오 및 대화 가이드 설계',
        practice3Title: '실습 3. 학급 운영 체크리스트 및 사후 기록 양식 정리',
        sampleTool: '챗GPT / 제미나이 / 학급 소통 도구'
      };
    }
    if (/수업|교과|평가|생기부|과정|프로젝트|독서|토론|탐구/.test(t)) {
      return {
        domainName: '수업 설계 및 학생 평가',
        practice1Title: '실습 1. ' + t + ' 기반 단원 도입 활동지 초안 만들기',
        practice2Title: '실습 2. 학생 수준별 맞춤 질문 및 형성평가 문항 구성',
        practice3Title: '실습 3. 관찰 기록 및 피드백 문장 구조화 연습',
        sampleTool: '제미나이 / 챗GPT / 수업 활동 도구'
      };
    }
    return {
      domainName: '학교 현장 실무 및 수업 적용',
      practice1Title: '실습 1. ' + t + ' 기초 적용: 핵심 산출물 초안 만들기',
      practice2Title: '실습 2. ' + t + ' 현장 맞춤 변형하기',
      practice3Title: '실습 3. ' + t + ' 체크리스트 점검 및 적용 계획 세우기',
      sampleTool: '제미나이 / 챗GPT / 연수 실습 도구'
    };
  }

  /**
   * 주어진 총 분(total)을 비율 배열(weights)에 따라 합계가 정확히 total이 되도록 정수로 배분합니다.
   */
  function allocateIntegerMinutes(total, weights) {
    var result = [];
    var sum = 0;
    for (var i = 0; i < weights.length; i += 1) {
      var val = Math.max(1, Math.round(total * weights[i]));
      result.push(val);
      sum += val;
    }
    var diff = total - sum;
    if (result.length > 0 && diff !== 0) {
      var targetIdx = result.length > 1 ? 1 : 0;
      result[targetIdx] = Math.max(1, result[targetIdx] + diff);
    }
    return result;
  }

  /**
   * 현재 타임테이블 구성(도입·이론 vs 실습 비율)을 읽어 슬라이드/실습 시간을 계산합니다.
   * - 타임테이블에 '실습'이 없으면(도입·이론만으로 구성한 경우) 슬라이드 = 100%, 실습 = 0분으로 배정합니다.
   */
  function splitMinutesByTimetable(store, targetMinutes) {
    var total = Math.max(10, Number(targetMinutes) || 90);
    var tb = store.getTimetableBreakdown();
    var slideTotal;
    var worksheetTotal;

    if (tb.totalMinutes > 0) {
      if (!tb.hasPractice) {
        // 도입+이론만으로 구성된 타임테이블 -> 슬라이드 100%, 실습 0분
        slideTotal = total;
        worksheetTotal = 0;
      } else {
        // 타임테이블의 (도입+이론+마무리) : (실습) 비율을 목표 시간에 맞춰 반영
        slideTotal = Math.max(5, Math.round((tb.lectureMinutes / tb.totalMinutes) * total));
        worksheetTotal = Math.max(0, total - slideTotal);
      }
    } else {
      slideTotal = Math.round(total * 0.5);
      worksheetTotal = total - slideTotal;
    }

    var slideWeights = worksheetTotal === 0
      ? [0.14, 0.24, 0.24, 0.24, 0.14] // 강의형(실습 없음) 5장 구성
      : [0.12, 0.20, 0.22, 0.20, 0.14, 0.12]; // 표준형(실습 포함) 6장 구성

    var slideDurations = allocateIntegerMinutes(slideTotal, slideWeights);
    var wsDurations = worksheetTotal > 0
      ? allocateIntegerMinutes(worksheetTotal, [0.35, 0.35, 0.30])
      : [];

    return {
      total: total,
      hasPractice: worksheetTotal > 0,
      slideTotal: slideTotal,
      worksheetTotal: worksheetTotal,
      slideDurations: slideDurations,
      wsDurations: wsDurations
    };
  }

  /**
   * [1단계] 주제·대상·수준·목표 시간·타임테이블 구성에 맞춰 4개 모듈을 일괄 생성합니다.
   */
  function generateBySmartTemplate(store, rawTopic, audience, level, targetMinutes) {
    var aud = getAudienceProfile(audience);
    var topic = String(rawTopic || '').trim() || aud.defaultTopic;
    var lvl = level || '기본';
    var profile = getLevelProfile(lvl);
    var hints = detectDomainHints(topic, aud.label);

    // 목표 시간 업데이트 (기존 타임테이블의 도입·이론형/표준형 성격은 유지하면서 총 시간 맞춤)
    var prevTb = store.getTimetableBreakdown();
    store.updateMeta({
      topic: topic,
      audience: aud.label,
      level: lvl,
      targetMinutes: Number(targetMinutes) || 90
    });

    if (prevTb.totalMinutes > 0 && !prevTb.hasPractice) {
      store.applyLectureOnlyTimetable(Number(targetMinutes) || 90);
    } else {
      store.applyRecommendedTimetable(Number(targetMinutes) || 90);
    }

    var timing = splitMinutesByTimetable(store, targetMinutes);
    var sd = timing.slideDurations;

    // 1. 슬라이드 구성안 생성 (강의형 5장 또는 표준형 6장)
    var slides = [
      {
        id: store.generateId('slide'),
        phase: '도입',
        title: '[' + aud.label + ' 대상] ' + topic + ' 오프닝 및 목표 안내',
        duration: sd[0],
        keyMessage:
          '• 연수/교육 주제: ' + topic + '\n' +
          '• 대상 및 수준: ' + aud.label + ' (' + lvl + ' - ' + profile.badge + ')\n' +
          '• 오늘의 목표: ' + hints.domainName + '에서 바로 활용할 핵심 포인트 익히기',
        visualGuide:
          '표지형 레이아웃: "' + topic + '" 큰 제목 + [' + aud.label + ' · ' + lvl + '] 배지 + 오늘의 흐름 아이콘',
        speakerNote:
          aud.greeting + '께 반갑게 인사하고, 오늘 다룰 주제가 일상과 연결되는 지점을 질문으로 열어줍니다.'
      },
      {
        id: store.generateId('slide'),
        phase: '이론',
        title: '왜 지금 "' + topic + '"에 주목해야 할까요?',
        duration: sd[1],
        keyMessage:
          '• ' + aud.contextName + '의 최근 변화와 필요성\n' +
          '• ' + aud.label + ' 입장에서 겪는 대표적인 어려움과 해결 방향\n' +
          '• 오늘 우리가 집중할 핵심 변화 포인트 2가지',
        visualGuide:
          'Before / After 비교 카드: 기존 방식의 고민 vs "' + topic + '" 이해 후 달라지는 모습',
        speakerNote:
          aud.greeting + '이 실제로 자주 마주치는 구체적인 장면 1가지를 예로 들어 공감대를 높입니다.'
      },
      {
        id: store.generateId('slide'),
        phase: '이론',
        title: topic + ' 핵심 원리 및 ' + lvl + ' 단계 실천 전략',
        duration: sd[2],
        keyMessage:
          '• 핵심 접근: ' + profile.focus + '\n' +
          '• 1단계: 상황과 목적을 분명하게 정리하기\n' +
          '• 2단계: ' + aud.label + ' 눈높이에 맞는 방법 선택하기\n' +
          '• 3단계: 안전·윤리 기준을 확인하고 적용하기',
        visualGuide:
          '3단계 가로형 프로세스 다이어그램 + 단계별 핵심 키워드 박스',
        speakerNote:
          lvl + ' 수준에 맞춰 용어를 풀어서 설명하고, 흔히 겪는 오해 1가지를 짚어줍니다.'
      },
      {
        id: store.generateId('slide'),
        phase: '이론',
        title: hints.domainName + ' 실제 적용 사례 및 안전 수칙',
        duration: sd[3],
        keyMessage:
          '• 우수 적용 사례: "' + topic + '"을(를) 잘 활용한 실제 예시 살펴보기\n' +
          '• 꼭 지킬 약속: 개인정보 보호, 사실 여부 확인, 상호 존중 원칙\n' +
          '• ' + aud.label + '이(가) 바로 참고할 수 있는 핵심 체크포인트',
        visualGuide:
          '좌측: 우수 사례 카드 2개 / 우측: 신호등 안전 수칙(금지·주의·권장)',
        speakerNote:
          '사례를 설명한 뒤 질의응답을 통해 궁금증을 해소해 주세요.'
      }
    ];

    if (timing.hasPractice) {
      slides.push({
        id: store.generateId('slide'),
        phase: '실습 안내',
        title: '현장 실습 안내: ' + topic + ' 직접 해보기',
        duration: sd[4],
        keyMessage:
          '• 실습 목표: ' + profile.practiceVerb + '\n' +
          '• 진행 방법: 워크시트 1번 -> 2번 -> 3번 순서로 ' + timing.worksheetTotal + '분간 진행\n' +
          '• 막히는 부분은 언제든 질문하며 천천히 완성하기',
        visualGuide:
          '실습 단계 1-2-3 안내 캡처 + 제한 시간(' + timing.worksheetTotal + '분) 타이머 박스',
        speakerNote:
          '실습 워크시트를 펼치도록 안내하고 자리 사이를 돌며 도움을 드립니다.'
      });
      slides.push({
        id: store.generateId('slide'),
        phase: '마무리',
        title: '핵심 요약, 실천 다짐 및 사후 설문 안내',
        duration: sd[5],
        keyMessage:
          '• 오늘 배운 "' + topic + '" 핵심 3줄 정리\n' +
          '• 내일부터 당장 실천해 볼 작은 약속 1가지 정하기\n' +
          '• 사후 설문 참여 안내',
        visualGuide:
          '핵심 요약 카드 3개 + 우측 사후 설문 안내 QR 박스',
        speakerNote:
          '참여해 주신 ' + aud.greeting + '께 감사 인사를 전하며 사후 설문을 안내합니다.'
      });
    } else {
      slides.push({
        id: store.generateId('slide'),
        phase: '마무리',
        title: '질의응답, 핵심 정리 및 사후 설문 안내',
        duration: sd[4],
        keyMessage:
          '• 오늘 "' + topic + '" 강연 핵심 3줄 요약\n' +
          '• ' + aud.greeting + '과 함께하는 자유 질의응답\n' +
          '• 사후 설문 참여를 통한 소감 및 의견 공유',
        visualGuide:
          '핵심 요약 3포인트 카드 + 우측 사후 설문 QR/안내 박스',
        speakerNote:
          '실습 없이 강연 중심으로 진행된 만큼 질의응답 시간을 충분히 확보해 마무리합니다.'
      });
    }

    store.setSection('slides', slides);

    // 2. 발표자 스크립트 (구어체 대본 + 대상별 Q&A)
    var introMin = sd[0];
    var theoryMin = sd[1] + sd[2] + sd[3];
    var wrapMin = timing.hasPractice ? sd[5] : sd[4];

    var sections = [
      {
        id: store.generateId('sec'),
        stage: '도입',
        title: aud.greeting + ' 인사 및 "' + topic + '" 목표 안내',
        duration: introMin,
        scriptText:
          aud.greeting + ' 안녕하세요! 오늘 "' + topic + '" 자리에 함께해 주셔서 진심으로 감사합니다.\n\n' +
          '오늘 시간은 ' + aud.label + ' ' + aud.greeting + '의 "' + lvl + '" 수준에 맞춰 준비했습니다. ' + profile.scriptTone + '\n\n' +
          '오늘 목표는 어려운 내용을 외우는 것이 아니라, 끝나고 나서 ' + aud.contextName + '에서 바로 써먹을 수 있는 핵심 감각을 하나 이상 가져가시는 것입니다. 편안한 마음으로 함께 시작해 볼까요?',
        tip: aud.greeting + '과 시선을 맞추며 밝은 톤으로 긴장을 풀어주세요.'
      },
      {
        id: store.generateId('sec'),
        stage: '핵심 설명',
        title: topic + ' 핵심 원리 및 사례 탐구',
        duration: theoryMin,
        scriptText:
          '먼저 "' + topic + '"의 핵심 원리부터 차근차근 살펴보겠습니다.\n\n' +
          profile.focus + ' 특히 ' + aud.contextName + '에서는 완벽한 한 번보다 작지만 꾸준한 실천이 훨씬 큰 차이를 만듭니다.\n\n' +
          '그리고 꼭 기억해 주실 안전 원칙이 있습니다. 개인정보나 민감한 정보는 절대 그대로 공개하거나 입력하지 않고, 사실 여부를 한 번 더 확인하는 습관을 꼭 함께 챙겨야 합니다.',
        tip: '핵심 사례와 안전 수칙 부분은 속도를 조금 늦추고 또렷하게 강조해 주세요.'
      }
    ];

    if (timing.hasPractice) {
      sections.push({
        id: store.generateId('sec'),
        stage: '실습 안내',
        title: '워크시트 기반 ' + timing.worksheetTotal + '분 현장 실습 진행',
        duration: sd[4] + timing.worksheetTotal,
        scriptText:
          '자, 이제 직접 해보는 시간입니다! 나눠드린 실습 워크시트를 함께 봐주실까요?\n\n' +
          '지금부터 ' + timing.worksheetTotal + '분 동안 3가지 활동을 순서대로 진행해 보겠습니다. 방법은 간단합니다. ' + profile.practiceVerb + '를 해보시면 됩니다.\n\n' +
          '진행하시다가 막히거나 궁금한 점이 생기면 언제든 손을 들어 주세요. 자, 1번 활동부터 시작하겠습니다!',
        tip: '실습 시작 후 초반 3분 동안 전체를 둘러보며 시작에 어려움이 있는 분이 없는지 확인하세요.'
      });
    }

    sections.push({
      id: store.generateId('sec'),
      stage: '마무리',
      title: '핵심 요약, 질의응답 및 사후 설문 안내',
      duration: wrapMin,
      scriptText:
        aud.greeting + ', ' + timing.total + '분 동안 "' + topic + '" 시간 함께해 주셔서 정말 감사합니다.\n\n' +
        '오늘 들으신 내용 중에서 가장 마음에 남았던 한 가지만 기억하셨다가, 내일 ' + aud.contextName + '에서 꼭 한 번 실천해 보시길 응원합니다.\n\n' +
        '마지막으로 사후 설문지에 오늘 소감과 다음에 궁금한 주제를 남겨주시면 더 좋은 프로그램으로 찾아뵙겠습니다. 감사합니다!',
      tip: '마무리 인사 후 사후 설문 안내 화면을 최소 2분간 유지해 주세요.'
    });

    var qna = timing.hasPractice
      ? [
          {
            id: store.generateId('qna'),
            category: '수업 적용',
            question: '"' + topic + '" 실습 워크시트를 현장에서 바로 적용하려면 무엇부터 시작하는 게 좋을까요?',
            answer:
              '오늘 실습 워크시트 1번 과제처럼 가장 부담 없는 1가지 양식부터 내 상황에 맞게 조건만 바꿔 실행해 보시는 것을 추천합니다.'
          },
          {
            id: store.generateId('qna'),
            category: '도구·비용',
            question: '실습에 사용한 도구나 양식은 무료 계정으로도 계속 활용할 수 있나요?',
            answer:
              '네, 오늘 실습에서 다룬 핵심 기능은 무료 버전만으로도 충분히 활용 가능합니다. 학교·기관에서 지원하는 계정이 있는지도 함께 확인해 보시면 좋습니다.'
          },
          {
            id: store.generateId('qna'),
            category: '보안·개인정보',
            question: '실습이나 실제 활용 과정에서 개인정보나 안전 문제는 어떻게 조심해야 하나요?',
            answer:
              '실명, 연락처, 사진 등 개인을 알아볼 수 있는 민감 정보는 절대 그대로 입력하거나 공유하지 말고, 항상 가명 처리 및 사전 확인을 거치는 습관이 필요합니다.'
          },
          aud.qnaExtra
        ]
      : [
          {
            id: store.generateId('qna'),
            category: '수업 적용',
            question: '오늘 강연으로 들은 "' + topic + '" 내용을 실제 현장에 적용할 때 첫걸음은 무엇인가요?',
            answer:
              '오늘 강연에서 강조한 핵심 원칙 1가지만 정해 일주일간 꾸준히 실천해 보시고, 필요하다면 이후 실습 중심의 후속 연수로 확장해 보시는 것을 권해드립니다.'
          },
          {
            id: store.generateId('qna'),
            category: '보안·개인정보',
            question: '강연에서 다룬 안전·개인정보 수칙 중 가장 먼저 챙겨야 할 부분은 무엇인가요?',
            answer:
              '실명, 연락처, 사진 등 개인을 알아볼 수 있는 민감 정보는 절대 그대로 입력하거나 공유하지 말고, 항상 비식별화 및 사실 여부 교차 확인을 거치는 것입니다.'
          },
          {
            id: store.generateId('qna'),
            category: '기타',
            question: '오늘 강연 자료나 추가 참고 사례는 어디서 다시 볼 수 있나요?',
            answer:
              '연수 종료 후 안내드리는 사후 설문에 참여해 주시면, 오늘 강연 슬라이드 요약본과 추천 참고 자료 링크를 함께 공유해 드립니다.'
          },
          aud.qnaExtra
        ];

    store.setSection('script', { sections: sections, qna: qna });

    // 3. 실습 워크시트 (타임테이블에 실습이 있을 때만 생성, 없으면 빈 배열 0분)
    if (timing.hasPractice) {
      var wd = timing.wsDurations;
      var worksheets = [
        {
          id: store.generateId('ws'),
          order: 1,
          title: hints.practice1Title,
          tool: hints.sampleTool,
          duration: wd[0],
          objective: aud.label + ' (' + lvl + ') 눈높이에 맞춰 "' + topic + '"의 첫 번째 핵심 활동을 완성합니다.',
          promptTemplate:
            '[' + aud.label + ' · ' + lvl + ' 실습 가이드]\n' +
            '주제: ' + topic + '\n' +
            '대상 맥락: ' + aud.contextName + '\n' +
            '요청 내용: 위 주제와 관련해 오늘 내가 바로 적용해 볼 수 있는 핵심 계획 3가지를 표로 정리해 주세요.',
          checklist: [
            { id: store.generateId('chk'), text: '활동 목표와 준비 내용 확인하기', done: false },
            { id: store.generateId('chk'), text: '내 상황에 맞게 빈칸/조건을 바꾸어 실행하기', done: false },
            { id: store.generateId('chk'), text: '결과물을 읽어보고 어색한 부분 수정하기', done: false }
          ]
        },
        {
          id: store.generateId('ws'),
          order: 2,
          title: hints.practice2Title,
          tool: hints.sampleTool,
          duration: wd[1],
          objective: hints.domainName + ' 상황에 맞춰 내용을 한 단계 더 구체적으로 발전시킵니다.',
          promptTemplate:
            '방금 작성한 "' + topic + '" 결과물을 ' + aud.label + ' 입장에서 실제로 바로 쓸 수 있도록\n' +
            '구체적인 예시 2가지와 주의사항 체크리스트를 덧붙여 보완해 주세요.',
          checklist: [
            { id: store.generateId('chk'), text: '1번 활동 결과에 구체적 예시 추가하기', done: false },
            { id: store.generateId('chk'), text: '안전·개인정보·사실 여부 최종 점검하기', done: false }
          ]
        },
        {
          id: store.generateId('ws'),
          order: 3,
          title: hints.practice3Title,
          tool: '실천 다짐 카드',
          duration: wd[2],
          objective: '오늘 배운 "' + topic + '"을(를) 내일부터 꾸준히 이어갈 나만의 실천 약속을 정리합니다.',
          promptTemplate:
            '오늘 "' + topic + '" 연수에서 배운 내용을 바탕으로,\n' +
            '내일 당장 실천할 작은 행동 1가지와 1주일 뒤 점검 질문을 3줄로 정리해 주세요.',
          checklist: [
            { id: store.generateId('chk'), text: '내일 당장 실행할 1가지 약속 적기', done: false },
            { id: store.generateId('chk'), text: '옆 사람(또는 가족/동료)과 한 줄 소감 나누기', done: false }
          ]
        }
      ];
      store.setSection('worksheet', worksheets);
    } else {
      store.setSection('worksheet', []);
    }

    // 4. 사후 설문지 (대상·주제 맞춤형 6문항)
    var survey = [
      {
        id: store.generateId('q'),
        order: 1,
        type: 'likert',
        question: '이번 "' + topic + '" 프로그램(' + aud.label + ' 대상)의 전반적인 내용에 만족하십니까?',
        required: true,
        options: ['매우 그렇지 않다', '그렇지 않다', '보통이다', '그렇다', '매우 그렇다'],
        helpText: '1점(매우 그렇지 않다) ~ 5점(매우 그렇다) 중 선택해 주세요.'
      },
      {
        id: store.generateId('q'),
        order: 2,
        type: 'likert',
        question: '내용의 수준(' + lvl + ')과 진행 시간(' + timing.total + '분)은 적절했습니까?',
        required: true,
        options: ['매우 그렇지 않다', '그렇지 않다', '보통이다', '그렇다', '매우 그렇다'],
        helpText: ''
      },
      {
        id: store.generateId('q'),
        order: 3,
        type: 'likert',
        question: '오늘 배운 내용을 ' + aud.surveyApplyTarget + '에 적용해 볼 의향이 있으십니까?',
        required: true,
        options: ['매우 그렇지 않다', '그렇지 않다', '보통이다', '그렇다', '매우 그렇다'],
        helpText: ''
      },
      {
        id: store.generateId('q'),
        order: 4,
        type: 'multiple',
        question: '이번 시간에서 가장 도움이 되었던 부분을 모두 선택해 주세요.',
        required: true,
        options: [
          topic + ' 핵심 개념과 쉬운 설명',
          '실제 사례와 주의사항 안내',
          timing.hasPractice ? '직접 해보는 실습 워크시트 활동' : '질의응답 및 핵심 정리',
          '앞으로 바로 쓸 수 있는 실천 팁'
        ],
        helpText: '복수 선택이 가능합니다.'
      },
      {
        id: store.generateId('q'),
        order: 5,
        type: 'single',
        question: '다음에 ' + aud.label + ' 대상으로 더 다뤄주었으면 하는 주제는 무엇인가요?',
        required: false,
        options: [
          topic + ' 심화 활용 및 사례 나눔',
          '기초부터 차근차근 배우는 실전 특강',
          '안전·윤리 및 소통 역량 강화',
          '기타 (아래 서술형에 작성)'
        ],
        helpText: ''
      },
      {
        id: store.generateId('q'),
        order: 6,
        type: 'text',
        question: '오늘 참여 소감이나 앞으로 바라는 점을 자유롭게 적어주세요.',
        required: false,
        options: [],
        helpText: '소중한 의견은 다음 프로그램 준비에 적극 반영하겠습니다.'
      }
    ];
    store.setSection('survey', survey);

    return timing;
  }

  /**
   * [2단계] 제미나이(Gemini) / ChatGPT 웹에 그대로 붙여넣을 수 있는
   * 고품질·풍부한 분량의 JSON 생성용 프롬프트 문자열을 만들어 반환합니다.
   */
  function buildAIPrompt(topic, audience, level, targetMinutes, store, extraNote) {
    var aud = getAudienceProfile(audience);
    var safeTopic = String(topic || '').trim() || aud.defaultTopic;
    var safeLevel = level || '기본';
    var safeMinutes = Number(targetMinutes) || 90;
    var note = String(extraNote || '').trim();
    var timing = store ? splitMinutesByTimetable(store, safeMinutes) : {
      hasPractice: true,
      slideTotal: Math.round(safeMinutes * 0.5),
      worksheetTotal: safeMinutes - Math.round(safeMinutes * 0.5)
    };

    var timeRuleLines = timing.hasPractice
      ? [
          '  * slides 배열의 모든 duration(분) 합계 = 정확히 ' + timing.slideTotal + '분',
          '  * worksheet 배열의 모든 duration(분) 합계 = 정확히 ' + timing.worksheetTotal + '분',
          '  * 두 합계의 총합 = ' + safeMinutes + '분'
        ]
      : [
          '  * 현재 타임테이블이 [도입·이론 중심(실습 없음)]으로 설정되어 있습니다.',
          '  * slides 배열의 모든 duration(분) 합계 = 정확히 ' + safeMinutes + '분',
          '  * worksheet 배열 = 반드시 빈 배열 [] 로 출력하세요 (총 0분).'
        ];

    var recommendedSlidesCount = safeMinutes <= 30 ? '5~6장' : (safeMinutes <= 60 ? '6~8장' : '8~10장');

    return [
      '당신은 대한민국 초·중·고 교육 현장(' + aud.label + ' 대상)의 최고 수준 전문 연수 기획자이자 베테랑 강사입니다.',
      '단순 요약이나 뻔한 일반론을 피하고, 실제 현장에서 즉시 활용할 수 있을 만큼 구체적이고 풍부한 내용으로 JSON 데이터만 순수하게 출력해 주세요.',
      '',
      '[프로그램 조건]',
      '- 주제: ' + safeTopic,
      '- 대상: ' + aud.label + ' (호칭은 "' + aud.greeting + '" 등 ' + aud.label + ' 눈높이에 맞게 작성)',
      '- 수준: ' + safeLevel + ' (입문/기본/심화 중 해당 수준에 맞춰 용어·난이도·사례 깊이 조절)',
      '- 전체 강의 시간: ' + safeMinutes + '분',
      note ? '- 강조할 포인트 / 추가 요청: ' + note : '',
      '- 시간 배분 규칙(매우 중요):',
      timeRuleLines.join('\n'),
      '',
      '[콘텐츠 풍부화 필수 기준]',
      '1. slides (' + recommendedSlidesCount + '):',
      '   - keyMessage에는 단순 키워드가 아니라 핵심 문장 3~4개 + 실제 학교/가정 현장의 구체적 상황 예시 또는 비교 포인트를 반드시 포함하세요.',
      '   - visualGuide에는 "2단 비교 카드", "3단계 프로세스 다이어그램", "신호등 체크리스트", "대화 말풍선 예시" 등 구체적 시각 배치와 강조 색상을 적어주세요.',
      '   - speakerNote에는 해당 화면에서 청중에게 던질 상호작용 질문 1개와 강조 멘트를 2~3문장으로 적어주세요.',
      '2. script.sections (도입·핵심 설명·' + (timing.hasPractice ? '실습 안내·' : '') + '마무리):',
      '   - 요약문이 아니라, 강사가 마이크를 잡고 그대로 읽을 수 있는 자연스러운 구어체 대본을 각 구간당 3~5문단(충분한 분량)으로 작성하세요.',
      '   - 청중 공감 질문, 실제 에피소드/비유, 다음 흐름으로 자연스럽게 넘어가는 연결 멘트를 포함하세요.',
      '3. script.qna (최소 5~6개):',
      '   - 현장에서 ' + aud.label + '이(가) 실제로 가장 많이 묻거나 난처해하는 현실적인 질문 5~6개와, 구체적 대안이 담긴 모범 답변(각 3~4문장)을 작성하세요.',
      timing.hasPractice
        ? '4. worksheet (3~4개 과제):\n   - 각 과제마다 복사해서 바로 쓸 수 있는 5~8줄 분량의 구체적 프롬프트/실습 시나리오(promptTemplate)와 단계별 체크리스트 4~5개를 포함하세요.'
        : '4. worksheet: 실습 없음 구성이므로 빈 배열 [] 로 출력하세요.',
      '5. survey (6~7문항):',
      '   - 전반적 만족도, 난이도/시간 적절성, 현장 적용 의향(리커트 5점) + 유익했던 영역(다중선택) + 희망 후속 주제(단일선택) + 자유 의견(서술형)을 모두 포함하세요.',
      '',
      '[출력 규칙]',
      '1. 설명이나 인사말 없이 반드시 유효한 JSON 객체 하나만 ```json ... ``` 코드블록으로 출력하세요.',
      '2. 아래 JSON 키 이름과 값 타입을 정확히 지켜주세요.',
      '',
      '```json',
      '{',
      '  "slides": [',
      '    {',
      '      "phase": "도입 | 이론 | 실습 안내 | 마무리 중 하나",',
      '      "title": "슬라이드 제목",',
      '      "duration": 5,',
      '      "keyMessage": "발표 화면 핵심 텍스트 (줄바꿈 \\n 사용 가능)",',
      '      "visualGuide": "시각 자료/레이아웃 배치 가이드",',
      '      "speakerNote": "발표자 참고 메모"',
      '    }',
      '  ],',
      '  "script": {',
      '    "sections": [',
      '      {',
      '        "stage": "도입 | 핵심 설명 | 실습 안내 | 마무리 중 하나",',
      '        "title": "대본 구간 제목",',
      '        "duration": 10,',
      '        "scriptText": "실제 강연용 구어체 대본",',
      '        "tip": "발화 팁 / 강조 포인트"',
      '      }',
      '    ],',
      '    "qna": [',
      '      {',
      '        "category": "보안·개인정보 | 수업 적용 | 업무 경감 | 도구·비용 | 기타 중 하나",',
      '        "question": "예상 질문",',
      '        "answer": "모범 답변"',
      '      }',
      '    ]',
      '  },',
      '  "worksheet": ' + (timing.hasPractice ? '[' : '[]'),
      timing.hasPractice ? '    {' : '',
      timing.hasPractice ? '      "title": "실습 과제 제목",' : '',
      timing.hasPractice ? '      "tool": "활용 도구명",' : '',
      timing.hasPractice ? '      "duration": 15,' : '',
      timing.hasPractice ? '      "objective": "실습 목표 한 줄 요약",' : '',
      timing.hasPractice ? '      "promptTemplate": "대상자가 바로 따라 할 지시문/프롬프트",' : '',
      timing.hasPractice ? '      "checklist": ["단계 1 설명", "단계 2 설명", "단계 3 설명"]' : '',
      timing.hasPractice ? '    }' : '',
      timing.hasPractice ? '  ],' : '',
      '  "survey": [',
      '    {',
      '      "type": "likert | single | multiple | text 중 하나",',
      '      "question": "설문 문항 질문",',
      '      "required": true,',
      '      "options": ["선택지1", "선택지2", "선택지3", "선택지4", "선택지5"],',
      '      "helpText": "보조 안내 문구 (없으면 빈 문자열)"',
      '    }',
      '  ]',
      '}',
      '```'
    ].filter(function (line) { return line !== ''; }).join('\n');
  }

  /**
   * [2단계] 사용자가 붙여넣은 텍스트에서 JSON을 추출하고 스키마를 검증한 뒤
   * store의 4개 모듈 데이터로 안전하게 변환·저장합니다.
   */
  function applyAIJsonString(store, rawText, topic, audience, level, targetMinutes) {
    var text = String(rawText || '').trim();
    if (!text) {
      throw new Error('붙여넣은 JSON 내용이 비어 있습니다.');
    }

    // 실수로 2-1의 프롬프트 원문을 그대로 2-2에 붙여넣은 경우 친절하게 안내
    if (text.indexOf('[프로그램 조건]') !== -1 || text.indexOf('[콘텐츠 풍부화 필수 기준]') !== -1 || text.indexOf('"선택지1", "선택지2"') !== -1) {
      throw new Error('프롬프트 원문을 붙여넣으셨습니다! 복사한 프롬프트는 먼저 제미나이(gemini.google.com)나 ChatGPT에 붙여넣어 실행한 뒤, AI가 새로 만들어 준 결과(JSON)만 여기에 붙여넣어 주세요.');
    }

    var fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fenceMatch && fenceMatch[1]) {
      text = fenceMatch[1].trim();
    } else {
      var firstBrace = text.indexOf('{');
      var lastBrace = text.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        text = text.slice(firstBrace, lastBrace + 1);
      }
    }

    // AI가 가끔 출력하는 객체/배열 끝의 후행 쉼표(, } 또는 , ]) 자동 보정
    text = text.replace(/,\s*([}\]])/g, '$1');

    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      throw new Error('JSON 문법이 올바르지 않습니다. 제미나이/ChatGPT가 생성한 응답 전체(중괄호 { ... } 포함)를 다시 복사해 주세요.');
    }

    if (!parsed || typeof parsed !== 'object') {
      throw new Error('최상위 데이터는 JSON 객체({ ... })여야 합니다.');
    }

    var validSlidePhases = ['도입', '이론', '실습 안내', '마무리'];
    var validScriptStages = ['도입', '핵심 설명', '실습 안내', '마무리'];
    var validQnaCategories = ['보안·개인정보', '수업 적용', '업무 경감', '도구·비용', '기타'];
    var validSurveyTypes = ['likert', 'single', 'multiple', 'text'];
    var defaultLikert = ['매우 그렇지 않다', '그렇지 않다', '보통이다', '그렇다', '매우 그렇다'];

    var appliedCount = 0;
    var prevTb = store.getTimetableBreakdown();
    var nextMins = Number(targetMinutes) || store.getMeta().targetMinutes;

    store.updateMeta({
      topic: String(topic || '').trim() || store.getMeta().topic,
      audience: audience || store.getMeta().audience || '교직원',
      level: level || store.getMeta().level,
      targetMinutes: nextMins
    });

    if (prevTb.totalMinutes > 0 && !prevTb.hasPractice) {
      store.applyLectureOnlyTimetable(nextMins);
    } else {
      store.applyRecommendedTimetable(nextMins);
    }

    if (Array.isArray(parsed.slides) && parsed.slides.length > 0) {
      var normalizedSlides = parsed.slides.map(function (s, idx) {
        var phase = validSlidePhases.indexOf(s.phase) !== -1 ? s.phase : '이론';
        return {
          id: store.generateId('slide'),
          phase: phase,
          title: String(s.title || ('슬라이드 ' + (idx + 1))),
          duration: Math.max(1, Number(s.duration) || 5),
          keyMessage: String(s.keyMessage || ''),
          visualGuide: String(s.visualGuide || ''),
          speakerNote: String(s.speakerNote || '')
        };
      });
      store.setSection('slides', normalizedSlides);
      appliedCount += 1;
    }

    if (parsed.script && typeof parsed.script === 'object') {
      var rawSections = Array.isArray(parsed.script.sections) ? parsed.script.sections : [];
      var rawQna = Array.isArray(parsed.script.qna) ? parsed.script.qna : [];
      var normalizedScript = {
        sections: rawSections.map(function (sec, idx) {
          var stage = validScriptStages.indexOf(sec.stage) !== -1 ? sec.stage : '핵심 설명';
          return {
            id: store.generateId('sec'),
            stage: stage,
            title: String(sec.title || ('대본 구간 ' + (idx + 1))),
            duration: Math.max(1, Number(sec.duration) || 10),
            scriptText: String(sec.scriptText || ''),
            tip: String(sec.tip || '')
          };
        }),
        qna: rawQna.map(function (item, idx) {
          var cat = validQnaCategories.indexOf(item.category) !== -1 ? item.category : '기타';
          return {
            id: store.generateId('qna'),
            category: cat,
            question: String(item.question || ('예상 질문 ' + (idx + 1))),
            answer: String(item.answer || '')
          };
        })
      };
      store.setSection('script', normalizedScript);
      appliedCount += 1;
    }

    if (Array.isArray(parsed.worksheet)) {
      var normalizedWs = parsed.worksheet.map(function (w, idx) {
        var rawChecks = Array.isArray(w.checklist) ? w.checklist : [];
        var checklist = rawChecks.map(function (chk) {
          if (typeof chk === 'string') {
            return { id: store.generateId('chk'), text: chk, done: false };
          }
          return {
            id: store.generateId('chk'),
            text: String((chk && chk.text) || ''),
            done: Boolean(chk && chk.done)
          };
        }).filter(function (c) { return c.text.trim() !== ''; });

        return {
          id: store.generateId('ws'),
          order: idx + 1,
          title: String(w.title || ('실습 ' + (idx + 1))),
          tool: String(w.tool || '연수 도구'),
          duration: Math.max(1, Number(w.duration) || 15),
          objective: String(w.objective || ''),
          promptTemplate: String(w.promptTemplate || ''),
          checklist: checklist
        };
      });
      store.setSection('worksheet', normalizedWs);
      appliedCount += 1;
    }

    if (Array.isArray(parsed.survey) && parsed.survey.length > 0) {
      var normalizedSurvey = parsed.survey.map(function (q, idx) {
        var type = validSurveyTypes.indexOf(q.type) !== -1 ? q.type : 'likert';
        var options = Array.isArray(q.options) ? q.options.map(String) : [];
        if (type === 'likert' && options.length !== 5) {
          options = defaultLikert.slice();
        }
        return {
          id: store.generateId('q'),
          order: idx + 1,
          type: type,
          question: String(q.question || ('설문 문항 ' + (idx + 1))),
          required: q.required !== false,
          options: options,
          helpText: String(q.helpText || '')
        };
      });
      store.setSection('survey', normalizedSurvey);
      appliedCount += 1;
    }

    if (appliedCount === 0) {
      throw new Error('유효한 모듈 데이터(slides, script, worksheet, survey)를 찾지 못했습니다.');
    }

    return appliedCount;
  }

  /**
   * 맞춤 생성 전용 모달 UI를 열고 1단계 -> 2단계 이벤트를 연결합니다.
   */
  function openModal() {
    var store = global.TrainingStore;
    var app = global.TrainingApp;
    var shell = global.TrainingShell;
    if (!store || !app || !shell) return;

    var backdrop = document.getElementById('generator-modal-backdrop');
    if (!backdrop) return;

    var meta = store.getMeta();
    var topicInput = document.getElementById('gen-topic-input');
    var audienceSelect = document.getElementById('gen-audience-select');
    var levelSelect = document.getElementById('gen-level-select');
    var minutesSelect = document.getElementById('gen-minutes-select');
    var timetableBadge = document.getElementById('gen-timetable-badge');
    var extraNoteInput = document.getElementById('gen-extra-note-input');
    var promptBox = document.getElementById('gen-ai-prompt-box');
    var jsonInput = document.getElementById('gen-ai-json-input');
    var errorBox = document.getElementById('gen-error-box');

    if (topicInput) topicInput.value = meta.topic || '';
    if (audienceSelect) audienceSelect.value = meta.audience || '교직원';
    if (levelSelect) levelSelect.value = meta.level || '기본';
    if (minutesSelect) minutesSelect.value = String(meta.targetMinutes || 90);
    if (jsonInput) jsonInput.value = '';
    if (errorBox) {
      errorBox.textContent = '';
      errorBox.classList.add('hidden');
    }

    function refreshPreviewAndNotice() {
      var t = topicInput ? topicInput.value : meta.topic;
      var a = audienceSelect ? audienceSelect.value : (meta.audience || '교직원');
      var l = levelSelect ? levelSelect.value : meta.level;
      var m = minutesSelect ? Number(minutesSelect.value) : meta.targetMinutes;

      var timing = splitMinutesByTimetable(store, m);
      if (timetableBadge) {
        if (!timing.hasPractice) {
          timetableBadge.textContent =
            '현재 타임테이블 구성: 도입·이론 중심 (실습 없음) -> 슬라이드 ' + timing.slideTotal + '분 (100%) + 실습 0분으로 생성됩니다.';
        } else {
          timetableBadge.textContent =
            '현재 타임테이블 구성: 표준형 (실습 포함) -> 슬라이드 ' + timing.slideTotal + '분 + 실습 ' + timing.worksheetTotal + '분 (총 ' + timing.total + '분)으로 생성됩니다.';
        }
      }

      if (promptBox) {
        var extra = extraNoteInput ? extraNoteInput.value : '';
        promptBox.value = buildAIPrompt(t, a, l, m, store, extra);
      }
    }

    refreshPreviewAndNotice();

    if (topicInput) topicInput.oninput = refreshPreviewAndNotice;
    if (audienceSelect) audienceSelect.onchange = refreshPreviewAndNotice;
    if (levelSelect) levelSelect.onchange = refreshPreviewAndNotice;
    if (minutesSelect) minutesSelect.onchange = refreshPreviewAndNotice;
    if (extraNoteInput) {
      extraNoteInput.oninput = refreshPreviewAndNotice;
      extraNoteInput.onkeydown = function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          var applyNoteBtnEl = document.getElementById('btn-gen-apply-note');
          if (applyNoteBtnEl) applyNoteBtnEl.click();
        }
      };
    }

    // [2-1 보조] 추가 요청 '프롬프트에 반영' 버튼 클릭 시 시각적 하이라이트 + 토스트 피드백
    var applyNoteBtn = document.getElementById('btn-gen-apply-note');
    if (applyNoteBtn) {
      applyNoteBtn.onclick = function () {
        refreshPreviewAndNotice();
        var extra = extraNoteInput ? extraNoteInput.value.trim() : '';
        if (promptBox) {
          promptBox.style.borderColor = 'var(--primary)';
          promptBox.style.boxShadow = '0 0 0 3px var(--primary-soft)';
          setTimeout(function () {
            promptBox.style.borderColor = '';
            promptBox.style.boxShadow = '';
          }, 900);
        }
        if (extra) {
          app.showToast('추가 요청("' + extra + '")이 아래 프롬프트에 반영되었습니다! 이제 "프롬프트 복사"를 누르세요.', 'success');
        } else {
          app.showToast('현재 조건으로 프롬프트를 최신화했습니다.', 'info');
        }
      };
    }

    function close() {
      backdrop.classList.add('hidden');
    }

    var closeBtn = document.getElementById('gen-modal-close');
    if (closeBtn) closeBtn.onclick = close;
    backdrop.onclick = function (e) {
      if (e.target === backdrop) close();
    };

    // [1단계] 즉시 기본 패키지 생성 (모달은 유지해 바로 2단계로 이어갈 수 있음)
    var runTemplateBtn = document.getElementById('btn-gen-run-template');
    if (runTemplateBtn) {
      runTemplateBtn.onclick = function () {
        var t = topicInput ? topicInput.value.trim() : '';
        if (!t) {
          if (errorBox) {
            errorBox.textContent = '연수 주제를 먼저 입력해 주세요. (예: 학교폭력 예방, AI 활용 수업 등)';
            errorBox.classList.remove('hidden');
          }
          if (topicInput) topicInput.focus();
          return;
        }
        if (errorBox) errorBox.classList.add('hidden');

        var a = audienceSelect ? audienceSelect.value : '교직원';
        var l = levelSelect ? levelSelect.value : '기본';
        var m = minutesSelect ? Number(minutesSelect.value) : 90;

        generateBySmartTemplate(store, t, a, l, m);
        shell.syncTopbar(store);
        app.renderCurrentTab();
        refreshPreviewAndNotice();
        app.showToast('1단계 완료! "' + a + '" 대상 기본 패키지가 생성되었습니다. (아래 2단계로 AI 고도화 가능)', 'success');
      };
    }

    // [2-1] AI 프롬프트 복사
    var copyPromptBtn = document.getElementById('btn-gen-copy-prompt');
    if (copyPromptBtn) {
      copyPromptBtn.onclick = function () {
        var textToCopy = promptBox ? promptBox.value : '';
        if (!textToCopy) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(textToCopy).then(function () {
            app.showToast('제미나이/ChatGPT용 프롬프트가 복사되었습니다!', 'success');
          }).catch(function () {
            promptBox.select();
            document.execCommand('copy');
            app.showToast('프롬프트가 복사되었습니다!', 'success');
          });
        } else {
          promptBox.select();
          document.execCommand('copy');
          app.showToast('프롬프트가 복사되었습니다!', 'success');
        }
      };
    }

    // [2-2] AI JSON 결과 일괄 적용
    var applyJsonBtn = document.getElementById('btn-gen-apply-json');
    if (applyJsonBtn) {
      applyJsonBtn.onclick = function () {
        var t = topicInput ? topicInput.value.trim() : meta.topic;
        var a = audienceSelect ? audienceSelect.value : (meta.audience || '교직원');
        var l = levelSelect ? levelSelect.value : meta.level;
        var m = minutesSelect ? Number(minutesSelect.value) : meta.targetMinutes;
        var raw = jsonInput ? jsonInput.value : '';

        try {
          var count = applyAIJsonString(store, raw, t, a, l, m);
          shell.syncTopbar(store);
          app.renderCurrentTab();
          close();
          app.showToast('2단계 완료! AI 결과가 ' + count + '개 모듈에 일괄 적용되었습니다.', 'success');
        } catch (err) {
          if (errorBox) {
            errorBox.textContent = err.message || 'JSON 적용 중 오류가 발생했습니다.';
            errorBox.classList.remove('hidden');
          }
        }
      };
    }

    backdrop.classList.remove('hidden');
  }

  global.TrainingGenerator = {
    openModal: openModal,
    generateBySmartTemplate: generateBySmartTemplate,
    buildAIPrompt: buildAIPrompt,
    applyAIJsonString: applyAIJsonString
  };
})(window);
