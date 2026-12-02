const EXAMPLE_NAME = 'studio.blck'

export const exampleSource = `
<logic>
import { signal, computed, batch } from '@blcklab/porma'

const modules = signal([
  { id: 1, name: 'Navigation', status: 'Online' },
  { id: 2, name: 'Telemetry', status: 'Online' },
  { id: 3, name: 'Rendering', status: 'Online' },
  { id: 4, name: 'Communications', status: 'Standby' },
])
const energy = signal(72)
const online = computed(() => modules.value.filter(
  (module) => module.status === 'Online'
).length)

function toggleModule(id) {
  modules.value = modules.value.map((module) => {
    if (module.id !== id) return module
    const status = module.status === 'Online' ? 'Standby' : 'Online'
    return { ...module, status }
  })
}

function recharge() {
  energy.value = Math.min(100, energy.value + 8)
}

function reset() {
  batch(() => {
    energy.value = 72
    modules.value = modules.value.map((module) => ({
      ...module,
      status: module.id === 4 ? 'Standby' : 'Online',
    }))
  })
}
</logic>

<view>
  <section class="mission">
    <div class="hero">
      <div>
        <p class="eyebrow">PORMA / REACTIVE WORKSPACE</p>
        <h2>Mission control.</h2>
        <p>Direct DOM updates. Real reactive state.</p>
      </div>
      <span class="orb" aria-hidden="true"></span>
    </div>
    <div class="metrics">
      <article class="panel">
        <p class="eyebrow">ACTIVE MODULES</p>
        <strong>{online} / 4</strong>
        <p>Click a module to change its state.</p>
      </article>
      <article class="panel">
        <p class="eyebrow">ENERGY RESERVE</p>
        <strong>{energy}%</strong>
        <progress max="100" value={energy.value}>
        </progress>
        <button on.click={recharge}>Recharge +8%</button>
      </article>
    </div>
    <div class="panel">
      <div class="row">
        <h3>System modules</h3>
        <button on.click={reset}>Reset</button>
      </div>
      <ul class="modules">
        <li loop="module in modules" key={module.id}>
          <span>{module.name}</span>
          <button on.click={() => toggleModule(module.id)}>{module.status}</button>
        </li>
      </ul>
    </div>
  </section>
</view>

<style scoped>
.orb {
  width: 100px;
  height: 100px;
  flex: 0 0 100px;
  border: 1px solid #77dec0;
  border-radius: 50%;
  background: radial-gradient(circle at 33% 28%, #7be3b4, #214f47 35%, #101c29 70%);
  box-shadow: 0 0 38px #387e6955, inset -12px -10px 25px #0a111c;
}
.mission {
  display: grid;
  gap: 12px;
}
</style>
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
