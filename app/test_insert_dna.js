import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

// Read env values manually
const envContent = fs.readFileSync('.env', 'utf-8');
const env = {};
envContent.split('\n').forEach(line => {
  const parts = line.split('=');
  if (parts.length >= 2) {
    env[parts[0].trim()] = parts.slice(1).join('=').trim();
  }
});

const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_ANON_KEY;

const supabase = createClient(url, key);

async function test() {
  const { data, error } = await supabase
    .from('candidato_perfil')
    .upsert({
      campanha_id: 'c0000000-0000-0000-0000-000000000001',
      dna_politico: ['TEST POL'],
      dna_profissional: ['TEST PROF']
    })
    .select();

  console.log('Result:', data);
  console.log('Error:', error);
}

test();
