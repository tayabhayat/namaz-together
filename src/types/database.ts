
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
                },"announcements": {
                  Row: {
                    "body": string,"created_at": string,"created_by": string | null,"expires_at": string | null,"id": string,"is_archived": boolean,"published_at": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string | null,"id"?: string,"is_archived"?: boolean,"published_at"?: string,"title": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string | null,"id"?: string,"is_archived"?: boolean,"published_at"?: string,"title"?: string
                  }
                  Relationships: [
                    
                  ]
                },"app_settings": {
                  Row: {
                    "circle_progress_v2_enabled": boolean,"friends_feed_enabled": boolean,"key": string,"motivational_features_enabled": boolean,"push_notifications_enabled": boolean,"push_scheduler_enabled": boolean,"pwa_install_prompts_enabled": boolean,"registration_mode": Database["public"]['Enums']["registration_mode"],"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "circle_progress_v2_enabled"?: boolean,"friends_feed_enabled"?: boolean,"key": string,"motivational_features_enabled"?: boolean,"push_notifications_enabled"?: boolean,"push_scheduler_enabled"?: boolean,"pwa_install_prompts_enabled"?: boolean,"registration_mode"?: Database["public"]['Enums']["registration_mode"],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "circle_progress_v2_enabled"?: boolean,"friends_feed_enabled"?: boolean,"key"?: string,"motivational_features_enabled"?: boolean,"push_notifications_enabled"?: boolean,"push_scheduler_enabled"?: boolean,"pwa_install_prompts_enabled"?: boolean,"registration_mode"?: Database["public"]['Enums']["registration_mode"],"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"id": string,"metadata": NonNullable<Json>,"target_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"id"?: string,"metadata"?: NonNullable<Json>,"target_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"id"?: string,"metadata"?: NonNullable<Json>,"target_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"blocks": {
                  Row: {
                    "blocked_id": string,"blocker_id": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_id": string,"blocker_id": string,"created_at"?: string
                  }
                  Update: {
                    "blocked_id"?: string,"blocker_id"?: string,"created_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"challenge_members": {
                  Row: {
                    "challenge_id": string,"joined_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "challenge_id": string,"joined_at"?: string,"user_id": string
                  }
                  Update: {
                    "challenge_id"?: string,"joined_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "challenge_members_challenge_id_fkey"
      columns: ["challenge_id"]
isOneToOne: false
      referencedRelation: "challenges"
      referencedColumns: ["id"]
    }
                  ]
                },"challenges": {
                  Row: {
                    "circle_id": string | null,"created_at": string,"created_by": string,"description": string,"end_date": string,"id": string,"start_date": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "circle_id"?: string | null,"created_at"?: string,"created_by": string,"description"?: string,"end_date": string,"id"?: string,"start_date": string,"title": string
                  }
                  Update: {
                    "circle_id"?: string | null,"created_at"?: string,"created_by"?: string,"description"?: string,"end_date"?: string,"id"?: string,"start_date"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "challenges_circle_id_fkey"
      columns: ["circle_id"]
isOneToOne: false
      referencedRelation: "circles"
      referencedColumns: ["id"]
    }
                  ]
                },"circle_invites": {
                  Row: {
                    "circle_id": string,"created_at": string,"created_by": string | null,"expires_at": string,"id": string,"max_uses": number,"revoked_at": string | null,"token_hash": string,"use_count": number,"used_at": string | null,"used_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "circle_id": string,"created_at"?: string,"created_by"?: string | null,"expires_at": string,"id"?: string,"max_uses"?: number,"revoked_at"?: string | null,"token_hash": string,"use_count"?: number,"used_at"?: string | null,"used_by"?: string | null
                  }
                  Update: {
                    "circle_id"?: string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"id"?: string,"max_uses"?: number,"revoked_at"?: string | null,"token_hash"?: string,"use_count"?: number,"used_at"?: string | null,"used_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "circle_invites_circle_id_fkey"
      columns: ["circle_id"]
isOneToOne: false
      referencedRelation: "circles"
      referencedColumns: ["id"]
    }
                  ]
                },"circle_member_invites": {
                  Row: {
                    "circle_id": string,"created_at": string,"expires_at": string,"id": string,"invitee_id": string,"inviter_id": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "circle_id": string,"created_at"?: string,"expires_at"?: string,"id"?: string,"invitee_id": string,"inviter_id": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "circle_id"?: string,"created_at"?: string,"expires_at"?: string,"id"?: string,"invitee_id"?: string,"inviter_id"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "circle_member_invites_circle_id_fkey"
      columns: ["circle_id"]
isOneToOne: false
      referencedRelation: "circles"
      referencedColumns: ["id"]
    }
                  ]
                },"circle_members": {
                  Row: {
                    "circle_id": string,"joined_at": string,"role": Database["public"]['Enums']["circle_role"],"share_current_streak": boolean,"share_daily_count": boolean,"share_monthly_summary": boolean,"share_prayer_indicators": boolean,"share_progress": boolean,"share_weekly_summary": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "circle_id": string,"joined_at"?: string,"role"?: Database["public"]['Enums']["circle_role"],"share_current_streak"?: boolean,"share_daily_count"?: boolean,"share_monthly_summary"?: boolean,"share_prayer_indicators"?: boolean,"share_progress"?: boolean,"share_weekly_summary"?: boolean,"user_id": string
                  }
                  Update: {
                    "circle_id"?: string,"joined_at"?: string,"role"?: Database["public"]['Enums']["circle_role"],"share_current_streak"?: boolean,"share_daily_count"?: boolean,"share_monthly_summary"?: boolean,"share_prayer_indicators"?: boolean,"share_progress"?: boolean,"share_weekly_summary"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "circle_members_circle_id_fkey"
      columns: ["circle_id"]
isOneToOne: false
      referencedRelation: "circles"
      referencedColumns: ["id"]
    }
                  ]
                },"circles": {
                  Row: {
                    "created_at": string,"description": string,"id": string,"name": string,"owner_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string,"id"?: string,"name": string,"owner_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"id"?: string,"name"?: string,"owner_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"follows": {
                  Row: {
                    "created_at": string,"followed_id": string,"follower_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"followed_id": string,"follower_id": string
                  }
                  Update: {
                    "created_at"?: string,"followed_id"?: string,"follower_id"?: string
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
                },"notification_delivery_logs": {
                  Row: {
                    "attempted_at": string,"delivery_status": string,"id": string,"job_id": string,"provider_response_category": string | null,"provider_status_code": number | null,"subscription_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "attempted_at"?: string,"delivery_status": string,"id"?: string,"job_id": string,"provider_response_category"?: string | null,"provider_status_code"?: number | null,"subscription_id"?: string | null
                  }
                  Update: {
                    "attempted_at"?: string,"delivery_status"?: string,"id"?: string,"job_id"?: string,"provider_response_category"?: string | null,"provider_status_code"?: number | null,"subscription_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_delivery_logs_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "notification_jobs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notification_delivery_logs_subscription_id_fkey"
      columns: ["subscription_id"]
isOneToOne: false
      referencedRelation: "push_subscriptions"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_jobs": {
                  Row: {
                    "attempt_count": number,"claimed_at": string | null,"created_at": string,"deduplication_key": string,"expires_at": string,"id": string,"local_date": string | null,"next_attempt_at": string,"notification_type": string,"payload": NonNullable<Json>,"prayer": Database["public"]['Enums']["prayer_name"] | null,"scheduled_at": string,"sent_at": string | null,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempt_count"?: number,"claimed_at"?: string | null,"created_at"?: string,"deduplication_key": string,"expires_at": string,"id"?: string,"local_date"?: string | null,"next_attempt_at"?: string,"notification_type": string,"payload"?: NonNullable<Json>,"prayer"?: Database["public"]['Enums']["prayer_name"] | null,"scheduled_at": string,"sent_at"?: string | null,"status"?: string,"user_id": string
                  }
                  Update: {
                    "attempt_count"?: number,"claimed_at"?: string | null,"created_at"?: string,"deduplication_key"?: string,"expires_at"?: string,"id"?: string,"local_date"?: string | null,"next_attempt_at"?: string,"notification_type"?: string,"payload"?: NonNullable<Json>,"prayer"?: Database["public"]['Enums']["prayer_name"] | null,"scheduled_at"?: string,"sent_at"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notification_preferences": {
                  Row: {
                    "celebrations_enabled": boolean,"community_enabled": boolean,"daily_logging_reminder_enabled": boolean,"daily_logging_reminder_hour": number,"follow_up_enabled": boolean,"follow_up_minutes": number,"jobs_computed_through": string | null,"milestones_enabled": boolean,"offset_minutes": number,"prayers": NonNullable<Json>,"push_enabled": boolean,"quiet_hours_enabled": boolean,"quiet_hours_end": number,"quiet_hours_start": number,"updated_at": string,"user_id": string,"weekly_recap_enabled": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "celebrations_enabled"?: boolean,"community_enabled"?: boolean,"daily_logging_reminder_enabled"?: boolean,"daily_logging_reminder_hour"?: number,"follow_up_enabled"?: boolean,"follow_up_minutes"?: number,"jobs_computed_through"?: string | null,"milestones_enabled"?: boolean,"offset_minutes"?: number,"prayers"?: NonNullable<Json>,"push_enabled"?: boolean,"quiet_hours_enabled"?: boolean,"quiet_hours_end"?: number,"quiet_hours_start"?: number,"updated_at"?: string,"user_id": string,"weekly_recap_enabled"?: boolean
                  }
                  Update: {
                    "celebrations_enabled"?: boolean,"community_enabled"?: boolean,"daily_logging_reminder_enabled"?: boolean,"daily_logging_reminder_hour"?: number,"follow_up_enabled"?: boolean,"follow_up_minutes"?: number,"jobs_computed_through"?: string | null,"milestones_enabled"?: boolean,"offset_minutes"?: number,"prayers"?: NonNullable<Json>,"push_enabled"?: boolean,"quiet_hours_enabled"?: boolean,"quiet_hours_end"?: number,"quiet_hours_start"?: number,"updated_at"?: string,"user_id"?: string,"weekly_recap_enabled"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"kind": string,"link_path": string | null,"read_at": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"id"?: string,"kind": string,"link_path"?: string | null,"read_at"?: string | null,"title": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"kind"?: string,"link_path"?: string | null,"read_at"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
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
                    "avatar_path": string | null,"created_at": string,"display_name": string,"onboarding_completed_at": string | null,"terms_accepted_at": string | null,"updated_at": string,"user_id": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"created_at"?: string,"display_name": string,"onboarding_completed_at"?: string | null,"terms_accepted_at"?: string | null,"updated_at"?: string,"user_id": string,"username": string
                  }
                  Update: {
                    "avatar_path"?: string | null,"created_at"?: string,"display_name"?: string,"onboarding_completed_at"?: string | null,"terms_accepted_at"?: string | null,"updated_at"?: string,"user_id"?: string,"username"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"device_label": string,"endpoint": string,"id": string,"last_success_at": string | null,"p256dh": string,"revoked_at": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"device_label"?: string,"endpoint": string,"id"?: string,"last_success_at"?: string | null,"p256dh": string,"revoked_at"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"device_label"?: string,"endpoint"?: string,"id"?: string,"last_success_at"?: string | null,"p256dh"?: string,"revoked_at"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"qaza_records": {
                  Row: {
                    "completed_at": string | null,"created_at": string,"id": string,"note": string,"original_date": string | null,"prayer": Database["public"]['Enums']["prayer_name"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"created_at"?: string,"id"?: string,"note"?: string,"original_date"?: string | null,"prayer": Database["public"]['Enums']["prayer_name"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "completed_at"?: string | null,"created_at"?: string,"id"?: string,"note"?: string,"original_date"?: string | null,"prayer"?: Database["public"]['Enums']["prayer_name"],"updated_at"?: string,"user_id"?: string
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
                },"reactions": {
                  Row: {
                    "created_at": string,"id": string,"kind": Database["public"]['Enums']["reaction_kind"],"local_date": string,"recipient_id": string,"sender_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["reaction_kind"],"local_date": string,"recipient_id": string,"sender_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["reaction_kind"],"local_date"?: string,"recipient_id"?: string,"sender_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"registration_invites": {
                  Row: {
                    "created_at": string,"created_by": string | null,"expires_at": string,"id": string,"revoked_at": string | null,"token_hash": string,"used_at": string | null,"used_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at": string,"id"?: string,"revoked_at"?: string | null,"token_hash": string,"used_at"?: string | null,"used_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"id"?: string,"revoked_at"?: string | null,"token_hash"?: string,"used_at"?: string | null,"used_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"id": string,"reason": string,"reporter_id": string | null,"resolution_note": string,"reviewed_at": string | null,"reviewed_by": string | null,"status": Database["public"]['Enums']["report_status"],"target_user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"reason": string,"reporter_id"?: string | null,"resolution_note"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"target_user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"reason"?: string,"reporter_id"?: string | null,"resolution_note"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"target_user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"user_milestones": {
                  Row: {
                    "achieved_at": string,"id": string,"milestone_key": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "achieved_at"?: string,"id"?: string,"milestone_key": string,"user_id": string
                  }
                  Update: {
                    "achieved_at"?: string,"id"?: string,"milestone_key"?: string,"user_id"?: string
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
            "accept_circle_invite":
{ Args: { "p_token": string }; Returns: Json
                           },
"add_my_qaza":
{ Args: { "p_note"?: string,"p_original_date"?: string,"p_prayer": Database["public"]['Enums']["prayer_name"] }; Returns: {
              "completed_at": string | null,
"created_at": string,
"id": string,
"note": string,
"original_date": string | null,
"prayer": Database["public"]['Enums']["prayer_name"],
"updated_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "qaza_records"
        isOneToOne: true
        isSetofReturn: false
      } },
"admin_archive_announcement":
{ Args: { "p_id": string }; Returns: boolean
                           },
"admin_get_aggregate_metrics":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_list_audit_logs":
{ Args: { "p_limit"?: number }; Returns: {
              "action": string,"actor_username": string,"created_at": string,"id": string,"metadata": Json,"target_id": string
            }[]
                           },
"admin_list_members":
{ Args: { "p_limit"?: number,"p_search"?: string }; Returns: {
              "created_at": string,"display_name": string,"is_admin": boolean,"status": Database["public"]['Enums']["membership_status"],"user_id": string,"username": string
            }[]
                           },
"admin_list_registration_invites":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"expires_at": string,"id": string,"revoked_at": string,"used_at": string
            }[]
                           },
"admin_list_reports":
{ Args: { "p_status"?: Database["public"]['Enums']["report_status"] }; Returns: {
              "created_at": string,"id": string,"reason": string,"reporter_username": string,"resolution_note": string,"status": Database["public"]['Enums']["report_status"],"target_user_id": string,"target_username": string
            }[]
                           },
"admin_publish_announcement":
{ Args: { "p_body": string,"p_expires_at"?: string,"p_title": string }; Returns: string
                           },
"admin_resolve_report":
{ Args: { "p_report_id": string,"p_resolution_note"?: string,"p_status": Database["public"]['Enums']["report_status"] }; Returns: boolean
                           },
"admin_revoke_registration_invite":
{ Args: { "p_invite_id": string }; Returns: boolean
                           },
"admin_set_feature_flags":
{ Args: { "p_circle_progress_v2_enabled"?: boolean,"p_friends_feed_enabled"?: boolean,"p_motivational_features_enabled"?: boolean,"p_push_notifications_enabled"?: boolean,"p_push_scheduler_enabled"?: boolean,"p_pwa_install_prompts_enabled"?: boolean }; Returns: Json
                           },
"admin_set_membership_status":
{ Args: { "p_status": Database["public"]['Enums']["membership_status"],"p_target_user_id": string }; Returns: Database["public"]['Enums']["membership_status"]
                           },
"admin_set_registration_mode":
{ Args: { "p_mode": Database["public"]['Enums']["registration_mode"] }; Returns: Database["public"]['Enums']["registration_mode"]
                           },
"block_member":
{ Args: { "p_username": string }; Returns: boolean
                           },
"claim_due_notification_jobs_srv":
{ Args: { "p_limit"?: number }; Returns: {
              "attempt_count": number,
"claimed_at": string | null,
"created_at": string,
"deduplication_key": string,
"expires_at": string,
"id": string,
"local_date": string | null,
"next_attempt_at": string,
"notification_type": string,
"payload": NonNullable<Json>,
"prayer": Database["public"]['Enums']["prayer_name"] | null,
"scheduled_at": string,
"sent_at": string | null,
"status": string,
"user_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "notification_jobs"
        isOneToOne: false
        isSetofReturn: true
      } },
"clear_my_prayer":
{ Args: { "p_local_date": string,"p_prayer": Database["public"]['Enums']["prayer_name"] }; Returns: boolean
                           },
"complete_onboarding":
{ Args: { "p_calculation_method"?: Database["public"]['Enums']["calculation_method"],"p_city"?: string,"p_city_lat"?: number,"p_city_lng"?: number,"p_display_name": string,"p_madhab"?: Database["public"]['Enums']["madhab"],"p_timezone"?: string,"p_username": string }; Returns: Json
                           },
"create_challenge":
{ Args: { "p_circle_id"?: string,"p_description": string,"p_end_date": string,"p_start_date": string,"p_title": string }; Returns: string
                           },
"create_circle":
{ Args: { "p_description"?: string,"p_name": string }; Returns: Json
                           },
"delete_circle":
{ Args: { "p_circle_id": string }; Returns: boolean
                           },
"delete_my_qaza":
{ Args: { "p_qaza_id": string }; Returns: boolean
                           },
"export_my_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"follow_member":
{ Args: { "p_username": string }; Returns: boolean
                           },
"get_feature_flags":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_member_profile":
{ Args: { "p_local_date": string,"p_username": string }; Returns: Json
                           },
"get_my_account_state":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_my_notification_preferences":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_my_server_prayer_times":
{ Args: { "p_local_date": string }; Returns: Json
                           },
"get_registration_mode":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["registration_mode"]
                           },
"issue_circle_invite":
{ Args: { "p_circle_id": string,"p_expires_in_hours"?: number }; Returns: Json
                           },
"issue_circle_invite_v2":
{ Args: { "p_circle_id": string,"p_expires_in_hours"?: number,"p_max_uses"?: number }; Returns: Json
                           },
"issue_registration_invite":
{ Args: { "p_expires_in_hours"?: number }; Returns: Json
                           },
"join_challenge":
{ Args: { "p_challenge_id": string }; Returns: boolean
                           },
"join_circle_with_invite_v2":
{ Args: { "p_share_current_streak"?: boolean,"p_share_daily_count"?: boolean,"p_share_monthly_summary"?: boolean,"p_share_prayer_indicators"?: boolean,"p_share_weekly_summary"?: boolean,"p_token": string }; Returns: Json
                           },
"join_open_registration":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"leave_challenge":
{ Args: { "p_challenge_id": string }; Returns: boolean
                           },
"leave_or_remove_circle_member":
{ Args: { "p_circle_id": string,"p_target_username"?: string }; Returns: boolean
                           },
"list_announcements":
{ Args: Record<PropertyKey, never>; Returns: {
              "body": string,"expires_at": string,"id": string,"published_at": string,"title": string
            }[]
                           },
"list_challenges":
{ Args: Record<PropertyKey, never>; Returns: {
              "circle_id": string,"circle_name": string,"description": string,"end_date": string,"id": string,"is_joined": boolean,"my_prayed_count": number,"participant_count": number,"start_date": string,"title": string
            }[]
                           },
"list_circle_invites":
{ Args: { "p_circle_id": string }; Returns: {
              "created_at": string,"expires_at": string,"id": string,"revoked_at": string,"used_at": string
            }[]
                           },
"list_circle_progress":
{ Args: { "p_circle_id": string,"p_local_date": string }; Returns: Json
                           },
"list_community_directory":
{ Args: { "p_cursor_username"?: string,"p_limit"?: number,"p_local_date": string,"p_search"?: string }; Returns: {
              "avatar_path": string,"display_name": string,"is_following": boolean,"shared_progress": Json,"username": string
            }[]
                           },
"list_friends_activity_feed":
{ Args: { "p_limit"?: number,"p_local_date": string,"p_offset"?: number }; Returns: Json
                           },
"list_my_blocks":
{ Args: Record<PropertyKey, never>; Returns: {
              "blocked_at": string,"display_name": string,"username": string
            }[]
                           },
"list_my_circles":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"description": string,"id": string,"member_count": number,"my_role": Database["public"]['Enums']["circle_role"],"my_share_progress": boolean,"name": string
            }[]
                           },
"list_my_following":
{ Args: { "p_local_date": string }; Returns: {
              "avatar_path": string,"display_name": string,"shared_progress": Json,"username": string
            }[]
                           },
"list_my_milestones":
{ Args: Record<PropertyKey, never>; Returns: {
              "achieved_at": string,"milestone_key": string
            }[]
                           },
"list_my_pending_circle_invites":
{ Args: Record<PropertyKey, never>; Returns: {
              "circle_description": string,"circle_id": string,"circle_name": string,"created_at": string,"expires_at": string,"id": string,"inviter_display_name": string,"inviter_username": string
            }[]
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
"list_my_push_devices":
{ Args: { "p_current_endpoint"?: string }; Returns: {
              "created_at": string,"device_label": string,"id": string,"is_current": boolean,"last_success_at": string
            }[]
                           },
"list_my_received_reactions":
{ Args: { "p_limit"?: number }; Returns: {
              "created_at": string,"id": string,"kind": Database["public"]['Enums']["reaction_kind"],"local_date": string,"sender_display_name": string,"sender_username": string
            }[]
                           },
"list_my_sent_reactions":
{ Args: { "p_local_date": string,"p_recipient_username": string }; Returns: (string)[]
                           },
"mark_all_notifications_read":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"mark_day_excused":
{ Args: { "p_local_date": string,"p_overwrite_existing"?: boolean }; Returns: number
                           },
"mark_notification_read":
{ Args: { "p_notification_id": string }; Returns: boolean
                           },
"recalculate_my_push_jobs":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"record_my_milestones":
{ Args: { "p_keys": (string)[] }; Returns: (string)[]
                           },
"redeem_registration_invite":
{ Args: { "p_token": string }; Returns: Json
                           },
"register_and_activate_account":
{ Args: { "p_calculation_method"?: Database["public"]['Enums']["calculation_method"],"p_city"?: string,"p_city_lat"?: number,"p_city_lng"?: number,"p_display_name"?: string,"p_madhab"?: Database["public"]['Enums']["madhab"],"p_terms_accepted"?: boolean,"p_timezone"?: string }; Returns: Json
                           },
"register_push_subscription":
{ Args: { "p_auth": string,"p_device_label"?: string,"p_endpoint": string,"p_p256dh": string }; Returns: string
                           },
"request_account_deletion":
{ Args: { "p_delete_owned_circles"?: boolean }; Returns: Json
                           },
"respond_circle_member_invite":
{ Args: { "p_accept": boolean,"p_invite_id": string,"p_share_current_streak"?: boolean,"p_share_daily_count"?: boolean,"p_share_monthly_summary"?: boolean,"p_share_prayer_indicators"?: boolean,"p_share_weekly_summary"?: boolean }; Returns: Json
                           },
"revoke_circle_invite":
{ Args: { "p_invite_id": string }; Returns: boolean
                           },
"revoke_my_push_by_endpoint":
{ Args: { "p_endpoint": string }; Returns: boolean
                           },
"revoke_push_subscription":
{ Args: { "p_subscription_id": string }; Returns: boolean
                           },
"send_circle_member_invite":
{ Args: { "p_circle_id": string,"p_target_username": string }; Returns: string
                           },
"send_reaction":
{ Args: { "p_kind": Database["public"]['Enums']["reaction_kind"],"p_local_date": string,"p_recipient_username": string }; Returns: boolean
                           },
"set_my_circle_sharing":
{ Args: { "p_circle_id": string,"p_share_progress": boolean }; Returns: boolean
                           },
"set_my_circle_sharing_v2":
{ Args: { "p_circle_id": string,"p_share_current_streak"?: boolean,"p_share_daily_count"?: boolean,"p_share_monthly_summary"?: boolean,"p_share_prayer_indicators"?: boolean,"p_share_weekly_summary"?: boolean }; Returns: Json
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
"set_my_qaza_completed":
{ Args: { "p_completed": boolean,"p_qaza_id": string }; Returns: {
              "completed_at": string | null,
"created_at": string,
"id": string,
"note": string,
"original_date": string | null,
"prayer": Database["public"]['Enums']["prayer_name"],
"updated_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "qaza_records"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_my_username":
{ Args: { "p_username": string }; Returns: string
                           },
"submit_report":
{ Args: { "p_reason": string,"p_target_username": string }; Returns: string
                           },
"transfer_circle_ownership":
{ Args: { "p_circle_id": string,"p_new_owner_username": string }; Returns: boolean
                           },
"unblock_member":
{ Args: { "p_username": string }; Returns: boolean
                           },
"unfollow_member":
{ Args: { "p_username": string }; Returns: boolean
                           },
"update_circle":
{ Args: { "p_circle_id": string,"p_description"?: string,"p_name": string }; Returns: boolean
                           },
"update_my_notification_preferences":
{ Args: { "p_celebrations_enabled"?: boolean,"p_community_enabled"?: boolean,"p_daily_logging_reminder_enabled"?: boolean,"p_daily_logging_reminder_hour"?: number,"p_follow_up_enabled"?: boolean,"p_follow_up_minutes"?: number,"p_milestones_enabled"?: boolean,"p_offset_minutes"?: number,"p_prayers"?: Json,"p_push_enabled"?: boolean,"p_quiet_hours_enabled"?: boolean,"p_quiet_hours_end"?: number,"p_quiet_hours_start"?: number,"p_weekly_recap_enabled"?: boolean }; Returns: Json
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
            "admin_role": "admin"|"super_admin","calculation_method": "Karachi"|"MuslimWorldLeague"|"Egyptian"|"UmmAlQura"|"NorthAmerica"|"Dubai"|"Kuwait"|"Qatar"|"Singapore"|"Tehran"|"Turkey","circle_role": "owner"|"member","madhab": "Hanafi"|"Shafi","membership_status": "pending_onboarding"|"active"|"suspended"|"pending_deletion","prayer_name": "fajr"|"dhuhr"|"asr"|"maghrib"|"isha","prayer_status": "prayed"|"missed"|"excused","reaction_kind": "dua"|"mashallah"|"keep_going"|"encouragement","registration_mode": "invite_only"|"open","report_status": "open"|"reviewed"|"resolved"|"dismissed","theme_preference": "light"|"dark"|"system"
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
            "admin_role": ["admin", "super_admin"],"calculation_method": ["Karachi", "MuslimWorldLeague", "Egyptian", "UmmAlQura", "NorthAmerica", "Dubai", "Kuwait", "Qatar", "Singapore", "Tehran", "Turkey"],"circle_role": ["owner", "member"],"madhab": ["Hanafi", "Shafi"],"membership_status": ["pending_onboarding", "active", "suspended", "pending_deletion"],"prayer_name": ["fajr", "dhuhr", "asr", "maghrib", "isha"],"prayer_status": ["prayed", "missed", "excused"],"reaction_kind": ["dua", "mashallah", "keep_going", "encouragement"],"registration_mode": ["invite_only", "open"],"report_status": ["open", "reviewed", "resolved", "dismissed"],"theme_preference": ["light", "dark", "system"]
          }
        }
} as const
