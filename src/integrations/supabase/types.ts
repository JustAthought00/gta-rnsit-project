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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      club_chats: {
        Row: { club_id: string }
        Insert: { club_id: string }
        Update: never
        Relationships: []
      }
      activity_chat_messages: {
        Row: { id: string; activity_id: string; club_id: string | null; reviewer_id: string; sender_id: string; body: string; created_at: string }
        Insert: { activity_id: string; body: string }
        Update: never
        Relationships: [{
          foreignKeyName: 'activity_chat_messages_sender_id_fkey'
          columns: ['sender_id']
          isOneToOne: false
          referencedRelation: 'profiles'
          referencedColumns: ['user_id']
        }]
      }
      activity_chat_lifecycle: {
        Row: { activity_id: string; status: string }
        Insert: never
        Update: never
        Relationships: []
      }
      activity_chat_reviews: {
        Row: { activity_id: string; state: string }
        Insert: never
        Update: never
        Relationships: [{
          foreignKeyName: 'activity_chat_reviews_activity_id_fkey'
          columns: ['activity_id']
          isOneToOne: true
          referencedRelation: 'activities'
          referencedColumns: ['id']
        }]
      }
      club_chat_messages: {
        Row: { id: string; club_id: string; sender_id: string; body: string; created_at: string }
        Insert: { club_id: string; body: string }
        Update: never
        Relationships: [{
          foreignKeyName: 'club_chat_messages_sender_id_fkey'
          columns: ['sender_id']
          isOneToOne: false
          referencedRelation: 'profiles'
          referencedColumns: ['user_id']
        }]
      }
      official_clubs: {
        Row: { id: string; name: string; department: string }
        Insert: { id?: string; name: string; department: string }
        Update: { name?: string; department?: string }
        Relationships: []
      }
      club_appointments: {
        Row: { club_id: string; user_id: string; position: string }
        Insert: { club_id: string; user_id: string; position: string }
        Update: { position?: string }
        Relationships: [{
          foreignKeyName: 'club_appointments_club_id_fkey'
          columns: ['club_id']
          isOneToOne: false
          referencedRelation: 'official_clubs'
          referencedColumns: ['id']
        }]
      }
      activities: {
        Row: {
          approval_status: string
          category: string
          created_at: string
          date: string | null
          deadline: string | null
          ends_at: string | null
          description: string | null
          group_name: string | null
          id: string
          max_participants: number | null
          organizer_type: string
          photo_url: string | null
          registration_url: string | null
          resource_links: { label: string; url: string }[]
          approval_club_id: string | null
          requested_club_reviewer_id: string | null
          chat_name: string | null
          chat_club_id: string | null
          requested_reviewer_id: string | null
          requirements: string | null
          time: string | null
          title: string
          updated_at: string
          user_id: string
          venue: string | null
        }
        Insert: {
          approval_status?: string
          category: string
          created_at?: string
          date?: string | null
          deadline?: string | null
          ends_at?: string | null
          description?: string | null
          group_name?: string | null
          id?: string
          max_participants?: number | null
          organizer_type?: string
          photo_url?: string | null
          registration_url?: string | null
          resource_links?: { label: string; url: string }[]
          approval_club_id?: string | null
          requested_club_reviewer_id?: string | null
          chat_name?: string | null
          chat_club_id?: string | null
          requested_reviewer_id?: string | null
          requirements?: string | null
          time?: string | null
          title: string
          updated_at?: string
          user_id: string
          venue?: string | null
        }
        Update: {
          approval_status?: string
          category?: string
          created_at?: string
          date?: string | null
          deadline?: string | null
          ends_at?: string | null
          description?: string | null
          group_name?: string | null
          id?: string
          max_participants?: number | null
          organizer_type?: string
          photo_url?: string | null
          registration_url?: string | null
          resource_links?: { label: string; url: string }[]
          approval_club_id?: string | null
          requested_club_reviewer_id?: string | null
          chat_name?: string | null
          chat_club_id?: string | null
          requested_reviewer_id?: string | null
          requirements?: string | null
          time?: string | null
          title?: string
          updated_at?: string
          user_id?: string
          venue?: string | null
        }
        Relationships: []
      }
      activity_participants: {
        Row: {
          activity_id: string
          id: string
          joined_at: string
          user_id: string
        }
        Insert: {
          activity_id: string
          id?: string
          joined_at?: string
          user_id: string
        }
        Update: {
          activity_id?: string
          id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_participants_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "activities"
            referencedColumns: ["id"]
          },
        ]
      }
      bookmarks: {
        Row: {
          created_at: string
          id: string
          target_id: string
          target_type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          target_id: string
          target_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          target_id?: string
          target_type?: string
          user_id?: string
        }
        Relationships: []
      }
      communities: {
        Row: {
          activity_id: string | null
          created_at: string
          created_by: string
          description: string | null
          id: string
          leader_id: string | null
          name: string
          president_id: string | null
          skill_id: string | null
          vice_president_id: string | null
        }
        Insert: {
          activity_id?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          leader_id?: string | null
          name: string
          president_id?: string | null
          skill_id?: string | null
          vice_president_id?: string | null
        }
        Update: {
          activity_id?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          leader_id?: string | null
          name?: string
          president_id?: string | null
          skill_id?: string | null
          vice_president_id?: string | null
        }
        Relationships: []
      }
      community_members: {
        Row: {
          community_id: string
          id: string
          joined_at: string
          status: string
          user_id: string
        }
        Insert: {
          community_id: string
          id?: string
          joined_at?: string
          status?: string
          user_id: string
        }
        Update: {
          community_id?: string
          id?: string
          joined_at?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      community_messages: {
        Row: {
          community_id: string
          content: string
          created_at: string
          id: string
          sender_id: string
        }
        Insert: {
          community_id: string
          content: string
          created_at?: string
          id?: string
          sender_id: string
        }
        Update: {
          community_id?: string
          content?: string
          created_at?: string
          id?: string
          sender_id?: string
        }
        Relationships: []
      }
      connections: {
        Row: {
          created_at: string
          id: string
          receiver_id: string
          sender_id: string
          status: string
        }
        Insert: {
          created_at?: string
          id?: string
          receiver_id: string
          sender_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          receiver_id?: string
          sender_id?: string
          status?: string
        }
        Relationships: []
      }
      faculty_registry: {
        Row: {
          approved_by: string | null
          created_at: string
          department: string
          designation: string
          email: string
          full_name: string
          is_hod: boolean
          user_id: string | null
        }
        Insert: {
          approved_by?: string | null
          created_at?: string
          department: string
          designation?: string
          email: string
          full_name: string
          is_hod?: boolean
          user_id?: string | null
        }
        Update: {
          approved_by?: string | null
          created_at?: string
          department?: string
          designation?: string
          email?: string
          full_name?: string
          is_hod?: boolean
          user_id?: string | null
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string
          created_at: string
          id: string
          read: boolean | null
          receiver_id: string
          sender_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          read?: boolean | null
          receiver_id: string
          sender_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          read?: boolean | null
          receiver_id?: string
          sender_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          academic_year: string | null
          avatar_url: string | null
          banner_url: string | null
          bio: string | null
          created_at: string
          department: string | null
          email: string
          full_name: string
          github_url: string | null
          id: string
          linkedin_url: string | null
          portfolio_url: string | null
          role: string
          updated_at: string
          user_id: string
        }
        Insert: {
          academic_year?: string | null
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          created_at?: string
          department?: string | null
          email: string
          full_name: string
          github_url?: string | null
          id?: string
          linkedin_url?: string | null
          portfolio_url?: string | null
          role?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          academic_year?: string | null
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          created_at?: string
          department?: string | null
          email?: string
          full_name?: string
          github_url?: string | null
          id?: string
          linkedin_url?: string | null
          portfolio_url?: string | null
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      project_collaborators: {
        Row: {
          created_at: string
          id: string
          inviter_id: string
          project_id: string
          responded_at: string | null
          skill: string | null
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          inviter_id: string
          project_id: string
          responded_at?: string | null
          skill?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          inviter_id?: string
          project_id?: string
          responded_at?: string | null
          skill?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_collaborators_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          created_at: string
          description: string | null
          github_link: string | null
          id: string
          team_members: string | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          github_link?: string | null
          id?: string
          team_members?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          github_link?: string | null
          id?: string
          team_members?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          rating: number
          target_id: string
          target_type: string
          user_id: string
        }
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          rating: number
          target_id: string
          target_type: string
          user_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          rating?: number
          target_id?: string
          target_type?: string
          user_id?: string
        }
        Relationships: []
      }
      skill_requests: {
        Row: {
          created_at: string
          id: string
          message: string | null
          owner_id: string
          requester_id: string
          skill_id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          owner_id: string
          requester_id: string
          skill_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          owner_id?: string
          requester_id?: string
          skill_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "skill_requests_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      skills: {
        Row: {
          availability: string | null
          category: string
          created_at: string
          description: string | null
          experience: string | null
          hourly_rate: string | null
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          availability?: string | null
          category: string
          created_at?: string
          description?: string | null
          experience?: string | null
          hourly_rate?: string | null
          id?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          availability?: string | null
          category?: string
          created_at?: string
          description?: string | null
          experience?: string | null
          hourly_rate?: string | null
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      teachers: {
        Row: {
          cabin_block: string | null
          cabin_floor: string | null
          cabin_room: string | null
          cabin_location: string | null
          created_at: string
          department: string | null
          designation: string | null
          email: string
          experience: string | null
          expertise: string | null
          full_name: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          cabin_block?: string | null
          cabin_floor?: string | null
          cabin_room?: string | null
          cabin_location?: string | null
          created_at?: string
          department?: string | null
          designation?: string | null
          email: string
          experience?: string | null
          expertise?: string | null
          full_name: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cabin_block?: string | null
          cabin_floor?: string | null
          cabin_room?: string | null
          cabin_location?: string | null
          created_at?: string
          department?: string | null
          designation?: string | null
          email?: string
          experience?: string | null
          expertise?: string | null
          full_name?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      verified_faculty: {
        Row: {
          user_id: string
          full_name: string
          email: string
          department: string
          avatar_url: string | null
          designation: string | null
          experience: string | null
          expertise: string | null
          cabin_location: string | null
          cabin_block: string | null
          cabin_floor: string | null
          cabin_room: string | null
          clubs: string[]
        }
        Relationships: []
      }
    }
    Functions: {
      create_official_club: { Args: { p_name: string }; Returns: string }
      set_club_appointment: {
        Args: { p_club: string; p_email: string; p_position: string; p_grant: boolean }
        Returns: undefined
      }
      manage_activity_chat: { Args: { target: string; action: string; reason?: string }; Returns: undefined }
      activity_chat_clubs: { Args: never; Returns: { id: string; name: string; department: string }[] }
      decide_activity_affiliation: { Args: { target: string; approve: boolean }; Returns: undefined }
      confirm_external_registration: { Args: { p_activity: string; p_email: string }; Returns: undefined }
      get_profile_email: {
        Args: { p_user_id: string }
        Returns: string | null
      }
      activate_faculty: {
        Args: { p_email: string; p_user_id: string }
        Returns: undefined
      }
      approve_department_faculty: {
        Args: { p_email: string; p_full_name: string }
        Returns: undefined
      }
      community_member_counts: {
        Args: never
        Returns: {
          community_id: string
          member_count: number
        }[]
      }
      has_membership_request: {
        Args: { p_community_id: string; p_user_id: string }
        Returns: boolean
      }
      is_accepted_member: {
        Args: { p_community_id: string; p_user_id: string }
        Returns: boolean
      }
      match_peers: {
        Args: { match_limit?: number; query_student_id: string }
        Returns: {
          matched_student_id: string
          similarity_score: number
        }[]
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
