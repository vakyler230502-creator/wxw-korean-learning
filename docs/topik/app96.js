import {addPractice} from './supplement.js';
import * as pdfjs from './vendor/pdf.min.mjs';
pdfjs.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.mjs';

const $ = selector => document.querySelector(selector);
const viewer = $('#pdfViewer');
const audio = $('#audio');
const player = $('#playAudio');
const labels = ['', '①', '②', '③', '④'];
const times = { listening: 3600, reading: 4200, writing: 3000 };
const storageKey = 'topik96-complete-progress';
const state = {
  section: 'listening', current: 51,
  zoom: { listening: 100, reading: 100, writing: 100 },
  answers: { listening: {}, reading: {} }, writing: {}, submitted: {},
  remaining: { ...times }, timer: null,
};
let data, zones, activeDocument, currentView = 0;
let storageOK = true;

function load() {
  try {
    const old = JSON.parse(localStorage.getItem(storageKey));
    if (!old) return;
    if (Object.hasOwn(times, old.section)) state.section = old.section;
    for (const key of Object.keys(times)) {
      const value = old.remaining?.[key] ?? (key === state.section ? old.seconds : null);
      if (Number.isFinite(value) && value >= 0) state.remaining[key] = value;
      const z = old.zoom?.[key];
      if (Number.isInteger(z) && z >= 40 && z <= 200) state.zoom[key] = z;
    }
    for (const key of ['reading', 'listening']) state.answers[key] = old.answers?.[key] || {};
    state.submitted = old.submitted || {};
    state.writing = old.writing || {};
    if ([51,52,53,54].includes(old.current)) state.current = old.current;
  } catch { storageOK = false; }
}

function save() {
  const { answers, writing, submitted, section, current, remaining } = state;
  try {
    localStorage.setItem(storageKey, JSON.stringify({
      answers, writing, submitted, section, current, remaining, seconds: remaining[section], zoom: state.zoom
    }));
    storageOK = true;
  } catch { storageOK = false; }
}

function updateClock() {
  const s = state.remaining[state.section];
  $('#clock').textContent = [Math.floor(s / 60), s % 60].map(v => String(v).padStart(2, '0')).join(':');
  $('#startTimer').textContent = state.timer ? 'Tạm dừng' : s < times[state.section] ? 'Tiếp tục' : 'Bắt đầu';
  $('#startTimer').disabled = s === 0;
}
function updateProgress() {
  const writing = state.section === 'writing';
  const count = writing ? Object.values(state.writing).filter(v => v.trim()).length
    : Object.keys(state.answers[state.section]).length;
  $('#progress').textContent = count + ' / ' + (writing ? 4 : 50);
  if (writing) {
    const n = state.current;
    const range = n === 53 ? ' · 200–300' : n === 54 ? ' · 600–700' : '';
    const content = $('#writingInput').value.normalize('NFC').trim().replace(/\r?\n/g,'');
    $('#writingCount').textContent = Array.from(content).length + range + ' ký tự';
    $('#saveStatus').textContent = storageOK ? 'Tự lưu trên máy' : 'Không lưu được trong trình duyệt';
  }
}

function answeredCount(section = state.section) {
  if (section === 'writing') {
    return [51, 52, 53, 54].filter(n => String(state.writing[n] || '').trim()).length;
  }
  return Object.keys(state.answers[section] || {}).filter(n => Number(n) >= 1 && Number(n) <= 50).length;
}
function requiredCount(section = state.section) {
  return section === 'writing' ? 4 : 50;
}
function setSubmitNotice(message, kind = 'warning') {
  const node = $('#submitNotice');
  if (!node) return;
  clearTimeout(setSubmitNotice.timer);
  node.hidden = !message;
  node.dataset.kind = kind;
  node.textContent = message;
  if (message) setSubmitNotice.timer = setTimeout(() => { node.hidden = true; }, 5000);
}
function requireCompleteSubmission(force = false) {
  if (force) return true;
  const done = answeredCount();
  const total = requiredCount();
  if (done < total) {
    const unit = state.section === 'writing' ? 'câu viết' : 'câu';
    setSubmitNotice('Chưa thể nộp bài. Bạn còn ' + (total - done) + ' ' + unit + '. Hoàn thành đủ ' + total + ' câu để xem điểm, kết quả và lời giải.');
    return false;
  }
  setSubmitNotice('');
  return true;
}

function pauseTimer() {
  clearInterval(state.timer);
  state.timer = null;
  updateClock();
}
function toggleTimer() {
  if (state.timer) return pauseTimer();
  const section = state.section;
  const end = Date.now() + state.remaining[section] * 1000;
  state.timer = setInterval(() => {
    state.remaining[section] = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    updateClock();
    save();
    if (!state.remaining[section]) result(true);
  }, 1000);
  updateClock();
}

function selectAnswer(button) {
  const { question, option } = button.dataset;
  const answers = state.answers[state.section];
  if (Number(answers[question]) === Number(option)) delete answers[question];
  else answers[question] = Number(option);
  for (const b of viewer.querySelectorAll('[data-question="' + question + '"]')) {
    markAnswer(b, answers);
  }
  save();
  updateProgress();
}
function markAnswer(button, answers) {
  const chosen = Number(answers[button.dataset.question]) === Number(button.dataset.option);
  button.classList.toggle('selected', chosen);
  button.setAttribute('aria-pressed', String(chosen));
}
function answerButton(z, rect) {
  const button = document.createElement('button');
  button.className = 'answer-zone';
  button.dataset.question = z.question;
  button.dataset.option = z.option;
  button.setAttribute('aria-label', 'Câu ' + z.question + ', đáp án ' + z.option);
  // The page image and the hit boxes use the same normalized PDF rectangle.
  button.style.left = (z.x - rect.left) / rect.width * 100 + '%';
  button.style.top = (z.y - rect.top) / rect.height * 100 + '%';
  button.style.width = z.w / rect.width * 100 + '%';
  button.style.height = z.h / rect.height * 100 + '%';
  markAnswer(button, state.answers[state.section]);
  button.addEventListener('click', () => selectAnswer(button));
  return button;
}

// Normalized regions of the two original writing sheets. Both short prompts
// need the instruction above 51, including when viewing 52 on its own.
const writingRegions = {
  51: [[1, .14, .47]],
  52: [[1, .14, .192], [1, .49, .69]],
  53: [[2, .088, .45]],
  54: [[2, .45, .85]],
};
function pageRegions(section, total) {
  if (section === 'writing') {
    return writingRegions[state.current].map(([page, top, bottom]) =>
      ({ page, top, left: .116, width: .768, height: bottom - top }));
  }
  // Trim only unprinted paper. The front matter remains accessible by scrolling up.
  return Array.from({length: total}, (_, i) => i + 1)
    .filter(page => section !== 'reading' || (page !== 2 && page !== 4))
    .map(page => ({ page, left: .10, width: .80, top: .03, height: .94 }));
}

function preparePage(doc, region, scale, section) {
  const node = document.createElement('section');
  node.className = 'pdf-page';
  node.dataset.page = region.page;
  node.style.aspectRatio = String(scale * region.width / region.height);
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', 'Trang ' + region.page);
  node.append(canvas);
  if(section==='reading')addPractice(node,96,region);
  for (const zone of zones[section] || []) {
    if (Number(zone.page) === region.page) node.append(answerButton(zone, region));
  }
  const info = { node, doc, region, canvas, revision: 0, width: 0 };
  pages.set(node, info);
  return node;
}

// Reserve space for the entire document but keep high-resolution canvases
// only for the visible pages and their neighbours.
const pages = new Map();
const visible = new Set();
function discard(info) {
  info.revision++;
  info.task?.cancel();
  info.task = null;
  info.width = 0;
  info.canvas.width = info.canvas.height = 0;
  delete info.node.dataset.ready;
}
async function paint(info) {
  const { doc, node, region } = info;
  const cssWidth = node.clientWidth;
  if (!cssWidth) return;
  const ratio = Math.min(3, Math.max(1.5, window.devicePixelRatio || 1));
  const width = Math.min(3456, Math.ceil(cssWidth * ratio));
  if (info.width === width) return;
  info.width = width;
  const revision = ++info.revision;
  info.task?.cancel();
  try {
    const page = await doc.getPage(region.page);
    if (revision !== info.revision) return;
    const original = page.getViewport({scale: 1});
    const viewport = page.getViewport({scale: width / (region.width * original.width)});
    const next = document.createElement('canvas');
    next.width = width;
    next.height = Math.round(viewport.height * region.height);
    next.setAttribute('aria-label', info.canvas.getAttribute('aria-label'));
    const task = page.render({
      canvasContext: next.getContext('2d', {alpha: false}), viewport,
      transform: [1, 0, 0, 1, -region.left * viewport.width, -region.top * viewport.height]
    });
    info.task = task;
    await task.promise;
    if (revision !== info.revision) return;
    info.canvas.replaceWith(next);
    info.canvas.width = info.canvas.height = 0;
    info.canvas = next;
    info.task = null;
    node.dataset.ready = 'true';
  } catch (err) {
    if (revision === info.revision && err.name !== 'RenderingCancelledException') {
      info.width = 0;
      node.dataset.ready = 'error';
      node.append(message('Không hiển thị được trang ' + region.page + '. Hãy tải lại đề.'));
      console.error(err);
    }
  }
}
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const info = pages.get(entry.target);
    if (!info) continue;
    if (entry.isIntersecting) {
      visible.add(info);
      paint(info);
    } else if (visible.delete(info)) discard(info);
  }
}, {root: viewer, rootMargin: '450px 0px'});
let redraw;
let previousWidth = 0;
let zoomAnchor;
function syncZoom() {
  const z = state.zoom[state.section];
  viewer.style.setProperty('--paper-width', z + '%');
  $('#zoomOut').disabled = z <= 40;
  $('#zoomIn').disabled = z >= 200;
  $('#zoomReset').textContent = z + '%';
}
function zoomTo(value, pointer) {
  const z = Math.max(40, Math.min(200, value));
  const current = state.zoom[state.section];
  if (z === current) return;
  // Scale the paper and the answer buttons together around the same point.
  // Use a point on an actual page, so scrolling stays stable even late in the exam.
  const bounds = viewer.getBoundingClientRect();
  const x = pointer ? pointer.clientX - bounds.left : viewer.clientWidth / 2;
  const y = pointer ? pointer.clientY - bounds.top : viewer.clientHeight / 2;
  const point = bounds.top + y;
  const page = Array.from(pages.keys()).find(node => node.getBoundingClientRect().bottom >= point)
    || viewer.lastElementChild;
  const before = page?.getBoundingClientRect();
  state.zoom[state.section] = z;
  syncZoom();
  if (before?.height && before.width) {
    const after = page.getBoundingClientRect();
    // Retain the unrounded fraction across consecutive steps. Scroll offsets
    // are rounded by the browser, which otherwise accumulates drift.
    const reuse = zoomAnchor?.page === page && zoomAnchor.top === viewer.scrollTop &&
      zoomAnchor.height === before.height && zoomAnchor.y === y;
    const relY = reuse ? zoomAnchor.relY : Math.min(1, Math.max(0, (point - before.top) / before.height));
    const relX = Math.min(1, Math.max(0, (bounds.left + x - before.left) / before.width));
    viewer.scrollTop += after.top + relY * after.height - point;
    viewer.scrollLeft += after.left - before.left + relX * (after.width - before.width);
    zoomAnchor = { page, y, relY, height: after.height, top: viewer.scrollTop };
  }
  previousWidth = viewer.clientWidth;
  clearTimeout(redraw);
  redraw = setTimeout(() => visible.forEach(paint), 100);
  save();
}
function setupZoom() {
  const step = (n, pointer) => zoomTo(state.zoom[state.section] + n, pointer);
  $('#zoomOut').addEventListener('click', () => step(-10));
  $('#zoomIn').addEventListener('click', () => step(10));
  $('#zoomReset').addEventListener('click', () => zoomTo(100));
  viewer.addEventListener('wheel', event => {
    if (!event.ctrlKey || !event.deltaY) return;
    event.preventDefault();
    step(event.deltaY > 0 ? -10 : 10, event);
  }, {passive: false});
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey ||
        event.target.matches('textarea, input, select, [contenteditable]') || $('#resultDialog').open) return;
    if (!['+', '=', '-', '0'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === '0') zoomTo(100);
    else step(event.key === '-' ? -10 : 10);
  });
}
new ResizeObserver(() => {
  const width = viewer.clientWidth;
  if (width && previousWidth && width !== previousWidth) {
    viewer.scrollTop *= width / previousWidth;
  }
  previousWidth = width;
  clearTimeout(redraw);
  redraw = setTimeout(() => visible.forEach(paint), 110);
}).observe(viewer);
function message(text) {
  const p = document.createElement('p');
  p.className = 'loading';
  p.textContent = text;
  return p;
}
function resetPages() {
  zoomAnchor = null;
  observer.disconnect();
  for (const info of pages.values()) discard(info);
  pages.clear();
  visible.clear();
  viewer.replaceChildren();
}
function displayPages() {
  resetPages();
  const section = state.section;
  const { doc, scale } = activeDocument;
  const list = pageRegions(section, doc.numPages);
  const nodes = list.map(region => preparePage(doc, region, scale, section));
  viewer.append(...nodes);
  viewer.scrollLeft = (viewer.scrollWidth - viewer.clientWidth) / 2;
  previousWidth = viewer.clientWidth;
  const first = nodes.find(n => n.querySelector('.answer-zone')) || nodes[0];
  viewer.scrollTop = first.getBoundingClientRect().top - viewer.getBoundingClientRect().top + viewer.scrollTop;
  nodes.forEach(node => observer.observe(node));
}
async function openPdf(section) {
  const id = ++currentView;
  resetPages();
  activeDocument?.doc.destroy();
  activeDocument = null;
  viewer.replaceChildren(message('Đang mở đề…'));
  try {
    const doc = await pdfjs.getDocument({url: './data/96/' + section + '.pdf'}).promise;
    const base = (await doc.getPage(1)).getViewport({scale: 1});
    if (id !== currentView) return doc.destroy();
    activeDocument = { doc, scale: base.width / base.height };
    displayPages();
  } catch (err) {
    if (id === currentView) {
      viewer.replaceChildren(message('Không mở được đề. ' + err.message));
      console.error(err);
    }
  }
}

function showWritingQuestion(n) {
  state.current = n;
  const item = data.sections.writing.items[n];
  $('#writingLabel').textContent = 'Câu ' + n + ' · ' + item.type + ' · ' + item.points + ' điểm';
  $('#writingInput').value = state.writing[n] || '';
  $('#writingInput').placeholder = n <= 52 ? 'Nhập ㉠ ở dòng đầu và ㉡ ở dòng thứ hai.' : 'Nhập bài làm của bạn…';
  for (const b of $('#writingQuestions').children) {
    b.setAttribute('aria-pressed', String(Number(b.dataset.number) === n));
  }
  $('#writingPanel').scrollTop = 0;
  save();
  updateProgress();
}
function setupWriting() {
  for (const n of [51, 52, 53, 54]) {
    const button = document.createElement('button');
    button.textContent = 'Câu ' + n;
    button.dataset.number = n;
    button.addEventListener('click', () => {
      if (n === state.current) return;
      showWritingQuestion(n);
      if (activeDocument) displayPages();
    });
    $('#writingQuestions').append(button);
  }
  $('#writingInput').addEventListener('input', event => {
    state.writing[state.current] = event.target.value;
    save();
    updateProgress();
  });
}
function updatePlayer() {
  player.textContent = audio.paused ? '▶ Nghe' : 'Ⅱ Tạm dừng';
  player.setAttribute('aria-pressed', String(!audio.paused));
}
function setSection(section) {
  pauseTimer();
  state.section = section;
  history.replaceState(null,'','/topik/ky96.html?phan='+section);
  syncZoom();
  const writing = section === 'writing';
  $('#sectionPicker').value = section;
  $('#appLayout').classList.toggle('writing-mode', writing);
  $('#writingPanel').hidden = !writing;
  player.hidden = section !== 'listening';
  if (section === 'listening') {
    if (!audio.hasAttribute('src')) audio.src = './data/96/listening.mp3';
  } else audio.pause();
  if (writing) showWritingQuestion(state.current);
  updatePlayer();
  updateClock();
  updateProgress();
  save();
  openPdf(section);
}

let reviewCache;
function result(force = false) {
  if (!requireCompleteSubmission(force)) return;
  pauseTimer();
  audio.pause();
  const section = state.section;
  state.submitted[section] = true;
  save();
  const dialog = $('#resultDialog');
  const body = $('#resultBody');
  $('#resultTitle').textContent = 'Kết quả · ' + $('#sectionPicker').selectedOptions[0].text;
  const score = document.createElement('p');
  score.className = 'score';
  body.replaceChildren(score);
  function studyLink(label) {
    const a = document.createElement('a');
    a.className = 'study-link';
    a.href = './doc-38.html';
    a.textContent = label;
    a.target = '_blank';
    a.rel = 'noopener';
    return a;
  }
  if (section === 'reading') body.append(studyLink('Bản in câu 38 ↗'));
  function addItem(title, paragraphs) {
    const row = document.createElement('div');
    row.className = 'dialog-item';
    const heading = document.createElement('strong');
    heading.textContent = title;
    row.append(heading);
    for (const line of paragraphs.filter(Boolean)) {
      const p = document.createElement('p');
      p.textContent = line;
      row.append(p);
    }
    body.append(row);
    return row;
  }
  if (section === 'writing') {
    score.textContent = 'Đối chiếu bài viết với đáp án mẫu';
    for (const n of [51,52,53,54]) {
      const item = data.sections.writing.items[n];
      addItem('Câu ' + n + ' · ' + item.points + ' điểm', [
        'Bài làm · ' + (state.writing[n]?.trim() || 'Chưa làm'),
        item.explanation, 'Đáp án mẫu · ' + item.model
      ]);
    }
  } else {
    const keys = data.sections[section].keys;
    let correct = 0;
    for (let i = 1; i <= 50; i++) {
      const ans = state.answers[section][i];
      const key = keys[i-1];
      if (Number(ans) === Number(key) && !(section === 'reading' && [42,43].includes(i))) correct++;
      const ex = data.explanations[section][i] || {};
      const choice = ans ? 'Bạn chọn ' + labels[ans] : 'Chưa làm';
      const row = addItem('Câu ' + i + ' · ' + choice + ' · Đáp án ' + labels[key], [
        ex.reason, ex.why_wrong && 'Phương án sai · ' + ex.why_wrong, ex.tip && 'Mẹo · ' + ex.tip
      ]);
      if (section === 'reading' && i === 38) row.append(studyLink('Xem lập luận từng câu và cách loại ② ③ ④ ↗'));
    }
    score.textContent = (correct * 2) + (section==='reading'?' / 96 điểm · Đúng '+correct+'/48':' / 100 điểm · Đúng '+correct+'/50');
  }
  dialog.showModal();
  dialog.scrollTop = 0;
  const values = { ...(section === 'writing' ? state.writing : state.answers[section]) };
  if (section === 'listening') Object.assign(values, state.answers.listening);
  const loading = document.createElement('p');
  loading.textContent = 'Đang mở lời giải theo từng câu…';
  score.after(loading);
  reviewCache ??= Promise.all([
    import('./review96.js?v=96.12'),
    readJSON('./data/96/analysis-c.json?v=96.12'),
    readJSON('./data/96/listening-analysis-c.json?v=96.12')
  ]);
  reviewCache.then(([module,bank,listening]) => {
    if (!dialog.open || !body.contains(score)) return;
    module.showReview(body,section==='listening'?listening:bank,section,values);
  }).catch(() => {
    reviewCache = null;
    loading.textContent = 'Chỉ tải được lời giải ngắn. Đóng rồi bấm Nộp bài để thử lại.';
  });
}

function focusMode(enabled) {
  document.body.classList.toggle('exam-focus', enabled);
  $('#focusTools').hidden = !enabled;
  if (enabled) {
    $('#focusTools').prepend(player);
    viewer.focus({preventScroll: true});
  } else {
    $('#sectionPicker').after(player);
    $('#fullscreen').focus({preventScroll: true});
  }
}
async function enterFullscreen() {
  focusMode(true);
  try {
    await document.documentElement.requestFullscreen({navigationUI: 'hide'});
  } catch {
    // Keep the exam fitted to the window if native fullscreen is unavailable.
  }
}
async function exitFullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen();
  if (document.body.classList.contains('exam-focus')) focusMode(false);
}

async function readJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('HTTP ' + response.status + ' · ' + url);
  return response.json();
}
async function init() {
  const [exam, reading, listening] = await Promise.all([
    readJSON('./data/96/data.json?v=96.10'),
    readJSON('./data/96/reading-config.json'),
    readJSON('./data/96/listening-config.json?v=96.8')
  ]);
  data = exam;
  zones = {reading: reading.overlays, listening: listening.overlays};
  load();
  const choice=new URLSearchParams(location.search).get('phan');
  if(Object.hasOwn(times,choice)) state.section=choice;
  setupZoom();
  setupWriting();
  $('#sectionPicker').addEventListener('change', e => setSection(e.target.value));
  $('#startTimer').addEventListener('click', toggleTimer);
  $('#submit').addEventListener('click', result);
  $('#closeResult').addEventListener('click', () => $('#resultDialog').close());
  $('#fullscreen').addEventListener('click', enterFullscreen);
  $('#focusExit').addEventListener('click', exitFullscreen);
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && document.body.classList.contains('exam-focus')) focusMode(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && document.body.classList.contains('exam-focus') &&
        !$('#resultDialog').open && !event.isComposing) exitFullscreen();
  });
  player.addEventListener('click', async () => {
    try {
      if (audio.paused) await audio.play();
      else audio.pause();
    } catch (error) {
      if (error.name !== 'AbortError') player.textContent = 'Thử phát lại';
    }
  });
  for (const event of ['play','pause','ended']) audio.addEventListener(event, updatePlayer);
  setSection(state.section);
}

init().catch(err => {
  viewer.replaceChildren(message('Không tải được dữ liệu đề. ' + err.message));
  console.error(err);
});
