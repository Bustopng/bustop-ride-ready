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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      ad_campaigns: {
        Row: {
          activated_at: string | null
          advertiser_id: string
          body: string | null
          category_id: string | null
          city_id: string | null
          created_at: string
          cta_label: string | null
          currency_code: string
          destination_url: string | null
          end_date: string
          headline: string
          id: string
          image_path: string | null
          keywords: string[]
          name: string
          placement: Database["public"]["Enums"]["ad_placement"]
          price_per_day_minor: number
          provider_id: string | null
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          start_date: string
          status: Database["public"]["Enums"]["ad_status"]
          total_minor: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          advertiser_id: string
          body?: string | null
          category_id?: string | null
          city_id?: string | null
          created_at?: string
          cta_label?: string | null
          currency_code: string
          destination_url?: string | null
          end_date: string
          headline: string
          id?: string
          image_path?: string | null
          keywords?: string[]
          name: string
          placement: Database["public"]["Enums"]["ad_placement"]
          price_per_day_minor: number
          provider_id?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_date: string
          status?: Database["public"]["Enums"]["ad_status"]
          total_minor: number
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          advertiser_id?: string
          body?: string | null
          category_id?: string | null
          city_id?: string | null
          created_at?: string
          cta_label?: string | null
          currency_code?: string
          destination_url?: string | null
          end_date?: string
          headline?: string
          id?: string
          image_path?: string | null
          keywords?: string[]
          name?: string
          placement?: Database["public"]["Enums"]["ad_placement"]
          price_per_day_minor?: number
          provider_id?: string | null
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["ad_status"]
          total_minor?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_campaigns_advertiser_id_fkey"
            columns: ["advertiser_id"]
            isOneToOne: false
            referencedRelation: "advertisers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_campaigns_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "service_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_campaigns_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_campaigns_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "provider_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_conversions: {
        Row: {
          booking_id: string
          campaign_id: string
          click_event_id: number | null
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          campaign_id: string
          click_event_id?: number | null
          created_at?: string
          id?: string
        }
        Update: {
          booking_id?: string
          campaign_id?: string
          click_event_id?: number | null
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_conversions_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_conversions_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "ad_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_events: {
        Row: {
          campaign_id: string
          created_at: string
          event_type: Database["public"]["Enums"]["ad_event_type"]
          id: number
          session_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          event_type: Database["public"]["Enums"]["ad_event_type"]
          id?: never
          session_id: string
          user_id?: string | null
        }
        Update: {
          campaign_id?: string
          created_at?: string
          event_type?: Database["public"]["Enums"]["ad_event_type"]
          id?: never
          session_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ad_events_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "ad_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_payments: {
        Row: {
          advertiser_name: string
          amount_minor: number
          campaign_id: string | null
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          currency_code: string
          gateway: string | null
          id: string
          method: string
          note: string | null
          placement: Database["public"]["Enums"]["ad_placement"]
          reference: string
          status: Database["public"]["Enums"]["ad_payment_status"]
        }
        ComputedFields: never
        Insert: {
          advertiser_name: string
          amount_minor: number
          campaign_id?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          currency_code: string
          gateway?: string | null
          id?: string
          method?: string
          note?: string | null
          placement: Database["public"]["Enums"]["ad_placement"]
          reference: string
          status?: Database["public"]["Enums"]["ad_payment_status"]
        }
        Update: {
          advertiser_name?: string
          amount_minor?: number
          campaign_id?: string | null
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          currency_code?: string
          gateway?: string | null
          id?: string
          method?: string
          note?: string | null
          placement?: Database["public"]["Enums"]["ad_placement"]
          reference?: string
          status?: Database["public"]["Enums"]["ad_payment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "ad_payments_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: true
            referencedRelation: "ad_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_placement_prices: {
        Row: {
          currency_code: string
          is_enabled: boolean
          max_days: number
          min_days: number
          placement: Database["public"]["Enums"]["ad_placement"]
          price_per_day_minor: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          currency_code: string
          is_enabled?: boolean
          max_days?: number
          min_days?: number
          placement: Database["public"]["Enums"]["ad_placement"]
          price_per_day_minor?: number | null
          updated_at?: string
        }
        Update: {
          currency_code?: string
          is_enabled?: boolean
          max_days?: number
          min_days?: number
          placement?: Database["public"]["Enums"]["ad_placement"]
          price_per_day_minor?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      ad_settings: {
        Row: {
          attribution_window_days: number
          id: boolean
          manual_payment_enabled: boolean
          payment_instructions: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attribution_window_days?: number
          id?: boolean
          manual_payment_enabled?: boolean
          payment_instructions?: string | null
          updated_at?: string
        }
        Update: {
          attribution_window_days?: number
          id?: boolean
          manual_payment_enabled?: boolean
          payment_instructions?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      admin_actions: {
        Row: {
          action: string
          admin_id: string
          admin_name: string
          created_at: string
          id: string
          note: string | null
          target_id: string | null
          target_label: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          admin_name: string
          created_at?: string
          id?: string
          note?: string | null
          target_id?: string | null
          target_label: string
          target_type: string
        }
        Update: {
          action?: string
          admin_id?: string
          admin_name?: string
          created_at?: string
          id?: string
          note?: string | null
          target_id?: string | null
          target_label?: string
          target_type?: string
        }
        Relationships: []
      }
      advertisers: {
        Row: {
          advertiser_type: Database["public"]["Enums"]["advertiser_type"]
          contact_email: string
          contact_phone: string | null
          created_at: string
          id: string
          is_suspended: boolean
          name: string
          owner_user_id: string
          provider_id: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          advertiser_type: Database["public"]["Enums"]["advertiser_type"]
          contact_email: string
          contact_phone?: string | null
          created_at?: string
          id?: string
          is_suspended?: boolean
          name: string
          owner_user_id: string
          provider_id?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          advertiser_type?: Database["public"]["Enums"]["advertiser_type"]
          contact_email?: string
          contact_phone?: string | null
          created_at?: string
          id?: string
          is_suspended?: boolean
          name?: string
          owner_user_id?: string
          provider_id?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "advertisers_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "advertisers_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: true
            referencedRelation: "provider_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_events: {
        Row: {
          actor_id: string | null
          actor_role: Database["public"]["Enums"]["app_role"]
          booking_id: string
          created_at: string
          id: string
          note: string | null
          status: Database["public"]["Enums"]["booking_status"]
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_role: Database["public"]["Enums"]["app_role"]
          booking_id: string
          created_at?: string
          id?: string
          note?: string | null
          status: Database["public"]["Enums"]["booking_status"]
        }
        Update: {
          actor_id?: string | null
          actor_role?: Database["public"]["Enums"]["app_role"]
          booking_id?: string
          created_at?: string
          id?: string
          note?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
        }
        Relationships: [
          {
            foreignKeyName: "booking_events_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_messages: {
        Row: {
          body: string
          booking_id: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          booking_id: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
        }
        Update: {
          body?: string
          booking_id?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_messages_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          address_line: string | null
          booking_type: Database["public"]["Enums"]["booking_type"]
          branch_id: string | null
          cancelled_by: Database["public"]["Enums"]["app_role"] | null
          city_id: string | null
          contact_phone: string
          created_at: string
          currency_code: string
          customer_id: string
          customer_name: string
          customer_note: string | null
          delivery_address_line: string | null
          delivery_city_id: string | null
          delivery_neighborhood: string | null
          duration_minutes: number | null
          id: string
          location_mode: Database["public"]["Enums"]["booking_location_mode"]
          neighborhood: string | null
          pricing_model: Database["public"]["Enums"]["pricing_model"]
          provider_id: string
          provider_note: string | null
          reference: string
          scheduled_end: string
          scheduled_start: string
          service_amount_minor: number | null
          service_id: string | null
          service_name: string
          status: Database["public"]["Enums"]["booking_status"]
          timezone: string
          total_minor: number | null
          travel_fee_minor: number
          unit_price_minor: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_line?: string | null
          booking_type: Database["public"]["Enums"]["booking_type"]
          branch_id?: string | null
          cancelled_by?: Database["public"]["Enums"]["app_role"] | null
          city_id?: string | null
          contact_phone: string
          created_at?: string
          currency_code: string
          customer_id: string
          customer_name: string
          customer_note?: string | null
          delivery_address_line?: string | null
          delivery_city_id?: string | null
          delivery_neighborhood?: string | null
          duration_minutes?: number | null
          id?: string
          location_mode: Database["public"]["Enums"]["booking_location_mode"]
          neighborhood?: string | null
          pricing_model: Database["public"]["Enums"]["pricing_model"]
          provider_id: string
          provider_note?: string | null
          reference: string
          scheduled_end: string
          scheduled_start: string
          service_amount_minor?: number | null
          service_id?: string | null
          service_name: string
          status?: Database["public"]["Enums"]["booking_status"]
          timezone: string
          total_minor?: number | null
          travel_fee_minor?: number
          unit_price_minor?: number | null
          updated_at?: string
        }
        Update: {
          address_line?: string | null
          booking_type?: Database["public"]["Enums"]["booking_type"]
          branch_id?: string | null
          cancelled_by?: Database["public"]["Enums"]["app_role"] | null
          city_id?: string | null
          contact_phone?: string
          created_at?: string
          currency_code?: string
          customer_id?: string
          customer_name?: string
          customer_note?: string | null
          delivery_address_line?: string | null
          delivery_city_id?: string | null
          delivery_neighborhood?: string | null
          duration_minutes?: number | null
          id?: string
          location_mode?: Database["public"]["Enums"]["booking_location_mode"]
          neighborhood?: string | null
          pricing_model?: Database["public"]["Enums"]["pricing_model"]
          provider_id?: string
          provider_note?: string | null
          reference?: string
          scheduled_end?: string
          scheduled_start?: string
          service_amount_minor?: number | null
          service_id?: string | null
          service_name?: string
          status?: Database["public"]["Enums"]["booking_status"]
          timezone?: string
          total_minor?: number | null
          travel_fee_minor?: number
          unit_price_minor?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "business_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_delivery_city_id_fkey"
            columns: ["delivery_city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "provider_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "provider_services"
            referencedColumns: ["id"]
          },
        ]
      }
      business_locations: {
        Row: {
          address_line: string | null
          business_id: string
          city_id: string
          country_id: string
          created_at: string
          id: string
          is_active: boolean
          is_primary: boolean
          latitude: number | null
          longitude: number | null
          name: string
          neighborhood: string | null
          phone: string | null
          provider_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_line?: string | null
          business_id: string
          city_id: string
          country_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_primary?: boolean
          latitude?: number | null
          longitude?: number | null
          name: string
          neighborhood?: string | null
          phone?: string | null
          provider_id: string
          updated_at?: string
        }
        Update: {
          address_line?: string | null
          business_id?: string
          city_id?: string
          country_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_primary?: boolean
          latitude?: number | null
          longitude?: number | null
          name?: string
          neighborhood?: string | null
          phone?: string | null
          provider_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_locations_business_id_provider_id_fkey"
            columns: ["business_id", "provider_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id", "provider_id"]
          },
          {
            foreignKeyName: "business_locations_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_locations_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_locations_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "provider_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          business_email: string | null
          business_phone: string | null
          created_at: string
          id: string
          legal_name: string
          provider_id: string
          registration_number: string | null
          team_size: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          business_email?: string | null
          business_phone?: string | null
          created_at?: string
          id?: string
          legal_name: string
          provider_id: string
          registration_number?: string | null
          team_size?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          business_email?: string | null
          business_phone?: string | null
          created_at?: string
          id?: string
          legal_name?: string
          provider_id?: string
          registration_number?: string | null
          team_size?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "businesses_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: true
            referencedRelation: "provider_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cities: {
        Row: {
          country_id: string
          created_at: string
          id: string
          is_active: boolean
          is_featured: boolean
          latitude: number | null
          longitude: number | null
          name: string
          region_id: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          country_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_featured?: boolean
          latitude?: number | null
          longitude?: number | null
          name: string
          region_id: string
          slug: string
          sort_order?: number
        }
        Update: {
          country_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          is_featured?: boolean
          latitude?: number | null
          longitude?: number | null
          name?: string
          region_id?: string
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "cities_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cities_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      countries: {
        Row: {
          created_at: string
          currency_code: string
          default_language: string
          id: string
          is_active: boolean
          iso_code: string
          name: string
          phone_code: string
          timezone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency_code: string
          default_language?: string
          id?: string
          is_active?: boolean
          iso_code: string
          name: string
          phone_code: string
          timezone?: string
        }
        Update: {
          created_at?: string
          currency_code?: string
          default_language?: string
          id?: string
          is_active?: boolean
          iso_code?: string
          name?: string
          phone_code?: string
          timezone?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          booking_id: string | null
          created_at: string
          id: string
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          booking_id?: string | null
          created_at?: string
          id?: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          booking_id?: string | null
          created_at?: string
          id?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          city_id: string | null
          country_id: string | null
          created_at: string
          full_name: string
          id: string
          neighborhood: string | null
          phone: string | null
          phone_verified_at: string | null
          preferred_language: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          city_id?: string | null
          country_id?: string | null
          created_at?: string
          full_name?: string
          id: string
          neighborhood?: string | null
          phone?: string | null
          phone_verified_at?: string | null
          preferred_language?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          city_id?: string | null
          country_id?: string | null
          created_at?: string
          full_name?: string
          id?: string
          neighborhood?: string | null
          phone?: string | null
          phone_verified_at?: string | null
          preferred_language?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_availability: {
        Row: {
          created_at: string
          end_time: string
          id: string
          provider_id: string
          start_time: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_time: string
          id?: string
          provider_id: string
          start_time: string
          weekday: number
        }
        Update: {
          created_at?: string
          end_time?: string
          id?: string
          provider_id?: string
          start_time?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "provider_availability_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "provider_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_categories: {
        Row: {
          category_id: string
          created_at: string
          id: string
          provider_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          id?: string
          provider_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          id?: string
          provider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "service_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_categories_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "provider_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_profiles: {
        Row: {
          accepts_instant: boolean
          address_line: string | null
          bio: string | null
          city_id: string
          completed_bookings: number
          country_id: string
          cover_url: string | null
          created_at: string
          currency_code: string
          display_name: string
          gallery: string[]
          id: string
          is_active: boolean
          is_sample: boolean
          is_verified: boolean
          latitude: number | null
          logo_url: string | null
          longitude: number | null
          min_booking_minor: number | null
          neighborhood: string | null
          owner_user_id: string | null
          primary_category_id: string | null
          provider_type: Database["public"]["Enums"]["provider_type"]
          rating_avg: number
          rating_count: number
          response_rate: number | null
          service_location_type: Database["public"]["Enums"]["service_location_type"]
          slug: string
          tagline: string | null
          travel_fee_minor: number | null
          updated_at: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          accepts_instant?: boolean
          address_line?: string | null
          bio?: string | null
          city_id: string
          completed_bookings?: number
          country_id: string
          cover_url?: string | null
          created_at?: string
          currency_code?: string
          display_name: string
          gallery?: string[]
          id?: string
          is_active?: boolean
          is_sample?: boolean
          is_verified?: boolean
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          min_booking_minor?: number | null
          neighborhood?: string | null
          owner_user_id?: string | null
          primary_category_id?: string | null
          provider_type?: Database["public"]["Enums"]["provider_type"]
          rating_avg?: number
          rating_count?: number
          response_rate?: number | null
          service_location_type?: Database["public"]["Enums"]["service_location_type"]
          slug: string
          tagline?: string | null
          travel_fee_minor?: number | null
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          accepts_instant?: boolean
          address_line?: string | null
          bio?: string | null
          city_id?: string
          completed_bookings?: number
          country_id?: string
          cover_url?: string | null
          created_at?: string
          currency_code?: string
          display_name?: string
          gallery?: string[]
          id?: string
          is_active?: boolean
          is_sample?: boolean
          is_verified?: boolean
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          min_booking_minor?: number | null
          neighborhood?: string | null
          owner_user_id?: string | null
          primary_category_id?: string | null
          provider_type?: Database["public"]["Enums"]["provider_type"]
          rating_avg?: number
          rating_count?: number
          response_rate?: number | null
          service_location_type?: Database["public"]["Enums"]["service_location_type"]
          slug?: string
          tagline?: string | null
          travel_fee_minor?: number | null
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "provider_profiles_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_profiles_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_profiles_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_profiles_primary_category_id_fkey"
            columns: ["primary_category_id"]
            isOneToOne: false
            referencedRelation: "service_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_services: {
        Row: {
          booking_type: Database["public"]["Enums"]["booking_type"]
          category_id: string
          created_at: string
          currency_code: string
          description: string | null
          duration_minutes: number | null
          id: string
          is_active: boolean
          name: string
          photo_url: string | null
          price_minor: number | null
          pricing_model: Database["public"]["Enums"]["pricing_model"]
          provider_id: string
          service_location_type: Database["public"]["Enums"]["service_location_type"]
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booking_type?: Database["public"]["Enums"]["booking_type"]
          category_id: string
          created_at?: string
          currency_code?: string
          description?: string | null
          duration_minutes?: number | null
          id?: string
          is_active?: boolean
          name: string
          photo_url?: string | null
          price_minor?: number | null
          pricing_model?: Database["public"]["Enums"]["pricing_model"]
          provider_id: string
          service_location_type?: Database["public"]["Enums"]["service_location_type"]
          sort_order?: number
          updated_at?: string
        }
        Update: {
          booking_type?: Database["public"]["Enums"]["booking_type"]
          category_id?: string
          created_at?: string
          currency_code?: string
          description?: string | null
          duration_minutes?: number | null
          id?: string
          is_active?: boolean
          name?: string
          photo_url?: string | null
          price_minor?: number | null
          pricing_model?: Database["public"]["Enums"]["pricing_model"]
          provider_id?: string
          service_location_type?: Database["public"]["Enums"]["service_location_type"]
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_services_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "service_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_services_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "provider_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      regions: {
        Row: {
          country_id: string
          created_at: string
          id: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          country_id: string
          created_at?: string
          id?: string
          name: string
          slug: string
        }
        Update: {
          country_id?: string
          created_at?: string
          id?: string
          name?: string
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "regions_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          body: string | null
          booking_id: string
          created_at: string
          customer_id: string
          id: string
          provider_id: string
          rating: number
          service_id: string | null
          service_name: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          booking_id: string
          created_at?: string
          customer_id: string
          id?: string
          provider_id: string
          rating: number
          service_id?: string | null
          service_name: string
        }
        Update: {
          body?: string | null
          booking_id?: string
          created_at?: string
          customer_id?: string
          id?: string
          provider_id?: string
          rating?: number
          service_id?: string | null
          service_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "provider_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "provider_services"
            referencedColumns: ["id"]
          },
        ]
      }
      service_areas: {
        Row: {
          city_id: string
          created_at: string
          id: string
          neighborhood: string | null
          provider_id: string
          travel_fee_minor: number | null
        }
        ComputedFields: never
        Insert: {
          city_id: string
          created_at?: string
          id?: string
          neighborhood?: string | null
          provider_id: string
          travel_fee_minor?: number | null
        }
        Update: {
          city_id?: string
          created_at?: string
          id?: string
          neighborhood?: string | null
          provider_id?: string
          travel_fee_minor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "service_areas_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_areas_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "provider_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      service_categories: {
        Row: {
          created_at: string
          default_booking_type: Database["public"]["Enums"]["booking_type"]
          description: string | null
          icon: string | null
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          parent_id: string | null
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_booking_type?: Database["public"]["Enums"]["booking_type"]
          description?: string | null
          icon?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          parent_id?: string | null
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          default_booking_type?: Database["public"]["Enums"]["booking_type"]
          description?: string | null
          icon?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "service_categories"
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
        ComputedFields: never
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      ad_require_admin: { Args: Record<PropertyKey, never>; Returns: string }
      admin_ad_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          advertiser_count: number
          awaiting_minor: number
          awaiting_payment: number
          confirmed_minor: number
          currency_code: string
          pending_review: number
          running: number
        }[]
      }
      admin_ad_revenue_report: {
        Args: Record<PropertyKey, never>
        Returns: {
          currency_code: string
          month: string
          payment_count: number
          placement: Database["public"]["Enums"]["ad_placement"]
          revenue_minor: number
        }[]
      }
      admin_cancel_booking: {
        Args: { p_booking_id: string; p_reason: string }
        Returns: Database["public"]["Enums"]["booking_status"]
      }
      admin_confirm_ad_payment: {
        Args: { p_campaign_id: string; p_note?: string }
        Returns: Database["public"]["Enums"]["ad_status"]
      }
      admin_list_bookings: {
        Args: {
          p_group?: string
          p_limit?: number
          p_offset?: number
          p_query?: string
        }
        Returns: {
          contact_phone: string
          created_at: string
          currency_code: string
          customer_name: string
          id: string
          location_mode: Database["public"]["Enums"]["booking_location_mode"]
          provider_name: string
          provider_slug: string
          reference: string
          scheduled_start: string
          service_name: string
          status: Database["public"]["Enums"]["booking_status"]
          timezone: string
          total_count: number
          total_minor: number
        }[]
      }
      admin_list_categories: {
        Args: Record<PropertyKey, never>
        Returns: {
          default_booking_type: Database["public"]["Enums"]["booking_type"]
          description: string
          id: string
          is_active: boolean
          name: string
          parent_id: string
          service_count: number
          slug: string
          sort_order: number
        }[]
      }
      admin_list_cities: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          is_active: boolean
          is_featured: boolean
          name: string
          provider_count: number
          region_id: string
          region_name: string
          slug: string
          sort_order: number
        }[]
      }
      admin_list_people: {
        Args: {
          p_filter?: string
          p_limit?: number
          p_offset?: number
          p_query?: string
        }
        Returns: {
          booking_count: number
          city_name: string
          created_at: string
          email: string
          email_confirmed: boolean
          full_name: string
          id: string
          is_admin: boolean
          last_sign_in_at: string
          phone: string
          provider_name: string
          provider_slug: string
          total_count: number
        }[]
      }
      admin_list_providers: {
        Args: {
          p_filter?: string
          p_limit?: number
          p_offset?: number
          p_query?: string
        }
        Returns: {
          booking_count: number
          category_name: string
          city_name: string
          created_at: string
          display_name: string
          id: string
          is_active: boolean
          is_sample: boolean
          is_verified: boolean
          owner_email: string
          owner_id: string
          owner_name: string
          phone: string
          provider_type: Database["public"]["Enums"]["provider_type"]
          rating_avg: number
          rating_count: number
          service_count: number
          slug: string
          total_count: number
        }[]
      }
      admin_log: {
        Args: {
          p_action: string
          p_label: string
          p_note: string
          p_target_id: string
          p_target_type: string
        }
        Returns: undefined
      }
      admin_ops_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_review_ad_campaign: {
        Args: { p_approve: boolean; p_campaign_id: string; p_note?: string }
        Returns: Database["public"]["Enums"]["ad_status"]
      }
      admin_save_category: {
        Args: {
          p_default_booking_type: Database["public"]["Enums"]["booking_type"]
          p_description: string
          p_id: string
          p_is_active: boolean
          p_name: string
          p_parent_id: string
          p_sort_order: number
        }
        Returns: string
      }
      admin_save_city: {
        Args: {
          p_id: string
          p_is_active: boolean
          p_is_featured: boolean
          p_name: string
          p_region_id: string
          p_sort_order: number
        }
        Returns: string
      }
      admin_set_ad_campaign_state: {
        Args: { p_action: string; p_campaign_id: string; p_note?: string }
        Returns: Database["public"]["Enums"]["ad_status"]
      }
      admin_set_ad_price: {
        Args: {
          p_enabled: boolean
          p_max_days: number
          p_min_days: number
          p_placement: Database["public"]["Enums"]["ad_placement"]
          p_price_per_day_minor: number
        }
        Returns: undefined
      }
      admin_set_admin: {
        Args: { p_grant: boolean; p_user_id: string }
        Returns: undefined
      }
      admin_set_advertiser_suspended: {
        Args: { p_advertiser_id: string; p_suspended: boolean }
        Returns: undefined
      }
      admin_set_provider_state: {
        Args: { p_action: string; p_note?: string; p_provider_id: string }
        Returns: undefined
      }
      admin_update_ad_settings: {
        Args: {
          p_attribution_window_days: number
          p_manual_payment_enabled: boolean
          p_payment_instructions: string
        }
        Returns: undefined
      }
      advertiser_set_campaign_state: {
        Args: { p_action: string; p_campaign_id: string }
        Returns: Database["public"]["Enums"]["ad_status"]
      }
      attribute_booking_to_ad: {
        Args: { p_booking_id: string; p_session_id: string }
        Returns: boolean
      }
      booking_record: {
        Args: {
          p_actor_role: Database["public"]["Enums"]["app_role"]
          p_body: string
          p_booking_id: string
          p_note: string
          p_notify: string
          p_status: Database["public"]["Enums"]["booking_status"]
          p_title: string
        }
        Returns: undefined
      }
      cancel_booking: {
        Args: { p_booking_id: string; p_reason?: string }
        Returns: Database["public"]["Enums"]["booking_status"]
      }
      create_advertiser_account: {
        Args: {
          p_email: string
          p_name: string
          p_phone?: string
          p_type: Database["public"]["Enums"]["advertiser_type"]
          p_website?: string
        }
        Returns: string
      }
      create_booking: {
        Args: {
          p_address_line?: string
          p_branch_id?: string
          p_city_slug?: string
          p_contact_phone: string
          p_delivery_address_line?: string
          p_delivery_city_slug?: string
          p_delivery_neighborhood?: string
          p_location_mode: Database["public"]["Enums"]["booking_location_mode"]
          p_neighborhood?: string
          p_note?: string
          p_scheduled_start: string
          p_service_id: string
        }
        Returns: string
      }
      create_provider_account: {
        Args: {
          p_address_line?: string
          p_bio?: string
          p_business_phone?: string
          p_category_slug: string
          p_category_slugs?: string[]
          p_city_slug: string
          p_display_name: string
          p_legal_name?: string
          p_neighborhood?: string
          p_provider_type: Database["public"]["Enums"]["provider_type"]
          p_registration_number?: string
          p_service_location_type: Database["public"]["Enums"]["service_location_type"]
          p_tagline?: string
          p_team_size?: string
        }
        Returns: string
      }
      customer_accept_quote: {
        Args: { p_booking_id: string }
        Returns: Database["public"]["Enums"]["booking_status"]
      }
      customer_confirm_completion: {
        Args: { p_booking_id: string }
        Returns: Database["public"]["Enums"]["booking_status"]
      }
      get_active_ads: {
        Args: {
          p_category_slug?: string
          p_city_slug?: string
          p_limit?: number
          p_placement: Database["public"]["Enums"]["ad_placement"]
          p_query?: string
        }
        Returns: {
          advertiser_name: string
          body: string
          campaign_id: string
          category_image_url: string
          city_name: string
          cover_url: string
          cta_label: string
          currency_code: string
          destination_url: string
          display_name: string
          from_price_minor: number
          has_image: boolean
          headline: string
          id: string
          is_verified: boolean
          neighborhood: string
          rating_avg: number
          rating_count: number
          service_location_type: Database["public"]["Enums"]["service_location_type"]
          slug: string
          tagline: string
        }[]
      }
      get_ad_campaign_daily: {
        Args: { p_campaign_id: string }
        Returns: {
          booking_count: number
          clicks: number
          day: string
          engagements: number
          impressions: number
        }[]
      }
      get_ad_campaign_stats: {
        Args: { p_advertiser_id?: string }
        Returns: {
          booking_count: number
          booking_value_minor: number
          campaign_id: string
          clicks: number
          completed_count: number
          engagements: number
          impressions: number
        }[]
      }
      get_available_slots: {
        Args: { p_date: string; p_service_id: string }
        Returns: {
          slot_start: string
        }[]
      }
      get_chat_threads: {
        Args: { p_limit?: number; p_offset?: number }
        Returns: {
          booking_id: string
          last_at: string
          last_body: string
          other_name: string
          reference: string
          service_name: string
          unread_count: number
        }[]
      }
      get_provider_reviews: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_provider_id: string
          p_service_id?: string
        }
        Returns: {
          body: string
          created_at: string
          id: string
          rating: number
          service_id: string
          service_name: string
          total_count: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_booking_chat_participant: {
        Args: { p_booking_id: string }
        Returns: boolean
      }
      provider_advance_booking: {
        Args: { p_booking_id: string }
        Returns: Database["public"]["Enums"]["booking_status"]
      }
      provider_respond_booking: {
        Args: {
          p_accept: boolean
          p_booking_id: string
          p_note?: string
          p_price_minor?: number
        }
        Returns: Database["public"]["Enums"]["booking_status"]
      }
      record_ad_event: {
        Args: {
          p_campaign_id: string
          p_event_type: Database["public"]["Enums"]["ad_event_type"]
          p_session_id: string
        }
        Returns: boolean
      }
      save_ad_campaign: {
        Args: {
          p_body?: string
          p_campaign_id?: string
          p_category_slug?: string
          p_city_slug?: string
          p_cta_label?: string
          p_destination_url?: string
          p_end_date: string
          p_headline: string
          p_image_path?: string
          p_keywords?: string[]
          p_name: string
          p_placement: Database["public"]["Enums"]["ad_placement"]
          p_start_date: string
        }
        Returns: string
      }
      search_providers: {
        Args: {
          p_category_slug?: string
          p_city_slug?: string
          p_instant_only?: boolean
          p_limit?: number
          p_location_type?: string
          p_max_price_minor?: number
          p_offset?: number
          p_query?: string
          p_sort?: string
          p_verified_only?: boolean
          p_weekday?: number
        }
        Returns: {
          accepts_instant: boolean
          category_image_url: string
          category_name: string
          category_slug: string
          city_name: string
          city_slug: string
          completed_bookings: number
          cover_url: string
          currency_code: string
          display_name: string
          from_price_minor: number
          id: string
          is_sample: boolean
          is_verified: boolean
          logo_url: string
          matched_services: string[]
          neighborhood: string
          provider_type: Database["public"]["Enums"]["provider_type"]
          rating_avg: number
          rating_count: number
          region_name: string
          service_count: number
          service_location_type: Database["public"]["Enums"]["service_location_type"]
          slug: string
          tagline: string
          total_count: number
        }[]
      }
      set_provider_availability: { Args: { p_slots: Json }; Returns: number }
      set_provider_categories: { Args: { p_slugs: string[] }; Returns: number }
      submit_booking_review: {
        Args: { p_body?: string; p_booking_id: string; p_rating: number }
        Returns: string
      }
    }
    Enums: {
      ad_event_type: "impression" | "click" | "engagement"
      ad_payment_status: "pending" | "confirmed" | "cancelled"
      ad_placement:
        | "featured_card"
        | "sponsored_section"
        | "banner"
        | "sponsored_offer"
        | "sponsored_search"
      ad_status:
        | "pending_review"
        | "rejected"
        | "awaiting_payment"
        | "active"
        | "paused"
        | "cancelled"
      advertiser_type: "business" | "external"
      app_role: "customer" | "provider" | "admin"
      booking_location_mode: "at_provider" | "at_customer" | "pickup_delivery"
      booking_status:
        | "requested"
        | "quoted"
        | "confirmed"
        | "in_progress"
        | "collected"
        | "processing"
        | "out_for_delivery"
        | "awaiting_confirmation"
        | "completed"
        | "declined"
        | "cancelled"
      booking_type: "instant" | "scheduled" | "pickup_delivery"
      pricing_model: "fixed" | "hourly" | "starting_from" | "quote"
      provider_type: "individual" | "business"
      service_location_type:
        | "at_provider"
        | "at_customer"
        | "both"
        | "pickup_delivery"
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
      ad_event_type: ["impression", "click", "engagement"],
      ad_payment_status: ["pending", "confirmed", "cancelled"],
      ad_placement: [
        "featured_card",
        "sponsored_section",
        "banner",
        "sponsored_offer",
        "sponsored_search",
      ],
      ad_status: [
        "pending_review",
        "rejected",
        "awaiting_payment",
        "active",
        "paused",
        "cancelled",
      ],
      advertiser_type: ["business", "external"],
      app_role: ["customer", "provider", "admin"],
      booking_location_mode: ["at_provider", "at_customer", "pickup_delivery"],
      booking_status: [
        "requested",
        "quoted",
        "confirmed",
        "in_progress",
        "collected",
        "processing",
        "out_for_delivery",
        "awaiting_confirmation",
        "completed",
        "declined",
        "cancelled",
      ],
      booking_type: ["instant", "scheduled", "pickup_delivery"],
      pricing_model: ["fixed", "hourly", "starting_from", "quote"],
      provider_type: ["individual", "business"],
      service_location_type: [
        "at_provider",
        "at_customer",
        "both",
        "pickup_delivery",
      ],
    },
  },
} as const
