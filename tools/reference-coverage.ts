// The CLI reference comes from Clap. Only check usage blocks, since shell
// examples may contain pipelines, substitutions and flags for other tools.
export function cliProblems(reference: string, guide: string) {
  const commands = new Map<string, Set<string>>()
  for (const section of reference.split(/^## /m).slice(1)) {
    const name = /^`(oore [^`]+)`/.exec(section)?.[1]
    if (!name) continue
    const flags = new Set(['--color', '--header', '--help'])
    for (const row of section.matchAll(/^\| `([^`]+)` \|/gm)) {
      for (const flag of row[1]!.match(/--[a-z][a-z0-9-]*/g) ?? [])
        flags.add(flag)
    }
    // Clap inherits these options from the parent, absent in the leaf table.
    if (name.startsWith('oore runner config ')) {
      flags.add('--config')
      flags.add('--json')
    }
    commands.set(name, flags)
  }
  if (!commands.size) return ['Empty CLI reference']
  const problems: string[] = []
  for (const block of guide.matchAll(/^```text\n([\s\S]*?)^```/gm)) {
    const usage = block[1]!.replace(/\n[ \t]+/g, ' ')
    for (const line of usage.split('\n')) {
      const prefix = /^oore(?: [a-z][a-z0-9|-]*)+/.exec(line)?.[0]
      if (!prefix) continue
      const words = prefix.split(' ')
      const last = words.pop()!
      for (const variant of last.split('|')) {
        const name = [...words, variant].join(' ')
        const flags = commands.get(name)
        if (!flags) {
          problems.push(`Unknown command: ${name}`)
          continue
        }
        for (const flag of line.match(/--[a-z][a-z0-9-]*/g) ?? []) {
          if (!flags.has(flag)) problems.push(`${name} has no ${flag}`)
        }
      }
    }
  }
  return problems
}

type Document = {
  paths: Record<string, Record<string, { operationId?: string }>>
}

export function apiProblems(spec: Document, pages: Map<string, string>) {
  const problems: string[] = []
  const expected = new Set<string>()
  for (const [route, methods] of Object.entries(spec.paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      if (!/^(get|post|put|patch|delete|head|options|trace)$/.test(method))
        continue
      const request = method.toUpperCase() + ' ' + route
      const id = operation.operationId
      if (!id || expected.has(id)) {
        problems.push('Missing or duplicate operation ID for ' + request)
        continue
      }
      expected.add(id)
      if (!pages.get(id)?.includes('- Request: `' + request + '`')) {
        problems.push('Missing or stale API page for ' + request)
      }
    }
  }
  if (!expected.size) problems.push('Empty API reference')
  for (const id of pages.keys()) {
    if (!expected.has(id)) problems.push('Unknown API page: ' + id)
  }
  return problems
}
