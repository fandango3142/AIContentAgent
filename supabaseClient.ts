/**
 * @file This file initializes and exports the Supabase client.
 * It provides a singleton instance that can be imported and used throughout the application
 * to interact with the Supabase database.
 */

import { createClient } from '@supabase/supabase-js';
import { BrandData } from './types';

// The 'any' type for the client is a workaround. In a production environment,
// you would typically generate TypeScript types from your Supabase schema
// to get full type safety for your database operations.
const supabaseUrl = process.env.SUPABASE_URL as string;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY as string;

// Create and export the Supabase client instance.
export const supabase = createClient<any>(supabaseUrl, supabaseAnonKey);