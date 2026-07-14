const fs=require('fs');
const files=['src/routes/admin/index.tsx','src/routes/command/index.tsx','src/routes/index.tsx','src/routes/login/index.tsx','src/routes/master/index.tsx','src/routes/onboarding/index.tsx'];
files.forEach(f=>{
  let c=fs.readFileSync(f,'utf8');
  c=c.replace(/to="\/command"/g,'to="/command/"');
  c=c.replace(/to="\/dashboard"/g,'to="/dashboard/"');
  c=c.replace(/to="\/login"/g,'to="/login/"');
  c=c.replace(/to="\/copilot"/g,'to="/copilot/"');
  c=c.replace(/to="\/warroom"/g,'to="/warroom/"');
  c=c.replace(/to="\/onboarding"/g,'to="/onboarding/"');
  c=c.replace(/to="\/master"/g,'to="/master/"');
  c=c.replace(/search=\{\{ mode: "activate" \}\}/g,'search={{ mode: "activate" } as any}');
  fs.writeFileSync(f,c);
});
