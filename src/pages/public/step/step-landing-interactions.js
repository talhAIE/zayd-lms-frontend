import { mountStepStories } from './step-story-interactions';
import { mountStepPractice } from './step-practice-interactions';
import { mountStepHeroMotion } from './step-hero-motion';
import { mountStepComparison } from './step-comparison-motion';
import { mountStepPersonas } from './step-persona-motion';
import { mountStepLayers } from './step-layer-motion';
import { mountStepAnswerRewards } from './step-answer-rewards';
import { mountStepReport } from './step-report-motion';
import { mountStepJourney } from './step-journey-motion';
import { mountStepPaths } from './step-path-motion';
import { mountStepDates } from './step-date-motion';
/** Reference interactions, scoped to the STEP route and disposed on navigation. */
export function mountStepLanding(root) {
  const controller = new AbortController();
  let disposed = false;
  let ownsSpeech = false;
  let practiceView;
  const document = {
    getElementById: id => root.querySelector('[id="' + id + '"]'),
    querySelectorAll: selector => root.querySelectorAll(selector),
    createElement: tag => root.ownerDocument.createElement(tag)
  };
  function setListeningState(playing) {
    const button = document.getElementById('playBtn');
    const wave = document.getElementById('wave');
    if (button) {
      button.classList.toggle('playing', playing);
      button.setAttribute('aria-label', playing ? 'إيقاف المقطع مؤقتًا' : 'تشغيل المقطع الصوتي');
      button.setAttribute('aria-pressed', String(playing));
      button.innerHTML = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">' + (playing ? '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>' : '<path d="M8 5.5v13l11-6.5z"/>') + '</svg>';
    }
    if (wave) wave.classList.toggle('playing-wave', playing);
  }

  // قائمة الجوال
  var burger = document.getElementById('burger');
  var mainNav = document.getElementById('mainNav');
  burger.addEventListener('click', function () {
    var open = mainNav.classList.toggle('open');
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  }, {
    signal: controller.signal
  });
  mainNav.addEventListener('click', function (e) {
    if (e.target.closest('a')) {
      mainNav.classList.remove('open');
      burger.setAttribute('aria-expanded', 'false');
    }
  }, {
    signal: controller.signal
  });

  // ===== نموذج المدرّس الذكي التفاعلي =====
  var explanations = {
    a: {
      ok: false,
      verdict: 'ليست الإجابة الصحيحة — وإليك السبب',
      text: 'اخترت «starts» لأن الجملة تبدو وكأنها تتحدث عن الحاضر، لكن انتبه: «arrived» فعل ماضٍ، وهو يحكم زمن الجملة كلها. المحاضرة بدأت قبل وصولنا، أي أن عندنا حدثين في الماضي، والأسبق منهما يأخذ صيغة الماضي التام: «had already started».'
    },
    b: {
      ok: false,
      verdict: 'ليست الإجابة الصحيحة — وإليك السبب',
      text: '«will start» تتحدث عن المستقبل، لكن الجملة كلها في الماضي: «arrived» تعني أننا وصلنا وانتهى الأمر. والمحاضرة بدأت قبل وصولنا، فالحدث الأسبق في الماضي يأخذ الماضي التام: «had already started».'
    },
    c: {
      ok: true,
      verdict: 'أحسنت! وإليك لماذا هي صحيحة',
      text: 'عندنا حدثان في الماضي: المحاضرة بدأت أولًا، ثم وصلنا نحن. عبارة «By the time» هي الدليل، والحدث الأسبق يأخذ الماضي التام «had + التصريف الثالث». كلمة «already» تؤكد أن البدء حدث قبل وصولنا فعلًا.'
    },
    d: {
      ok: false,
      verdict: 'ليست الإجابة الصحيحة — وإليك السبب',
      text: '«start» فعل في صورته الأساسية، لا يناسب جملة ماضية ولا فاعلًا مفردًا مثل «the lecture». الجملة فيها حدثان في الماضي، والأسبق — بدء المحاضرة — يأخذ الماضي التام: «had already started».'
    }
  };
  var chipAnswers = {
    why: 'سؤال ممتاز! «started» وحدها توحي بأن البدء والوصول حدثا في اللحظة نفسها أو بالتتابع العادي، لكن «By the time we arrived» تعني أن الوصول جاء بعد أن اكتمل البدء. الماضي التام «had started» يرسم هذا الترتيب بوضوح: حدثٌ اكتمل قبل حدثٍ ماضٍ آخر.',
    example: 'مثال آخر بنفس الفكرة: <span class="en">When I reached the station, the train had already left.</span> القطار غادر أولًا (had left)، ثم وصلت أنا (reached). لاحظ أن الدليل دائمًا حدثان في الماضي وأحدهما أسبق.',
    retry: 'جرّب الآن بنفسك: <span class="en">When I called her, she ______ dinner.</span> الخيارات: <span class="en">cooks / had already cooked / will cook</span>. فكّر: أي الحدثين حدث أولًا؟ الإجابة: <span class="en">had already cooked</span> — الطبخ اكتمل قبل المكالمة.'
  };
  var optionBtns = document.querySelectorAll('#options .option');
  var feedback = document.getElementById('feedback');
  var chipAnswer = document.getElementById('chipAnswer');
  optionBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-opt');
      if (feedback.classList.contains('show') && feedback.dataset.selected === key) {
        feedback.className = 'feedback';
        feedback.dataset.selected = '';
        optionBtns.forEach(function (button) {
          button.classList.remove('correct', 'wrong');
          button.setAttribute('aria-expanded', 'false');
        });
        chipAnswer.className = 'chip-answer';
        chipAnswer.innerHTML = '';
        return;
      }
      feedback.dataset.selected = key;
      optionBtns.forEach(function (button) {
        button.setAttribute('aria-expanded', String(button === btn));
      });
      var ex = explanations[key];
      optionBtns.forEach(function (b) {
        b.classList.remove('correct', 'wrong');
        if (b.getAttribute('data-opt') === 'c') b.classList.add('correct');
      });
      if (!ex.ok) btn.classList.add('wrong');
      feedback.className = 'feedback show ' + (ex.ok ? 'ok' : 'no');
      document.getElementById('verdictText').textContent = ex.verdict;
      document.getElementById('feedbackText').textContent = ex.text;
      document.getElementById('verdictIcon').innerHTML = ex.ok ? '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>' : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
      chipAnswer.className = 'chip-answer';
      chipAnswer.innerHTML = '';
    }, {
      signal: controller.signal
    });
  });
  document.querySelectorAll('.chip').forEach(function (chip) {
    chip.addEventListener('click', function () {
      chipAnswer.innerHTML = chipAnswers[chip.getAttribute('data-ask')];
      chipAnswer.className = 'chip-answer show';
    }, {
      signal: controller.signal
    });
  });

  // ===== مختبر أسلوب زيد: قواعد وقراءة واستماع =====
  var labOrder = ['grammar', 'reading', 'listening'];
  var labData = {
    grammar: {
      kind: 'قسم القواعد Grammar — الفاعل الحقيقي في الجملة',
      passage: '',
      question: 'The list of topics <span class="blank">______</span> on the first page.',
      options: ['is', 'are', 'were', 'have'],
      correct: 0,
      hint: '<b>تلميح:</b> اسأل: ما الفاعل الحقيقي؟ ابحث عن الاسم الرئيسي في أول الجملة، ولا تنخدع بأقرب كلمة إلى الفراغ.',
      whyOk: 'أصبت! الفاعل هو «The list» وهو مفرد، فالفعل «is». عبارة «of topics» مجرد وصف للقائمة، ولا تغيّر الفعل.',
      whyNo: 'الفاعل الحقيقي هو «The list» المفرد، لا «topics» الجمع القريبة من الفراغ. عبارة «of topics» تصف القائمة فقط، فالإجابة «is».',
      trick: 'الخدعة: واضع السؤال يضع اسمًا جمعًا «topics» بجوار الفراغ مباشرة ليجرّك إلى «are». لكن الفعل يتبع الفاعل الرئيسي «list»، لا أقرب كلمة إلى الفراغ.',
      fast: 'أسرع طريقة: غطِّ عبارة «of topics» بيدك واقرأ الجملة: «The list ___ on the first page» — ستختار «is» فورًا.'
    },
    reading: {
      kind: 'قسم فهم المقروء Reading — سؤال السبب Why',
      passage: '<div class="passage">The library stayed open later during exam week because many students asked for a quiet place to study.</div>',
      question: 'Why did the library stay open later during exam week?',
      options: ['Because students asked for a quiet place to study.', 'Because only teachers were allowed to enter.', 'Because it closed earlier than usual.', 'Because exam week was cancelled.'],
      correct: 0,
      hint: '<b>تلميح:</b> سؤال «Why» يبحث عن سبب. ابحث في النص عن الجملة التي تذكر السبب نفسه، وانتبه لكلمة «because».',
      whyOk: 'أصبت! النص يقول صراحة: «because many students asked for a quiet place to study» — هذا هو الدليل، وهو الإجابة نفسها.',
      whyNo: 'ارجع إلى جملة السبب في النص: «because many students asked for a quiet place to study». أما خيار «only teachers» فيُستبعد مرتين: كلمة «only» مبالغة، والمعلومة غير مذكورة أصلًا.',
      trick: 'الخدعة: خيار يحمل كلمة مطلقة مثل «only» ويضيف معلومة لا وجود لها في النص. في أسئلة السبب، الإجابة الصحيحة هي التي يدعمها دليل صريح، لا التي تبدو معقولة.',
      fast: 'أسرع طريقة: في سؤال «Why» اذهب مباشرة إلى كلمة «because» في النص واقرأ ما بعدها، ثم طابقها مع الخيارات واستبعد أي خيار فيه «only» أو معلومة مضافة.'
    },
    listening: {
      kind: 'قسم الاستماع Listening — سؤال السبب Why',
      passage: '<div class="audio-row"><button class="play-btn" id="playBtn" aria-label="تشغيل المقطع الصوتي"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg></button><span><b>استمع إلى الحوار</b><span>يمكنك إعادة التشغيل كما تشاء — في الاختبار الحقيقي ستسمعه مرة واحدة، فتدرّب على الالتقاط من أول مرة</span></span><span class="wave" id="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></div>',
      question: 'Why will the library close early tonight?',
      options: ['It is a public holiday.', 'The air conditioning is being repaired.', 'An exam is being held there.', 'All the books must be returned.'],
      correct: 1,
      hint: '<b>تلميح:</b> الأوقات «ten» و«eight» فخّ لتشتيتك. في أسئلة «Why» ركّز أذنك على ما يأتي بعد كلمة «because».',
      whyOk: 'أصبت! قال الموظف: «we close at eight because the air conditioning is being repaired» — السبب جاء مباشرة بعد «because».',
      whyNo: 'الأوقات في الحوار مشتّتات. السبب الحقيقي جاء بعد «because»: «the air conditioning is being repaired» أي أن التكييف قيد الإصلاح.',
      trick: 'الخدعة: في الاستماع تُزرع الأرقام والأوقات والأسماء لتخطف انتباهك، بينما الإجابة تختبئ بعد كلمات السبب: «because» و«since» و«due to». من يطارد الأرقام يضيّع السبب.',
      fast: 'أسرع طريقة: قبل تشغيل المقطع اقرأ الخيارات وحدّد كلماتها المفتاحية، وأثناء الاستماع انتظر كلمة «because» — ما بعدها هو الإجابة غالبًا.',
      transcript: 'Woman: Excuse me, what time does the library close tonight?<br>Man: Usually at ten, but tonight we close at eight because the air conditioning is being repaired.<br>Woman: Then I will return these books tomorrow morning.'
    }
  };
  var labState = {
    grammar: null,
    reading: null,
    listening: null
  };
  var labCurrent = 'grammar';
  var labKind = document.getElementById('labKind');
  var labPassage = document.getElementById('labPassage');
  var labQuestion = document.getElementById('labQuestion');
  var labOptions = document.getElementById('labOptions');
  var hintBtn = document.getElementById('hintBtn');
  var hintBox = document.getElementById('hintBox');
  var labFeedback = document.getElementById('labFeedback');
  var labNext = document.getElementById('labNext');
  var labDots = document.getElementById('labDots').children;
  var labScoreText = document.getElementById('labScoreText');
  var waitingHTML = '<span class="waiting-ic"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.6L18.5 9l-4.6 1.4L12 15l-1.9-4.6L5.5 9l4.6-1.4z"/><path d="M18.5 15.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/></svg></span><p><b>هنا تظهر تغذية المدرّس الذكي</b><br>اختر إجابتك — أو اطلب التلميح أولًا — وسترى الشرح والخدعة وأسرع طريقة للحل.</p>';
  function stopAudio() {
    if (ownsSpeech && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    ownsSpeech = false;
    var pb = document.getElementById('playBtn');
    var wv = document.getElementById('wave');
    setListeningState(false);
    if (wv) wv.classList.remove('playing-wave');
  }
  function playListening() {
    var pb = document.getElementById('playBtn');
    var wv = document.getElementById('wave');
    if (!('speechSynthesis' in window)) {
      hintBox.innerHTML = '<b>ملحوظة:</b> متصفحك لا يدعم تشغيل الصوت هنا. يمكنك قراءة نص الحوار أدناه ثم متابعة السؤال.';
      hintBox.innerHTML += '<div class="transcript show">' + labData.listening.transcript + '</div>';
      hintBox.className = 'hint-box show';
      hintBtn.setAttribute('aria-expanded', 'true');
      return;
    }
    if (ownsSpeech && window.speechSynthesis.speaking) {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
        setListeningState(true);
      } else {
        window.speechSynthesis.pause();
        setListeningState(false);
      }
      return;
    }
    ownsSpeech = true;
    var lines = ['Excuse me, what time does the library close tonight?', 'Usually at ten, but tonight we close at eight because the air conditioning is being repaired.', 'Then I will return these books tomorrow morning.'];
    var voices = window.speechSynthesis.getVoices().filter(function (v) {
      return v.lang && v.lang.indexOf('en') === 0;
    });
    setListeningState(true);
    if (wv) wv.classList.add('playing-wave');
    lines.forEach(function (line, i) {
      var u = new SpeechSynthesisUtterance(line);
      u.lang = 'en-US';
      u.rate = 0.95;
      if (voices.length) u.voice = voices[i % Math.min(voices.length, 2)];
      if (i === lines.length - 1) u.onend = stopAudio;
      u.onerror = function () {
        stopAudio();
        if (!disposed) {
          hintBox.innerHTML = '<b>نص الحوار:</b><div class="transcript show">' + labData.listening.transcript + '</div>';
          hintBox.className = 'hint-box show';
          hintBtn.setAttribute('aria-expanded', 'true');
        }
      };
      window.speechSynthesis.speak(u);
    });
  }
  function renderLab() {
    var q = labData[labCurrent];
    var answered = labState[labCurrent];
    labKind.textContent = q.kind;
    labPassage.innerHTML = q.passage;
    labQuestion.innerHTML = q.question;
    hintBox.className = 'hint-box';
    hintBox.innerHTML = '';
    hintBtn.setAttribute('aria-expanded', 'false');
    var letters = ['A', 'B', 'C', 'D'];
    labOptions.innerHTML = '';
    q.options.forEach(function (opt, i) {
      var b = document.createElement('button');
      b.className = 'lab-option';
      b.innerHTML = '<span class="letter">' + letters[i] + '</span>' + opt;
      if (answered !== null) {
        b.disabled = true;
        if (i === q.correct) b.classList.add('correct');else if (i === answered.chosen) b.classList.add('wrong');
      } else {
        b.addEventListener('click', function () {
          answerLab(i);
        }, {
          signal: controller.signal
        });
      }
      labOptions.appendChild(b);
    });
    var pb = document.getElementById('playBtn');
    if (pb) pb.addEventListener('click', playListening, {
      signal: controller.signal
    });
    if (answered !== null) showLabFeedback();else {
      labFeedback.className = 'lab-feedback';
      labFeedback.innerHTML = waitingHTML;
      labNext.className = 'btn btn-dark lab-next';
    }
    updateLabScore();
    if (practiceView) practiceView.updateLab();
    setListeningState(ownsSpeech && 'speechSynthesis' in window && window.speechSynthesis.speaking && !window.speechSynthesis.paused);
  }
  function answerLab(i) {
    labState[labCurrent] = {
      chosen: i,
      ok: i === labData[labCurrent].correct
    };
    document.querySelectorAll('.lab-tab').forEach(function (t) {
      if (t.getAttribute('data-q') === labCurrent) t.classList.add('done');
    });
    renderLab();
  }
  function showLabFeedback() {
    var q = labData[labCurrent];
    var a = labState[labCurrent];
    labFeedback.className = 'lab-feedback filled' + (a.ok ? '' : ' miss');
    var html = '<p class="verdict">' + (a.ok ? 'إجابة صحيحة — والآن افهم لماذا' : 'ليست الإجابة الصحيحة — وهنا الدرس') + '</p>' + '<p class="why">' + (a.ok ? q.whyOk : q.whyNo) + '</p>' + '<div class="trick-box"><p class="lbl">الخدعة في هذا السؤال</p><p>' + q.trick + '</p></div>' + '<div class="fast-box"><p class="lbl">أسرع طريقة يوم الاختبار</p><p>' + q.fast + '</p></div>';
    if (q.transcript) html += '<div class="transcript show"><p class="lbl">نص الحوار كاملًا</p><p>' + q.transcript + '</p></div>';
    labFeedback.innerHTML = html;
    var remaining = labOrder.filter(function (k) {
      return labState[k] === null;
    });
    if (remaining.length) {
      var names = {
        grammar: 'سؤال القواعد',
        reading: 'سؤال القراءة',
        listening: 'سؤال الاستماع'
      };
      labNext.textContent = 'التالي: ' + names[remaining[0]];
      labNext.className = 'btn btn-dark lab-next show';
      labNext.onclick = function () {
        switchLab(remaining[0]);
      };
    } else {
      labNext.className = 'btn btn-dark lab-next';
    }
  }
  function updateLabScore() {
    var done = 0,
      score = 0;
    labOrder.forEach(function (k, i) {
      var s = labState[k];
      labDots[i].className = s === null ? '' : s.ok ? 'hit' : 'miss';
      if (s !== null) {
        done++;
        if (s.ok) score++;
      }
    });
    labScoreText.textContent = 'أجبت عن ' + done + ' من 3 أسئلة' + (done ? ' · الصحيح: ' + score : '');
    var finish = document.getElementById('labFinish');
    if (done === 3) {
      var title, text;
      if (score === 3) {
        title = 'ثلاثة من ثلاثة — أنت جاهز للمحاكاة الكاملة';
        text = 'فهمت الخدع الثلاث: اتفاق الفعل، ومبالغات القراءة، ومشتّتات الاستماع. الخطوة التالية في زيد: محاكاة كاملة بتوقيت حقيقي من بنك المحاكاة لقياس جاهزيتك الحقيقية.';
      } else if (score === 2) {
        title = 'اثنان من ثلاثة — بداية قوية جدًا';
        text = 'الخطأ الواحد الذي وقعت فيه هو بالضبط ما يعالجه مدرّس زيد الذكي: شرحٌ يكشف الخدعة، ثم أسئلة مشابهة من بنك المحاكاة حتى لا يتكرر.';
      } else {
        title = 'هذه هي نقطة البداية المثالية';
        text = 'كل خطأ رأيت شرحه الآن صار درسًا لن تنساه. في زيد، تتحول أخطاؤك إلى خطة تدريب شخصية من بنك المحاكاة، خطوة بخطوة حتى درجتك المستهدفة.';
      }
      document.getElementById('labFinishTitle').textContent = title;
      document.getElementById('labFinishText').textContent = text;
      finish.className = 'lab-finish show';
    }
  }
  function switchLab(name) {
    stopAudio();
    labCurrent = name;
    document.querySelectorAll('.lab-tab').forEach(function (t) {
      var active = t.getAttribute('data-q') === name;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    renderLab();
  }
  document.querySelectorAll('.lab-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      switchLab(tab.getAttribute('data-q'));
    }, {
      signal: controller.signal
    });
  });
  hintBtn.addEventListener('click', function () {
    var show = !hintBox.classList.contains('show');
    hintBox.innerHTML = labData[labCurrent].hint;
    hintBox.className = 'hint-box' + (show ? ' show' : '');
    hintBtn.setAttribute('aria-expanded', show ? 'true' : 'false');
  }, {
    signal: controller.signal
  });
  renderLab();

  // ===== أنماط المحاكاة =====
  var simModes = {
    full: {
      title: 'المحاكاة الكاملة: يوم اختبار قبل يوم الاختبار',
      text: 'تجلس جلسة واحدة كاملة بأقسام STEP الأربعة — فهم المقروء والقواعد والاستماع والتحليل الكتابي — بتوقيت حقيقي وتنقّل بين الأقسام كما في الاختبار الفعلي. تتدرّب على إدارة وقتك وطاقتك، لا على الأسئلة فقط.',
      points: ['توقيت صارم وضغط يشبه الاختبار الحقيقي', 'تقرير جاهزية مفصّل لكل قسم بعد الانتهاء', 'شرح المدرّس الذكي لكل سؤال أخطأت فيه']
    },
    section: {
      title: 'تدريب القسم الواحد: تركيز بلا تشتيت',
      text: 'عندما يكشف تقريرك أن قسمًا بعينه يسحب درجتك إلى الأسفل، تدرّب عليه وحده بجلسات قصيرة مركّزة من بنك المحاكاة، بأسئلة تتدرّج صعوبتها مع تحسّن أدائك.',
      points: ['جلسات قصيرة تناسب وقتك اليومي', 'صعوبة تتكيّف مع مستواك في القسم', 'شرح فوري بعد كل سؤال، لا في نهاية الجلسة']
    },
    errors: {
      title: 'مراجعة الأخطاء: لا خطأ يمرّ مرتين',
      text: 'كل سؤال أخطأت فيه في أي محاكاة يُحفظ في بنك أخطائك الشخصي، ويعود إليك لاحقًا بصيغ وأمثلة جديدة على المهارة نفسها، حتى يثبت فهمك وتختفي نقطة الضعف.',
      points: ['أسئلة جديدة على المهارة نفسها، لا تكرار حرفي', 'تتبّع للمهارات التي أتقنتها والتي ما زالت تحتاج عملًا', 'أقصر طريق لرفع الدرجة: إصلاح ما يضيع منك فعلًا']
    }
  };
  var simDetail = document.getElementById('simDetail');
  function renderSimMode(name) {
    var m = simModes[name];
    var html = '<h3>' + m.title + '</h3><p>' + m.text + '</p><ul>';
    m.points.forEach(function (p) {
      html += '<li><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>' + p + '</li>';
    });
    simDetail.innerHTML = html + '</ul>';
  }
  document.querySelectorAll('.sim-mode').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.sim-mode').forEach(function (b) {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
      });
      renderSimMode(btn.getAttribute('data-mode'));
    }, {
      signal: controller.signal
    });
  });
  renderSimMode('full');

  // ===== قصص النجاح =====
  var stories = {
    sara: {
      quote: '«كنت أقرأ النص كلمة كلمة وأضيع في الوقت. المدرّس الذكي علّمني أين يسكن الدليل في النص، فصارت القراءة <span class="hl">أسرع قسم عندي</span> لا أخوفه.»',
      meta: ['المسار المكثّف', 'نقطة الضعف: فهم المقروء', 'الهدف: قبول جامعي'],
      changed: ['المحاكاة التشخيصية كشفت أن مشكلتها ليست اللغة، بل إدارة وقت القراءة', 'المدرّس الذكي شرح لها كل خطأ: أين الدليل، ولماذا الخيارات الأخرى مبالغات', 'محاكاة كاملة كل أسبوع من بنك المحاكاة حتى صار التوقيت عادة لا ضغطًا'],
      chartTitle: 'صعود درجة سارة في STEP',
      scores: [68, 76, 84, 92]
    },
    mohammed: {
      quote: '«في الاستماع كنت أطارد الأرقام والأوقات وأضيّع الإجابة. تعلّمت أن الإجابة تختبئ بعد <span class="hl">because</span>، فتغيّر كل شيء.»',
      meta: ['مسار الانطلاقة ثم المكثّف', 'نقطة الضعف: الاستماع', 'الهدف: رفع الدرجة للوظيفة'],
      changed: ['تقرير الجاهزية أظهر أن الاستماع يسحب درجته كلها إلى الأسفل', 'جلسات استماع مركّزة من بنك المحاكاة، مع نص كل مقطع وشرح للمشتّتات', 'مراجعة أخطاء متكررة حتى صار يلتقط كلمات السبب من أول استماع'],
      chartTitle: 'صعود درجة محمد في STEP',
      scores: [61, 70, 79, 85]
    },
    noura: {
      quote: '«القواعد كانت حفظًا أنساه بعد يومين. حين صار المدرّس يشرح لي <span class="hl">خدعة كل سؤال</span>، صرت أرى الفخ قبل أن أقع فيه.»',
      meta: ['مسار الجاهزية', 'نقطة الضعف: القواعد', 'الهدف: درجة فوق التسعين'],
      changed: ['بدأت من مستوى جيد، لكن أخطاء القواعد الصغيرة كانت تكلّفها درجات كثيرة', 'كل خطأ تحوّل إلى قاعدة قصيرة وخدعة مكشوفة وسؤال مشابه للتثبيت', 'محاكيات متقدمة بأصعب الأسئلة حتى دخلت الاختبار الحقيقي بثقة المحاكاة'],
      chartTitle: 'صعود درجة نورة في STEP',
      scores: [74, 81, 88, 94]
    }
  };
  const storyView = mountStepStories(root, stories);
  function renderStory(name) {
    storyView.show(name);
  }
  document.querySelectorAll('.story-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      document.querySelectorAll('.story-tab').forEach(function (t) {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
      });
      renderStory(tab.getAttribute('data-story'));
    }, {
      signal: controller.signal
    });
  });
  renderStory('sara');

  // ===== باني الخطة =====
  var planState = {
    when: 'mid',
    level: 'intermediate'
  };
  var plans = {
    'soon-beginner': ['المسار المكثّف — بتركيز على الأساسيات الأعلى عائدًا', 'وقتك قصير ومستواك في البداية، فالأولوية للأسئلة التي ترفع درجتك أسرع: أساسيات القواعد والمفردات الأكثر تكرارًا، مع شرح المدرّس الذكي لكل خطأ.', ['محاكاة تشخيصية أولًا لمعرفة أين تقف', 'تدريبات قسمية قصيرة يوميًا من بنك المحاكاة', 'محاكاة كاملة أسبوعيًا لقياس التقدّم']],
    'soon-intermediate': ['المسار المكثّف', 'عندك قاعدة جيدة ووقت محدود: محاكيات كاملة متتالية تكشف أين تضيع درجاتك، والمدرّس الذكي يحوّل كل خطأ إلى درس لا يتكرر.', ['محاكاة كاملة بتوقيت حقيقي كل أسبوع', 'مراجعة أخطاء مركّزة بعد كل محاكاة', 'تدريب قسمي على أضعف قسم في تقريرك']],
    'soon-advanced': ['مسار الجاهزية — صقل أخير', 'مستواك متقدم واختبارك قريب: ركّز على فخاخ الخيارات وإدارة الوقت بمحاكيات بمستوى الاختبار الحقيقي.', ['محاكيات متقدمة بأصعب الأسئلة', 'تحليل دقيق لأسباب كل خطأ مع المدرّس الذكي', 'تدريب سرعة على قسم القراءة']],
    'mid-beginner': ['مسار الانطلاقة ثم المكثّف', 'عندك وقت لبناء أساس حقيقي أولًا، ثم الانتقال إلى المحاكيات الكاملة قبل الاختبار بأسابيع.', ['تأسيس قواعد ومفردات بشرح مبسّط', 'تدريبات قسمية متدرجة الصعوبة', 'محاكيات كاملة في المرحلة الأخيرة']],
    'mid-intermediate': ['المسار المكثّف بإيقاع متوازن', 'وقت كافٍ لرفع درجتك بشكل ملموس: محاكيات منتظمة، وشرح عميق لكل خطأ، وتدريب موجّه على نقاط ضعفك.', ['محاكاة كاملة كل أسبوعين ثم أسبوعيًا', 'جلسات قسمية على أضعف أقسامك', 'مراجعة أخطاء حتى الإتقان']],
    'mid-advanced': ['مسار الجاهزية', 'هدفك الآن هو السقف: محاكيات متقدمة وتحليل فخاخ، لتقليص أخطائك إلى الحد الأدنى يوم الاختبار.', ['محاكيات بمستوى أعلى من الاختبار', 'تفكيك خيارات مضللة مع المدرّس الذكي', 'تقرير جاهزية يوجّه كل جلسة']],
    'later-beginner': ['مسار الانطلاقة', 'الوقت في صالحك: ابنِ لغتك بهدوء من الأساس، وستصل إلى المحاكيات وأنت واثق لا متوتر.', ['دروس تأسيس متدرجة من مستواك', 'شرح المدرّس الذكي لكل تدريب', 'محاكاة تشخيصية دورية لقياس النمو']],
    'later-intermediate': ['الانطلاقة المتقدمة ثم الجاهزية', 'طوّر لغتك أولًا بتدريبات موجّهة، ثم ادخل مرحلة المحاكيات الكاملة قبل اختبارك بوقت كافٍ.', ['تدريبات قسمية على نقاط ضعفك', 'بناء مفردات ومهارات قراءة واستماع', 'محاكيات كاملة في الأشهر الأخيرة']],
    'later-advanced': ['مسار الجاهزية على مهل', 'مستواك قوي ووقتك واسع: حافظ على حدّتك بمحاكيات دورية، واعمل على التفاصيل التي تفصل بين درجة جيدة ودرجة ممتازة.', ['محاكاة كاملة دورية لقياس الجاهزية', 'تحليل أخطاء دقيق مع المدرّس الذكي', 'تدريب سرعة ودقة في القراءة']]
  };
  function renderPlan() {
    var plan = plans[planState.when + '-' + planState.level];
    document.getElementById('planTitle').textContent = plan[0];
    document.getElementById('planText').textContent = plan[1];
    var html = '';
    plan[2].forEach(function (p) {
      html += '<li><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>' + p + '</li>';
    });
    document.getElementById('planList').innerHTML = html;
    if (practiceView) practiceView.updatePlan();
  }
  document.querySelectorAll('.pills').forEach(function (group) {
    var key = group.getAttribute('data-group');
    group.querySelectorAll('.pill').forEach(function (pill) {
      pill.addEventListener('click', function () {
        group.querySelectorAll('.pill').forEach(function (p) {
          p.classList.toggle('active', p === pill);
        });
        planState[key] = pill.getAttribute('data-val');
        renderPlan();
      }, {
        signal: controller.signal
      });
    });
  });
  renderPlan();
  optionBtns.forEach(function (button) {
    button.setAttribute('aria-controls', 'feedback');
    button.setAttribute('aria-expanded', 'false');
  });
  // Match the main landing page's single-open, animated FAQ accordion.
  const faqItems = Array.from(root.querySelectorAll('.step-faq-item'));
  faqItems.forEach(item => {
    const button = item.querySelector('.step-faq-question');
    button.addEventListener('click', () => {
      const shouldOpen = button.getAttribute('aria-expanded') !== 'true';
      faqItems.forEach(other => {
        const isOpen = other === item && shouldOpen;
        other.classList.toggle('step-faq-item--open', isOpen);
        other.querySelector('.step-faq-question').setAttribute('aria-expanded', String(isOpen));
        const panel = other.querySelector('.step-faq-answer-collapse');
        panel.dataset.open = String(isOpen);
        panel.setAttribute('aria-hidden', String(!isOpen));
      });
    }, {
      signal: controller.signal
    });
  });
  // Complete keyboard behavior for the sample's existing tabs and selectable pills.
  const tabGroups = [['.lab-tabs', '.lab-card', 'step-lab'], ['.sim-modes', '#simDetail', 'step-simulation'], ['.story-tabs', '.story-card', 'step-story']];
  tabGroups.forEach(([selector, panelSelector, prefix]) => {
    const group = root.querySelector(selector);
    const panel = root.querySelector(panelSelector);
    if (!group || !panel) return;
    const tabs = Array.from(group.querySelectorAll('[role="tab"]'));
    if (!tabs.length) return;
    if (!panel.id) panel.id = prefix + '-panel';
    panel.setAttribute('role', 'tabpanel');
    function syncTabs() {
      tabs.forEach((tab, index) => {
        tab.id = prefix + '-tab-' + index;
        tab.tabIndex = tab.getAttribute('aria-selected') === 'true' ? 0 : -1;
        tab.setAttribute('aria-controls', panel.id);
        if (tab.tabIndex === 0) panel.setAttribute('aria-labelledby', tab.id);
      });
    }
    group.addEventListener('click', syncTabs, {
      signal: controller.signal
    });
    group.addEventListener('keydown', event => {
      const index = tabs.indexOf(event.target);
      if (index < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowLeft' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next].click();
      tabs[next].focus();
    }, {
      signal: controller.signal
    });
    syncTabs();
  });
  const pills = root.querySelectorAll('.pills .pill');
  function syncPills() {
    pills.forEach(pill => pill.setAttribute('aria-pressed', String(pill.classList.contains('active'))));
  }
  root.querySelectorAll('.pills').forEach(group => group.addEventListener('click', syncPills, {
    signal: controller.signal
  }));
  syncPills();
  burger.addEventListener('click', () => burger.setAttribute('aria-label', mainNav.classList.contains('open') ? 'إغلاق القائمة' : 'فتح القائمة'), {
    signal: controller.signal
  });
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && mainNav.classList.contains('open')) {
      mainNav.classList.remove('open');
      burger.setAttribute('aria-expanded', 'false');
      burger.setAttribute('aria-label', 'فتح القائمة');
      burger.focus();
    }
  }, {
    signal: controller.signal
  });
  root.addEventListener('click', event => {
    const option = event.target.closest('.lab-option');
    if (option) {
      labFeedback.tabIndex = 0;
      labFeedback.focus({
        preventScroll: true
      });
    }
  }, {
    signal: controller.signal
  });
  practiceView = mountStepPractice(root, labData, plans);
  const disposeHeroMotion = mountStepHeroMotion(root);
  const disposeComparison = mountStepComparison(root);
  const disposePersonas = mountStepPersonas(root);
  const disposeLayers = mountStepLayers(root);
  const disposeRewards = mountStepAnswerRewards(root);
  const disposeReport = mountStepReport(root);
  const disposeJourney = mountStepJourney(root);
  const disposePaths = mountStepPaths(root);
  const disposeDates = mountStepDates(root);
  return () => {
    disposed = true;
    storyView.dispose();
    practiceView.dispose();
    disposeHeroMotion();
    disposeComparison();
    disposePersonas();
    disposeLayers();
    disposeRewards();
    disposeReport();
    disposeJourney();
    disposePaths();
    disposeDates();
    stopAudio();
    controller.abort();
    labNext.onclick = null;
  };
}
