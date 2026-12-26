import test from "node:test";
import assert from "node:assert/strict";
import "../ui/engine.js";

const E = globalThis.KuKuTouchKeymapEngine;

test("clampOpacity and isValidShareCode validate touch keymap inputs", () => {
  assert.equal(E.CONTROL_KINDS.length, 8);
  assert.equal(E.clampOpacity(3), 15);
  assert.equal(E.clampOpacity(78), 80);
  assert.equal(E.isValidShareCode(E.SHARE_PREFIX + "eyJpZCI6MSwibmFtZSI6ImZwcyJ9"), true);
  assert.equal(E.isValidShareCode("invalid"), false);
});
