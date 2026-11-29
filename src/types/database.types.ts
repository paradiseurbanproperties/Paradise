
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {

  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "categories": {
                  Row: {
                    "created_at": string,"description": string,"id": string,"is_active": boolean,"name": string,"parent_id": string | null,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string,"id"?: string,"is_active"?: boolean,"name": string,"parent_id"?: string | null,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"parent_id"?: string | null,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"favorites": {
                  Row: {
                    "created_at": string,"listing_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"listing_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"listing_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "favorites_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "marketplace_listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"listing_images": {
                  Row: {
                    "alt_text": string,"byte_size": number,"created_at": string,"height": number,"id": string,"listing_id": string,"mime_type": string,"position": number,"storage_path": string,"width": number
                  }
                  ComputedFields: never
                  Insert: {
                    "alt_text"?: string,"byte_size": number,"created_at"?: string,"height": number,"id"?: string,"listing_id": string,"mime_type"?: string,"position": number,"storage_path": string,"width": number
                  }
                  Update: {
                    "alt_text"?: string,"byte_size"?: number,"created_at"?: string,"height"?: number,"id"?: string,"listing_id"?: string,"mime_type"?: string,"position"?: number,"storage_path"?: string,"width"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "listing_images_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listing_images_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "marketplace_listings"
      referencedColumns: ["id"]
    }
                  ]
                },"listing_policy_acceptances": {
                  Row: {
                    "accepted_at": string,"policy_version": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string,"policy_version": string,"user_id": string
                  }
                  Update: {
                    "accepted_at"?: string,"policy_version"?: string,"user_id"?: string
                  }
                  Relationships: [

                  ]
                },"listing_price_history": {
                  Row: {
                    "changed_at": string,"changed_by": string | null,"currency": string,"id": string,"listing_id": string,"new_price_mxn_minor": number,"previous_price_mxn_minor": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_at"?: string,"changed_by"?: string | null,"currency"?: string,"id"?: string,"listing_id": string,"new_price_mxn_minor": number,"previous_price_mxn_minor"?: number | null
                  }
                  Update: {
                    "changed_at"?: string,"changed_by"?: string | null,"currency"?: string,"id"?: string,"listing_id"?: string,"new_price_mxn_minor"?: number,"previous_price_mxn_minor"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "listing_price_history_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listing_price_history_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "marketplace_listings"
      referencedColumns: ["id"]
    }
                  ]
                },"listing_report_events": {
                  Row: {
                    "actor_id": string | null,"created_at": string,"event_type": string,"id": string,"new_status": string,"previous_status": string | null,"report_id": string,"resolution_code": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"created_at"?: string,"event_type": string,"id"?: string,"new_status": string,"previous_status"?: string | null,"report_id": string,"resolution_code"?: string | null
                  }
                  Update: {
                    "actor_id"?: string | null,"created_at"?: string,"event_type"?: string,"id"?: string,"new_status"?: string,"previous_status"?: string | null,"report_id"?: string,"resolution_code"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "listing_report_events_report_id_fkey"
      columns: ["report_id"]
isOneToOne: false
      referencedRelation: "listing_reports"
      referencedColumns: ["id"]
    }
                  ]
                },"listing_reports": {
                  Row: {
                    "created_at": string,"details": string,"id": string,"listing_id": string | null,"listing_seller_id": string | null,"listing_title_snapshot": string,"reason_code": string,"reporter_id": string | null,"resolution_code": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string,"id"?: string,"listing_id"?: string | null,"listing_seller_id"?: string | null,"listing_title_snapshot": string,"reason_code": string,"reporter_id"?: string | null,"resolution_code"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"details"?: string,"id"?: string,"listing_id"?: string | null,"listing_seller_id"?: string | null,"listing_title_snapshot"?: string,"reason_code"?: string,"reporter_id"?: string | null,"resolution_code"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "listing_reports_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listing_reports_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "marketplace_listings"
      referencedColumns: ["id"]
    }
                  ]
                },"listing_status_history": {
                  Row: {
                    "actor_id": string | null,"changed_at": string,"id": string,"listing_id": string,"new_status": string,"previous_status": string | null,"reason_code": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"changed_at"?: string,"id"?: string,"listing_id": string,"new_status": string,"previous_status"?: string | null,"reason_code": string
                  }
                  Update: {
                    "actor_id"?: string | null,"changed_at"?: string,"id"?: string,"listing_id"?: string,"new_status"?: string,"previous_status"?: string | null,"reason_code"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "listing_status_history_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listing_status_history_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "marketplace_listings"
      referencedColumns: ["id"]
    }
                  ]
                },"listings": {
                  Row: {
                    "brand": string | null,"category_id": string,"circularity_type": string,"created_at": string,"currency": string,"delivery_options": (string)[],"description": string,"id": string,"is_price_negotiable": boolean,"municipality": string | null,"physical_condition": string,"price_mxn_minor": number,"search_document": unknown,"seller_id": string,"state": string | null,"status": string,"title": string,"updated_at": string,"weight_grams": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "brand"?: string | null,"category_id": string,"circularity_type": string,"created_at"?: string,"currency"?: string,"delivery_options"?: (string)[],"description": string,"id"?: string,"is_price_negotiable"?: boolean,"municipality"?: string | null,"physical_condition": string,"price_mxn_minor": number,"search_document"?: never,"seller_id"?: string,"state"?: string | null,"status"?: string,"title": string,"updated_at"?: string,"weight_grams"?: number | null
                  }
                  Update: {
                    "brand"?: string | null,"category_id"?: string,"circularity_type"?: string,"created_at"?: string,"currency"?: string,"delivery_options"?: (string)[],"description"?: string,"id"?: string,"is_price_negotiable"?: boolean,"municipality"?: string | null,"physical_condition"?: string,"price_mxn_minor"?: number,"search_document"?: never,"seller_id"?: string,"state"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string,"weight_grams"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "listings_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"bio": string,"created_at": string,"display_name": string,"id": string,"municipality": string | null,"updated_at": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"bio"?: string,"created_at"?: string,"display_name": string,"id": string,"municipality"?: string | null,"updated_at"?: string,"username": string
                  }
                  Update: {
                    "avatar_path"?: string | null,"bio"?: string,"created_at"?: string,"display_name"?: string,"id"?: string,"municipality"?: string | null,"updated_at"?: string,"username"?: string
                  }
                  Relationships: [

                  ]
                },"user_consents": {
                  Row: {
                    "accepted_at": string,"document_type": string,"document_version": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string,"document_type": string,"document_version": string,"user_id": string
                  }
                  Update: {
                    "accepted_at"?: string,"document_type"?: string,"document_version"?: string,"user_id"?: string
                  }
                  Relationships: [

                  ]
                },"user_preferences": {
                  Row: {
                    "created_at": string,"locale": string,"theme": string,"timezone": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"locale"?: string,"theme"?: string,"timezone"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"locale"?: string,"theme"?: string,"timezone"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [

                  ]
                },"user_roles": {
                  Row: {
                    "created_at": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"role": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [

                  ]
                },"verification_document_access_events": {
                  Row: {
                    "actor_id": string | null,"attempt_id": string | null,"byte_count": number | null,"created_at": string,"document_id": string | null,"event_type": string,"id": string,"reason_code": string | null,"request_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"attempt_id"?: string | null,"byte_count"?: number | null,"created_at"?: string,"document_id"?: string | null,"event_type": string,"id"?: string,"reason_code"?: string | null,"request_id"?: string | null
                  }
                  Update: {
                    "actor_id"?: string | null,"attempt_id"?: string | null,"byte_count"?: number | null,"created_at"?: string,"document_id"?: string | null,"event_type"?: string,"id"?: string,"reason_code"?: string | null,"request_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "verification_document_access_events_attempt_id_fkey"
      columns: ["attempt_id"]
isOneToOne: false
      referencedRelation: "verification_document_access_events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "verification_document_access_events_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "verification_documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "verification_document_access_events_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "verification_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"verification_documents": {
                  Row: {
                    "byte_size": number,"content_type": string,"created_at": string,"id": string,"object_path": string,"request_id": string,"retention_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "byte_size": number,"content_type": string,"created_at"?: string,"id"?: string,"object_path": string,"request_id": string,"retention_at"?: string,"user_id": string
                  }
                  Update: {
                    "byte_size"?: number,"content_type"?: string,"created_at"?: string,"id"?: string,"object_path"?: string,"request_id"?: string,"retention_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "verification_documents_request_id_fkey"
      columns: ["request_id"]
isOneToOne: true
      referencedRelation: "verification_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"verification_requests": {
                  Row: {
                    "closed_at": string | null,"created_at": string,"id": string,"is_demo": boolean,"request_expires_at": string,"reviewed_at": string | null,"status": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_at"?: string | null,"created_at"?: string,"id"?: string,"is_demo"?: boolean,"request_expires_at"?: string,"reviewed_at"?: string | null,"status"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "closed_at"?: string | null,"created_at"?: string,"id"?: string,"is_demo"?: boolean,"request_expires_at"?: string,"reviewed_at"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [

                  ]
                },"verification_reviews": {
                  Row: {
                    "applicant_id": string,"created_at": string,"decision": string,"id": string,"reason_code": string,"request_id": string,"reviewer_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "applicant_id": string,"created_at"?: string,"decision": string,"id"?: string,"reason_code": string,"request_id": string,"reviewer_id": string
                  }
                  Update: {
                    "applicant_id"?: string,"created_at"?: string,"decision"?: string,"id"?: string,"reason_code"?: string,"request_id"?: string,"reviewer_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "verification_reviews_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "verification_requests"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "marketplace_listings": {
                  Row: {
                    "brand": string | null,"category_id": string,"category_name": string,"category_slug": string,"circularity_type": string,"created_at": string,"currency": string,"delivery_options": (string)[],"description": string,"id": string,"is_price_negotiable": boolean,"municipality": string | null,"physical_condition": string,"price_mxn_minor": number,"primary_image_alt": string | null,"primary_image_height": number | null,"primary_image_path": string | null,"primary_image_width": number | null,"search_document": unknown,"seller_avatar_path": string | null,"seller_display_name": string,"seller_username": string,"seller_verified": boolean | null,"state": string | null,"title": string,"updated_at": string,"weight_grams": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "listings_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "accept_current_listing_policy":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"begin_verification_document_access":
{ Args: { "p_actor_id": string,"p_request_id": string }; Returns: Json
                           },
"can_current_user_publish_listings":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"clear_my_listing_approximate_location":
{ Args: { "p_listing_id": string }; Returns: undefined
                           },
"delete_listing_image_metadata":
{ Args: { "p_image_id": string,"p_listing_id": string,"p_seller_id": string }; Returns: string
                           },
"finish_verification_document_access":
{ Args: { "p_attempt_id": string,"p_byte_count": number,"p_event_type": string }; Returns: boolean
                           },
"finish_verification_document_purge":
{ Args: { "p_document_id": string }; Returns: boolean
                           },
"get_my_listing_approximate_location":
{ Args: { "p_listing_id": string }; Returns: {
              "latitude": number,"longitude": number
            }[]
                           },
"is_public_listing_seller_verified":
{ Args: { "p_listing_id": string }; Returns: boolean
                           },
"list_expired_verification_documents":
{ Args: Record<PropertyKey, never>; Returns: {
              "document_id": string,"object_path": string,"request_id": string
            }[]
                           },
"purge_old_verification_metadata":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"register_listing_image":
{ Args: { "p_alt_text": string,"p_byte_size": number,"p_height": number,"p_image_id": string,"p_listing_id": string,"p_seller_id": string,"p_storage_path": string,"p_width": number }; Returns: number
                           },
"reorder_listing_images":
{ Args: { "p_image_ids": (string)[],"p_listing_id": string,"p_seller_id": string }; Returns: undefined
                           },
"review_identity_verification":
{ Args: { "p_decision": string,"p_reason_code": string,"p_request_id": string }; Returns: string
                           },
"review_listing_report":
{ Args: { "p_report_id": string,"p_resolution_code": string }; Returns: string
                           },
"search_marketplace_nearby":
{ Args: { "p_category_id"?: string,"p_circularity_type"?: string,"p_condition"?: string,"p_latitude": number,"p_longitude": number,"p_max_price_mxn_minor"?: number,"p_min_price_mxn_minor"?: number,"p_municipality"?: string,"p_page"?: number,"p_published_from"?: string,"p_published_to"?: string,"p_query"?: string,"p_radius_km": number,"p_sort"?: string,"p_state"?: string,"p_verified_only"?: boolean }; Returns: {
              "distance_km": number,"listing_id": string,"total_count": number
            }[]
                           },
"set_my_listing_approximate_location":
{ Args: { "p_latitude": number,"p_listing_id": string,"p_longitude": number }; Returns: undefined
                           },
"submit_identity_verification":
{ Args: { "p_byte_size": number,"p_object_path": string }; Returns: string
                           },
"submit_listing_report":
{ Args: { "p_details"?: string,"p_listing_id": string,"p_reason_code": string }; Returns: string
                           },
"transition_listing":
{ Args: { "p_action": string,"p_listing_id": string,"p_reason_code"?: string }; Returns: string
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
  "graphql_public": {
          Enums: {

          }
        },"public": {
          Enums: {

          }
        }
} as const
