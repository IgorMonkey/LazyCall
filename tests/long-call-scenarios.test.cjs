const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {
  transcriptContext,
  replyBlock,
  replyContract,
} = require(path.join(process.env.CALLME_TEST_BUILD || path.join(__dirname, '../dist-electron'), 'assistant-context'));

function line(id, text, source = 'remote', startMs = Number(id) * 5000) {
  return { id: String(id), text, source, startMs, endMs: startMs + 4500 };
}

test('a corrected transcript replaces stale recognized wording in the next context snapshot', () => {
  const original = line('42', 'The endpoint returns a 401 on every request.', 'remote', 210000);
  const corrected = {
    ...original,
    text: 'The endpoint returns a 403 on every request.',
    originalText: original.text,
    editedAt: '2026-12-25T00:00:00.000Z',
  };
  const before = transcriptContext([original], 'Why does the endpoint fail?', original);
  const after = transcriptContext([corrected], 'Why does the endpoint fail?', corrected);
  assert(before.some(item => item.text.includes('401')));
  assert(after.some(item => item.text.includes('403')));
  assert(!after.some(item => item.text.includes('401')));
});

test('later transcript answers cannot leak into the current question context', () => {
  const lines = [
    line('0', 'We have not agreed on the retention period.', 'remote', 0),
    line('1', 'Can you confirm the exact retention period?', 'remote', 5000),
    line('2', 'The retention period is 30 days.', 'remote', 10000),
  ];
  const question = lines[1];
  const context = transcriptContext(lines, question.text, question);
  const contract = replyContract(question, replyBlock(lines, question), false);
  assert(context.some(item => item.id === question.id));
  assert(context.some(item => item.text.includes('We have not agreed on the retention period.')));
  assert(!context.some(item => item.text.includes('30 days')));
  assert(contract.includes('не выдумывай значение'));
  assert(contract.includes('скажи это прямо'));
});
