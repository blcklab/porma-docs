# Porma Playground

Open the Playground in [Principia](https://principia.blcklab.vercel.app/blcklab/porma).

The seven examples compile editable `.blck` source with `@blcklab/porma-compiler@0.1.0-rc.3` and mount the generated component with `@blcklab/porma@0.1.0-rc.3`. No Vite plugin or server is needed in the browser. All execution remains inside the existing DOM Playground sandbox.

Each example has a live preview, editable source, a compile button, a reset button, and generated JavaScript inspection. The default Component Studio is a reactive dashboard designed for a portfolio screenshot. Expand the preview for the clearest composition.

The component linker supports the three pinned core, runtime and DOM imports. Arbitrary dependencies, multi-file component imports, router integration and full TypeScript tooling are outside this standalone demo's scope. Use the regular Vite integration for full applications.

## Verify before publishing

```bash
CHECK_DIR=$(mktemp -d)
npm install --prefix "$CHECK_DIR" --no-save --ignore-scripts \
  @blcklab/porma@0.1.0-rc.3 @blcklab/porma-compiler@0.1.0-rc.3
node scripts/verify-principia-porma.mjs "$CHECK_DIR/node_modules/@blcklab"
```

The preflight compiles and links every example with the published packages. Then test the actual browser preview: switch modules, recharge, reset, change radius, compare batch counts, reorder tasks, toggle conditions, edit inputs, and compile edited source. Verify that invalid source gives a diagnostic and that switching examples releases the old component.

If a Principia configuration already exists, preserve its documentation settings and merge the `playground.manifest` setting. Do not replace existing Playground examples blindly.
