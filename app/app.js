import { lessons, lessonById } from './lessons.js';

const KEY = 'accent-coach-progress-v1';
const emptyData = { attempts: [], weak: [], goal: 'Everyday clarity' };
let data;
try { data = { ...emptyData, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
catch { data = { ...emptyData }; }
if (!Array.isArray(data.attempts)) data.attempts = [];
if (!Array.isArray(data.weak)) data.weak = [];

const state = {
  page: 'today', filter: 'All', lessonId: lessons[0].id, exerciseIndex: 0,
  recording: false, recorder: null, wavBlob: null, audioUrl: null,
  recognized: null, assessment: null, assessmentContext: null, busy: '', installPrompt: null,
};
const app = document.querySelector('#app');
const native = () => typeof window.Android !== 'undefined';
const save = () => localStorage.setItem(KEY, JSON.stringify(data));
const safe = (value) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const dateKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const lessonAttempts = (id) => data.attempts.filter((attempt) => attempt.lessonId === id);
const soundToLesson = { 'ɪ': 'short-i', 'i': 'short-i', 'iː': 'short-i', 'æ': 'a-e', 'ɛ': 'a-e', 'w': 'w-v', 'v': 'w-v', 'θ': 'th-voiceless', 'ð': 'th-voiced', 'ɹ': 'american-r', 'r': 'american-r', 'h': 'h', 'ə': 'schwa' };
const lowSounds = (result) => (result?.NBest?.[0]?.Words || []).flatMap((word) => word.Phonemes || []).filter((phoneme) => {
  const score = phoneme.PronunciationAssessment?.AccuracyScore ?? phoneme.AccuracyScore;
  return typeof score === 'number' && score < 70;
}).map((phoneme) => phoneme.Phoneme).filter(Boolean);
const doneCount = (id) => new Set(lessonAttempts(id).map((attempt) => attempt.exerciseIndex)).size;
const completeCount = () => lessons.filter((lesson) => doneCount(lesson.id) === lesson.exercises.length).length;
const todayCount = () => data.attempts.filter((attempt) => attempt.date === dateKey()).length;
const streak = () => {
  const dates = new Set(data.attempts.map((attempt) => attempt.date));
  let cursor = new Date();
  if (!dates.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (dates.has(dateKey(cursor))) { count += 1; cursor.setDate(cursor.getDate() - 1); }
  return count;
};
const recommended = () => {
  const preferred = data.goal === 'Software engineering' ? 'engineering' : data.goal === 'QA and meetings' ? 'qa-meetings' : null;
  const ordered = preferred ? [...lessons.filter((lesson) => lesson.id === preferred), ...lessons.filter((lesson) => lesson.id !== preferred)] : lessons;
  const weak = ordered.filter((lesson) => data.weak.includes(lesson.id));
  const unfinished = ordered.filter((lesson) => doneCount(lesson.id) < lesson.exercises.length && !data.weak.includes(lesson.id));
  const complete = ordered.filter((lesson) => doneCount(lesson.id) === lesson.exercises.length && !data.weak.includes(lesson.id));
  return [...weak, ...unfinished, ...complete].slice(0, 3);
};
const firstExercise = (lesson) => {
  const done = new Set(lessonAttempts(lesson.id).map((attempt) => attempt.exerciseIndex));
  const next = lesson.exercises.findIndex((_, index) => !done.has(index));
  return next < 0 ? 0 : next;
};
const nav = [
  ['today', '⌂', 'Today'], ['lessons', '▤', 'Lessons'], ['progress', '◴', 'Progress'], ['settings', '⚙', 'Settings'],
];

function header() {
  return `<header class="topbar"><div class="brand"><div class="brand-mark" aria-hidden="true"></div><div>Accent Coach<small>AI · AMERICAN ENGLISH</small></div></div><div class="top-actions"><span class="streak-pill" title="Practice streak">🔥 <b>${streak()}</b> day${streak() === 1 ? '' : 's'}</span><button class="icon-button" data-page="settings" aria-label="Settings">⚙</button></div></header>`;
}
function bottomNav() {
  return `<nav class="bottom-nav" aria-label="Main navigation">${nav.map(([page, icon, label]) => `<button class="nav-item ${state.page === page ? 'active' : ''}" data-page="${page}" aria-current="${state.page === page ? 'page' : 'false'}"><span class="nav-icon" aria-hidden="true">${icon}</span>${label}</button>`).join('')}</nav>`;
}
function todayPage() {
  const next = recommended()[0];
  const percent = Math.min(100, Math.round(todayCount() / 4 * 100));
  return `<section class="hero"><div class="hero-content"><div class="eyebrow">Your practice starts here</div><h1>Sound clear.<br>Feel confident.</h1><p>A few focused minutes each day can change how your English sounds.</p><button class="primary" data-open-lesson="${next.id}">Start today's practice <span aria-hidden="true">↗</span></button></div><div class="hero-orb" aria-hidden="true"><div class="wave"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div></section>
  <div class="section-head"><h2>Your next step</h2><button class="section-link" data-page="lessons">See all lessons →</button></div>
  <div class="grid-two"><button class="today-card" data-open-lesson="${next.id}"><div><span class="sound-chip">${safe(next.symbol)}</span><h3>${safe(next.title)}</h3><p>${doneCount(next.id)}/4 exercises practiced</p></div><span class="round-arrow" aria-hidden="true">↗</span></button><div class="stat-card"><div><div class="eyebrow">Today’s practice</div><div class="big-number">${Math.min(todayCount(), 4)}<span style="font-size:18px;color:#9aa59c"> / 4</span></div></div><div><div class="caption">${percent === 100 ? 'Daily goal complete' : 'Exercises toward your daily goal'}</div><div class="mini-track"><span style="width:${percent}%"></span></div></div></div></div>
  <div class="section-head"><h2>Made for you</h2><span class="eyebrow">${safe(data.goal)}</span></div>
  <div class="plan-list">${recommended().map((lesson, index) => `<button class="plan-card" data-open-lesson="${lesson.id}"><span class="plan-step">0${index + 1}</span><div><h3>${safe(lesson.title)}</h3><p>${safe(lesson.category)} · ${lesson.duration} min</p></div><p>${data.weak.includes(lesson.id) ? 'Focus sound' : doneCount(lesson.id) ? 'Continue' : 'New lesson'}</p></button>`).join('')}</div>
  <p class="quote">Tip: Listen once, watch the mouth cue, then record yourself. Repeat the sound before you speed up.</p>`;
}
function lessonsPage() {
  const filters = ['All', 'Core sounds', 'Rhythm', 'At work'];
  const selected = lessons.filter((lesson) => state.filter === 'All' || lesson.category === state.filter);
  return `<div class="eyebrow">The course</div><h1 class="page-title">Build a clearer voice</h1><p class="page-intro">${lessons.length} focused lessons · ${lessons.reduce((sum, lesson) => sum + lesson.exercises.length, 0)} short exercises. Start anywhere and follow your daily plan.</p><div class="filter-row">${filters.map((filter) => `<button class="filter ${state.filter === filter ? 'active' : ''}" data-filter="${filter}">${filter}</button>`).join('')}</div><div class="lesson-list">${selected.map((lesson, index) => `<button class="lesson-card" data-open-lesson="${lesson.id}"><span class="lesson-icon">${safe(lesson.symbol.split(' · ')[0])}</span><div class="lesson-info"><small>${safe(lesson.category)} · ${lesson.duration} min</small><h3>${safe(lesson.title)}</h3><p>${doneCount(lesson.id)}/4 exercises ${data.weak.includes(lesson.id) ? '· Needs work' : ''}</p></div><span class="check">${doneCount(lesson.id) === 4 ? '✓' : '↗'}</span></button>`).join('')}</div>`;
}
function lessonPage() {
  const lesson = lessonById[state.lessonId];
  return `<button class="back" data-page="lessons">← All lessons</button><div class="lesson-banner"><div class="eyebrow">${safe(lesson.category)} · ${lesson.duration} minute lesson</div><div class="symbol">${safe(lesson.symbol)}</div><h1>${safe(lesson.title)}</h1><p>${safe(lesson.summary)}</p></div>
  <div class="white-card"><h2>How to make the sound</h2><p>${safe(lesson.mouth)}</p><div class="pair"><button data-speak="${safe(lesson.pair[0])}">▶ ${safe(lesson.pair[0])}</button><span>vs</span><button data-speak="${safe(lesson.pair[1])}">▶ ${safe(lesson.pair[1])}</button></div></div>
  <div class="white-card warning"><h2>Watch for this</h2><p>${safe(lesson.watch)}</p></div>
  <div class="white-card"><h2>See a coach demonstrate</h2><p>Find a video demonstration for this sound. The link opens a YouTube search.</p><a class="link" style="display:inline-block;margin-top:10px" href="https://www.youtube.com/results?search_query=${encodeURIComponent('American English pronunciation '+lesson.title)}" target="_blank" rel="noopener">Search pronunciation videos ↗</a></div>
  <div class="section-head"><h2>Practice exercises</h2><button class="section-link" data-toggle-weak="${lesson.id}">${data.weak.includes(lesson.id) ? '✓ Added to focus' : '+ Add to focus'}</button></div>
  <div class="exercise-list">${lesson.exercises.map((exercise, index) => `<button class="exercise-row" data-open-exercise="${index}"><span class="exercise-index">${doneCount(lesson.id) && lessonAttempts(lesson.id).some((a) => a.exerciseIndex === index) ? '✓' : index + 1}</span><span class="copy"><b>${safe(exercise.text)}</b><small>${safe(exercise.cue)}</small></span><span class="arrow">→</span></button>`).join('')}</div>`;
}
function feedbackHtml() {
  const heard = state.recognized;
  const assessment = state.assessment;
  let html = '';
  if (heard) {
    const target = lessonById[state.lessonId].exercises[state.exerciseIndex].text;
    const matched = normalize(heard.text) === normalize(target);
    html += `<div class="feedback ${matched ? '' : 'warn'}"><h3>${matched ? 'The words matched' : 'Check what the recognizer heard'}</h3><p>It heard: “${safe(heard.text)}”</p><p>${matched ? 'Good clarity for this phrase. This check does not measure individual sounds.' : `Target: “${safe(target)}”. Try saying it again with the mouth cue. Recognition can also miss words in noise.`}</p></div>`;
  }
  if (assessment) {
    if (assessment.error) return html + `<div class="feedback warn"><h3>Assessment unavailable</h3><p>${safe(assessment.error)}</p></div>`;
    const result = assessment.result;
    const best = result?.NBest?.[0];
    const scores = best?.PronunciationAssessment || best;
    if (!best || typeof scores.AccuracyScore !== 'number') return html + `<div class="feedback warn"><h3>No score returned</h3><p>The service did not return a pronunciation score. Please try again in a quieter place.</p></div>`;
    const words = Array.isArray(best.Words) ? best.Words : [];
    const sounds = [...new Set(lowSounds(result))];
    html += `<div class="feedback"><h3>AI pronunciation assessment</h3><p>Recognized: “${safe(result.DisplayText || best.Display || '')}”</p><div class="score-row"><div class="score"><b>${Math.round(scores.AccuracyScore)}</b><small>Accuracy</small></div><div class="score"><b>${typeof scores.FluencyScore === 'number' ? Math.round(scores.FluencyScore) : '—'}</b><small>Fluency</small></div><div class="score"><b>${typeof scores.CompletenessScore === 'number' ? Math.round(scores.CompletenessScore) : '—'}</b><small>Completeness</small></div></div>${words.length ? `<p>Words to revisit:</p><div class="word-results">${words.map((word) => `<span class="word-result ${(word.PronunciationAssessment?.AccuracyScore ?? word.AccuracyScore ?? 100) < 70 ? 'low' : ''}" title="Accuracy ${typeof (word.PronunciationAssessment?.AccuracyScore ?? word.AccuracyScore) === 'number' ? Math.round(word.PronunciationAssessment?.AccuracyScore ?? word.AccuracyScore) : '—'}">${safe(word.Word)} ${typeof (word.PronunciationAssessment?.AccuracyScore ?? word.AccuracyScore) === 'number' ? Math.round(word.PronunciationAssessment?.AccuracyScore ?? word.AccuracyScore) : '—'}</span>`).join('')}</div>` : ''}${sounds.length ? `<p style="margin-top:10px">Focus sounds: ${sounds.map((sound) => `/${safe(sound)}/`).join(' · ')}</p>` : ''}<p style="margin-top:10px">Scores are estimates from the speech service, not a human evaluation.</p></div>`;
  }
  return html;
}
function practicePage() {
  const lesson = lessonById[state.lessonId];
  const exercise = lesson.exercises[state.exerciseIndex];
  const azure = native() && window.Android.hasAzureConfig();
  return `<div class="practice-top"><button class="back" data-open-lesson="${lesson.id}">← ${safe(lesson.title)}</button><span class="practice-step">${state.exerciseIndex + 1} of 4</span></div><div class="practice-progress">${lesson.exercises.map((_, index) => `<span class="${index <= state.exerciseIndex ? 'on' : ''}"></span>`).join('')}</div>
  <div class="practice-card"><div class="eyebrow">Listen · Say · Compare</div><h1>${safe(exercise.text)}</h1><p>${safe(exercise.cue)}</p><button class="play-button" data-speak="${safe(exercise.text)}">▶ Listen to model</button> <button class="play-button" data-speak="${safe(exercise.text)}" data-rate="0.6">▶ Slowly</button></div>
  <div class="action-card"><h3>1. Record your voice</h3><p>Listen back and compare it with the model. Audio stays on your phone unless you request an AI assessment.</p><div class="practice-actions"><button class="record-button ${state.recording ? 'recording' : ''}" data-action="record" ${state.busy ? 'disabled' : ''}>${state.recording ? '■ Stop recording' : '● Record'}</button><button class="ghost-button" data-action="recognize" ${state.recording || state.busy ? 'disabled' : ''}>${state.busy === 'recognize' ? 'Listening…' : '◉ Check words heard'}</button></div>${state.audioUrl ? `<audio class="audio-player" src="${state.audioUrl}" controls aria-label="Your recording"></audio>` : ''}</div>
  <div class="action-card"><h3>2. Get sound-by-sound feedback</h3><p>${azure ? 'Use Azure AI to assess this recording. Your audio is sent to your configured Azure Speech resource.' : native() ? 'Connect an Azure Speech resource in Settings to unlock genuine pronunciation scores.' : 'Sound-by-sound scoring is available in the Android app after Azure Speech is connected.'}</p>${azure ? `<button class="secondary" style="margin-top:12px" data-action="assess" ${!state.wavBlob || state.recording || state.busy ? 'disabled' : ''}>${state.busy === 'assess' ? 'Assessing…' : '✦ Assess my pronunciation'}</button>` : `<button class="small-button" style="margin-top:12px" data-page="settings">Open settings →</button>`}</div>
  ${feedbackHtml()}<button class="dark-button practice-next" data-action="next">${state.exerciseIndex === 3 ? 'Finish lesson' : 'Save practice & next →'}</button><button class="section-link" style="width:100%;margin-top:5px" data-toggle-weak="${lesson.id}">${data.weak.includes(lesson.id) ? '✓ In your focus list' : '+ Add this sound to focus list'}</button>`;
}
function progressPage() {
  const recent = [...data.attempts].reverse().slice(0, 8);
  const categories = ['Core sounds', 'Rhythm', 'At work'];
  return `<div class="eyebrow">Your journey</div><h1 class="page-title">Every sound counts</h1><p class="page-intro">Progress is saved on this device. Keep practicing the sounds that need attention.</p><div class="stat-grid"><div class="stat-tile"><strong>${completeCount()}</strong><small>lessons finished</small></div><div class="stat-tile"><strong>${data.attempts.length}</strong><small>exercises practiced</small></div><div class="stat-tile"><strong>${streak()}</strong><small>day streak</small></div></div>
  <div class="white-card"><h2>Course progress</h2><div class="progress-bars">${categories.map((category) => { const group = lessons.filter((l) => l.category === category); const pct = Math.round(group.reduce((sum, l) => sum + doneCount(l.id), 0) / (group.length * 4) * 100); return `<div class="progress-bar"><div>${category}</div><span><i style="width:${pct}%"></i></span><em>${pct}%</em></div>`; }).join('')}</div></div>
  <div class="section-head"><h2>Focus sounds</h2><button class="section-link" data-page="lessons">Explore lessons →</button></div>${data.weak.length ? `<div class="lesson-list">${data.weak.map((id) => lessonById[id]).filter(Boolean).map((lesson) => `<button class="lesson-card" data-open-lesson="${lesson.id}"><span class="lesson-icon">${safe(lesson.symbol.split(' · ')[0])}</span><span class="lesson-info"><small>${safe(lesson.category)}</small><h3>${safe(lesson.title)}</h3><p>Practice again</p></span><span class="check">↗</span></button>`).join('')}</div>` : '<p class="empty">Tap “Add to focus” on any lesson to put it here. Low AI scores also add a lesson automatically.</p>'}
  <div class="section-head"><h2>Recent practice</h2><button class="section-link" data-action="export">Export history ↗</button></div><div class="white-card">${recent.length ? `<div class="history">${recent.map((attempt) => { const lesson = lessonById[attempt.lessonId]; return `<div class="history-item"><strong>${safe(lesson?.exercises[attempt.exerciseIndex]?.text || '')}</strong><span>${safe(lesson?.title || '')} · ${safe(attempt.date)}</span></div>`; }).join('')}</div>` : '<p class="empty">Your practice history will appear here after your first exercise.</p>'}</div>`;
}
function settingsPage() {
  const azure = native() && window.Android.hasAzureConfig();
  return `<div class="eyebrow">Your setup</div><h1 class="page-title">Make it yours</h1><p class="page-intro">Choose a goal and connect optional pronunciation assessment.</p><div class="white-card"><h2>Learning goal</h2><p>Your daily plan brings relevant lessons forward.</p><div class="goal-options">${['Everyday clarity', 'Software engineering', 'QA and meetings'].map((goal) => `<button class="goal ${data.goal === goal ? 'active' : ''}" data-goal="${goal}">${goal}</button>`).join('')}</div></div>
  <div class="white-card"><h2>AI pronunciation assessment</h2><p>${native() ? (azure ? 'Azure Speech is connected. Record an exercise, then tap Assess my pronunciation.' : 'Enter your own Azure Speech resource key and region. Your key stays in this app’s private storage on your phone.') : 'The Android app supports direct Azure Speech assessment. The web preview supports recording and a words-heard check where browser speech recognition is available.'}</p>${native() ? `<div class="banner-note">Status: <strong>${azure ? 'Connected' : 'Not connected'}</strong>. Azure may charge for use. Audio is sent only when you tap “Assess my pronunciation.”</div><label class="field">Azure region<input id="azure-region" autocomplete="off" placeholder="For example: eastus" /></label><label class="field">Azure Speech key<input id="azure-key" type="password" autocomplete="off" placeholder="Paste your Speech resource key" /></label><button class="dark-button" data-action="save-azure">Save connection</button>${azure ? ' <button class="small-button" data-action="clear-azure">Remove key</button>' : ''}` : '<div class="banner-note">For detailed sound scores, install the Android APK and connect your own Azure Speech resource.</div>'}<p style="margin-top:13px">Scores are generated by <a class="link" href="https://learn.microsoft.com/azure/ai-services/speech-service/how-to-pronunciation-assessment" target="_blank" rel="noopener">Azure Pronunciation Assessment</a>.</p></div>
  <div class="white-card"><h2>App information</h2><div class="setting-row"><h3>Private practice</h3><p>Lesson history and focus sounds are kept on this device. Recordings disappear when you leave an exercise.</p></div><div class="setting-row"><h3>Install the app</h3><p>${native() ? 'You are using the Android app.' : 'In Chrome on Android, open the menu and select Install app or Add to Home screen. Microphone access requires HTTPS.'}</p></div>${state.installPrompt ? '<button class="secondary" data-action="install" style="margin-top:13px">Install app</button>' : ''}</div>`;
}
function render(options = {}) {
  const pages = { today: todayPage, lessons: lessonsPage, lesson: lessonPage, practice: practicePage, progress: progressPage, settings: settingsPage };
  app.innerHTML = `<div class="shell">${header()}<main class="container">${pages[state.page]()}</main>${bottomNav()}</div>`;
  if (options.top) window.scrollTo(0, 0);
}
function toast(message) {
  const node = document.querySelector('#toast');
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.remove('show'), 3400);
}
function resetPractice() {
  if (state.audioUrl) URL.revokeObjectURL(state.audioUrl);
  state.wavBlob = null; state.audioUrl = null; state.recognized = null; state.assessment = null; state.assessmentContext = null; state.busy = '';
}
function openLesson(id) { if (state.recording) stopRecording(); resetPractice(); state.lessonId = id; state.page = 'lesson'; render({ top: true }); }
function openExercise(index) { resetPractice(); state.exerciseIndex = index; state.page = 'practice'; render({ top: true }); }
function speak(text, rate = 0.78) {
  if (native() && typeof window.Android.speak === 'function') { window.Android.speak(text, rate); return; }
  if (!('speechSynthesis' in window)) { toast('Speech playback is not available on this device.'); return; }
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US'; utterance.rate = rate;
  const voice = speechSynthesis.getVoices().find((v) => v.lang === 'en-US');
  if (voice) utterance.voice = voice;
  speechSynthesis.speak(utterance);
}
function normalize(text) { return text.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim(); }

async function startRecording() {
  if (!navigator.mediaDevices?.getUserMedia) { toast('Microphone recording needs a secure connection and a supported browser.'); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
    const context = new (window.AudioContext || window.webkitAudioContext)();
    const source = context.createMediaStreamSource(stream);
    const processor = context.createScriptProcessor(4096, 1, 1);
    const chunks = [];
    processor.onaudioprocess = (event) => {
      chunks.push(new Float32Array(event.inputBuffer.getChannelData(0)));
      event.outputBuffer.getChannelData(0).fill(0);
    };
    source.connect(processor); processor.connect(context.destination);
    state.recorder = { context, stream, source, processor, chunks, rate: context.sampleRate, timer: setTimeout(stopRecording, 15000) };
    state.recording = true; state.recognized = null; state.assessment = null;
    render();
  } catch (error) { toast(`Microphone unavailable: ${error.name || 'permission denied'}`); }
}
function stopRecording() {
  if (!state.recorder) return;
  const rec = state.recorder;
  clearTimeout(rec.timer);
  rec.processor.disconnect(); rec.source.disconnect(); rec.stream.getTracks().forEach((track) => track.stop());
  rec.context.close();
  const total = rec.chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const samples = new Float32Array(total);
  let offset = 0;
  rec.chunks.forEach((chunk) => { samples.set(chunk, offset); offset += chunk.length; });
  const wav = encodeWav(samples, rec.rate);
  if (state.audioUrl) URL.revokeObjectURL(state.audioUrl);
  state.wavBlob = wav; state.audioUrl = URL.createObjectURL(wav);
  state.recorder = null; state.recording = false;
  render();
  toast('Recording ready. Play it back or request AI feedback.');
}
function encodeWav(samples, inputRate) {
  const outputRate = 16000;
  const length = Math.floor(samples.length * outputRate / inputRate);
  const buffer = new ArrayBuffer(44 + length * 2);
  const view = new DataView(buffer);
  const put = (at, text) => { for (let i = 0; i < text.length; i += 1) view.setUint8(at + i, text.charCodeAt(i)); };
  put(0, 'RIFF'); view.setUint32(4, 36 + length * 2, true); put(8, 'WAVE'); put(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, outputRate, true); view.setUint32(28, outputRate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); put(36, 'data'); view.setUint32(40, length * 2, true);
  const ratio = inputRate / outputRate;
  for (let i = 0; i < length; i += 1) {
    const start = Math.floor(i * ratio); const end = Math.max(start + 1, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < Math.min(end, samples.length); j += 1) sum += samples[j];
    const value = Math.max(-1, Math.min(1, sum / (end - start)));
    view.setInt16(44 + i * 2, value < 0 ? value * 0x8000 : value * 0x7fff, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}
function recognize() {
  state.busy = 'recognize'; render();
  if (native() && typeof window.Android.checkSpeech === 'function') { window.Android.checkSpeech(); return; }
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) { state.busy = ''; render(); toast('Word recognition is unavailable in this browser. Recording still works.'); return; }
  const recognition = new SpeechRecognition();
  recognition.lang = 'en-US'; recognition.interimResults = false; recognition.maxAlternatives = 1;
  recognition.onresult = (event) => { state.recognized = { text: event.results[0][0].transcript }; state.busy = ''; render(); };
  recognition.onerror = (event) => { state.busy = ''; render(); toast(`Word check unavailable: ${event.error}`); };
  recognition.onend = () => { if (state.busy === 'recognize') { state.busy = ''; render(); } };
  try { recognition.start(); } catch { state.busy = ''; render(); toast('Word recognition could not start.'); }
}
window.onNativeSpeechResult = (payload) => {
  let result;
  try { result = JSON.parse(payload); } catch { result = { error: 'Could not read the speech result.' }; }
  state.busy = '';
  if (result.text) state.recognized = { text: result.text };
  else toast(result.error || 'No speech was recognized.');
  render();
};
async function assess() {
  if (!native() || !state.wavBlob) return;
  const text = lessonById[state.lessonId].exercises[state.exerciseIndex].text;
  const bytes = new Uint8Array(await state.wavBlob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  state.busy = 'assess'; render();
  state.assessmentContext = { lessonId: state.lessonId, exerciseIndex: state.exerciseIndex };
  window.Android.assess(btoa(binary), text);
}
window.onNativeAssessment = (payload) => {
  let response;
  try { response = JSON.parse(payload); } catch { response = { error: 'Could not read the AI response.' }; }
  const context = state.assessmentContext;
  if (!context) return;
  state.assessmentContext = null;
  state.busy = '';
  if (state.lessonId !== context.lessonId || state.exerciseIndex !== context.exerciseIndex || state.page !== 'practice') return;
  state.assessment = response.ok ? { result: response.result } : { error: response.error || 'The service is unavailable.' };
  const best = response.result?.NBest?.[0];
  const accuracy = best?.PronunciationAssessment?.AccuracyScore ?? best?.AccuracyScore;
  const focusIds = lowSounds(response.result).map((sound) => soundToLesson[sound]).filter(Boolean);
  if (typeof accuracy === 'number' && accuracy < 70) focusIds.push(context.lessonId);
  for (const id of focusIds) if (!data.weak.includes(id)) data.weak.push(id);
  if (focusIds.length) save();
  render();
};
function nextExercise() {
  const lesson = lessonById[state.lessonId];
  const best = state.assessment?.result?.NBest?.[0];
  const accuracy = best?.PronunciationAssessment?.AccuracyScore ?? best?.AccuracyScore;
  data.attempts.push({ lessonId: lesson.id, exerciseIndex: state.exerciseIndex, date: dateKey(), at: Date.now(), accuracy: typeof accuracy === 'number' ? accuracy : null });
  save();
  if (state.exerciseIndex < lesson.exercises.length - 1) openExercise(state.exerciseIndex + 1);
  else { resetPractice(); state.page = 'lesson'; render({ top: true }); toast('Lesson practice saved. Nice work!'); }
}
app.addEventListener('click', async (event) => {
  const target = event.target.closest('[data-page],[data-open-lesson],[data-open-exercise],[data-filter],[data-speak],[data-toggle-weak],[data-goal],[data-action]');
  if (!target) return;
  if (target.dataset.page) { if (state.recording) stopRecording(); resetPractice(); state.page = target.dataset.page; render({ top: true }); return; }
  if (target.dataset.openLesson) { openLesson(target.dataset.openLesson); return; }
  if (target.dataset.openExercise !== undefined) { openExercise(Number(target.dataset.openExercise)); return; }
  if (target.dataset.filter) { state.filter = target.dataset.filter; render(); return; }
  if (target.dataset.speak) { speak(target.dataset.speak, Number(target.dataset.rate || 0.78)); return; }
  if (target.dataset.toggleWeak) { const id = target.dataset.toggleWeak; data.weak = data.weak.includes(id) ? data.weak.filter((item) => item !== id) : [...data.weak, id]; save(); render(); return; }
  if (target.dataset.goal) { data.goal = target.dataset.goal; save(); render(); toast('Daily plan updated.'); return; }
  switch (target.dataset.action) {
    case 'record': state.recording ? stopRecording() : await startRecording(); break;
    case 'recognize': recognize(); break;
    case 'assess': await assess(); break;
    case 'next': nextExercise(); break;
    case 'save-azure': {
      if (!native()) break;
      const region = document.querySelector('#azure-region').value.trim();
      const key = document.querySelector('#azure-key').value.trim();
      if (!/^[a-z0-9-]{2,40}$/i.test(region) || key.length < 16) { toast('Enter a valid Azure region and Speech resource key.'); break; }
      if (window.Android.setAzureConfig(region, key)) { render(); toast('Azure Speech connection saved on this phone.'); }
      else toast('Could not save the Azure connection. Please try again.');
      break;
    }
    case 'clear-azure': window.Android.clearAzureConfig(); render(); toast('Azure key removed.'); break;
    case 'export': {
      const history = JSON.stringify({ exportedAt: new Date().toISOString(), attempts: data.attempts, focusSounds: data.weak }, null, 2);
      if (native() && typeof window.Android.shareHistory === 'function') window.Android.shareHistory(history);
      else {
        const url = URL.createObjectURL(new Blob([history], { type: 'application/json' }));
        const link = document.createElement('a'); link.href = url; link.download = 'accent-coach-history.json'; link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      break;
    }
    case 'install': if (state.installPrompt) { state.installPrompt.prompt(); state.installPrompt = null; } break;
  }
});
window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); state.installPrompt = event; if (state.page === 'settings') render(); });
if ('serviceWorker' in navigator && !native()) navigator.serviceWorker.register('./sw.js').catch(() => {});
render();
