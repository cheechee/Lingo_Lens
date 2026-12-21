const $ = id => document.getElementById(id);
const api = window.study;
let text, entry, pending = false;
const status = value => { $('status').textContent = value; };
$('close').onclick = () => window.close();
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !e.isComposing) window.close();
});
$('notes').onclick = () => api.notes();
api.status(status);
api.receive(value => {
  entry = value;
  text = entry.original;
  $('actions').hidden = false;
  render();
  status('原句已自动保存。点击单词查词。');
});

function button(label, className, click) {
  const node = document.createElement('button');
  node.className = className;
  node.textContent = label;
  node.onclick = click;
  return node;
}
function render() {
  const normalized = text.trim().replace(/\s+/g, ' ');
  const segments = new Intl.Segmenter('en', { granularity: 'sentence' }).segment(normalized);
  $('sentences').replaceChildren();
  Array.from(segments).forEach(({ segment }, index) => {
    const row = document.createElement('article');
    for (const token of segment.trim().split(/([A-Za-z]+(?:['’-][A-Za-z]+)*)/g)) {
      row.append(/^[A-Za-z]/.test(token) ? button(token, 'term', () => studySentence(index, token)) : token);
    }
    row.append(button('翻译并解释', 'translate', () => studySentence(index)));
    $('sentences').append(row);
  });
}
$('edit').onclick = async () => {
  if (pending) return;
  const editor = $('editor');
  if (editor.hidden) {
    editor.value = text;
    editor.hidden = false;
    $('sentences').hidden = true;
    $('answer').hidden = true;
    status('修改过的句子需要重新翻译。');
    $('edit').textContent = '完成修正';
    editor.focus();
  } else {
    if (!editor.value.trim()) return status('请输入英文原句。');
    pending = true;
    try {
      entry = await api.correct(entry.id, entry.original, editor.value);
      text = entry.original;
    } catch (error) { return status(error.message); }
    finally { pending = false; }
    editor.hidden = true;
    $('sentences').hidden = false;
    $('edit').textContent = '修正文字';
    render();
    status('修正已保存。');
  }
};

async function studySentence(index, term) {
  if (pending) return;
  pending = true;
  $('answer').hidden = true;
  try {
    status('原句已保存，正在查询…');
    const sentence = entry.sentences[index];
    let lines;
    if (term) {
      const w = await api.lookup(entry.id, sentence.id, term);
      lines = [[w.term, w.phonetic, w.part].filter(Boolean).join(' '), w.meaning, w.usage, w.example];
      status('已加入生词本。');
    } else {
      if (!sentence.translation) Object.assign(sentence, await api.explain(entry.id, sentence.id));
      lines = [sentence.translation, sentence.explanation];
      status('翻译与解释已保存。');
    }
    $('answer').textContent = lines.filter(Boolean).join('\n');
    $('answer').hidden = false;
    $('answer').scrollIntoView({ block: 'nearest' });
  } catch (error) {
    status((entry ? '原句已保存。' : '') + error.message);
    $('status').scrollIntoView({ block: 'nearest' });
  } finally {
    pending = false;
  }
}

