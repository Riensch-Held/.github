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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      automation_tasks: {
        Row: {
          completed_at: string | null
          created_at: string | null
          details: Json | null
          duration_seconds: number | null
          error_message: string | null
          id: string
          records_failed: number | null
          records_processed: number | null
          started_at: string | null
          status: Database["public"]["Enums"]["task_status"]
          task_name: string
          task_type: Database["public"]["Enums"]["task_type"]
          tenant_name: string | null
          triggered_by: string | null
          updated_at: string | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          details?: Json | null
          duration_seconds?: number | null
          error_message?: string | null
          id?: string
          records_failed?: number | null
          records_processed?: number | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          task_name: string
          task_type: Database["public"]["Enums"]["task_type"]
          tenant_name?: string | null
          triggered_by?: string | null
          updated_at?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          details?: Json | null
          duration_seconds?: number | null
          error_message?: string | null
          id?: string
          records_failed?: number | null
          records_processed?: number | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          task_name?: string
          task_type?: Database["public"]["Enums"]["task_type"]
          tenant_name?: string | null
          triggered_by?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      bc_api_call_logs: {
        Row: {
          called_by: string | null
          config_id: string | null
          created_at: string | null
          duration_ms: number | null
          endpoint_id: string | null
          endpoint_path: string
          error_message: string | null
          id: string
          method: string
          request_body: Json | null
          response_body: Json | null
          response_status: number | null
        }
        Insert: {
          called_by?: string | null
          config_id?: string | null
          created_at?: string | null
          duration_ms?: number | null
          endpoint_id?: string | null
          endpoint_path: string
          error_message?: string | null
          id?: string
          method: string
          request_body?: Json | null
          response_body?: Json | null
          response_status?: number | null
        }
        Update: {
          called_by?: string | null
          config_id?: string | null
          created_at?: string | null
          duration_ms?: number | null
          endpoint_id?: string | null
          endpoint_path?: string
          error_message?: string | null
          id?: string
          method?: string
          request_body?: Json | null
          response_body?: Json | null
          response_status?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "bc_api_call_logs_config_id_fkey"
            columns: ["config_id"]
            isOneToOne: false
            referencedRelation: "bc_odata_config"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bc_api_call_logs_endpoint_id_fkey"
            columns: ["endpoint_id"]
            isOneToOne: false
            referencedRelation: "bc_api_endpoints"
            referencedColumns: ["id"]
          },
        ]
      }
      bc_api_call_logs_archive: {
        Row: {
          called_by: string | null
          config_id: string | null
          created_at: string | null
          duration_ms: number | null
          endpoint_id: string | null
          endpoint_path: string
          error_message: string | null
          id: string
          method: string
          request_body: Json | null
          response_body: Json | null
          response_status: number | null
        }
        Insert: {
          called_by?: string | null
          config_id?: string | null
          created_at?: string | null
          duration_ms?: number | null
          endpoint_id?: string | null
          endpoint_path: string
          error_message?: string | null
          id?: string
          method: string
          request_body?: Json | null
          response_body?: Json | null
          response_status?: number | null
        }
        Update: {
          called_by?: string | null
          config_id?: string | null
          created_at?: string | null
          duration_ms?: number | null
          endpoint_id?: string | null
          endpoint_path?: string
          error_message?: string | null
          id?: string
          method?: string
          request_body?: Json | null
          response_body?: Json | null
          response_status?: number | null
        }
        Relationships: []
      }
      bc_api_endpoints: {
        Row: {
          config_id: string | null
          created_at: string | null
          description: string | null
          endpoint_name: string
          entity_set: string
          id: string
          is_active: boolean | null
          is_custom: boolean | null
          last_sync_at: string | null
          page_type: string | null
          table_name: string | null
          updated_at: string | null
        }
        Insert: {
          config_id?: string | null
          created_at?: string | null
          description?: string | null
          endpoint_name: string
          entity_set: string
          id?: string
          is_active?: boolean | null
          is_custom?: boolean | null
          last_sync_at?: string | null
          page_type?: string | null
          table_name?: string | null
          updated_at?: string | null
        }
        Update: {
          config_id?: string | null
          created_at?: string | null
          description?: string | null
          endpoint_name?: string
          entity_set?: string
          id?: string
          is_active?: boolean | null
          is_custom?: boolean | null
          last_sync_at?: string | null
          page_type?: string | null
          table_name?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bc_api_endpoints_config_id_fkey"
            columns: ["config_id"]
            isOneToOne: false
            referencedRelation: "bc_odata_config"
            referencedColumns: ["id"]
          },
        ]
      }
      bc_connection_config: {
        Row: {
          client_id: string
          company_id: string
          company_name: string | null
          created_at: string | null
          created_by: string | null
          environment: string
          id: string
          is_active: boolean | null
          last_test_at: string | null
          last_test_success: boolean | null
          management_email: string | null
          shopify_folder_path: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          client_id: string
          company_id: string
          company_name?: string | null
          created_at?: string | null
          created_by?: string | null
          environment?: string
          id?: string
          is_active?: boolean | null
          last_test_at?: string | null
          last_test_success?: boolean | null
          management_email?: string | null
          shopify_folder_path?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          client_id?: string
          company_id?: string
          company_name?: string | null
          created_at?: string | null
          created_by?: string | null
          environment?: string
          id?: string
          is_active?: boolean | null
          last_test_at?: string | null
          last_test_success?: boolean | null
          management_email?: string | null
          shopify_folder_path?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      bc_document_types: {
        Row: {
          created_at: string
          document_category: string
          id: string
          is_active: boolean
          naming_convention: string
          remarks: string | null
          responsible: string
          target_folder_bc: string
          updated_at: string
          upload_page: string
        }
        Insert: {
          created_at?: string
          document_category: string
          id?: string
          is_active?: boolean
          naming_convention: string
          remarks?: string | null
          responsible: string
          target_folder_bc: string
          updated_at?: string
          upload_page: string
        }
        Update: {
          created_at?: string
          document_category?: string
          id?: string
          is_active?: boolean
          naming_convention?: string
          remarks?: string | null
          responsible?: string
          target_folder_bc?: string
          updated_at?: string
          upload_page?: string
        }
        Relationships: []
      }
      bc_documents: {
        Row: {
          bc_sync_date: string | null
          bc_synced: boolean
          created_at: string
          document_type_id: string
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          notes: string | null
          upload_date: string
          uploaded_by: string
        }
        Insert: {
          bc_sync_date?: string | null
          bc_synced?: boolean
          created_at?: string
          document_type_id: string
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          notes?: string | null
          upload_date?: string
          uploaded_by: string
        }
        Update: {
          bc_sync_date?: string | null
          bc_synced?: boolean
          created_at?: string
          document_type_id?: string
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          notes?: string | null
          upload_date?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "bc_documents_document_type_id_fkey"
            columns: ["document_type_id"]
            isOneToOne: false
            referencedRelation: "bc_document_types"
            referencedColumns: ["id"]
          },
        ]
      }
      bc_modules: {
        Row: {
          created_at: string | null
          description: string | null
          icon_name: string | null
          id: string
          module_category: string
          module_key: string
          module_name: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          icon_name?: string | null
          id?: string
          module_category: string
          module_key: string
          module_name: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          icon_name?: string | null
          id?: string
          module_category?: string
          module_key?: string
          module_name?: string
        }
        Relationships: []
      }
      bc_odata_config: {
        Row: {
          auth_type: string
          base_url: string
          client_id: string | null
          company_name: string
          config_name: string
          created_at: string | null
          created_by: string | null
          id: string
          is_active: boolean | null
          is_on_premise: boolean | null
          last_test_success: boolean | null
          last_tested_at: string | null
          tenant_id: string | null
          updated_at: string | null
          use_ntlm: boolean | null
          username: string | null
        }
        Insert: {
          auth_type?: string
          base_url: string
          client_id?: string | null
          company_name: string
          config_name: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          is_on_premise?: boolean | null
          last_test_success?: boolean | null
          last_tested_at?: string | null
          tenant_id?: string | null
          updated_at?: string | null
          use_ntlm?: boolean | null
          username?: string | null
        }
        Update: {
          auth_type?: string
          base_url?: string
          client_id?: string | null
          company_name?: string
          config_name?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          is_on_premise?: boolean | null
          last_test_success?: boolean | null
          last_tested_at?: string | null
          tenant_id?: string | null
          updated_at?: string | null
          use_ntlm?: boolean | null
          username?: string | null
        }
        Relationships: []
      }
      bc_sync_conflicts: {
        Row: {
          article_number: string | null
          auto_resolvable: boolean | null
          bc_value: Json | null
          conflict_type: string
          created_at: string | null
          current_value: Json | null
          entity_id: string
          entity_type: string
          field_name: string
          id: string
          notes: string | null
          product_name: string | null
          resolution_action: string | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string | null
          shopify_value: Json | null
          status: string
          updated_at: string | null
        }
        Insert: {
          article_number?: string | null
          auto_resolvable?: boolean | null
          bc_value?: Json | null
          conflict_type: string
          created_at?: string | null
          current_value?: Json | null
          entity_id: string
          entity_type: string
          field_name: string
          id?: string
          notes?: string | null
          product_name?: string | null
          resolution_action?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string | null
          shopify_value?: Json | null
          status?: string
          updated_at?: string | null
        }
        Update: {
          article_number?: string | null
          auto_resolvable?: boolean | null
          bc_value?: Json | null
          conflict_type?: string
          created_at?: string | null
          current_value?: Json | null
          entity_id?: string
          entity_type?: string
          field_name?: string
          id?: string
          notes?: string | null
          product_name?: string | null
          resolution_action?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string | null
          shopify_value?: Json | null
          status?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      bc_sync_logs: {
        Row: {
          completed_at: string | null
          duration_seconds: number | null
          entity_type: string
          error_message: string | null
          id: string
          records_failed: number | null
          records_synced: number | null
          started_at: string | null
          status: string
          sync_details: Json | null
          sync_type: string
          triggered_by: string | null
        }
        Insert: {
          completed_at?: string | null
          duration_seconds?: number | null
          entity_type: string
          error_message?: string | null
          id?: string
          records_failed?: number | null
          records_synced?: number | null
          started_at?: string | null
          status?: string
          sync_details?: Json | null
          sync_type: string
          triggered_by?: string | null
        }
        Update: {
          completed_at?: string | null
          duration_seconds?: number | null
          entity_type?: string
          error_message?: string | null
          id?: string
          records_failed?: number | null
          records_synced?: number | null
          started_at?: string | null
          status?: string
          sync_details?: Json | null
          sync_type?: string
          triggered_by?: string | null
        }
        Relationships: []
      }
      bc_sync_schedules: {
        Row: {
          auto_sync: boolean | null
          config_id: string | null
          created_at: string | null
          created_by: string | null
          endpoint_id: string | null
          id: string
          last_sync_at: string | null
          last_sync_records: number | null
          last_sync_status: string | null
          next_sync_at: string | null
          sync_enabled: boolean | null
          sync_filter: string | null
          sync_interval_minutes: number | null
          updated_at: string | null
        }
        Insert: {
          auto_sync?: boolean | null
          config_id?: string | null
          created_at?: string | null
          created_by?: string | null
          endpoint_id?: string | null
          id?: string
          last_sync_at?: string | null
          last_sync_records?: number | null
          last_sync_status?: string | null
          next_sync_at?: string | null
          sync_enabled?: boolean | null
          sync_filter?: string | null
          sync_interval_minutes?: number | null
          updated_at?: string | null
        }
        Update: {
          auto_sync?: boolean | null
          config_id?: string | null
          created_at?: string | null
          created_by?: string | null
          endpoint_id?: string | null
          id?: string
          last_sync_at?: string | null
          last_sync_records?: number | null
          last_sync_status?: string | null
          next_sync_at?: string | null
          sync_enabled?: boolean | null
          sync_filter?: string | null
          sync_interval_minutes?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bc_sync_schedules_config_id_fkey"
            columns: ["config_id"]
            isOneToOne: false
            referencedRelation: "bc_odata_config"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bc_sync_schedules_endpoint_id_fkey"
            columns: ["endpoint_id"]
            isOneToOne: false
            referencedRelation: "bc_api_endpoints"
            referencedColumns: ["id"]
          },
        ]
      }
      bc_synced_data: {
        Row: {
          bc_last_modified: string | null
          data: Json
          entity_id: string
          entity_type: string
          id: string
          sync_schedule_id: string | null
          synced_at: string | null
          updated_at: string | null
        }
        Insert: {
          bc_last_modified?: string | null
          data: Json
          entity_id: string
          entity_type: string
          id?: string
          sync_schedule_id?: string | null
          synced_at?: string | null
          updated_at?: string | null
        }
        Update: {
          bc_last_modified?: string | null
          data?: Json
          entity_id?: string
          entity_type?: string
          id?: string
          sync_schedule_id?: string | null
          synced_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bc_synced_data_sync_schedule_id_fkey"
            columns: ["sync_schedule_id"]
            isOneToOne: false
            referencedRelation: "bc_sync_schedules"
            referencedColumns: ["id"]
          },
        ]
      }
      bc_webhook_logs: {
        Row: {
          change_type: string
          client_state: string | null
          error_message: string | null
          id: string
          processed: boolean | null
          processed_at: string | null
          received_at: string | null
          resource: string
          resource_data: Json | null
          subscription_id: string
          sync_log_id: string | null
        }
        Insert: {
          change_type: string
          client_state?: string | null
          error_message?: string | null
          id?: string
          processed?: boolean | null
          processed_at?: string | null
          received_at?: string | null
          resource: string
          resource_data?: Json | null
          subscription_id: string
          sync_log_id?: string | null
        }
        Update: {
          change_type?: string
          client_state?: string | null
          error_message?: string | null
          id?: string
          processed?: boolean | null
          processed_at?: string | null
          received_at?: string | null
          resource?: string
          resource_data?: Json | null
          subscription_id?: string
          sync_log_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bc_webhook_logs_sync_log_id_fkey"
            columns: ["sync_log_id"]
            isOneToOne: false
            referencedRelation: "bc_sync_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      bc_webhook_subscriptions: {
        Row: {
          change_type: string
          client_state: string | null
          created_at: string | null
          created_by: string | null
          entity_type: string
          expected_client_state: string | null
          expiration_date_time: string | null
          id: string
          is_active: boolean | null
          notification_url: string
          resource: string
          subscription_id: string
          updated_at: string | null
        }
        Insert: {
          change_type: string
          client_state?: string | null
          created_at?: string | null
          created_by?: string | null
          entity_type: string
          expected_client_state?: string | null
          expiration_date_time?: string | null
          id?: string
          is_active?: boolean | null
          notification_url: string
          resource: string
          subscription_id: string
          updated_at?: string | null
        }
        Update: {
          change_type?: string
          client_state?: string | null
          created_at?: string | null
          created_by?: string | null
          entity_type?: string
          expected_client_state?: string | null
          expiration_date_time?: string | null
          id?: string
          is_active?: boolean | null
          notification_url?: string
          resource?: string
          subscription_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      business_trips: {
        Row: {
          assigned_to: string | null
          created_at: string | null
          destination: string
          end_date: string
          estimated_cost: number | null
          id: string
          purpose: string
          reviewed_at: string | null
          reviewed_by: string | null
          start_date: string
          status: Database["public"]["Enums"]["vacation_status"] | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string | null
          destination: string
          end_date: string
          estimated_cost?: number | null
          id?: string
          purpose: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_date: string
          status?: Database["public"]["Enums"]["vacation_status"] | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string | null
          destination?: string
          end_date?: string
          estimated_cost?: number | null
          id?: string
          purpose?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["vacation_status"] | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      code_documentation: {
        Row: {
          ai_model: string | null
          created_at: string | null
          dependencies: Json | null
          documentation: string
          file_path: string
          file_type: string
          generated_at: string | null
          generated_by: string | null
          id: string
          key_functions: Json | null
          summary: string | null
          updated_at: string | null
          version: number | null
        }
        Insert: {
          ai_model?: string | null
          created_at?: string | null
          dependencies?: Json | null
          documentation: string
          file_path: string
          file_type: string
          generated_at?: string | null
          generated_by?: string | null
          id?: string
          key_functions?: Json | null
          summary?: string | null
          updated_at?: string | null
          version?: number | null
        }
        Update: {
          ai_model?: string | null
          created_at?: string | null
          dependencies?: Json | null
          documentation?: string
          file_path?: string
          file_type?: string
          generated_at?: string | null
          generated_by?: string | null
          id?: string
          key_functions?: Json | null
          summary?: string | null
          updated_at?: string | null
          version?: number | null
        }
        Relationships: []
      }
      company_events: {
        Row: {
          created_at: string | null
          created_by: string | null
          department: string | null
          description: string | null
          event_date: string
          event_type: string
          id: string
          title: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          department?: string | null
          description?: string | null
          event_date: string
          event_type: string
          id?: string
          title: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          department?: string | null
          description?: string | null
          event_date?: string
          event_type?: string
          id?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      desadv_messages: {
        Row: {
          bc_document_id: string
          bc_document_number: string
          bc_last_modified: string | null
          carrier_name: string | null
          consignee_address: string | null
          consignee_gln: string | null
          consignee_name: string
          created_at: string | null
          created_by: string | null
          delivery_date: string | null
          despatch_advice_number: string
          despatch_date: string
          edi_raw_data: string | null
          eudr_dds_id: string | null
          eudr_lot_id: string | null
          gross_weight_kg: number | null
          id: string
          line_items: Json
          net_weight_kg: number | null
          notes: string | null
          number_of_packages: number | null
          processed: boolean | null
          processed_at: string | null
          shipment_id: string | null
          status: string
          supplier_address: string | null
          supplier_gln: string | null
          supplier_name: string
          sync_status: string | null
          synced_at: string | null
          tracking_number: string | null
          transport_mode: string | null
          updated_at: string | null
        }
        Insert: {
          bc_document_id: string
          bc_document_number: string
          bc_last_modified?: string | null
          carrier_name?: string | null
          consignee_address?: string | null
          consignee_gln?: string | null
          consignee_name: string
          created_at?: string | null
          created_by?: string | null
          delivery_date?: string | null
          despatch_advice_number: string
          despatch_date: string
          edi_raw_data?: string | null
          eudr_dds_id?: string | null
          eudr_lot_id?: string | null
          gross_weight_kg?: number | null
          id?: string
          line_items?: Json
          net_weight_kg?: number | null
          notes?: string | null
          number_of_packages?: number | null
          processed?: boolean | null
          processed_at?: string | null
          shipment_id?: string | null
          status?: string
          supplier_address?: string | null
          supplier_gln?: string | null
          supplier_name: string
          sync_status?: string | null
          synced_at?: string | null
          tracking_number?: string | null
          transport_mode?: string | null
          updated_at?: string | null
        }
        Update: {
          bc_document_id?: string
          bc_document_number?: string
          bc_last_modified?: string | null
          carrier_name?: string | null
          consignee_address?: string | null
          consignee_gln?: string | null
          consignee_name?: string
          created_at?: string | null
          created_by?: string | null
          delivery_date?: string | null
          despatch_advice_number?: string
          despatch_date?: string
          edi_raw_data?: string | null
          eudr_dds_id?: string | null
          eudr_lot_id?: string | null
          gross_weight_kg?: number | null
          id?: string
          line_items?: Json
          net_weight_kg?: number | null
          notes?: string | null
          number_of_packages?: number | null
          processed?: boolean | null
          processed_at?: string | null
          shipment_id?: string | null
          status?: string
          supplier_address?: string | null
          supplier_gln?: string | null
          supplier_name?: string
          sync_status?: string | null
          synced_at?: string | null
          tracking_number?: string | null
          transport_mode?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "desadv_messages_eudr_dds_id_fkey"
            columns: ["eudr_dds_id"]
            isOneToOne: false
            referencedRelation: "eudr_dds_statements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desadv_messages_eudr_dds_id_fkey"
            columns: ["eudr_dds_id"]
            isOneToOne: false
            referencedRelation: "eudr_lot_document_info"
            referencedColumns: ["dds_id"]
          },
          {
            foreignKeyName: "desadv_messages_eudr_lot_id_fkey"
            columns: ["eudr_lot_id"]
            isOneToOne: false
            referencedRelation: "eudr_lot_document_info"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "desadv_messages_eudr_lot_id_fkey"
            columns: ["eudr_lot_id"]
            isOneToOne: false
            referencedRelation: "eudr_lots"
            referencedColumns: ["id"]
          },
        ]
      }
      doctor_visits: {
        Row: {
          created_at: string | null
          end_time: string
          id: string
          reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          start_time: string
          status: Database["public"]["Enums"]["vacation_status"] | null
          updated_at: string | null
          user_id: string
          visit_date: string
        }
        Insert: {
          created_at?: string | null
          end_time: string
          id?: string
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_time: string
          status?: Database["public"]["Enums"]["vacation_status"] | null
          updated_at?: string | null
          user_id: string
          visit_date: string
        }
        Update: {
          created_at?: string | null
          end_time?: string
          id?: string
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_time?: string
          status?: Database["public"]["Enums"]["vacation_status"] | null
          updated_at?: string | null
          user_id?: string
          visit_date?: string
        }
        Relationships: []
      }
      edge_function_logs: {
        Row: {
          context: Json | null
          created_at: string
          duration_ms: number | null
          execution_id: string | null
          function_name: string
          id: string
          log_level: string
          message: string
          user_id: string | null
        }
        Insert: {
          context?: Json | null
          created_at?: string
          duration_ms?: number | null
          execution_id?: string | null
          function_name: string
          id?: string
          log_level: string
          message: string
          user_id?: string | null
        }
        Update: {
          context?: Json | null
          created_at?: string
          duration_ms?: number | null
          execution_id?: string | null
          function_name?: string
          id?: string
          log_level?: string
          message?: string
          user_id?: string | null
        }
        Relationships: []
      }
      edge_function_logs_archive: {
        Row: {
          context: Json | null
          created_at: string
          duration_ms: number | null
          execution_id: string | null
          function_name: string
          id: string
          log_level: string
          message: string
          user_id: string | null
        }
        Insert: {
          context?: Json | null
          created_at?: string
          duration_ms?: number | null
          execution_id?: string | null
          function_name: string
          id?: string
          log_level: string
          message: string
          user_id?: string | null
        }
        Update: {
          context?: Json | null
          created_at?: string
          duration_ms?: number | null
          execution_id?: string | null
          function_name?: string
          id?: string
          log_level?: string
          message?: string
          user_id?: string | null
        }
        Relationships: []
      }
      eudr_consumption_log: {
        Row: {
          consumption_date: string | null
          dds_id: string
          id: string
          lot_id: string | null
          notes: string | null
          quantity_consumed_kg: number
          reference_document: string | null
        }
        Insert: {
          consumption_date?: string | null
          dds_id: string
          id?: string
          lot_id?: string | null
          notes?: string | null
          quantity_consumed_kg: number
          reference_document?: string | null
        }
        Update: {
          consumption_date?: string | null
          dds_id?: string
          id?: string
          lot_id?: string | null
          notes?: string | null
          quantity_consumed_kg?: number
          reference_document?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "eudr_consumption_log_dds_id_fkey"
            columns: ["dds_id"]
            isOneToOne: false
            referencedRelation: "eudr_dds_statements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eudr_consumption_log_dds_id_fkey"
            columns: ["dds_id"]
            isOneToOne: false
            referencedRelation: "eudr_lot_document_info"
            referencedColumns: ["dds_id"]
          },
          {
            foreignKeyName: "eudr_consumption_log_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "eudr_lot_document_info"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "eudr_consumption_log_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "eudr_lots"
            referencedColumns: ["id"]
          },
        ]
      }
      eudr_dds_audit: {
        Row: {
          changed_at: string | null
          changed_by: string | null
          created_at: string | null
          dds_id: string
          id: string
          new_remaining: number
          notes: string | null
          operation: string
          previous_remaining: number
          quantity_change: number
          reference_lot_id: string | null
        }
        Insert: {
          changed_at?: string | null
          changed_by?: string | null
          created_at?: string | null
          dds_id: string
          id?: string
          new_remaining: number
          notes?: string | null
          operation: string
          previous_remaining: number
          quantity_change: number
          reference_lot_id?: string | null
        }
        Update: {
          changed_at?: string | null
          changed_by?: string | null
          created_at?: string | null
          dds_id?: string
          id?: string
          new_remaining?: number
          notes?: string | null
          operation?: string
          previous_remaining?: number
          quantity_change?: number
          reference_lot_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "eudr_dds_audit_dds_id_fkey"
            columns: ["dds_id"]
            isOneToOne: false
            referencedRelation: "eudr_dds_statements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eudr_dds_audit_dds_id_fkey"
            columns: ["dds_id"]
            isOneToOne: false
            referencedRelation: "eudr_lot_document_info"
            referencedColumns: ["dds_id"]
          },
          {
            foreignKeyName: "eudr_dds_audit_reference_lot_id_fkey"
            columns: ["reference_lot_id"]
            isOneToOne: false
            referencedRelation: "eudr_lot_document_info"
            referencedColumns: ["lot_id"]
          },
          {
            foreignKeyName: "eudr_dds_audit_reference_lot_id_fkey"
            columns: ["reference_lot_id"]
            isOneToOne: false
            referencedRelation: "eudr_lots"
            referencedColumns: ["id"]
          },
        ]
      }
      eudr_dds_statements: {
        Row: {
          can_reuse: boolean | null
          created_at: string | null
          created_by: string | null
          customs_field_code: string | null
          dds_reference_number: string
          document_footer_text: string | null
          first_processing_date: string
          harvest_country: string
          id: string
          notes: string | null
          operator_address: string | null
          operator_name: string
          paper_grade: string | null
          reference_month: number | null
          reference_year: number | null
          remaining_quantity_kg: number
          risk_class: string | null
          species: string
          status: string
          submission_date: string
          total_quantity_kg: number
          updated_at: string | null
          verification_number: string | null
        }
        Insert: {
          can_reuse?: boolean | null
          created_at?: string | null
          created_by?: string | null
          customs_field_code?: string | null
          dds_reference_number: string
          document_footer_text?: string | null
          first_processing_date: string
          harvest_country: string
          id?: string
          notes?: string | null
          operator_address?: string | null
          operator_name: string
          paper_grade?: string | null
          reference_month?: number | null
          reference_year?: number | null
          remaining_quantity_kg: number
          risk_class?: string | null
          species: string
          status?: string
          submission_date: string
          total_quantity_kg: number
          updated_at?: string | null
          verification_number?: string | null
        }
        Update: {
          can_reuse?: boolean | null
          created_at?: string | null
          created_by?: string | null
          customs_field_code?: string | null
          dds_reference_number?: string
          document_footer_text?: string | null
          first_processing_date?: string
          harvest_country?: string
          id?: string
          notes?: string | null
          operator_address?: string | null
          operator_name?: string
          paper_grade?: string | null
          reference_month?: number | null
          reference_year?: number | null
          remaining_quantity_kg?: number
          risk_class?: string | null
          species?: string
          status?: string
          submission_date?: string
          total_quantity_kg?: number
          updated_at?: string | null
          verification_number?: string | null
        }
        Relationships: []
      }
      eudr_documents: {
        Row: {
          document_type: string
          expiry_date: string | null
          file_hash: string | null
          file_name: string
          file_path: string | null
          file_url: string | null
          id: string
          notes: string | null
          related_entity_id: string
          related_entity_type: string
          upload_date: string | null
          uploaded_by: string | null
        }
        Insert: {
          document_type: string
          expiry_date?: string | null
          file_hash?: string | null
          file_name: string
          file_path?: string | null
          file_url?: string | null
          id?: string
          notes?: string | null
          related_entity_id: string
          related_entity_type: string
          upload_date?: string | null
          uploaded_by?: string | null
        }
        Update: {
          document_type?: string
          expiry_date?: string | null
          file_hash?: string | null
          file_name?: string
          file_path?: string | null
          file_url?: string | null
          id?: string
          notes?: string | null
          related_entity_id?: string
          related_entity_type?: string
          upload_date?: string | null
          uploaded_by?: string | null
        }
        Relationships: []
      }
      eudr_geodata: {
        Row: {
          area_hectares: number
          coordinates: Json
          country: string
          created_at: string | null
          dds_id: string
          geometry_type: string
          id: string
          latitude: number | null
          longitude: number | null
          plot_identifier: string
          region: string | null
          updated_at: string | null
        }
        Insert: {
          area_hectares: number
          coordinates: Json
          country: string
          created_at?: string | null
          dds_id: string
          geometry_type: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          plot_identifier: string
          region?: string | null
          updated_at?: string | null
        }
        Update: {
          area_hectares?: number
          coordinates?: Json
          country?: string
          created_at?: string | null
          dds_id?: string
          geometry_type?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          plot_identifier?: string
          region?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "eudr_geodata_dds_id_fkey"
            columns: ["dds_id"]
            isOneToOne: false
            referencedRelation: "eudr_dds_statements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eudr_geodata_dds_id_fkey"
            columns: ["dds_id"]
            isOneToOne: false
            referencedRelation: "eudr_lot_document_info"
            referencedColumns: ["dds_id"]
          },
        ]
      }
      eudr_lots: {
        Row: {
          bc_external_batch_captured: boolean | null
          bc_external_batch_date: string | null
          c717_reference: string | null
          c717_submitted: boolean | null
          created_at: string | null
          created_by: string | null
          customs_clearance_date: string | null
          customs_cleared: boolean | null
          dds_id: string
          delivery_number: string | null
          dms_link: string | null
          document_hash: string | null
          fsc_certificate_expiry: string | null
          fsc_certificate_number: string | null
          geodata_document_path: string | null
          geodata_document_type: string | null
          geodata_uploaded_at: string | null
          geodata_uploaded_by: string | null
          goods_receipt_date: string | null
          goods_receipt_number: string | null
          id: string
          lot_number: string
          notes: string | null
          paper_grade: string | null
          product_id: string
          purchase_date: string
          purchase_order_number: string | null
          quantity_kg: number
          status: string | null
          supplier_country: string
          supplier_name: string
          updated_at: string | null
          y129_declared: boolean | null
        }
        Insert: {
          bc_external_batch_captured?: boolean | null
          bc_external_batch_date?: string | null
          c717_reference?: string | null
          c717_submitted?: boolean | null
          created_at?: string | null
          created_by?: string | null
          customs_clearance_date?: string | null
          customs_cleared?: boolean | null
          dds_id: string
          delivery_number?: string | null
          dms_link?: string | null
          document_hash?: string | null
          fsc_certificate_expiry?: string | null
          fsc_certificate_number?: string | null
          geodata_document_path?: string | null
          geodata_document_type?: string | null
          geodata_uploaded_at?: string | null
          geodata_uploaded_by?: string | null
          goods_receipt_date?: string | null
          goods_receipt_number?: string | null
          id?: string
          lot_number: string
          notes?: string | null
          paper_grade?: string | null
          product_id: string
          purchase_date: string
          purchase_order_number?: string | null
          quantity_kg: number
          status?: string | null
          supplier_country: string
          supplier_name: string
          updated_at?: string | null
          y129_declared?: boolean | null
        }
        Update: {
          bc_external_batch_captured?: boolean | null
          bc_external_batch_date?: string | null
          c717_reference?: string | null
          c717_submitted?: boolean | null
          created_at?: string | null
          created_by?: string | null
          customs_clearance_date?: string | null
          customs_cleared?: boolean | null
          dds_id?: string
          delivery_number?: string | null
          dms_link?: string | null
          document_hash?: string | null
          fsc_certificate_expiry?: string | null
          fsc_certificate_number?: string | null
          geodata_document_path?: string | null
          geodata_document_type?: string | null
          geodata_uploaded_at?: string | null
          geodata_uploaded_by?: string | null
          goods_receipt_date?: string | null
          goods_receipt_number?: string | null
          id?: string
          lot_number?: string
          notes?: string | null
          paper_grade?: string | null
          product_id?: string
          purchase_date?: string
          purchase_order_number?: string | null
          quantity_kg?: number
          status?: string | null
          supplier_country?: string
          supplier_name?: string
          updated_at?: string | null
          y129_declared?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "eudr_lots_dds_id_fkey"
            columns: ["dds_id"]
            isOneToOne: false
            referencedRelation: "eudr_dds_statements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eudr_lots_dds_id_fkey"
            columns: ["dds_id"]
            isOneToOne: false
            referencedRelation: "eudr_lot_document_info"
            referencedColumns: ["dds_id"]
          },
          {
            foreignKeyName: "eudr_lots_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "eudr_lot_document_info"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "eudr_lots_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "eudr_products"
            referencedColumns: ["id"]
          },
        ]
      }
      eudr_products: {
        Row: {
          article_number: string
          certificate_text: string | null
          cn_code: string
          created_at: string | null
          description: string
          document_text: string | null
          eudr_compliance_note: string | null
          external_batch_number: string | null
          hs_code: string
          id: string
          is_active: boolean | null
          is_ex_position: boolean | null
          national_code: string | null
          paper_grade: string | null
          product_category: string
          requires_external_batch: boolean | null
          requires_y129: boolean | null
          taric_code: string
          updated_at: string | null
        }
        Insert: {
          article_number: string
          certificate_text?: string | null
          cn_code: string
          created_at?: string | null
          description: string
          document_text?: string | null
          eudr_compliance_note?: string | null
          external_batch_number?: string | null
          hs_code: string
          id?: string
          is_active?: boolean | null
          is_ex_position?: boolean | null
          national_code?: string | null
          paper_grade?: string | null
          product_category: string
          requires_external_batch?: boolean | null
          requires_y129?: boolean | null
          taric_code: string
          updated_at?: string | null
        }
        Update: {
          article_number?: string
          certificate_text?: string | null
          cn_code?: string
          created_at?: string | null
          description?: string
          document_text?: string | null
          eudr_compliance_note?: string | null
          external_batch_number?: string | null
          hs_code?: string
          id?: string
          is_active?: boolean | null
          is_ex_position?: boolean | null
          national_code?: string | null
          paper_grade?: string | null
          product_category?: string
          requires_external_batch?: boolean | null
          requires_y129?: boolean | null
          taric_code?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      expense_approvals: {
        Row: {
          approver_id: string
          created_at: string | null
          expense_id: string
          id: string
          notes: string | null
          status: string
          updated_at: string | null
        }
        Insert: {
          approver_id: string
          created_at?: string | null
          expense_id: string
          id?: string
          notes?: string | null
          status?: string
          updated_at?: string | null
        }
        Update: {
          approver_id?: string
          created_at?: string | null
          expense_id?: string
          id?: string
          notes?: string | null
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expense_approvals_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "travel_expenses"
            referencedColumns: ["id"]
          },
        ]
      }
      flexitime_records: {
        Row: {
          created_at: string | null
          date: string
          description: string | null
          hours: number
          id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["vacation_status"] | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          date: string
          description?: string | null
          hours: number
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["vacation_status"] | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          date?: string
          description?: string | null
          hours?: number
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["vacation_status"] | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      integration_diagnostics: {
        Row: {
          check_type: string
          checked_at: string
          checked_by: string | null
          component: string
          details: Json | null
          id: string
          message: string
          status: string
        }
        Insert: {
          check_type: string
          checked_at?: string
          checked_by?: string | null
          component: string
          details?: Json | null
          id?: string
          message: string
          status: string
        }
        Update: {
          check_type?: string
          checked_at?: string
          checked_by?: string | null
          component?: string
          details?: Json | null
          id?: string
          message?: string
          status?: string
        }
        Relationships: []
      }
      inventory_sync_logs: {
        Row: {
          article_number: string
          error_message: string | null
          id: string
          new_quantity: number | null
          old_quantity: number | null
          product_id: string | null
          source_system: string
          status: string
          sync_direction: string
          synced_at: string
          synced_by: string | null
        }
        Insert: {
          article_number: string
          error_message?: string | null
          id?: string
          new_quantity?: number | null
          old_quantity?: number | null
          product_id?: string | null
          source_system: string
          status?: string
          sync_direction: string
          synced_at?: string
          synced_by?: string | null
        }
        Update: {
          article_number?: string
          error_message?: string | null
          id?: string
          new_quantity?: number | null
          old_quantity?: number | null
          product_id?: string | null
          source_system?: string
          status?: string
          sync_direction?: string
          synced_at?: string
          synced_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_sync_logs_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string | null
          id: string
          message: string
          read: boolean | null
          read_at: string | null
          related_id: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          message: string
          read?: boolean | null
          read_at?: string | null
          related_id?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          message?: string
          read?: boolean | null
          read_at?: string | null
          related_id?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_reconciliation: {
        Row: {
          ai_analysis: Json | null
          anomalies_detected: Json | null
          commissions: number | null
          created_at: string | null
          currency: string | null
          gross_sales: number | null
          id: string
          import_file_path: string | null
          net_payout: number | null
          notes: string | null
          payout_date: string | null
          payout_status: string | null
          platform_fees: number | null
          platform_name: string
          raw_data: Json | null
          reconciled_at: string | null
          reconciled_by: string | null
          reconciliation_period_end: string
          reconciliation_period_start: string
          refunds: number | null
          shipping_fees: number | null
          total_orders: number | null
          transaction_fees: number | null
          updated_at: string | null
        }
        Insert: {
          ai_analysis?: Json | null
          anomalies_detected?: Json | null
          commissions?: number | null
          created_at?: string | null
          currency?: string | null
          gross_sales?: number | null
          id?: string
          import_file_path?: string | null
          net_payout?: number | null
          notes?: string | null
          payout_date?: string | null
          payout_status?: string | null
          platform_fees?: number | null
          platform_name: string
          raw_data?: Json | null
          reconciled_at?: string | null
          reconciled_by?: string | null
          reconciliation_period_end: string
          reconciliation_period_start: string
          refunds?: number | null
          shipping_fees?: number | null
          total_orders?: number | null
          transaction_fees?: number | null
          updated_at?: string | null
        }
        Update: {
          ai_analysis?: Json | null
          anomalies_detected?: Json | null
          commissions?: number | null
          created_at?: string | null
          currency?: string | null
          gross_sales?: number | null
          id?: string
          import_file_path?: string | null
          net_payout?: number | null
          notes?: string | null
          payout_date?: string | null
          payout_status?: string | null
          platform_fees?: number | null
          platform_name?: string
          raw_data?: Json | null
          reconciled_at?: string | null
          reconciled_by?: string | null
          reconciliation_period_end?: string
          reconciliation_period_start?: string
          refunds?: number | null
          shipping_fees?: number | null
          total_orders?: number | null
          transaction_fees?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      product_pricing_catalog: {
        Row: {
          article_number: string
          category: string | null
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          product_name: string
          unit_price: number
          updated_at: string | null
        }
        Insert: {
          article_number: string
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          product_name: string
          unit_price: number
          updated_at?: string | null
        }
        Update: {
          article_number?: string
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          product_name?: string
          unit_price?: number
          updated_at?: string | null
        }
        Relationships: []
      }
      product_units: {
        Row: {
          article_number: string
          created_at: string | null
          gtin: string | null
          height_cm: number | null
          id: string
          is_active: boolean | null
          is_default_unit: boolean | null
          length_cm: number | null
          packaging_code: string | null
          packaging_description: string | null
          packaging_type: string | null
          product_id: string | null
          quantity_per_unit: number
          quantity_rounding_precision: number | null
          unit_code: string
          updated_at: string | null
          volume_cm3: number | null
          weight_g: number | null
          width_cm: number | null
        }
        Insert: {
          article_number: string
          created_at?: string | null
          gtin?: string | null
          height_cm?: number | null
          id?: string
          is_active?: boolean | null
          is_default_unit?: boolean | null
          length_cm?: number | null
          packaging_code?: string | null
          packaging_description?: string | null
          packaging_type?: string | null
          product_id?: string | null
          quantity_per_unit?: number
          quantity_rounding_precision?: number | null
          unit_code: string
          updated_at?: string | null
          volume_cm3?: number | null
          weight_g?: number | null
          width_cm?: number | null
        }
        Update: {
          article_number?: string
          created_at?: string | null
          gtin?: string | null
          height_cm?: number | null
          id?: string
          is_active?: boolean | null
          is_default_unit?: boolean | null
          length_cm?: number | null
          packaging_code?: string | null
          packaging_description?: string | null
          packaging_type?: string | null
          product_id?: string | null
          quantity_per_unit?: number
          quantity_rounding_precision?: number | null
          unit_code?: string
          updated_at?: string | null
          volume_cm3?: number | null
          weight_g?: number | null
          width_cm?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "product_units_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          article_number: string
          base_unit_of_measure: string | null
          bc_item_id: string
          bc_last_modified: string | null
          category: string | null
          created_at: string | null
          description: string | null
          features: Json | null
          id: string
          image_url: string | null
          inventory_quantity: number | null
          is_active: boolean | null
          name: string
          sizes: Json | null
          synced_at: string | null
          type: string | null
          unit_price: number | null
          updated_at: string | null
          usage: string | null
        }
        Insert: {
          article_number: string
          base_unit_of_measure?: string | null
          bc_item_id: string
          bc_last_modified?: string | null
          category?: string | null
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          image_url?: string | null
          inventory_quantity?: number | null
          is_active?: boolean | null
          name: string
          sizes?: Json | null
          synced_at?: string | null
          type?: string | null
          unit_price?: number | null
          updated_at?: string | null
          usage?: string | null
        }
        Update: {
          article_number?: string
          base_unit_of_measure?: string | null
          bc_item_id?: string
          bc_last_modified?: string | null
          category?: string | null
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          image_url?: string | null
          inventory_quantity?: number | null
          is_active?: boolean | null
          name?: string
          sizes?: Json | null
          synced_at?: string | null
          type?: string | null
          unit_price?: number | null
          updated_at?: string | null
          usage?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          accessibility_contrast: number | null
          accessibility_font_size: number | null
          accessibility_screen_reader: boolean | null
          ai_suggestions_enabled: boolean | null
          auto_approve_expenses: boolean | null
          auto_approve_flextime: boolean | null
          auto_approve_vacation: boolean | null
          avatar_url: string | null
          background_media_type: string | null
          background_media_url: string | null
          bio: string | null
          cover_photo_url: string | null
          created_at: string
          custom_url: string | null
          department: string
          department_type: string | null
          full_name: string
          gamification_badges: Json | null
          gamification_progress: number | null
          id: string
          language: string | null
          notification_email: boolean | null
          notification_push: boolean | null
          notification_sms: boolean | null
          personnel_number: string | null
          privacy_blocked_users: Json | null
          privacy_hide_profile: boolean | null
          public_profile: boolean | null
          region: string | null
          secondary_email: string | null
          status: string | null
          theme_color: string | null
          two_factor_enabled: boolean | null
          updated_at: string
          username: string | null
        }
        Insert: {
          accessibility_contrast?: number | null
          accessibility_font_size?: number | null
          accessibility_screen_reader?: boolean | null
          ai_suggestions_enabled?: boolean | null
          auto_approve_expenses?: boolean | null
          auto_approve_flextime?: boolean | null
          auto_approve_vacation?: boolean | null
          avatar_url?: string | null
          background_media_type?: string | null
          background_media_url?: string | null
          bio?: string | null
          cover_photo_url?: string | null
          created_at?: string
          custom_url?: string | null
          department: string
          department_type?: string | null
          full_name: string
          gamification_badges?: Json | null
          gamification_progress?: number | null
          id: string
          language?: string | null
          notification_email?: boolean | null
          notification_push?: boolean | null
          notification_sms?: boolean | null
          personnel_number?: string | null
          privacy_blocked_users?: Json | null
          privacy_hide_profile?: boolean | null
          public_profile?: boolean | null
          region?: string | null
          secondary_email?: string | null
          status?: string | null
          theme_color?: string | null
          two_factor_enabled?: boolean | null
          updated_at?: string
          username?: string | null
        }
        Update: {
          accessibility_contrast?: number | null
          accessibility_font_size?: number | null
          accessibility_screen_reader?: boolean | null
          ai_suggestions_enabled?: boolean | null
          auto_approve_expenses?: boolean | null
          auto_approve_flextime?: boolean | null
          auto_approve_vacation?: boolean | null
          avatar_url?: string | null
          background_media_type?: string | null
          background_media_url?: string | null
          bio?: string | null
          cover_photo_url?: string | null
          created_at?: string
          custom_url?: string | null
          department?: string
          department_type?: string | null
          full_name?: string
          gamification_badges?: Json | null
          gamification_progress?: number | null
          id?: string
          language?: string | null
          notification_email?: boolean | null
          notification_push?: boolean | null
          notification_sms?: boolean | null
          personnel_number?: string | null
          privacy_blocked_users?: Json | null
          privacy_hide_profile?: boolean | null
          public_profile?: boolean | null
          region?: string | null
          secondary_email?: string | null
          status?: string | null
          theme_color?: string | null
          two_factor_enabled?: boolean | null
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      reconciliation_records: {
        Row: {
          created_at: string | null
          discrepancies: Json | null
          id: string
          net_amount: number | null
          notes: string | null
          payment_status: string | null
          platform: string
          reconciled_at: string | null
          reconciled_by: string | null
          reconciliation_date: string
          tenant_name: string
          total_fees: number | null
          total_sales: number | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          discrepancies?: Json | null
          id?: string
          net_amount?: number | null
          notes?: string | null
          payment_status?: string | null
          platform: string
          reconciled_at?: string | null
          reconciled_by?: string | null
          reconciliation_date: string
          tenant_name: string
          total_fees?: number | null
          total_sales?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          discrepancies?: Json | null
          id?: string
          net_amount?: number | null
          notes?: string | null
          payment_status?: string | null
          platform?: string
          reconciled_at?: string | null
          reconciled_by?: string | null
          reconciliation_date?: string
          tenant_name?: string
          total_fees?: number | null
          total_sales?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      security_scan_results: {
        Row: {
          created_at: string
          critical_findings: number
          findings_summary: Json | null
          high_findings: number
          id: string
          low_findings: number
          medium_findings: number
          scan_date: string
          scan_duration_ms: number | null
          scan_type: string
          total_findings: number
          triggered_by: string | null
        }
        Insert: {
          created_at?: string
          critical_findings?: number
          findings_summary?: Json | null
          high_findings?: number
          id?: string
          low_findings?: number
          medium_findings?: number
          scan_date?: string
          scan_duration_ms?: number | null
          scan_type?: string
          total_findings?: number
          triggered_by?: string | null
        }
        Update: {
          created_at?: string
          critical_findings?: number
          findings_summary?: Json | null
          high_findings?: number
          id?: string
          low_findings?: number
          medium_findings?: number
          scan_date?: string
          scan_duration_ms?: number | null
          scan_type?: string
          total_findings?: number
          triggered_by?: string | null
        }
        Relationships: []
      }
      sendcloud_cabinet_inventory: {
        Row: {
          article_number: string
          bin_code: string | null
          created_at: string | null
          current_quantity: number
          id: string
          last_restocked_at: string | null
          last_restocked_by: string | null
          last_restocked_quantity: number | null
          location_code: string
          max_quantity: number
          min_quantity: number
          needs_restocking: boolean | null
          product_id: string | null
          product_name: string
          unit_of_measure: string
          updated_at: string | null
        }
        Insert: {
          article_number: string
          bin_code?: string | null
          created_at?: string | null
          current_quantity?: number
          id?: string
          last_restocked_at?: string | null
          last_restocked_by?: string | null
          last_restocked_quantity?: number | null
          location_code?: string
          max_quantity?: number
          min_quantity?: number
          needs_restocking?: boolean | null
          product_id?: string | null
          product_name: string
          unit_of_measure?: string
          updated_at?: string | null
        }
        Update: {
          article_number?: string
          bin_code?: string | null
          created_at?: string | null
          current_quantity?: number
          id?: string
          last_restocked_at?: string | null
          last_restocked_by?: string | null
          last_restocked_quantity?: number | null
          location_code?: string
          max_quantity?: number
          min_quantity?: number
          needs_restocking?: boolean | null
          product_id?: string | null
          product_name?: string
          unit_of_measure?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sendcloud_cabinet_inventory_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      sendcloud_shipments: {
        Row: {
          actual_delivery_date: string | null
          address_to: Json | null
          carrier_code: string | null
          carrier_name: string | null
          country_from: string | null
          country_to: string | null
          created_at: string | null
          currency: string | null
          error_message: string | null
          estimated_delivery_date: string | null
          id: string
          label_format: string | null
          label_url: string | null
          metadata: Json | null
          order_number: string
          parcel_id: string | null
          parcel_items: Json | null
          sendcloud_shipment_id: string
          shipment_date: string | null
          shipping_cost: number | null
          shopify_order_id: string | null
          status: string
          tracking_number: string | null
          tracking_url: string | null
          updated_at: string | null
          weight_kg: number | null
        }
        Insert: {
          actual_delivery_date?: string | null
          address_to?: Json | null
          carrier_code?: string | null
          carrier_name?: string | null
          country_from?: string | null
          country_to?: string | null
          created_at?: string | null
          currency?: string | null
          error_message?: string | null
          estimated_delivery_date?: string | null
          id?: string
          label_format?: string | null
          label_url?: string | null
          metadata?: Json | null
          order_number: string
          parcel_id?: string | null
          parcel_items?: Json | null
          sendcloud_shipment_id: string
          shipment_date?: string | null
          shipping_cost?: number | null
          shopify_order_id?: string | null
          status?: string
          tracking_number?: string | null
          tracking_url?: string | null
          updated_at?: string | null
          weight_kg?: number | null
        }
        Update: {
          actual_delivery_date?: string | null
          address_to?: Json | null
          carrier_code?: string | null
          carrier_name?: string | null
          country_from?: string | null
          country_to?: string | null
          created_at?: string | null
          currency?: string | null
          error_message?: string | null
          estimated_delivery_date?: string | null
          id?: string
          label_format?: string | null
          label_url?: string | null
          metadata?: Json | null
          order_number?: string
          parcel_id?: string | null
          parcel_items?: Json | null
          sendcloud_shipment_id?: string
          shipment_date?: string | null
          shipping_cost?: number | null
          shopify_order_id?: string | null
          status?: string
          tracking_number?: string | null
          tracking_url?: string | null
          updated_at?: string | null
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sendcloud_shipments_shopify_order_id_fkey"
            columns: ["shopify_order_id"]
            isOneToOne: false
            referencedRelation: "shopify_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      shadow_data: {
        Row: {
          bc_etag: string | null
          created_at: string | null
          data: Json
          entity_id: string
          entity_type: string
          id: string
          mandant_id: string
          source_modified_at: string | null
          sync_mapping_id: string | null
          synced_at: string | null
          updated_at: string | null
        }
        Insert: {
          bc_etag?: string | null
          created_at?: string | null
          data: Json
          entity_id: string
          entity_type: string
          id?: string
          mandant_id: string
          source_modified_at?: string | null
          sync_mapping_id?: string | null
          synced_at?: string | null
          updated_at?: string | null
        }
        Update: {
          bc_etag?: string | null
          created_at?: string | null
          data?: Json
          entity_id?: string
          entity_type?: string
          id?: string
          mandant_id?: string
          source_modified_at?: string | null
          sync_mapping_id?: string | null
          synced_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shadow_data_mandant_id_fkey"
            columns: ["mandant_id"]
            isOneToOne: false
            referencedRelation: "shadow_mandants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shadow_data_sync_mapping_id_fkey"
            columns: ["sync_mapping_id"]
            isOneToOne: false
            referencedRelation: "shadow_sync_mappings"
            referencedColumns: ["id"]
          },
        ]
      }
      shadow_mandants: {
        Row: {
          bc_company_id: string | null
          bc_tenant_id: string | null
          config: Json | null
          created_at: string | null
          environment_type: string
          id: string
          is_primary: boolean | null
          last_sync_at: string | null
          mandant_code: string
          mandant_name: string
          migration_completed_at: string | null
          migration_started_at: string | null
          migration_status: string | null
          sync_direction: string | null
          sync_enabled: boolean | null
          updated_at: string | null
        }
        Insert: {
          bc_company_id?: string | null
          bc_tenant_id?: string | null
          config?: Json | null
          created_at?: string | null
          environment_type: string
          id?: string
          is_primary?: boolean | null
          last_sync_at?: string | null
          mandant_code: string
          mandant_name: string
          migration_completed_at?: string | null
          migration_started_at?: string | null
          migration_status?: string | null
          sync_direction?: string | null
          sync_enabled?: boolean | null
          updated_at?: string | null
        }
        Update: {
          bc_company_id?: string | null
          bc_tenant_id?: string | null
          config?: Json | null
          created_at?: string | null
          environment_type?: string
          id?: string
          is_primary?: boolean | null
          last_sync_at?: string | null
          mandant_code?: string
          mandant_name?: string
          migration_completed_at?: string | null
          migration_started_at?: string | null
          migration_status?: string | null
          sync_direction?: string | null
          sync_enabled?: boolean | null
          updated_at?: string | null
        }
        Relationships: []
      }
      shadow_sync_logs: {
        Row: {
          completed_at: string | null
          details: Json | null
          duration_ms: number | null
          entity_type: string | null
          error_message: string | null
          id: string
          mandant_id: string | null
          mapping_id: string | null
          records_created: number | null
          records_failed: number | null
          records_processed: number | null
          records_updated: number | null
          started_at: string | null
          status: string
          sync_type: string
        }
        Insert: {
          completed_at?: string | null
          details?: Json | null
          duration_ms?: number | null
          entity_type?: string | null
          error_message?: string | null
          id?: string
          mandant_id?: string | null
          mapping_id?: string | null
          records_created?: number | null
          records_failed?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string | null
          status: string
          sync_type: string
        }
        Update: {
          completed_at?: string | null
          details?: Json | null
          duration_ms?: number | null
          entity_type?: string | null
          error_message?: string | null
          id?: string
          mandant_id?: string | null
          mapping_id?: string | null
          records_created?: number | null
          records_failed?: number | null
          records_processed?: number | null
          records_updated?: number | null
          started_at?: string | null
          status?: string
          sync_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "shadow_sync_logs_mandant_id_fkey"
            columns: ["mandant_id"]
            isOneToOne: false
            referencedRelation: "shadow_mandants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shadow_sync_logs_mapping_id_fkey"
            columns: ["mapping_id"]
            isOneToOne: false
            referencedRelation: "shadow_sync_mappings"
            referencedColumns: ["id"]
          },
        ]
      }
      shadow_sync_mappings: {
        Row: {
          created_at: string | null
          entity_type: string
          field_mapping: Json | null
          filter_criteria: Json | null
          id: string
          is_active: boolean | null
          last_sync_at: string | null
          last_sync_status: string | null
          records_synced: number | null
          source_mandant_id: string
          sync_direction: string
          sync_interval_minutes: number | null
          target_mandant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          entity_type: string
          field_mapping?: Json | null
          filter_criteria?: Json | null
          id?: string
          is_active?: boolean | null
          last_sync_at?: string | null
          last_sync_status?: string | null
          records_synced?: number | null
          source_mandant_id: string
          sync_direction: string
          sync_interval_minutes?: number | null
          target_mandant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          entity_type?: string
          field_mapping?: Json | null
          filter_criteria?: Json | null
          id?: string
          is_active?: boolean | null
          last_sync_at?: string | null
          last_sync_status?: string | null
          records_synced?: number | null
          source_mandant_id?: string
          sync_direction?: string
          sync_interval_minutes?: number | null
          target_mandant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shadow_sync_mappings_source_mandant_id_fkey"
            columns: ["source_mandant_id"]
            isOneToOne: false
            referencedRelation: "shadow_mandants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shadow_sync_mappings_target_mandant_id_fkey"
            columns: ["target_mandant_id"]
            isOneToOne: false
            referencedRelation: "shadow_mandants"
            referencedColumns: ["id"]
          },
        ]
      }
      shopify_orders: {
        Row: {
          bc_order_number: string | null
          bc_sync_attempts: number | null
          bc_sync_error: string | null
          bc_sync_status: string | null
          billing_address: Json | null
          created_at: string | null
          currency: string
          customer_address: Json | null
          customer_name: string | null
          email: string | null
          financial_status: string | null
          fulfillment_status: string | null
          id: string
          last_bc_sync_attempt: string | null
          line_items: Json
          order_date: string
          order_number: string
          phone: string | null
          shipping_address: Json | null
          shopify_order_id: string
          store_id: string | null
          total_price: number
          updated_at: string | null
        }
        Insert: {
          bc_order_number?: string | null
          bc_sync_attempts?: number | null
          bc_sync_error?: string | null
          bc_sync_status?: string | null
          billing_address?: Json | null
          created_at?: string | null
          currency: string
          customer_address?: Json | null
          customer_name?: string | null
          email?: string | null
          financial_status?: string | null
          fulfillment_status?: string | null
          id?: string
          last_bc_sync_attempt?: string | null
          line_items: Json
          order_date: string
          order_number: string
          phone?: string | null
          shipping_address?: Json | null
          shopify_order_id: string
          store_id?: string | null
          total_price: number
          updated_at?: string | null
        }
        Update: {
          bc_order_number?: string | null
          bc_sync_attempts?: number | null
          bc_sync_error?: string | null
          bc_sync_status?: string | null
          billing_address?: Json | null
          created_at?: string | null
          currency?: string
          customer_address?: Json | null
          customer_name?: string | null
          email?: string | null
          financial_status?: string | null
          fulfillment_status?: string | null
          id?: string
          last_bc_sync_attempt?: string | null
          line_items?: Json
          order_date?: string
          order_number?: string
          phone?: string | null
          shipping_address?: Json | null
          shopify_order_id?: string
          store_id?: string | null
          total_price?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shopify_orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "shopify_stores"
            referencedColumns: ["id"]
          },
        ]
      }
      shopify_stores: {
        Row: {
          admin_token_secret_name: string | null
          country: string
          created_at: string
          created_by: string | null
          currency: string
          id: string
          is_active: boolean
          last_sync_at: string | null
          permanent_domain: string
          store_domain: string
          store_name: string
          storefront_token: string | null
          sync_enabled: boolean
          updated_at: string
        }
        Insert: {
          admin_token_secret_name?: string | null
          country?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          is_active?: boolean
          last_sync_at?: string | null
          permanent_domain: string
          store_domain: string
          store_name: string
          storefront_token?: string | null
          sync_enabled?: boolean
          updated_at?: string
        }
        Update: {
          admin_token_secret_name?: string | null
          country?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          id?: string
          is_active?: boolean
          last_sync_at?: string | null
          permanent_domain?: string
          store_domain?: string
          store_name?: string
          storefront_token?: string | null
          sync_enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      sick_leave_records: {
        Row: {
          certificate_required: boolean | null
          certificate_uploaded: boolean | null
          created_at: string | null
          end_date: string
          id: string
          reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          start_date: string
          status: Database["public"]["Enums"]["vacation_status"] | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          certificate_required?: boolean | null
          certificate_uploaded?: boolean | null
          created_at?: string | null
          end_date: string
          id?: string
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_date: string
          status?: Database["public"]["Enums"]["vacation_status"] | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          certificate_required?: boolean | null
          certificate_uploaded?: boolean | null
          created_at?: string | null
          end_date?: string
          id?: string
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["vacation_status"] | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      subsidiary_invoices: {
        Row: {
          created_at: string
          created_by: string | null
          currency: string
          gross_revenue: number
          id: string
          invoice_data: Json | null
          invoice_number: string
          net_amount: number
          pdf_path: string | null
          period_end: string
          period_start: string
          platform_fees: number
          sent_at: string | null
          sent_to: string | null
          status: string
          subsidiary_code: string
          subsidiary_name: string
          total_orders: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          currency?: string
          gross_revenue?: number
          id?: string
          invoice_data?: Json | null
          invoice_number: string
          net_amount?: number
          pdf_path?: string | null
          period_end: string
          period_start: string
          platform_fees?: number
          sent_at?: string | null
          sent_to?: string | null
          status?: string
          subsidiary_code: string
          subsidiary_name: string
          total_orders?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          currency?: string
          gross_revenue?: number
          id?: string
          invoice_data?: Json | null
          invoice_number?: string
          net_amount?: number
          pdf_path?: string | null
          period_end?: string
          period_start?: string
          platform_fees?: number
          sent_at?: string | null
          sent_to?: string | null
          status?: string
          subsidiary_code?: string
          subsidiary_name?: string
          total_orders?: number
          updated_at?: string
        }
        Relationships: []
      }
      sync_schedules: {
        Row: {
          created_at: string
          cron_job_id: number | null
          entity_type: string
          id: string
          interval_minutes: number
          is_enabled: boolean
          last_run_at: string | null
          next_run_at: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          cron_job_id?: number | null
          entity_type: string
          id?: string
          interval_minutes?: number
          is_enabled?: boolean
          last_run_at?: string | null
          next_run_at?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          cron_job_id?: number | null
          entity_type?: string
          id?: string
          interval_minutes?: number
          is_enabled?: boolean
          last_run_at?: string | null
          next_run_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      sync_status: {
        Row: {
          created_at: string | null
          error_details: Json | null
          errors_count: number | null
          id: string
          is_active: boolean | null
          items_synced: number | null
          last_sync_at: string | null
          next_sync_scheduled: string | null
          platform: string
          sync_interval_minutes: number | null
          sync_status: Database["public"]["Enums"]["task_status"]
          tenant_name: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          error_details?: Json | null
          errors_count?: number | null
          id?: string
          is_active?: boolean | null
          items_synced?: number | null
          last_sync_at?: string | null
          next_sync_scheduled?: string | null
          platform: string
          sync_interval_minutes?: number | null
          sync_status?: Database["public"]["Enums"]["task_status"]
          tenant_name?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          error_details?: Json | null
          errors_count?: number | null
          id?: string
          is_active?: boolean | null
          items_synced?: number | null
          last_sync_at?: string | null
          next_sync_scheduled?: string | null
          platform?: string
          sync_interval_minutes?: number | null
          sync_status?: Database["public"]["Enums"]["task_status"]
          tenant_name?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      travel_expenses: {
        Row: {
          amount: number
          approval_notes: string | null
          business_trip_id: string | null
          category: string
          cost_center: string | null
          created_at: string | null
          description: string | null
          employee_name: string | null
          end_time: string | null
          expense_date: string
          id: string
          incidental_costs: number | null
          meal_allowance: number | null
          personnel_number: string | null
          receipt_storage_path: string | null
          receipt_uploaded: boolean | null
          receipt_url: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          scanned_at: string | null
          start_time: string | null
          status: Database["public"]["Enums"]["vacation_status"] | null
          tax_deductible_amount: number | null
          travel_destination: string | null
          travel_purpose: string | null
          updated_at: string | null
          user_id: string
          vendor: string | null
        }
        Insert: {
          amount: number
          approval_notes?: string | null
          business_trip_id?: string | null
          category: string
          cost_center?: string | null
          created_at?: string | null
          description?: string | null
          employee_name?: string | null
          end_time?: string | null
          expense_date: string
          id?: string
          incidental_costs?: number | null
          meal_allowance?: number | null
          personnel_number?: string | null
          receipt_storage_path?: string | null
          receipt_uploaded?: boolean | null
          receipt_url?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          scanned_at?: string | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["vacation_status"] | null
          tax_deductible_amount?: number | null
          travel_destination?: string | null
          travel_purpose?: string | null
          updated_at?: string | null
          user_id: string
          vendor?: string | null
        }
        Update: {
          amount?: number
          approval_notes?: string | null
          business_trip_id?: string | null
          category?: string
          cost_center?: string | null
          created_at?: string | null
          description?: string | null
          employee_name?: string | null
          end_time?: string | null
          expense_date?: string
          id?: string
          incidental_costs?: number | null
          meal_allowance?: number | null
          personnel_number?: string | null
          receipt_storage_path?: string | null
          receipt_uploaded?: boolean | null
          receipt_url?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          scanned_at?: string | null
          start_time?: string | null
          status?: Database["public"]["Enums"]["vacation_status"] | null
          tax_deductible_amount?: number | null
          travel_destination?: string | null
          travel_purpose?: string | null
          updated_at?: string | null
          user_id?: string
          vendor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "travel_expenses_business_trip_id_fkey"
            columns: ["business_trip_id"]
            isOneToOne: false
            referencedRelation: "business_trips"
            referencedColumns: ["id"]
          },
        ]
      }
      user_activity_log: {
        Row: {
          activity_description: string
          activity_type: string
          created_at: string | null
          device_info: string | null
          id: string
          ip_address: string | null
          location: string | null
          user_id: string
        }
        Insert: {
          activity_description: string
          activity_type: string
          created_at?: string | null
          device_info?: string | null
          id?: string
          ip_address?: string | null
          location?: string | null
          user_id: string
        }
        Update: {
          activity_description?: string
          activity_type?: string
          created_at?: string | null
          device_info?: string | null
          id?: string
          ip_address?: string | null
          location?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_activity_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_bc_access: {
        Row: {
          granted_at: string | null
          granted_by: string | null
          id: string
          module_key: string
          user_id: string
        }
        Insert: {
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          module_key: string
          user_id: string
        }
        Update: {
          granted_at?: string | null
          granted_by?: string | null
          id?: string
          module_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_bc_access_module_key_fkey"
            columns: ["module_key"]
            isOneToOne: false
            referencedRelation: "bc_modules"
            referencedColumns: ["module_key"]
          },
        ]
      }
      user_calendar_events: {
        Row: {
          created_at: string | null
          description: string | null
          event_date: string
          event_time: string | null
          event_type: string | null
          id: string
          title: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          event_date: string
          event_time?: string | null
          event_type?: string | null
          id?: string
          title: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          event_date?: string
          event_time?: string | null
          event_type?: string | null
          id?: string
          title?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_calendar_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_sessions: {
        Row: {
          browser: string | null
          created_at: string | null
          device_name: string | null
          device_type: string | null
          id: string
          ip_address: string | null
          is_current: boolean | null
          last_active: string | null
          location: string | null
          os: string | null
          user_id: string
        }
        Insert: {
          browser?: string | null
          created_at?: string | null
          device_name?: string | null
          device_type?: string | null
          id?: string
          ip_address?: string | null
          is_current?: boolean | null
          last_active?: string | null
          location?: string | null
          os?: string | null
          user_id: string
        }
        Update: {
          browser?: string | null
          created_at?: string | null
          device_name?: string | null
          device_type?: string | null
          id?: string
          ip_address?: string | null
          is_current?: boolean | null
          last_active?: string | null
          location?: string | null
          os?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vacation_audit_logs: {
        Row: {
          change_reason: string | null
          changed_by: string
          created_at: string | null
          field_changed: string
          id: string
          new_value: string | null
          old_value: string | null
          user_id: string
        }
        Insert: {
          change_reason?: string | null
          changed_by: string
          created_at?: string | null
          field_changed: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          user_id: string
        }
        Update: {
          change_reason?: string | null
          changed_by?: string
          created_at?: string | null
          field_changed?: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          user_id?: string
        }
        Relationships: []
      }
      vacation_requests: {
        Row: {
          assigned_to: string | null
          created_at: string
          days_count: number
          end_date: string
          id: string
          reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          start_date: string
          status: Database["public"]["Enums"]["vacation_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          days_count: number
          end_date: string
          id?: string
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_date: string
          status?: Database["public"]["Enums"]["vacation_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          days_count?: number
          end_date?: string
          id?: string
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["vacation_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      vacation_stats: {
        Row: {
          created_at: string
          id: string
          total_vacation_days: number
          updated_at: string
          used_vacation_days: number
          user_id: string
          worked_days: number
        }
        Insert: {
          created_at?: string
          id?: string
          total_vacation_days?: number
          updated_at?: string
          used_vacation_days?: number
          user_id: string
          worked_days?: number
        }
        Update: {
          created_at?: string
          id?: string
          total_vacation_days?: number
          updated_at?: string
          used_vacation_days?: number
          user_id?: string
          worked_days?: number
        }
        Relationships: []
      }
    }
    Views: {
      article_unit_full_info: {
        Row: {
          article_number: string | null
          category: string | null
          gtin: string | null
          id: string | null
          is_active: boolean | null
          is_default_unit: boolean | null
          packaging_code: string | null
          packaging_description: string | null
          packaging_type: string | null
          product_description: string | null
          product_id: string | null
          product_name: string | null
          quantity_per_unit: number | null
          unit_code: string | null
          unit_price: number | null
          weight_g: number | null
        }
        Relationships: [
          {
            foreignKeyName: "product_units_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      eudr_lot_document_info: {
        Row: {
          article_number: string | null
          bc_external_batch_captured: boolean | null
          bc_external_batch_date: string | null
          cn_code: string | null
          combined_document_text: string | null
          customs_clearance_date: string | null
          customs_cleared: boolean | null
          customs_declaration_text: string | null
          customs_field_code: string | null
          dds_created_at: string | null
          dds_footer_text: string | null
          dds_id: string | null
          dds_paper_grade: string | null
          dds_reference_block: string | null
          dds_reference_number: string | null
          dds_remaining_quantity: number | null
          dds_status: string | null
          dds_total_quantity: number | null
          delivery_number: string | null
          desadv_text: string | null
          dms_link: string | null
          document_hash: string | null
          eudr_compliance_note: string | null
          external_batch_number: string | null
          first_processing_date: string | null
          fsc_certificate_expiry: string | null
          fsc_certificate_number: string | null
          geodata_document_path: string | null
          geodata_document_type: string | null
          goods_receipt_date: string | null
          goods_receipt_number: string | null
          harvest_country: string | null
          hs_code: string | null
          is_ex_position: boolean | null
          lot_created_at: string | null
          lot_id: string | null
          lot_number: string | null
          lot_paper_grade: string | null
          lot_status: string | null
          lot_updated_at: string | null
          national_code: string | null
          operator_address: string | null
          operator_name: string | null
          product_category: string | null
          product_certificate_text: string | null
          product_description: string | null
          product_document_text: string | null
          product_id: string | null
          purchase_date: string | null
          purchase_order_number: string | null
          quantity_kg: number | null
          reference_month: number | null
          reference_year: number | null
          requires_external_batch: boolean | null
          requires_y129: boolean | null
          risk_class: string | null
          species: string | null
          submission_date: string | null
          supplier_country: string | null
          supplier_name: string | null
          taric_code: string | null
          verification_number: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      archive_old_logs: { Args: never; Returns: Json }
      assign_admin_role: { Args: { _user_id: string }; Returns: undefined }
      create_lot_with_dds_consumption: {
        Args: {
          p_bc_external_batch_captured?: boolean
          p_customs_clearance_date?: string
          p_customs_cleared?: boolean
          p_dds_id: string
          p_delivery_number?: string
          p_fsc_certificate_expiry?: string
          p_fsc_certificate_number?: string
          p_goods_receipt_date?: string
          p_goods_receipt_number?: string
          p_lot_number: string
          p_notes?: string
          p_paper_grade?: string
          p_product_id: string
          p_purchase_date: string
          p_purchase_order_number?: string
          p_quantity_kg: number
          p_supplier_country: string
          p_supplier_name: string
        }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      insert_api_call_log: {
        Args: {
          p_called_by?: string
          p_config_id?: string
          p_duration_ms?: number
          p_endpoint_id?: string
          p_endpoint_path?: string
          p_error_message?: string
          p_method?: string
          p_request_body?: Json
          p_response_body?: Json
          p_response_status?: number
        }
        Returns: string
      }
      insert_edge_function_log: {
        Args: {
          p_context?: Json
          p_duration_ms?: number
          p_execution_id?: string
          p_function_name: string
          p_log_level: string
          p_message: string
          p_user_id?: string
        }
        Returns: string
      }
      insert_notification: {
        Args: {
          p_message: string
          p_related_id?: string
          p_title: string
          p_type?: string
          p_user_id: string
        }
        Returns: string
      }
      insert_sync_log: {
        Args: {
          p_error_details?: Json
          p_records_failed?: number
          p_records_processed?: number
          p_schedule_id: string
          p_sync_status: string
        }
        Returns: string
      }
      insert_webhook_log: {
        Args: {
          p_change_type: string
          p_client_state?: string
          p_error_message?: string
          p_processed?: boolean
          p_resource: string
          p_resource_data?: Json
          p_subscription_id: string
          p_sync_log_id?: string
        }
        Returns: string
      }
      sync_all_product_units: { Args: never; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "user"
      request_type:
        | "flexitime"
        | "sick_leave"
        | "doctor_visit"
        | "business_trip"
      task_status: "pending" | "running" | "completed" | "failed" | "cancelled"
      task_type:
        | "sales_report"
        | "inventory_sync"
        | "payment_reconciliation"
        | "intercompany_invoice"
        | "fee_report"
      vacation_status: "pending" | "approved" | "rejected"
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
  public: {
    Enums: {
      app_role: ["admin", "user"],
      request_type: [
        "flexitime",
        "sick_leave",
        "doctor_visit",
        "business_trip",
      ],
      task_status: ["pending", "running", "completed", "failed", "cancelled"],
      task_type: [
        "sales_report",
        "inventory_sync",
        "payment_reconciliation",
        "intercompany_invoice",
        "fee_report",
      ],
      vacation_status: ["pending", "approved", "rejected"],
    },
  },
} as const
