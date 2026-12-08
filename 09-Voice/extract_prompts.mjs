// Prints the call screen's fixed prompts (05-Frontend/src/call/callScript.ts, PROMPTS) as JSON.
// Prompts with a {number} in them are skipped (their numbers change per caller); --with-numbers prints only those.
// Usage: node 09-Voice/extract_prompts.mjs [--with-numbers] > prompts.json
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const src = readFileSync(join(here, '..', '05-Frontend', 'src', 'call', 'callScript.ts'), 'utf8')
const start = src.indexOf('export const PROMPTS')
const end = src.slice(start).search(/\r?\n\}\r?\n/) + start
const body = src.slice(src.indexOf('=', start) + 1, end) + '\n}'
// The PROMPTS block is a plain object literal (strings only), so it can be read as JavaScript
const PROMPTS = Function(`"use strict"; return (${body})`)()
const withNumbers = process.argv.includes('--with-numbers') // also print the prompts with a {number}, as templates
const out = {}
for (const [key, byLang] of Object.entries(PROMPTS)) {
  for (const [lang, text] of Object.entries(byLang)) {
    if (/\{\w+\}/.test(text) !== withNumbers) continue
    ;(out[lang] ??= {})[key] = text
  }
}
process.stdout.write(JSON.stringify(out, null, 1))
