export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      ai_credit_transactions: {
        Row: {
          actor_user_id: string | null;
          billing_order_id: string | null;
          bucket: string;
          created_at: string;
          delta: number;
          generation_run_id: string | null;
          id: string;
          note: string | null;
          reason: string;
          remixing_wedding_id: string | null;
          source_design_id: string | null;
          user_id: string | null;
          wedding_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          actor_user_id?: string | null;
          billing_order_id?: string | null;
          bucket: string;
          created_at?: string;
          delta: number;
          generation_run_id?: string | null;
          id?: string;
          note?: string | null;
          reason: string;
          remixing_wedding_id?: string | null;
          source_design_id?: string | null;
          user_id?: string | null;
          wedding_id?: string | null;
        };
        Update: {
          actor_user_id?: string | null;
          billing_order_id?: string | null;
          bucket?: string;
          created_at?: string;
          delta?: number;
          generation_run_id?: string | null;
          id?: string;
          note?: string | null;
          reason?: string;
          remixing_wedding_id?: string | null;
          source_design_id?: string | null;
          user_id?: string | null;
          wedding_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'ai_credit_transactions_actor_user_id_fkey';
            columns: ['actor_user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'ai_credit_transactions_billing_order_id_fkey';
            columns: ['billing_order_id'];
            isOneToOne: false;
            referencedRelation: 'billing_orders';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'ai_credit_transactions_generation_run_id_fkey';
            columns: ['generation_run_id'];
            isOneToOne: false;
            referencedRelation: 'generation_runs';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'ai_credit_transactions_remixing_wedding_id_fkey';
            columns: ['remixing_wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'ai_credit_transactions_source_design_id_fkey';
            columns: ['source_design_id'];
            isOneToOne: false;
            referencedRelation: 'designs';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'ai_credit_transactions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'ai_credit_transactions_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      billing_order_items: {
        Row: {
          billing_order_id: string;
          catalog_code: string | null;
          credits_granted: number;
          design_id: string | null;
          feature_key: string | null;
          id: string;
          item_type: string;
          label_snapshot: string;
          unit_price_idr: number;
        };
        ComputedFields: never;
        Insert: {
          billing_order_id: string;
          catalog_code?: string | null;
          credits_granted?: number;
          design_id?: string | null;
          feature_key?: string | null;
          id?: string;
          item_type: string;
          label_snapshot: string;
          unit_price_idr: number;
        };
        Update: {
          billing_order_id?: string;
          catalog_code?: string | null;
          credits_granted?: number;
          design_id?: string | null;
          feature_key?: string | null;
          id?: string;
          item_type?: string;
          label_snapshot?: string;
          unit_price_idr?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'billing_order_items_billing_order_id_fkey';
            columns: ['billing_order_id'];
            isOneToOne: false;
            referencedRelation: 'billing_orders';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'billing_order_items_design_id_fkey';
            columns: ['design_id'];
            isOneToOne: false;
            referencedRelation: 'designs';
            referencedColumns: ['id'];
          },
        ];
      };
      billing_orders: {
        Row: {
          buyer_user_id: string | null;
          couple_note: string | null;
          created_at: string;
          id: string;
          order_kind: string;
          paid_at: string | null;
          status: string;
          submitted_at: string | null;
          total_idr: number;
          transfer_reference: string | null;
          updated_at: string;
          wedding_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          buyer_user_id?: string | null;
          couple_note?: string | null;
          created_at?: string;
          id?: string;
          order_kind: string;
          paid_at?: string | null;
          status?: string;
          submitted_at?: string | null;
          total_idr: number;
          transfer_reference?: string | null;
          updated_at?: string;
          wedding_id?: string | null;
        };
        Update: {
          buyer_user_id?: string | null;
          couple_note?: string | null;
          created_at?: string;
          id?: string;
          order_kind?: string;
          paid_at?: string | null;
          status?: string;
          submitted_at?: string | null;
          total_idr?: number;
          transfer_reference?: string | null;
          updated_at?: string;
          wedding_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'billing_orders_buyer_user_id_fkey';
            columns: ['buyer_user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'billing_orders_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      design_versions: {
        Row: {
          created_at: string;
          created_by: string | null;
          design_id: string;
          google_fonts_json: NonNullable<Json>;
          id: string;
          parent_version_id: string | null;
          prompt_summary: string | null;
          raw_css: string | null;
          sanitized_css: string;
          sanitizer_version: string;
          source: string;
          summary: string;
          theme_config_json: NonNullable<Json>;
          tokens_json: NonNullable<Json>;
          version_number: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          design_id: string;
          google_fonts_json?: NonNullable<Json>;
          id?: string;
          parent_version_id?: string | null;
          prompt_summary?: string | null;
          raw_css?: string | null;
          sanitized_css: string;
          sanitizer_version: string;
          source: string;
          summary?: string;
          theme_config_json?: NonNullable<Json>;
          tokens_json: NonNullable<Json>;
          version_number: number;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          design_id?: string;
          google_fonts_json?: NonNullable<Json>;
          id?: string;
          parent_version_id?: string | null;
          prompt_summary?: string | null;
          raw_css?: string | null;
          sanitized_css?: string;
          sanitizer_version?: string;
          source?: string;
          summary?: string;
          theme_config_json?: NonNullable<Json>;
          tokens_json?: NonNullable<Json>;
          version_number?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'design_versions_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'design_versions_design_id_fkey';
            columns: ['design_id'];
            isOneToOne: false;
            referencedRelation: 'designs';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'design_versions_parent_version_id_fkey';
            columns: ['parent_version_id'];
            isOneToOne: false;
            referencedRelation: 'design_versions';
            referencedColumns: ['id'];
          },
        ];
      };
      designs: {
        Row: {
          created_at: string;
          creator_id: string | null;
          current_version_id: string | null;
          exclusive_billing_status: string;
          id: string;
          kind: string;
          name: string;
          parent_design_id: string | null;
          remix_count: number;
          root_design_id: string | null;
          showcase_in_gallery: boolean;
          studio_price_idr: number;
          studio_published: boolean;
          studio_published_version_id: string | null;
          tier: string;
          updated_at: string;
          wedding_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          creator_id?: string | null;
          current_version_id?: string | null;
          exclusive_billing_status?: string;
          id?: string;
          kind: string;
          name: string;
          parent_design_id?: string | null;
          remix_count?: number;
          root_design_id?: string | null;
          showcase_in_gallery?: boolean;
          studio_price_idr?: number;
          studio_published?: boolean;
          studio_published_version_id?: string | null;
          tier?: string;
          updated_at?: string;
          wedding_id?: string | null;
        };
        Update: {
          created_at?: string;
          creator_id?: string | null;
          current_version_id?: string | null;
          exclusive_billing_status?: string;
          id?: string;
          kind?: string;
          name?: string;
          parent_design_id?: string | null;
          remix_count?: number;
          root_design_id?: string | null;
          showcase_in_gallery?: boolean;
          studio_price_idr?: number;
          studio_published?: boolean;
          studio_published_version_id?: string | null;
          tier?: string;
          updated_at?: string;
          wedding_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'designs_creator_id_fkey';
            columns: ['creator_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'designs_current_version_id_fkey';
            columns: ['current_version_id'];
            isOneToOne: false;
            referencedRelation: 'design_versions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'designs_parent_design_id_fkey';
            columns: ['parent_design_id'];
            isOneToOne: false;
            referencedRelation: 'designs';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'designs_root_design_id_fkey';
            columns: ['root_design_id'];
            isOneToOne: false;
            referencedRelation: 'designs';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'designs_studio_published_version_id_fkey';
            columns: ['studio_published_version_id'];
            isOneToOne: false;
            referencedRelation: 'design_versions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'designs_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      faqs: {
        Row: {
          answer: string;
          category: string | null;
          created_at: string;
          id: string;
          occasion_id: string | null;
          question: string;
          sort_order: number;
          updated_at: string;
          wedding_id: string;
        };
        ComputedFields: never;
        Insert: {
          answer: string;
          category?: string | null;
          created_at?: string;
          id?: string;
          occasion_id?: string | null;
          question: string;
          sort_order?: number;
          updated_at?: string;
          wedding_id: string;
        };
        Update: {
          answer?: string;
          category?: string | null;
          created_at?: string;
          id?: string;
          occasion_id?: string | null;
          question?: string;
          sort_order?: number;
          updated_at?: string;
          wedding_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'faqs_occasion_id_fkey';
            columns: ['occasion_id'];
            isOneToOne: false;
            referencedRelation: 'occasions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'faqs_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      generation_runs: {
        Row: {
          actor_user_id: string;
          completed_at: string | null;
          credit_refunded_at: string | null;
          credit_source: string;
          design_id: string;
          error_code: string | null;
          error_detail: Json | null;
          estimated_cost_usd: number | null;
          fallback_triggered: boolean;
          id: string;
          input_tokens: number | null;
          latency_ms: number | null;
          model_used: string | null;
          output_tokens: number | null;
          parent_version_id: string | null;
          phase: string;
          repair_retry_triggered: boolean;
          result_version_id: string | null;
          sanitizer_warnings_count: number;
          started_at: string;
          status: string;
          wedding_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          actor_user_id: string;
          completed_at?: string | null;
          credit_refunded_at?: string | null;
          credit_source: string;
          design_id: string;
          error_code?: string | null;
          error_detail?: Json | null;
          estimated_cost_usd?: number | null;
          fallback_triggered?: boolean;
          id?: string;
          input_tokens?: number | null;
          latency_ms?: number | null;
          model_used?: string | null;
          output_tokens?: number | null;
          parent_version_id?: string | null;
          phase?: string;
          repair_retry_triggered?: boolean;
          result_version_id?: string | null;
          sanitizer_warnings_count?: number;
          started_at?: string;
          status?: string;
          wedding_id?: string | null;
        };
        Update: {
          actor_user_id?: string;
          completed_at?: string | null;
          credit_refunded_at?: string | null;
          credit_source?: string;
          design_id?: string;
          error_code?: string | null;
          error_detail?: Json | null;
          estimated_cost_usd?: number | null;
          fallback_triggered?: boolean;
          id?: string;
          input_tokens?: number | null;
          latency_ms?: number | null;
          model_used?: string | null;
          output_tokens?: number | null;
          parent_version_id?: string | null;
          phase?: string;
          repair_retry_triggered?: boolean;
          result_version_id?: string | null;
          sanitizer_warnings_count?: number;
          started_at?: string;
          status?: string;
          wedding_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'generation_runs_actor_user_id_fkey';
            columns: ['actor_user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'generation_runs_design_id_fkey';
            columns: ['design_id'];
            isOneToOne: false;
            referencedRelation: 'designs';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'generation_runs_parent_version_id_fkey';
            columns: ['parent_version_id'];
            isOneToOne: false;
            referencedRelation: 'design_versions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'generation_runs_result_version_id_fkey';
            columns: ['result_version_id'];
            isOneToOne: false;
            referencedRelation: 'design_versions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'generation_runs_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      guest_occasion_rsvps: {
        Row: {
          attending_pax: number | null;
          dietary_notes: string | null;
          guest_id: string;
          id: string;
          max_pax: number;
          occasion_id: string;
          responded_at: string | null;
          status: string;
          updated_at: string;
          wedding_id: string;
        };
        ComputedFields: never;
        Insert: {
          attending_pax?: number | null;
          dietary_notes?: string | null;
          guest_id: string;
          id?: string;
          max_pax: number;
          occasion_id: string;
          responded_at?: string | null;
          status?: string;
          updated_at?: string;
          wedding_id: string;
        };
        Update: {
          attending_pax?: number | null;
          dietary_notes?: string | null;
          guest_id?: string;
          id?: string;
          max_pax?: number;
          occasion_id?: string;
          responded_at?: string | null;
          status?: string;
          updated_at?: string;
          wedding_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'guest_occasion_rsvps_guest_id_fkey';
            columns: ['guest_id'];
            isOneToOne: false;
            referencedRelation: 'guests';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'guest_occasion_rsvps_occasion_id_fkey';
            columns: ['occasion_id'];
            isOneToOne: false;
            referencedRelation: 'occasions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'guest_occasion_rsvps_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      guests: {
        Row: {
          created_at: string;
          display_name: string;
          group_label: string | null;
          id: string;
          invitation_sent_at: string | null;
          phone: string | null;
          rsvp_token: string;
          updated_at: string;
          wedding_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name: string;
          group_label?: string | null;
          id?: string;
          invitation_sent_at?: string | null;
          phone?: string | null;
          rsvp_token: string;
          updated_at?: string;
          wedding_id: string;
        };
        Update: {
          created_at?: string;
          display_name?: string;
          group_label?: string | null;
          id?: string;
          invitation_sent_at?: string | null;
          phone?: string | null;
          rsvp_token?: string;
          updated_at?: string;
          wedding_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'guests_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      media_assets: {
        Row: {
          bucket_id: string;
          category: string;
          created_at: string;
          id: string;
          mime_type: string;
          size_bytes: number;
          status: string;
          storage_path: string;
          uploaded_by: string | null;
          wedding_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          bucket_id: string;
          category: string;
          created_at?: string;
          id?: string;
          mime_type: string;
          size_bytes: number;
          status?: string;
          storage_path: string;
          uploaded_by?: string | null;
          wedding_id?: string | null;
        };
        Update: {
          bucket_id?: string;
          category?: string;
          created_at?: string;
          id?: string;
          mime_type?: string;
          size_bytes?: number;
          status?: string;
          storage_path?: string;
          uploaded_by?: string | null;
          wedding_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'media_assets_uploaded_by_fkey';
            columns: ['uploaded_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'media_assets_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      occasion_meal_options: {
        Row: {
          description: string | null;
          id: string;
          is_active: boolean;
          label: string;
          occasion_id: string;
          sort_order: number;
          wedding_id: string;
        };
        ComputedFields: never;
        Insert: {
          description?: string | null;
          id?: string;
          is_active?: boolean;
          label: string;
          occasion_id: string;
          sort_order?: number;
          wedding_id: string;
        };
        Update: {
          description?: string | null;
          id?: string;
          is_active?: boolean;
          label?: string;
          occasion_id?: string;
          sort_order?: number;
          wedding_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'occasion_meal_options_occasion_id_fkey';
            columns: ['occasion_id'];
            isOneToOne: false;
            referencedRelation: 'occasions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'occasion_meal_options_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      occasions: {
        Row: {
          created_at: string;
          dress_code: Json | null;
          end_at: string | null;
          google_maps_url: string | null;
          id: string;
          information_items: NonNullable<Json>;
          rundown_items: NonNullable<Json>;
          sort_order: number;
          start_at: string;
          subtitle: string | null;
          timezone: string | null;
          title: string;
          travel_blocks: NonNullable<Json>;
          until_finish: boolean;
          updated_at: string;
          venue_address: string;
          venue_lat: number | null;
          venue_lng: number | null;
          venue_name: string;
          visibility: string;
          wedding_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          dress_code?: Json | null;
          end_at?: string | null;
          google_maps_url?: string | null;
          id?: string;
          information_items?: NonNullable<Json>;
          rundown_items?: NonNullable<Json>;
          sort_order?: number;
          start_at: string;
          subtitle?: string | null;
          timezone?: string | null;
          title: string;
          travel_blocks?: NonNullable<Json>;
          until_finish?: boolean;
          updated_at?: string;
          venue_address?: string;
          venue_lat?: number | null;
          venue_lng?: number | null;
          venue_name?: string;
          visibility?: string;
          wedding_id: string;
        };
        Update: {
          created_at?: string;
          dress_code?: Json | null;
          end_at?: string | null;
          google_maps_url?: string | null;
          id?: string;
          information_items?: NonNullable<Json>;
          rundown_items?: NonNullable<Json>;
          sort_order?: number;
          start_at?: string;
          subtitle?: string | null;
          timezone?: string | null;
          title?: string;
          travel_blocks?: NonNullable<Json>;
          until_finish?: boolean;
          updated_at?: string;
          venue_address?: string;
          venue_lat?: number | null;
          venue_lng?: number | null;
          venue_name?: string;
          visibility?: string;
          wedding_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'occasions_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      payment_histories: {
        Row: {
          admin_notes: string | null;
          amount_idr: number;
          billing_order_id: string | null;
          entry_type: string;
          id: string;
          payment_method: string;
          recorded_at: string;
          recorded_by: string;
          reference_code: string | null;
          wedding_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          admin_notes?: string | null;
          amount_idr: number;
          billing_order_id?: string | null;
          entry_type: string;
          id?: string;
          payment_method: string;
          recorded_at?: string;
          recorded_by: string;
          reference_code?: string | null;
          wedding_id?: string | null;
        };
        Update: {
          admin_notes?: string | null;
          amount_idr?: number;
          billing_order_id?: string | null;
          entry_type?: string;
          id?: string;
          payment_method?: string;
          recorded_at?: string;
          recorded_by?: string;
          reference_code?: string | null;
          wedding_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'payment_histories_billing_order_id_fkey';
            columns: ['billing_order_id'];
            isOneToOne: false;
            referencedRelation: 'billing_orders';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payment_histories_recorded_by_fkey';
            columns: ['recorded_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'payment_histories_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      pricing_catalog: {
        Row: {
          code: string;
          credits_granted: number;
          description: string | null;
          id: string;
          is_active: boolean;
          item_type: string;
          label: string;
          price_idr: number;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          credits_granted?: number;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          item_type: string;
          label: string;
          price_idr: number;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          code?: string;
          credits_granted?: number;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          item_type?: string;
          label?: string;
          price_idr?: number;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'pricing_catalog_updated_by_fkey';
            columns: ['updated_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          display_name: string;
          id: string;
          onboarding_completed_at: string | null;
          updated_at: string;
          wallet_credits_balance: number;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string;
          id: string;
          onboarding_completed_at?: string | null;
          updated_at?: string;
          wallet_credits_balance?: number;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string;
          id?: string;
          onboarding_completed_at?: string | null;
          updated_at?: string;
          wallet_credits_balance?: number;
        };
        Relationships: [];
      };
      rsvp_meal_selections: {
        Row: {
          guest_occasion_rsvp_id: string;
          id: string;
          meal_option_id: string;
          quantity: number;
          wedding_id: string;
        };
        ComputedFields: never;
        Insert: {
          guest_occasion_rsvp_id: string;
          id?: string;
          meal_option_id: string;
          quantity: number;
          wedding_id: string;
        };
        Update: {
          guest_occasion_rsvp_id?: string;
          id?: string;
          meal_option_id?: string;
          quantity?: number;
          wedding_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'rsvp_meal_selections_guest_occasion_rsvp_id_fkey';
            columns: ['guest_occasion_rsvp_id'];
            isOneToOne: false;
            referencedRelation: 'guest_occasion_rsvps';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'rsvp_meal_selections_meal_option_id_fkey';
            columns: ['meal_option_id'];
            isOneToOne: false;
            referencedRelation: 'occasion_meal_options';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'rsvp_meal_selections_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      wedding_collaborators: {
        Row: {
          created_at: string;
          id: string;
          role: string;
          user_id: string;
          wedding_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          role: string;
          user_id: string;
          wedding_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: string;
          user_id?: string;
          wedding_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'wedding_collaborators_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'wedding_collaborators_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      wedding_design_entitlements: {
        Row: {
          billing_order_id: string | null;
          billing_status: string;
          id: string;
          studio_design_id: string;
          unlocked_at: string | null;
          wedding_id: string;
        };
        ComputedFields: never;
        Insert: {
          billing_order_id?: string | null;
          billing_status?: string;
          id?: string;
          studio_design_id: string;
          unlocked_at?: string | null;
          wedding_id: string;
        };
        Update: {
          billing_order_id?: string | null;
          billing_status?: string;
          id?: string;
          studio_design_id?: string;
          unlocked_at?: string | null;
          wedding_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'wedding_design_entitlements_billing_order_id_fkey';
            columns: ['billing_order_id'];
            isOneToOne: false;
            referencedRelation: 'billing_orders';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'wedding_design_entitlements_studio_design_id_fkey';
            columns: ['studio_design_id'];
            isOneToOne: false;
            referencedRelation: 'designs';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'wedding_design_entitlements_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      wedding_features: {
        Row: {
          banner_media_id: string | null;
          billing_status: string;
          display_title: string | null;
          enabled: boolean;
          feature_key: string;
          id: string;
          is_paid_feature: boolean;
          nav_label: string | null;
          show_banner: boolean;
          sort_order: number;
          subtitle: string | null;
          updated_at: string;
          wedding_id: string;
        };
        ComputedFields: never;
        Insert: {
          banner_media_id?: string | null;
          billing_status?: string;
          display_title?: string | null;
          enabled?: boolean;
          feature_key: string;
          id?: string;
          is_paid_feature: boolean;
          nav_label?: string | null;
          show_banner?: boolean;
          sort_order?: number;
          subtitle?: string | null;
          updated_at?: string;
          wedding_id: string;
        };
        Update: {
          banner_media_id?: string | null;
          billing_status?: string;
          display_title?: string | null;
          enabled?: boolean;
          feature_key?: string;
          id?: string;
          is_paid_feature?: boolean;
          nav_label?: string | null;
          show_banner?: boolean;
          sort_order?: number;
          subtitle?: string | null;
          updated_at?: string;
          wedding_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'wedding_features_banner_media_id_fkey';
            columns: ['banner_media_id'];
            isOneToOne: false;
            referencedRelation: 'media_assets';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'wedding_features_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      wedding_invites: {
        Row: {
          accepted_at: string | null;
          created_at: string;
          email: string;
          expires_at: string;
          id: string;
          invited_by: string | null;
          revoked_at: string | null;
          role: string;
          token_hash: string;
          wedding_id: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          created_at?: string;
          email: string;
          expires_at?: string;
          id?: string;
          invited_by?: string | null;
          revoked_at?: string | null;
          role?: string;
          token_hash: string;
          wedding_id: string;
        };
        Update: {
          accepted_at?: string | null;
          created_at?: string;
          email?: string;
          expires_at?: string;
          id?: string;
          invited_by?: string | null;
          revoked_at?: string | null;
          role?: string;
          token_hash?: string;
          wedding_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'wedding_invites_invited_by_fkey';
            columns: ['invited_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'wedding_invites_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
      weddings: {
        Row: {
          created_at: string;
          default_dress_code: Json | null;
          default_max_pax: number;
          default_timezone: string;
          entourage: NonNullable<Json>;
          gallery_items: NonNullable<Json>;
          gifts_config: NonNullable<Json>;
          hero_media_id: string | null;
          id: string;
          is_paid: boolean;
          locale: string;
          logo_adapt_monochrome: boolean;
          logo_media_id: string | null;
          love_story_items: NonNullable<Json>;
          occasion_labels: NonNullable<Json>;
          og_image_media_id: string | null;
          opening_cover_enabled: boolean;
          partners: NonNullable<Json>;
          primary_countdown_occasion_id: string | null;
          published_at: string | null;
          published_design_version_id: string | null;
          quote: Json | null;
          rsvp_deadline: string | null;
          slug: string;
          starter_credits_remaining: number;
          status: string;
          updated_at: string;
          video_embed: Json | null;
          whatsapp_template: string;
          wishes_require_approval: boolean;
          wishes_token_only: boolean;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          default_dress_code?: Json | null;
          default_max_pax?: number;
          default_timezone?: string;
          entourage?: NonNullable<Json>;
          gallery_items?: NonNullable<Json>;
          gifts_config?: NonNullable<Json>;
          hero_media_id?: string | null;
          id?: string;
          is_paid?: boolean;
          locale?: string;
          logo_adapt_monochrome?: boolean;
          logo_media_id?: string | null;
          love_story_items?: NonNullable<Json>;
          occasion_labels?: NonNullable<Json>;
          og_image_media_id?: string | null;
          opening_cover_enabled?: boolean;
          partners?: NonNullable<Json>;
          primary_countdown_occasion_id?: string | null;
          published_at?: string | null;
          published_design_version_id?: string | null;
          quote?: Json | null;
          rsvp_deadline?: string | null;
          slug: string;
          starter_credits_remaining?: number;
          status?: string;
          updated_at?: string;
          video_embed?: Json | null;
          whatsapp_template?: string;
          wishes_require_approval?: boolean;
          wishes_token_only?: boolean;
        };
        Update: {
          created_at?: string;
          default_dress_code?: Json | null;
          default_max_pax?: number;
          default_timezone?: string;
          entourage?: NonNullable<Json>;
          gallery_items?: NonNullable<Json>;
          gifts_config?: NonNullable<Json>;
          hero_media_id?: string | null;
          id?: string;
          is_paid?: boolean;
          locale?: string;
          logo_adapt_monochrome?: boolean;
          logo_media_id?: string | null;
          love_story_items?: NonNullable<Json>;
          occasion_labels?: NonNullable<Json>;
          og_image_media_id?: string | null;
          opening_cover_enabled?: boolean;
          partners?: NonNullable<Json>;
          primary_countdown_occasion_id?: string | null;
          published_at?: string | null;
          published_design_version_id?: string | null;
          quote?: Json | null;
          rsvp_deadline?: string | null;
          slug?: string;
          starter_credits_remaining?: number;
          status?: string;
          updated_at?: string;
          video_embed?: Json | null;
          whatsapp_template?: string;
          wishes_require_approval?: boolean;
          wishes_token_only?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'weddings_hero_media_id_fkey';
            columns: ['hero_media_id'];
            isOneToOne: false;
            referencedRelation: 'media_assets';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'weddings_logo_media_id_fkey';
            columns: ['logo_media_id'];
            isOneToOne: false;
            referencedRelation: 'media_assets';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'weddings_og_image_media_id_fkey';
            columns: ['og_image_media_id'];
            isOneToOne: false;
            referencedRelation: 'media_assets';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'weddings_primary_countdown_occasion_id_fkey';
            columns: ['primary_countdown_occasion_id'];
            isOneToOne: false;
            referencedRelation: 'occasions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'weddings_published_design_version_id_fkey';
            columns: ['published_design_version_id'];
            isOneToOne: false;
            referencedRelation: 'design_versions';
            referencedColumns: ['id'];
          },
        ];
      };
      wishes: {
        Row: {
          author_name: string;
          couple_replied_at: string | null;
          couple_reply: string | null;
          created_at: string;
          guest_id: string | null;
          id: string;
          message: string;
          moderation_status: string;
          wedding_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_name: string;
          couple_replied_at?: string | null;
          couple_reply?: string | null;
          created_at?: string;
          guest_id?: string | null;
          id?: string;
          message: string;
          moderation_status?: string;
          wedding_id: string;
        };
        Update: {
          author_name?: string;
          couple_replied_at?: string | null;
          couple_reply?: string | null;
          created_at?: string;
          guest_id?: string | null;
          id?: string;
          message?: string;
          moderation_status?: string;
          wedding_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'wishes_guest_id_fkey';
            columns: ['guest_id'];
            isOneToOne: false;
            referencedRelation: 'guests';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'wishes_wedding_id_fkey';
            columns: ['wedding_id'];
            isOneToOne: false;
            referencedRelation: 'weddings';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      public_gallery_designs: {
        Row: {
          creator_avatar_url: string | null;
          creator_display_name: string | null;
          design_id: string | null;
          design_version_id: string | null;
          kind: string | null;
          name: string | null;
          published_at: string | null;
          remix_count: number | null;
          studio_price_idr: number | null;
          tier: string | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      accept_wedding_invite: { Args: { p_raw_token: string }; Returns: string };
      admin_adjust_user_credits: {
        Args: {
          p_bucket: string;
          p_delta: number;
          p_note: string;
          p_reason: string;
          p_recorded_by?: string;
          p_user_id?: string;
          p_wedding_id?: string;
        };
        Returns: {
          new_balance: number;
          payment_history_id: string;
          transaction_id: string;
        }[];
      };
      admin_record_payment_adjustment: {
        Args: {
          p_admin_notes: string;
          p_amount_idr: number;
          p_billing_order_id?: string;
          p_entry_type: string;
          p_mark_order_refunded?: boolean;
          p_payment_method: string;
          p_recorded_by?: string;
          p_reference_code?: string;
          p_revert_wedding_unpaid?: boolean;
          p_wedding_id?: string;
        };
        Returns: {
          billing_order_id: string;
          payment_history_id: string;
          wedding_id: string;
          wedding_slug: string;
        }[];
      };
      cancel_or_reject_billing_order: {
        Args: { p_order_id: string; p_reason?: string };
        Returns: {
          buyer_user_id: string;
          order_id: string;
          wedding_id: string;
        }[];
      };
      complete_generation: {
        Args: { p_result: Json; p_run_id: string };
        Returns: {
          listed: boolean;
          replaced: string;
          saved: string;
        }[];
      };
      confirm_media_upload: {
        Args: {
          p_actual_mime_type: string;
          p_actual_size_bytes: number;
          p_asset_id: string;
        };
        Returns: {
          asset_id: string;
          bucket_id: string;
          mime_type: string;
          remaining_bytes: number;
          size_bytes: number;
          storage_path: string;
          used_bytes: number;
        }[];
      };
      create_remix_design: {
        Args: {
          p_actor_user_id?: string;
          p_name?: string;
          p_source_design_id: string;
          p_target_wedding_id: string;
        };
        Returns: {
          design_id: string;
          design_version_id: string;
          studio_design_id: string;
          studio_price_idr: number;
          studio_unlock_required: boolean;
          wedding_id: string;
        }[];
      };
      create_starter_design: {
        Args: {
          p_actor_id: string;
          p_fonts: Json;
          p_raw_css: string;
          p_sanitized_css: string;
          p_sanitizer_version: string;
          p_tokens: Json;
          p_wedding_id: string;
        };
        Returns: string;
      };
      create_wedding: {
        Args: {
          p_default_timezone: string;
          p_display_name?: string;
          p_end_at?: string;
          p_feature_keys?: string[];
          p_locale: string;
          p_partners: Json;
          p_slug: string;
          p_source_design_id?: string;
          p_start_at: string;
          p_title: string;
          p_until_finish?: boolean;
          p_venue_name: string;
        };
        Returns: {
          design_id: string;
          slug: string;
          wedding_id: string;
        }[];
      };
      delete_collection_item: {
        Args: {
          p_collection: string;
          p_expected?: Json;
          p_item_id: string;
          p_wedding_id: string;
        };
        Returns: Json;
      };
      delete_media_asset: {
        Args: { p_asset_id: string; p_confirmed_uses?: string[] };
        Returns: {
          bucket_id: string;
          remaining_bytes: number;
          storage_path: string;
          used_bytes: number;
        }[];
      };
      delete_occasion_section_item: {
        Args: {
          p_expected?: Json;
          p_item_id: string;
          p_occasion_id: string;
          p_section: string;
          p_wedding_id: string;
        };
        Returns: Json;
      };
      expire_stale_pending_media: {
        Args: { p_wedding_id?: string };
        Returns: undefined;
      };
      invitation_availability: {
        Args: { p_slug: string };
        Returns: {
          features: string[];
          id: string;
        }[];
      };
      invitation_css: {
        Args: { p_version: string };
        Returns: {
          sanitized_css: string;
          sanitizer_version: string;
        }[];
      };
      invitation_details: {
        Args: { p_id: string; p_token?: string };
        Returns: Json;
      };
      invitation_fingerprints: {
        Args: { p_id: string; p_salt: string };
        Returns: string[];
      };
      invitation_media: {
        Args: { p_assets: string[]; p_id: string };
        Returns: {
          id: string;
          storage_path: string;
        }[];
      };
      invitation_public: { Args: { p_slug: string }; Returns: Json };
      invitation_wishes: {
        Args: {
          p_before_created_at?: string;
          p_before_id?: string;
          p_id: string;
          p_limit?: number;
        };
        Returns: {
          author_name: string;
          couple_replied_at: string;
          couple_reply: string;
          created_at: string;
          id: string;
          is_attending: boolean;
          message: string;
        }[];
      };
      mark_billing_order_paid: {
        Args: {
          p_admin_notes?: string;
          p_order_id: string;
          p_payment_method: string;
          p_recorded_by?: string;
          p_reference_code?: string;
        };
        Returns: {
          buyer_user_id: string;
          order_id: string;
          payment_history_id: string;
          total_idr: number;
          wedding_id: string;
          wedding_slug: string;
        }[];
      };
      media_cleanup_candidates: {
        Args: Record<PropertyKey, never>;
        Returns: {
          bucket_id: string;
          storage_path: string;
        }[];
      };
      pin_countdown_occasion: {
        Args: { p_occasion_id?: string | null; p_wedding_id: string };
        Returns: undefined;
      };
      prune_expired_media: {
        Args: { p_removed_paths: string[] };
        Returns: undefined;
      };
      publish_design_version: {
        Args: {
          p_actor_id: string;
          p_design_id: string;
          p_version_id: string;
          p_wedding_id: string;
        };
        Returns: {
          new_listing: string;
          old_listing: string;
          replaced: string;
          wedding_slug: string;
        }[];
      };
      reclaim_stale_generation_runs: {
        Args: { p_design_id?: string };
        Returns: number;
      };
      refund_generation_credit: {
        Args: { p_error_code: string; p_error_detail?: Json; p_run_id: string };
        Returns: undefined;
      };
      reorder_collection_items: {
        Args: {
          p_collection: string;
          p_ids: string[];
          p_wedding_id: string;
        };
        Returns: Json;
      };
      delete_occasion_rundown_item: {
        Args: {
          p_expected?: Json;
          p_item_id: string;
          p_occasion_id: string;
          p_wedding_id: string;
        };
        Returns: Json;
      };
      reorder_events: {
        Args: { p_ids: string[]; p_occasion_id?: string; p_wedding_id: string };
        Returns: undefined;
      };
      reorder_occasion_rundown_items: {
        Args: {
          p_ids: string[];
          p_occasion_id: string;
          p_wedding_id: string;
        };
        Returns: Json;
      };
      save_occasion_rundown_item: {
        Args: {
          p_expected?: Json;
          p_item: Json;
          p_occasion_id: string;
          p_wedding_id: string;
        };
        Returns: Json;
      };
      reorder_home: {
        Args: { p_keys: string[]; p_wedding_id: string };
        Returns: undefined;
      };
      reserve_generation_credit: {
        Args: {
          p_actor_user_id: string;
          p_design_id: string;
          p_parent_version_id?: string;
          p_run_id?: string;
        };
        Returns: {
          credit_source: string;
          run_id: string;
          starter_credits_remaining: number;
          wallet_credits_balance: number;
        }[];
      };
      reserve_media_upload: {
        Args: {
          p_bucket_id?: string;
          p_category: string;
          p_mime_type: string;
          p_size_bytes: number;
          p_storage_path: string;
          p_wedding_id: string;
        };
        Returns: {
          asset_id: string;
          remaining_bytes: number;
          used_bytes: number;
        }[];
      };
      delete_faq_item: {
        Args: {
          p_expected_updated_at?: string | null;
          p_id: string;
          p_wedding_id: string;
        };
        Returns: undefined;
      };
      reorder_faqs: {
        Args: { p_ids: string[]; p_wedding_id: string };
        Returns: undefined;
      };
      save_collection_item: {
        Args: {
          p_collection: string;
          p_expected?: Json;
          p_item: Json;
          p_wedding_id: string;
        };
        Returns: Json;
      };
      save_faqs: {
        Args: { p_before: Json; p_rows: Json; p_wedding_id: string };
        Returns: undefined;
      };
      save_gift_collection_item: {
        Args: {
          p_collection: string;
          p_expected: Json;
          p_item: Json;
          p_item_id: string;
          p_wedding_id: string;
        };
        Returns: Json;
      };
      save_gift_field: {
        Args: {
          p_expected: Json;
          p_field: string;
          p_value: Json;
          p_wedding_id: string;
        };
        Returns: Json;
      };
      save_manual_version: {
        Args: {
          p_actor_id: string;
          p_design_id: string;
          p_parent_id: string;
          p_style: Json;
        };
        Returns: {
          listed: boolean;
          replaced: string;
          saved: string;
        }[];
      };
      save_occasion_section_item: {
        Args: {
          p_expected?: Json;
          p_item: Json;
          p_occasion_id: string;
          p_section: string;
          p_wedding_id: string;
        };
        Returns: Json;
      };
      studio_design_locked: { Args: { p_design_id: string }; Returns: boolean };
      submit_billing_order: {
        Args: {
          p_couple_note?: string;
          p_credit_pack_code?: string;
          p_design_id?: string;
          p_order_kind: string;
          p_transfer_reference?: string;
          p_wedding_id?: string;
        };
        Returns: {
          item_count: number;
          order_id: string;
          total_idr: number;
        }[];
      };
      submit_guest_rsvp: {
        Args: { p_responses: Json; p_token: string; p_wedding_id: string };
        Returns: Json;
      };
      transfer_wedding_ownership: {
        Args: { p_new_owner_id: string; p_wedding_id: string };
        Returns: undefined;
      };
      upsert_faq_item: {
        Args: {
          p_answer: string;
          p_category: string | null;
          p_expected_updated_at?: string | null;
          p_id: string | null;
          p_occasion_id: string | null;
          p_question: string;
          p_wedding_id: string;
        };
        Returns: {
          answer: string;
          category: string | null;
          id: string;
          occasion_id: string | null;
          question: string;
          sort_order: number;
          updated_at: string;
        }[];
      };
      wedding_media_usage: { Args: { p_wedding_id: string }; Returns: Json };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  'public'
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
