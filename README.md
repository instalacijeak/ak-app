# AK Instalacije – aplikacija

Zalihe, ponude, računi, satnica, raspored i vozila za AK Instalacije j.d.o.o.

- `index.html` – aplikacija (ista kao AK Zalihe u Claudeu)
- `shim.js` – prijava i veza na Supabase (baza, slike, AI, diktiranje)
- Baza: Supabase projekt `ak-instalacije` (tablica `dokumenti`, prava preko RLS-a)
- AI (diktiranje naredbi, provjera računa, čitanje PDF-a): edge funkcija `ai`, treba tajnu `ANTHROPIC_API_KEY`

Objava: GitHub Pages (grana `main`, mapa `/`).
