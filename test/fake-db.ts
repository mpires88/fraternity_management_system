import type { DbClient } from '@/dal/types'

/**
 * A scripted stand-in for the Supabase client, for testing DAL functions and
 * actions without a database.
 *
 *   const db = createFakeDb()
 *   db.reply('reimbursements', 'update', { data: [], error: null })
 *   await approveReimbursementDal(db.client, 'r1', 'p1')
 *   expect(db.calls[0].filters).toContainEqual(['eq', 'status', 'submitted'])
 *
 * Replies are consumed in order per table + operation; the last one repeats.
 * A call with no scripted reply resolves to { data: null, error: null } —
 * what Supabase returns when RLS hides everything.
 *
 * This checks the code's own logic (which filters it sends, how it reads
 * the reply). It cannot check RLS or SQL — that is what `npm run test:rls`
 * is for.
 */

export type Operation = 'select' | 'insert' | 'update' | 'delete' | 'upsert' | 'rpc'
export type Reply = { data: unknown; error: { message: string; code?: string } | null }

export type RecordedCall = {
  table: string
  operation: Operation
  /** insert/update/upsert payload, or rpc args */
  payload?: unknown
  /** e.g. ['eq', 'status', 'submitted'] */
  filters: unknown[][]
}

const EMPTY: Reply = { data: null, error: null }

export function createFakeDb(options: { user?: { id: string; email?: string } | null } = {}) {
  const replies = new Map<string, Reply[]>()
  const calls: RecordedCall[] = []
  const user =
    options.user === undefined ? { id: 'auth-user-1', email: 'a@test.com' } : options.user

  function next(table: string, operation: Operation): Reply {
    const queue = replies.get(`${table}:${operation}`)
    if (!queue || queue.length === 0) return EMPTY
    return queue.length > 1 ? (queue.shift() as Reply) : queue[0]
  }

  function builder(table: string) {
    const call: RecordedCall = { table, operation: 'select', filters: [] }
    let started = false
    let single = false

    function settle(): Reply {
      const reply = next(call.table, call.operation)
      if (!single || reply.error || !Array.isArray(reply.data)) return reply
      return { data: reply.data[0] ?? null, error: null }
    }

    const target = {
      // biome-ignore lint/suspicious/noThenProperty: the Supabase builder is awaited directly
      then(resolve: (r: Reply) => unknown, reject?: (e: unknown) => unknown) {
        if (!started) calls.push(call)
        started = true
        return Promise.resolve(settle()).then(resolve, reject)
      },
    }

    const proxy: unknown = new Proxy(target, {
      get(t, prop: string) {
        if (prop === 'then') return t.then
        return (...args: unknown[]) => {
          if (['insert', 'update', 'delete', 'upsert'].includes(prop)) {
            call.operation = prop as Operation
            call.payload = args[0]
          } else if (prop === 'select') {
            // insert(...).select() stays an insert
          } else if (prop === 'single' || prop === 'maybeSingle') {
            single = true
          } else {
            call.filters.push([prop, ...args])
          }
          return proxy
        }
      },
    })
    return proxy
  }

  const client = {
    from: (table: string) => builder(table),
    rpc: (name: string, args?: unknown) => {
      calls.push({ table: name, operation: 'rpc', payload: args, filters: [] })
      return Promise.resolve(next(name, 'rpc'))
    },
    auth: {
      getUser: async () => ({ data: { user }, error: null }),
    },
  }

  return {
    client: client as unknown as DbClient,
    calls,
    /** Script the next reply for a table (or rpc name) + operation. */
    reply(table: string, operation: Operation, reply: Reply) {
      const key = `${table}:${operation}`
      replies.set(key, [...(replies.get(key) ?? []), reply])
    },
    callsTo(table: string, operation?: Operation) {
      return calls.filter((c) => c.table === table && (!operation || c.operation === operation))
    },
  }
}
