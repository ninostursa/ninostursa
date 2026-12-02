// Verbindung zur Datenbank. Beide Werte stehen in Supabase unter
// Project Settings → API (bzw. "Data API" und "API Keys").
// Der "anon / public"-Schlüssel ist dafür gedacht, öffentlich in einer Web-App zu stehen.
// NIEMALS den "service_role"- oder "secret"-Schlüssel hier eintragen!
window.STUNDENLISTE_CONFIG = {
  supabaseUrl: 'https://qhsykjhqmlvrodrqdfwi.supabase.co',
  supabaseAnonKey: 'DEIN-ANON-KEY'
};
