// Generated from the Level 1 migration.
export type Json =
  | null
  | string
  | number
  | boolean
  | Json[]
  | { [key: string]: Json | undefined };
export type Database = {
  public: {
    Tables: {
      host_leases: {
        Row: {
          match_id: string;
          host: string;
          epoch: number;
          expires_at: string;
        };
        Insert: {
          match_id: string;
          host: string;
          epoch?: number;
          expires_at: string;
        };
        Update: {
          match_id?: string;
          host?: string;
          epoch?: number;
          expires_at?: string;
        };
        Relationships: [];
      };
      match_items: {
        Row: {
          match_id: string;
          item: string;
          collector: string;
        };
        Insert: {
          match_id: string;
          item: string;
          collector: string;
        };
        Update: {
          match_id?: string;
          item?: string;
          collector?: string;
        };
        Relationships: [];
      };
      match_objectives: {
        Row: {
          match_id: string;
          clue: boolean;
          opened: boolean;
        };
        Insert: {
          match_id: string;
          clue?: boolean;
          opened?: boolean;
        };
        Update: {
          match_id?: string;
          clue?: boolean;
          opened?: boolean;
        };
        Relationships: [];
      };
      match_players: {
        Row: {
          match_id: string;
          user_id: string;
          hp: number;
          hit_at: string | null;
          medkit: boolean;
          rescues: number;
        };
        Insert: {
          match_id: string;
          user_id: string;
          hp?: number;
          hit_at?: string | null;
          medkit?: boolean;
          rescues?: number;
        };
        Update: {
          match_id?: string;
          user_id?: string;
          hp?: number;
          hit_at?: string | null;
          medkit?: boolean;
          rescues?: number;
        };
        Relationships: [];
      };
      match_results: {
        Row: {
          match_id: string;
          won: boolean;
          seconds: number;
        };
        Insert: {
          match_id: string;
          won: boolean;
          seconds: number;
        };
        Update: {
          match_id?: string;
          won?: boolean;
          seconds?: number;
        };
        Relationships: [];
      };
      matches: {
        Row: {
          id: string;
          room_id: string;
          seed: number;
          starts_at: string;
          ends_at: string;
          status: string;
          finished_at: string | null;
        };
        Insert: {
          id?: string;
          room_id: string;
          seed: number;
          starts_at: string;
          ends_at: string;
          status?: string;
          finished_at?: string | null;
        };
        Update: {
          id?: string;
          room_id?: string;
          seed?: number;
          starts_at?: string;
          ends_at?: string;
          status?: string;
          finished_at?: string | null;
        };
        Relationships: [];
      };
      player_progress: {
        Row: {
          user_id: string;
          wins: number;
          losses: number;
          xp: number;
          best_seconds: number | null;
          level2_eligible: boolean;
        };
        Insert: {
          user_id: string;
          wins?: number;
          losses?: number;
          xp?: number;
          best_seconds?: number | null;
          level2_eligible?: boolean;
        };
        Update: {
          user_id?: string;
          wins?: number;
          losses?: number;
          xp?: number;
          best_seconds?: number | null;
          level2_eligible?: boolean;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          name: string;
          window_at: string;
          requests: number;
          updated_at: string;
        };
        Insert: {
          id: string;
          name?: string;
          window_at?: string;
          requests?: number;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          window_at?: string;
          requests?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      reward_transactions: {
        Row: {
          match_id: string;
          user_id: string;
          xp: number;
        };
        Insert: {
          match_id: string;
          user_id: string;
          xp: number;
        };
        Update: {
          match_id?: string;
          user_id?: string;
          xp?: number;
        };
        Relationships: [];
      };
      room_members: {
        Row: {
          room_id: string;
          user_id: string;
          ready: boolean;
          joined_at: string;
        };
        Insert: {
          room_id: string;
          user_id: string;
          ready?: boolean;
          joined_at?: string;
        };
        Update: {
          room_id?: string;
          user_id?: string;
          ready?: boolean;
          joined_at?: string;
        };
        Relationships: [];
      };
      rooms: {
        Row: {
          id: string;
          code: string;
          owner: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          owner: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          owner?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: {
      boo_command: { Args: { op: string; args?: Json }; Returns: Json };
      boo_topic: {
        Args: { topic: string; writing: boolean };
        Returns: boolean;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
