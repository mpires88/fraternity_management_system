import { describe, expect, it } from 'vitest'
import { buildFamilyLines, type LineageNode, type LineagePerson } from './family-lines'

const p = (id: string, bigId: string | null = null): LineagePerson => ({ id, bigId })
const ids = (n: LineageNode<LineagePerson>): unknown => [n.person.id, n.littles.map(ids)]

describe('buildFamilyLines', () => {
  it('nests littles under their big brother, in roster order', () => {
    const { lines, unlinked } = buildFamilyLines(
      [p('founder'), p('a', 'founder'), p('b', 'a'), p('c', 'a'), p('d', 'founder')],
      new Set(['founder'])
    )
    expect(lines).toHaveLength(1)
    expect(ids(lines[0])).toEqual([
      'founder',
      [
        [
          'a',
          [
            ['b', []],
            ['c', []],
          ],
        ],
        ['d', []],
      ],
    ])
    expect(lines[0].start).toBe('founder')
    expect(lines[0].size).toBe(5)
    expect(unlinked).toEqual([])
  })

  it('flags a line that starts with someone who is not a founder', () => {
    const { lines } = buildFamilyLines([p('x'), p('y', 'x')])
    expect(lines[0].start).toBe('missing_big')
  })

  it('starts a line where the big brother is not on this roster', () => {
    const { lines } = buildFamilyLines([p('x', 'gone'), p('y', 'x')])
    expect(lines[0].person.id).toBe('x')
    expect(lines[0].start).toBe('big_off_roster')
  })

  it('lists people with no big and no littles separately', () => {
    const { lines, unlinked } = buildFamilyLines(
      [p('solo'), p('f'), p('l', 'f'), p('lonely-founder')],
      new Set(['f', 'lonely-founder'])
    )
    expect(lines.map((l) => l.person.id)).toEqual(['f'])
    expect(unlinked).toEqual([
      { person: p('solo'), start: 'missing_big' },
      { person: p('lonely-founder'), start: 'founder' },
    ])
  })

  it('puts the largest line first', () => {
    const { lines } = buildFamilyLines([
      p('small'),
      p('s1', 'small'),
      p('big'),
      p('b1', 'big'),
      p('b2', 'b1'),
    ])
    expect(lines.map((l) => [l.person.id, l.size])).toEqual([
      ['big', 3],
      ['small', 2],
    ])
  })

  it('counts a person once when the roster repeats him', () => {
    const { lines } = buildFamilyLines([p('f'), p('a', 'f'), p('a', 'f')])
    expect(lines[0].size).toBe(2)
  })

  it('keeps everyone visible when big brothers form a loop', () => {
    const { lines, unlinked } = buildFamilyLines([p('a', 'b'), p('b', 'a'), p('c', 'b')])
    const seen = new Set<string>()
    const walk = (n: LineageNode<LineagePerson>) => {
      seen.add(n.person.id)
      n.littles.forEach(walk)
    }
    lines.forEach(walk)
    for (const u of unlinked) seen.add(u.person.id)
    expect([...seen].sort()).toEqual(['a', 'b', 'c'])
    expect(lines[0].start).toBe('loop')
  })

  it('treats someone listed as his own big brother as having none', () => {
    const { unlinked } = buildFamilyLines([p('self', 'self')])
    expect(unlinked).toEqual([{ person: p('self', 'self'), start: 'missing_big' }])
  })
})
