import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL ?? 'https://oshiovjmopuyrxzborli.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseKey) {
  console.error('Defina SUPABASE_SERVICE_ROLE_KEY (ver D:\\PROJETO RADAR ELEITORAL\\.secrets\\radar.env).');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkTable(tableName) {
  try {
    const { data, error } = await supabase
      .from(tableName)
      .select('*')
      .limit(1);

    if (error) {
      console.log(`Table '${tableName}' error:`, error.message);
    } else {
      console.log(`Table '${tableName}' exists! Columns:`, data.length > 0 ? Object.keys(data[0]) : 'Empty');
    }
  } catch (e) {
    console.log(`Table '${tableName}' check failed:`, e.message);
  }
}

async function main() {
  const tables = ['candidato_perfil', 'candidates', 'candidate_dna', 'candidate_sources', 'candidate_archetypes', 'candidate_topics'];
  for (const table of tables) {
    await checkTable(table);
  }
}

main();
