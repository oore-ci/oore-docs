.PHONY: setup sync-reference dev preview build lint test check-types format format-check validate

setup: sync-reference
	bun install --frozen-lockfile

sync-reference:
	bash tools/sync-reference.sh

dev:
	bun run dev

preview:
	bun run preview

build:
	bun run build

lint:
	bun run lint

test:
	bun run test

check-types:
	bun run types:check

format:
	bun run oxfmt .

format-check:
	bun run oxfmt --check .

# The checks only read, so they run side by side. The build writes, so it waits.
validate:
	bun run checks
	$(MAKE) build
