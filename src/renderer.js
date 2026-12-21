const $ = id => document.getElementById(id);
let state = { captures: [], words: [], settings: {} }, tab = 'reading', revealed = new Set(), settingsLoaded = false;
let running = new Set();
function el(tag, className, text) { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; }
function button(text, fn, type = 'secondary') { const b = el('button', type, text); b.onclick = fn; return b; }
function message(text) { $('status').textContent = text; }
async function run(key, fn) { if (running.has(key)) return; running.add(key); try { await fn(); } catch(e) { message(e.message); } finally { running.delete(key); render(); } }
function showTab(name) { tab = name; document.querySelectorAll('.panel').forEach(p => p.classList.toggle('hidden', p.id !== name)); document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === name)); $('title').textContent = { reading:'阅读笔记', words:'生词本', review:'今日复习', settings:'设置' }[name]; render(); }
function fmt(date) { return new Date(date).toLocaleString('zh-CN', { dateStyle:'medium', timeStyle:'short' }); }
const due = () => state.words.filter(w => new Date(w.due) <= new Date());
function render() {
  $('hotkey').textContent = state.settings.shortcut || '';
  $('word-count').textContent = state.words.length; $('due-count').textContent = due().length;
  if (tab === 'reading') renderReading(); if (tab === 'words') renderWords(); if (tab === 'review') renderReview();
}
function originalWords(parent, original, onClick) {
  for (const token of original.split(/([A-Za-z]+(?:['’\-][A-Za-z]+)*)/g)) {
    if (/^[A-Za-z]+(?:['’\-][A-Za-z]+)*$/.test(token)) parent.append(button(token, () => onClick(token), 'term')); else parent.append(document.createTextNode(token));
  }
}
function lookup(entry, sentence, term) { run('word:'+sentence.id+term, async () => { message('正在查词：'+term); const word = await window.lens.lookup(entry.id, sentence.id, term); message(`${word.term}：${word.meaning} · 已加入生词本`); showTab('words'); $('word-search').value = word.term; renderWords(); }); }
function renderReading() {
  const list = $('reading-list'); list.replaceChildren();
  if (!state.captures.length) { list.append(el('div','empty','还没有阅读记录。截取一句英文，开始积累。')); return; }
  for (const entry of state.captures) {
    const card = el('article','card'), head = el('div','entry-head'); head.append(el('strong','',entry.source), el('span','',fmt(entry.created))); head.append(button('修正文字', () => {
      const editor = el('textarea');
      editor.value = entry.original;
      const note = el('p','muted','修改过的句子需要重新翻译。');
      const submit = button('保存修正', async () => {
        submit.disabled = true;
        try {
          await window.lens.correct(entry.id, entry.original, editor.value);
          message('修正已保存。');
        } catch (error) { note.textContent = error.message; submit.disabled = false; }
      });
      card.replaceChildren(editor, note, submit, button('取消', renderReading));
      editor.focus();
    }));
    card.append(head);
    for (const sentence of entry.sentences) {
      const s = el('div','sentence'), original = el('p','original'); originalWords(original, sentence.original, term => lookup(entry,sentence,term)); s.append(original);
      if (sentence.translation) s.append(el('p','translation',sentence.translation)); if (sentence.explanation) s.append(el('div','explanation',sentence.explanation));
      const row = el('div','word-row'), annotate = button(running.has('explain:'+sentence.id)?'解释中…':sentence.translation?'重新解释':'翻译并解释', () => run('explain:'+sentence.id,async()=>{ message('正在翻译并解释…'); await window.lens.explain(entry.id,sentence.id); message('已保存句子解释。'); })); annotate.disabled=running.has('explain:'+sentence.id);
      const term = el('input'); term.placeholder='查询一个短语'; term.ariaLabel='查询短语'; row.append(annotate, term, button('查询',()=>lookup(entry,sentence,term.value.trim()))); s.append(row); card.append(s);
    } list.append(card);
  }
}
function wordDetails(word) { const item=el('div'); item.append(el('p','meaning',word.meaning),el('p','muted',word.part+' '+word.phonetic),el('blockquote','',word.sentence),el('p','',word.usage),el('p','muted',word.example)); return item; }
function renderWords() {
  const list = $('word-list'), q=$('word-search').value.toLowerCase(); list.replaceChildren();
  const matches=state.words.filter(w=>[w.term,w.sentence,w.meaning].some(v=>v.toLowerCase().includes(q)));
  if (!matches.length) list.append(el('div','empty',q?'没有匹配的词。':'点击阅读笔记中的英文单词，即可查词并收藏。'));
  for(const word of matches){const card=el('article','card word-card'); card.append(el('h2','',word.term),el('span','muted','下次复习：'+fmt(word.due)),wordDetails(word)); list.append(card);}
}
function renderReview() {
  const list=$('review-list'); list.replaceChildren(); const pending=due(); list.append(el('div','review-count',`${pending.length} 个词待复习`));
  if(!pending.length){list.append(el('div','empty','今天的复习已经完成。'));return;}
  const word=pending[0],card=el('article','card word-card'); card.append(el('h2','review-prompt',word.term));
  if(revealed.has(word.id)){card.append(wordDetails(word));const row=el('div','actions');for(const [label,remembered] of [['没记住',false],['记住了',true]])row.append(button(label,()=>run('review:'+word.id,async()=>{await window.lens.review(word.id,remembered);revealed.delete(word.id);message('复习进度已保存。');}),remembered?'primary':'secondary'));card.append(row);}
  else card.append(el('blockquote','',word.sentence),button('显示答案',()=>{revealed.add(word.id);renderReview();},'primary'));list.append(card);
}
function fillSettings(){const s=state.settings;$('shortcut').value=s.shortcut||'';$('default-source').value=s.source||'';$('endpoint').value=s.endpoint||'';$('model').value=s.model||'';$('token').placeholder=s.hasToken?'已保存，留空保持原 Key':'输入新的 Key';$('token').value='';$('clear-token').checked=false;settingsLoaded=true;}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{if(b.dataset.tab==='settings')fillSettings();showTab(b.dataset.tab);});
$('capture').onclick=()=>run('capture',()=>window.lens.capture($('source').value));
$('save').onclick = () => run('save', async () => {
  const draft = $('draft');
  const submitted = draft.value;
  await window.lens.add(submitted, $('source').value);
  if (draft.value === submitted) draft.value = '';
  message('原句已保存。点击单词查词，或选择翻译并解释。');
});
$('save-settings').onclick=()=>run('settings',async()=>{state=await window.lens.settings({shortcut:$('shortcut').value,source:$('default-source').value,endpoint:$('endpoint').value,model:$('model').value,token:$('token').value,clearToken:$('clear-token').checked});fillSettings();message('设置已保存。');});
$('word-search').oninput=renderWords;
$('export').onclick=()=>run('export',async()=>{if(await window.lens.export())message('学习记录已导出。');});
window.lens.onData(data=>{state=data;render();});
window.lens.onStatus(message);
window.lens.onOcr(() => {
  showTab('reading');
  message('截图原句已自动保存，可在下方修正。');
});
window.lens.data().then(data=>{state=data;$('source').value=state.settings.source;render();}).catch(e=>message(e.message));
