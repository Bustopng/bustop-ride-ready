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
        }
        Relationships: []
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      search_providers: {
        Args: {
          p_category_slug?: string
          p_city_slug?: string
          p_limit?: number
          p_location_type?: string
          p_offset?: number
          p_query?: string
          p_sort?: string
        }
        Returns: {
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
    }
    Enums: {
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
