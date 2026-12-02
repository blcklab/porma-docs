import assert from 'node:assert/strict'
import { readFile, readdir, mkdtemp, writeFile, rm } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'

const version = '0.1.0-rc.3'
const packages = resolve(process.argv[2] ?? 'node_modules/@blcklab')
const core = join(packages, 'porma')
const compiler = join(packages, 'porma-compiler')

for (const directory of [core, compiler]) {
  const metadata = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'))
  assert.equal(metadata.version, version)
}

const coreRoot = pathToFileURL(join(core, 'src') + '/').href
const runtime = await import(new URL('index.js', coreRoot))
const dom = await import(new URL('dom/index.js', coreRoot))
const { compileBlck } = await import(pathToFileURL(join(compiler, 'src/index.js')).href)

for (const name of ['signal', 'computed', 'effect', 'batch', 'onUnmount']) {
  assert.equal(typeof runtime[name], 'function', `Missing core export: ${name}`)
}
assert.equal(typeof dom.mount, 'function')
assert.equal(typeof compileBlck, 'function')

const value = runtime.signal(2)
const doubled = runtime.computed(() => value.value * 2)
assert.equal(doubled.value, 4)
value.value = 5
assert.equal(doubled.value, 10)

const examples = new URL('../.principia/playground/porma/examples/', import.meta.url)
const scratch = await mkdtemp(join(tmpdir(), 'porma-principia-'))
try {
  for (const name of await readdir(examples)) {
    const runner = new URL(name + '/main.js', examples)
    // Load as ESM even if the repository root is not type: module.
    const runnerFile = join(scratch, name + '-runner.mjs')
    await writeFile(runnerFile, await readFile(runner, 'utf8'))
    const { exampleSource, linkComponent } = await import(pathToFileURL(runnerFile).href)
    const result = compileBlck(exampleSource, { filename: name + '.blck' })
    assert.ok(result.code.includes('export default'), name)
    const compiledFile = join(scratch, name + '.mjs')
    await writeFile(compiledFile, linkComponent(result.code, coreRoot))
    const { default: component } = await import(pathToFileURL(compiledFile).href)
    assert.ok(component?.__pormaComponent, name)
    console.log('Compiled and linked:', name, result.meta?.warnings ?? [])
  }
} finally {
  await rm(scratch, { recursive: true, force: true })
}
console.log('Published Porma runtime and compiler preflight passed. Browser mount still requires acceptance.')
