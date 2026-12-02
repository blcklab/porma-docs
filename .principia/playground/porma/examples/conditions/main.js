const EXAMPLE_NAME = 'conditions.blck'

export const exampleSource = `
<logic>
import { signal } from '@blcklab/porma'

const mounted = signal(true)
const visible = signal(true)
</logic>

<view>
  <section class="stack">
    <div class="hero">
      <div>
        <p class="eyebrow">04 / CONDITIONS</p>
        <h2>Presence & visibility.</h2>
        <p>Compare Porma's if and show directives.</p>
      </div>
    </div>
    <div class="metrics">
      <article class="panel stack">
        <h3>Conditional mount</h3>
        <button on.click={() => mounted.value = !mounted.value}>Toggle if</button>
        <div if={mounted.value} class="notice">This block is mounted.</div>
      </article>
      <article class="panel stack">
        <h3>Visibility</h3>
        <button on.click={() => visible.value = !visible.value}>Toggle show</button>
        <div show={visible.value} class="notice">This block stays in the DOM.</div>
      </article>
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
