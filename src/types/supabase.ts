export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      daily_pages: {
        Row: {
          check1: boolean
          check2: boolean
          check3: boolean
          check4: boolean
          created_at: string
          date: string
          goal_for_day: string
          id: string
          linked_goal_id: string | null
          priorities: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          check1?: boolean
          check2?: boolean
          check3?: boolean
          check4?: boolean
          created_at?: string
          date: string
          goal_for_day?: string
          id?: string
          linked_goal_id?: string | null
          priorities?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          check1?: boolean
          check2?: boolean
          check3?: boolean
          check4?: boolean
          created_at?: string
          date?: string
          goal_for_day?: string
          id?: string
          linked_goal_id?: string | null
          priorities?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_pages_linked_goal_id_user_id_fkey"
            columns: ["linked_goal_id","user_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id","user_id"]
          },
        ]
      }
      daily_schedule: {
        Row: {
          activity: string
          created_at: string
          daily_page_id: string
          id: string
          time_slot: string
          user_id: string
        }
        Insert: {
          activity?: string
          created_at?: string
          daily_page_id: string
          id?: string
          time_slot: string
          user_id: string
        }
        Update: {
          activity?: string
          created_at?: string
          daily_page_id?: string
          id?: string
          time_slot?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_schedule_daily_page_id_user_id_fkey"
            columns: ["daily_page_id","user_id"]
            isOneToOne: false
            referencedRelation: "daily_pages"
            referencedColumns: ["id","user_id"]
          },
        ]
      }
      daily_todos: {
        Row: {
          category: string | null
          created_at: string
          daily_page_id: string
          done: boolean
          estimated_minutes: number | null
          id: string
          scheduled_slot: string | null
          sort_order: number
          text: string
          user_id: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          daily_page_id: string
          done?: boolean
          estimated_minutes?: number | null
          id?: string
          scheduled_slot?: string | null
          sort_order?: number
          text?: string
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string
          daily_page_id?: string
          done?: boolean
          estimated_minutes?: number | null
          id?: string
          scheduled_slot?: string | null
          sort_order?: number
          text?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_todos_daily_page_id_user_id_fkey"
            columns: ["daily_page_id","user_id"]
            isOneToOne: false
            referencedRelation: "daily_pages"
            referencedColumns: ["id","user_id"]
          },
        ]
      }
      goals: {
        Row: {
          action_plan: string
          created_at: string
          goal: string
          id: string
          result_indicator: string
          sort_order: number
          status: number
          todo: string
          updated_at: string
          user_id: string
        }
        Insert: {
          action_plan?: string
          created_at?: string
          goal?: string
          id?: string
          result_indicator?: string
          sort_order?: number
          status?: number
          todo?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          action_plan?: string
          created_at?: string
          goal?: string
          id?: string
          result_indicator?: string
          sort_order?: number
          status?: number
          todo?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      management_items: {
        Row: {
          challenge: string
          created_at: string
          id: string
          reason: string
          solution: string
          sort_order: number
          status: string
          type: string
          updated_at: string
          user_id: string
        }
        Insert: {
          challenge?: string
          created_at?: string
          id?: string
          reason?: string
          solution?: string
          sort_order?: number
          status?: string
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          challenge?: string
          created_at?: string
          id?: string
          reason?: string
          solution?: string
          sort_order?: number
          status?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      monthly_reviews: {
        Row: {
          created_at: string
          hours_goal_planning: number
          hours_implementation: number
          hours_innovation: number
          hours_review: number
          hours_solution: number
          id: string
          month: number
          next_month_goal: string
          notes: Json
          progress_last_month: string
          progress_this_month: string
          results: string
          salary_for_results: number
          time_audit: Json
          updated_at: string
          user_id: string
          year: number
        }
        Insert: {
          created_at?: string
          hours_goal_planning?: number
          hours_implementation?: number
          hours_innovation?: number
          hours_review?: number
          hours_solution?: number
          id?: string
          month: number
          next_month_goal?: string
          notes?: Json
          progress_last_month?: string
          progress_this_month?: string
          results?: string
          salary_for_results?: number
          time_audit?: Json
          updated_at?: string
          user_id: string
          year: number
        }
        Update: {
          created_at?: string
          hours_goal_planning?: number
          hours_implementation?: number
          hours_innovation?: number
          hours_review?: number
          hours_solution?: number
          id?: string
          month?: number
          next_month_goal?: string
          notes?: Json
          progress_last_month?: string
          progress_this_month?: string
          results?: string
          salary_for_results?: number
          time_audit?: Json
          updated_at?: string
          user_id?: string
          year?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          business_name: string
          created_at: string
          daily_checks_labels: Json
          id: string
          is_admin: boolean
          logo_url: string
          name: string
          phone: string
          time_audit_labels: Json
          timezone: string
          updated_at: string
        }
        Insert: {
          business_name?: string
          created_at?: string
          daily_checks_labels?: Json
          id: string
          is_admin?: boolean
          logo_url?: string
          name?: string
          phone?: string
          time_audit_labels?: Json
          timezone?: string
          updated_at?: string
        }
        Update: {
          business_name?: string
          created_at?: string
          daily_checks_labels?: Json
          id?: string
          is_admin?: boolean
          logo_url?: string
          name?: string
          phone?: string
          time_audit_labels?: Json
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      promotion_plan_items: {
        Row: {
          budget: number
          created_at: string
          deadline: string | null
          done: boolean
          id: string
          plan_id: string
          plan_of_action: string
          responsibility: string
          sl_no: number
          user_id: string
        }
        Insert: {
          budget?: number
          created_at?: string
          deadline?: string | null
          done?: boolean
          id?: string
          plan_id: string
          plan_of_action?: string
          responsibility?: string
          sl_no?: number
          user_id: string
        }
        Update: {
          budget?: number
          created_at?: string
          deadline?: string | null
          done?: boolean
          id?: string
          plan_id?: string
          plan_of_action?: string
          responsibility?: string
          sl_no?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "promotion_plan_items_plan_id_user_id_fkey"
            columns: ["plan_id","user_id"]
            isOneToOne: false
            referencedRelation: "promotion_plans"
            referencedColumns: ["id","user_id"]
          },
        ]
      }
      promotion_plans: {
        Row: {
          created_at: string
          id: string
          linked_goal_id: string | null
          objective: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          linked_goal_id?: string | null
          objective?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          linked_goal_id?: string | null
          objective?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "promotion_plans_linked_goal_id_user_id_fkey"
            columns: ["linked_goal_id","user_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id","user_id"]
          },
        ]
      }
      smart_goal_milestones: {
        Row: {
          created_at: string
          date: string | null
          id: string
          measure: number
          note: string
          smart_goal_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          date?: string | null
          id?: string
          measure?: number
          note?: string
          smart_goal_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          date?: string | null
          id?: string
          measure?: number
          note?: string
          smart_goal_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "smart_goal_milestones_smart_goal_id_user_id_fkey"
            columns: ["smart_goal_id","user_id"]
            isOneToOne: false
            referencedRelation: "smart_goals"
            referencedColumns: ["id","user_id"]
          },
        ]
      }
      smart_goal_steps: {
        Row: {
          created_at: string
          description: string
          done: boolean
          finish_date: string | null
          id: string
          smart_goal_id: string
          sort_order: number
          start_date: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string
          done?: boolean
          finish_date?: string | null
          id?: string
          smart_goal_id: string
          sort_order?: number
          start_date?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string
          done?: boolean
          finish_date?: string | null
          id?: string
          smart_goal_id?: string
          sort_order?: number
          start_date?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "smart_goal_steps_smart_goal_id_user_id_fkey"
            columns: ["smart_goal_id","user_id"]
            isOneToOne: false
            referencedRelation: "smart_goals"
            referencedColumns: ["id","user_id"]
          },
        ]
      }
      smart_goals: {
        Row: {
          challenges: string
          completion_date: string | null
          created_at: string
          done: boolean
          goal: string
          id: string
          is_achievable: boolean
          is_measurable: boolean
          is_reason: boolean
          is_specific: boolean
          is_timebound: boolean
          purpose: string
          updated_at: string
          user_id: string
        }
        Insert: {
          challenges?: string
          completion_date?: string | null
          created_at?: string
          done?: boolean
          goal?: string
          id?: string
          is_achievable?: boolean
          is_measurable?: boolean
          is_reason?: boolean
          is_specific?: boolean
          is_timebound?: boolean
          purpose?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          challenges?: string
          completion_date?: string | null
          created_at?: string
          done?: boolean
          goal?: string
          id?: string
          is_achievable?: boolean
          is_measurable?: boolean
          is_reason?: boolean
          is_specific?: boolean
          is_timebound?: boolean
          purpose?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      admin_list_users: {
        Args: never
        Returns: {
          business_name: string
          created_at: string
          id: string
          is_admin: boolean
          last_sign_in_at: string
          name: string
          timezone: string
        }[]
      }
      is_admin: { Args: never; Returns: boolean }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
