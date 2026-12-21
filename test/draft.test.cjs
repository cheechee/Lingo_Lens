const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

function openEditor() {
  const nodes = new Map();
  const document = {
    querySelectorAll: () => [],
    createElement: () => ({}),
    getElementById(id) {
      if (!nodes.has(id)) nodes.set(id, {
        value: '', focus() {}, setSelectionRange() {}, replaceChildren() {}, append() {}
      });
      return nodes.get(id);
    }
  };
  const lens = {
    onData() {}, onStatus() {}, onOcr(handler) { this.receive = handler; },
    async data() { return { words: [], captures: [], settings: {} }; },
    async add() {}
  };
  vm.runInNewContext(readFileSync(require.resolve('../src/renderer.js'), 'utf8'), { document, window: { lens } });
  return { draft: nodes.get('draft') || document.getElementById('draft'), save: nodes.get('save').onclick, lens };
}

test('已自动保存的截图不覆盖草稿或重复填入输入框', () => {
  const { draft, lens } = openEditor();
  draft.value = 'Unfinished';
  lens.receive({ original: 'First.' });
  lens.receive({ original: 'Second.' });
  assert.equal(draft.value, 'Unfinished');
});

test('保存时保留后续编辑，保存成功后清空未变动的草稿', async () => {
  const { draft, save } = openEditor();
  draft.value = 'One';
  const pending = save();
  draft.value = 'Two';
  await pending;
  assert.equal(draft.value, 'Two');
  await save();
  assert.equal(draft.value, '');
});
