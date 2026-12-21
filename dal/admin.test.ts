import { describe, expect, it } from 'vitest'
import { updateOrgDetailsDal } from '@/dal/admin'
import { createFakeDb } from '@/test/fake-db'

const group = (features: Record<string, boolean>, name = 'Epsilon Theta') => ({
  data: [{ organization_id: 'o1', features, organizations: { name } }],
  error: null,
})

const org = (name = 'Epsilon Theta', legal_name: string | null = null, code = 'sn-mit') => ({
  data: [{ name, legal_name, code }],
  error: null,
})

describe('updateOrgDetailsDal', () => {
  it('writes nothing when neither the modules nor the name changed', async () => {
    const db = createFakeDb()
    db.reply('groups', 'select', group({ budget: true, house: false }))
    db.reply('organizations', 'select', org())

    await updateOrgDetailsDal(db.client, 'g1', {
      name: ' Epsilon Theta ',
      features: { budget: true },
    })

    expect(db.callsTo('groups', 'update')).toHaveLength(0)
    expect(db.callsTo('organizations', 'update')).toHaveLength(0)
  })

  it('saves changed modules without touching the name', async () => {
    const db = createFakeDb()
    db.reply('groups', 'select', group({ budget: false }))
    db.reply('groups', 'update', { data: [{ id: 'g1' }], error: null })
    db.reply('organizations', 'select', org())

    await updateOrgDetailsDal(db.client, 'g1', {
      name: 'Epsilon Theta',
      features: { budget: true },
    })

    expect(db.callsTo('groups', 'update')[0].payload).toEqual({ features: { budget: true } })
    expect(db.callsTo('organizations', 'update')).toHaveLength(0)
  })

  it('fails when the module write changes no row', async () => {
    const db = createFakeDb()
    db.reply('groups', 'select', group({ budget: false }))
    db.reply('groups', 'update', { data: [], error: null })

    await expect(
      updateOrgDetailsDal(db.client, 'g1', { name: 'Epsilon Theta', features: { budget: true } })
    ).rejects.toThrow(/admin access required/)
  })

  it('renames when the row changes, trimmed', async () => {
    const db = createFakeDb()
    db.reply('groups', 'select', group({}))
    db.reply('organizations', 'select', org('Epsilon Theta', 'MIT Chapter of Sigma Nu'))
    db.reply('organizations', 'update', { data: [{ id: 'o1' }], error: null })

    await updateOrgDetailsDal(db.client, 'g1', { name: ' New Name ', features: {} })

    // The legal name and address code were not sent, so they are kept as stored
    const call = db.callsTo('organizations', 'update')[0]
    expect(call.payload).toEqual({
      name: 'New Name',
      legal_name: 'MIT Chapter of Sigma Nu',
      code: 'sn-mit',
    })
    expect(call.filters).toContainEqual(['eq', 'id', 'o1'])
  })

  it('saves a changed legal name and address code, and clears an emptied legal name', async () => {
    const db = createFakeDb()
    db.reply('groups', 'select', group({}))
    db.reply('organizations', 'select', org('Epsilon Theta', 'Old Legal'))
    db.reply('organizations', 'update', { data: [{ id: 'o1' }], error: null })

    await updateOrgDetailsDal(db.client, 'g1', {
      name: 'Epsilon Theta',
      legalName: '  ',
      code: 'sn-new',
      features: {},
    })

    expect(db.callsTo('organizations', 'update')[0].payload).toEqual({
      name: 'Epsilon Theta',
      legal_name: null,
      code: 'sn-new',
    })
  })

  it('names the clash when another organization already has the address code', async () => {
    const db = createFakeDb()
    db.reply('groups', 'select', group({}))
    db.reply('organizations', 'select', org())
    db.reply('organizations', 'update', { data: null, error: { code: '23505', message: 'dup' } })

    await expect(
      updateOrgDetailsDal(db.client, 'g1', { name: 'Epsilon Theta', code: 'tn-tc', features: {} })
    ).rejects.toThrow(/already uses that address code/)
  })

  it('says so when the rename changes no row — it used to report success', async () => {
    const db = createFakeDb()
    db.reply('groups', 'select', group({}))
    db.reply('organizations', 'select', org())
    db.reply('organizations', 'update', { data: [], error: null })

    await expect(
      updateOrgDetailsDal(db.client, 'g1', { name: 'New Name', features: {} })
    ).rejects.toThrow(/Only a platform administrator can change these names/)
  })

  it('refuses an empty name', async () => {
    const db = createFakeDb()
    db.reply('groups', 'select', group({}))

    await expect(
      updateOrgDetailsDal(db.client, 'g1', { name: '  ', features: {} })
    ).rejects.toThrow(/cannot be empty/)
  })
})
