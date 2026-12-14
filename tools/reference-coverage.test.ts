import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { apiProblems, cliProblems } from './reference-coverage'

test('CLI usage blocks match the staged command tree', () => {
  const dir = 'content/docs/reference/cli'
  const read = (file: string) => readFileSync(`${dir}/${file}`, 'utf8')
  const reference = read('commands.mdx')
  const failures = readdirSync(dir)
    .filter((file) => file.endsWith('.mdx') && file !== 'commands.mdx')
    .flatMap((file) =>
      cliProblems(reference, read(file)).map((error) => `${file}: ${error}`),
    )
  expect(failures).toEqual([])
})

test('checks grouped commands, continuations and aliases without inspecting shell flags', () => {
  const reference = '## `oore build run`\n| `-y, --yes, --confirm` | Confirm |'
  const guide = [
    '```text',
    'oore build run|start --yes',
    'oore build run --confirm',
    '   [--removed]',
    '```',
    '```sh',
    'oore build run | jq --raw-output .',
    '```',
  ].join('\n')
  expect(cliProblems(reference, guide)).toEqual([
    'Unknown command: oore build start',
    'oore build run has no --removed',
  ])
})

test('API coverage rejects missing, stale and removed operation pages', () => {
  const spec = {
    paths: {
      '/v1/builds': {
        get: { operationId: 'list' },
        post: { operationId: 'create' },
      },
    },
  }
  const pages = new Map([
    ['list', '- Request: `GET /old`'],
    ['obsolete', ''],
  ])
  expect(apiProblems(spec, pages)).toEqual([
    'Missing or stale API page for GET /v1/builds',
    'Missing or stale API page for POST /v1/builds',
    'Unknown API page: obsolete',
  ])
})
