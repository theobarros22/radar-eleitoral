const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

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

console.log('Connecting to:', url);
const supabase = createClient(url, key);

async function run() {
  console.log('--- Checking mv_resumo_municipio ---');
  try {
    const { data, error } = await supabase.from('mv_resumo_municipio').select('*').limit(1);
    if (error) {
      console.error('Error mv_resumo_municipio:', error);
    } else {
      console.log('Success mv_resumo_municipio:', data);
    }
  } catch (err) {
    console.error('Caught error mv_resumo_municipio:', err);
  }

  console.log('--- Checking recomendacoes ---');
  try {
    const { data, error } = await supabase.from('recomendacoes').select('*').limit(1);
    if (error) {
      console.error('Error recomendacoes:', error);
    } else {
      console.log('Success recomendacoes:', data);
    }
  } catch (err) {
    console.error('Caught error recomendacoes:', err);
  }

  console.log('--- Checking campanhas ---');
  try {
    const { data, error } = await supabase.from('campanhas').select('*').limit(1);
    if (error) {
      console.error('Error campanhas:', error);
    } else {
      console.log('Success campanhas:', data);
    }
  } catch (err) {
    console.error('Caught error campanhas:', err);
  }
}

run();
