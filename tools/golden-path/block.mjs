// Prints the code block of a page that is or holds the given text, exactly
// as a reader copies it. Fails when the page no longer has such a block, so a
// command cannot leave the docs and stay in this check.
//
//   node block.mjs start/install.mdx oore.build/install
import { readFileSync } from 'node:fs'

const [page, text] = process.argv.slice(2)
const source = readFileSync(
  new URL(`../../content/docs/${page}`, import.meta.url),
  'utf8',
)
const all = [
  ...source.matchAll(/^([ \t]*)```\w+[^\n]*\n([\s\S]*?)^\1```/gm),
].map(([, indent, body]) =>
  body
    .split('\n')
    .map((line) => line.replace(indent, ''))
    .join('\n'),
)
const same = all.filter((body) => body.trim() === text)
const blocks = same.length ? same : all.filter((body) => body.includes(text))
if (blocks.length !== 1) {
  console.error(`${page}: ${blocks.length} code blocks hold "${text}", not 1`)
  process.exit(1)
}
process.stdout.write(blocks[0])
