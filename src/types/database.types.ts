
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {

  "public": {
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
                },"commission_rules": {
                  Row: {
                    "change_reason": string,"change_request_id": string | null,"created_at": string,"created_by": string | null,"currency": string,"effective_from": string,"id": string,"rate_bps": number
                  }
                  ComputedFields: never
                  Insert: {
                    "change_reason": string,"change_request_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"effective_from": string,"id"?: string,"rate_bps": number
                  }
                  Update: {
                    "change_reason"?: string,"change_request_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"effective_from"?: string,"id"?: string,"rate_bps"?: number
                  }
                  Relationships: [

                  ]
                },"commission_status_history": {
                  Row: {
                    "actor_id": string | null,"changed_at": string,"commission_id": string,"id": string,"new_status": string,"previous_status": string | null,"reason_code": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"changed_at"?: string,"commission_id": string,"id"?: string,"new_status": string,"previous_status"?: string | null,"reason_code": string
                  }
                  Update: {
                    "actor_id"?: string | null,"changed_at"?: string,"commission_id"?: string,"id"?: string,"new_status"?: string,"previous_status"?: string | null,"reason_code"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "commission_status_history_commission_id_fkey"
      columns: ["commission_id"]
isOneToOne: false
      referencedRelation: "commissions"
      referencedColumns: ["id"]
    }
                  ]
                },"commissions": {
                  Row: {
                    "base_amount_mxn_minor": number,"commission_amount_mxn_minor": number,"created_at": string,"currency": string,"id": string,"rate_bps": number,"rule_id": string,"seller_net_mxn_minor": number,"status": string,"transaction_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_amount_mxn_minor": number,"commission_amount_mxn_minor": number,"created_at"?: string,"currency"?: string,"id"?: string,"rate_bps": number,"rule_id": string,"seller_net_mxn_minor": number,"status"?: string,"transaction_id": string,"updated_at"?: string
                  }
                  Update: {
                    "base_amount_mxn_minor"?: number,"commission_amount_mxn_minor"?: number,"created_at"?: string,"currency"?: string,"id"?: string,"rate_bps"?: number,"rule_id"?: string,"seller_net_mxn_minor"?: number,"status"?: string,"transaction_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "commissions_rule_id_fkey"
      columns: ["rule_id"]
isOneToOne: false
      referencedRelation: "commission_rules"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "commissions_transaction_id_fkey"
      columns: ["transaction_id"]
isOneToOne: true
      referencedRelation: "transactions"
      referencedColumns: ["id"]
    }
                  ]
                },"conversation_participants": {
                  Row: {
                    "archived_at": string | null,"conversation_id": string,"created_at": string,"last_read_message_at": string | null,"last_read_message_id": string | null,"participant_role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"conversation_id": string,"created_at"?: string,"last_read_message_at"?: string | null,"last_read_message_id"?: string | null,"participant_role": string,"user_id": string
                  }
                  Update: {
                    "archived_at"?: string | null,"conversation_id"?: string,"created_at"?: string,"last_read_message_at"?: string | null,"last_read_message_id"?: string | null,"participant_role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversation_participants_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversation_participants_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"conversation_reports": {
                  Row: {
                    "conversation_id": string,"created_at": string,"details": string,"id": string,"reason_code": string,"reported_message_id": string | null,"reported_user_id": string,"reporter_id": string,"resolution_code": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "conversation_id": string,"created_at"?: string,"details"?: string,"id"?: string,"reason_code": string,"reported_message_id"?: string | null,"reported_user_id": string,"reporter_id": string,"resolution_code"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: string
                  }
                  Update: {
                    "conversation_id"?: string,"created_at"?: string,"details"?: string,"id"?: string,"reason_code"?: string,"reported_message_id"?: string | null,"reported_user_id"?: string,"reporter_id"?: string,"resolution_code"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversation_reports_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversation_reports_reported_message_id_fkey"
      columns: ["reported_message_id"]
isOneToOne: false
      referencedRelation: "messages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversation_reports_reported_user_id_fkey"
      columns: ["reported_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversation_reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "buyer_id": string,"created_at": string,"id": string,"last_message_at": string | null,"listing_id": string,"listing_title_snapshot": string,"seller_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "buyer_id": string,"created_at"?: string,"id"?: string,"last_message_at"?: string | null,"listing_id": string,"listing_title_snapshot": string,"seller_id": string,"updated_at"?: string
                  }
                  Update: {
                    "buyer_id"?: string,"created_at"?: string,"id"?: string,"last_message_at"?: string | null,"listing_id"?: string,"listing_title_snapshot"?: string,"seller_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_buyer_id_fkey"
      columns: ["buyer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversations_listing_seller_fk"
      columns: ["listing_id","seller_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id","seller_id"]
    }
                  ]
                },"donation_offers": {
                  Row: {
                    "created_at": string,"donor_id": string,"id": string,"note": string | null,"offered_quantity": number,"reported_utilized_quantity": number,"request_id": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"donor_id": string,"id"?: string,"note"?: string | null,"offered_quantity": number,"reported_utilized_quantity"?: number,"request_id": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"donor_id"?: string,"id"?: string,"note"?: string | null,"offered_quantity"?: number,"reported_utilized_quantity"?: number,"request_id"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "donation_offers_donor_id_fkey"
      columns: ["donor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "donation_offers_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "donation_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"donation_requests": {
                  Row: {
                    "created_at": string,"description": string,"id": string,"material_type": string,"organization_id": string,"quantity": number,"status": string,"title": string,"unit": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description": string,"id"?: string,"material_type": string,"organization_id": string,"quantity": number,"status"?: string,"title": string,"unit": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"id"?: string,"material_type"?: string,"organization_id"?: string,"quantity"?: number,"status"?: string,"title"?: string,"unit"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "donation_requests_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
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
                },"financial_ledger": {
                  Row: {
                    "account_code": string,"amount_mxn_minor": number,"created_at": string,"currency": string,"direction": string,"id": string,"mode": string,"payment_event_id": string,"payment_id": string,"reversal_of": string | null,"transaction_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_code": string,"amount_mxn_minor": number,"created_at"?: string,"currency"?: string,"direction": string,"id"?: string,"mode"?: string,"payment_event_id": string,"payment_id": string,"reversal_of"?: string | null,"transaction_id": string
                  }
                  Update: {
                    "account_code"?: string,"amount_mxn_minor"?: number,"created_at"?: string,"currency"?: string,"direction"?: string,"id"?: string,"mode"?: string,"payment_event_id"?: string,"payment_id"?: string,"reversal_of"?: string | null,"transaction_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "financial_ledger_payment_event_id_fkey"
      columns: ["payment_event_id"]
isOneToOne: false
      referencedRelation: "payment_events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "financial_ledger_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "financial_ledger_reversal_of_fkey"
      columns: ["reversal_of"]
isOneToOne: false
      referencedRelation: "financial_ledger"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "financial_ledger_transaction_id_fkey"
      columns: ["transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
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
                    "brand": string | null,"category_id": string,"circularity_type": string,"created_at": string,"currency": string,"delivery_options": (string)[],"description": string,"id": string,"is_price_negotiable": boolean,"municipality": string | null,"physical_condition": string,"price_mxn_minor": number,"search_document": unknown,"seller_id": string,"state": string | null,"status": string,"title": string,"updated_at": string,"weight_grams": number | null,"wholesale_min_quantity": number | null,"wholesale_price_mxn_minor": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "brand"?: string | null,"category_id": string,"circularity_type": string,"created_at"?: string,"currency"?: string,"delivery_options"?: (string)[],"description": string,"id"?: string,"is_price_negotiable"?: boolean,"municipality"?: string | null,"physical_condition": string,"price_mxn_minor": number,"search_document"?: never,"seller_id"?: string,"state"?: string | null,"status"?: string,"title": string,"updated_at"?: string,"weight_grams"?: number | null,"wholesale_min_quantity"?: number | null,"wholesale_price_mxn_minor"?: number | null
                  }
                  Update: {
                    "brand"?: string | null,"category_id"?: string,"circularity_type"?: string,"created_at"?: string,"currency"?: string,"delivery_options"?: (string)[],"description"?: string,"id"?: string,"is_price_negotiable"?: boolean,"municipality"?: string | null,"physical_condition"?: string,"price_mxn_minor"?: number,"search_document"?: never,"seller_id"?: string,"state"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string,"weight_grams"?: number | null,"wholesale_min_quantity"?: number | null,"wholesale_price_mxn_minor"?: number | null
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
                },"messages": {
                  Row: {
                    "body": string,"client_message_id": string,"conversation_id": string,"created_at": string,"id": string,"sender_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"client_message_id": string,"conversation_id": string,"created_at"?: string,"id"?: string,"sender_id": string
                  }
                  Update: {
                    "body"?: string,"client_message_id"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"sender_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_participant_fk"
      columns: ["conversation_id","sender_id"]
isOneToOne: false
      referencedRelation: "conversation_participants"
      referencedColumns: ["conversation_id","user_id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "actor_id": string,"created_at": string,"id": string,"message_id": string,"notification_type": string,"read_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id": string,"created_at"?: string,"id"?: string,"message_id": string,"notification_type": string,"read_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "actor_id"?: string,"created_at"?: string,"id"?: string,"message_id"?: string,"notification_type"?: string,"read_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_message_id_fkey"
      columns: ["message_id"]
isOneToOne: true
      referencedRelation: "messages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"offer_status_history": {
                  Row: {
                    "actor_id": string | null,"changed_at": string,"id": string,"new_status": string,"offer_id": string,"previous_status": string | null,"reason_code": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"changed_at"?: string,"id"?: string,"new_status": string,"offer_id": string,"previous_status"?: string | null,"reason_code": string
                  }
                  Update: {
                    "actor_id"?: string | null,"changed_at"?: string,"id"?: string,"new_status"?: string,"offer_id"?: string,"previous_status"?: string | null,"reason_code"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "offer_status_history_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "offers"
      referencedColumns: ["id"]
    }
                  ]
                },"offers": {
                  Row: {
                    "amount_mxn_minor": number,"client_request_id": string,"conversation_id": string,"created_at": string,"currency": string,"expires_at": string,"from_user_id": string,"id": string,"parent_offer_id": string | null,"responded_at": string | null,"source": string,"status": string,"to_user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_mxn_minor": number,"client_request_id": string,"conversation_id": string,"created_at"?: string,"currency"?: string,"expires_at": string,"from_user_id": string,"id"?: string,"parent_offer_id"?: string | null,"responded_at"?: string | null,"source"?: string,"status"?: string,"to_user_id": string
                  }
                  Update: {
                    "amount_mxn_minor"?: number,"client_request_id"?: string,"conversation_id"?: string,"created_at"?: string,"currency"?: string,"expires_at"?: string,"from_user_id"?: string,"id"?: string,"parent_offer_id"?: string | null,"responded_at"?: string | null,"source"?: string,"status"?: string,"to_user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "offers_parent_same_conversation_fk"
      columns: ["parent_offer_id","conversation_id"]
isOneToOne: false
      referencedRelation: "offers"
      referencedColumns: ["id","conversation_id"]
    },{
      foreignKeyName: "offers_recipient_participant_fk"
      columns: ["conversation_id","to_user_id"]
isOneToOne: false
      referencedRelation: "conversation_participants"
      referencedColumns: ["conversation_id","user_id"]
    },{
      foreignKeyName: "offers_sender_participant_fk"
      columns: ["conversation_id","from_user_id"]
isOneToOne: false
      referencedRelation: "conversation_participants"
      referencedColumns: ["conversation_id","user_id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "created_at": string,"id": string,"municipality": string,"name": string,"organization_type": string,"owner_id": string,"reviewed_at": string | null,"reviewed_by": string | null,"state": string,"updated_at": string,"verification_status": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"municipality": string,"name": string,"organization_type": string,"owner_id": string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"state": string,"updated_at"?: string,"verification_status"?: string,"website"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"municipality"?: string,"name"?: string,"organization_type"?: string,"owner_id"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"state"?: string,"updated_at"?: string,"verification_status"?: string,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "organizations_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_events": {
                  Row: {
                    "actor_id": string | null,"created_at": string,"event_metadata": NonNullable<Json>,"event_type": string,"id": string,"payment_id": string,"provider_event_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"created_at"?: string,"event_metadata"?: NonNullable<Json>,"event_type": string,"id"?: string,"payment_id": string,"provider_event_id": string
                  }
                  Update: {
                    "actor_id"?: string | null,"created_at"?: string,"event_metadata"?: NonNullable<Json>,"event_type"?: string,"id"?: string,"payment_id"?: string,"provider_event_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_events_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount_mxn_minor": number,"buyer_id": string,"client_request_id": string,"created_at": string,"currency": string,"id": string,"mode": string,"provider": string,"status": string,"transaction_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_mxn_minor": number,"buyer_id": string,"client_request_id": string,"created_at"?: string,"currency"?: string,"id"?: string,"mode"?: string,"provider"?: string,"status"?: string,"transaction_id": string,"updated_at"?: string
                  }
                  Update: {
                    "amount_mxn_minor"?: number,"buyer_id"?: string,"client_request_id"?: string,"created_at"?: string,"currency"?: string,"id"?: string,"mode"?: string,"provider"?: string,"status"?: string,"transaction_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_buyer_id_fkey"
      columns: ["buyer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_transaction_id_fkey"
      columns: ["transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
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
                },"refunds": {
                  Row: {
                    "amount_mxn_minor": number,"buyer_id": string,"client_request_id": string,"created_at": string,"currency": string,"id": string,"mode": string,"payment_event_id": string,"payment_id": string,"reason_code": string,"status": string,"transaction_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_mxn_minor": number,"buyer_id": string,"client_request_id": string,"created_at"?: string,"currency"?: string,"id"?: string,"mode"?: string,"payment_event_id": string,"payment_id": string,"reason_code"?: string,"status"?: string,"transaction_id": string
                  }
                  Update: {
                    "amount_mxn_minor"?: number,"buyer_id"?: string,"client_request_id"?: string,"created_at"?: string,"currency"?: string,"id"?: string,"mode"?: string,"payment_event_id"?: string,"payment_id"?: string,"reason_code"?: string,"status"?: string,"transaction_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "refunds_buyer_id_fkey"
      columns: ["buyer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_payment_event_id_fkey"
      columns: ["payment_event_id"]
isOneToOne: true
      referencedRelation: "payment_events"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: true
      referencedRelation: "payments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "refunds_transaction_id_fkey"
      columns: ["transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["id"]
    }
                  ]
                },"review_moderation_events": {
                  Row: {
                    "actor_id": string | null,"created_at": string,"event_type": string,"id": string,"new_review_status": string,"previous_review_status": string | null,"report_id": string,"resolution_code": string | null,"review_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"created_at"?: string,"event_type": string,"id"?: string,"new_review_status": string,"previous_review_status"?: string | null,"report_id": string,"resolution_code"?: string | null,"review_id": string
                  }
                  Update: {
                    "actor_id"?: string | null,"created_at"?: string,"event_type"?: string,"id"?: string,"new_review_status"?: string,"previous_review_status"?: string | null,"report_id"?: string,"resolution_code"?: string | null,"review_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_moderation_events_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_moderation_events_report_id_fkey"
      columns: ["report_id"]
isOneToOne: false
      referencedRelation: "review_reports"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_moderation_events_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "public_profile_reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_moderation_events_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"review_reports": {
                  Row: {
                    "created_at": string,"details": string,"id": string,"reason_code": string,"reporter_id": string,"resolution_code": string | null,"review_id": string,"reviewed_at": string | null,"reviewed_by": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string,"id"?: string,"reason_code": string,"reporter_id": string,"resolution_code"?: string | null,"review_id": string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: string
                  }
                  Update: {
                    "created_at"?: string,"details"?: string,"id"?: string,"reason_code"?: string,"reporter_id"?: string,"resolution_code"?: string | null,"review_id"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_reports_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "public_profile_reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_reports_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_reports_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "comment": string,"created_at": string,"id": string,"rating": number,"response": string | null,"response_at": string | null,"reviewer_id": string,"reviewer_role": string,"status": string,"subject_id": string,"subject_role": string,"transaction_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment": string,"created_at"?: string,"id"?: string,"rating": number,"response"?: string | null,"response_at"?: string | null,"reviewer_id": string,"reviewer_role": string,"status"?: string,"subject_id": string,"subject_role": string,"transaction_id": string,"updated_at"?: string
                  }
                  Update: {
                    "comment"?: string,"created_at"?: string,"id"?: string,"rating"?: number,"response"?: string | null,"response_at"?: string | null,"reviewer_id"?: string,"reviewer_role"?: string,"status"?: string,"subject_id"?: string,"subject_role"?: string,"transaction_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_transaction_id_fkey"
      columns: ["transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["id"]
    }
                  ]
                },"transaction_status_history": {
                  Row: {
                    "actor_id": string | null,"changed_at": string,"id": string,"new_status": string,"previous_status": string | null,"reason_code": string,"transaction_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"changed_at"?: string,"id"?: string,"new_status": string,"previous_status"?: string | null,"reason_code": string,"transaction_id": string
                  }
                  Update: {
                    "actor_id"?: string | null,"changed_at"?: string,"id"?: string,"new_status"?: string,"previous_status"?: string | null,"reason_code"?: string,"transaction_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transaction_status_history_transaction_id_fkey"
      columns: ["transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["id"]
    }
                  ]
                },"transactions": {
                  Row: {
                    "buyer_id": string | null,"channel": string,"client_request_id": string | null,"conversation_id": string | null,"created_at": string,"currency": string,"id": string,"listing_id": string,"listing_price_mxn_minor": number,"listing_snapshot": NonNullable<Json>,"offer_id": string | null,"price_mxn_minor": number,"seller_id": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "buyer_id"?: string | null,"channel": string,"client_request_id"?: string | null,"conversation_id"?: string | null,"created_at"?: string,"currency"?: string,"id"?: string,"listing_id": string,"listing_price_mxn_minor": number,"listing_snapshot": NonNullable<Json>,"offer_id"?: string | null,"price_mxn_minor": number,"seller_id": string,"status": string,"updated_at"?: string
                  }
                  Update: {
                    "buyer_id"?: string | null,"channel"?: string,"client_request_id"?: string | null,"conversation_id"?: string | null,"created_at"?: string,"currency"?: string,"id"?: string,"listing_id"?: string,"listing_price_mxn_minor"?: number,"listing_snapshot"?: NonNullable<Json>,"offer_id"?: string | null,"price_mxn_minor"?: number,"seller_id"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "transactions_buyer_id_fkey"
      columns: ["buyer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_conversation_listing_fk"
      columns: ["conversation_id","listing_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id","listing_id"]
    },{
      foreignKeyName: "transactions_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "marketplace_listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_offer_conversation_fk"
      columns: ["offer_id","conversation_id"]
isOneToOne: false
      referencedRelation: "offers"
      referencedColumns: ["id","conversation_id"]
    },{
      foreignKeyName: "transactions_seller_id_fkey"
      columns: ["seller_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_blocks": {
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
                    {
      foreignKeyName: "user_blocks_blocked_id_fkey"
      columns: ["blocked_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_blocks_blocker_id_fkey"
      columns: ["blocker_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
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
                    "brand": string | null,"category_id": string,"category_name": string,"category_slug": string,"circularity_type": string,"created_at": string,"currency": string,"delivery_options": (string)[],"description": string,"id": string,"is_price_negotiable": boolean,"municipality": string | null,"physical_condition": string,"price_mxn_minor": number,"primary_image_alt": string | null,"primary_image_height": number | null,"primary_image_path": string | null,"primary_image_width": number | null,"search_document": unknown,"seller_avatar_path": string | null,"seller_display_name": string,"seller_username": string,"seller_verified": boolean | null,"state": string | null,"title": string,"updated_at": string,"weight_grams": number | null,"wholesale_min_quantity": number | null,"wholesale_price_mxn_minor": number | null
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
                },"public_profile_review_stats": {
                  Row: {
                    "average_rating": number | null,"five_star_count": number | null,"four_star_count": number | null,"one_star_count": number | null,"profile_username": string,"review_count": number | null,"reviewed_as": string,"three_star_count": number | null,"two_star_count": number | null
                  }
                  ComputedFields: never
                  Relationships: [

                  ]
                },"public_profile_reviews": {
                  Row: {
                    "comment": string,"created_at": string,"id": string,"rating": number,"response": string | null,"response_at": string | null,"reviewed_as": string,"reviewer_display_name": string,"reviewer_role": string,"reviewer_username": string,"subject_username": string
                  }
                  ComputedFields: never
                  Relationships: [

                  ]
                },"public_profile_transaction_stats": {
                  Row: {
                    "completed_transaction_count": number | null,"profile_username": string | null,"transaction_role": string | null
                  }
                  ComputedFields: never
                  Relationships: [

                  ]
                }
          }
          Functions: {
            "accept_current_listing_policy":
{ Args: { "p_user_id": string }; Returns: undefined
                           },
"admin_create_category":
{ Args: { "p_client_request_id": string,"p_description": string,"p_is_active": boolean,"p_name": string,"p_slug": string,"p_sort_order": number }; Returns: Json
                           },
"admin_dashboard_summary":
{ Args: { "p_days"?: number }; Returns: Json
                           },
"admin_finance_report":
{ Args: { "p_category_id"?: string,"p_channel"?: string,"p_from_utc": string,"p_limit"?: number,"p_offset"?: number,"p_query"?: string,"p_status"?: string,"p_to_exclusive_utc": string }; Returns: Json
                           },
"admin_get_account_closure_subject":
{ Args: { "p_request_id": string }; Returns: Json
                           },
"admin_get_listing_image_settings":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_get_platform_identity":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_list_account_deletion_requests":
{ Args: { "p_limit"?: number,"p_offset"?: number }; Returns: Json
                           },
"admin_list_accounts":
{ Args: { "p_limit"?: number,"p_offset"?: number,"p_query"?: string,"p_status"?: string }; Returns: Json
                           },
"admin_list_category_configuration":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_list_environmental_factor_catalog":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_list_permission_assignments":
{ Args: { "p_limit"?: number,"p_offset"?: number,"p_query"?: string }; Returns: Json
                           },
"admin_list_seller_wallet_transfer_requests":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_list_transaction_disputes":
{ Args: { "p_limit"?: number,"p_offset"?: number }; Returns: Json
                           },
"admin_listing_conversion_summary":
{ Args: { "p_days"?: number }; Returns: Json
                           },
"admin_open_conversation_reports":
{ Args: Record<PropertyKey, never>; Returns: {
              "conversation_id": string,"created_at": string,"details": string,"listing_title": string,"message_body": string,"reason_code": string,"report_id": string,"reported_message_id": string,"reported_username": string,"reporter_username": string
            }[]
                           },
"admin_recent_audit_events":
{ Args: { "p_limit"?: number,"p_offset"?: number }; Returns: Json
                           },
"admin_reject_seller_wallet_transfer":
{ Args: { "p_transfer_request_id": string }; Returns: Json
                           },
"admin_resolve_transaction_dispute":
{ Args: { "p_dispute_id": string,"p_resolution_code": string }; Returns: Json
                           },
"admin_review_environmental_factor":
{ Args: { "p_client_request_id": string,"p_decision": string,"p_factor_id": string,"p_reason_code": string }; Returns: Json
                           },
"admin_set_account_status":
{ Args: { "p_new_status": string,"p_reason_code": string,"p_subject_user_id": string }; Returns: Json
                           },
"admin_set_commission_rate":
{ Args: { "p_client_request_id": string,"p_rate_bps": number }; Returns: Json
                           },
"admin_set_listing_image_limit":
{ Args: { "p_client_request_id": string,"p_max_listing_images": number }; Returns: Json
                           },
"admin_set_platform_identity":
{ Args: { "p_client_request_id": string,"p_site_name": string,"p_support_email": string,"p_tagline": string }; Returns: Json
                           },
"admin_set_user_permission":
{ Args: { "p_granted": boolean,"p_permission_code": string,"p_reason_code": string,"p_subject_user_id": string }; Returns: Json
                           },
"admin_settle_transaction_dispute":
{ Args: { "p_decision": string,"p_dispute_id": string }; Returns: Json
                           },
"admin_submit_environmental_factor":
{ Args: { "p_category_id": string,"p_client_request_id": string,"p_factor_value": number,"p_indicator_code": string,"p_methodology": string,"p_scope_description": string,"p_source_title": string,"p_source_url": string,"p_uncertainty_basis": string,"p_uncertainty_percent": number,"p_unit": string,"p_valid_from": string,"p_valid_to": string }; Returns: Json
                           },
"admin_update_category":
{ Args: { "p_category_id": string,"p_client_request_id": string,"p_description": string,"p_is_active": boolean,"p_name": string,"p_slug": string,"p_sort_order": number }; Returns: Json
                           },
"begin_my_account_closure":
{ Args: { "p_confirmation": string }; Returns: Json
                           },
"begin_verification_document_access":
{ Args: { "p_actor_id": string,"p_request_id": string }; Returns: Json
                           },
"can_current_user_access_conversation":
{ Args: { "p_conversation_id": string }; Returns: boolean
                           },
"can_current_user_join_conversation_topic":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"can_current_user_join_notification_topic":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"can_current_user_publish_listings":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"cancel_account_deletion_request":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"cancel_market_transaction":
{ Args: { "p_transaction_id": string }; Returns: Json
                           },
"cancel_my_seller_wallet_transfer":
{ Args: { "p_transfer_request_id": string }; Returns: Json
                           },
"clear_my_listing_approximate_location":
{ Args: { "p_listing_id": string }; Returns: undefined
                           },
"close_listing_externally":
{ Args: { "p_client_request_id": string,"p_listing_id": string,"p_reported_amount_mxn_minor": number }; Returns: Json
                           },
"complete_market_transaction":
{ Args: { "p_transaction_id": string }; Returns: Json
                           },
"create_listing_offer":
{ Args: { "p_amount_mxn_minor": number,"p_client_request_id": string,"p_conversation_id": string,"p_parent_offer_id"?: string }; Returns: Json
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
"get_circular_impact_summary":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_circular_impact_summary_base":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_conversation_review_state":
{ Args: { "p_conversation_id": string }; Returns: {
              "can_respond": boolean,"can_review": boolean,"received_at": string,"received_comment": string,"received_rating": number,"received_response": string,"received_response_at": string,"received_review_id": string,"received_reviewer_display_name": string,"received_reviewer_username": string,"review_window_ends_at": string,"transaction_id": string,"your_comment": string,"your_rating": number,"your_review_id": string,"your_review_status": string,"your_review_visible": boolean
            }[]
                           },
"get_listing_image_limit":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"get_my_account_closure_assets":
{ Args: { "p_request_id": string }; Returns: Json
                           },
"get_my_account_deletion_request":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_my_admin_access":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_my_circular_impact_summary":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_my_dispute_notifications":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_my_listing_approximate_location":
{ Args: { "p_listing_id": string }; Returns: {
              "latitude": number,"longitude": number
            }[]
                           },
"get_my_organization":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"id": string,"municipality": string,"name": string,"organization_type": string,"state": string,"verification_status": string,"website": string
            }[]
                           },
"get_my_reviews_for_export":
{ Args: { "p_limit"?: number,"p_offset"?: number }; Returns: {
              "comment": string,
"created_at": string,
"id": string,
"rating": number,
"response": string | null,
"response_at": string | null,
"reviewer_id": string,
"reviewer_role": string,
"status": string,
"subject_id": string,
"subject_role": string,
"transaction_id": string,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "reviews"
        isOneToOne: false
        isSetofReturn: true
      } },
"get_my_seller_wallet":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_my_transaction_disputes":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"get_my_unread_dispute_notification_count":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"get_my_verification_data":
{ Args: Record<PropertyKey, never>; Returns: {
              "consent_version": string,"consented_at": string,"created_at": string,"date_of_birth": string,"full_name": string,"is_demo": boolean,"request_id": string,"residential_address": string,"reviewed_at": string,"status": string
            }[]
                           },
"get_public_listing_approximate_location":
{ Args: { "p_listing_id": string }; Returns: {
              "is_reference_location": boolean,"latitude": number,"longitude": number
            }[]
                           },
"get_public_platform_identity":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"is_public_listing_seller_verified":
{ Args: { "p_listing_id": string }; Returns: boolean
                           },
"list_expired_verification_documents":
{ Args: Record<PropertyKey, never>; Returns: {
              "document_id": string,"object_path": string,"request_id": string
            }[]
                           },
"list_my_conversations":
{ Args: { "p_limit"?: number }; Returns: {
              "conversation_id": string,"is_archived": boolean,"latest_message_at": string,"latest_message_id": string,"latest_message_preview": string,"listing_id": string,"listing_title": string,"other_display_name": string,"other_user_id": string,"other_username": string,"unread_count": number
            }[]
                           },
"list_my_notifications":
{ Args: { "p_limit"?: number }; Returns: {
              "actor_display_name": string,"conversation_id": string,"created_at": string,"listing_title": string,"notification_id": string,"notification_type": string,"read_at": string
            }[]
                           },
"mark_conversation_read":
{ Args: { "p_conversation_id": string,"p_message_id": string }; Returns: boolean
                           },
"mark_market_transaction_delivered":
{ Args: { "p_transaction_id": string }; Returns: Json
                           },
"mark_my_dispute_notification_read":
{ Args: { "p_notification_id": string }; Returns: boolean
                           },
"mark_notifications_read":
{ Args: { "p_notification_ids": (string)[] }; Returns: number
                           },
"moderate_conversation_report":
{ Args: { "p_report_id": string,"p_resolution_code": string }; Returns: boolean
                           },
"moderate_transaction_review_report":
{ Args: { "p_report_id": string,"p_resolution_code": string }; Returns: Json
                           },
"open_transaction_dispute":
{ Args: { "p_details": string,"p_reason_code": string,"p_transaction_id": string }; Returns: Json
                           },
"process_simulated_payment":
{ Args: { "p_actor_user_id": string,"p_client_request_id": string,"p_scenario": string,"p_transaction_id": string }; Returns: Json
                           },
"purge_old_verification_metadata":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"read_identity_verification_details":
{ Args: { "p_request_id": string }; Returns: {
              "date_of_birth": string,"full_name": string,"residential_address": string
            }[]
                           },
"refund_simulated_payment":
{ Args: { "p_actor_user_id": string,"p_client_request_id": string,"p_transaction_id": string }; Returns: Json
                           },
"register_listing_image":
{ Args: { "p_alt_text": string,"p_byte_size": number,"p_height": number,"p_image_id": string,"p_listing_id": string,"p_seller_id": string,"p_storage_path": string,"p_width": number }; Returns: number
                           },
"reorder_listing_images":
{ Args: { "p_image_ids": (string)[],"p_listing_id": string,"p_seller_id": string }; Returns: undefined
                           },
"report_conversation_user":
{ Args: { "p_conversation_id": string,"p_details"?: string,"p_message_id"?: string,"p_reason_code": string }; Returns: string
                           },
"report_transaction_review":
{ Args: { "p_details"?: string,"p_reason_code": string,"p_review_id": string }; Returns: string
                           },
"request_account_deletion":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"request_seller_wallet_transfer":
{ Args: { "p_amount_mxn_minor": number,"p_client_request_id": string }; Returns: Json
                           },
"respond_to_listing_offer":
{ Args: { "p_action": string,"p_offer_id": string }; Returns: Json
                           },
"respond_to_transaction_review":
{ Args: { "p_response": string,"p_review_id": string }; Returns: Json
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
"send_conversation_message":
{ Args: { "p_body": string,"p_client_message_id": string,"p_conversation_id": string }; Returns: {
              "message_id": string,"rate_limited": boolean,"sent_at": string
            }[]
                           },
"service_complete_account_closure":
{ Args: { "p_actor_id": string,"p_request_id": string,"p_user_id": string }; Returns: Json
                           },
"service_get_account_closure_assets":
{ Args: { "p_request_id": string }; Returns: Json
                           },
"service_mark_account_closure_assets_deleted":
{ Args: { "p_request_id": string }; Returns: number
                           },
"service_record_listing_detail_view":
{ Args: { "p_listing_id": string }; Returns: boolean
                           },
"set_conversation_archived":
{ Args: { "p_archived": boolean,"p_conversation_id": string }; Returns: boolean
                           },
"set_conversation_blocked":
{ Args: { "p_blocked": boolean,"p_conversation_id": string }; Returns: boolean
                           },
"set_my_listing_approximate_location":
{ Args: { "p_latitude": number,"p_listing_id": string,"p_longitude": number }; Returns: undefined
                           },
"start_listing_conversation":
{ Args: { "p_body": string,"p_client_message_id": string,"p_listing_id": string }; Returns: {
              "conversation_id": string,"message_id": string,"rate_limited": boolean,"sent_at": string
            }[]
                           },
"start_protected_listing_purchase":
{ Args: { "p_client_request_id": string,"p_expected_price_mxn_minor": number,"p_listing_id": string }; Returns: Json
                           },
"submit_donation_offer":
{ Args: { "p_note"?: string,"p_quantity": number,"p_request_id": string }; Returns: string
                           },
"submit_identity_verification":
{ Args: { "p_byte_size": number,"p_object_path": string }; Returns: string
                           },
"submit_listing_report":
{ Args: { "p_details"?: string,"p_listing_id": string,"p_reason_code": string }; Returns: string
                           },
"submit_real_identity_verification":
{ Args: { "p_byte_size": number,"p_consent_version": string,"p_date_of_birth": string,"p_full_name": string,"p_object_path": string,"p_residential_address": string }; Returns: string
                           },
"submit_transaction_review":
{ Args: { "p_comment": string,"p_rating": number,"p_transaction_id": string }; Returns: Json
                           },
"transition_donation_offer":
{ Args: { "p_action": string,"p_offer_id": string,"p_utilized_quantity"?: number }; Returns: string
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
  "public": {
          Enums: {

          }
        }
} as const
