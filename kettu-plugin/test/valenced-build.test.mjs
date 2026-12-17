import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const manifest = JSON.parse(await readFile(new URL("../dist-valenced/manifest.json", import.meta.url), "utf8"));
const script = await readFile(new URL("../dist-valenced/index.js", import.meta.url), "utf8");

assert.equal(manifest.format, 1);
assert.equal(manifest.id, "key-intercept");
assert.equal(manifest.dist?.script, "index.js");
assert.ok(manifest.dependencies?.["valenced.api"]);
assert.ok(manifest.dependencies?.discord);
assert.doesNotMatch(script, /globalThis\?\.vendetta|\}\)\(vendetta\)/);

let options;
let beforePatch = null;
let intervalId = 0;
const originalSetInterval = globalThis.setInterval;
const originalSetTimeout = globalThis.setTimeout;
const originalClearInterval = globalThis.clearInterval;
const React = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState: initialValue => [typeof initialValue === "function" ? initialValue() : initialValue, () => {}],
    useEffect() {},
    useRef: current => ({ current }),
    useCallback: callback => callback
};
const ReactNative = {
    View: "View",
    Text: "Text",
    TextInput: "TextInput",
    Pressable: "Pressable",
    Dimensions: { get: () => ({ height: 900 }) }
};
globalThis.setInterval = () => ++intervalId;
globalThis.setTimeout = () => ++intervalId;
globalThis.clearInterval = () => {};

const loadedPlugin = new Function("valenced", "plugin", `return ${script};`)(
    {
        modules: {
            finders: {
                filters: { withProps: (...props) => props },
                lookupModule: () => [{ sendMessage() {} }, 0]
            },
            native: {
                fs: {
                    getConstants: () => ({ files: "/mock/files" }),
                    existsSync: () => false,
                    writeFileSync() {}
                }
            }
        },
        react: { React, ReactNative, native: {} },
        patcher: {
            before(target, method) {
                assert.equal(method, "sendMessage");
                assert.equal(typeof target.sendMessage, "function");
                beforePatch = true;
                return () => {
                    beforePatch = false;
                };
            }
        }
    },
    pluginOptions => {
        options = pluginOptions;
        return pluginOptions;
    }
);

assert.strictEqual(loadedPlugin.default, options);
assert.equal(typeof options.start, "function");
assert.equal(typeof options.stop, "function");
assert.equal(typeof options.SettingsComponent, "function");
try {
    await options.start();
    assert.equal(beforePatch, true);
    const settingsElement = options.SettingsComponent({});
    assert.ok(settingsElement);
    assert.equal(typeof settingsElement.type, "function");
    const settingsOutput = settingsElement.type(settingsElement.props);
    assert.equal(settingsOutput.type, ReactNative.View);
} finally {
    try {
        await options.stop();
    } finally {
        globalThis.setInterval = originalSetInterval;
        globalThis.setTimeout = originalSetTimeout;
        globalThis.clearInterval = originalClearInterval;
    }
}
assert.equal(beforePatch, false);

console.log("valenced plugin build test passed");
