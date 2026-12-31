// Checks every `oore` command a page tells the reader to run against the
// command tree generated from Clap, so a renamed command or flag fails here
// and not in a reader's terminal.

type Command = { flags: Map<string, boolean> }

export function commandTree(reference: string) {
  const commands = new Map<string, Command>()
  for (const section of reference.split(/^## /m).slice(1)) {
    const name = /^`(oore [^`]+)`/.exec(section)?.[1]
    if (!name) continue
    const flags = new Map([
      ['--color', true],
      ['--header', true],
      ['--help', false],
      ['-h', false],
    ])
    for (const row of section.matchAll(/^\| `(-[^`]+)` \|/gm)) {
      const takesValue = row[1]!.includes('<')
      for (const flag of row[1]!.match(/(?<![\w-])--?[a-z][a-z0-9-]*/g) ?? [])
        flags.set(flag, takesValue)
    }
    // Clap inherits these from the parent, so the leaf's table lacks them.
    if (name.startsWith('oore runner config ')) {
      flags.set('--config', true)
      flags.set('--json', false)
    }
    commands.set(name, { flags })
    // The older name of `oore app`, kept as an alias that Clap hides.
    if (name.startsWith('oore app '))
      commands.set(name.replace(' app ', ' project '), { flags })
  }
  return commands
}

/** One shell line as words, split into simple commands at `|`, `;` and `&&`. */
export function simpleCommands(line: string) {
  const commands: string[][] = [[]]
  let word: string | undefined
  const flush = () => {
    if (word !== undefined) commands.at(-1)!.push(word)
    word = undefined
  }
  for (let i = 0; i < line.length; i++) {
    const char = line[i]!
    if (char === "'" || char === '"') {
      const end = line.indexOf(char, i + 1)
      word = (word ?? '') + line.slice(i + 1, end < 0 ? undefined : end)
      i = end < 0 ? line.length : end
    } else if (char === '#' && word === undefined) break
    else if (/\s/.test(char)) flush()
    else if (/[|;&()]/.test(char)) {
      flush()
      if (commands.at(-1)!.length) commands.push([])
    } else word = (word ?? '') + char
  }
  flush()
  return commands.filter((words) => words.length)
}

/** The problem with one simple command, if it runs `oore` and is wrong. */
function problem(commands: Map<string, Command>, words: string[]) {
  let at = words.findIndex((word) => !/^\w+=/.test(word) && word !== 'sudo')
  // `docker compose exec oore oore build list` runs it in the container.
  if (words.slice(at, at + 4).join(' ') === 'docker compose exec oore') at += 4
  if (at < 0 || !/^(.*\/bin\/)?oore$/.test(words[at] ?? '')) return
  let name = 'oore'
  let next = at + 1
  const isGroup = () =>
    [...commands.keys()].some((known) => known.startsWith(`${name} `))
  while (next < words.length && isGroup()) {
    const longer = `${name} ${words[next]}`
    if (
      !commands.has(longer) &&
      ![...commands.keys()].some((known) => known.startsWith(`${longer} `))
    )
      break
    name = longer
    next++
  }
  const command = commands.get(name)
  if (!command) {
    if (words[next] === undefined || /^-|^</.test(words[next]!)) return
    return `Unknown command: ${name} ${words[next]}`
  }
  for (let i = next; i < words.length; i++) {
    const flag = /^--?[a-z][a-z0-9-]*/.exec(words[i]!)?.[0]
    if (!flag) continue
    const takesValue = command.flags.get(flag)
    if (takesValue === undefined) return `${name} has no ${flag}`
    if (takesValue && !words[i]!.includes('=')) i++
  }
}

export function shellProblems(reference: string, page: string) {
  const commands = commandTree(reference)
  if (!commands.size) return ['Empty CLI reference']
  const lines: string[] = []
  const prose = page.replace(
    /^([ \t]*)```(\w*)[^\n]*\n([\s\S]*?)^\1```/gm,
    (_, _indent, language, body: string) => {
      if (/^(bash|sh|shell|console)$/.test(language))
        lines.push(
          ...body
            .replace(/\\\n\s*/g, ' ')
            .split('\n')
            .map((line) => line.trim().replace(/^\$ /, '')),
        )
      return ''
    },
  )
  // Commands named in a sentence. Usage patterns such as `[--json]` are not.
  for (const code of prose.matchAll(
    /(?<!`)`((?:[^`\s]*\/bin\/)?oore [a-z][^`]+)`/g,
  ))
    if (!/[[\]…]|\.\.\./.test(code[1]!))
      lines.push(code[1]!.replace(/\s+/g, ' '))
  return lines
    .flatMap(simpleCommands)
    .flatMap((words) => problem(commands, words) ?? [])
}
