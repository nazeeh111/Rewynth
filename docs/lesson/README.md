# Browser state lesson

[Open the PCG32 sequence lesson](https://nazeeh111.github.io/Rewynth/lesson/)

This static lesson runs Rewynth's recovered PCG32 transition and its deliberate
lost-store edit. Both are actual C exports compiled to WebAssembly. Each click
passes that model's complete post-state into its next call. Decimal and hex
inputs stay exact through unsigned 64-bit `BigInt` values.

The browser does not recover arbitrary code, execute the original ARM64 artifact
or issue fresh solver queries. Use the [local workbench](../../README.md#run-it)
for fresh recovery and solver comparisons; imported artifacts remain analysis
data. The example does not demonstrate an
upstream PCG bug or assess random-generator quality.

## A two-minute exercise

1. Choose **Try 0 and 1**. On call 1 both outputs are zero.
   A carries 1 into the next call and B carries 0.
2. Choose **Run next call** once. On call 2 both outputs are still zero,
   even though the starting states differ. Predict the third output.
3. Choose **Run next call** again. On call 3, A outputs 3837872008 and
   B outputs 0. This is the first time the outputs differ.
4. Set **Display** to hexadecimal. A now reads `0xe4c14788`. The history
   still contains three calls. Changing the base leaves your typed input intact.
5. Use **Previous** or select a number under **Review recorded calls**.
   The markers show the first differences across the calls you have
   recorded. You can revisit those steps without extending the sequence.
   **Reset example** restores the initial classroom example in hexadecimal.

The strip compares A and B on each of up to 16 calls. An equals sign
means the pair agrees, a crossed equals sign means it differs, and a
blank marks a call you have yet to run. If you change the starting numbers,
use unsigned integers between 0 and 18446744073709551615 in decimal or
`0x` hexadecimal. Invalid entries preserve the last complete comparison.

These are finite examples. The 32-bit output depends on the state at
the start of a call. Distinct 64-bit states can yield an identical
output. See Melissa O'Neill’s [PCG32 description](https://www.pcg-random.org/using-pcg-c-basic.html).

## Preview

From the repository root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open `http://127.0.0.1:8000/lesson/`. There are no external scripts, fonts,
accounts or model services. A modern browser with WebAssembly, BigInt and Web
Crypto is required; use loopback or HTTPS. Failed model loads leave the controls
disabled and show an error rather than substituted results.

## Check the lesson interface

From the checkout root, run `node --test tests/lesson.test.mjs` with
Node.js 22 or newer to exercise the presentation with fixed classroom
values. The focused [browser test](../../tests/lesson.browser.cjs)
checks the static lesson in Chrome at 320, 390, 768 and 1280 pixels on
lesson pull requests. It uses keyboard input, changes bases and checks
recovery after an invalid number.

## Reproduce the models

Install Rewynth in a virtual environment as described in the root README. Use
new output directories so existing evidence remains intact:

```sh
.venv/bin/python examples/state_lab.py --output state-lab-new
.venv/bin/python examples/build_browser_lesson.py \
  --evidence state-lab-new --output lesson-model-new \
  --compiler /path/to/llvm/bin/clang
.venv/bin/python examples/check_browser_lesson.py --model lesson-model-new
```

The compiler needs a paired `wasm-ld` and the `wasm32` target, with no C standard
library requirement. The shipped build used the official Emscripten 6.0.13 LLVM
toolchain. The builder includes the emitted C, bridge, exact expression JSON,
solver evidence and licenses. Its manifest records the recovery source commit,
compiler, artifact/function hashes, native-source hashes and asset hashes. A
fresh recovery can produce different solver witnesses or equivalent source;
the manifest binds each build to its own evidence.

The current model assets were generated from recovery source commit
`01fbd2e2f02e510102cad16e87c2d3a9fe2069ed`. This identifies the engine and fixture
used for recovery, not the later commit that adds this interface. Rebuilding does
not overwrite the shipped `model/` directory; inspect and verify a new build
before replacing it.

## Controls and scope

```sh
python3 examples/check_browser_lesson.py
```

Clang and Node are required. The checker freshly compiles the licensed portable
PCG source on the host and compares both shipped Wasm exports with 32 input
pairs over three successive calls: 192 native calls and 192 Wasm transitions.
The edited control explicitly discards the native state write. It also checks
asset hashes, exact input parsing and word bounds. CI runs this check on Linux
and ARM64 macOS. This is a finite controlled comparison, not universal CPU
equivalence. The [saved receipt](verification/native-wasm-controls.json) records
the local macOS run and the exact modules it checked.

The recorded `unsat` result concerns equality within Rewynth's implemented
instruction model and declared two-word memory region/input domain. The `sat`
edit result identifies a differing post-state while the immediate returns
agree. Neither status establishes the correctness of the CPU model itself.

PCG32 is by Melissa O'Neill, licensed under Apache-2.0. The actual source notice,
[PCG license](model/PCG-LICENSE.txt), and Rewynth's consolidated
[license and attribution](model/REWYNTH-LICENSE.txt) are included.
