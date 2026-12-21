import assert from 'node:assert/strict'
import test from 'node:test'
import { minifyJson } from '../layers/tools/app/utils/json-size.ts'

for (const [input, expected] of [
  [' { "id": 9007199254740993, "value": 1.0000 } ', '{"id":9007199254740993,"value":1.0000}'],
  ['[ -0, 1E+03, 1e400, 2.000 ]', '[-0,1E+03,1e400,2.000]'],
  ['{ "b": " x  y ", "2": true, "b": null }', '{"b":" x  y ","2":true,"b":null}'],
  [String.raw`[ "a \" b", "\\", "\u0061", "café 🍊" ]`, String.raw`["a \" b","\\","\u0061","café 🍊"]`],
  ['\r\n\t"  yes  "\n', '"  yes  "'],
  ['null', 'null'],
] as const) {
  test(`keeps all JSON tokens in ${input}`, () => {
    assert.equal(minifyJson(input), expected)
  })
}
