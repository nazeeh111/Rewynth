// Keep the observed steps separate from their notation and the student's current view.
const limit = 16;

function firstDifference(rows, key) {
  const index = rows.findIndex(row => row[key]);
  if (index >= 0) return 'Call ' + (index + 1);
  return rows.length < limit ? 'None yet' : 'None in 16';
}

function describe(rows, index) {
  const current = rows[index];
  let text;
  if (current.outputDiffers) {
    text = 'The outputs differ. Each sequence used its own starting state for this call.';
  } else if (current.beforeA !== current.beforeB) {
    text = 'Different starting states gave the same output on this call.';
  } else {
    text = 'Both sequences used the same starting state and gave the same output.';
  }
  text += current.stateDiffers ? ' Their next states differ.' : ' Their next states match.';
  if (index + 1 === limit) text += ' You reached 16 calls. Review a previous step or reset.';
  return 'Call ' + (index + 1) + '. ' + text;
}

export async function mountLesson(doc, { fetchModels, parseWord, hex, transition }) {
  const $ = id => doc.getElementById(id);
  const fields = ['state', 'increment'];
  const experiment = doc.querySelector('.experiment');
  let models;
  let rows = [];
  let index = 0;

  function value(n, digits = 16) {
    return $('base').value === '10' ? BigInt.asUintN(digits * 4, BigInt(n)).toString() : hex(n, digits);
  }

  function message(id, text = '') {
    $(id).textContent = text;
    $(id).hidden = !text;
  }

  function cell(parent, tag, text) {
    const el = doc.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  }

  // Each call is committed only after both sequences provide a result.
  function observe(left, right) {
    const a = transition(models.original, left.state, left.increment);
    const b = transition(models.edited, right.state, right.increment);
    return {
      beforeA: left.state, beforeB: right.state, increment: left.increment, a, b,
      stateDiffers: a.state !== b.state || a.increment !== b.increment,
      outputDiffers: a.result !== b.result
    };
  }

  function drawStrip() {
    const strip = $('strip');
    strip.replaceChildren();
    for (const [label, key] of [['Call', null], ['State', 'stateDiffers'], ['Output', 'outputDiffers']]) {
      cell(strip, 'span', label);
      for (let i = 0; i < limit; i++) {
        const observed = rows[i];
        const symbol = observed ? (observed[key] ? '≠' : '=') : '';
        const el = cell(strip, 'span', key ? symbol : String(i + 1));
        el.className = !key ? 'number' : !observed ? 'blank' : observed[key] ? 'different' : 'same';
        if (i === index) el.classList.add('current');
      }
    }
  }

  function history() {
    $('history').replaceChildren();
    rows.forEach((row, i) => {
      const tr = cell($('history'), 'tr', '');
      const heading = cell(tr, 'th', '');
      heading.scope = 'row';
      const button = cell(heading, 'button', String(i + 1));
      button.type = 'button';
      button.setAttribute('aria-label', 'Review call ' + (i + 1));
      if (i === index) button.setAttribute('aria-current', 'step');
      button.addEventListener('click', () => visit(i, true));
      cell(tr, 'td', value(row.a.result, 8));
      const other = cell(tr, 'td', value(row.b.result, 8));
      other.classList.toggle('different', row.outputDiffers);
      cell(other, 'span', row.outputDiffers ? ' different output' : ' same output').className = 'sr-only';
      const state = cell(tr, 'td', row.stateDiffers ? '≠' : '=');
      state.classList.toggle('different', row.stateDiffers);
      state.setAttribute('aria-label', row.stateDiffers ? 'Different states' : 'Same state');
    });
  }

  function render() {
    const row = rows[index];
    for (const [prefix, before, after] of [['original', row.beforeA, row.a], ['edited', row.beforeB, row.b]]) {
      $(prefix + '-before').textContent = value(before);
      $(prefix + '-return').textContent = value(after.result, 8);
      $(prefix + '-state').textContent = value(after.state);
      $(prefix + '-increment').textContent = value(after.increment);
    }
    $('edited-state').classList.toggle('different', row.a.state !== row.b.state);
    $('edited-increment').classList.toggle('different', row.a.increment !== row.b.increment);
    $('edited-return').classList.toggle('different', row.outputDiffers);
    $('call-count').textContent = 'Call ' + (index + 1);
    $('recorded').textContent = rows.length + ' of 16 calls recorded';
    $('first-state').textContent = firstDifference(rows, 'stateDiffers');
    $('first-output').textContent = firstDifference(rows, 'outputDiffers');
    $('observation').textContent = describe(rows, index);
    $('starting-inputs').textContent = 'Initial state ' + value(rows[0].beforeA) +
      ' · Increment ' + value(rows[0].increment);
    $('next').textContent = index + 1 < rows.length ? 'Next recorded call' : 'Run next call';
    $('next').disabled = index + 1 === limit;
    $('previous').disabled = index === 0;
    drawStrip();
    history();
  }

  function visit(i, focus = false) {
    index = i;
    message('load-error');
    render();
    if (focus || doc.activeElement?.disabled) $('call-count').focus();
  }

  function clearField(key) {
    $(key + '-input').removeAttribute('aria-invalid');
    message(key + '-error');
    if (fields.every(k => $(k + '-error').hidden)) message('input-error');
  }

  function start(words, presetBase) {
    const initial = { state: words[0], increment: words[1] };
    const first = observe(initial, initial);
    rows = [first];
    if (presetBase) {
      $('base').value = presetBase;
      fields.forEach((key, i) => { $(key + '-input').value = value(words[i]); });
    }
    fields.forEach(clearField);
  }

  function attempt(action) {
    try {
      action();
    } catch {
      message('load-error', 'This call could not finish. Your comparison is unchanged. Try the action again.');
      $('load-error').focus();
    }
  }

  $('previous').addEventListener('click', () => {
    if (index > 0) visit(index - 1, index === 1);
  });
  $('next').addEventListener('click', () => attempt(() => {
    if (!rows.length || index + 1 >= limit) return;
    if (index + 1 === rows.length) rows.push(observe(rows[index].a, rows[index].b));
    visit(index + 1, index + 2 === limit);
  }));
  $('base').addEventListener('change', () => { if (rows.length) render(); });
  $('small').addEventListener('click', () => attempt(() => {
    start([0n, 1n], '10');
    visit(0, true);
  }));
  $('reset').addEventListener('click', () => attempt(() => {
    start(models.manifest.default_inputs.map(parseWord), '16');
    visit(0);
  }));

  for (const key of fields) $(key + '-input').addEventListener('input', () => clearField(key));
  $('inputs').addEventListener('submit', event => {
    event.preventDefault();
    if (!rows.length) return;
    fields.forEach(clearField);
    const words = [];
    let invalid;
    for (const key of fields) {
      const input = $(key + '-input');
      try {
        const text = input.value.trim();
        if (!/^(?:[0-9]+|0x[0-9a-f]+)$/i.test(text)) throw new Error();
        words.push(parseWord(text));
      } catch {
        input.setAttribute('aria-invalid', 'true');
        message(key + '-error', 'Enter a whole number in range, in decimal or 0x hexadecimal.');
        invalid ??= input;
      }
    }
    if (invalid) {
      message('input-error', 'Correct the marked fields. Your current comparison is unchanged.');
      invalid.focus();
      return;
    }
    attempt(() => {
      start(words);
      visit(0, true);
    });
  });

  async function load() {
    experiment.setAttribute('aria-busy', 'true');
    message('load-error');
    $('retry').disabled = true;
    $('call-count').textContent = 'Loading example';
    $('observation').textContent = 'Loading both sequences…';
    try {
      models = await fetchModels();
      start(models.manifest.default_inputs.map(parseWord), '16');
      const retried = !$('retry').hidden;
      $('retry').hidden = true;
      for (const id of ['reset', 'apply', 'small', 'base', 'state-input', 'increment-input']) {
        $(id).disabled = false;
      }
      visit(0, retried);
    } catch {
      $('call-count').textContent = 'Example unavailable';
      $('observation').textContent = 'No calls recorded. You can still read the worked example below.';
      message('load-error', 'Could not load both sequences. Open the lesson over HTTPS or localhost and retry.');
      $('retry').hidden = false;
      $('retry').disabled = false;
    } finally {
      experiment.setAttribute('aria-busy', 'false');
    }
  }

  $('retry').addEventListener('click', load);
  await load();
}
