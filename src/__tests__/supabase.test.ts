import { describe, it, expect } from 'vitest';
import { supabase } from '@/lib/supabase';

describe('Supabase Connection', () => {
  it('should have environment variables defined', () => {
    expect(process.env.NEXT_PUBLIC_SUPABASE_URL).toBeDefined();
    expect(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY).toBeDefined();
  });

  it('should be able to fetch habits (even if empty)', async () => {
    const { data, error } = await supabase.from('habits').select('*').limit(1);
    
    // If it fails with 401/403, it's still a "success" in terms of connection (it reached the server)
    // If it fails with "fetch failed", it's a connection error
    if (error) {
      console.log('Supabase Error (Expected if not logged in):', error.message);
      expect(error.message).not.toContain('fetch failed');
    } else {
      expect(Array.isArray(data)).toBe(true);
    }
  });
});
