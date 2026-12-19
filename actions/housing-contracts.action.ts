'use server'

import { createHash } from 'node:crypto'
import {
  createNoInputOrgQueryAction,
  createOrgQueryAction,
  createValidatedOrgAction,
} from '@/actions/utils/action-helpers'
import { resolveContractVariables } from '@/dal/contract-variables'
import { sealPackageDal } from '@/dal/document-signing'
import { createDocumentDal } from '@/dal/documents'
import { termBelongsToGroupDal } from '@/dal/housing'
import {
  type ContractPacketRollup,
  createContractPacketDal,
  facilityBelongsToGroupOrgDal,
  findHouseResidentsSubgroupDal,
  getContractedPersonIdsDal,
  getContractPacketsDal,
  getFacilitiesForOrganizationDal,
  getFacilityAndTermNamesDal,
  getGroupOrganizationIdDal,
  getResidentsForFacilityTermDal,
} from '@/dal/housing-contracts'
import { notifySignatureRequested } from '@/dal/notification-triggers'
import { resolveGroupSettingsDal } from '@/dal/platform-settings'
import { createRequirementDal } from '@/dal/requirements'
import type { DbClient } from '@/dal/types'
import { UserFacingError } from '@/lib/errors'
import { findUnresolvedTokens, renderTemplate } from '@/lib/templates/contract'
import { bestEffort } from '@/lib/utils/best-effort'
import { zonedDayEndIso } from '@/lib/utils/dates'
import { chapterTimeZone } from '@/lib/utils/settings'
import { createContractPacketSchema } from '@/lib/validations/housing-contracts'

async function assertHouseManager(supabase: DbClient, groupId: string): Promise<void> {
  const { data } = await supabase.rpc('get_my_module_admin_group_ids', {
    p_module: 'house_manager',
  })
  if (!((data as string[] | null) ?? []).includes(groupId)) {
    throw new UserFacingError('Only a housing manager can do this')
  }
}

// ── Queries ────────────────────────────────────────────────────────────────

// Wrapped because the query helper treats a bare null result as "not found":
// "no packet yet" is a valid empty state here, not an error
export const getContractPacketStatus = createOrgQueryAction<
  { facility_id: string; term_id: string },
  { packet: ContractPacketRollup | null }
>(async (supabase, _actor, groupId, input) => {
  return {
    packet: await getContractPacketsDal(supabase, groupId, input.facility_id, input.term_id),
  }
})

export const getResidentsForContract = createOrgQueryAction<
  { facility_id: string; term_id: string },
  Array<{ person_id: string; person_name: string; room_name: string; email: string | null }>
>(async (supabase, _actor, groupId, input) => {
  if (!(await facilityBelongsToGroupOrgDal(supabase, groupId, input.facility_id)))
    throw new UserFacingError('That facility does not belong to this organization')
  return getResidentsForFacilityTermDal(supabase, input.facility_id, input.term_id)
})

export const getFacilitiesForGroup = createNoInputOrgQueryAction(
  async (supabase, _actor, groupId) => {
    const organizationId = await getGroupOrganizationIdDal(supabase, groupId)
    if (!organizationId) return []
    return getFacilitiesForOrganizationDal(supabase, organizationId)
  }
)

// ── Create contract packet ────────────────────────────────────────────────

export const createContractPacket = createValidatedOrgAction(
  createContractPacketSchema,
  async (supabase, actor, groupId, input) => {
    await assertHouseManager(supabase, groupId)
    if (!(await facilityBelongsToGroupOrgDal(supabase, groupId, input.facility_id)))
      throw new UserFacingError('That facility does not belong to this organization')
    if (!(await termBelongsToGroupDal(supabase, groupId, input.term_id)))
      throw new UserFacingError('That term does not belong to this group')

    const organizationId = await getGroupOrganizationIdDal(supabase, groupId)
    if (!organizationId) throw new UserFacingError('Group not found')

    const residents = await getResidentsForFacilityTermDal(
      supabase,
      input.facility_id,
      input.term_id
    )
    if (residents.length === 0) {
      throw new UserFacingError('No residents assigned to rooms for this facility and term')
    }

    // Idempotent re-runs: residents who already have an active contract are
    // skipped, so a partial failure can be retried and late-arriving
    // residents can be added with the same action
    const alreadyContracted = await getContractedPersonIdsDal(
      supabase,
      groupId,
      input.facility_id,
      input.term_id
    )
    const pending = residents.filter((r) => !alreadyContracted.has(r.person_id))
    if (pending.length === 0) {
      throw new UserFacingError(
        'Every current resident already has a contract for this facility and term'
      )
    }

    const names = await getFacilityAndTermNamesDal(supabase, input.facility_id, input.term_id)
    const facilityName = names.facilityName ?? 'Housing'
    const termName = names.termName ?? 'Term'

    let created = 0
    const failures: string[] = []

    for (const resident of pending) {
      const rentAmount = input.rent_amounts[resident.person_id]
      if (!rentAmount) {
        failures.push(`${resident.person_name}: missing rent amount`)
        continue
      }

      try {
        const variables = await resolveContractVariables(supabase, {
          organization_id: organizationId,
          facility_id: input.facility_id,
          term_id: input.term_id,
          person_id: resident.person_id,
          contract_date: input.contract_date,
          security_deposit: input.security_deposit,
          rent_amount: rentAmount,
          payment_due_date: input.payment_due_date,
          payment_amount: rentAmount,
          ac_charge: input.ac_charge,
          guest_threshold: input.guest_threshold,
        })

        const renderedBody = renderTemplate(input.template_body, variables)
        // A legal document must not go out with literal {{tokens}} in it
        const unresolved = findUnresolvedTokens(renderedBody)
        if (unresolved.length > 0) {
          throw new UserFacingError(`Template has unknown placeholders: ${unresolved.join(', ')}`)
        }

        const documentId = await createDocumentDal(supabase, groupId, actor.personId, {
          title: `Housing Contract — ${resident.person_name} — ${termName}`,
          kind: 'contract',
          body: renderedBody,
          term_id: input.term_id,
        })

        const packetResult = await createContractPacketDal(supabase, {
          group_id: groupId,
          document_id: documentId,
          facility_id: input.facility_id,
          term_id: input.term_id,
          manager_person_id: actor.personId,
          resident: {
            person_id: resident.person_id,
            email: resident.email,
            name: resident.person_name,
          },
          consent_text: input.consent_text,
        })
        if (!packetResult.success) throw new Error(packetResult.error)

        const hash = createHash('sha256').update(renderedBody, 'utf8').digest('hex')
        const sealResult = await sealPackageDal(supabase, packetResult.data, actor.personId, hash)
        if (!sealResult.success) throw new Error(sealResult.error)

        created += 1

        await bestEffort('notify:createContractPacket', async () => {
          await notifySignatureRequested(supabase, groupId, `Housing Contract — ${termName}`, [
            resident.person_id,
          ])
        })
      } catch (err) {
        failures.push(
          `${resident.person_name}: ${(err as { message?: string } | null)?.message ?? 'unknown error'}`
        )
        // Template errors will repeat for every resident — stop early
        if (err instanceof UserFacingError) throw err
      }
    }

    if (created === 0) {
      throw new UserFacingError(`No contracts created. ${failures.join('; ')}`)
    }

    let paymentNotice: string | null = null
    if (input.create_payment_requirement) {
      const subgroupId = await findHouseResidentsSubgroupDal(supabase, groupId)
      if (!subgroupId) {
        // Never fall back to all_active — that would bill every member,
        // resident or not
        paymentNotice =
          'Payment requirement NOT created: no house-residents subgroup exists yet. Create one under Subgroups and add the residents, then create the requirement manually.'
      } else {
        await createRequirementDal(supabase, groupId, actor.personId, {
          title: input.payment_requirement_title ?? `${facilityName} Room & Board — ${termName}`,
          description: `Housing payment for ${facilityName}, ${termName}`,
          kind: 'payment',
          amount_cents: input.payment_amount ? Math.round(input.payment_amount * 100) : null,
          // A due DATE means the end of that day in chapter time (Phase 19);
          // passing the bare date stored UTC midnight — the evening before in EST
          due_at: input.payment_due_at
            ? zonedDayEndIso(
                input.payment_due_at,
                chapterTimeZone((await resolveGroupSettingsDal(supabase, groupId)).effective)
              )
            : null,
          assign_to: 'subgroups',
          audience_subgroup_ids: [subgroupId],
          term_id: input.term_id,
        })
      }
    }

    return {
      created,
      skipped: alreadyContracted.size,
      failures,
      payment_notice: paymentNotice,
    }
  },
  { revalidatePaths: ['/housing', '/documents', '/requirements'] }
)
