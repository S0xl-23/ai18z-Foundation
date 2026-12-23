export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      agent_forks: {
        Row: {
          agent_id: string
          community_agent_id: string | null
          created_at: string
          id: string
          source_creator: string
          source_name: string
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          community_agent_id?: string | null
          created_at?: string
          id?: string
          source_creator: string
          source_name: string
          user_id: string
          version: string
        }
        Update: {
          agent_id?: string
          community_agent_id?: string | null
          created_at?: string
          id?: string
          source_creator?: string
          source_name?: string
          user_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_forks_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: true
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_forks_community_agent_id_fkey"
            columns: ["community_agent_id"]
            isOneToOne: false
            referencedRelation: "community_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_likes: {
        Row: {
          community_agent_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          community_agent_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          community_agent_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_likes_community_agent_id_fkey"
            columns: ["community_agent_id"]
            isOneToOne: false
            referencedRelation: "community_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_tiers: {
        Row: {
          advanced: boolean
          daily_messages: number
          deep_thinking: boolean
          label: string
          max_instructions: number
          max_knowledge: number
          price_credits: number
          rank: number
          tier: string
        }
        ComputedFields: never
        Insert: {
          advanced?: boolean
          daily_messages: number
          deep_thinking?: boolean
          label: string
          max_instructions: number
          max_knowledge: number
          price_credits: number
          rank: number
          tier: string
        }
        Update: {
          advanced?: boolean
          daily_messages?: number
          deep_thinking?: boolean
          label?: string
          max_instructions?: number
          max_knowledge?: number
          price_credits?: number
          rank?: number
          tier?: string
        }
        Relationships: []
      }
      agent_versions: {
        Row: {
          changes: string[]
          community_agent_id: string
          config: NonNullable<Json>
          created_at: string
          id: string
          notes: string
          version: string
        }
        ComputedFields: never
        Insert: {
          changes?: string[]
          community_agent_id: string
          config: NonNullable<Json>
          created_at?: string
          id?: string
          notes?: string
          version: string
        }
        Update: {
          changes?: string[]
          community_agent_id?: string
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          notes?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_versions_community_agent_id_fkey"
            columns: ["community_agent_id"]
            isOneToOne: false
            referencedRelation: "community_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      agents: {
        Row: {
          created_at: string
          deep_thinking: boolean
          focus: string
          greeting: string
          id: string
          instructions: string
          knowledge: string
          name: string
          off_topic_reply: string
          reply_language: string
          response_length: string
          share_id: string | null
          starters: string[]
          tier: string
          tone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deep_thinking?: boolean
          focus?: string
          greeting?: string
          id?: string
          instructions?: string
          knowledge?: string
          name: string
          off_topic_reply?: string
          reply_language?: string
          response_length?: string
          share_id?: string | null
          starters?: string[]
          tier?: string
          tone?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          deep_thinking?: boolean
          focus?: string
          greeting?: string
          id?: string
          instructions?: string
          knowledge?: string
          name?: string
          off_topic_reply?: string
          reply_language?: string
          response_length?: string
          share_id?: string | null
          starters?: string[]
          tier?: string
          tone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agents_tier_fkey"
            columns: ["tier"]
            isOneToOne: false
            referencedRelation: "agent_tiers"
            referencedColumns: ["tier"]
          },
        ]
      }
      chat_messages: {
        Row: {
          client_id: string | null
          created_at: string
          id: string
          parts: NonNullable<Json>
          role: string
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          id?: string
          parts?: NonNullable<Json>
          role: string
          thread_id: string
          user_id?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          id?: string
          parts?: NonNullable<Json>
          role?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "chat_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_threads: {
        Row: {
          agent_id: string | null
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          agent_id?: string | null
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_threads_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      community_agents: {
        Row: {
          agent_id: string | null
          category: string
          description: string
          forks_count: number
          icon: string
          id: string
          likes_count: number
          name: string
          owner_id: string
          published_at: string
          tags: string[]
          updated_at: string
          version: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          category: string
          description: string
          forks_count?: number
          icon?: string
          id?: string
          likes_count?: number
          name: string
          owner_id: string
          published_at?: string
          tags?: string[]
          updated_at?: string
          version: string
          visibility?: string
        }
        Update: {
          agent_id?: string | null
          category?: string
          description?: string
          forks_count?: number
          icon?: string
          id?: string
          likes_count?: number
          name?: string
          owner_id?: string
          published_at?: string
          tags?: string[]
          updated_at?: string
          version?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_agents_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      community_preview_usage: {
        Row: {
          community_agent_id: string
          day: string
          messages: number
          visitor: string
        }
        ComputedFields: never
        Insert: {
          community_agent_id: string
          day?: string
          messages?: number
          visitor: string
        }
        Update: {
          community_agent_id?: string
          day?: string
          messages?: number
          visitor?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_preview_usage_community_agent_id_fkey"
            columns: ["community_agent_id"]
            isOneToOne: false
            referencedRelation: "community_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_profiles: {
        Row: {
          bio: string
          created_at: string
          updated_at: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          bio?: string
          created_at?: string
          updated_at?: string
          user_id?: string
          username: string
        }
        Update: {
          bio?: string
          created_at?: string
          updated_at?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      credit_spends: {
        Row: {
          agent_id: string | null
          created_at: string
          credits: number
          detail: string
          id: string
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          created_at?: string
          credits: number
          detail?: string
          id?: string
          kind: string
          user_id: string
        }
        Update: {
          agent_id?: string | null
          created_at?: string
          credits?: number
          detail?: string
          id?: string
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      demo_usage: {
        Row: {
          day: string
          questions: number
          visitor: string
        }
        ComputedFields: never
        Insert: {
          day?: string
          questions?: number
          visitor: string
        }
        Update: {
          day?: string
          questions?: number
          visitor?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      shared_agent_daily_stats: {
        Row: {
          agent_id: string
          day: string
          messages: number
          visitors: number
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          day?: string
          messages?: number
          visitors?: number
        }
        Update: {
          agent_id?: string
          day?: string
          messages?: number
          visitors?: number
        }
        Relationships: [
          {
            foreignKeyName: "shared_agent_daily_stats_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      shared_agent_usage: {
        Row: {
          agent_id: string
          day: string
          messages: number
          visitor: string
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          day?: string
          messages?: number
          visitor: string
        }
        Update: {
          agent_id?: string
          day?: string
          messages?: number
          visitor?: string
        }
        Relationships: [
          {
            foreignKeyName: "shared_agent_usage_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      token_burns: {
        Row: {
          created_at: string
          credits: number
          signature: string
          tokens: number
          user_id: string
          wallet: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits: number
          signature: string
          tokens: number
          user_id: string
          wallet: string
        }
        Update: {
          created_at?: string
          credits?: number
          signature?: string
          tokens?: number
          user_id?: string
          wallet?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      agent_activity: {
        Args: Record<PropertyKey, never>
        Returns: {
          agent_id: string
          chat_messages: number
          link_messages_total: number
          link_messages_week: number
          link_visitors_total: number
          link_visitors_week: number
        }[]
      }
      agent_limit: { Args: { _user: string }; Returns: number }
      burn_totals: {
        Args: Record<PropertyKey, never>
        Returns: {
          burns: number
          credits: number
          tokens: number
        }[]
      }
      buy_agent_slots: { Args: Record<PropertyKey, never>; Returns: string }
      claim_community_preview: {
        Args: {
          _agent: string
          _per_agent: number
          _per_visitor: number
          _visitor: string
        }
        Returns: string
      }
      claim_demo_question: {
        Args: { _per_day: number; _per_visitor: number; _visitor: string }
        Returns: string
      }
      claim_shared_agent_message: {
        Args: {
          _agent: string
          _per_agent: number
          _per_visitor: number
          _visitor: string
        }
        Returns: string
      }
      community_agent: { Args: { _id: string }; Returns: Json }
      community_list: {
        Args: {
          _category?: string
          _creator?: string
          _limit?: number
          _offset?: number
          _q?: string
          _sort?: string
        }
        Returns: {
          category: string
          creator: string
          description: string
          forks: number
          icon: string
          id: string
          liked: boolean
          likes: number
          name: string
          published_at: string
          tags: string[]
          updated_at: string
          version: string
        }[]
      }
      creator_profile: { Args: { _username: string }; Returns: Json }
      credit_balance: { Args: { _user: string }; Returns: number }
      credit_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          agent_limit: number
          earned: number
          slot_pack_agents: number
          slot_pack_credits: number
          spent: number
        }[]
      }
      fork_community_agent: { Args: { _id: string }; Returns: Json }
      publish_agent: {
        Args: {
          _agent: string
          _category: string
          _description: string
          _icon: string
          _name: string
          _notes: string
          _share_knowledge: boolean
          _tags: string[]
          _version: string
          _visibility: string
        }
        Returns: string
      }
      recent_burns: {
        Args: { _wallet?: string }
        Returns: {
          created_at: string
          credits: number
          signature: string
          tokens: number
          wallet: string
        }[]
      }
      record_shared_agent_visit: {
        Args: { _agent: string; _visitor: string }
        Returns: undefined
      }
      search_chat_threads: { Args: { q: string }; Returns: string[] }
      set_agent_like: {
        Args: { _id: string; _liked: boolean }
        Returns: number
      }
      upgrade_agent_tier: {
        Args: { _agent: string; _tier: string }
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
