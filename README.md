# Oore Docs

The Astro 7 and Fumadocs site for [docs.oore.build](https://docs.oore.build).
It produces static HTML, Markdown, the search index and the API reference.

## Development

Use Bun 1.4.4, Node 24 and Git. From a fresh clone, run

```sh
make setup
make dev           # http://localhost:3001
```

`make setup` installs the locked dependencies and stages the six reference
files from the [core](https://github.com/karyalabs/oore) revision in
`tools/core.commit`. This works without Rust or a sibling checkout.
Run it again after switching branches or changing the pin.

To test an unreleased API or CLI change, generate the contracts in core and
read them directly from your checkout. Adjust the path to match your layout.

```sh
make -C ../oore gen-docs-reference
make sync-reference CORE_DIR=../oore
make validate
make preview       # http://127.0.0.1:4173
```

`make sync-reference` without an override restores the pinned inputs.
The staged files are ignored by Git and replaced on sync. Edit them in
core's `contracts/` directory. These include OpenAPI, the CLI command list,
the pipeline schema and reference, error codes and webhook examples.

## Authoring

- Write guides in `content/docs/` and manage navigation in `meta.json`.
- See `src/content.config.ts` and `src/lib/source.ts` for content loading.
- Static routes and React islands live in `src/pages/` and `src/components/`.
- Public brand assets and product screenshots live in `public/`.

Run `make validate` before submitting changes. It checks formatting, lint,
tests, types, the static build and its Markdown and reference outputs.
`make build` writes `dist/`.

## Publishing

Merge to `main`. Once CI passes, the change is live on docs.oore.build within
about ten minutes. No Oore release is needed. The **Publish sites** workflow
in core builds the newest validated commit with the contracts from core
`master`. Dispatch that workflow to publish at once. To take a change back,
revert it on `main`.

The live docs can therefore be ahead of the newest stable release. When a page
describes something that is not in a stable release yet, say which version it
arrives in.

## Cross-repository previews

PRs and pushes build against the current `karyalabs/oore` master contracts.
CI checks the CLI usage blocks in the reference guides and compares the
rendered API pages with the OpenAPI operations. Download the seven-day
`docs-preview-<docs-sha>-<core-sha>` artifact to inspect the static site.

For a paired change, run **Validate** on your docs branch with the full
core commit SHA. The workflow reads the contract files from that revision.
Locally, extract the core PR's `docs-contracts-<sha>` artifact and run

```sh
make sync-reference CONTRACTS_DIR=/path/to/extracted-contracts
make validate
make preview
```

Use the directory containing `openapi.json`. Run `make sync-reference`
without overrides to return to the development pin. Previews never deploy.

## History

The [import](https://github.com/karyalabs/oore-docs/commit/92186a2263eef35ec04af08e140bd1b46a4f5a17)
preserves 336 commits from [core through #1141](https://github.com/karyalabs/oore/commit/9130d4cc85788eaab1b7aff1507250ef81ed5e3f).
The filtered commits have new IDs. They retain the original paths before
the site moves to the repository root. Use `git log -- apps/docs-site`
for the early site, `git log -- apps/docs` for its successor and
`git log --follow -- src/lib/openapi.ts` to trace a file across moves.
