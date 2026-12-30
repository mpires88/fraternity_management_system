export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      award_types: {
        Row: {
          archived_at: string | null
          created_at: string
          description: string | null
          group_id: string
          id: string
          name: string
          source: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          description?: string | null
          group_id: string
          id?: string
          name: string
          source?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          description?: string | null
          group_id?: string
          id?: string
          name?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "award_types_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      awards: {
        Row: {
          award_type_id: string
          created_at: string
          group_id: string
          id: string
          note: string | null
          person_id: string | null
          recorded_by: string | null
          year: number
        }
        Insert: {
          award_type_id: string
          created_at?: string
          group_id: string
          id?: string
          note?: string | null
          person_id?: string | null
          recorded_by?: string | null
          year: number
        }
        Update: {
          award_type_id?: string
          created_at?: string
          group_id?: string
          id?: string
          note?: string | null
          person_id?: string | null
          recorded_by?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "awards_award_type_id_fkey"
            columns: ["award_type_id"]
            isOneToOne: false
            referencedRelation: "award_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "awards_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "awards_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "awards_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_line_items: {
        Row: {
          amount: number
          category: string | null
          created_at: string
          description: string
          display_order: number | null
          id: string
          notes: string | null
          proposal_id: string
        }
        Insert: {
          amount: number
          category?: string | null
          created_at?: string
          description: string
          display_order?: number | null
          id?: string
          notes?: string | null
          proposal_id: string
        }
        Update: {
          amount?: number
          category?: string | null
          created_at?: string
          description?: string
          display_order?: number | null
          id?: string
          notes?: string | null
          proposal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_line_items_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "budget_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_proposals: {
        Row: {
          budget_id: string
          created_at: string
          id: string
          notes: string | null
          position_id: string | null
          status: string
          subgroup_id: string | null
          submitted_at: string | null
          submitted_by: string
          updated_at: string
        }
        Insert: {
          budget_id: string
          created_at?: string
          id?: string
          notes?: string | null
          position_id?: string | null
          status?: string
          subgroup_id?: string | null
          submitted_at?: string | null
          submitted_by: string
          updated_at?: string
        }
        Update: {
          budget_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          position_id?: string | null
          status?: string
          subgroup_id?: string | null
          submitted_at?: string | null
          submitted_by?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_proposals_budget_id_fkey"
            columns: ["budget_id"]
            isOneToOne: false
            referencedRelation: "budgets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budget_proposals_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budget_proposals_subgroup_id_fkey"
            columns: ["subgroup_id"]
            isOneToOne: false
            referencedRelation: "subgroups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budget_proposals_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      budgets: {
        Row: {
          approval_mode: string
          approved_at: string | null
          approved_by: string | null
          approver_group_id: string | null
          approver_position_id: string | null
          created_at: string
          created_by: string
          group_id: string
          id: string
          poll_id: string | null
          ratified_at: string | null
          status: string
          submitted_at: string | null
          term_id: string
          title: string
          updated_at: string
        }
        Insert: {
          approval_mode?: string
          approved_at?: string | null
          approved_by?: string | null
          approver_group_id?: string | null
          approver_position_id?: string | null
          created_at?: string
          created_by: string
          group_id: string
          id?: string
          poll_id?: string | null
          ratified_at?: string | null
          status?: string
          submitted_at?: string | null
          term_id: string
          title?: string
          updated_at?: string
        }
        Update: {
          approval_mode?: string
          approved_at?: string | null
          approved_by?: string | null
          approver_group_id?: string | null
          approver_position_id?: string | null
          created_at?: string
          created_by?: string
          group_id?: string
          id?: string
          poll_id?: string | null
          ratified_at?: string | null
          status?: string
          submitted_at?: string | null
          term_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "budgets_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budgets_approver_group_id_fkey"
            columns: ["approver_group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budgets_approver_position_id_fkey"
            columns: ["approver_position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budgets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budgets_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budgets_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budgets_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      chore_pickups: {
        Row: {
          checked_at: string | null
          checked_by: string | null
          claimed_at: string
          done_at: string | null
          done_note: string | null
          expires_at: string
          group_id: string
          id: string
          person_id: string
          photo_path: string | null
          photo_taken_at: string | null
          refuse_reason: string | null
          refused_at: string | null
          refused_by: string | null
          status: string
          turn_id: string
        }
        Insert: {
          checked_at?: string | null
          checked_by?: string | null
          claimed_at?: string
          done_at?: string | null
          done_note?: string | null
          expires_at: string
          group_id: string
          id?: string
          person_id: string
          photo_path?: string | null
          photo_taken_at?: string | null
          refuse_reason?: string | null
          refused_at?: string | null
          refused_by?: string | null
          status?: string
          turn_id: string
        }
        Update: {
          checked_at?: string | null
          checked_by?: string | null
          claimed_at?: string
          done_at?: string | null
          done_note?: string | null
          expires_at?: string
          group_id?: string
          id?: string
          person_id?: string
          photo_path?: string | null
          photo_taken_at?: string | null
          refuse_reason?: string | null
          refused_at?: string | null
          refused_by?: string | null
          status?: string
          turn_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chore_pickups_checked_by_fkey"
            columns: ["checked_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_pickups_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_pickups_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_pickups_refused_by_fkey"
            columns: ["refused_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_pickups_turn_id_fkey"
            columns: ["turn_id"]
            isOneToOne: false
            referencedRelation: "chore_turns"
            referencedColumns: ["id"]
          },
        ]
      }
      chore_settings: {
        Row: {
          claim_minutes: number
          consequence: string
          group_id: string
          open_missed: boolean
          pickup_days: number[]
          swap_mode: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          claim_minutes?: number
          consequence?: string
          group_id: string
          open_missed?: boolean
          pickup_days?: number[]
          swap_mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          claim_minutes?: number
          consequence?: string
          group_id?: string
          open_missed?: boolean
          pickup_days?: number[]
          swap_mode?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chore_settings_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: true
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      chore_swaps: {
        Row: {
          answered_at: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          from_person_id: string
          from_turn_id: string
          group_id: string
          id: string
          note: string | null
          status: string
          to_person_id: string
          to_turn_id: string
        }
        Insert: {
          answered_at?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          from_person_id: string
          from_turn_id: string
          group_id: string
          id?: string
          note?: string | null
          status?: string
          to_person_id: string
          to_turn_id: string
        }
        Update: {
          answered_at?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          from_person_id?: string
          from_turn_id?: string
          group_id?: string
          id?: string
          note?: string | null
          status?: string
          to_person_id?: string
          to_turn_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chore_swaps_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_swaps_from_person_id_fkey"
            columns: ["from_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_swaps_from_turn_id_fkey"
            columns: ["from_turn_id"]
            isOneToOne: false
            referencedRelation: "chore_turns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_swaps_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_swaps_to_person_id_fkey"
            columns: ["to_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_swaps_to_turn_id_fkey"
            columns: ["to_turn_id"]
            isOneToOne: false
            referencedRelation: "chore_turns"
            referencedColumns: ["id"]
          },
        ]
      }
      chore_turns: {
        Row: {
          checked_at: string | null
          checked_by: string | null
          chore_id: string
          closes_at: string
          coming_told_at: string | null
          created_at: string
          created_by: string | null
          done_at: string | null
          done_note: string | null
          due_at: string
          excuse_reason: string | null
          excused_at: string | null
          excused_by: string | null
          fix_by: string | null
          grabs_told_at: string | null
          group_id: string
          id: string
          miss_told_at: string | null
          missed_at: string | null
          missed_by: string | null
          needs_check: boolean
          open_told_at: string | null
          opens_at: string | null
          penalty_cents: number
          penalty_tenths: number
          person_id: string
          photo_path: string | null
          photo_taken_at: string | null
          planned_for: string | null
          requires_photo: boolean
          reward_cents: number
          reward_tenths: number
          sent_back_at: string | null
          sent_back_by: string | null
          sent_back_reason: string | null
          slot_id: string
          status: string
          term_id: string | null
        }
        Insert: {
          checked_at?: string | null
          checked_by?: string | null
          chore_id: string
          closes_at: string
          coming_told_at?: string | null
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          done_note?: string | null
          due_at: string
          excuse_reason?: string | null
          excused_at?: string | null
          excused_by?: string | null
          fix_by?: string | null
          grabs_told_at?: string | null
          group_id: string
          id?: string
          miss_told_at?: string | null
          missed_at?: string | null
          missed_by?: string | null
          needs_check: boolean
          open_told_at?: string | null
          opens_at?: string | null
          penalty_cents: number
          penalty_tenths: number
          person_id: string
          photo_path?: string | null
          photo_taken_at?: string | null
          planned_for?: string | null
          requires_photo: boolean
          reward_cents: number
          reward_tenths: number
          sent_back_at?: string | null
          sent_back_by?: string | null
          sent_back_reason?: string | null
          slot_id: string
          status?: string
          term_id?: string | null
        }
        Update: {
          checked_at?: string | null
          checked_by?: string | null
          chore_id?: string
          closes_at?: string
          coming_told_at?: string | null
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          done_note?: string | null
          due_at?: string
          excuse_reason?: string | null
          excused_at?: string | null
          excused_by?: string | null
          fix_by?: string | null
          grabs_told_at?: string | null
          group_id?: string
          id?: string
          miss_told_at?: string | null
          missed_at?: string | null
          missed_by?: string | null
          needs_check?: boolean
          open_told_at?: string | null
          opens_at?: string | null
          penalty_cents?: number
          penalty_tenths?: number
          person_id?: string
          photo_path?: string | null
          photo_taken_at?: string | null
          planned_for?: string | null
          requires_photo?: boolean
          reward_cents?: number
          reward_tenths?: number
          sent_back_at?: string | null
          sent_back_by?: string | null
          sent_back_reason?: string | null
          slot_id?: string
          status?: string
          term_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chore_turns_checked_by_fkey"
            columns: ["checked_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_turns_chore_id_fkey"
            columns: ["chore_id"]
            isOneToOne: false
            referencedRelation: "chores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_turns_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_turns_excused_by_fkey"
            columns: ["excused_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_turns_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_turns_missed_by_fkey"
            columns: ["missed_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_turns_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_turns_sent_back_by_fkey"
            columns: ["sent_back_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chore_turns_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      chores: {
        Row: {
          checklist: string[]
          close_hours: number | null
          created_at: string
          created_by: string | null
          due_time: string
          follows_pickup: boolean
          group_id: string
          id: string
          is_active: boolean
          name: string
          needs_check: boolean
          penalty_cents: number
          penalty_tenths: number
          people_per_turn: number
          planned_through: string | null
          repeat_days: number[]
          requires_photo: boolean
          reward_cents: number
          reward_tenths: number
          rotate: boolean
          rotation: string[]
          rotation_next: number
          updated_at: string
          window_start: string | null
        }
        Insert: {
          checklist?: string[]
          close_hours?: number | null
          created_at?: string
          created_by?: string | null
          due_time?: string
          follows_pickup?: boolean
          group_id: string
          id?: string
          is_active?: boolean
          name: string
          needs_check?: boolean
          penalty_cents?: number
          penalty_tenths?: number
          people_per_turn?: number
          planned_through?: string | null
          repeat_days?: number[]
          requires_photo?: boolean
          reward_cents?: number
          reward_tenths?: number
          rotate?: boolean
          rotation?: string[]
          rotation_next?: number
          updated_at?: string
          window_start?: string | null
        }
        Update: {
          checklist?: string[]
          close_hours?: number | null
          created_at?: string
          created_by?: string | null
          due_time?: string
          follows_pickup?: boolean
          group_id?: string
          id?: string
          is_active?: boolean
          name?: string
          needs_check?: boolean
          penalty_cents?: number
          penalty_tenths?: number
          people_per_turn?: number
          planned_through?: string | null
          repeat_days?: number[]
          requires_photo?: boolean
          reward_cents?: number
          reward_tenths?: number
          rotate?: boolean
          rotation?: string[]
          rotation_next?: number
          updated_at?: string
          window_start?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chores_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chores_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      claim_tokens: {
        Row: {
          claimed_at: string | null
          created_at: string
          created_by: string
          email: string
          emailed_at: string | null
          expires_at: string
          group_id: string
          id: string
          kind: string
          person_id: string
          token: string
        }
        Insert: {
          claimed_at?: string | null
          created_at?: string
          created_by: string
          email: string
          emailed_at?: string | null
          expires_at?: string
          group_id: string
          id?: string
          kind?: string
          person_id: string
          token?: string
        }
        Update: {
          claimed_at?: string | null
          created_at?: string
          created_by?: string
          email?: string
          emailed_at?: string | null
          expires_at?: string
          group_id?: string
          id?: string
          kind?: string
          person_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "claim_tokens_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claim_tokens_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claim_tokens_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_requirement_links: {
        Row: {
          comment_id: string
          created_at: string
          created_by: string
          id: string
          requirement_assignment_id: string
        }
        Insert: {
          comment_id: string
          created_at?: string
          created_by: string
          id?: string
          requirement_assignment_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          created_by?: string
          id?: string
          requirement_assignment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_requirement_links_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_requirement_links_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_requirement_links_requirement_assignment_id_fkey"
            columns: ["requirement_assignment_id"]
            isOneToOne: false
            referencedRelation: "requirement_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          anchor_context_after: string | null
          anchor_context_before: string | null
          anchor_metadata: Json | null
          anchor_text: string | null
          body: string
          created_at: string
          created_by: string
          group_id: string
          id: string
          parent_comment_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          resource_id: string
          resource_type: string
          updated_at: string
          visibility: string
        }
        Insert: {
          anchor_context_after?: string | null
          anchor_context_before?: string | null
          anchor_metadata?: Json | null
          anchor_text?: string | null
          body: string
          created_at?: string
          created_by: string
          group_id: string
          id?: string
          parent_comment_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          resource_id: string
          resource_type: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          anchor_context_after?: string | null
          anchor_context_before?: string | null
          anchor_metadata?: Json | null
          anchor_text?: string | null
          body?: string
          created_at?: string
          created_by?: string
          group_id?: string
          id?: string
          parent_comment_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          resource_id?: string
          resource_type?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      data_change_log: {
        Row: {
          action: string
          changed_at: string
          changed_by: string | null
          group_id: string | null
          id: string
          new_data: Json | null
          old_data: Json | null
          record_id: string
          table_name: string
        }
        Insert: {
          action: string
          changed_at?: string
          changed_by?: string | null
          group_id?: string | null
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id: string
          table_name: string
        }
        Update: {
          action?: string
          changed_at?: string
          changed_by?: string | null
          group_id?: string | null
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "data_change_log_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      document_packages: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string
          document_id: string
          facility_id: string | null
          group_id: string
          id: string
          sealed_at: string | null
          sealed_by: string | null
          signing_deadline: string | null
          signing_order: string
          signing_status: string
          superseded_by: string | null
          term_id: string | null
          updated_at: string
          version: number
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by: string
          document_id: string
          facility_id?: string | null
          group_id: string
          id?: string
          sealed_at?: string | null
          sealed_by?: string | null
          signing_deadline?: string | null
          signing_order?: string
          signing_status?: string
          superseded_by?: string | null
          term_id?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string
          document_id?: string
          facility_id?: string | null
          group_id?: string
          id?: string
          sealed_at?: string | null
          sealed_by?: string | null
          signing_deadline?: string | null
          signing_order?: string
          signing_status?: string
          superseded_by?: string | null
          term_id?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "document_packages_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_packages_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_packages_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_packages_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_packages_sealed_by_fkey"
            columns: ["sealed_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_packages_superseded_by_fkey"
            columns: ["superseded_by"]
            isOneToOne: false
            referencedRelation: "document_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_packages_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      document_signatures: {
        Row: {
          consent_text: string | null
          created_at: string
          document_hash_at_request: string | null
          document_hash_at_signing: string | null
          id: string
          ip_address: unknown
          package_id: string
          sign_order: number
          signed_at: string | null
          signer_email: string | null
          signer_name: string | null
          signer_person_id: string
          signer_role: string | null
          status: string
          updated_at: string
          user_agent: string | null
          viewed_at: string | null
        }
        Insert: {
          consent_text?: string | null
          created_at?: string
          document_hash_at_request?: string | null
          document_hash_at_signing?: string | null
          id?: string
          ip_address?: unknown
          package_id: string
          sign_order?: number
          signed_at?: string | null
          signer_email?: string | null
          signer_name?: string | null
          signer_person_id: string
          signer_role?: string | null
          status?: string
          updated_at?: string
          user_agent?: string | null
          viewed_at?: string | null
        }
        Update: {
          consent_text?: string | null
          created_at?: string
          document_hash_at_request?: string | null
          document_hash_at_signing?: string | null
          id?: string
          ip_address?: unknown
          package_id?: string
          sign_order?: number
          signed_at?: string | null
          signer_email?: string | null
          signer_name?: string | null
          signer_person_id?: string
          signer_role?: string | null
          status?: string
          updated_at?: string
          user_agent?: string | null
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "document_signatures_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "document_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_signatures_signer_person_id_fkey"
            columns: ["signer_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          body: string | null
          created_at: string
          created_by: string
          file_name: string | null
          file_path: string | null
          file_type: string | null
          group_id: string
          id: string
          kind: string
          parent_document_id: string | null
          poll_id: string | null
          status: string
          submitted_at: string | null
          term_id: string | null
          title: string
          updated_at: string
          version: number
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          body?: string | null
          created_at?: string
          created_by: string
          file_name?: string | null
          file_path?: string | null
          file_type?: string | null
          group_id: string
          id?: string
          kind?: string
          parent_document_id?: string | null
          poll_id?: string | null
          status?: string
          submitted_at?: string | null
          term_id?: string | null
          title: string
          updated_at?: string
          version?: number
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          body?: string | null
          created_at?: string
          created_by?: string
          file_name?: string | null
          file_path?: string | null
          file_type?: string | null
          group_id?: string
          id?: string
          kind?: string
          parent_document_id?: string | null
          poll_id?: string | null
          status?: string
          submitted_at?: string | null
          term_id?: string | null
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "documents_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_parent_document_id_fkey"
            columns: ["parent_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      event_attendance: {
        Row: {
          arrived_late_at: string | null
          event_id: string
          left_at: string | null
          marked_at: string
          marked_by: string
          method: string
          note: string | null
          person_id: string
          status: string
        }
        Insert: {
          arrived_late_at?: string | null
          event_id: string
          left_at?: string | null
          marked_at?: string
          marked_by: string
          method: string
          note?: string | null
          person_id: string
          status: string
        }
        Update: {
          arrived_late_at?: string | null
          event_id?: string
          left_at?: string | null
          marked_at?: string
          marked_by?: string
          method?: string
          note?: string | null
          person_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_attendance_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_attendance_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_attendance_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      event_categories: {
        Row: {
          archived_at: string | null
          closed_audience: string
          closed_audience_status_ids: string[]
          closed_audience_subgroup_id: string | null
          color: string | null
          display_order: number
          group_id: string | null
          icon: string | null
          id: string
          is_preset: boolean
          keeps_minutes: boolean
          minutes_audience: string
          minutes_audience_status_ids: string[]
          minutes_audience_subgroup_id: string | null
          minutes_position_id: string | null
          minutes_template_id: string | null
          name: string
          run_by_position_id: string | null
          slug: string | null
          takes_attendance: boolean
        }
        Insert: {
          archived_at?: string | null
          closed_audience?: string
          closed_audience_status_ids?: string[]
          closed_audience_subgroup_id?: string | null
          color?: string | null
          display_order?: number
          group_id?: string | null
          icon?: string | null
          id?: string
          is_preset?: boolean
          keeps_minutes?: boolean
          minutes_audience?: string
          minutes_audience_status_ids?: string[]
          minutes_audience_subgroup_id?: string | null
          minutes_position_id?: string | null
          minutes_template_id?: string | null
          name: string
          run_by_position_id?: string | null
          slug?: string | null
          takes_attendance?: boolean
        }
        Update: {
          archived_at?: string | null
          closed_audience?: string
          closed_audience_status_ids?: string[]
          closed_audience_subgroup_id?: string | null
          color?: string | null
          display_order?: number
          group_id?: string | null
          icon?: string | null
          id?: string
          is_preset?: boolean
          keeps_minutes?: boolean
          minutes_audience?: string
          minutes_audience_status_ids?: string[]
          minutes_audience_subgroup_id?: string | null
          minutes_position_id?: string | null
          minutes_template_id?: string | null
          name?: string
          run_by_position_id?: string | null
          slug?: string | null
          takes_attendance?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "event_categories_closed_audience_subgroup_id_fkey"
            columns: ["closed_audience_subgroup_id"]
            isOneToOne: false
            referencedRelation: "subgroups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_categories_minutes_audience_subgroup_id_fkey"
            columns: ["minutes_audience_subgroup_id"]
            isOneToOne: false
            referencedRelation: "subgroups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_categories_minutes_position_id_fkey"
            columns: ["minutes_position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_categories_minutes_template_id_fkey"
            columns: ["minutes_template_id"]
            isOneToOne: false
            referencedRelation: "meeting_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_categories_run_by_position_id_fkey"
            columns: ["run_by_position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
        ]
      }
      event_category_presets: {
        Row: {
          color: string
          display_order: number
          kind: string
          name: string
          slug: string
          takes_attendance: boolean
        }
        Insert: {
          color: string
          display_order: number
          kind: string
          name: string
          slug: string
          takes_attendance: boolean
        }
        Update: {
          color?: string
          display_order?: number
          kind?: string
          name?: string
          slug?: string
          takes_attendance?: boolean
        }
        Relationships: []
      }
      event_checkin_codes: {
        Row: {
          code: string
          created_at: string
          created_by: string
          event_id: string
        }
        Insert: {
          code: string
          created_at?: string
          created_by: string
          event_id: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          event_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_checkin_codes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_checkin_codes_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_prospect_attendance: {
        Row: {
          checked_in_by: string
          created_at: string
          event_id: string
          id: string
          prospect_id: string
        }
        Insert: {
          checked_in_by: string
          created_at?: string
          event_id: string
          id?: string
          prospect_id: string
        }
        Update: {
          checked_in_by?: string
          created_at?: string
          event_id?: string
          id?: string
          prospect_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_prospect_attendance_checked_in_by_fkey"
            columns: ["checked_in_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_prospect_attendance_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_prospect_attendance_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          category_id: string | null
          created_at: string
          created_by: string
          description: string | null
          ends_at: string | null
          group_id: string
          id: string
          kind: string
          location: string | null
          starts_at: string
          takes_attendance: boolean | null
          term_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          category_id?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          ends_at?: string | null
          group_id: string
          id?: string
          kind?: string
          location?: string | null
          starts_at: string
          takes_attendance?: boolean | null
          term_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          ends_at?: string | null
          group_id?: string
          id?: string
          kind?: string
          location?: string | null
          starts_at?: string
          takes_attendance?: boolean | null
          term_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "event_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      facilities: {
        Row: {
          acquired_date: string | null
          capacity: number | null
          city: string | null
          floors: number | null
          id: string
          is_active: boolean
          managed_by_group_id: string | null
          name: string
          notes: string | null
          organization_id: string
          photo_url: string | null
          state: string | null
          street_address: string | null
          vacated_date: string | null
          zip_code: string | null
        }
        Insert: {
          acquired_date?: string | null
          capacity?: number | null
          city?: string | null
          floors?: number | null
          id?: string
          is_active?: boolean
          managed_by_group_id?: string | null
          name: string
          notes?: string | null
          organization_id: string
          photo_url?: string | null
          state?: string | null
          street_address?: string | null
          vacated_date?: string | null
          zip_code?: string | null
        }
        Update: {
          acquired_date?: string | null
          capacity?: number | null
          city?: string | null
          floors?: number | null
          id?: string
          is_active?: boolean
          managed_by_group_id?: string | null
          name?: string
          notes?: string | null
          organization_id?: string
          photo_url?: string | null
          state?: string | null
          street_address?: string | null
          vacated_date?: string | null
          zip_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "facilities_managed_by_group_id_fkey"
            columns: ["managed_by_group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facilities_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      group_join_links: {
        Row: {
          enabled: boolean
          group_id: string
          token: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          enabled?: boolean
          group_id: string
          token?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enabled?: boolean
          group_id?: string
          token?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "group_join_links_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: true
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_join_links_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      group_kinds: {
        Row: {
          created_at: string
          description: string | null
          features: string[] | null
          id: string
          is_active: boolean
          name: string
          parent_organization_id: string
          plan_id: string | null
          relationship_type_id: string
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          features?: string[] | null
          id?: string
          is_active?: boolean
          name: string
          parent_organization_id: string
          plan_id?: string | null
          relationship_type_id: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          features?: string[] | null
          id?: string
          is_active?: boolean
          name?: string
          parent_organization_id?: string
          plan_id?: string | null
          relationship_type_id?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_kinds_parent_organization_id_fkey"
            columns: ["parent_organization_id"]
            isOneToOne: false
            referencedRelation: "parent_organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_kinds_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_kinds_relationship_type_id_fkey"
            columns: ["relationship_type_id"]
            isOneToOne: false
            referencedRelation: "org_relationship_types"
            referencedColumns: ["id"]
          },
        ]
      }
      group_memberships: {
        Row: {
          chapter_email: string | null
          ended_at: string | null
          group_id: string
          id: string
          joined_at: string | null
          notes: string | null
          person_id: string
          role_type_id: string | null
          started_at: string | null
          status_id: string | null
        }
        Insert: {
          chapter_email?: string | null
          ended_at?: string | null
          group_id: string
          id?: string
          joined_at?: string | null
          notes?: string | null
          person_id: string
          role_type_id?: string | null
          started_at?: string | null
          status_id?: string | null
        }
        Update: {
          chapter_email?: string | null
          ended_at?: string | null
          group_id?: string
          id?: string
          joined_at?: string | null
          notes?: string | null
          person_id?: string
          role_type_id?: string | null
          started_at?: string | null
          status_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "group_memberships_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_memberships_affiliation_type_id_fkey"
            columns: ["role_type_id"]
            isOneToOne: false
            referencedRelation: "role_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_memberships_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_memberships_status_id_fkey"
            columns: ["status_id"]
            isOneToOne: false
            referencedRelation: "status_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      group_relationships: {
        Row: {
          child_group_id: string
          created_at: string | null
          created_by: string | null
          id: string
          parent_group_id: string
          relationship_type_id: string
          settings: Json
          status: string | null
        }
        Insert: {
          child_group_id: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          parent_group_id: string
          relationship_type_id: string
          settings?: Json
          status?: string | null
        }
        Update: {
          child_group_id?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          parent_group_id?: string
          relationship_type_id?: string
          settings?: Json
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "group_relationships_child_group_id_fkey"
            columns: ["child_group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_relationships_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_relationships_parent_group_id_fkey"
            columns: ["parent_group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_relationships_relationship_type_id_fkey"
            columns: ["relationship_type_id"]
            isOneToOne: false
            referencedRelation: "org_relationship_types"
            referencedColumns: ["id"]
          },
        ]
      }
      group_subscriptions: {
        Row: {
          approved_extra_blocks: number
          billing_email: string | null
          billing_name: string | null
          billing_period: string
          extra_block_cents: number | null
          extra_block_size: number | null
          features: string[] | null
          flat_price_cents: number | null
          group_id: string
          included_people: number | null
          minimum_cents: number | null
          past_due_since: string | null
          people_counted: string
          plan_id: string | null
          plan_name: string | null
          price_per_member_cents: number | null
          renews_on: string | null
          status: string
          trial_ends_on: string | null
          updated_at: string
          yearly_months: number
        }
        Insert: {
          approved_extra_blocks?: number
          billing_email?: string | null
          billing_name?: string | null
          billing_period?: string
          extra_block_cents?: number | null
          extra_block_size?: number | null
          features?: string[] | null
          flat_price_cents?: number | null
          group_id: string
          included_people?: number | null
          minimum_cents?: number | null
          past_due_since?: string | null
          people_counted?: string
          plan_id?: string | null
          plan_name?: string | null
          price_per_member_cents?: number | null
          renews_on?: string | null
          status?: string
          trial_ends_on?: string | null
          updated_at?: string
          yearly_months?: number
        }
        Update: {
          approved_extra_blocks?: number
          billing_email?: string | null
          billing_name?: string | null
          billing_period?: string
          extra_block_cents?: number | null
          extra_block_size?: number | null
          features?: string[] | null
          flat_price_cents?: number | null
          group_id?: string
          included_people?: number | null
          minimum_cents?: number | null
          past_due_since?: string | null
          people_counted?: string
          plan_id?: string | null
          plan_name?: string | null
          price_per_member_cents?: number | null
          renews_on?: string | null
          status?: string
          trial_ends_on?: string | null
          updated_at?: string
          yearly_months?: number
        }
        Relationships: [
          {
            foreignKeyName: "group_subscriptions_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: true
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          created_at: string | null
          features: Json | null
          group_type: string | null
          id: string
          is_primary: boolean | null
          logo_url: string | null
          name: string
          organization_id: string
          settings: Json | null
          slug: string
          terminology: Json | null
        }
        Insert: {
          created_at?: string | null
          features?: Json | null
          group_type?: string | null
          id?: string
          is_primary?: boolean | null
          logo_url?: string | null
          name: string
          organization_id: string
          settings?: Json | null
          slug: string
          terminology?: Json | null
        }
        Update: {
          created_at?: string | null
          features?: Json | null
          group_type?: string | null
          id?: string
          is_primary?: boolean | null
          logo_url?: string | null
          name?: string
          organization_id?: string
          settings?: Json | null
          slug?: string
          terminology?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "groups_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      housing_lotteries: {
        Row: {
          closes_at: string | null
          created_at: string
          created_by: string
          facility_id: string
          group_id: string
          id: string
          opens_at: string | null
          pick_window_hours: number | null
          points_config: Json
          status: string
          term_id: string
          updated_at: string
        }
        Insert: {
          closes_at?: string | null
          created_at?: string
          created_by: string
          facility_id: string
          group_id: string
          id?: string
          opens_at?: string | null
          pick_window_hours?: number | null
          points_config?: Json
          status?: string
          term_id: string
          updated_at?: string
        }
        Update: {
          closes_at?: string | null
          created_at?: string
          created_by?: string
          facility_id?: string
          group_id?: string
          id?: string
          opens_at?: string | null
          pick_window_hours?: number | null
          points_config?: Json
          status?: string
          term_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "housing_lotteries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "housing_lotteries_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "housing_lotteries_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "housing_lotteries_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      housing_lottery_entrants: {
        Row: {
          draft_order: number | null
          id: string
          lottery_id: string
          person_id: string
          points_breakdown: Json | null
          points_snapshot: number
          status: string
          turn_started_at: string | null
        }
        Insert: {
          draft_order?: number | null
          id?: string
          lottery_id: string
          person_id: string
          points_breakdown?: Json | null
          points_snapshot?: number
          status?: string
          turn_started_at?: string | null
        }
        Update: {
          draft_order?: number | null
          id?: string
          lottery_id?: string
          person_id?: string
          points_breakdown?: Json | null
          points_snapshot?: number
          status?: string
          turn_started_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "housing_lottery_entrants_lottery_id_fkey"
            columns: ["lottery_id"]
            isOneToOne: false
            referencedRelation: "housing_lotteries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "housing_lottery_entrants_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      housing_lottery_picks: {
        Row: {
          entrant_id: string
          id: string
          lottery_id: string
          pick_number: number
          picked_at: string
          room_id: string
        }
        Insert: {
          entrant_id: string
          id?: string
          lottery_id: string
          pick_number: number
          picked_at?: string
          room_id: string
        }
        Update: {
          entrant_id?: string
          id?: string
          lottery_id?: string
          pick_number?: number
          picked_at?: string
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "housing_lottery_picks_entrant_id_fkey"
            columns: ["entrant_id"]
            isOneToOne: false
            referencedRelation: "housing_lottery_entrants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "housing_lottery_picks_lottery_id_fkey"
            columns: ["lottery_id"]
            isOneToOne: false
            referencedRelation: "housing_lotteries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "housing_lottery_picks_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      housing_point_adjustments: {
        Row: {
          amount: number
          created_at: string
          group_id: string
          id: string
          logged_by: string
          person_id: string
          reason: string
          term_id: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          group_id: string
          id?: string
          logged_by: string
          person_id: string
          reason: string
          term_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          group_id?: string
          id?: string
          logged_by?: string
          person_id?: string
          reason?: string
          term_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "housing_point_adjustments_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "housing_point_adjustments_logged_by_fkey"
            columns: ["logged_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "housing_point_adjustments_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "housing_point_adjustments_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      issues: {
        Row: {
          assigned_to: string | null
          created_at: string
          description: string | null
          escalated_at: string | null
          escalated_by: string | null
          escalated_to_group_id: string | null
          facility_id: string | null
          group_id: string
          id: string
          kind: string
          location_note: string | null
          photo_paths: string[] | null
          priority: string
          reported_by: string
          resolution_note: string | null
          resolved_at: string | null
          room_id: string | null
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          description?: string | null
          escalated_at?: string | null
          escalated_by?: string | null
          escalated_to_group_id?: string | null
          facility_id?: string | null
          group_id: string
          id?: string
          kind?: string
          location_note?: string | null
          photo_paths?: string[] | null
          priority?: string
          reported_by: string
          resolution_note?: string | null
          resolved_at?: string | null
          room_id?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          description?: string | null
          escalated_at?: string | null
          escalated_by?: string | null
          escalated_to_group_id?: string | null
          facility_id?: string | null
          group_id?: string
          id?: string
          kind?: string
          location_note?: string | null
          photo_paths?: string[] | null
          priority?: string
          reported_by?: string
          resolution_note?: string | null
          resolved_at?: string | null
          room_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "issues_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_escalated_by_fkey"
            columns: ["escalated_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_escalated_to_group_id_fkey"
            columns: ["escalated_to_group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      join_requests: {
        Row: {
          big_name: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          email: string
          full_name: string
          grad_year: number | null
          group_id: string
          id: string
          initiation_year: number | null
          matched_person_id: string | null
          member_number: string | null
          name_in_school: string | null
          note: string | null
          old_personal_email: string | null
          old_school_email: string | null
          phone: string | null
          status: string
        }
        Insert: {
          big_name?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          email: string
          full_name: string
          grad_year?: number | null
          group_id: string
          id?: string
          initiation_year?: number | null
          matched_person_id?: string | null
          member_number?: string | null
          name_in_school?: string | null
          note?: string | null
          old_personal_email?: string | null
          old_school_email?: string | null
          phone?: string | null
          status?: string
        }
        Update: {
          big_name?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          email?: string
          full_name?: string
          grad_year?: number | null
          group_id?: string
          id?: string
          initiation_year?: number | null
          matched_person_id?: string | null
          member_number?: string | null
          name_in_school?: string | null
          note?: string | null
          old_personal_email?: string | null
          old_school_email?: string | null
          phone?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "join_requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "join_requests_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "join_requests_matched_person_id_fkey"
            columns: ["matched_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_corrections: {
        Row: {
          at_approval: boolean
          body: string
          created_at: string
          created_by: string | null
          event_id: string
          id: string
          made_at_event_id: string | null
        }
        Insert: {
          at_approval?: boolean
          body: string
          created_at?: string
          created_by?: string | null
          event_id: string
          id?: string
          made_at_event_id?: string | null
        }
        Update: {
          at_approval?: boolean
          body?: string
          created_at?: string
          created_by?: string | null
          event_id?: string
          id?: string
          made_at_event_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meeting_corrections_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_corrections_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_corrections_made_at_event_id_fkey"
            columns: ["made_at_event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_items: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kind: string
          note: string | null
          outcome: string | null
          poll_id: string | null
          position: number
          proposal_id: string | null
          requested_by: string | null
          section_id: string
          title: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          note?: string | null
          outcome?: string | null
          poll_id?: string | null
          position: number
          proposal_id?: string | null
          requested_by?: string | null
          section_id: string
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          note?: string | null
          outcome?: string | null
          poll_id?: string | null
          position?: number
          proposal_id?: string | null
          requested_by?: string | null
          section_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_items_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_items_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "requirement_change_proposals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_items_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_items_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "meeting_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_minutes: {
        Row: {
          adjourned_at: string | null
          approval: string | null
          approved_at: string | null
          approved_at_event_id: string | null
          approved_by: string | null
          called_to_order_at: string | null
          due_reminded_at: string | null
          event_id: string
          note_taker_id: string | null
          overdue_reminded_at: string | null
          passed_on_at: string | null
          published_at: string | null
          published_by: string | null
          roll_call_at: string | null
          status: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          adjourned_at?: string | null
          approval?: string | null
          approved_at?: string | null
          approved_at_event_id?: string | null
          approved_by?: string | null
          called_to_order_at?: string | null
          due_reminded_at?: string | null
          event_id: string
          note_taker_id?: string | null
          overdue_reminded_at?: string | null
          passed_on_at?: string | null
          published_at?: string | null
          published_by?: string | null
          roll_call_at?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          adjourned_at?: string | null
          approval?: string | null
          approved_at?: string | null
          approved_at_event_id?: string | null
          approved_by?: string | null
          called_to_order_at?: string | null
          due_reminded_at?: string | null
          event_id?: string
          note_taker_id?: string | null
          overdue_reminded_at?: string | null
          passed_on_at?: string | null
          published_at?: string | null
          published_by?: string | null
          roll_call_at?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meeting_minutes_approved_at_event_id_fkey"
            columns: ["approved_at_event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_minutes_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_minutes_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_minutes_note_taker_id_fkey"
            columns: ["note_taker_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_minutes_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_minutes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_motions: {
        Row: {
          how: string
          item_id: string
          moved_by: string | null
          passing: string
          poll_id: string | null
          result: string | null
          seconded_by: string | null
          updated_at: string
          updated_by: string | null
          votes_abstain: number | null
          votes_against: number | null
          votes_for: number | null
          wording: string | null
        }
        Insert: {
          how?: string
          item_id: string
          moved_by?: string | null
          passing?: string
          poll_id?: string | null
          result?: string | null
          seconded_by?: string | null
          updated_at?: string
          updated_by?: string | null
          votes_abstain?: number | null
          votes_against?: number | null
          votes_for?: number | null
          wording?: string | null
        }
        Update: {
          how?: string
          item_id?: string
          moved_by?: string | null
          passing?: string
          poll_id?: string | null
          result?: string | null
          seconded_by?: string | null
          updated_at?: string
          updated_by?: string | null
          votes_abstain?: number | null
          votes_against?: number | null
          votes_for?: number | null
          wording?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meeting_motions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "meeting_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_motions_moved_by_fkey"
            columns: ["moved_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_motions_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_motions_seconded_by_fkey"
            columns: ["seconded_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_motions_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decline_reason: string | null
          event_id: string
          id: string
          item_id: string | null
          kind: string
          note: string | null
          person_id: string
          status: string
          title: string
        }
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decline_reason?: string | null
          event_id: string
          id?: string
          item_id?: string | null
          kind: string
          note?: string | null
          person_id: string
          status?: string
          title: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decline_reason?: string | null
          event_id?: string
          id?: string
          item_id?: string | null
          kind?: string
          note?: string | null
          person_id?: string
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_requests_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_requests_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "meeting_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_requests_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_sections: {
        Row: {
          event_id: string
          id: string
          is_closed: boolean
          kind: string
          notes: string | null
          position: number
          released_note: string | null
          title: string
        }
        Insert: {
          event_id: string
          id?: string
          is_closed?: boolean
          kind?: string
          notes?: string | null
          position: number
          released_note?: string | null
          title: string
        }
        Update: {
          event_id?: string
          id?: string
          is_closed?: boolean
          kind?: string
          notes?: string | null
          position?: number
          released_note?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_sections_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_template_sections: {
        Row: {
          id: string
          is_closed: boolean
          kind: string
          position: number
          template_id: string
          title: string
        }
        Insert: {
          id?: string
          is_closed?: boolean
          kind?: string
          position: number
          template_id: string
          title: string
        }
        Update: {
          id?: string
          is_closed?: boolean
          kind?: string
          position?: number
          template_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_template_sections_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "meeting_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_templates: {
        Row: {
          archived_at: string | null
          created_at: string
          created_by: string | null
          group_id: string | null
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          group_id?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          created_by?: string | null
          group_id?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_templates_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      membership_returns: {
        Row: {
          group_id: string
          id: string
          person_id: string
          returned_at: string
          returned_by: string | null
        }
        Insert: {
          group_id: string
          id?: string
          person_id: string
          returned_at?: string
          returned_by?: string | null
        }
        Update: {
          group_id?: string
          id?: string
          person_id?: string
          returned_at?: string
          returned_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "membership_returns_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_returns_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_returns_returned_by_fkey"
            columns: ["returned_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      membership_status_history: {
        Row: {
          ended_on: string | null
          group_id: string
          id: string
          membership_id: string
          person_id: string
          started_on: string
          status_id: string | null
        }
        Insert: {
          ended_on?: string | null
          group_id: string
          id?: string
          membership_id: string
          person_id: string
          started_on: string
          status_id?: string | null
        }
        Update: {
          ended_on?: string | null
          group_id?: string
          id?: string
          membership_id?: string
          person_id?: string
          started_on?: string
          status_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "membership_status_history_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_status_history_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "group_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_status_history_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_status_history_status_id_fkey"
            columns: ["status_id"]
            isOneToOne: false
            referencedRelation: "status_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      national_org_templates: {
        Row: {
          chapter_type: string
          default_features: Json
          display_name: string
          id: string
          is_default: boolean | null
          parent_organization_id: string
          term_structure: string | null
        }
        Insert: {
          chapter_type: string
          default_features?: Json
          display_name: string
          id?: string
          is_default?: boolean | null
          parent_organization_id: string
          term_structure?: string | null
        }
        Update: {
          chapter_type?: string
          default_features?: Json
          display_name?: string
          id?: string
          is_default?: boolean | null
          parent_organization_id?: string
          term_structure?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "national_org_templates_national_org_id_fkey"
            columns: ["parent_organization_id"]
            isOneToOne: false
            referencedRelation: "parent_organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          calendar_feed_token: string | null
          created_at: string
          email_digest: boolean
          email_enabled: boolean
          person_id: string
          updated_at: string
        }
        Insert: {
          calendar_feed_token?: string | null
          created_at?: string
          email_digest?: boolean
          email_enabled?: boolean
          person_id: string
          updated_at?: string
        }
        Update: {
          calendar_feed_token?: string | null
          created_at?: string
          email_digest?: boolean
          email_enabled?: boolean
          person_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: true
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          emailed_at: string | null
          group_id: string
          group_key: string | null
          href: string | null
          id: string
          person_id: string
          read_at: string | null
          title: string
          type: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          emailed_at?: string | null
          group_id: string
          group_key?: string | null
          href?: string | null
          id?: string
          person_id: string
          read_at?: string | null
          title: string
          type: string
        }
        Update: {
          body?: string | null
          created_at?: string
          emailed_at?: string | null
          group_id?: string
          group_key?: string | null
          href?: string | null
          id?: string
          person_id?: string
          read_at?: string | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      office_transition_notes: {
        Row: {
          body: string
          created_at: string
          group_id: string
          id: string
          position_id: string
          term_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          body: string
          created_at?: string
          group_id: string
          id?: string
          position_id: string
          term_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          group_id?: string
          id?: string
          position_id?: string
          term_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "office_transition_notes_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "office_transition_notes_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "office_transition_notes_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "office_transition_notes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      org_relationship_types: {
        Row: {
          default_permissions: Json
          description: string | null
          id: string
          name: string
          slug: string
        }
        Insert: {
          default_permissions?: Json
          description?: string | null
          id?: string
          name: string
          slug: string
        }
        Update: {
          default_permissions?: Json
          description?: string | null
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      organization_admins: {
        Row: {
          granted_at: string | null
          granted_by: string | null
          id: string
          organization_id: string
          person_id: string
        }
        Insert: {
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          organization_id: string
          person_id: string
        }
        Update: {
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          organization_id?: string
          person_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_admins_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_admins_org_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_admins_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          code: string
          created_at: string | null
          features: Json | null
          id: string
          legal_name: string | null
          logo_url: string | null
          name: string
          org_type: string
          parent_organization_id: string | null
          settings: Json | null
          slug: string
          terminology: Json | null
          university_id: string | null
        }
        Insert: {
          code: string
          created_at?: string | null
          features?: Json | null
          id?: string
          legal_name?: string | null
          logo_url?: string | null
          name: string
          org_type: string
          parent_organization_id?: string | null
          settings?: Json | null
          slug: string
          terminology?: Json | null
          university_id?: string | null
        }
        Update: {
          code?: string
          created_at?: string | null
          features?: Json | null
          id?: string
          legal_name?: string | null
          logo_url?: string | null
          name?: string
          org_type?: string
          parent_organization_id?: string | null
          settings?: Json | null
          slug?: string
          terminology?: Json | null
          university_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organizations_university_id_fkey"
            columns: ["university_id"]
            isOneToOne: false
            referencedRelation: "universities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orgs_parent_organization_id_fkey"
            columns: ["parent_organization_id"]
            isOneToOne: false
            referencedRelation: "parent_organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      parent_organizations: {
        Row: {
          abbreviation: string | null
          approved_by: string | null
          founded_year: number | null
          id: string
          logo_url: string | null
          name: string
          org_type: string
          primary_color: string | null
          secondary_color: string | null
          settings: Json
          slug: string
          status: string | null
          submitted_by: string | null
          website: string | null
        }
        Insert: {
          abbreviation?: string | null
          approved_by?: string | null
          founded_year?: number | null
          id?: string
          logo_url?: string | null
          name: string
          org_type: string
          primary_color?: string | null
          secondary_color?: string | null
          settings?: Json
          slug: string
          status?: string | null
          submitted_by?: string | null
          website?: string | null
        }
        Update: {
          abbreviation?: string | null
          approved_by?: string | null
          founded_year?: number | null
          id?: string
          logo_url?: string | null
          name?: string
          org_type?: string
          primary_color?: string | null
          secondary_color?: string | null
          settings?: Json
          slug?: string
          status?: string | null
          submitted_by?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "national_organizations_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "national_organizations_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      person_activities: {
        Row: {
          created_at: string
          ended_on: string | null
          id: string
          organization: string
          person_id: string
          role: string | null
          started_on: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          ended_on?: string | null
          id?: string
          organization: string
          person_id: string
          role?: string | null
          started_on: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ended_on?: string | null
          id?: string
          organization?: string
          person_id?: string
          role?: string | null
          started_on?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "person_activities_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      person_addresses: {
        Row: {
          city: string | null
          country: string | null
          created_at: string
          ended_on: string | null
          id: string
          kind: string
          person_id: string
          starts_on: string | null
          state: string | null
          street_address: string | null
          street_address_2: string | null
          updated_at: string
          zip_code: string | null
        }
        Insert: {
          city?: string | null
          country?: string | null
          created_at?: string
          ended_on?: string | null
          id?: string
          kind: string
          person_id: string
          starts_on?: string | null
          state?: string | null
          street_address?: string | null
          street_address_2?: string | null
          updated_at?: string
          zip_code?: string | null
        }
        Update: {
          city?: string | null
          country?: string | null
          created_at?: string
          ended_on?: string | null
          id?: string
          kind?: string
          person_id?: string
          starts_on?: string | null
          state?: string | null
          street_address?: string | null
          street_address_2?: string | null
          updated_at?: string
          zip_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "person_addresses_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      person_sensitive_details: {
        Row: {
          city: string | null
          country: string | null
          date_of_birth: string | null
          emergency_contact_person_id: string | null
          emergency_contact_relationship: string | null
          person_id: string
          state: string | null
          street_address: string | null
          updated_at: string
          zip_code: string | null
        }
        Insert: {
          city?: string | null
          country?: string | null
          date_of_birth?: string | null
          emergency_contact_person_id?: string | null
          emergency_contact_relationship?: string | null
          person_id: string
          state?: string | null
          street_address?: string | null
          updated_at?: string
          zip_code?: string | null
        }
        Update: {
          city?: string | null
          country?: string | null
          date_of_birth?: string | null
          emergency_contact_person_id?: string | null
          emergency_contact_relationship?: string | null
          person_id?: string
          state?: string | null
          street_address?: string | null
          updated_at?: string
          zip_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "person_sensitive_details_emergency_contact_person_id_fkey"
            columns: ["emergency_contact_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "person_sensitive_details_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: true
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      persons: {
        Row: {
          auth_user_id: string | null
          bid_date: string | null
          big_id: string | null
          bio: string | null
          created_at: string | null
          expected_grad_year: number | null
          first_name: string | null
          full_name: string
          id: string
          initiation_date: string | null
          last_name: string | null
          major: string | null
          member_number: string | null
          middle_name: string | null
          nickname: string | null
          personal_email: string | null
          personal_email_inactive: boolean
          phone: string | null
          preferred_name: string | null
          primary_email: string | null
          profile_photo: string | null
          quickbooks_customer_id: string | null
          quickbooks_vendor_id: string | null
          school_email: string
          school_email_inactive: boolean
          time_zone: string | null
        }
        Insert: {
          auth_user_id?: string | null
          bid_date?: string | null
          big_id?: string | null
          bio?: string | null
          created_at?: string | null
          expected_grad_year?: number | null
          first_name?: string | null
          full_name: string
          id: string
          initiation_date?: string | null
          last_name?: string | null
          major?: string | null
          member_number?: string | null
          middle_name?: string | null
          nickname?: string | null
          personal_email?: string | null
          personal_email_inactive?: boolean
          phone?: string | null
          preferred_name?: string | null
          primary_email?: string | null
          profile_photo?: string | null
          quickbooks_customer_id?: string | null
          quickbooks_vendor_id?: string | null
          school_email: string
          school_email_inactive?: boolean
          time_zone?: string | null
        }
        Update: {
          auth_user_id?: string | null
          bid_date?: string | null
          big_id?: string | null
          bio?: string | null
          created_at?: string | null
          expected_grad_year?: number | null
          first_name?: string | null
          full_name?: string
          id?: string
          initiation_date?: string | null
          last_name?: string | null
          major?: string | null
          member_number?: string | null
          middle_name?: string | null
          nickname?: string | null
          personal_email?: string | null
          personal_email_inactive?: boolean
          phone?: string | null
          preferred_name?: string | null
          primary_email?: string | null
          profile_photo?: string | null
          quickbooks_customer_id?: string | null
          quickbooks_vendor_id?: string | null
          school_email?: string
          school_email_inactive?: boolean
          time_zone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "persons_big_id_fkey"
            columns: ["big_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_admins: {
        Row: {
          created_at: string | null
          email: string
          id: string
        }
        Insert: {
          created_at?: string | null
          email: string
          id: string
        }
        Update: {
          created_at?: string | null
          email?: string
          id?: string
        }
        Relationships: []
      }
      platform_feedback: {
        Row: {
          admin_notes: string | null
          created_at: string
          group_id: string | null
          id: string
          kind: string
          message: string
          page_path: string | null
          person_id: string
          roles: string[]
          status: string
          status_changed_at: string | null
          status_changed_by: string | null
          user_agent: string | null
        }
        Insert: {
          admin_notes?: string | null
          created_at?: string
          group_id?: string | null
          id?: string
          kind: string
          message: string
          page_path?: string | null
          person_id: string
          roles?: string[]
          status?: string
          status_changed_at?: string | null
          status_changed_by?: string | null
          user_agent?: string | null
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          group_id?: string | null
          id?: string
          kind?: string
          message?: string
          page_path?: string | null
          person_id?: string
          roles?: string[]
          status?: string
          status_changed_at?: string | null
          status_changed_by?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "platform_feedback_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_feedback_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          default_features: Json
          default_governance: Json
          default_terminology: Json
          email_options: Json
          email_templates: Json
          id: boolean
          lapse_enabled: boolean
          lapse_lock_days: number
          lapse_read_only_days: number
          logo_url: string | null
          people_limit_enabled: boolean
          plan_defaults: Json | null
          plan_features_enabled: boolean
          primary_domain: string | null
          product_name: string
          push_enabled: boolean
          support_email: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          default_features?: Json
          default_governance?: Json
          default_terminology?: Json
          email_options?: Json
          email_templates?: Json
          id?: boolean
          lapse_enabled?: boolean
          lapse_lock_days?: number
          lapse_read_only_days?: number
          logo_url?: string | null
          people_limit_enabled?: boolean
          plan_defaults?: Json | null
          plan_features_enabled?: boolean
          primary_domain?: string | null
          product_name?: string
          push_enabled?: boolean
          support_email?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          default_features?: Json
          default_governance?: Json
          default_terminology?: Json
          email_options?: Json
          email_templates?: Json
          id?: boolean
          lapse_enabled?: boolean
          lapse_lock_days?: number
          lapse_read_only_days?: number
          logo_url?: string | null
          people_limit_enabled?: boolean
          plan_defaults?: Json | null
          plan_features_enabled?: boolean
          primary_domain?: string | null
          product_name?: string
          push_enabled?: boolean
          support_email?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      poll_options: {
        Row: {
          created_at: string
          description: string | null
          id: string
          label: string
          poll_id: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          label: string
          poll_id: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          label?: string
          poll_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "poll_options_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
        ]
      }
      poll_participants: {
        Row: {
          created_at: string
          id: string
          invitation_token: string | null
          person_id: string | null
          poll_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          invitation_token?: string | null
          person_id?: string | null
          poll_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invitation_token?: string | null
          person_id?: string | null
          poll_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "poll_participants_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poll_participants_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
        ]
      }
      polls: {
        Row: {
          allow_abstain: boolean
          allow_proxies: boolean
          closes_at: string | null
          created_at: string
          created_by: string
          description: string | null
          document_id: string | null
          group_id: string
          id: string
          lifecycle: string
          method_settings: Json
          opens_at: string | null
          quorum: number | null
          status: string
          term_id: string | null
          title: string
          updated_at: string
          vote_privacy: string
          voting_method: string
        }
        Insert: {
          allow_abstain?: boolean
          allow_proxies?: boolean
          closes_at?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          document_id?: string | null
          group_id: string
          id?: string
          lifecycle?: string
          method_settings?: Json
          opens_at?: string | null
          quorum?: number | null
          status?: string
          term_id?: string | null
          title: string
          updated_at?: string
          vote_privacy?: string
          voting_method?: string
        }
        Update: {
          allow_abstain?: boolean
          allow_proxies?: boolean
          closes_at?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          document_id?: string | null
          group_id?: string
          id?: string
          lifecycle?: string
          method_settings?: Json
          opens_at?: string | null
          quorum?: number | null
          status?: string
          term_id?: string | null
          title?: string
          updated_at?: string
          vote_privacy?: string
          voting_method?: string
        }
        Relationships: [
          {
            foreignKeyName: "polls_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polls_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polls_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polls_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      position_assignments: {
        Row: {
          assigned_by: string | null
          group_id: string
          id: string
          is_acting: boolean | null
          person_id: string
          position_id: string
          term_end: string | null
          term_id: string
          term_start: string | null
        }
        Insert: {
          assigned_by?: string | null
          group_id: string
          id?: string
          is_acting?: boolean | null
          person_id: string
          position_id: string
          term_end?: string | null
          term_id: string
          term_start?: string | null
        }
        Update: {
          assigned_by?: string | null
          group_id?: string
          id?: string
          is_acting?: boolean | null
          person_id?: string
          position_id?: string
          term_end?: string | null
          term_id?: string
          term_start?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "position_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_assignments_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_assignments_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "position_assignments_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      positions: {
        Row: {
          can_give_awards: boolean
          can_rename: boolean | null
          display_order: number | null
          group_id: string
          has_budget: boolean | null
          has_committee: boolean
          id: string
          is_locked: boolean | null
          is_presiding_officer: boolean | null
          max_holders: number | null
          officer_selection: string | null
          permission_level: string | null
          semester_scope: string[] | null
          slug: string
          system_role_id: string | null
          title: string
          type: string | null
        }
        Insert: {
          can_give_awards?: boolean
          can_rename?: boolean | null
          display_order?: number | null
          group_id: string
          has_budget?: boolean | null
          has_committee?: boolean
          id?: string
          is_locked?: boolean | null
          is_presiding_officer?: boolean | null
          max_holders?: number | null
          officer_selection?: string | null
          permission_level?: string | null
          semester_scope?: string[] | null
          slug: string
          system_role_id?: string | null
          title: string
          type?: string | null
        }
        Update: {
          can_give_awards?: boolean
          can_rename?: boolean | null
          display_order?: number | null
          group_id?: string
          has_budget?: boolean | null
          has_committee?: boolean
          id?: string
          is_locked?: boolean | null
          is_presiding_officer?: boolean | null
          max_holders?: number | null
          officer_selection?: string | null
          permission_level?: string | null
          semester_scope?: string[] | null
          slug?: string
          system_role_id?: string | null
          title?: string
          type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "positions_system_role_id_fkey"
            columns: ["system_role_id"]
            isOneToOne: false
            referencedRelation: "system_position_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_change_requests: {
        Row: {
          created_at: string
          current_value: string | null
          field_name: string
          group_id: string
          id: string
          person_id: string
          reason: string | null
          requested_value: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        Insert: {
          created_at?: string
          current_value?: string | null
          field_name: string
          group_id: string
          id?: string
          person_id: string
          reason?: string | null
          requested_value: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          current_value?: string | null
          field_name?: string
          group_id?: string
          id?: string
          person_id?: string
          reason?: string | null
          requested_value?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_change_requests_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_change_requests_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_change_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      prospect_feedback: {
        Row: {
          author_person_id: string
          body: string
          created_at: string
          id: string
          prospect_id: string
          rating: number | null
        }
        Insert: {
          author_person_id: string
          body: string
          created_at?: string
          id?: string
          prospect_id: string
          rating?: number | null
        }
        Update: {
          author_person_id?: string
          body?: string
          created_at?: string
          id?: string
          prospect_id?: string
          rating?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "prospect_feedback_author_person_id_fkey"
            columns: ["author_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospect_feedback_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      prospects: {
        Row: {
          added_by: string
          converted_person_id: string | null
          created_at: string
          email: string | null
          full_name: string
          group_id: string
          id: string
          is_legacy: boolean
          phone: string | null
          photo_path: string | null
          poll_id: string | null
          school_year: string | null
          status: string
          term_id: string
          updated_at: string
        }
        Insert: {
          added_by: string
          converted_person_id?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          group_id: string
          id?: string
          is_legacy?: boolean
          phone?: string | null
          photo_path?: string | null
          poll_id?: string | null
          school_year?: string | null
          status?: string
          term_id: string
          updated_at?: string
        }
        Update: {
          added_by?: string
          converted_person_id?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          group_id?: string
          id?: string
          is_legacy?: boolean
          phone?: string | null
          photo_path?: string | null
          poll_id?: string | null
          school_year?: string | null
          status?: string
          term_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospects_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospects_converted_person_id_fkey"
            columns: ["converted_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospects_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospects_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prospects_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          person_id: string
          user_agent: string | null
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          person_id: string
          user_agent?: string | null
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          person_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      reimbursement_line_allocations: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          id: string
          line_item_id: string
          reimbursement_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          line_item_id: string
          reimbursement_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          line_item_id?: string
          reimbursement_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reimbursement_line_allocations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reimbursement_line_allocations_line_item_id_fkey"
            columns: ["line_item_id"]
            isOneToOne: false
            referencedRelation: "budget_line_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reimbursement_line_allocations_reimbursement_id_fkey"
            columns: ["reimbursement_id"]
            isOneToOne: false
            referencedRelation: "reimbursements"
            referencedColumns: ["id"]
          },
        ]
      }
      reimbursements: {
        Row: {
          amount: number
          applied_progress_entry_id: string | null
          approved_at: string | null
          approved_by: string | null
          created_at: string
          description: string
          external_ref: string | null
          group_id: string
          id: string
          line_item_id: string | null
          occurred_on: string
          proposal_id: string | null
          receipt_paths: string[] | null
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          return_note: string | null
          status: string
          submitted_by: string
          term_id: string | null
          updated_at: string
        }
        Insert: {
          amount: number
          applied_progress_entry_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          description: string
          external_ref?: string | null
          group_id: string
          id?: string
          line_item_id?: string | null
          occurred_on: string
          proposal_id?: string | null
          receipt_paths?: string[] | null
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          return_note?: string | null
          status?: string
          submitted_by: string
          term_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          applied_progress_entry_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          description?: string
          external_ref?: string | null
          group_id?: string
          id?: string
          line_item_id?: string | null
          occurred_on?: string
          proposal_id?: string | null
          receipt_paths?: string[] | null
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          return_note?: string | null
          status?: string
          submitted_by?: string
          term_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reimbursements_applied_progress_entry_id_fkey"
            columns: ["applied_progress_entry_id"]
            isOneToOne: false
            referencedRelation: "requirement_progress_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reimbursements_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reimbursements_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reimbursements_line_item_id_fkey"
            columns: ["line_item_id"]
            isOneToOne: false
            referencedRelation: "budget_line_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reimbursements_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "budget_proposals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reimbursements_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reimbursements_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reimbursements_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      requirement_assignments: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          note: string | null
          person_id: string
          progress: number
          requirement_id: string
          status: string
          updated_at: string
          verified_by: string | null
          voided_at: string | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          note?: string | null
          person_id: string
          progress?: number
          requirement_id: string
          status?: string
          updated_at?: string
          verified_by?: string | null
          voided_at?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          note?: string | null
          person_id?: string
          progress?: number
          requirement_id?: string
          status?: string
          updated_at?: string
          verified_by?: string | null
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "requirement_assignments_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_assignments_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "requirements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_assignments_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      requirement_change_proposals: {
        Row: {
          approver: string
          changes: Json
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          group_id: string
          id: string
          kind: string
          previous: Json | null
          proposed_by: string
          reason: string
          requirement_id: string
          status: string
          tie_rule: string
          tied: boolean
          vote_rule: string
        }
        Insert: {
          approver: string
          changes?: Json
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          group_id: string
          id?: string
          kind: string
          previous?: Json | null
          proposed_by: string
          reason: string
          requirement_id: string
          status?: string
          tie_rule: string
          tied?: boolean
          vote_rule: string
        }
        Update: {
          approver?: string
          changes?: Json
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          group_id?: string
          id?: string
          kind?: string
          previous?: Json | null
          proposed_by?: string
          reason?: string
          requirement_id?: string
          status?: string
          tie_rule?: string
          tied?: boolean
          vote_rule?: string
        }
        Relationships: [
          {
            foreignKeyName: "requirement_change_proposals_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_change_proposals_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_change_proposals_proposed_by_fkey"
            columns: ["proposed_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_change_proposals_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "requirements"
            referencedColumns: ["id"]
          },
        ]
      }
      requirement_change_votes: {
        Row: {
          person_id: string
          proposal_id: string
          vote: string
          voted_at: string
        }
        Insert: {
          person_id: string
          proposal_id: string
          vote: string
          voted_at?: string
        }
        Update: {
          person_id?: string
          proposal_id?: string
          vote?: string
          voted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "requirement_change_votes_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_change_votes_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "requirement_change_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      requirement_excuse_requests: {
        Row: {
          assignment_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          id: string
          reason: string
          requested_by: string
          status: string
        }
        Insert: {
          assignment_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          reason: string
          requested_by: string
          status?: string
        }
        Update: {
          assignment_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          reason?: string
          requested_by?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "requirement_excuse_requests_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "requirement_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_excuse_requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_excuse_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      requirement_managers: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          position_id: string | null
          requirement_id: string
          subgroup_id: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          position_id?: string | null
          requirement_id: string
          subgroup_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          position_id?: string | null
          requirement_id?: string
          subgroup_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "requirement_managers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_managers_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_managers_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "requirements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_managers_subgroup_id_fkey"
            columns: ["subgroup_id"]
            isOneToOne: false
            referencedRelation: "subgroups"
            referencedColumns: ["id"]
          },
        ]
      }
      requirement_program_managers: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          position_id: string | null
          program_id: string
          subgroup_id: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          position_id?: string | null
          program_id: string
          subgroup_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          position_id?: string | null
          program_id?: string
          subgroup_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "requirement_program_managers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_program_managers_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_program_managers_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "requirement_programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_program_managers_subgroup_id_fkey"
            columns: ["subgroup_id"]
            isOneToOne: false
            referencedRelation: "subgroups"
            referencedColumns: ["id"]
          },
        ]
      }
      requirement_programs: {
        Row: {
          assign_to: string
          audience_position_ids: string[] | null
          audience_role_type_ids: string[] | null
          audience_status_ids: string[] | null
          audience_subgroup_ids: string[] | null
          created_at: string
          created_by: string | null
          description: string | null
          earns_label: string | null
          firmness: string
          group_id: string
          id: string
          is_active: boolean
          name: string
          term_id: string
          updated_at: string
        }
        Insert: {
          assign_to?: string
          audience_position_ids?: string[] | null
          audience_role_type_ids?: string[] | null
          audience_status_ids?: string[] | null
          audience_subgroup_ids?: string[] | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          earns_label?: string | null
          firmness?: string
          group_id: string
          id?: string
          is_active?: boolean
          name: string
          term_id: string
          updated_at?: string
        }
        Update: {
          assign_to?: string
          audience_position_ids?: string[] | null
          audience_role_type_ids?: string[] | null
          audience_status_ids?: string[] | null
          audience_subgroup_ids?: string[] | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          earns_label?: string | null
          firmness?: string
          group_id?: string
          id?: string
          is_active?: boolean
          name?: string
          term_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "requirement_programs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_programs_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_programs_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      requirement_progress_entries: {
        Row: {
          amount: number
          approved_by: string | null
          assignment_id: string
          created_at: string
          id: string
          logged_by: string
          note: string | null
          occurred_on: string
          with_person_id: string | null
        }
        Insert: {
          amount: number
          approved_by?: string | null
          assignment_id: string
          created_at?: string
          id?: string
          logged_by: string
          note?: string | null
          occurred_on?: string
          with_person_id?: string | null
        }
        Update: {
          amount?: number
          approved_by?: string | null
          assignment_id?: string
          created_at?: string
          id?: string
          logged_by?: string
          note?: string | null
          occurred_on?: string
          with_person_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "requirement_progress_entries_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_progress_entries_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "requirement_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_progress_entries_logged_by_fkey"
            columns: ["logged_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_progress_entries_with_person_id_fkey"
            columns: ["with_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
        ]
      }
      requirement_review_cases: {
        Row: {
          closed_at: string | null
          group_id: string
          id: string
          opened_at: string
          person_id: string
          status: string
          term_id: string
          waiting_until: string | null
        }
        Insert: {
          closed_at?: string | null
          group_id: string
          id?: string
          opened_at?: string
          person_id: string
          status?: string
          term_id: string
          waiting_until?: string | null
        }
        Update: {
          closed_at?: string | null
          group_id?: string
          id?: string
          opened_at?: string
          person_id?: string
          status?: string
          term_id?: string
          waiting_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "requirement_review_cases_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_review_cases_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_review_cases_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      requirement_review_decisions: {
        Row: {
          case_id: string
          decided_at: string
          decided_by: string
          decision: string
          follow_up_requirement_id: string | null
          id: string
          new_due_at: string | null
          note: string
          previous_status_id: string | null
          status_id: string | null
        }
        Insert: {
          case_id: string
          decided_at?: string
          decided_by: string
          decision: string
          follow_up_requirement_id?: string | null
          id?: string
          new_due_at?: string | null
          note: string
          previous_status_id?: string | null
          status_id?: string | null
        }
        Update: {
          case_id?: string
          decided_at?: string
          decided_by?: string
          decision?: string
          follow_up_requirement_id?: string | null
          id?: string
          new_due_at?: string | null
          note?: string
          previous_status_id?: string | null
          status_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "requirement_review_decisions_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "requirement_review_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_review_decisions_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_review_decisions_follow_up_requirement_id_fkey"
            columns: ["follow_up_requirement_id"]
            isOneToOne: false
            referencedRelation: "requirements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_review_decisions_previous_status_id_fkey"
            columns: ["previous_status_id"]
            isOneToOne: false
            referencedRelation: "status_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_review_decisions_status_id_fkey"
            columns: ["status_id"]
            isOneToOne: false
            referencedRelation: "status_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      requirement_review_items: {
        Row: {
          assignment_id: string
          case_id: string
          id: string
          is_follow_up: boolean
          referred_at: string
        }
        Insert: {
          assignment_id: string
          case_id: string
          id?: string
          is_follow_up?: boolean
          referred_at?: string
        }
        Update: {
          assignment_id?: string
          case_id?: string
          id?: string
          is_follow_up?: boolean
          referred_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "requirement_review_items_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: true
            referencedRelation: "requirement_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirement_review_items_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "requirement_review_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      requirements: {
        Row: {
          amount_cents: number | null
          assign_to: string
          audience_position_ids: string[] | null
          audience_role_type_ids: string[] | null
          audience_status_ids: string[] | null
          audience_subgroup_ids: string[] | null
          count_each_person_once: boolean
          created_at: string
          created_by: string
          description: string | null
          due_at: string | null
          entry_confirmation: string
          group_id: string
          id: string
          is_active: boolean
          kind: string
          late_reason: string | null
          occurs_at: string | null
          program_id: string | null
          published_at: string | null
          published_by: string | null
          quota_target: number | null
          quota_unit: string | null
          rate_category_id: string | null
          requires_verification: boolean
          review_case_id: string | null
          stage: string
          term_id: string
          title: string
          updated_at: string
        }
        Insert: {
          amount_cents?: number | null
          assign_to?: string
          audience_position_ids?: string[] | null
          audience_role_type_ids?: string[] | null
          audience_status_ids?: string[] | null
          audience_subgroup_ids?: string[] | null
          count_each_person_once?: boolean
          created_at?: string
          created_by: string
          description?: string | null
          due_at?: string | null
          entry_confirmation?: string
          group_id: string
          id?: string
          is_active?: boolean
          kind: string
          late_reason?: string | null
          occurs_at?: string | null
          program_id?: string | null
          published_at?: string | null
          published_by?: string | null
          quota_target?: number | null
          quota_unit?: string | null
          rate_category_id?: string | null
          requires_verification?: boolean
          review_case_id?: string | null
          stage?: string
          term_id: string
          title: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number | null
          assign_to?: string
          audience_position_ids?: string[] | null
          audience_role_type_ids?: string[] | null
          audience_status_ids?: string[] | null
          audience_subgroup_ids?: string[] | null
          count_each_person_once?: boolean
          created_at?: string
          created_by?: string
          description?: string | null
          due_at?: string | null
          entry_confirmation?: string
          group_id?: string
          id?: string
          is_active?: boolean
          kind?: string
          late_reason?: string | null
          occurs_at?: string | null
          program_id?: string | null
          published_at?: string | null
          published_by?: string | null
          quota_target?: number | null
          quota_unit?: string | null
          rate_category_id?: string | null
          requires_verification?: boolean
          review_case_id?: string | null
          stage?: string
          term_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "requirements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirements_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirements_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "requirement_programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirements_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirements_rate_category_id_fkey"
            columns: ["rate_category_id"]
            isOneToOne: false
            referencedRelation: "event_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirements_review_case_id_fkey"
            columns: ["review_case_id"]
            isOneToOne: false
            referencedRelation: "requirement_review_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requirements_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      role_types: {
        Row: {
          access_level: string
          can_attend_events: boolean | null
          can_hold_office: boolean | null
          can_speak_at_meetings: boolean | null
          can_submit_expenses: boolean | null
          can_view_documents: boolean | null
          can_view_financials: boolean | null
          can_view_minutes: boolean | null
          can_view_roster: boolean | null
          can_vote: boolean | null
          color: string | null
          description: string | null
          display_order: number | null
          group_id: string
          id: string
          is_default: boolean | null
          name: string
          slug: string
        }
        Insert: {
          access_level: string
          can_attend_events?: boolean | null
          can_hold_office?: boolean | null
          can_speak_at_meetings?: boolean | null
          can_submit_expenses?: boolean | null
          can_view_documents?: boolean | null
          can_view_financials?: boolean | null
          can_view_minutes?: boolean | null
          can_view_roster?: boolean | null
          can_vote?: boolean | null
          color?: string | null
          description?: string | null
          display_order?: number | null
          group_id: string
          id?: string
          is_default?: boolean | null
          name: string
          slug: string
        }
        Update: {
          access_level?: string
          can_attend_events?: boolean | null
          can_hold_office?: boolean | null
          can_speak_at_meetings?: boolean | null
          can_submit_expenses?: boolean | null
          can_view_documents?: boolean | null
          can_view_financials?: boolean | null
          can_view_minutes?: boolean | null
          can_view_roster?: boolean | null
          can_vote?: boolean | null
          color?: string | null
          description?: string | null
          display_order?: number | null
          group_id?: string
          id?: string
          is_default?: boolean | null
          name?: string
          slug?: string
        }
        Relationships: []
      }
      room_assignments: {
        Row: {
          ends_on: string | null
          id: string
          member_id: string
          notes: string | null
          room_id: string
          starts_on: string
          term_id: string
        }
        Insert: {
          ends_on?: string | null
          id?: string
          member_id: string
          notes?: string | null
          room_id: string
          starts_on: string
          term_id: string
        }
        Update: {
          ends_on?: string | null
          id?: string
          member_id?: string
          notes?: string | null
          room_id?: string
          starts_on?: string
          term_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "room_assignments_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_assignments_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "room_assignments_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          beds: number | null
          book_shelves: number | null
          capacity: number | null
          closets: number | null
          description: string | null
          desk_chairs: number | null
          desks: number | null
          display_order: number | null
          dressers: number | null
          facility_id: string
          floor: string | null
          floor_plan_code: string | null
          floor_plan_use: string | null
          id: string
          ideal_capacity: number | null
          is_active: boolean | null
          loft_kits: number | null
          mattresses: number | null
          name: string
          nickname: string | null
          room_number: string | null
          sofas: number | null
          square_footage: number | null
          type: string | null
        }
        Insert: {
          beds?: number | null
          book_shelves?: number | null
          capacity?: number | null
          closets?: number | null
          description?: string | null
          desk_chairs?: number | null
          desks?: number | null
          display_order?: number | null
          dressers?: number | null
          facility_id: string
          floor?: string | null
          floor_plan_code?: string | null
          floor_plan_use?: string | null
          id?: string
          ideal_capacity?: number | null
          is_active?: boolean | null
          loft_kits?: number | null
          mattresses?: number | null
          name: string
          nickname?: string | null
          room_number?: string | null
          sofas?: number | null
          square_footage?: number | null
          type?: string | null
        }
        Update: {
          beds?: number | null
          book_shelves?: number | null
          capacity?: number | null
          closets?: number | null
          description?: string | null
          desk_chairs?: number | null
          desks?: number | null
          display_order?: number | null
          dressers?: number | null
          facility_id?: string
          floor?: string | null
          floor_plan_code?: string | null
          floor_plan_use?: string | null
          id?: string
          ideal_capacity?: number | null
          is_active?: boolean | null
          loft_kits?: number | null
          mattresses?: number | null
          name?: string
          nickname?: string | null
          room_number?: string | null
          sofas?: number | null
          square_footage?: number | null
          type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rooms_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
        ]
      }
      status_definitions: {
        Row: {
          color: string | null
          description: string | null
          display_order: number | null
          group_id: string | null
          id: string
          is_base: boolean | null
          name: string
          override_access_level: string | null
          override_can_attend_events: boolean | null
          override_can_hold_office: boolean | null
          override_can_speak_at_meetings: boolean | null
          override_can_submit_expenses: boolean | null
          override_can_view_documents: boolean | null
          override_can_view_financials: boolean | null
          override_can_view_minutes: boolean | null
          override_can_view_roster: boolean | null
          override_can_vote: boolean | null
          slug: string
        }
        Insert: {
          color?: string | null
          description?: string | null
          display_order?: number | null
          group_id?: string | null
          id?: string
          is_base?: boolean | null
          name: string
          override_access_level?: string | null
          override_can_attend_events?: boolean | null
          override_can_hold_office?: boolean | null
          override_can_speak_at_meetings?: boolean | null
          override_can_submit_expenses?: boolean | null
          override_can_view_documents?: boolean | null
          override_can_view_financials?: boolean | null
          override_can_view_minutes?: boolean | null
          override_can_view_roster?: boolean | null
          override_can_vote?: boolean | null
          slug: string
        }
        Update: {
          color?: string | null
          description?: string | null
          display_order?: number | null
          group_id?: string | null
          id?: string
          is_base?: boolean | null
          name?: string
          override_access_level?: string | null
          override_can_attend_events?: boolean | null
          override_can_hold_office?: boolean | null
          override_can_speak_at_meetings?: boolean | null
          override_can_submit_expenses?: boolean | null
          override_can_view_documents?: boolean | null
          override_can_view_financials?: boolean | null
          override_can_view_minutes?: boolean | null
          override_can_view_roster?: boolean | null
          override_can_vote?: boolean | null
          slug?: string
        }
        Relationships: []
      }
      subgroup_members: {
        Row: {
          appointed_by: string | null
          id: string
          is_voting: boolean
          join_type: string | null
          joined_at: string | null
          left_at: string | null
          person_id: string
          role: string | null
          subgroup_id: string
        }
        Insert: {
          appointed_by?: string | null
          id?: string
          is_voting?: boolean
          join_type?: string | null
          joined_at?: string | null
          left_at?: string | null
          person_id: string
          role?: string | null
          subgroup_id: string
        }
        Update: {
          appointed_by?: string | null
          id?: string
          is_voting?: boolean
          join_type?: string | null
          joined_at?: string | null
          left_at?: string | null
          person_id?: string
          role?: string | null
          subgroup_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subgroup_members_appointed_by_fkey"
            columns: ["appointed_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subgroup_members_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subgroup_members_subgroup_id_fkey"
            columns: ["subgroup_id"]
            isOneToOne: false
            referencedRelation: "subgroups"
            referencedColumns: ["id"]
          },
        ]
      }
      subgroup_positions: {
        Row: {
          added_by: string | null
          created_at: string
          position_id: string
          subgroup_id: string
        }
        Insert: {
          added_by?: string | null
          created_at?: string
          position_id: string
          subgroup_id: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          position_id?: string
          subgroup_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subgroup_positions_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subgroup_positions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subgroup_positions_subgroup_id_fkey"
            columns: ["subgroup_id"]
            isOneToOne: false
            referencedRelation: "subgroups"
            referencedColumns: ["id"]
          },
        ]
      }
      subgroups: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          can_rename: boolean | null
          group_id: string
          head_position_id: string | null
          id: string
          is_locked: boolean | null
          is_private: boolean | null
          membership_type: string | null
          name: string
          office_position_id: string | null
          slug: string
          subgroup_type: string | null
        }
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          can_rename?: boolean | null
          group_id: string
          head_position_id?: string | null
          id?: string
          is_locked?: boolean | null
          is_private?: boolean | null
          membership_type?: string | null
          name: string
          office_position_id?: string | null
          slug: string
          subgroup_type?: string | null
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          can_rename?: boolean | null
          group_id?: string
          head_position_id?: string | null
          id?: string
          is_locked?: boolean | null
          is_private?: boolean | null
          membership_type?: string | null
          name?: string
          office_position_id?: string | null
          slug?: string
          subgroup_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subgroups_archived_by_fkey"
            columns: ["archived_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subgroups_head_position_id_fkey"
            columns: ["head_position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subgroups_office_position_id_fkey"
            columns: ["office_position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_payments: {
        Row: {
          amount_cents: number
          created_at: string
          description: string | null
          group_id: string
          id: string
          member_count: number | null
          paid_on: string
          period_end: string | null
          period_start: string | null
        }
        Insert: {
          amount_cents: number
          created_at?: string
          description?: string | null
          group_id: string
          id?: string
          member_count?: number | null
          paid_on: string
          period_end?: string | null
          period_start?: string | null
        }
        Update: {
          amount_cents?: number
          created_at?: string
          description?: string | null
          group_id?: string
          id?: string
          member_count?: number | null
          paid_on?: string
          period_end?: string | null
          period_start?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscription_payments_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_people_approvals: {
        Row: {
          approved_at: string
          approved_by: string | null
          billing_period: string
          block_cents: number
          block_size: number
          blocks_from: number
          blocks_to: number
          group_id: string
          id: string
          part_charge_cents: number | null
        }
        Insert: {
          approved_at?: string
          approved_by?: string | null
          billing_period: string
          block_cents: number
          block_size: number
          blocks_from: number
          blocks_to: number
          group_id: string
          id?: string
          part_charge_cents?: number | null
        }
        Update: {
          approved_at?: string
          approved_by?: string | null
          billing_period?: string
          block_cents?: number
          block_size?: number
          blocks_from?: number
          blocks_to?: number
          group_id?: string
          id?: string
          part_charge_cents?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "subscription_people_approvals_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_people_approvals_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          applies_to: string
          created_at: string
          description: string | null
          extra_block_cents: number | null
          extra_block_size: number | null
          features: string[]
          flat_price_cents: number | null
          id: string
          included_people: number | null
          is_active: boolean
          minimum_cents: number | null
          name: string
          people_counted: string
          price_per_member_cents: number | null
          sort_order: number
          updated_at: string
          yearly_months: number
        }
        Insert: {
          applies_to: string
          created_at?: string
          description?: string | null
          extra_block_cents?: number | null
          extra_block_size?: number | null
          features?: string[]
          flat_price_cents?: number | null
          id?: string
          included_people?: number | null
          is_active?: boolean
          minimum_cents?: number | null
          name: string
          people_counted?: string
          price_per_member_cents?: number | null
          sort_order?: number
          updated_at?: string
          yearly_months?: number
        }
        Update: {
          applies_to?: string
          created_at?: string
          description?: string | null
          extra_block_cents?: number | null
          extra_block_size?: number | null
          features?: string[]
          flat_price_cents?: number | null
          id?: string
          included_people?: number | null
          is_active?: boolean
          minimum_cents?: number | null
          name?: string
          people_counted?: string
          price_per_member_cents?: number | null
          sort_order?: number
          updated_at?: string
          yearly_months?: number
        }
        Relationships: []
      }
      system_position_roles: {
        Row: {
          default_name: string
          description: string | null
          display_order: number
          id: string
          is_core: boolean
          is_house_manager: boolean | null
          is_presiding_officer: boolean | null
          is_required: boolean | null
          is_rush_chair: boolean | null
          is_secretary: boolean | null
          is_treasurer: boolean | null
          is_vice_president: boolean | null
          requires_feature: string | null
          slug: string
        }
        Insert: {
          default_name: string
          description?: string | null
          display_order?: number
          id?: string
          is_core?: boolean
          is_house_manager?: boolean | null
          is_presiding_officer?: boolean | null
          is_required?: boolean | null
          is_rush_chair?: boolean | null
          is_secretary?: boolean | null
          is_treasurer?: boolean | null
          is_vice_president?: boolean | null
          requires_feature?: string | null
          slug: string
        }
        Update: {
          default_name?: string
          description?: string | null
          display_order?: number
          id?: string
          is_core?: boolean
          is_house_manager?: boolean | null
          is_presiding_officer?: boolean | null
          is_required?: boolean | null
          is_rush_chair?: boolean | null
          is_secretary?: boolean | null
          is_treasurer?: boolean | null
          is_vice_president?: boolean | null
          requires_feature?: string | null
          slug?: string
        }
        Relationships: []
      }
      term_definitions: {
        Row: {
          auto_generate: boolean | null
          end_day: number
          end_month: number
          generate_months_ahead: number | null
          group_id: string
          has_budget: boolean | null
          has_elections: boolean | null
          has_rollover: boolean | null
          has_rush: boolean | null
          id: string
          is_active: boolean | null
          name: string
          officer_selection: string | null
          ordinal: number
          slug: string
          start_day: number
          start_month: number
        }
        Insert: {
          auto_generate?: boolean | null
          end_day: number
          end_month: number
          generate_months_ahead?: number | null
          group_id: string
          has_budget?: boolean | null
          has_elections?: boolean | null
          has_rollover?: boolean | null
          has_rush?: boolean | null
          id?: string
          is_active?: boolean | null
          name: string
          officer_selection?: string | null
          ordinal: number
          slug: string
          start_day: number
          start_month: number
        }
        Update: {
          auto_generate?: boolean | null
          end_day?: number
          end_month?: number
          generate_months_ahead?: number | null
          group_id?: string
          has_budget?: boolean | null
          has_elections?: boolean | null
          has_rollover?: boolean | null
          has_rush?: boolean | null
          id?: string
          is_active?: boolean | null
          name?: string
          officer_selection?: string | null
          ordinal?: number
          slug?: string
          start_day?: number
          start_month?: number
        }
        Relationships: []
      }
      terms: {
        Row: {
          definition_id: string
          ends_on: string
          group_id: string
          has_budget: boolean
          has_elections: boolean
          has_rollover: boolean
          has_rush: boolean
          id: string
          name: string
          officer_selection: string
          starts_on: string
          status: string | null
          year: number
        }
        Insert: {
          definition_id: string
          ends_on: string
          group_id: string
          has_budget: boolean
          has_elections: boolean
          has_rollover: boolean
          has_rush: boolean
          id?: string
          name: string
          officer_selection: string
          starts_on: string
          status?: string | null
          year: number
        }
        Update: {
          definition_id?: string
          ends_on?: string
          group_id?: string
          has_budget?: boolean
          has_elections?: boolean
          has_rollover?: boolean
          has_rush?: boolean
          id?: string
          name?: string
          officer_selection?: string
          starts_on?: string
          status?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "terms_definition_id_fkey"
            columns: ["definition_id"]
            isOneToOne: false
            referencedRelation: "term_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      universities: {
        Row: {
          abbreviation: string | null
          city: string | null
          country: string
          created_at: string
          email_domain: string | null
          greek_life_office_email: string | null
          id: string
          name: string
          state: string | null
          updated_at: string
          website: string | null
        }
        Insert: {
          abbreviation?: string | null
          city?: string | null
          country?: string
          created_at?: string
          email_domain?: string | null
          greek_life_office_email?: string | null
          id?: string
          name: string
          state?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          abbreviation?: string | null
          city?: string | null
          country?: string
          created_at?: string
          email_domain?: string | null
          greek_life_office_email?: string | null
          id?: string
          name?: string
          state?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      votes: {
        Row: {
          cast_by_person_id: string | null
          created_at: string
          id: string
          person_id: string
          poll_id: string
          vote_data: Json
        }
        Insert: {
          cast_by_person_id?: string | null
          created_at?: string
          id?: string
          person_id: string
          poll_id: string
          vote_data: Json
        }
        Update: {
          cast_by_person_id?: string | null
          created_at?: string
          id?: string
          person_id?: string
          poll_id?: string
          vote_data?: Json
        }
        Relationships: [
          {
            foreignKeyName: "votes_cast_by_person_id_fkey"
            columns: ["cast_by_person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "votes_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "persons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "votes_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_chore_turn: {
        Args: {
          p_chore_id: string
          p_closes_at: string
          p_due_at: string
          p_opens_at: string
          p_person_ids: string[]
        }
        Returns: string
      }
      add_minutes_correction: {
        Args: { p_body: string; p_event_id: string }
        Returns: undefined
      }
      add_past_officer: {
        Args: {
          p_group_id: string
          p_person_id: string
          p_position_id: string
          p_term_id: string
        }
        Returns: string
      }
      add_past_term: {
        Args: { p_definition_id: string; p_group_id: string; p_year: number }
        Returns: string
      }
      agenda_request_hours: { Args: { p_group_id: string }; Returns: number }
      agenda_requests_close_at: {
        Args: { p_event_id: string }
        Returns: string
      }
      agenda_requests_open: { Args: { p_event_id: string }; Returns: boolean }
      answer_chore_swap: {
        Args: { p_accept: boolean; p_swap_id: string }
        Returns: string
      }
      apply_requirement_change: {
        Args: { p_proposal_id: string }
        Returns: undefined
      }
      approve_extra_people: {
        Args: { p_blocks_to: number; p_group_id: string }
        Returns: undefined
      }
      approve_minutes: {
        Args: {
          p_at_event_id: string
          p_corrections?: string
          p_event_id: string
        }
        Returns: undefined
      }
      archive_meeting_template: {
        Args: { p_archived: boolean; p_template_id: string }
        Returns: undefined
      }
      assert_approving_meeting: {
        Args: { p_at_event_id: string }
        Returns: undefined
      }
      assert_minutes_writer: {
        Args: { p_event_id: string }
        Returns: undefined
      }
      attendance_rate_counts: {
        Args: { p_person_id: string; p_requirement_id: string }
        Returns: {
          attended: number
          counted: number
          excused: number
          percent: number
        }[]
      }
      attendance_rate_events: {
        Args: { p_person_id: string; p_requirement_id: string }
        Returns: {
          event_id: string
          starts_at: string
          status: string
          title: string
        }[]
      }
      board_vote_outcome: {
        Args: {
          p_abstain: number
          p_n: number
          p_no: number
          p_rule: string
          p_yes: number
        }
        Returns: string
      }
      can_admin_view_person: { Args: { p_person_id: string }; Returns: boolean }
      can_assign_minutes: { Args: { p_event_id: string }; Returns: boolean }
      can_edit_agenda: { Args: { p_event_id: string }; Returns: boolean }
      can_edit_group_history: { Args: { p_group_id: string }; Returns: boolean }
      can_read_closed_sections: {
        Args: { p_event_id: string }
        Returns: boolean
      }
      can_read_comments: {
        Args: { p_resource_id: string; p_resource_type: string }
        Returns: boolean
      }
      can_read_minutes: { Args: { p_event_id: string }; Returns: boolean }
      can_read_transition_notes: {
        Args: { p_position_id: string }
        Returns: boolean
      }
      can_run_event: { Args: { p_event_id: string }; Returns: boolean }
      can_view_term_report: { Args: { p_group_id: string }; Returns: boolean }
      can_write_comments: {
        Args: { p_resource_id: string; p_resource_type: string }
        Returns: boolean
      }
      can_write_minutes: { Args: { p_event_id: string }; Returns: boolean }
      can_write_transition_note: {
        Args: { p_position_id: string; p_term_id: string }
        Returns: boolean
      }
      cancel_chore_swap: { Args: { p_swap_id: string }; Returns: undefined }
      cancel_motion_vote: { Args: { p_item_id: string }; Returns: undefined }
      cast_motion_vote: {
        Args: { p_choice: string; p_item_id: string }
        Returns: undefined
      }
      check_chore: { Args: { p_turn_id: string }; Returns: undefined }
      check_in_to_event: {
        Args: { p_code: string; p_event_id: string }
        Returns: undefined
      }
      check_minutes_audience: {
        Args: {
          p_audience: string
          p_group_id: string
          p_status_ids: string[]
          p_subgroup_id: string
        }
        Returns: undefined
      }
      check_pickup: { Args: { p_pickup_id: string }; Returns: undefined }
      chore_fill_core: { Args: { p_group_id: string }; Returns: number }
      chore_photo_can_add: { Args: { p_path: string }; Returns: boolean }
      chore_photo_can_see: { Args: { p_path: string }; Returns: boolean }
      chore_photo_is_fresh: { Args: { p_path: string }; Returns: boolean }
      chore_replan: { Args: { p_chore_id: string }; Returns: undefined }
      chore_settle_core: { Args: { p_group_id: string }; Returns: number }
      chore_slot_partners: { Args: { p_slot_ids: string[] }; Returns: Json }
      chore_swap_brief: { Args: { p_swap_id: string }; Returns: Json }
      chore_swap_carry_out: { Args: { p_swap_id: string }; Returns: undefined }
      chore_swap_options: { Args: { p_turn_id: string }; Returns: Json }
      chore_swaps_open: { Args: { p_group_id: string }; Returns: Json }
      chore_tally: {
        Args: { p_group_id: string; p_term_id: string }
        Returns: Json
      }
      chore_term_for: {
        Args: { p_at: string; p_group_id: string }
        Returns: string
      }
      chore_turn_swappable: {
        Args: { t: Database["public"]["Tables"]["chore_turns"]["Row"] }
        Returns: boolean
      }
      chore_zone: { Args: { p_group_id: string }; Returns: string }
      chores_i_manage: { Args: { p_group_id: string }; Returns: boolean }
      chores_up_for_grabs: { Args: { p_group_id: string }; Returns: Json }
      claim_chore: {
        Args: { p_group_id: string; p_turn_id: string }
        Returns: string
      }
      close_motion_vote: { Args: { p_item_id: string }; Returns: undefined }
      confirm_progress_entry: {
        Args: { p_confirm: boolean; p_entry_id: string }
        Returns: Json
      }
      core_role_applies: {
        Args: { p_group_id: string; p_role_id: string }
        Returns: boolean
      }
      current_lottery_turn: { Args: { p_lottery_id: string }; Returns: string }
      decide_agenda_request: {
        Args: {
          p_accept: boolean
          p_reason?: string
          p_request_id: string
          p_section_id?: string
        }
        Returns: Json
      }
      decide_chore_swap: {
        Args: { p_approve: boolean; p_swap_id: string }
        Returns: undefined
      }
      decide_join_request: {
        Args: { p_action: string; p_person_id?: string; p_request_id: string }
        Returns: string
      }
      decide_requirement_change: {
        Args: { p_approve: boolean; p_note?: string; p_proposal_id: string }
        Returns: string
      }
      decide_review_case: {
        Args: {
          p_case_id: string
          p_decision: string
          p_due_at?: string
          p_follow_up_amount_cents?: number
          p_follow_up_kind?: string
          p_follow_up_title?: string
          p_note: string
          p_status_id?: string
        }
        Returns: Json
      }
      delete_push_subscription: {
        Args: { p_endpoint: string }
        Returns: boolean
      }
      end_all_sessions: { Args: { p_user_id: string }; Returns: number }
      end_meeting: { Args: { p_event_id: string }; Returns: undefined }
      end_my_other_sessions: { Args: never; Returns: number }
      end_my_session: { Args: { p_session_id: string }; Returns: boolean }
      ensure_executive_board: { Args: { p_group_id: string }; Returns: string }
      event_checkin_open: {
        Args: { p_ends_at: string; p_starts_at: string }
        Returns: boolean
      }
      excuse_chore: {
        Args: { p_reason: string; p_turn_id: string }
        Returns: undefined
      }
      extra_people_quote: {
        Args: { p_blocks_to: number; p_group_id: string }
        Returns: Json
      }
      fill_chore_turns: { Args: { p_group_id: string }; Returns: number }
      generate_organization_code: {
        Args: {
          p_org_id: string
          p_org_name: string
          p_parent_organization_id: string
          p_university_id: string
        }
        Returns: string
      }
      get_agenda_event_ids: { Args: { p_group_id: string }; Returns: string[] }
      get_agenda_requests: { Args: { p_event_id: string }; Returns: Json }
      get_agenda_vote_options: { Args: { p_event_id: string }; Returns: Json }
      get_attendance_rate_detail: {
        Args: { p_assignment_id: string }
        Returns: Json
      }
      get_attendance_rate_summary: {
        Args: { p_requirement_id: string }
        Returns: Json
      }
      get_calendar_feed: { Args: { p_token: string }; Returns: Json }
      get_entries_awaiting_my_confirmation: {
        Args: { p_group_id: string }
        Returns: Json
      }
      get_entry_partner_options: {
        Args: { p_assignment_id: string }
        Returns: Json
      }
      get_event_roster: { Args: { p_event_id: string }; Returns: Json }
      get_group_subscription: { Args: { p_group_id: string }; Returns: Json }
      get_join_link_info: { Args: { p_token: string }; Returns: Json }
      get_meeting_agenda: { Args: { p_event_id: string }; Returns: Json }
      get_meeting_arrivals: { Args: { p_event_id: string }; Returns: Json }
      get_meeting_minutes: { Args: { p_event_id: string }; Returns: Json }
      get_meeting_motions: { Args: { p_event_id: string }; Returns: Json }
      get_member_login_states: {
        Args: { p_group_id: string }
        Returns: {
          invite_emailed_at: string
          invite_expires_at: string
          person_id: string
          state: string
        }[]
      }
      get_minutes_approval: { Args: { p_event_id: string }; Returns: Json }
      get_minutes_deadline: { Args: { p_event_id: string }; Returns: Json }
      get_minutes_waiting: { Args: { p_event_id: string }; Returns: Json }
      get_my_admin_group_ids: { Args: never; Returns: string[] }
      get_my_award_group_ids: { Args: never; Returns: string[] }
      get_my_board_vote_group_ids: { Args: never; Returns: string[] }
      get_my_chaired_requirement_ids: { Args: never; Returns: string[] }
      get_my_event_access: { Args: { p_group_id: string }; Returns: Json }
      get_my_excusable_assignment_ids: { Args: never; Returns: string[] }
      get_my_group_ids: { Args: never; Returns: string[] }
      get_my_managed_subgroup_ids: { Args: never; Returns: string[] }
      get_my_module_admin_group_ids: {
        Args: { p_module: string }
        Returns: string[]
      }
      get_my_office_eligible_group_ids: { Args: never; Returns: string[] }
      get_my_officer_group_ids: { Args: never; Returns: string[] }
      get_my_org_ids: { Args: never; Returns: string[] }
      get_my_organization_ids: { Args: never; Returns: string[] }
      get_my_overseen_group_ids: {
        Args: { p_permission?: string }
        Returns: string[]
      }
      get_my_overseen_person_ids: { Args: never; Returns: string[] }
      get_my_person_id: { Args: never; Returns: string }
      get_my_position_ids: { Args: never; Returns: string[] }
      get_my_presiding_group_ids: { Args: never; Returns: string[] }
      get_my_review_cases: { Args: { p_group_id: string }; Returns: Json }
      get_my_review_group_ids: { Args: never; Returns: string[] }
      get_my_run_assignment_ids: { Args: never; Returns: string[] }
      get_my_run_event_category_ids: { Args: never; Returns: string[] }
      get_my_run_requirement_ids: { Args: never; Returns: string[] }
      get_my_sessions: {
        Args: never
        Returns: {
          created_at: string
          id: string
          is_current: boolean
          last_used_at: string
          user_agent: string
        }[]
      }
      get_my_subgroup_ids: { Args: never; Returns: string[] }
      get_my_transition_offices: {
        Args: { p_group_id: string }
        Returns: {
          position_id: string
          title: string
          writable_term_id: string
          writable_term_name: string
        }[]
      }
      get_my_visible_change_proposal_ids: { Args: never; Returns: string[] }
      get_my_waiting_items: { Args: { p_group_id: string }; Returns: Json }
      get_platform_feedback: { Args: never; Returns: Json }
      get_requirement_chair_person_ids: {
        Args: { p_requirement_id: string }
        Returns: string[]
      }
      get_requirement_change_context: {
        Args: { p_group_id: string }
        Returns: Json
      }
      get_requirement_change_proposals: {
        Args: { p_group_id: string; p_term_id: string }
        Returns: Json
      }
      get_requirement_runner_person_ids: {
        Args: { p_requirement_id: string }
        Returns: string[]
      }
      get_review_cases: { Args: { p_group_id: string }; Returns: Json }
      get_review_committee_person_ids: {
        Args: { p_except?: string; p_group_id: string }
        Returns: string[]
      }
      get_term_report: {
        Args: { p_group_id: string; p_term_id: string }
        Returns: Json
      }
      give_back_chore: { Args: { p_pickup_id: string }; Returns: undefined }
      group_general_choice: {
        Args: {
          p_allowed: string[]
          p_default: string
          p_group_id: string
          p_key: string
        }
        Returns: string
      }
      group_kind_for: {
        Args: { p_group_type: string; p_organization_id: string }
        Returns: {
          created_at: string
          description: string | null
          features: string[] | null
          id: string
          is_active: boolean
          name: string
          parent_organization_id: string
          plan_id: string | null
          relationship_type_id: string
          slug: string
          sort_order: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "group_kinds"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      group_lapse: { Args: { p_group_id: string }; Returns: Json }
      group_plan_features: { Args: { p_group_id: string }; Returns: string[] }
      group_today: { Args: { p_group_id: string }; Returns: string }
      is_document_signing_party: {
        Args: { p_document_id: string }
        Returns: boolean
      }
      is_in_the_room: {
        Args: { p_event_id: string; p_person_id: string }
        Returns: boolean
      }
      is_person_in_group: {
        Args: { p_group_id: string; p_person_id: string }
        Returns: boolean
      }
      is_platform_admin: { Args: never; Returns: boolean }
      is_relationship_superuser: {
        Args: { p_child_group_id: string }
        Returns: boolean
      }
      issue_member_invite: {
        Args: { p_email?: string; p_group_id: string; p_person_id: string }
        Returns: string
      }
      issue_recovery_link: {
        Args: { p_email: string; p_group_id: string; p_person_id: string }
        Returns: string
      }
      late_counts_as_present: { Args: { p_group_id: string }; Returns: boolean }
      list_group_subscriptions: { Args: never; Returns: Json }
      lottery_turn_open: { Args: { p_entrant_id: string }; Returns: boolean }
      make_core_position: {
        Args: { p_group_id: string; p_role_id: string }
        Returns: string
      }
      make_event_category_presets: {
        Args: { p_group_id: string }
        Returns: undefined
      }
      make_meeting_sections: { Args: { p_event_id: string }; Returns: boolean }
      mark_chore_done: {
        Args: { p_note: string; p_photo_path: string; p_turn_id: string }
        Returns: string
      }
      mark_chore_missed: { Args: { p_turn_id: string }; Returns: undefined }
      mark_pickup_done: {
        Args: { p_note: string; p_photo_path: string; p_pickup_id: string }
        Returns: string
      }
      minutes_due_at: { Args: { p_event_id: string }; Returns: string }
      minutes_note_taker_ids: {
        Args: { p_event_id: string }
        Returns: string[]
      }
      minutes_publish_days: { Args: { p_group_id: string }; Returns: number }
      minutes_reader_ids: { Args: { p_event_id: string }; Returns: string[] }
      motion_for_writing: {
        Args: { p_item_id: string }
        Returns: Record<string, unknown>
      }
      motion_passes: {
        Args: { p_against: number; p_for: number; p_passing: string }
        Returns: boolean
      }
      name_initials: { Args: { p_name: string }; Returns: string }
      open_motion_vote: {
        Args: { p_item_id: string; p_passing: string; p_secret: boolean }
        Returns: string
      }
      people_limit_refusal: {
        Args: {
          p_group_id: string
          p_person_id: string
          p_role_type_id: string
          p_status_id: string
        }
        Returns: string
      }
      person_login_state: { Args: { p_person_id: string }; Returns: string }
      platform_set_member_status: {
        Args: { p_group_id: string; p_person_id: string; p_status_id: string }
        Returns: undefined
      }
      position_holder_ids: {
        Args: { p_position_id: string }
        Returns: string[]
      }
      presiding_officer_ids: { Args: { p_group_id: string }; Returns: string[] }
      propose_requirement_change: {
        Args: { p_changes: Json; p_reason: string; p_requirement_id: string }
        Returns: string
      }
      provision_advisory_group: {
        Args: {
          p_active: boolean
          p_admin_email: string
          p_admin_name: string
          p_group_name: string
          p_group_slug: string
          p_group_type: string
          p_organization_id: string
          p_relationship_slug: string
        }
        Returns: Json
      }
      provision_chapter: {
        Args: {
          p_admin_email: string
          p_admin_name: string
          p_group_name: string
          p_group_slug: string
          p_org_name: string
          p_org_slug: string
          p_parent_org_id: string
          p_term_ends: string
          p_term_name: string
          p_term_starts: string
          p_university_id: string
        }
        Returns: Json
      }
      provision_group_of_kind: {
        Args: {
          p_active: boolean
          p_admin_email: string
          p_admin_name: string
          p_group_name: string
          p_group_slug: string
          p_kind_id: string
          p_organization_id: string
        }
        Returns: Json
      }
      publish_minutes: { Args: { p_event_id: string }; Returns: undefined }
      recount_attendance_rate: {
        Args: { p_person_id?: string; p_requirement_id: string }
        Returns: undefined
      }
      recount_requirement_assignment: {
        Args: { p_assignment_id: string }
        Returns: undefined
      }
      refer_overdue_requirements: {
        Args: { p_group_id?: string }
        Returns: {
          case_id: string
          group_id: string
          person_id: string
          reopened: boolean
        }[]
      }
      refresh_attendance_rates: {
        Args: { p_group_id: string }
        Returns: undefined
      }
      refuse_pickup: {
        Args: { p_pickup_id: string; p_reason: string }
        Returns: undefined
      }
      remove_chore_turn: { Args: { p_turn_id: string }; Returns: undefined }
      remove_past_officer: {
        Args: { p_assignment_id: string }
        Returns: boolean
      }
      request_agenda_time: {
        Args: {
          p_event_id: string
          p_kind: string
          p_note?: string
          p_title: string
        }
        Returns: string
      }
      request_chore_swap: {
        Args: { p_my_turn_id: string; p_note: string; p_their_turn_id: string }
        Returns: string
      }
      requirement_audience_person_ids: {
        Args: { p_requirement_id: string }
        Returns: string[]
      }
      requirement_change_affected_person_ids: {
        Args: { p_proposal_id: string }
        Returns: string[]
      }
      requirement_change_decider_person_ids: {
        Args: { p_proposal_id: string }
        Returns: string[]
      }
      requirement_change_notice: {
        Args: { p_group_id: string }
        Returns: string
      }
      requirement_effective_managers: {
        Args: never
        Returns: {
          position_id: string
          requirement_id: string
          subgroup_id: string
        }[]
      }
      requirement_fix_window: { Args: { p_group_id: string }; Returns: string }
      review_case_json: { Args: { p_case_id: string }; Returns: Json }
      review_committee_subgroup: {
        Args: { p_group_id: string }
        Returns: string
      }
      review_grace: { Args: { p_group_id: string }; Returns: string }
      review_item_unfinished: {
        Args: { p_assignment_id: string }
        Returns: boolean
      }
      run_chore_timer: {
        Args: { p_daily: boolean }
        Returns: {
          chore_name: string
          closes_at: string
          due_at: string
          group_id: string
          kind: string
          opens_at: string
          person_id: string
          turn_id: string
        }[]
      }
      run_minutes_reminders: {
        Args: never
        Returns: {
          event_id: string
          group_id: string
          kind: string
          person_id: string
          title: string
        }[]
      }
      save_chore: {
        Args: {
          p_checklist: string[]
          p_chore_id: string
          p_group_id: string
          p_is_active: boolean
          p_name: string
          p_needs_check: boolean
          p_penalty_cents: number
          p_penalty_tenths: number
          p_requires_photo: boolean
          p_reward_cents: number
          p_reward_tenths: number
        }
        Returns: string
      }
      save_chore_schedule: {
        Args: {
          p_chore_id: string
          p_close_hours: number
          p_due_time: string
          p_follows_pickup: boolean
          p_people_per_turn: number
          p_repeat_days: number[]
          p_rotate: boolean
          p_rotation: string[]
          p_window_start: string
        }
        Returns: undefined
      }
      save_chore_settings: {
        Args: {
          p_claim_minutes: number
          p_consequence: string
          p_group_id: string
          p_open_missed: boolean
          p_pickup_days: number[]
          p_swap_mode: string
        }
        Returns: undefined
      }
      save_meeting_agenda: {
        Args: { p_event_id: string; p_sections: Json }
        Returns: undefined
      }
      save_meeting_template: {
        Args: {
          p_group_id: string
          p_name: string
          p_sections: Json
          p_template_id: string
        }
        Returns: string
      }
      save_minutes: {
        Args: { p_event_id: string; p_sections: Json }
        Returns: undefined
      }
      save_motion: {
        Args: { p_item_id: string; p_motion: Json }
        Returns: undefined
      }
      save_person_address: {
        Args: {
          p_city: string
          p_country: string
          p_kind: string
          p_moved: boolean
          p_person_id: string
          p_state: string
          p_street_address: string
          p_street_address_2: string
          p_today: string
          p_zip_code: string
        }
        Returns: string
      }
      save_push_subscription: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_p256dh: string
          p_user_agent?: string
        }
        Returns: string
      }
      seed_group_kinds_plan: {
        Args: { p_relationship_slug: string }
        Returns: string
      }
      send_chore_back: {
        Args: { p_fix_by: string; p_reason: string; p_turn_id: string }
        Returns: undefined
      }
      set_attendance_time: {
        Args: {
          p_event_id: string
          p_on: boolean
          p_person_id: string
          p_what: string
        }
        Returns: undefined
      }
      set_billing_contact: {
        Args: { p_email: string; p_group_id: string; p_name: string }
        Returns: undefined
      }
      set_core_office: {
        Args: {
          p_group_id: string
          p_position_id?: string
          p_role_slug: string
        }
        Returns: string
      }
      set_event_attendance: {
        Args: {
          p_event_id: string
          p_note?: string
          p_person_ids: string[]
          p_status: string
        }
        Returns: number
      }
      set_group_subscription: {
        Args: {
          p_billing_period: string
          p_group_id: string
          p_plan_id: string
          p_renews_on: string
          p_status: string
          p_trial_ends_on: string
        }
        Returns: undefined
      }
      set_join_link: {
        Args: { p_action: string; p_group_id: string }
        Returns: Json
      }
      set_meeting_times: {
        Args: {
          p_adjourned_at: string
          p_called_to_order_at: string
          p_event_id: string
        }
        Returns: undefined
      }
      set_minutes_taker: {
        Args: { p_event_id: string; p_person_id: string }
        Returns: undefined
      }
      set_reimbursement_allocations: {
        Args: { p_allocations: Json; p_reimbursement_id: string }
        Returns: undefined
      }
      set_roll_call_taken: {
        Args: { p_event_id: string; p_taken: boolean }
        Returns: undefined
      }
      settle_chore_turns: { Args: { p_group_id: string }; Returns: number }
      start_event_checkin: { Args: { p_event_id: string }; Returns: string }
      start_meeting: { Args: { p_event_id: string }; Returns: undefined }
      start_meeting_agenda: { Args: { p_event_id: string }; Returns: undefined }
      stop_event_checkin: { Args: { p_event_id: string }; Returns: undefined }
      subgroup_current_members: {
        Args: { p_subgroup_id: string }
        Returns: {
          is_voting: boolean
          person_id: string
          via_position: boolean
        }[]
      }
      submit_feedback: {
        Args: {
          p_group_id?: string
          p_kind: string
          p_message: string
          p_page_path?: string
          p_user_agent?: string
        }
        Returns: string
      }
      submit_join_request: {
        Args: { p: Json; p_token: string }
        Returns: string
      }
      subscription_member_count: {
        Args: { p_group_id: string }
        Returns: number
      }
      subscription_people_count: {
        Args: { p_group_id: string }
        Returns: number
      }
      subscription_people_mode: {
        Args: { p_group_id: string }
        Returns: string
      }
      subscription_people_words: {
        Args: { p_group_id: string }
        Returns: string
      }
      subscription_person_counted: {
        Args: {
          p_group_id: string
          p_person_id: string
          p_skip_assignment: string
          p_skip_membership: string
        }
        Returns: boolean
      }
      sync_requirement_assignments: {
        Args: { p_group_id: string; p_person_id?: string }
        Returns: number
      }
      unapprove_minutes: {
        Args: { p_at_event_id: string; p_event_id: string }
        Returns: undefined
      }
      undo_chore_done: { Args: { p_turn_id: string }; Returns: undefined }
      unpublish_minutes: { Args: { p_event_id: string }; Returns: undefined }
      update_feedback: {
        Args: { p_id: string; p_notes: string; p_status: string }
        Returns: undefined
      }
      void_stale_chore_swaps: {
        Args: { p_group_id: string }
        Returns: undefined
      }
      vote_requirement_change: {
        Args: { p_proposal_id: string; p_vote: string }
        Returns: string
      }
      withdraw_agenda_request: {
        Args: { p_request_id: string }
        Returns: undefined
      }
      withdraw_requirement_change: {
        Args: { p_proposal_id: string }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const

