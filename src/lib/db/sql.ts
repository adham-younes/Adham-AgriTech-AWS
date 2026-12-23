import type { Filter, Order, QueryAST } from "./ast"
import { ALLOWED_TABLES, isAllowedTable } from "./schema"

export class DbQueryError extends Error {
  code: string
  details?: string | null
  hint?: string | null
  constructor(code: string, message: string, details: string | null = null, hint: string | null = null) {
    super(message)
    this.name = "DbQueryError"
    this.code = code
    this.details = details
    this.hint = hint
  }
}

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/
const JSON_COLUMN = /^([A-Za-z_][A-Za-z0-9_]*)((?:->>?[A-Za-z0-9_]+)+)$/

export function assertTable(name: string): string {
  if (!isAllowedTable(name)) {
    throw new DbQueryError("PGRST205", `Could not find the table 'public.${name}' in the schema cache`)
  }
  return `"${name}"`
}

export function assertIdent(name: string): string {
  if (!IDENT.test(name)) {
    throw new DbQueryError("PGRST100", `Invalid identifier: ${String(name).slice(0, 80)}`)
  }
  return `"${name}"`
}

export function assertColumn(column: string): string {
  return IDENT.test(column) ? `"${column}"` : columnSql(column)
}

/** Translates a column name or JSON path (payload->result->>status) to SQL. */
export function columnSql(raw: string): string {
  if (typeof raw !== "string" || !raw) {
    throw new DbQueryError("PGRST100", "A column name is required")
  }
  const trimmed = raw.trim()
  if (IDENT.test(trimmed)) return `"${trimmed}"`
  const match = JSON_COLUMN.exec(trimmed)
  if (!match) {
    throw new DbQueryError("PGRST100", `Invalid column reference: ${trimmed.slice(0, 80)}`)
  }
  const base = `"${match[1]}"`
  const rest = match[2]
  let sql = base
  const tokenRe = /(->>|->)([A-Za-z0-9_]+)/g
  let consumed = 0
  let token: RegExpExecArray | null
  while ((token = tokenRe.exec(rest))) {
    consumed += token[0].length
    sql += ` ${token[1]} '${token[2]}'`
  }
  if (consumed !== rest.length) {
    throw new DbQueryError("PGRST100", `Invalid JSON path: ${trimmed.slice(0, 80)}`)
  }
  return sql
}

export function addParam(params: unknown[], value: unknown): string {
  params.push(value)
  return `$${params.length}`
}

function splitTopLevel(input: string, separator = ","): string[] {
  const parts: string[] = []
  let depth = 0
  let quote: string | null = null
  let current = ""
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    if (quote) {
      current += ch
      if (ch === quote && input[i - 1] !== "\\") quote = null
      continue
    }
    if (ch === "'" || ch === '"') {
      quote = ch
      current += ch
      continue
    }
    if (ch === "(") depth++
    if (ch === ")") depth--
    if (ch === separator && depth === 0) {
      parts.push(current)
      current = ""
    } else {
      current += ch
    }
  }
  parts.push(current)
  return parts
}

export type ParsedEmbed = {
  key: string
  childTable: string
  inner: boolean
  isCount: boolean
  selectSource: string
  select?: ParsedSelect
}

export type ParsedSelect = {
  baseAll: boolean
  columns: string[]
  embeds: ParsedEmbed[]
}

const EMBED_RE = /^(?:([A-Za-z_][A-Za-z0-9_]*):)?([A-Za-z_][A-Za-z0-9_]*)(?:!([A-Za-z_][A-Za-z0-9_]*))?\s*\(([\s\S]*)\)$/

export function parseSelect(source: string | undefined): ParsedSelect {
  const text = (source ?? "*").replace(/\s+/g, " ").trim()
  if (!text || text === "*") return { baseAll: true, columns: [], embeds: [] }
  const result: ParsedSelect = { baseAll: false, columns: [], embeds: [] }
  for (const rawPart of splitTopLevel(text)) {
    const part = rawPart.trim()
    if (!part) continue
    if (part === "*") {
      result.baseAll = true
      continue
    }
    const embedMatch = EMBED_RE.exec(part)
    if (embedMatch) {
      const alias = embedMatch[1] || null
      const childTable = embedMatch[2]
      const hint = embedMatch[3] || null
      const innerSource = embedMatch[4].trim()
      const isCount = /^count(?:\(\*\))?$/i.test(innerSource)
      if (!ALLOWED_TABLES.has(childTable)) {
        throw new DbQueryError("PGRST200", `Could not find a relationship for '${childTable}'`)
      }
      const embed: ParsedEmbed = {
        key: alias || childTable,
        childTable,
        inner: hint === "inner",
        isCount,
        selectSource: innerSource,
      }
      if (!isCount) embed.select = parseSelect(innerSource)
      result.embeds.push(embed)
      continue
    }
    if (IDENT.test(part)) {
      result.columns.push(part)
      continue
    }
    throw new DbQueryError("PGRST100", `Unsupported select expression: ${part.slice(0, 80)}`)
  }
  if (!result.columns.length && !result.baseAll && !result.embeds.length) {
    result.baseAll = true
  }
  return result
}

export function baseSelectSql(parsed: ParsedSelect, alias = "t"): string {
  if (parsed.baseAll || !parsed.columns.length) return `${alias}.*`
  return parsed.columns.map((col) => `${alias}."${col}"`).join(", ")
}

export function returningSql(source: string | undefined, alias = ""): string {
  const text = (source ?? "*").replace(/\s+/g, " ").trim()
  if (!text || text === "*") return alias ? `RETURNING ${alias}.*` : "RETURNING *"
  const parsed = parseSelect(text)
  if (parsed.baseAll) return alias ? `RETURNING ${alias}.*` : "RETURNING *"
  return "RETURNING " + parsed.columns.map((c) => `"${c}"`).join(", ")
}

const SQL_OPS: Record<string, string> = {
  eq: "=",
  neq: "<>",
  gt: ">",
  gte: ">=",
  lt: "<",
  lte: "<=",
  like: "LIKE",
  ilike: "ILIKE",
}

export function buildCondition(column: string, op: string, value: unknown, params: unknown[]): string {
  const col = columnSql(column)
  if (op === "is") {
    if (value === null || value === "null") return `${col} IS NULL`
    if (value === true || value === "true") return `${col} IS TRUE`
    if (value === false || value === "false") return `${col} IS FALSE`
    throw new DbQueryError("PGRST100", `Invalid value for 'is' filter on ${column}`)
  }
  if (op === "in") {
    const values = Array.isArray(value) ? value : []
    if (!values.length) return "false"
    return `${col} IN (${values.map((v) => addParam(params, v)).join(", ")})`
  }
  const sqlOp = SQL_OPS[op]
  if (!sqlOp) throw new DbQueryError("PGRST100", `Unsupported operator: ${op}`)
  if ((value === null || value === undefined) && (op === "eq" || op === "neq")) {
    return `${col} IS ${op === "eq" ? "" : "NOT "}NULL`
  }
  return `${col} ${sqlOp} ${addParam(params, value)}`
}

function parseOrScalar(raw: string): unknown {
  const value = raw.trim()
  if (value === "null") return null
  if (value === "true") return true
  if (value === "false") return false
  if ((value.startsWith("%22") || value.startsWith('"')) && (value.endsWith("%22") || value.endsWith('"'))) {
    const inner = value.startsWith("%22") ? decodeURIComponent(value) : value
    return inner.replace(/^"|"$/g, "")
  }
  if (value.startsWith("'") && value.endsWith("'")) return value.slice(1, -1).replace(/''/g, "'")
  return value
}

export function buildOrExpression(expression: string, params: unknown[]): string {
  const conditions: string[] = []
  for (const rawCondition of splitTopLevel(expression)) {
    const condition = rawCondition.trim()
    if (!condition) continue
    const match = /^(.+?)\.(eq|neq|gt|gte|lt|lte|like|ilike|is|in)\.([\s\S]*)$/.exec(condition)
    if (!match) {
      throw new DbQueryError("PGRST100", `Invalid or() expression: ${condition.slice(0, 100)}`)
    }
    const [, column, op, rawValue] = match
    if (op === "in") {
      const inner = rawValue.startsWith("(") && rawValue.endsWith(")") ? rawValue.slice(1, -1) : rawValue
      const values = inner ? splitTopLevel(inner).map(parseOrScalar) : []
      conditions.push(buildCondition(column, "in", values, params))
    } else if (op === "is") {
      conditions.push(buildCondition(column, "is", parseOrScalar(rawValue), params))
    } else {
      conditions.push(buildCondition(column, op, parseOrScalar(rawValue), params))
    }
  }
  if (!conditions.length) return "false"
  return `(${conditions.join(" OR ")})`
}

export function buildFilterSql(filter: Filter, params: unknown[]): string {
  switch (filter.op) {
    case "raw":
      for (const value of filter.params ?? []) params.push(value)
      // Raw filters are generated only by server-side policy code.
      return `(${filter.sql})`
    case "or":
      return buildOrExpression(filter.conditions, params)
    case "not": {
      const inner = buildCondition(filter.column, filter.innerOp, filter.value, params)
      // NOT (...) handles IS NOT NULL and NOT IN correctly.
      return `NOT (${inner})`
    }
    case "in":
      return buildCondition(filter.column, "in", filter.values, params)
    case "is":
      return buildCondition(filter.column, "is", filter.value, params)
    case "eq":
    case "neq":
    case "gt":
    case "gte":
    case "lt":
    case "lte":
    case "like":
    case "ilike":
      return buildCondition(filter.column, filter.op, filter.value, params)
    default:
      throw new DbQueryError("PGRST100", "Unsupported filter")
  }
}

export function buildWhereSql(filters: Filter[], params: unknown[]): string {
  if (!filters.length) return ""
  return " WHERE " + filters.map((f) => buildFilterSql(f, params)).join(" AND ")
}

export function buildOrderSql(orders: Order[]): string {
  if (!orders.length) return ""
  const clauses = orders.map((order) => {
    const col = columnSql(order.column)
    const direction = order.ascending === false ? "DESC" : "ASC"
    const nulls = order.nullsFirst ? "NULLS FIRST" : "NULLS LAST"
    return `${col} ${direction} ${nulls}`
  })
  return " ORDER BY " + clauses.join(", ")
}

export function buildLimitSql(ast: QueryAST): { sql: string; params: unknown[]; limit: number | null; offset: number } {
  const params: unknown[] = []
  const limit = typeof ast.limit === "number" ? Math.max(0, Math.min(5000, Math.trunc(ast.limit))) : null
  const offset = typeof ast.offset === "number" ? Math.max(0, Math.trunc(ast.offset)) : 0
  let sql = ""
  if (limit !== null) {
    sql += ` LIMIT ${addParam(params, limit)}`
    if (offset) sql += ` OFFSET ${addParam(params, offset)}`
  } else if (offset) {
    sql += ` OFFSET ${addParam(params, offset)}`
  }
  return { sql, params, limit, offset }
}

export function normalizeValues(values: unknown): Record<string, unknown>[] {
  if (Array.isArray(values)) {
    if (!values.length) throw new DbQueryError("PGRST100", "Insert payload cannot be empty")
    return values.map((row) => {
      if (!row || typeof row !== "object" || Array.isArray(row)) {
        throw new DbQueryError("PGRST100", "Insert payload must be an object or array of objects")
      }
      return { ...(row as Record<string, unknown>) }
    })
  }
  if (!values || typeof values !== "object") {
    throw new DbQueryError("PGRST100", "Insert payload must be an object or array of objects")
  }
  return [{ ...(values as Record<string, unknown>) }]
}

export function validateColumnKeys(row: Record<string, unknown>): string[] {
  return Object.keys(row).map((key) => {
    if (!IDENT.test(key)) throw new DbQueryError("PGRST204", `Invalid column name: ${key}`)
    return key
  })
}

export function assertTableAllowed(table: string): void {
  assertTable(table)
}
