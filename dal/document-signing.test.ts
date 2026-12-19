import { describe, expect, it } from 'vitest'
import { signDal } from '@/dal/document-signing'
import { createFakeDb } from '@/test/fake-db'

const input = { document_hash: 'hash-1', ip_address: '1.2.3.4', user_agent: 'test' }
const requested = {
  id: 's1',
  package_id: 'pkg1',
  signer_person_id: 'signer',
  document_hash_at_request: 'hash-1',
  status: 'requested',
}

function dbWithSignature(sig: Record<string, unknown> | null) {
  const db = createFakeDb()
  db.reply('document_signatures', 'select', { data: sig ? [sig] : [], error: null })
  return db
}

describe('signDal', () => {
  it('rejects a signature that does not exist', async () => {
    const db = dbWithSignature(null)
    expect(await signDal(db.client, 's1', 'signer', input)).toMatchObject({ success: false })
    expect(db.callsTo('document_signatures', 'update')).toHaveLength(0)
  })

  it('rejects anyone but the named signer', async () => {
    const db = dbWithSignature(requested)
    const result = await signDal(db.client, 's1', 'someone-else', input)
    expect(result).toMatchObject({ success: false })
    expect(db.callsTo('document_signatures', 'update')).toHaveLength(0)
  })

  it('rejects an already-resolved signature', async () => {
    const db = dbWithSignature({ ...requested, status: 'declined' })
    expect((await signDal(db.client, 's1', 'signer', input)).success).toBe(false)
  })

  it('rejects a package that was never sealed', async () => {
    const db = dbWithSignature({ ...requested, document_hash_at_request: null })
    expect((await signDal(db.client, 's1', 'signer', input)).success).toBe(false)
  })

  it('rejects when the document changed after sealing', async () => {
    const db = dbWithSignature(requested)
    const result = await signDal(db.client, 's1', 'signer', { ...input, document_hash: 'other' })
    expect(result.success).toBe(false)
    expect(db.callsTo('document_signatures', 'update')).toHaveLength(0)
  })

  it('fails when the guarded update changes no row', async () => {
    const db = dbWithSignature(requested)
    db.reply('document_signatures', 'update', { data: [], error: null })
    expect((await signDal(db.client, 's1', 'signer', input)).success).toBe(false)
    expect(db.callsTo('document_packages', 'update')).toHaveLength(0)
  })

  it('signs, and completes the package when every signature is in', async () => {
    const db = dbWithSignature(requested)
    db.reply('document_signatures', 'update', { data: [{ id: 's1' }], error: null })
    db.reply('document_signatures', 'select', {
      data: [{ status: 'signed' }, { status: 'signed' }],
      error: null,
    })

    const result = await signDal(db.client, 's1', 'signer', input)

    expect(result).toEqual({ success: true, data: { package_fully_signed: true } })
    const [update] = db.callsTo('document_signatures', 'update')
    expect(update.filters).toContainEqual(['in', 'status', ['requested', 'viewed']])
    expect(update.payload).not.toHaveProperty('consent_text')
    const [pkg] = db.callsTo('document_packages', 'update')
    expect(pkg.payload).toMatchObject({ signing_status: 'fully_signed' })
    expect(pkg.filters).toContainEqual(['eq', 'signing_status', 'pending_signatures'])
  })

  it('leaves the package open while another signer is outstanding', async () => {
    const db = dbWithSignature(requested)
    db.reply('document_signatures', 'update', { data: [{ id: 's1' }], error: null })
    db.reply('document_signatures', 'select', {
      data: [{ status: 'signed' }, { status: 'requested' }],
      error: null,
    })

    const result = await signDal(db.client, 's1', 'signer', input)

    expect(result).toEqual({ success: true, data: { package_fully_signed: false } })
    expect(db.callsTo('document_packages', 'update')).toHaveLength(0)
  })
})
