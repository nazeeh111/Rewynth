// The presentation accepts observed pairs. Supply fixed classroom examples here.
// The separate browser journey covers the real lesson and native controls.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { mountLesson } from '../docs/lesson/sequence.mjs';

const html = readFileSync(new URL('../docs/lesson/index.html', import.meta.url), 'utf8');
const defaults = ['0x853c49e6748fea9b', '0xda3e39cb94b95bdb'];
const examples = new Map([
  [BigInt(defaults[0]), [14425053563923168794n, 355248013n]],
  [14425053563923168794n, [13821270098544127085n, 41705475n]],
  [0n, [1n, 0n]],
  [1n, [6364136223846793006n, 0n]],
  [6364136223846793006n, [13885033948157127959n, 3837872008n]]
]);

async function fixture(options = {}) {
  const doc = {};
  function element() {
    const children = [], listeners = {};
    return {
      children, textContent: '', value: '', classList: { add() {}, toggle() {} },
      append(child) { children.push(child); },
      replaceChildren() { children.length = 0; },
      setAttribute(name, value) { this[name] = value; },
      removeAttribute(name) { delete this[name]; },
      focus() { doc.activeElement = this; },
      addEventListener(name, fn) { listeners[name] = fn; },
      fire(name = 'click') { return listeners[name]({preventDefault() {}}); }
    };
  }
  const fields = Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m => [m[1], element()]));
  const section = element();
  doc.getElementById = id => fields[id];
  doc.createElement = element;
  doc.querySelector = () => section;
  fields.retry.hidden = true;
  const observed = [];
  const api = {
    async fetchModels() {
      if (options.offline) throw Error();
      return { original: 'A', edited: 'B', manifest: { default_inputs: defaults } };
    },
    parseWord(text) {
      const n = BigInt(text);
      if (n < 0n || n >= 2n ** 64n) throw Error();
      return n;
    },
    hex(n, digits) { return '0x' + n.toString(16).padStart(digits, '0'); },
    transition(side, state, increment) {
      observed.push(side);
      if (options.failRight && side === 'B') throw Error();
      // Synthetic later matches test how much of the history the UI remembers.
      const [updated, result] = examples.get(state) ?? [state, 0n];
      return { state: side === 'A' ? updated : state, increment, result };
    }
  };
  await mountLesson(doc, api);
  return { f: fields, observed, section, doc };
}

test('the first state difference and output difference have separate call numbers', async () => {
  const {f, observed} = await fixture();
  assert.equal(f['original-return'].textContent, '0x152ca78d');
  assert.equal(f['first-state'].textContent, 'Call 1');
  assert.equal(f['first-output'].textContent, 'None yet');
  f.next.fire();
  assert.equal(f['first-output'].textContent, 'Call 2');
  f.small.fire();
  assert.equal(f.base.value, '10');
  assert.equal(f.history.children.length, 1);
  f.next.fire();
  assert.equal(f['original-before'].textContent, '1');
  assert.equal(f['original-state'].textContent, '6364136223846793006');
  assert.equal(f['original-return'].textContent, '0');
  assert.equal(f['first-output'].textContent, 'None yet');
  assert.match(f.observation.textContent, /Different starting states/);
  f.next.fire();
  assert.equal(f['original-return'].textContent, '3837872008');
  assert.equal(f['edited-return'].textContent, '0');
  assert.equal(f['first-output'].textContent, 'Call 3');
  f.next.fire();
  assert.match(f.observation.textContent, /same output/);
  assert.equal(f['first-output'].textContent, 'Call 3');
  assert.equal(observed.length, 12);
});

test('change notation and revisit observations without computing or resetting', async () => {
  const {f, observed, doc} = await fixture();
  f.next.fire();
  f['state-input'].value = '17';
  f.base.value = '10';
  f.base.fire('change');
  assert.equal(f['original-before'].textContent, '14425053563923168794');
  assert.equal(f['original-return'].textContent, '41705475');
  assert.equal(f.history.children[0].children[1].textContent, '355248013');
  assert.equal(f['state-input'].value, '17');
  f.previous.fire();
  assert.equal(f['call-count'].textContent, 'Call 1');
  assert.equal(f['first-output'].textContent, 'Call 2');
  f.next.fire();
  f.history.children[0].children[0].children[0].fire();
  assert.equal(doc.activeElement, f['call-count']);
  assert.equal(f['original-state'].textContent, '14425053563923168794');
  assert.equal(f.history.children.length, 2);
  assert.equal(observed.length, 4);
});

test('bad fields and a failed restart retain the last complete comparison', async () => {
  const options = {};
  const {f, doc} = await fixture(options);
  f.next.fire();
  const before = f['original-state'].textContent;
  f['increment-input'].value = '-1';
  f.inputs.fire('submit');
  assert.equal(doc.activeElement, f['increment-input']);
  f['increment-input'].value = '1';
  for (const bad of ['-1', ' ', '0x', '1e3', '18446744073709551616']) {
    f['state-input'].value = bad;
    f.inputs.fire('submit');
    assert.equal(doc.activeElement, f['state-input']);
    assert.equal(f['state-input']['aria-invalid'], 'true');
    assert.equal(f['increment-input']['aria-invalid'], undefined);
    assert.equal(f.history.children.length, 2);
  }
  f['state-input'].value = '0';
  options.failRight = true;
  f.inputs.fire('submit');
  assert.equal(f['load-error'].hidden, false);
  assert.equal(f.history.children.length, 2);
  assert.equal(f['original-state'].textContent, before);
  options.failRight = false;
  f.inputs.fire('submit');
  assert.equal(f['load-error'].hidden, true);
  assert.equal(f.history.children.length, 1);
  assert.equal(f['state-input']['aria-invalid'], undefined);
});

test('an unavailable example can be retried and the 16-call limit is reversible', async () => {
  const options = {offline: true};
  const {f, observed, section} = await fixture(options);
  assert.equal(f.retry.hidden, false);
  assert.equal(section['aria-busy'], 'false');
  assert.equal(f.history.children.length, 0);
  options.offline = false;
  await f.retry.fire();
  assert.equal(f.retry.hidden, true);
  options.failRight = true;
  f.next.fire();
  assert.equal(f.history.children.length, 1);
  options.failRight = false;
  for (let i = 1; i < 16; i++) f.next.fire();
  assert.equal(f.next.disabled, true);
  assert.equal(f.history.children.length, 16);
  const count = observed.length;
  f.next.fire();
  f.previous.fire();
  assert.equal(f.next.disabled, false);
  f.next.fire();
  assert.equal(observed.length, count);
  f.reset.fire();
  assert.equal(f.next.disabled, false);
  assert.equal(f.previous.disabled, true);
  assert.equal(f.history.children.length, 1);
});

test('unsigned display keeps the largest word intact and reports a finite all-equal fixture', async () => {
  const {f} = await fixture();
  f['state-input'].value = '18446744073709551615';
  f['increment-input'].value = '0x1';
  f.inputs.fire('submit');
  assert.equal(f['original-before'].textContent, '0xffffffffffffffff');
  f.base.value = '10';
  f.base.fire('change');
  assert.equal(f['original-before'].textContent, '18446744073709551615');
  assert.equal(f['increment-input'].value, '0x1');
  // The synthetic default in this fixture repeats a pair. No real sequence is inferred.
  for (let i = 1; i < 16; i++) f.next.fire();
  assert.equal(f['first-state'].textContent, 'None in 16');
  assert.equal(f['first-output'].textContent, 'None in 16');
});
