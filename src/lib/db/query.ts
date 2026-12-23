import type { AdapterResult, Filter, Order, QueryAST } from "./ast"

export type AuthMetadata = Record<string, unknown>

export interface AuthUser {
  id: string
  email: string
  created_at: string
  user_metadata: {
    full_name?: string | null
    name?: string | null
    role?: string | null
    phone?: string | null
    [key: string]: unknown
  }
  is_anonymous?: boolean
}

export interface AuthSession {
  access_token: string
  token_type: "bearer"
  expires_in: number
  user: AuthUser
}

export interface DbErrorLike {
  code: string
  message: string
  details?: string | null
  hint?: string | null
  status?: number
}

export type Row = any

export type DbResult<T = any> = {
  data: T
  error: DbErrorLike | null
  count?: number | null
  status?: number
  statusText?: string
}

export type DbRpcResult<T = any> = DbResult<T>

export type DbQueryBuilder<T = Row[]> = PromiseLike<DbResult<T>> & {
  select(columns?: string, options?: { count?: "exact" | "planned" | "estimated"; head?: boolean }): DbQueryBuilder<Row[]>
  insert(values: Record<string, unknown> | Record<string, unknown>[]): DbQueryBuilder<Row[]>
  update(values: Record<string, unknown>): DbQueryBuilder<Row[]>
  upsert(values: Record<string, unknown> | Record<string, unknown>[], options?: { onConflict?: string }): DbQueryBuilder<Row[]>
  delete(): DbQueryBuilder<Row[]>
  eq(column: string, value: unknown): DbQueryBuilder<T>
  neq(column: string, value: unknown): DbQueryBuilder<T>
  gt(column: string, value: unknown): DbQueryBuilder<T>
  gte(column: string, value: unknown): DbQueryBuilder<T>
  lt(column: string, value: unknown): DbQueryBuilder<T>
  lte(column: string, value: unknown): DbQueryBuilder<T>
  like(column: string, value: unknown): DbQueryBuilder<T>
  ilike(column: string, value: unknown): DbQueryBuilder<T>
  in(column: string, values: unknown[]): DbQueryBuilder<T>
  is(column: string, value: null | boolean): DbQueryBuilder<T>
  not(column: string, operator: string, value: unknown): DbQueryBuilder<T>
  or(conditions: string): DbQueryBuilder<T>
  filter(column: string, operator: string, value: unknown): DbQueryBuilder<T>
  match(filters: Record<string, unknown>): DbQueryBuilder<T>
  order(column: string, options?: { ascending?: boolean; nullsFirst?: boolean }): DbQueryBuilder<T>
  limit(count: number): DbQueryBuilder<T>
  range(from: number, to: number): DbQueryBuilder<T>
  single<R = Row>(): DbQueryBuilder<R>
  maybeSingle<R = Row>(): DbQueryBuilder<R>
  returns<R = Record<string, any>[]>(): DbQueryBuilder<R>
  abortSignal(signal: AbortSignal): DbQueryBuilder<T>
  then<TResult1 = DbResult<T>, TResult2 = never>(
    onfulfilled?: ((value: DbResult<T>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2>
}

export type DbRpcBuilder<T = any> = PromiseLike<DbRpcResult<T>> & {
  single<R = Row>(): DbRpcBuilder<R>
  maybeSingle<R = Row>(): DbRpcBuilder<R>
  returns<R = any>(): DbRpcBuilder<R>
  then<TResult1 = DbRpcResult<T>, TResult2 = never>(
    onfulfilled?: ((value: DbRpcResult<T>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2>
}

export interface DbAuthClient {
  getUser(): Promise<{ data: { user: AuthUser | null }; error: DbErrorLike | null }>
  getSession(): Promise<{ data: { session: AuthSession | null }; error: DbErrorLike | null }>
  signInWithPassword(credentials: { email: string; password: string }): Promise<{
    data: { user: AuthUser | null; session: AuthSession | null }
    error: DbErrorLike | null
  }>
  signUp(credentials: {
    email: string
    password: string
    options?: { data?: Record<string, unknown>; emailRedirectTo?: string }
  }): Promise<{
    data: { user: AuthUser | null; session: AuthSession | null }
    error: DbErrorLike | null
  }>
  signOut(): Promise<{ error: DbErrorLike | null }>
  updateUser(attributes: { password?: string; data?: Record<string, unknown>; email?: string }): Promise<{
    data: { user: AuthUser | null }
    error: DbErrorLike | null
  }>
  resetPasswordForEmail(email: string, options?: { redirectTo?: string }): Promise<{ data: unknown; error: DbErrorLike | null }>
  onAuthStateChange(
    callback: (event: string, session: AuthSession | null) => void | Promise<void>
  ): { data: { subscription: { unsubscribe(): void } } }
  exchangeCodeForSession(code: string): Promise<{ data: unknown; error: DbErrorLike | null }>
  verifyOtp(params: { token_hash?: string; type?: string; email?: string; token?: string }): Promise<{
    data: unknown
    error: DbErrorLike | null
  }>
}

export interface DbClient {
  from<T = any>(table: string): DbQueryBuilder<T>
  rpc<T = any>(fn: string, args?: Record<string, unknown>): DbRpcBuilder<T>
  auth: DbAuthClient
}

export type QueryExecutor = (ast: QueryAST) => Promise<AdapterResult>
export type RpcExecutor = (fn: string, args: Record<string, unknown>, cardinality?: "single" | "maybeSingle" | null) => Promise<DbRpcResult>

function cloneFilters(filters: Filter[]): Filter[] {
  return filters.map((filter) => {
    if (filter.op === "or") return { ...filter }
    if (filter.op === "in") return { ...filter, values: [...filter.values] }
    if (filter.op === "raw") return { ...filter, params: [...filter.params] }
    return { ...filter }
  })
}

class QueryBuilder<T> implements DbQueryBuilder<T> {
  private ast: QueryAST
  private readonly execute: QueryExecutor
  private signal?: AbortSignal

  constructor(table: string, execute: QueryExecutor, ast?: QueryAST) {
    this.execute = execute
    this.ast = ast ?? {
      table,
      action: "select",
      filters: [],
      orders: [],
      count: undefined,
      head: undefined,
      columns: undefined,
      limit: undefined,
      offset: undefined,
      cardinality: null,
      returning: false,
    }
  }

  private addFilter(filter: Filter) {
    this.ast.filters.push(filter)
    return this
  }

  select(columns = "*", options?: { count?: "exact" | "planned" | "estimated"; head?: boolean }) {
    if (this.ast.action === "select") {
      this.ast.columns = columns
    } else {
      this.ast.returning = true
      this.ast.columns = columns
    }
    if (options) {
      this.ast.count = options.count
      this.ast.head = options.head
    }
    return this as unknown as DbQueryBuilder<Row[]>
  }

  insert(values: Record<string, unknown> | Record<string, unknown>[]) {
    this.ast.action = "insert"
    this.ast.values = values
    this.ast.returning = false
    return this as unknown as DbQueryBuilder<Row[]>
  }

  update(values: Record<string, unknown>) {
    this.ast.action = "update"
    this.ast.values = values
    this.ast.returning = false
    return this as unknown as DbQueryBuilder<Row[]>
  }

  upsert(values: Record<string, unknown> | Record<string, unknown>[], options?: { onConflict?: string }) {
    this.ast.action = "upsert"
    this.ast.values = values
    this.ast.onConflict = options?.onConflict
    this.ast.returning = false
    return this as unknown as DbQueryBuilder<Row[]>
  }

  delete() {
    this.ast.action = "delete"
    this.ast.returning = false
    return this as unknown as DbQueryBuilder<Row[]>
  }

  eq(column: string, value: unknown) { return this.addFilter({ op: "eq", column, value }) }
  neq(column: string, value: unknown) { return this.addFilter({ op: "neq", column, value }) }
  gt(column: string, value: unknown) { return this.addFilter({ op: "gt", column, value }) }
  gte(column: string, value: unknown) { return this.addFilter({ op: "gte", column, value }) }
  lt(column: string, value: unknown) { return this.addFilter({ op: "lt", column, value }) }
  lte(column: string, value: unknown) { return this.addFilter({ op: "lte", column, value }) }
  like(column: string, value: unknown) { return this.addFilter({ op: "like", column, value }) }
  ilike(column: string, value: unknown) { return this.addFilter({ op: "ilike", column, value }) }
  in(column: string, values: unknown[]) { return this.addFilter({ op: "in", column, values }) }
  is(column: string, value: null | boolean) { return this.addFilter({ op: "is", column, value }) }

  not(column: string, operator: string, value: unknown) {
    if (!["eq", "neq", "gt", "gte", "lt", "lte", "like", "ilike", "in", "is"].includes(operator)) return this
    let normalized = value
    if (operator === "in" && typeof value === "string") {
      const inner = value.trim().replace(/^\(|\)$/g, "")
      normalized = inner ? inner.split(",").map((part) => part.replace(/^"|"$/g, "")) : []
    }
    return this.addFilter({
      op: "not",
      innerOp: operator as "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "like" | "ilike" | "in" | "is",
      column,
      value: normalized,
    })
  }

  or(conditions: string) { return this.addFilter({ op: "or", conditions }) }

  filter(column: string, operator: string, value: unknown) {
    if (operator === "eq") return this.eq(column, value)
    if (operator === "neq") return this.neq(column, value)
    if (operator === "gt") return this.gt(column, value)
    if (operator === "gte") return this.gte(column, value)
    if (operator === "lt") return this.lt(column, value)
    if (operator === "lte") return this.lte(column, value)
    if (operator === "like") return this.like(column, value)
    if (operator === "ilike") return this.ilike(column, value)
    if (operator === "in") return this.in(column, Array.isArray(value) ? value : [value])
    if (operator === "is") return this.is(column, value as null | boolean)
    if (operator === "not" && value && typeof value === "object") {
      const inner = value as { operator?: string; op?: string; value?: unknown }
      return this.not(column, inner.operator ?? inner.op ?? "eq", inner.value)
    }
    return this
  }

  match(filters: Record<string, unknown>) {
    for (const [column, value] of Object.entries(filters)) this.eq(column, value)
    return this
  }

  order(column: string, options?: { ascending?: boolean; nullsFirst?: boolean }) {
    const order: Order = {
      column,
      ascending: options?.ascending !== false,
      ...(options && "nullsFirst" in options ? { nullsFirst: options.nullsFirst } : {}),
    }
    this.ast.orders.push(order)
    return this
  }

  limit(count: number) { this.ast.limit = count; return this }

  range(from: number, to: number) {
    this.ast.offset = from
    this.ast.limit = Math.max(0, to - from + 1)
    return this
  }

  single<R = Row>() { this.ast.cardinality = "single"; return this as unknown as DbQueryBuilder<R> }
  maybeSingle<R = Row>() { this.ast.cardinality = "maybeSingle"; return this as unknown as DbQueryBuilder<R> }
  returns<R = Record<string, any>[]>() { return this as unknown as DbQueryBuilder<R> }
  abortSignal(signal: AbortSignal) { this.signal = signal; return this }

  private run(): Promise<DbResult<T>> {
    const ast: QueryAST = {
      ...this.ast,
      filters: cloneFilters(this.ast.filters),
      orders: this.ast.orders.map((order) => ({ ...order })),
      values: Array.isArray(this.ast.values)
        ? this.ast.values.map((row) => ({ ...row }))
        : this.ast.values
          ? { ...this.ast.values }
          : undefined,
    }
    if (this.signal?.aborted) {
      return Promise.resolve({
        data: null as T,
        error: { code: "ABORTED", message: "The request was cancelled." },
        status: 499,
      })
    }
    return this.execute(ast) as Promise<DbResult<T>>
  }

  then<TResult1 = DbResult<T>, TResult2 = never>(
    onfulfilled?: ((value: DbResult<T>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this.run().then(
      onfulfilled ? (value) => onfulfilled(value as unknown as DbResult<T>) : undefined,
      onrejected ?? undefined
    ) as Promise<TResult1 | TResult2>
  }
}

class RpcBuilder<T> implements DbRpcBuilder<T> {
  private cardinality: "single" | "maybeSingle" | null = null
  constructor(
    private readonly fn: string,
    private readonly args: Record<string, unknown>,
    private readonly execute: RpcExecutor
  ) {}

  single<R = Row>() { this.cardinality = "single"; return this as unknown as DbRpcBuilder<R> }
  maybeSingle<R = Row>() { this.cardinality = "maybeSingle"; return this as unknown as DbRpcBuilder<R> }
  returns<R = any>() { return this as unknown as DbRpcBuilder<R> }

  private run(): Promise<DbRpcResult<T>> {
    const args = Object.fromEntries(
      Object.entries(this.args).map(([key, value]) => [
        key,
        value && typeof value === "object" && !Array.isArray(value) ? { ...(value as Record<string, unknown>) } : value,
      ])
    )
    return this.execute(this.fn, args, this.cardinality) as Promise<DbRpcResult<T>>
  }

  then<TResult1 = DbRpcResult<T>, TResult2 = never>(
    onfulfilled?: ((value: DbRpcResult<T>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this.run().then(
      onfulfilled ? (value) => onfulfilled(value as unknown as DbRpcResult<T>) : undefined,
      onrejected ?? undefined
    ) as Promise<TResult1 | TResult2>
  }
}

export function createDbClient(execute: QueryExecutor, rpcExecute: RpcExecutor, auth: DbAuthClient): DbClient {
  return {
    from<T = any>(table: string) {
      return new QueryBuilder<T>(table, execute) as DbQueryBuilder<T>
    },
    rpc<T = any>(fn: string, args: Record<string, unknown> = {}) {
      return new RpcBuilder<T>(fn, args, rpcExecute) as DbRpcBuilder<T>
    },
    auth,
  }
}

export function normalizeAuthUser(row: {
  id: string
  email?: string | null
  full_name?: string | null
  role?: string | null
  phone?: string | null
  created_at?: string | Date | null
}): AuthUser {
  return {
    id: row.id,
    email: row.email ?? "",
    created_at: row.created_at ? new Date(row.created_at).toISOString() : new Date(0).toISOString(),
    user_metadata: {
      full_name: row.full_name ?? null,
      name: row.full_name ?? null,
      role: row.role ?? "farmer",
      phone: row.phone ?? null,
    },
    is_anonymous: false,
  }
}
