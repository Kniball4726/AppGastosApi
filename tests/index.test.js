import assert from "node:assert/strict";
import test from "node:test";
import { greet } from "../dist/index.js";

test("greet incluye el nombre del proyecto", () => {
  assert.match(greet(), /AppGastos/);
});
