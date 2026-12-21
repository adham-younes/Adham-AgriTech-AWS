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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      agro_memory_editions: {
        Row: {
          body_ar: string
          body_en: string
          citation: string
          country: string | null
          crop: string
          evidence_type: string
          keywords: string
          knowledge_key: string
          published_at: string
          retired_at: string | null
          reviewed_by: string
          revision: number
          search_vector: unknown
          source_url: string | null
          topic: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          body_ar: string
          body_en: string
          citation: string
          country?: string | null
          crop: string
          evidence_type: string
          keywords: string
          knowledge_key: string
          published_at?: string
          retired_at?: string | null
          reviewed_by: string
          revision: number
          search_vector?: never
          source_url?: string | null
          topic: string
          valid_until?: string | null
        }
        Update: {
          body_ar?: string
          body_en?: string
          citation?: string
          country?: string | null
          crop?: string
          evidence_type?: string
          keywords?: string
          knowledge_key?: string
          published_at?: string
          retired_at?: string | null
          reviewed_by?: string
          revision?: number
          search_vector?: never
          source_url?: string | null
          topic?: string
          valid_until?: string | null
        }
        Relationships: []
      }
      agro_memory_submissions: {
        Row: {
          allow_generalization: boolean
          decision: string
          field_id: string
          id: string
          knowledge_key: string | null
          outcome: string
          revision: number | null
          submitted_at: string
          submitted_by: string
          verification: string
        }
        ComputedFields: never
        Insert: {
          allow_generalization?: boolean
          decision?: string
          field_id: string
          id?: string
          knowledge_key?: string | null
          outcome: string
          revision?: number | null
          submitted_at?: string
          submitted_by?: string
          verification: string
        }
        Update: {
          allow_generalization?: boolean
          decision?: string
          field_id?: string
          id?: string
          knowledge_key?: string | null
          outcome?: string
          revision?: number | null
          submitted_at?: string
          submitted_by?: string
          verification?: string
        }
        Relationships: [
          {
            foreignKeyName: "agro_memory_submissions_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agro_memory_submissions_knowledge_key_revision_fkey"
            columns: ["knowledge_key", "revision"]
            isOneToOne: false
            referencedRelation: "agro_memory_editions"
            referencedColumns: ["knowledge_key", "revision"]
          },
        ]
      }
      ai_conversations: {
        Row: {
          created_at: string
          id: string
          tenant_id: string
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          tenant_id: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          tenant_id?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_conversations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_conversations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_messages: {
        Row: {
          citations: NonNullable<Json>
          content: string
          conversation_id: string
          created_at: string
          id: string
          role: string
          tenant_id: string
          uncertainty_score: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          citations?: NonNullable<Json>
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          role: string
          tenant_id: string
          uncertainty_score?: number | null
          updated_at?: string
        }
        Update: {
          citations?: NonNullable<Json>
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          role?: string
          tenant_id?: string
          uncertainty_score?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      alerts: {
        Row: {
          created_at: string
          date: string | null
          field_id: string | null
          id: string
          message: string
          metadata: NonNullable<Json>
          resolved_at: string | null
          severity: Database["public"]["Enums"]["alert_severity_enum"]
          source: string
          status: string
          tenant_id: string
          title: string
          triggered_at: string
          type: Database["public"]["Enums"]["alert_type"] | null
          updated_at: string
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date?: string | null
          field_id?: string | null
          id?: string
          message: string
          metadata?: NonNullable<Json>
          resolved_at?: string | null
          severity?: Database["public"]["Enums"]["alert_severity_enum"]
          source: string
          status?: string
          tenant_id: string
          title: string
          triggered_at?: string
          type?: Database["public"]["Enums"]["alert_type"] | null
          updated_at?: string
          zone_id?: string | null
        }
        Update: {
          created_at?: string
          date?: string | null
          field_id?: string | null
          id?: string
          message?: string
          metadata?: NonNullable<Json>
          resolved_at?: string | null
          severity?: Database["public"]["Enums"]["alert_severity_enum"]
          source?: string
          status?: string
          tenant_id?: string
          title?: string
          triggered_at?: string
          type?: Database["public"]["Enums"]["alert_type"] | null
          updated_at?: string
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "alerts_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "zones"
            referencedColumns: ["id"]
          },
        ]
      }
      articles: {
        Row: {
          content_md: string
          created_at: string
          excerpt: string
          id: string
          locale: string
          published_at: string | null
          slug: string
          tags: string[]
          title: string
        }
        ComputedFields: never
        Insert: {
          content_md: string
          created_at?: string
          excerpt: string
          id?: string
          locale?: string
          published_at?: string | null
          slug: string
          tags?: string[]
          title: string
        }
        Update: {
          content_md?: string
          created_at?: string
          excerpt?: string
          id?: string
          locale?: string
          published_at?: string | null
          slug?: string
          tags?: string[]
          title?: string
        }
        Relationships: []
      }
      audit_events: {
        Row: {
          action: string
          actor_user_id: string | null
          context: NonNullable<Json>
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          tenant_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          context?: NonNullable<Json>
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          context?: NonNullable<Json>
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      data_quality_events: {
        Row: {
          created_at: string
          details: NonNullable<Json>
          event_type: string
          id: string
          ndvi_record_id: string | null
          sensor_id: string | null
          severity: Database["public"]["Enums"]["alert_severity_enum"]
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: NonNullable<Json>
          event_type: string
          id?: string
          ndvi_record_id?: string | null
          sensor_id?: string | null
          severity?: Database["public"]["Enums"]["alert_severity_enum"]
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          id?: string
          ndvi_record_id?: string | null
          sensor_id?: string | null
          severity?: Database["public"]["Enums"]["alert_severity_enum"]
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "data_quality_events_ndvi_record_id_fkey"
            columns: ["ndvi_record_id"]
            isOneToOne: false
            referencedRelation: "ndvi_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_quality_events_sensor_id_fkey"
            columns: ["sensor_id"]
            isOneToOne: false
            referencedRelation: "sensors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_quality_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_quality_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      device_tokens: {
        Row: {
          created_at: string
          device_id: string
          expires_at: string | null
          id: string
          is_active: boolean
          last_used_at: string | null
          tenant_id: string
          token_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          last_used_at?: string | null
          tenant_id: string
          token_hash: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          device_id?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          last_used_at?: string | null
          tenant_id?: string
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "device_tokens_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "device_tokens_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "device_tokens_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      devices: {
        Row: {
          created_at: string
          device_type: string
          gateway_id: string | null
          id: string
          last_seen_at: string | null
          sensor_id: string | null
          serial_number: string
          status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_type: string
          gateway_id?: string | null
          id?: string
          last_seen_at?: string | null
          sensor_id?: string | null
          serial_number: string
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          device_type?: string
          gateway_id?: string | null
          id?: string
          last_seen_at?: string | null
          sensor_id?: string | null
          serial_number?: string
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "devices_gateway_id_fkey"
            columns: ["gateway_id"]
            isOneToOne: false
            referencedRelation: "gateways"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devices_sensor_id_fkey"
            columns: ["sensor_id"]
            isOneToOne: false
            referencedRelation: "sensors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      external_api_cache: {
        Row: {
          cache_key: string
          created_at: string
          expires_at: string
          id: string
          payload: NonNullable<Json>
          provider: string
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          created_at?: string
          expires_at: string
          id?: string
          payload: NonNullable<Json>
          provider: string
        }
        Update: {
          cache_key?: string
          created_at?: string
          expires_at?: string
          id?: string
          payload?: NonNullable<Json>
          provider?: string
        }
        Relationships: []
      }
      farms: {
        Row: {
          country: string | null
          created_at: string
          governorate: string | null
          id: string
          location_lat: number | null
          location_lng: number | null
          location_name: string | null
          name: string
          org_id: string | null
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string
          governorate?: string | null
          id?: string
          location_lat?: number | null
          location_lng?: number | null
          location_name?: string | null
          name: string
          org_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          country?: string | null
          created_at?: string
          governorate?: string | null
          id?: string
          location_lat?: number | null
          location_lng?: number | null
          location_name?: string | null
          name?: string
          org_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "farms_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farms_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fertigation_events: {
        Row: {
          created_at: string
          ec_ds_m: number | null
          id: string
          notes: string | null
          ph: number | null
          recipe_name: string | null
          tenant_id: string
          ts: string
          updated_at: string
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ec_ds_m?: number | null
          id?: string
          notes?: string | null
          ph?: number | null
          recipe_name?: string | null
          tenant_id: string
          ts: string
          updated_at?: string
          zone_id?: string | null
        }
        Update: {
          created_at?: string
          ec_ds_m?: number | null
          id?: string
          notes?: string | null
          ph?: number | null
          recipe_name?: string | null
          tenant_id?: string
          ts?: string
          updated_at?: string
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fertigation_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fertigation_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fertigation_events_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "zones"
            referencedColumns: ["id"]
          },
        ]
      }
      field_observation_interpretations: {
        Row: {
          boundary_hash: string
          captured_at: string
          completed_at: string | null
          created_at: string
          field_id: string
          id: string
          language: string
          model: string | null
          observation_id: string
          processor_version: string
          reason: string | null
          report: Json | null
          source_key: string
          status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          boundary_hash: string
          captured_at: string
          completed_at?: string | null
          created_at?: string
          field_id: string
          id?: string
          language: string
          model?: string | null
          observation_id: string
          processor_version: string
          reason?: string | null
          report?: Json | null
          source_key: string
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          boundary_hash?: string
          captured_at?: string
          completed_at?: string | null
          created_at?: string
          field_id?: string
          id?: string
          language?: string
          model?: string | null
          observation_id?: string
          processor_version?: string
          reason?: string | null
          report?: Json | null
          source_key?: string
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "field_observation_interpretations_field_id_tenant_id_fkey"
            columns: ["field_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "field_observation_interpretations_observation_id_fkey"
            columns: ["observation_id"]
            isOneToOne: false
            referencedRelation: "mvp_observations"
            referencedColumns: ["id"]
          },
        ]
      }
      field_refresh_capacity: {
        Row: {
          limit_reason: string | null
          next_check_at: string | null
          singleton: boolean
        }
        ComputedFields: never
        Insert: {
          limit_reason?: string | null
          next_check_at?: string | null
          singleton?: boolean
        }
        Update: {
          limit_reason?: string | null
          next_check_at?: string | null
          singleton?: boolean
        }
        Relationships: []
      }
      field_refresh_status: {
        Row: {
          checked_at: string | null
          field_id: string
          last_checked_boundary_hash: string | null
          last_scene_id: string | null
          last_successful_boundary_hash: string | null
          last_successful_captured_at: string | null
          last_successful_observation_id: string | null
          reason: string | null
          status: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string | null
          field_id: string
          last_checked_boundary_hash?: string | null
          last_scene_id?: string | null
          last_successful_boundary_hash?: string | null
          last_successful_captured_at?: string | null
          last_successful_observation_id?: string | null
          reason?: string | null
          status: string
          tenant_id: string
        }
        Update: {
          checked_at?: string | null
          field_id?: string
          last_checked_boundary_hash?: string | null
          last_scene_id?: string | null
          last_successful_boundary_hash?: string | null
          last_successful_captured_at?: string | null
          last_successful_observation_id?: string | null
          reason?: string | null
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "field_refresh_status_field_id_tenant_id_fkey"
            columns: ["field_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "field_refresh_status_last_successful_observation_id_fkey"
            columns: ["last_successful_observation_id"]
            isOneToOne: false
            referencedRelation: "mvp_observations"
            referencedColumns: ["id"]
          },
        ]
      }
      field_scouting_notes: {
        Row: {
          action_taken: string | null
          author_id: string
          category: string | null
          created_at: string
          field_id: string
          follow_up_on: string | null
          id: string
          note: string
          observed_on: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          action_taken?: string | null
          author_id?: string
          category?: string | null
          created_at?: string
          field_id: string
          follow_up_on?: string | null
          id?: string
          note: string
          observed_on: string
          tenant_id: string
        }
        Update: {
          action_taken?: string | null
          author_id?: string
          category?: string | null
          created_at?: string
          field_id?: string
          follow_up_on?: string | null
          id?: string
          note?: string
          observed_on?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "field_scouting_notes_field_tenant_fk"
            columns: ["field_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      fields: {
        Row: {
          area_ha: number | null
          boundary: unknown
          centroid_lat: number | null
          centroid_lng: number | null
          created_at: string
          crop_type: string | null
          current_crop: string | null
          farm_id: string
          geometry: Json | null
          id: string
          irrigation_method:
            | Database["public"]["Enums"]["irrigation_method"]
            | null
          name: string
          planting_date: string | null
          soil_type: string | null
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area_ha?: number | null
          boundary?: unknown
          centroid_lat?: number | null
          centroid_lng?: number | null
          created_at?: string
          crop_type?: string | null
          current_crop?: string | null
          farm_id: string
          geometry?: Json | null
          id?: string
          irrigation_method?:
            | Database["public"]["Enums"]["irrigation_method"]
            | null
          name: string
          planting_date?: string | null
          soil_type?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          area_ha?: number | null
          boundary?: unknown
          centroid_lat?: number | null
          centroid_lng?: number | null
          created_at?: string
          crop_type?: string | null
          current_crop?: string | null
          farm_id?: string
          geometry?: Json | null
          id?: string
          irrigation_method?:
            | Database["public"]["Enums"]["irrigation_method"]
            | null
          name?: string
          planting_date?: string | null
          soil_type?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fields_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fields_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fields_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mvp_fields_farm_tenant_fk"
            columns: ["farm_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      gateways: {
        Row: {
          connectivity: string | null
          created_at: string
          id: string
          serial_number: string
          site_id: string | null
          status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          connectivity?: string | null
          created_at?: string
          id?: string
          serial_number: string
          site_id?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          connectivity?: string | null
          created_at?: string
          id?: string
          serial_number?: string
          site_id?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gateways_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gateways_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gateways_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      greenhouses: {
        Row: {
          created_at: string
          greenhouse_type: string | null
          id: string
          name: string
          site_id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          greenhouse_type?: string | null
          id?: string
          name: string
          site_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          greenhouse_type?: string | null
          id?: string
          name?: string
          site_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "greenhouses_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "greenhouses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "greenhouses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      incident_actions: {
        Row: {
          action_type: string
          actor_user_id: string | null
          created_at: string
          id: string
          incident_id: string
          note: string | null
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          actor_user_id?: string | null
          created_at?: string
          id?: string
          incident_id: string
          note?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          action_type?: string
          actor_user_id?: string | null
          created_at?: string
          id?: string
          incident_id?: string
          note?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "incident_actions_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incident_actions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incident_actions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      incidents: {
        Row: {
          alert_id: string | null
          created_at: string
          description: string | null
          id: string
          opened_at: string
          resolved_at: string | null
          source: string
          status: Database["public"]["Enums"]["incident_status_enum"]
          tenant_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alert_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          opened_at?: string
          resolved_at?: string | null
          source: string
          status?: Database["public"]["Enums"]["incident_status_enum"]
          tenant_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          alert_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          opened_at?: string
          resolved_at?: string | null
          source?: string
          status?: Database["public"]["Enums"]["incident_status_enum"]
          tenant_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "incidents_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "alerts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ingestion_jobs: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          job_name: string
          last_run_at: string | null
          schedule: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          job_name: string
          last_run_at?: string | null
          schedule: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          job_name?: string
          last_run_at?: string | null
          schedule?: string
          updated_at?: string
        }
        Relationships: []
      }
      invoices: {
        Row: {
          amount: number
          created_at: string
          currency: string
          due_at: string | null
          id: string
          issued_at: string
          paid_at: string | null
          status: string
          subscription_id: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          due_at?: string | null
          id?: string
          issued_at?: string
          paid_at?: string | null
          status: string
          subscription_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          due_at?: string | null
          id?: string
          issued_at?: string
          paid_at?: string | null
          status?: string
          subscription_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      irrigation_events: {
        Row: {
          created_at: string
          field_id: string | null
          id: string
          notes: string | null
          source: string
          tenant_id: string
          ts: string
          updated_at: string
          volume_liters: number | null
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          field_id?: string | null
          id?: string
          notes?: string | null
          source?: string
          tenant_id: string
          ts: string
          updated_at?: string
          volume_liters?: number | null
          zone_id?: string | null
        }
        Update: {
          created_at?: string
          field_id?: string | null
          id?: string
          notes?: string | null
          source?: string
          tenant_id?: string
          ts?: string
          updated_at?: string
          volume_liters?: number | null
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "irrigation_events_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "irrigation_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "irrigation_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "irrigation_events_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "zones"
            referencedColumns: ["id"]
          },
        ]
      }
      irrigation_recommendations_daily: {
        Row: {
          confidence: number
          created_at: string
          date: string
          et0_mm: number
          field_id: string
          id: string
          reasoning: string
          recommended_mm: number
        }
        ComputedFields: never
        Insert: {
          confidence: number
          created_at?: string
          date: string
          et0_mm: number
          field_id: string
          id?: string
          reasoning: string
          recommended_mm: number
        }
        Update: {
          confidence?: number
          created_at?: string
          date?: string
          et0_mm?: number
          field_id?: string
          id?: string
          reasoning?: string
          recommended_mm?: number
        }
        Relationships: [
          {
            foreignKeyName: "irrigation_recommendations_daily_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id"]
          },
        ]
      }
      job_runs: {
        Row: {
          created_at: string
          duration_ms: number | null
          error_message: string | null
          finished_at: string | null
          id: string
          idempotency_key: string | null
          job_id: string
          metadata: NonNullable<Json>
          started_at: string
          status: Database["public"]["Enums"]["job_status_enum"]
          tenant_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          finished_at?: string | null
          id?: string
          idempotency_key?: string | null
          job_id: string
          metadata?: NonNullable<Json>
          started_at?: string
          status: Database["public"]["Enums"]["job_status_enum"]
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          finished_at?: string | null
          id?: string
          idempotency_key?: string | null
          job_id?: string
          metadata?: NonNullable<Json>
          started_at?: string
          status?: Database["public"]["Enums"]["job_status_enum"]
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_runs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "ingestion_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_runs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_runs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_chunks: {
        Row: {
          chunk_index: number
          content: string
          created_at: string
          document_id: string
          embedding: string
          id: string
          metadata: NonNullable<Json>
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chunk_index: number
          content: string
          created_at?: string
          document_id: string
          embedding: string
          id?: string
          metadata?: NonNullable<Json>
          tenant_id: string
          updated_at?: string
        }
        Update: {
          chunk_index?: number
          content?: string
          created_at?: string
          document_id?: string
          embedding?: string
          id?: string
          metadata?: NonNullable<Json>
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_chunks_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "knowledge_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_chunks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_chunks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_documents: {
        Row: {
          content: string
          created_at: string
          id: string
          language: string
          metadata: NonNullable<Json>
          source: string | null
          source_url: string | null
          tenant_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          language?: string
          metadata?: NonNullable<Json>
          source?: string | null
          source_url?: string | null
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          language?: string
          metadata?: NonNullable<Json>
          source?: string | null
          source_url?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["membership_role_enum"]
          tenant_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role: Database["public"]["Enums"]["membership_role_enum"]
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["membership_role_enum"]
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mvp_observations: {
        Row: {
          acquisition_mode: string
          boundary_hash: string
          captured_at: string
          created_at: string
          field_id: string
          id: string
          kind: string
          payload: NonNullable<Json>
          processor_version: string
          source_key: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          acquisition_mode?: string
          boundary_hash: string
          captured_at: string
          created_at?: string
          field_id: string
          id?: string
          kind: string
          payload: NonNullable<Json>
          processor_version: string
          source_key: string
          tenant_id: string
        }
        Update: {
          acquisition_mode?: string
          boundary_hash?: string
          captured_at?: string
          created_at?: string
          field_id?: string
          id?: string
          kind?: string
          payload?: NonNullable<Json>
          processor_version?: string
          source_key?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mvp_observation_field_fk"
            columns: ["field_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id", "tenant_id"]
          },
        ]
      }
      mvp_private_assistant_history: {
        Row: {
          created_at: string
          id: string
          language: string
          message: string
          response: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          language: string
          message: string
          response: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          language?: string
          message?: string
          response?: string
          user_id?: string
        }
        Relationships: []
      }
      ndvi_records: {
        Row: {
          aoi_hash: string | null
          cloud_cover: number | null
          cloud_fraction: number | null
          created_at: string
          data_source: string
          evi_mean: number | null
          field_id: string
          id: string
          image_ref: string | null
          ndvi_mean: number | null
          obs_date: string
          processing_version: string
          scene_id: string | null
          tenant_id: string
          updated_at: string
          valid_pixel_ratio: number | null
        }
        ComputedFields: never
        Insert: {
          aoi_hash?: string | null
          cloud_cover?: number | null
          cloud_fraction?: number | null
          created_at?: string
          data_source?: string
          evi_mean?: number | null
          field_id: string
          id?: string
          image_ref?: string | null
          ndvi_mean?: number | null
          obs_date: string
          processing_version?: string
          scene_id?: string | null
          tenant_id: string
          updated_at?: string
          valid_pixel_ratio?: number | null
        }
        Update: {
          aoi_hash?: string | null
          cloud_cover?: number | null
          cloud_fraction?: number | null
          created_at?: string
          data_source?: string
          evi_mean?: number | null
          field_id?: string
          id?: string
          image_ref?: string | null
          ndvi_mean?: number | null
          obs_date?: string
          processing_version?: string
          scene_id?: string | null
          tenant_id?: string
          updated_at?: string
          valid_pixel_ratio?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "mvp_ndvi_field_tenant_fk"
            columns: ["field_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "ndvi_records_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ndvi_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ndvi_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_limits: {
        Row: {
          fields_limit: number
          ndvi_checks_per_month: number
          plan: Database["public"]["Enums"]["plan_type"]
          reports_per_month: number
        }
        ComputedFields: never
        Insert: {
          fields_limit: number
          ndvi_checks_per_month: number
          plan: Database["public"]["Enums"]["plan_type"]
          reports_per_month: number
        }
        Update: {
          fields_limit?: number
          ndvi_checks_per_month?: number
          plan?: Database["public"]["Enums"]["plan_type"]
          reports_per_month?: number
        }
        Relationships: []
      }
      plans: {
        Row: {
          billing_cycle: string
          created_at: string
          features: NonNullable<Json>
          id: string
          is_active: boolean
          name: string
          plan_code: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_cycle: string
          created_at?: string
          features?: NonNullable<Json>
          id?: string
          is_active?: boolean
          name: string
          plan_code: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          billing_cycle?: string
          created_at?: string
          features?: NonNullable<Json>
          id?: string
          is_active?: boolean
          name?: string
          plan_code?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          artifact_url: string | null
          created_at: string
          farm_id: string | null
          field_id: string | null
          generated_at: string
          generated_by: string | null
          id: string
          metadata: NonNullable<Json>
          month: string | null
          org_id: string | null
          payload: Json | null
          public_token: string | null
          report_type: string
          status: Database["public"]["Enums"]["report_status"] | null
          storage_path: string
          tenant_id: string
          type: Database["public"]["Enums"]["report_type"] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          artifact_url?: string | null
          created_at?: string
          farm_id?: string | null
          field_id?: string | null
          generated_at?: string
          generated_by?: string | null
          id?: string
          metadata?: NonNullable<Json>
          month?: string | null
          org_id?: string | null
          payload?: Json | null
          public_token?: string | null
          report_type: string
          status?: Database["public"]["Enums"]["report_status"] | null
          storage_path: string
          tenant_id: string
          type?: Database["public"]["Enums"]["report_type"] | null
          updated_at?: string
        }
        Update: {
          artifact_url?: string | null
          created_at?: string
          farm_id?: string | null
          field_id?: string | null
          generated_at?: string
          generated_by?: string | null
          id?: string
          metadata?: NonNullable<Json>
          month?: string | null
          org_id?: string | null
          payload?: Json | null
          public_token?: string | null
          report_type?: string
          status?: Database["public"]["Enums"]["report_status"] | null
          storage_path?: string
          tenant_id?: string
          type?: Database["public"]["Enums"]["report_type"] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      satellite_ndvi_timeseries: {
        Row: {
          cloud_pct: number | null
          created_at: string
          date: string
          field_id: string
          id: string
          ndvi_mean: number
          preview_url: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          cloud_pct?: number | null
          created_at?: string
          date: string
          field_id: string
          id?: string
          ndvi_mean: number
          preview_url?: string | null
          source?: string
        }
        Update: {
          cloud_pct?: number | null
          created_at?: string
          date?: string
          field_id?: string
          id?: string
          ndvi_mean?: number
          preview_url?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "satellite_ndvi_timeseries_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id"]
          },
        ]
      }
      satellite_ndvi_timeseries_archive: {
        Row: {
          archived_at: string
          archived_reason: string
          cloud_pct: number | null
          created_at: string
          date: string
          field_id: string
          id: string
          ndvi_mean: number
          preview_url: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string
          archived_reason?: string
          cloud_pct?: number | null
          created_at?: string
          date: string
          field_id: string
          id?: string
          ndvi_mean: number
          preview_url?: string | null
          source?: string
        }
        Update: {
          archived_at?: string
          archived_reason?: string
          cloud_pct?: number | null
          created_at?: string
          date?: string
          field_id?: string
          id?: string
          ndvi_mean?: number
          preview_url?: string | null
          source?: string
        }
        Relationships: []
      }
      sensor_readings: {
        Row: {
          created_at: string
          id: string
          quality_flag: Database["public"]["Enums"]["quality_flag_enum"]
          sensor_id: string
          source: string
          tenant_id: string
          ts: string
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          quality_flag?: Database["public"]["Enums"]["quality_flag_enum"]
          sensor_id: string
          source?: string
          tenant_id: string
          ts: string
          updated_at?: string
          value: number
        }
        Update: {
          created_at?: string
          id?: string
          quality_flag?: Database["public"]["Enums"]["quality_flag_enum"]
          sensor_id?: string
          source?: string
          tenant_id?: string
          ts?: string
          updated_at?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "sensor_readings_sensor_id_fkey"
            columns: ["sensor_id"]
            isOneToOne: false
            referencedRelation: "sensors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sensor_readings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sensor_readings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sensors: {
        Row: {
          created_at: string
          field_id: string | null
          gateway_id: string | null
          id: string
          installed_at: string | null
          meta_json: NonNullable<Json>
          tenant_id: string
          type: string
          unit: string
          updated_at: string
          zone_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          field_id?: string | null
          gateway_id?: string | null
          id?: string
          installed_at?: string | null
          meta_json?: NonNullable<Json>
          tenant_id: string
          type: string
          unit: string
          updated_at?: string
          zone_id?: string | null
        }
        Update: {
          created_at?: string
          field_id?: string | null
          gateway_id?: string | null
          id?: string
          installed_at?: string | null
          meta_json?: NonNullable<Json>
          tenant_id?: string
          type?: string
          unit?: string
          updated_at?: string
          zone_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sensors_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sensors_gateway_id_fkey"
            columns: ["gateway_id"]
            isOneToOne: false
            referencedRelation: "gateways"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sensors_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sensors_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sensors_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "zones"
            referencedColumns: ["id"]
          },
        ]
      }
      sites: {
        Row: {
          created_at: string
          id: string
          location_name: string | null
          name: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          location_name?: string | null
          name: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          location_name?: string | null
          name?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sites_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sites_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      soil_tests: {
        Row: {
          created_at: string
          ec_ds_m: number | null
          field_id: string
          id: string
          k: number | null
          n: number | null
          om_pct: number | null
          p: number | null
          ph: number | null
          sample_date: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ec_ds_m?: number | null
          field_id: string
          id?: string
          k?: number | null
          n?: number | null
          om_pct?: number | null
          p?: number | null
          ph?: number | null
          sample_date: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ec_ds_m?: number | null
          field_id?: string
          id?: string
          k?: number | null
          n?: number | null
          om_pct?: number | null
          p?: number | null
          ph?: number | null
          sample_date?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mvp_soil_field_tenant_fk"
            columns: ["field_id", "tenant_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id", "tenant_id"]
          },
          {
            foreignKeyName: "soil_tests_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "soil_tests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "soil_tests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          created_at: string
          ends_at: string | null
          id: string
          plan_id: string
          renewal_at: string | null
          starts_at: string
          status: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at?: string | null
          id?: string
          plan_id: string
          renewal_at?: string | null
          starts_at: string
          status: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ends_at?: string | null
          id?: string
          plan_id?: string
          renewal_at?: string | null
          starts_at?: string
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          country_code: string | null
          created_at: string
          id: string
          market_segment: string
          name: string
          pilot_package: string
          region: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          country_code?: string | null
          created_at?: string
          id?: string
          market_segment?: string
          name: string
          pilot_package?: string
          region?: string | null
          updated_at?: string
        }
        Update: {
          country_code?: string | null
          created_at?: string
          id?: string
          market_segment?: string
          name?: string
          pilot_package?: string
          region?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      usage_events: {
        Row: {
          created_at: string
          id: string
          measured_at: string
          metadata: NonNullable<Json>
          metric: string
          quantity: number
          subscription_id: string | null
          tenant_id: string
          unit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          measured_at?: string
          metadata?: NonNullable<Json>
          metric: string
          quantity: number
          subscription_id?: string | null
          tenant_id: string
          unit?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          measured_at?: string
          metadata?: NonNullable<Json>
          metric?: string
          quantity?: number
          subscription_id?: string | null
          tenant_id?: string
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "usage_events_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usage_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usage_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      weather_forecasts: {
        Row: {
          created_at: string
          farm_id: string | null
          forecast_time: string
          humidity_pct: number | null
          id: string
          precipitation_mm: number | null
          provider: string
          provider_payload: NonNullable<Json>
          temperature_c: number | null
          tenant_id: string
          updated_at: string
          wind_speed_m_s: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          farm_id?: string | null
          forecast_time: string
          humidity_pct?: number | null
          id?: string
          precipitation_mm?: number | null
          provider: string
          provider_payload?: NonNullable<Json>
          temperature_c?: number | null
          tenant_id: string
          updated_at?: string
          wind_speed_m_s?: number | null
        }
        Update: {
          created_at?: string
          farm_id?: string | null
          forecast_time?: string
          humidity_pct?: number | null
          id?: string
          precipitation_mm?: number | null
          provider?: string
          provider_payload?: NonNullable<Json>
          temperature_c?: number | null
          tenant_id?: string
          updated_at?: string
          wind_speed_m_s?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "weather_forecasts_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weather_forecasts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weather_forecasts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      weather_snapshots_daily: {
        Row: {
          created_at: string
          date: string
          field_id: string
          id: string
          payload: NonNullable<Json>
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          field_id: string
          id?: string
          payload: NonNullable<Json>
          source?: string
        }
        Update: {
          created_at?: string
          date?: string
          field_id?: string
          id?: string
          payload?: NonNullable<Json>
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "weather_snapshots_daily_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id"]
          },
        ]
      }
      weather_snapshots_daily_archive: {
        Row: {
          archived_at: string
          archived_reason: string
          created_at: string
          date: string
          field_id: string
          id: string
          payload: NonNullable<Json>
          source: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string
          archived_reason?: string
          created_at?: string
          date: string
          field_id: string
          id?: string
          payload: NonNullable<Json>
          source?: string
        }
        Update: {
          archived_at?: string
          archived_reason?: string
          created_at?: string
          date?: string
          field_id?: string
          id?: string
          payload?: NonNullable<Json>
          source?: string
        }
        Relationships: []
      }
      work_order_assignments: {
        Row: {
          assigned_at: string
          assigned_user_id: string
          created_at: string
          id: string
          tenant_id: string
          updated_at: string
          work_order_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_user_id: string
          created_at?: string
          id?: string
          tenant_id: string
          updated_at?: string
          work_order_id: string
        }
        Update: {
          assigned_at?: string
          assigned_user_id?: string
          created_at?: string
          id?: string
          tenant_id?: string
          updated_at?: string
          work_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_order_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_order_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_order_assignments_work_order_id_fkey"
            columns: ["work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      work_order_tasks: {
        Row: {
          created_at: string
          done_at: string | null
          evidence_image_url: string | null
          id: string
          is_done: boolean
          tenant_id: string
          title: string
          updated_at: string
          work_order_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          done_at?: string | null
          evidence_image_url?: string | null
          id?: string
          is_done?: boolean
          tenant_id: string
          title: string
          updated_at?: string
          work_order_id: string
        }
        Update: {
          created_at?: string
          done_at?: string | null
          evidence_image_url?: string | null
          id?: string
          is_done?: boolean
          tenant_id?: string
          title?: string
          updated_at?: string
          work_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_order_tasks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_order_tasks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_order_tasks_work_order_id_fkey"
            columns: ["work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      work_orders: {
        Row: {
          created_at: string
          description: string | null
          due_at: string | null
          id: string
          incident_id: string | null
          status: Database["public"]["Enums"]["work_order_status_enum"]
          tenant_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          due_at?: string | null
          id?: string
          incident_id?: string | null
          status?: Database["public"]["Enums"]["work_order_status_enum"]
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          due_at?: string | null
          id?: string
          incident_id?: string | null
          status?: Database["public"]["Enums"]["work_order_status_enum"]
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_orders_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "incidents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_orders_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "work_orders_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      zones: {
        Row: {
          area_m2: number | null
          created_at: string
          greenhouse_id: string
          id: string
          name: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area_m2?: number | null
          created_at?: string
          greenhouse_id: string
          id?: string
          name: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          area_m2?: number | null
          created_at?: string
          greenhouse_id?: string
          id?: string
          name?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "zones_greenhouse_id_fkey"
            columns: ["greenhouse_id"]
            isOneToOne: false
            referencedRelation: "greenhouses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zones_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zones_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      organization_members: {
        Row: {
          org_id: string | null
          role: Database["public"]["Enums"]["org_role"] | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          org_id?: string | null
          role?: never
          user_id?: string | null
        }
        Update: {
          org_id?: string | null
          role?: never
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "memberships_tenant_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_tenant_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string | null
          id: string | null
          name: string | null
          owner_id: string | null
          plan: Database["public"]["Enums"]["plan_type"] | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string | null
          name?: string | null
          owner_id?: never
          plan?: never
        }
        Update: {
          created_at?: string | null
          id?: string | null
          name?: string | null
          owner_id?: never
          plan?: never
        }
        Relationships: []
      }
      public_reports: {
        Row: {
          artifact_url: string | null
          created_at: string | null
          month: string | null
          payload: Json | null
          public_token: string | null
          status: Database["public"]["Enums"]["report_status"] | null
          type: Database["public"]["Enums"]["report_type"] | null
        }
        ComputedFields: never
        Insert: {
          artifact_url?: string | null
          created_at?: string | null
          month?: string | null
          payload?: Json | null
          public_token?: string | null
          status?: Database["public"]["Enums"]["report_status"] | null
          type?: Database["public"]["Enums"]["report_type"] | null
        }
        Update: {
          artifact_url?: string | null
          created_at?: string | null
          month?: string | null
          payload?: Json | null
          public_token?: string | null
          status?: Database["public"]["Enums"]["report_status"] | null
          type?: Database["public"]["Enums"]["report_type"] | null
        }
        Relationships: []
      }
    }
    Functions: {
      agro_memory_terms: { Args: { input: string }; Returns: string }
      archive_and_prune_temporal_data: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      begin_field_interpretation: {
        Args: { p_job_id: string; p_lease_id: string }
        Returns: boolean
      }
      can_access_tenant: { Args: { p_tenant_id: string }; Returns: boolean }
      can_manage_article: { Args: Record<PropertyKey, never>; Returns: boolean }
      claim_field_interpretation: {
        Args: { p_dispatch_token: string }
        Returns: {
          boundary_hash: string
          captured_at: string
          field_id: string
          job_id: string
          language: string
          lease_id: string
          observation_id: string
          processor_version: string
          source_key: string
          tenant_id: string
        }[]
      }
      claim_field_refresh: {
        Args: { p_dispatch_token: string }
        Returns: {
          field_id: string
          geometry: Json
          last_captured_at: string
          last_scene_id: string
          lease_id: string
          tenant_id: string
        }[]
      }
      configure_adham_cron_jobs: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      current_tenant_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      export_tenant_data: { Args: { p_tenant_id: string }; Returns: Json }
      finish_field_interpretation: {
        Args: {
          p_job_id: string
          p_lease_id: string
          p_model: string
          p_reason: string
          p_report: Json
          p_status: string
        }
        Returns: string
      }
      finish_field_refresh: {
        Args: {
          p_boundary_hash: string
          p_captured_at: string
          p_field_id: string
          p_geometry: Json
          p_lease_id: string
          p_processor_version: string
          p_reason: string
          p_result: Json
          p_scene_id: string
          p_status: string
          p_tenant_id: string
        }
        Returns: string
      }
      is_org_member: { Args: { target_org: string }; Returns: boolean }
      is_tenant_admin: { Args: { p_tenant_id: string }; Returns: boolean }
      is_tenant_member: { Args: { p_tenant_id: string }; Returns: boolean }
      match_knowledge_chunks: {
        Args: {
          match_count?: number
          p_tenant_id: string
          query_embedding: string
        }
        Returns: {
          chunk_id: string
          content: string
          document_id: string
          similarity: number
        }[]
      }
      mvp_ensure_workspace: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      mvp_save_field: {
        Args: {
          p_crop?: string
          p_farm_id: string
          p_field_id?: string
          p_geometry: Json
          p_name: string
          p_soil?: string
        }
        Returns: Json
      }
      publish_agro_memory: {
        Args: {
          p_ar: string
          p_citation: string
          p_country: string
          p_crop: string
          p_en: string
          p_expected_revision: number
          p_key: string
          p_keywords: string
          p_reviewer: string
          p_submission?: string
          p_topic: string
          p_url: string
          p_valid_until?: string
        }
        Returns: number
      }
      read_secret: {
        Args: { secret_name: string; setting_name?: string }
        Returns: string
      }
      run_scheduled_job: { Args: { p_job_name: string }; Returns: string }
      search_agro_memory: {
        Args: {
          p_country?: string
          p_crop?: string
          p_limit?: number
          p_query: string
          p_topic?: string
        }
        Returns: {
          body_ar: string
          body_en: string
          citation: string
          country: string
          crop: string
          evidence_type: string
          knowledge_key: string
          revision: number
          source_url: string
          topic: string
        }[]
      }
    }
    Enums: {
      alert_severity_enum: "low" | "medium" | "high" | "critical"
      alert_type:
        | "heat"
        | "wind"
        | "cold"
        | "ndvi_drop"
        | "water_stress"
        | "system"
      incident_status_enum: "open" | "investigating" | "resolved" | "closed"
      irrigation_method: "flood" | "drip" | "sprinkler" | "other"
      job_status_enum: "running" | "success" | "failed" | "skipped" | "retrying"
      membership_role_enum: "owner" | "ops_manager" | "agronomist" | "viewer"
      org_role: "owner" | "admin" | "member"
      plan_type: "free" | "pro" | "b2b"
      quality_flag_enum:
        | "OK"
        | "OUTLIER"
        | "STALE"
        | "MISSING"
        | "CALIBRATION_REQUIRED"
        | "SENSOR_OFFLINE"
      report_status: "queued" | "ready" | "failed"
      report_type: "wapor_water_productivity" | "monthly_summary"
      work_order_status_enum: "open" | "in_progress" | "done" | "canceled"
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
    Enums: {
      alert_severity_enum: ["low", "medium", "high", "critical"],
      alert_type: [
        "heat",
        "wind",
        "cold",
        "ndvi_drop",
        "water_stress",
        "system",
      ],
      incident_status_enum: ["open", "investigating", "resolved", "closed"],
      irrigation_method: ["flood", "drip", "sprinkler", "other"],
      job_status_enum: ["running", "success", "failed", "skipped", "retrying"],
      membership_role_enum: ["owner", "ops_manager", "agronomist", "viewer"],
      org_role: ["owner", "admin", "member"],
      plan_type: ["free", "pro", "b2b"],
      quality_flag_enum: [
        "OK",
        "OUTLIER",
        "STALE",
        "MISSING",
        "CALIBRATION_REQUIRED",
        "SENSOR_OFFLINE",
      ],
      report_status: ["queued", "ready", "failed"],
      report_type: ["wapor_water_productivity", "monthly_summary"],
      work_order_status_enum: ["open", "in_progress", "done", "canceled"],
    },
  },
} as const
