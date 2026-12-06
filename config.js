/* ÚNICO arquivo que você precisa editar no site.
   Já vem preenchido com o seu projeto Supabase. Confira em Project Settings > API:
   - url:     "Project URL"
   - anonKey: chave "anon public" (pública por projeto; quem protege os dados é o RLS do schema.sql)
   NUNCA coloque aqui a chave "service_role" nem a senha do banco. */
window.GDI_CONFIG = {
  url: "https://cbijjlyhxxkmywfalnqv.supabase.co",
  anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNiaWpqbHloeHhrbXl3ZmFsbnF2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMyMjMyNjUsImV4cCI6MjEwODc5OTI2NX0.e2HeK8-4TDK24sn4hLWzFIKDHynMlseVWtpmJu502bs",
  otpLength: 6, // precisa ser igual ao "Email OTP length" do Supabase (Authentication > Providers > Email)
  hcaptchaSiteKey: "6846916a-37be-4346-801a-a5b6f9701b8a" // chave PÚBLICA do hCaptcha (a "secret" vai só no painel do Supabase: Authentication > Attack Protection)
};
