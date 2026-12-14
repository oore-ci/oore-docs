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

validate: format-check lint test check-types build
