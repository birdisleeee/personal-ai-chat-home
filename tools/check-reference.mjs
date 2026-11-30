import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createTimeline } from '../examples/timeline.mjs';
import { selectedText } from '../examples/views.mjs';
import { validateCreatedEvent } from '../contracts/chat-contracts.mjs';

await import('../examples/check.mjs');
const fixture = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../contracts/replay-cases.json', import.meta.url)), 'utf8'));
assert.equal(fixture.formatVersion, 1);
for (const scenario of fixture.cases) {
  const timelines = new Map(scenario.conversations.map(id => [id, createTimeline(id)]));
  for (const step of scenario.steps) {
    const apply = () => {
      const event = { type: 'message.created', message: structuredClone(scenario.messages[step.message]) };
      validateCreatedEvent(event);
      return timelines.get(step.target).apply(event);
    };
    if (step.error) assert.throws(apply, error => error.message === step.error, scenario.name);
    else assert.equal(apply(), step.accepted, scenario.name);
  }
  for (const [id, expected] of Object.entries(scenario.expected)) {
    assert.deepEqual(timelines.get(id).list().map(message => message.id), expected, scenario.name + ': ' + id);
  }
  if (scenario.copy) {
    const messages = [...timelines.values()].flatMap(timeline => timeline.list());
    assert.equal(selectedText(messages, new Set(scenario.copy.ids), scenario.copy.conversationId), scenario.copy.text);
  }
  console.log('PASS replay: ' + scenario.name);
}
console.log(fixture.cases.length + ' replay cases passed. This validates reference logic, not a persistent or connected application.');
