const EXAMPLE_NAME = 'batch.blck'

export const exampleSource = `
<logic>
import { signal, computed, effect, batch, onUnmount } from '@blcklab/porma'

const first = signal(3)
const second = signal(4)
const total = computed(() => first.value + second.value)
const effectRuns = signal(0)

let previousRuns = 0
const stop = effect(() => {
  // Track the input signals, not the counter itself.
  const current = first.value + second.value
  record(current)
})

function record(current) {
  effectRuns.value = ++previousRuns
  console.log('Observed total:', current)
}

function updateSeparately() {
  first.value++
  second.value++
}

function updateTogether() {
  batch(() => {
    first.value++
    second.value++
  })
}

onUnmount(stop)
</logic>

<view>
  <section class="stack">
    <div class="hero">
      <div>
        <p class="eyebrow">02 / EFFECTS</p>
        <h2>Reactive transactions.</h2>
        <p>Observe the effect run count after updating two signals.</p>
      </div>
    </div>
    <div class="metrics">
      <article class="panel">
        <p>Signal A</p>
        <strong>{first}</strong>
      </article>
      <article class="panel">
        <p>Signal B</p>
        <strong>{second}</strong>
      </article>
      <article class="panel">
        <p>Computed sum</p>
        <strong>{total}</strong>
      </article>
    </div>
    <article class="panel">
      <p class="eyebrow">EFFECT EXECUTIONS</p>
      <strong>{effectRuns}</strong>
    </article>
    <div class="row">
      <button on.click={updateSeparately}>Update separately</button>
      <button on.click={updateTogether}>Batch updates</button>
    </div>
  </section>
</view>
`.trim()

const PACKAGE_ROOT = 'https://cdn.jsdelivr.net/npm/@blcklab/porma@0.1.0-rc.3/src/'

const modulePaths = {
  '@blcklab/porma': 'index.js',
  '@blcklab/porma/dom': 'dom/index.js',
  '@blcklab/porma/runtime': 'runtime/index.js',
}

// The compiler emits bare imports. Resolve only the known Porma entry points.
export function linkComponent(code, root = PACKAGE_ROOT) {
  return code.replace(
    /(^[ \t]*import[^;\n]*?\bfrom\s*)(['"])([^'"\n]+)\2/gm,
    (statement, prefix, quote, specifier) => {
      if (!Object.hasOwn(modulePaths, specifier)) {
        throw new Error('Unsupported component import: ' + specifier)
      }
      return prefix + JSON.stringify(new URL(modulePaths[specifier], root).href)
    },
  )
}

export async function run({ module, imports }) {
  const { compileBlck } = imports.compiler
  const { mount } = imports.dom
  if (typeof module.signal !== 'function') {
    throw new Error('Porma core did not load.')
  }

  const source = document.getElementById('source')
  const output = document.getElementById('generated')
  const status = document.getElementById('status')
  const target = document.getElementById('component')
  const compileButton = document.getElementById('compile')
  const resetButton = document.getElementById('reset')
  const toggleButton = document.getElementById('toggle-code')
  const codePanel = document.getElementById('code-panel')
  const events = new AbortController()
  let mounted = null
  let revision = 0
  let disposed = false

  source.value = exampleSource
  codePanel.hidden = true

  async function compileAndMount() {
    const current = ++revision
    compileButton.disabled = true
    status.textContent = 'Compiling…'
    let objectUrl

    try {
      const start = performance.now()
      const result = compileBlck(source.value, { filename: EXAMPLE_NAME })
      const elapsed = performance.now() - start
      output.textContent = result.code

      // The browser executes real compiler output inside Principia's iframe.
      objectUrl = URL.createObjectURL(new Blob(
        [linkComponent(result.code)], { type: 'text/javascript' },
      ))
      const component = await import(objectUrl)
      if (disposed || current !== revision) return

      mounted?.unmount()
      mounted = mount(component.default, target)
      const warnings = result.meta?.warnings ?? []
      status.textContent = 'Compiled in ' + elapsed.toFixed(2) + ' ms' +
        (warnings.length ? ' · ' + warnings.length + ' warning(s)' : ' · Mounted')
      if (warnings.length) console.warn(warnings)
    } catch (error) {
      if (!disposed && current === revision) {
        status.textContent = 'Compilation or mount failed: ' + error.message
        console.error(error)
      }
      throw error
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      if (!disposed && current === revision) compileButton.disabled = false
    }
  }

  const listen = (node, callback) => node.addEventListener('click', callback, {
    signal: events.signal,
  })

  listen(compileButton, () => { void compileAndMount().catch(() => {}) })
  listen(resetButton, () => {
    source.value = exampleSource
    void compileAndMount().catch(() => {})
  })
  listen(toggleButton, () => {
    codePanel.hidden = !codePanel.hidden
    toggleButton.setAttribute('aria-expanded', String(!codePanel.hidden))
    toggleButton.textContent = codePanel.hidden ? 'Generated JS' : 'Hide generated JS'
  })

  function cleanup() {
    disposed = true
    revision++
    events.abort()
    mounted?.unmount()
  }

  try {
    await compileAndMount()
  } catch (error) {
    cleanup()
    throw error
  }
  return cleanup
}
