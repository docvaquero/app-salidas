import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Tipos para TypeScript
export type Database = {
  public: {
    Tables: {
      users: {
        Row: {
          id: string
          username: string
          email: string
          user_type: 'spectator' | 'producer' | 'space'
          name: string
          project_name: string | null
          space_name: string | null
          age: number | null
          social_media: string | null
          gender: string | null
          address: string | null
          capacity: number | null
          interests: string[] | null
          contribution: string | null
          event_types: string | null
          services: string | null
          is_moderator: boolean  // 👈 Agregado
          created_at: string
        }
        Insert: {
          id?: string
          username: string
          email: string
          user_type: 'spectator' | 'producer' | 'space'
          name: string
          project_name?: string | null
          space_name?: string | null
          age?: number | null
          social_media?: string | null
          gender?: string | null
          address?: string | null
          capacity?: number | null
          interests?: string[] | null
          contribution?: string | null
          event_types?: string | null
          services?: string | null
          is_moderator?: boolean  // 👈 Agregado
          created_at?: string
        }
        Update: {
          username?: string
          email?: string
          user_type?: 'spectator' | 'producer' | 'space'
          name?: string
          project_name?: string | null
          space_name?: string | null
          age?: number | null
          social_media?: string | null
          gender?: string | null
          address?: string | null
          capacity?: number | null
          interests?: string[] | null
          contribution?: string | null
          event_types?: string | null
          services?: string | null
          is_moderator?: boolean  // 👈 Agregado
        }
      }
      events: {
        Row: {
          id: number
          title: string
          description: string
          date: string
          time: string
          location: string
          lat: number
          lng: number
          price: number
          genre: string
          category: string
          is_free: boolean
          created_by: string
          is_approved: boolean
          created_at: string
        }
        Insert: {
          id?: number
          title: string
          description: string
          date: string
          time: string
          location: string
          lat: number
          lng: number
          price: number
          genre: string
          category: string
          is_free: boolean
          created_by: string
          is_approved?: boolean
          created_at?: string
        }
        Update: {
          title?: string
          description?: string
          date?: string
          time?: string
          location?: string
          lat?: number
          lng?: number
          price?: number
          genre?: string
          category?: string
          is_free?: boolean
          is_approved?: boolean
        }
      }
    }
  }
}