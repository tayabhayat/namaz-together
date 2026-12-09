
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "admin_roles": {
                  Row: {
                    "created_at": string,"role": Database["public"]['Enums']["admin_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"role"?: Database["public"]['Enums']["admin_role"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"role"?: Database["public"]['Enums']["admin_role"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"app_settings": {
                  Row: {
                    "key": string,"registration_mode": Database["public"]['Enums']["registration_mode"],"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"registration_mode"?: Database["public"]['Enums']["registration_mode"],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "key"?: string,"registration_mode"?: Database["public"]['Enums']["registration_mode"],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"memberships": {
                  Row: {
                    "activated_at": string | null,"created_at": string,"invite_id": string | null,"status": Database["public"]['Enums']["membership_status"],"suspended_at": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activated_at"?: string | null,"created_at"?: string,"invite_id"?: string | null,"status"?: Database["public"]['Enums']["membership_status"],"suspended_at"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "activated_at"?: string | null,"created_at"?: string,"invite_id"?: string | null,"status"?: Database["public"]['Enums']["membership_status"],"suspended_at"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "memberships_invite_id_fkey"
      columns: ["invite_id"]
isOneToOne: false
      referencedRelation: "registration_invites"
      referencedColumns: ["id"]
    }
                  ]
                },"prayer_logs": {
                  Row: {
                    "created_at": string,"local_date": string,"prayer": Database["public"]['Enums']["prayer_name"],"status": Database["public"]['Enums']["prayer_status"],"timezone_at_entry": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"local_date": string,"prayer": Database["public"]['Enums']["prayer_name"],"status": Database["public"]['Enums']["prayer_status"],"timezone_at_entry"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"local_date"?: string,"prayer"?: Database["public"]['Enums']["prayer_name"],"status"?: Database["public"]['Enums']["prayer_status"],"timezone_at_entry"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"privacy_settings": {
                  Row: {
                    "directory_visible": boolean,"share_current_streak": boolean,"share_daily_count": boolean,"share_monthly_summary": boolean,"share_prayer_indicators": boolean,"share_weekly_summary": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "directory_visible"?: boolean,"share_current_streak"?: boolean,"share_daily_count"?: boolean,"share_monthly_summary"?: boolean,"share_prayer_indicators"?: boolean,"share_weekly_summary"?: boolean,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "directory_visible"?: boolean,"share_current_streak"?: boolean,"share_daily_count"?: boolean,"share_monthly_summary"?: boolean,"share_prayer_indicators"?: boolean,"share_weekly_summary"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"created_at": string,"display_name": string,"onboarding_completed_at": string | null,"updated_at": string,"user_id": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"created_at"?: string,"display_name": string,"onboarding_completed_at"?: string | null,"updated_at"?: string,"user_id": string,"username": string
                  }
                  Update: {
                    "avatar_path"?: string | null,"created_at"?: string,"display_name"?: string,"onboarding_completed_at"?: string | null,"updated_at"?: string,"user_id"?: string,"username"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rate_limit_events": {
                  Row: {
                    "action": string,"created_at": string,"id": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"created_at"?: string,"id"?: never,"user_id": string
                  }
                  Update: {
                    "action"?: string,"created_at"?: string,"id"?: never,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"registration_invites": {
                  Row: {
                    "created_at": string,"created_by": string | null,"expires_at": string,"id": string,"token_hash": string,"used_at": string | null,"used_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at": string,"id"?: string,"token_hash": string,"used_at"?: string | null,"used_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"id"?: string,"token_hash"?: string,"used_at"?: string | null,"used_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"user_settings": {
                  Row: {
                    "calculation_method": Database["public"]['Enums']["calculation_method"],"city": string,"city_lat": number | null,"city_lng": number | null,"madhab": Database["public"]['Enums']["madhab"],"reminder_preferences": NonNullable<Json>,"theme": Database["public"]['Enums']["theme_preference"],"timezone": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "calculation_method"?: Database["public"]['Enums']["calculation_method"],"city"?: string,"city_lat"?: number | null,"city_lng"?: number | null,"madhab"?: Database["public"]['Enums']["madhab"],"reminder_preferences"?: NonNullable<Json>,"theme"?: Database["public"]['Enums']["theme_preference"],"timezone"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "calculation_method"?: Database["public"]['Enums']["calculation_method"],"city"?: string,"city_lat"?: number | null,"city_lng"?: number | null,"madhab"?: Database["public"]['Enums']["madhab"],"reminder_preferences"?: NonNullable<Json>,"theme"?: Database["public"]['Enums']["theme_preference"],"timezone"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_set_membership_status":
{ Args: { "p_status": Database["public"]['Enums']["membership_status"],"p_target_user_id": string }; Returns: Database["public"]['Enums']["membership_status"]
                           },
"admin_set_registration_mode":
{ Args: { "p_mode": Database["public"]['Enums']["registration_mode"] }; Returns: Database["public"]['Enums']["registration_mode"]
                           },
"clear_my_prayer":
{ Args: { "p_local_date": string,"p_prayer": Database["public"]['Enums']["prayer_name"] }; Returns: boolean
                           },
"complete_onboarding":
{ Args: { "p_calculation_method"?: Database["public"]['Enums']["calculation_method"],"p_city"?: string,"p_city_lat"?: number,"p_city_lng"?: number,"p_display_name": string,"p_madhab"?: Database["public"]['Enums']["madhab"],"p_timezone"?: string,"p_username": string }; Returns: Json
                           },
"get_my_account_state":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_registration_mode":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["registration_mode"]
                           },
"issue_registration_invite":
{ Args: { "p_expires_in_hours"?: number }; Returns: Json
                           },
"join_open_registration":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"list_my_prayers":
{ Args: { "p_end_date": string,"p_start_date": string }; Returns: {
              "created_at": string,
"local_date": string,
"prayer": Database["public"]['Enums']["prayer_name"],
"status": Database["public"]['Enums']["prayer_status"],
"timezone_at_entry": string,
"updated_at": string,
"user_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "prayer_logs"
        isOneToOne: false
        isSetofReturn: true
      } },
"redeem_registration_invite":
{ Args: { "p_token": string }; Returns: Json
                           },
"set_my_privacy":
{ Args: { "p_directory_visible": boolean,"p_share_current_streak": boolean,"p_share_daily_count": boolean,"p_share_monthly_summary": boolean,"p_share_prayer_indicators": boolean,"p_share_weekly_summary": boolean }; Returns: {
              "directory_visible": boolean,
"share_current_streak": boolean,
"share_daily_count": boolean,
"share_monthly_summary": boolean,
"share_prayer_indicators": boolean,
"share_weekly_summary": boolean,
"updated_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "privacy_settings"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_my_username":
{ Args: { "p_username": string }; Returns: string
                           },
"upsert_my_prayer":
{ Args: { "p_local_date": string,"p_prayer": Database["public"]['Enums']["prayer_name"],"p_status": Database["public"]['Enums']["prayer_status"] }; Returns: {
              "created_at": string,
"local_date": string,
"prayer": Database["public"]['Enums']["prayer_name"],
"status": Database["public"]['Enums']["prayer_status"],
"timezone_at_entry": string,
"updated_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "prayer_logs"
        isOneToOne: true
        isSetofReturn: false
      } }
          }
          Enums: {
            "admin_role": "admin"|"super_admin","calculation_method": "Karachi"|"MuslimWorldLeague"|"Egyptian"|"UmmAlQura"|"NorthAmerica"|"Dubai"|"Kuwait"|"Qatar"|"Singapore"|"Tehran"|"Turkey","madhab": "Hanafi"|"Shafi","membership_status": "pending_onboarding"|"active"|"suspended"|"pending_deletion","prayer_name": "fajr"|"dhuhr"|"asr"|"maghrib"|"isha","prayer_status": "prayed"|"missed"|"excused","registration_mode": "invite_only"|"open","theme_preference": "light"|"dark"|"system"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "admin_role": ["admin", "super_admin"],"calculation_method": ["Karachi", "MuslimWorldLeague", "Egyptian", "UmmAlQura", "NorthAmerica", "Dubai", "Kuwait", "Qatar", "Singapore", "Tehran", "Turkey"],"madhab": ["Hanafi", "Shafi"],"membership_status": ["pending_onboarding", "active", "suspended", "pending_deletion"],"prayer_name": ["fajr", "dhuhr", "asr", "maghrib", "isha"],"prayer_status": ["prayed", "missed", "excused"],"registration_mode": ["invite_only", "open"],"theme_preference": ["light", "dark", "system"]
          }
        }
} as const
