import { supabase } from "../src/lib/supabase";

async function main() {
  const { data, error } = await supabase.from("noticias_monitoramento").select("*").limit(1);
  console.log("Error:", error);
  console.log("Data:", data);
}

main();
