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
  console.log('--- Checking table columns for recomendacoes ---');
  try {
    const { data, error } = await supabase.rpc('query_columns', { table_name: 'recomendacoes' });
    // If rpc not available, let's just query information_schema.columns directly
    const { data: cols, error: colsErr } = await supabase
      .from('recomendacoes')
      .select('*')
      .limit(1);
    
    console.log('Query cols success (keys):', cols ? Object.keys(cols[0] || {}) : null);
    if (colsErr) console.error('Query cols error:', colsErr);
  } catch (err) {
    console.error('Caught error querying columns:', err);
  }

  console.log('--- Checking table columns for mv_resumo_municipio ---');
  try {
    const { data: cols, error: colsErr } = await supabase
      .from('mv_resumo_municipio')
      .select('*')
      .limit(1);
    
    console.log('Query mv_resumo_municipio success (keys):', cols ? Object.keys(cols[0] || {}) : null);
    if (colsErr) console.error('Query mv_resumo_municipio error:', colsErr);
  } catch (err) {
    console.error('Caught error querying mv_resumo_municipio columns:', err);
  }
}

run();
