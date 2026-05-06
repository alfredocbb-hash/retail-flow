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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      branch_stock: {
        Row: {
          branch_id: string
          created_at: string
          expires_at: string | null
          id: string
          min_stock: number
          product_id: string
          stock: number
          updated_at: string
        }
        Insert: {
          branch_id: string
          created_at?: string
          expires_at?: string | null
          id?: string
          min_stock?: number
          product_id: string
          stock?: number
          updated_at?: string
        }
        Update: {
          branch_id?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          min_stock?: number
          product_id?: string
          stock?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "branch_stock_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "branch_stock_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      branches: {
        Row: {
          active: boolean
          address: string | null
          company_id: string
          created_at: string
          id: string
          name: string
          source_branch_id: string | null
          type: Database["public"]["Enums"]["branch_type"]
          updated_at: string
        }
        Insert: {
          active?: boolean
          address?: string | null
          company_id: string
          created_at?: string
          id?: string
          name: string
          source_branch_id?: string | null
          type?: Database["public"]["Enums"]["branch_type"]
          updated_at?: string
        }
        Update: {
          active?: boolean
          address?: string | null
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          source_branch_id?: string | null
          type?: Database["public"]["Enums"]["branch_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "branches_source_branch_id_fkey"
            columns: ["source_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          condicion_iva: string | null
          contact_email: string | null
          created_at: string
          cuit: string | null
          customer_portal_slug: string | null
          direccion: string | null
          id: string
          logo_url: string | null
          modo_fiscal: string
          module_customer_portal: boolean
          name: string
          plan_type: Database["public"]["Enums"]["plan_type"]
          portal_branch_id: string | null
          portal_min_order: number
          portal_welcome: string | null
          punto_venta: number | null
          razon_social: string | null
          subscription_status: Database["public"]["Enums"]["subscription_status"]
          trial_ends_at: string | null
          updated_at: string
          user_limit: number
        }
        Insert: {
          condicion_iva?: string | null
          contact_email?: string | null
          created_at?: string
          cuit?: string | null
          customer_portal_slug?: string | null
          direccion?: string | null
          id?: string
          logo_url?: string | null
          modo_fiscal?: string
          module_customer_portal?: boolean
          name: string
          plan_type?: Database["public"]["Enums"]["plan_type"]
          portal_branch_id?: string | null
          portal_min_order?: number
          portal_welcome?: string | null
          punto_venta?: number | null
          razon_social?: string | null
          subscription_status?: Database["public"]["Enums"]["subscription_status"]
          trial_ends_at?: string | null
          updated_at?: string
          user_limit?: number
        }
        Update: {
          condicion_iva?: string | null
          contact_email?: string | null
          created_at?: string
          cuit?: string | null
          customer_portal_slug?: string | null
          direccion?: string | null
          id?: string
          logo_url?: string | null
          modo_fiscal?: string
          module_customer_portal?: boolean
          name?: string
          plan_type?: Database["public"]["Enums"]["plan_type"]
          portal_branch_id?: string | null
          portal_min_order?: number
          portal_welcome?: string | null
          punto_venta?: number | null
          razon_social?: string | null
          subscription_status?: Database["public"]["Enums"]["subscription_status"]
          trial_ends_at?: string | null
          updated_at?: string
          user_limit?: number
        }
        Relationships: []
      }
      customers: {
        Row: {
          company_id: string
          condicion_iva: string | null
          created_at: string
          cuit: string | null
          discount_default: number
          document: string | null
          email: string | null
          id: string
          name: string
          phone: string | null
          portal_enabled: boolean
          price_list_id: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          company_id: string
          condicion_iva?: string | null
          created_at?: string
          cuit?: string | null
          discount_default?: number
          document?: string | null
          email?: string | null
          id?: string
          name: string
          phone?: string | null
          portal_enabled?: boolean
          price_list_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          company_id?: string
          condicion_iva?: string | null
          created_at?: string
          cuit?: string | null
          discount_default?: number
          document?: string | null
          email?: string | null
          id?: string
          name?: string
          phone?: string | null
          portal_enabled?: boolean
          price_list_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      deliveries: {
        Row: {
          assigned_at: string | null
          created_at: string
          delivered_at: string | null
          driver_id: string | null
          id: string
          notes: string | null
          order_id: string
          picked_up_at: string | null
          proof_photo_url: string | null
          signature_url: string | null
          updated_at: string
        }
        Insert: {
          assigned_at?: string | null
          created_at?: string
          delivered_at?: string | null
          driver_id?: string | null
          id?: string
          notes?: string | null
          order_id: string
          picked_up_at?: string | null
          proof_photo_url?: string | null
          signature_url?: string | null
          updated_at?: string
        }
        Update: {
          assigned_at?: string | null
          created_at?: string
          delivered_at?: string | null
          driver_id?: string | null
          id?: string
          notes?: string | null
          order_id?: string
          picked_up_at?: string | null
          proof_photo_url?: string | null
          signature_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deliveries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      discount_rules: {
        Row: {
          active: boolean
          category: string | null
          company_id: string
          created_at: string
          customer_id: string | null
          discount_type: string
          discount_value: number
          id: string
          metric: string
          min_value: number
          name: string
          priority: number
          product_id: string | null
          scope: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          category?: string | null
          company_id: string
          created_at?: string
          customer_id?: string | null
          discount_type: string
          discount_value?: number
          id?: string
          metric: string
          min_value?: number
          name: string
          priority?: number
          product_id?: string | null
          scope: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string | null
          company_id?: string
          created_at?: string
          customer_id?: string | null
          discount_type?: string
          discount_value?: number
          id?: string
          metric?: string
          min_value?: number
          name?: string
          priority?: number
          product_id?: string | null
          scope?: string
          updated_at?: string
        }
        Relationships: []
      }
      fiscal_logs: {
        Row: {
          cae: string | null
          cae_vencimiento: string | null
          company_id: string
          created_at: string
          error: string | null
          id: string
          numero_comprobante: string | null
          provider: string
          request: Json | null
          response: Json | null
          sale_id: string | null
          status: string
        }
        Insert: {
          cae?: string | null
          cae_vencimiento?: string | null
          company_id: string
          created_at?: string
          error?: string | null
          id?: string
          numero_comprobante?: string | null
          provider?: string
          request?: Json | null
          response?: Json | null
          sale_id?: string | null
          status: string
        }
        Update: {
          cae?: string | null
          cae_vencimiento?: string | null
          company_id?: string
          created_at?: string
          error?: string | null
          id?: string
          numero_comprobante?: string | null
          provider?: string
          request?: Json | null
          response?: Json | null
          sale_id?: string | null
          status?: string
        }
        Relationships: []
      }
      inventory_count_items: {
        Row: {
          count_id: string
          counted_qty: number | null
          diff: number | null
          expected_qty: number
          expires_at: string | null
          id: string
          product_id: string
          product_name: string
        }
        Insert: {
          count_id: string
          counted_qty?: number | null
          diff?: number | null
          expected_qty?: number
          expires_at?: string | null
          id?: string
          product_id: string
          product_name: string
        }
        Update: {
          count_id?: string
          counted_qty?: number | null
          diff?: number | null
          expected_qty?: number
          expires_at?: string | null
          id?: string
          product_id?: string
          product_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_count_items_count_id_fkey"
            columns: ["count_id"]
            isOneToOne: false
            referencedRelation: "inventory_counts"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_counts: {
        Row: {
          branch_id: string
          closed_at: string | null
          closed_by: string | null
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          status: Database["public"]["Enums"]["count_status"]
        }
        Insert: {
          branch_id: string
          closed_at?: string | null
          closed_by?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          status?: Database["public"]["Enums"]["count_status"]
        }
        Update: {
          branch_id?: string
          closed_at?: string | null
          closed_by?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          status?: Database["public"]["Enums"]["count_status"]
        }
        Relationships: []
      }
      invoice_sequences: {
        Row: {
          branch_id: string
          company_id: string
          created_at: string
          id: string
          last_number: number
          punto_venta: number
          tipo_comprobante: string
          updated_at: string
        }
        Insert: {
          branch_id: string
          company_id: string
          created_at?: string
          id?: string
          last_number?: number
          punto_venta: number
          tipo_comprobante: string
          updated_at?: string
        }
        Update: {
          branch_id?: string
          company_id?: string
          created_at?: string
          id?: string
          last_number?: number
          punto_venta?: number
          tipo_comprobante?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_events: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          location: string | null
          note: string | null
          order_id: string
          status: Database["public"]["Enums"]["order_status"]
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          location?: string | null
          note?: string | null
          order_id: string
          status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          location?: string | null
          note?: string | null
          order_id?: string
          status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          discount: number
          id: string
          order_id: string
          product_id: string | null
          product_name: string
          qty: number
          subtotal: number
          unit_price: number
        }
        Insert: {
          created_at?: string
          discount?: number
          id?: string
          order_id: string
          product_id?: string | null
          product_name: string
          qty: number
          subtotal?: number
          unit_price: number
        }
        Update: {
          created_at?: string
          discount?: number
          id?: string
          order_id?: string
          product_id?: string | null
          product_name?: string
          qty?: number
          subtotal?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          branch_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          delivery_address: string | null
          delivery_branch_id: string | null
          delivery_method: Database["public"]["Enums"]["order_delivery_method"]
          delivery_notes: string | null
          discount: number
          id: string
          notes: string | null
          payment_status: Database["public"]["Enums"]["order_payment_status"]
          requested_date: string | null
          sale_id: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        Insert: {
          branch_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          delivery_address?: string | null
          delivery_branch_id?: string | null
          delivery_method?: Database["public"]["Enums"]["order_delivery_method"]
          delivery_notes?: string | null
          discount?: number
          id?: string
          notes?: string | null
          payment_status?: Database["public"]["Enums"]["order_payment_status"]
          requested_date?: string | null
          sale_id?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          delivery_address?: string | null
          delivery_branch_id?: string | null
          delivery_method?: Database["public"]["Enums"]["order_delivery_method"]
          delivery_notes?: string | null
          discount?: number
          id?: string
          notes?: string | null
          payment_status?: Database["public"]["Enums"]["order_payment_status"]
          requested_date?: string | null
          sale_id?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          active: boolean
          barcode: string | null
          category: string | null
          company_id: string
          cost_price: number
          created_at: string
          description: string | null
          featured: boolean
          id: string
          image_url: string | null
          iva_rate: number
          min_stock: number
          name: string
          sale_price: number
          sku: string | null
          stock: number
          unit: string
          updated_at: string
          volume_m3: number
        }
        Insert: {
          active?: boolean
          barcode?: string | null
          category?: string | null
          company_id: string
          cost_price?: number
          created_at?: string
          description?: string | null
          featured?: boolean
          id?: string
          image_url?: string | null
          iva_rate?: number
          min_stock?: number
          name: string
          sale_price?: number
          sku?: string | null
          stock?: number
          unit?: string
          updated_at?: string
          volume_m3?: number
        }
        Update: {
          active?: boolean
          barcode?: string | null
          category?: string | null
          company_id?: string
          cost_price?: number
          created_at?: string
          description?: string | null
          featured?: boolean
          id?: string
          image_url?: string | null
          iva_rate?: number
          min_stock?: number
          name?: string
          sale_price?: number
          sku?: string | null
          stock?: number
          unit?: string
          updated_at?: string
          volume_m3?: number
        }
        Relationships: [
          {
            foreignKeyName: "products_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          company_id: string | null
          created_at: string
          full_name: string | null
          id: string
          updated_at: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          enabled: boolean
          id: string
          module: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
        }
        Insert: {
          enabled?: boolean
          id?: string
          module: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          id?: string
          module?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
        }
        Relationships: []
      }
      sale_items: {
        Row: {
          branch_id: string | null
          company_id: string
          created_at: string
          id: string
          product_id: string | null
          product_name: string
          profit: number
          qty: number
          sale_id: string
          unit_cost: number
          unit_price: number
        }
        Insert: {
          branch_id?: string | null
          company_id: string
          created_at?: string
          id?: string
          product_id?: string | null
          product_name: string
          profit?: number
          qty: number
          sale_id: string
          unit_cost?: number
          unit_price: number
        }
        Update: {
          branch_id?: string | null
          company_id?: string
          created_at?: string
          id?: string
          product_id?: string | null
          product_name?: string
          profit?: number
          qty?: number
          sale_id?: string
          unit_cost?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "sale_items_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      sales: {
        Row: {
          amount_received: number | null
          branch_id: string | null
          cae: string | null
          cae_vencimiento: string | null
          cashier_id: string | null
          company_id: string
          created_at: string
          customer_id: string | null
          discount: number
          error_fiscal: string | null
          estado_fiscal: string
          exento: number
          id: string
          iva_105: number
          iva_21: number
          iva_27: number
          numero_comprobante: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          punto_venta: number | null
          qr_fiscal: string | null
          subtotal_neto: number
          tipo_comprobante: string
          total: number
        }
        Insert: {
          amount_received?: number | null
          branch_id?: string | null
          cae?: string | null
          cae_vencimiento?: string | null
          cashier_id?: string | null
          company_id: string
          created_at?: string
          customer_id?: string | null
          discount?: number
          error_fiscal?: string | null
          estado_fiscal?: string
          exento?: number
          id?: string
          iva_105?: number
          iva_21?: number
          iva_27?: number
          numero_comprobante?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          punto_venta?: number | null
          qr_fiscal?: string | null
          subtotal_neto?: number
          tipo_comprobante?: string
          total?: number
        }
        Update: {
          amount_received?: number | null
          branch_id?: string | null
          cae?: string | null
          cae_vencimiento?: string | null
          cashier_id?: string | null
          company_id?: string
          created_at?: string
          customer_id?: string | null
          discount?: number
          error_fiscal?: string | null
          estado_fiscal?: string
          exento?: number
          id?: string
          iva_105?: number
          iva_21?: number
          iva_27?: number
          numero_comprobante?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          punto_venta?: number | null
          qr_fiscal?: string | null
          subtotal_neto?: number
          tipo_comprobante?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          branch_id: string
          company_id: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          note: string | null
          product_id: string
          qty: number
          related_id: string | null
          related_type: string | null
          type: Database["public"]["Enums"]["stock_movement_type"]
          unit_cost: number
        }
        Insert: {
          branch_id: string
          company_id: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          note?: string | null
          product_id: string
          qty: number
          related_id?: string | null
          related_type?: string | null
          type: Database["public"]["Enums"]["stock_movement_type"]
          unit_cost?: number
        }
        Update: {
          branch_id?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          note?: string | null
          product_id?: string
          qty?: number
          related_id?: string | null
          related_type?: string | null
          type?: Database["public"]["Enums"]["stock_movement_type"]
          unit_cost?: number
        }
        Relationships: []
      }
      stock_transfer_items: {
        Row: {
          expires_at: string | null
          id: string
          product_id: string
          product_name: string
          qty: number
          transfer_id: string
        }
        Insert: {
          expires_at?: string | null
          id?: string
          product_id: string
          product_name: string
          qty: number
          transfer_id: string
        }
        Update: {
          expires_at?: string | null
          id?: string
          product_id?: string
          product_name?: string
          qty?: number
          transfer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_transfer_items_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: false
            referencedRelation: "stock_transfers"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_transfers: {
        Row: {
          cancelled_at: string | null
          cancelled_by: string | null
          company_id: string
          created_at: string
          created_by: string | null
          from_branch_id: string
          id: string
          note: string | null
          received_at: string | null
          received_by: string | null
          sent_at: string | null
          sent_by: string | null
          status: Database["public"]["Enums"]["transfer_status"]
          to_branch_id: string
        }
        Insert: {
          cancelled_at?: string | null
          cancelled_by?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          from_branch_id: string
          id?: string
          note?: string | null
          received_at?: string | null
          received_by?: string | null
          sent_at?: string | null
          sent_by?: string | null
          status?: Database["public"]["Enums"]["transfer_status"]
          to_branch_id: string
        }
        Update: {
          cancelled_at?: string | null
          cancelled_by?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          from_branch_id?: string
          id?: string
          note?: string | null
          received_at?: string | null
          received_by?: string | null
          sent_at?: string | null
          sent_by?: string | null
          status?: Database["public"]["Enums"]["transfer_status"]
          to_branch_id?: string
        }
        Relationships: []
      }
      subscription_logs: {
        Row: {
          changed_by: string | null
          company_id: string
          created_at: string
          id: string
          new_status: Database["public"]["Enums"]["subscription_status"]
          note: string | null
          old_status: Database["public"]["Enums"]["subscription_status"] | null
        }
        Insert: {
          changed_by?: string | null
          company_id: string
          created_at?: string
          id?: string
          new_status: Database["public"]["Enums"]["subscription_status"]
          note?: string | null
          old_status?: Database["public"]["Enums"]["subscription_status"] | null
        }
        Update: {
          changed_by?: string | null
          company_id?: string
          created_at?: string
          id?: string
          new_status?: Database["public"]["Enums"]["subscription_status"]
          note?: string | null
          old_status?: Database["public"]["Enums"]["subscription_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "subscription_logs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          branch_id: string | null
          company_id: string | null
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          branch_id?: string | null
          company_id?: string | null
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          branch_id?: string | null
          company_id?: string | null
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      company_is_active: { Args: { _company_id: string }; Returns: boolean }
      company_user_count: { Args: { _company_id: string }; Returns: number }
      driver_assigned_to_order: {
        Args: { _order_id: string; _user_id: string }
        Returns: boolean
      }
      find_user_id_by_email: { Args: { _email: string }; Returns: string }
      get_company_users: {
        Args: { _company_id: string }
        Returns: {
          branch_id: string
          branch_name: string
          created_at: string
          email: string
          full_name: string
          role: Database["public"]["Enums"]["app_role"]
          role_id: string
          user_id: string
        }[]
      }
      get_customer_id_for_user: {
        Args: { _company_id: string; _user_id: string }
        Returns: string
      }
      get_global_metrics: { Args: never; Returns: Json }
      get_user_company: { Args: { _user_id: string }; Returns: string }
      get_user_emails: {
        Args: { _user_ids: string[] }
        Returns: {
          email: string
          id: string
        }[]
      }
      has_module_access: {
        Args: {
          _module: string
          _role: Database["public"]["Enums"]["app_role"]
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_portal_customer_of: {
        Args: { _company_id: string; _user_id: string }
        Returns: boolean
      }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      next_invoice_number: {
        Args: {
          _branch_id: string
          _company_id: string
          _punto_venta: number
          _tipo: string
        }
        Returns: number
      }
      super_admin_exists: { Args: never; Returns: boolean }
      user_has_company_role: {
        Args: {
          _company_id: string
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      user_owns_order: {
        Args: { _order_id: string; _user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role:
        | "super_admin"
        | "owner"
        | "cashier"
        | "admin"
        | "supervisor"
        | "stocker"
        | "customer"
        | "driver"
      branch_type: "retail" | "warehouse"
      count_status: "open" | "closed"
      order_delivery_method: "pickup" | "delivery"
      order_payment_status: "unpaid" | "paid" | "partial"
      order_status:
        | "pending"
        | "confirmed"
        | "preparing"
        | "ready"
        | "in_transit"
        | "delivered"
        | "cancelled"
      payment_method: "cash" | "debit"
      plan_type: "basic" | "pro" | "enterprise"
      stock_movement_type:
        | "initial"
        | "purchase"
        | "sale"
        | "transfer_in"
        | "transfer_out"
        | "adjustment"
        | "loss"
        | "count_adjustment"
      subscription_status: "active" | "inactive" | "trial"
      transfer_status: "draft" | "in_transit" | "received" | "cancelled"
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
      app_role: [
        "super_admin",
        "owner",
        "cashier",
        "admin",
        "supervisor",
        "stocker",
        "customer",
        "driver",
      ],
      branch_type: ["retail", "warehouse"],
      count_status: ["open", "closed"],
      order_delivery_method: ["pickup", "delivery"],
      order_payment_status: ["unpaid", "paid", "partial"],
      order_status: [
        "pending",
        "confirmed",
        "preparing",
        "ready",
        "in_transit",
        "delivered",
        "cancelled",
      ],
      payment_method: ["cash", "debit"],
      plan_type: ["basic", "pro", "enterprise"],
      stock_movement_type: [
        "initial",
        "purchase",
        "sale",
        "transfer_in",
        "transfer_out",
        "adjustment",
        "loss",
        "count_adjustment",
      ],
      subscription_status: ["active", "inactive", "trial"],
      transfer_status: ["draft", "in_transit", "received", "cancelled"],
    },
  },
} as const
