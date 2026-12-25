import { isRecord } from './shared'

type RecordObject = Record<string, unknown>

const SCHEMAS = '#/components/schemas/'

function collectSchemas(
  value: unknown,
  source: RecordObject,
  found: RecordObject,
): void {
  if (Array.isArray(value)) {
    for (const item of value) collectSchemas(item, source, found)
    return
  }
  if (!isRecord(value)) return
  if (typeof value.$ref === 'string' && value.$ref.startsWith(SCHEMAS)) {
    const name = value.$ref.slice(SCHEMAS.length)
    if (!(name in found)) {
      found[name] = source[name]
      collectSchemas(source[name], source, found)
    }
  }
  for (const child of Object.values(value)) {
    collectSchemas(child, source, found)
  }
}

/**
 * Returns a copy of a bundled OpenAPI document with only the operations on
 * the current page, the schemas they reach and `components.securitySchemes`.
 *
 * Without pruning, Astro serializes the full bundled spec (~900 kB) into every
 * generated API page's client island props. The contract refers to nothing but
 * schemas; tools/prune-openapi.test.ts fails when that changes.
 */
export function pruneOpenAPIDocument<T>(
  document: T,
  operations?: Array<{ method: string; path: string }>,
): T {
  if (!operations?.length || !isRecord(document) || !isRecord(document.paths)) {
    return document
  }

  const paths: Record<string, RecordObject> = {}
  for (const { method, path } of operations) {
    const item = document.paths[path]
    if (isRecord(item)) paths[path] = { ...paths[path], [method]: item[method] }
  }

  const { schemas, securitySchemes } = isRecord(document.components)
    ? document.components
    : {}
  const found: RecordObject = {}
  collectSchemas(paths, isRecord(schemas) ? schemas : {}, found)
  return {
    ...document,
    paths,
    components: { securitySchemes, schemas: found },
  }
}
