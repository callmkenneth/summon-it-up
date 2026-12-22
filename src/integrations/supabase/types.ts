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
      contact_requests: {
        Row: {
          created_at: string
          event_id: string
          id: string
          message: string
          requester_email: string
          requester_name: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          message: string
          requester_email: string
          requester_name: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          message?: string
          requester_email?: string
          requester_name?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      events: {
        Row: {
          created_at: string
          description: string
          end_time: string
          event_date: string
          female_ratio: number | null
          guest_limit: number | null
          hide_location_until_rsvp: boolean | null
          host_email: string | null
          id: string
          image_url: string | null
          location: string
          male_ratio: number | null
          manage_token: string
          rsvp_deadline: string | null
          start_time: string
          status: string | null
          title: string
          unlimited_guests: boolean | null
          updated_at: string
          use_ratio_control: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          end_time: string
          event_date: string
          female_ratio?: number | null
          guest_limit?: number | null
          hide_location_until_rsvp?: boolean | null
          host_email?: string | null
          id?: string
          image_url?: string | null
          location: string
          male_ratio?: number | null
          manage_token?: string
          rsvp_deadline?: string | null
          start_time: string
          status?: string | null
          title: string
          unlimited_guests?: boolean | null
          updated_at?: string
          use_ratio_control?: boolean | null
        }
        Update: {
          created_at?: string
          description?: string
          end_time?: string
          event_date?: string
          female_ratio?: number | null
          guest_limit?: number | null
          hide_location_until_rsvp?: boolean | null
          host_email?: string | null
          id?: string
          image_url?: string | null
          location?: string
          male_ratio?: number | null
          manage_token?: string
          rsvp_deadline?: string | null
          start_time?: string
          status?: string | null
          title?: string
          unlimited_guests?: boolean | null
          updated_at?: string
          use_ratio_control?: boolean | null
        }
        Relationships: []
      }
      rsvps: {
        Row: {
          attendee_email: string
          attendee_name: string
          created_at: string
          event_id: string
          gender: string
          id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          attendee_email: string
          attendee_name: string
          created_at?: string
          event_id: string
          gender: string
          id?: string
          status?: string
        }
        Update: {
          attendee_email?: string
          attendee_name?: string
          created_at?: string
          event_id?: string
          gender?: string
          id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "rsvps_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rsvps_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "public_events"
            referencedColumns: ["id"]
          },
        ]
      }
      waitlist: {
        Row: {
          attendee_email: string | null
          attendee_name: string
          created_at: string
          event_id: string
          gender: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendee_email?: string | null
          attendee_name: string
          created_at?: string
          event_id: string
          gender: string
          id?: string
          updated_at?: string
        }
        Update: {
          attendee_email?: string | null
          attendee_name?: string
          created_at?: string
          event_id?: string
          gender?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waitlist_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "public_events"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      public_events: {
        Row: {
          created_at: string | null
          description: string | null
          end_time: string | null
          event_date: string | null
          female_ratio: number | null
          guest_limit: number | null
          hide_location_until_rsvp: boolean | null
          id: string | null
          image_url: string | null
          location: string | null
          male_ratio: number | null
          rsvp_deadline: string | null
          start_time: string | null
          status: string | null
          title: string | null
          unlimited_guests: boolean | null
          updated_at: string | null
          use_ratio_control: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          end_time?: string | null
          event_date?: string | null
          female_ratio?: number | null
          guest_limit?: number | null
          hide_location_until_rsvp?: boolean | null
          id?: string | null
          image_url?: string | null
          location?: string | null
          male_ratio?: number | null
          rsvp_deadline?: string | null
          start_time?: string | null
          status?: string | null
          title?: string | null
          unlimited_guests?: boolean | null
          updated_at?: string | null
          use_ratio_control?: boolean | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          end_time?: string | null
          event_date?: string | null
          female_ratio?: number | null
          guest_limit?: number | null
          hide_location_until_rsvp?: boolean | null
          id?: string | null
          image_url?: string | null
          location?: string | null
          male_ratio?: number | null
          rsvp_deadline?: string | null
          start_time?: string | null
          status?: string | null
          title?: string | null
          unlimited_guests?: boolean | null
          updated_at?: string | null
          use_ratio_control?: boolean | null
        }
        Relationships: []
      }
    }
    Functions: {
      cancel_managed_event: { Args: { p_token: string }; Returns: undefined }
      create_event: {
        Args: {
          p_description: string
          p_end_time: string
          p_event_date: string
          p_female_ratio?: number
          p_guest_limit?: number
          p_hide_location_until_rsvp?: boolean
          p_host_email?: string
          p_image_url?: string
          p_location: string
          p_male_ratio?: number
          p_rsvp_deadline?: string
          p_start_time: string
          p_title: string
          p_unlimited_guests?: boolean
          p_use_ratio_control?: boolean
        }
        Returns: Json
      }
      create_public_event: {
        Args: {
          p_description: string
          p_end_time: string
          p_event_date: string
          p_female_ratio?: number
          p_guest_limit?: number
          p_hide_location_until_rsvp?: boolean
          p_host_email?: string
          p_image_url?: string
          p_location: string
          p_male_ratio?: number
          p_rsvp_deadline?: string
          p_start_time: string
          p_title: string
          p_unlimited_guests?: boolean
          p_use_ratio_control?: boolean
        }
        Returns: {
          created_at: string
          description: string
          end_time: string
          event_date: string
          female_ratio: number
          guest_limit: number
          hide_location_until_rsvp: boolean
          host_email: string
          id: string
          image_url: string
          location: string
          male_ratio: number
          rsvp_deadline: string
          start_time: string
          status: string
          title: string
          unlimited_guests: boolean
          updated_at: string
          use_ratio_control: boolean
        }[]
      }
      get_event_attendees_safe: {
        Args: { event_uuid: string }
        Returns: {
          attendee_name: string
          created_at: string
          gender: string
          status: string
        }[]
      }
      get_event_rsvp_count: {
        Args: { event_uuid: string }
        Returns: {
          maybe_rsvps: number
          no_rsvps: number
          total_rsvps: number
          yes_rsvps: number
        }[]
      }
      get_event_rsvps_for_host: {
        Args: { event_uuid: string; host_email_param: string }
        Returns: {
          attendee_email: string
          attendee_name: string
          created_at: string
          event_id: string
          gender: string
          id: string
          status: string
        }[]
      }
      get_event_waitlist_for_host: {
        Args: { event_uuid: string; host_email_param: string }
        Returns: {
          attendee_email: string
          attendee_name: string
          created_at: string
          event_id: string
          gender: string
          id: string
          updated_at: string
        }[]
      }
      get_gender_spots_remaining: {
        Args: { event_uuid: string; target_gender: string }
        Returns: number
      }
      get_managed_event: { Args: { p_token: string }; Returns: Json }
      get_public_event: { Args: { p_event: string }; Returns: Json }
      get_public_events: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          description: string
          end_time: string
          event_date: string
          female_ratio: number
          guest_limit: number
          hide_location_until_rsvp: boolean
          id: string
          image_url: string
          location: string
          male_ratio: number
          rsvp_deadline: string
          start_time: string
          status: string
          title: string
          unlimited_guests: boolean
          updated_at: string
          use_ratio_control: boolean
        }[]
      }
      get_public_rsvps: {
        Args: { event_uuid: string }
        Returns: {
          attendee_name: string
          created_at: string
          event_id: string
          gender: string
          id: string
          photo_path: string | null
          status: string
        }[]
      }
      get_public_waitlist: {
        Args: { event_uuid: string }
        Returns: {
          attendee_name: string
          created_at: string
          event_id: string
          gender: string
          id: string
          photo_path: string | null
        }[]
      }
      get_spots_remaining: { Args: { event_uuid: string }; Returns: number }
      remove_guest: {
        Args: { p_guest: string; p_list: string; p_token: string }
        Returns: string
      }
      set_event_cover: {
        Args: { p_image_url: string | null; p_token: string }
        Returns: undefined
      }
      stop_host_messages: { Args: { p_token: string }; Returns: string }
      submit_rsvp: {
        Args: {
          p_device?: string
          p_email?: string
          p_event: string
          p_gender: string
          p_name: string
          p_response: string
        }
        Returns: string
      }
      update_managed_event: {
        Args: {
          p_description: string
          p_end_time: string
          p_event_date: string
          p_guest_limit: number
          p_location: string
          p_rsvp_deadline: string
          p_start_time: string
          p_title: string
          p_token: string
        }
        Returns: undefined
      }
      validate_event_data: {
        Args: {
          p_description: string
          p_end_time: string
          p_event_date: string
          p_location: string
          p_start_time: string
          p_title: string
        }
        Returns: boolean
      }
      validate_text_input: {
        Args: { input_text: string; max_length?: number }
        Returns: boolean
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
