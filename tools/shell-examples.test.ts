import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { shellProblems } from './shell-examples'

const docs = 'content/docs'

test('every oore command in the docs exists, with its flags', () => {
  const read = (file: string) => readFileSync(`${docs}/${file}`, 'utf8')
  const reference = read('reference/cli/commands.mdx')
  const failures = [...new Bun.Glob('**/*.mdx').scanSync(docs)]
    .filter((file) => !file.endsWith('cli/commands.mdx'))
    .flatMap((file) =>
      shellProblems(reference, read(file)).map((error) => `${file}: ${error}`),
    )
  expect(failures).toEqual([])
})

const reference = [
  '## `oore build run`',
  '| `-y, --yes` | Confirm |',
  '| `--branch <BRANCH>` | Branch |',
  '## `oore status`',
].join('\n')
const inBash = (...lines: string[]) =>
  shellProblems(reference, ['```bash', ...lines, '```'].join('\n'))

test('finds wrong commands and flags wherever a shell can run them', () => {
  expect(
    inBash(
      'oore builds run',
      'A=1 ~/.oore/bin/oore build start',
      'oore build run \\',
      '  --brnch main',
      'cd app && oore status --yes | jq --raw-output .',
      'docker compose exec oore oore stats',
    ),
  ).toEqual([
    'Unknown command: oore builds',
    'Unknown command: oore build start',
    'oore build run has no --brnch',
    'oore status has no --yes',
    'Unknown command: oore stats',
  ])
  expect(shellProblems(reference, 'Run `oore build start`.')).toEqual([
    'Unknown command: oore build start',
  ])
  expect(
    shellProblems(reference, '1. Do\n\n   ```sh\n   oore nope\n   ```\n'),
  ).toEqual(['Unknown command: oore nope'])
})

test('leaves correct commands, values, comments and other tools alone', () => {
  expect(
    inBash(
      'oore build run App -y --branch --odd-name # --not-a-flag',
      'oore build run --branch=main; git push --force',
      "echo 'oore nope'",
    ),
  ).toEqual([])
  expect(shellProblems(reference, 'Every `oore build` command')).toEqual([])
})
