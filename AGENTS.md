# Oore Docs

The site for docs.oore.build. Keep Astro static, with Fumadocs and Base UI.

## Commands

Use Bun 1.4.4, Node 24 and the root Makefile.

| Task                       | Command                                                       |
| -------------------------- | ------------------------------------------------------------- |
| New checkout               | `make setup` (installs, and stages reference files from core) |
| Preview while writing      | `make dev`, port 3001                                         |
| Against local core changes | `make sync-reference CORE_DIR=../oore`                        |
| Everything, before handoff | `make validate`                                               |

## Rules

- Preserve public routes, Markdown twins, search and the API reference.
- Generated reference files are ignored by Git. Change them in `contracts/` in
  karyalabs/oore. Keep deployment there too.
- Merging to `main` puts a page live without a release. If a page describes
  something that is not in a stable release yet, say which version it arrives in.
- Run a command you document, or say in the pull request that you did not.
- CI checks pages against core `master`, so a page about an unmerged command
  stays red until core merges. For a paired preview, run Validate with
  `core_sha`. `tools/core.commit` only sets what a local `make setup` reads.
- `make validate` fails on an `oore` command or flag in a page that core's CLI
  reference does not have (`tools/shell-examples.ts`).
- The Golden path workflow runs the "Get started" commands on fresh machines
  when `content/docs/start/` changes. Update `tools/golden-path` with a changed
  command.
