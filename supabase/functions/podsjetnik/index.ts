import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const URL_APP = "https://instalacijeak.github.io/ak-app/";
const zg = (ms: number) => { const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zagreb", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(ms)); const g = (t: string) => p.find(x => x.type === t)!.value; return { dan: `${g("year")}-${g("month")}-${g("day")}`, sat: `${g("hour") === "24" ? "00" : g("hour")}:${g("minute")}`, h: +g("hour") % 24 }; };
const DANI = ["nedjelju", "ponedjeljak", "utorak", "srijedu", "četvrtak", "petak", "subotu"];
const danTekst = (k: string) => { const [y, m, d] = k.split("-").map(Number); const w = new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay(); const danas = zg(Date.now()).dan; const sutra = zg(Date.now() + 864e5).dan; return (k === danas ? "danas, " : k === sutra ? "sutra, " : "") + DANI[w] + " " + d + "." + m + "."; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: kl } = await admin.from("server_kljucevi").select("naziv,vrijednost");
  const K = Object.fromEntries((kl || []).map((r: any) => [r.naziv, r.vrijednost]));
  webpush.setVapidDetails("mailto:instalacije.ak@gmail.com", K.vapid_public, K.vapid_private);
  let body: any = {}; try { body = await req.json(); } catch { /* prazno */ }

  const posalji = async (korisnik: string, poruka: any) => {
    const { data: subs } = await admin.from("push_pretplate").select("endpoint,sub").eq("korisnik", korisnik);
    let n = 0;
    for (const s of subs || []) {
      try { await webpush.sendNotification(s.sub, JSON.stringify(poruka), { TTL: 3600 * 12 }); n++; }
      catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) await admin.from("push_pretplate").delete().eq("endpoint", s.endpoint); }
    }
    return n;
  };
  const vlasnici = async () => ((await admin.from("profili").select("id").eq("uloga", "vlasnik").eq("aktivan", true)).data || []).map((r: any) => r.id);
  const imeRadnika = async (rid: string) => { const { data: r } = await admin.from("dokumenti").select("data").eq("kol", "radnici").eq("id", rid).maybeSingle(); return (r?.data?.ime || rid).replace(/ \(.*\)/, "").replace(/^Silvio Manjerović$/, "Čipo").split(" ")[0]; };
  const jednom = async (kljuc: string) => !(await admin.from("podsjetnici_poslani").insert({ kljuc })).error;

  // probna obavijest samo sebi (prijavljeni korisnik)
  if (body.test) {
    const u = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: { user } } = await u.auth.getUser();
    if (!user) return out({ error: "not_granted" }, 403);
    const n = await posalji(user.id, { title: "AK Instalacije", body: "Obavijesti rade ✔", url: URL_APP });
    return out({ poslano: n });
  }

  // poziv na posao: radniku kad je poslan, vlasniku kad radnik odgovori
  if (body.poziv) {
    const { data: d } = await admin.from("dokumenti").select("data,updated_at").eq("kol", "pozivi").eq("id", String(body.poziv)).maybeSingle();
    if (!d) return out({ preskoceno: "nema zapisa" });
    if (Date.now() - new Date(d.updated_at).getTime() > 120000) return out({ preskoceno: "star zapis" });
    const p = d.data; const status = p.status || "ceka";
    if (!(await jednom(`poziv-${body.poziv}-${status}`))) return out({ preskoceno: "već poslano" });
    if (status === "ceka") {
      if (!p.uid) return out({ preskoceno: "radnik nije vezan" });
      const n = await posalji(p.uid, { title: "Možeš li na posao?", body: `Antonio pita možeš li ${danTekst(p.datum)}${p.napomena ? " – " + p.napomena : ""}. Stisni za odgovor.`, url: URL_APP + "#satnica", tag: "poziv-" + body.poziv });
      return out({ poslano: n });
    }
    const ime = await imeRadnika(p.radnik);
    let n = 0; for (const v of await vlasnici()) n += await posalji(v, { title: status === "da" ? `${ime} može ✔` : `${ime} ne može ✖`, body: `Za ${danTekst(p.datum)}${p.odgovor ? " – " + p.odgovor : ""}`, url: URL_APP + "#satnica", tag: "poziv-" + body.poziv });
    return out({ poslano: n });
  }

  // raspored: obavijest radnicima koji su upravo dodani na posao
  if (body.raspored) {
    const { data: d } = await admin.from("dokumenti").select("data,updated_at").eq("kol", "raspored").eq("id", String(body.raspored)).maybeSingle();
    if (!d) return out({ preskoceno: "nema zapisa" });
    if (Date.now() - new Date(d.updated_at).getTime() > 120000) return out({ preskoceno: "star zapis" });
    const p = d.data; if (!p.datum || p.datum < zg(Date.now()).dan) return out({ preskoceno: "prošli datum" });
    const novi: string[] = (Array.isArray(body.novi) ? body.novi : []).map(String).filter((r: string) => (p.radnici || []).includes(r));
    const rez: any[] = [];
    for (const rid of novi) {
      const { data: r } = await admin.from("dokumenti").select("data").eq("kol", "radnici").eq("id", rid).maybeSingle();
      const uid = r?.data?.uid; if (!uid || uid === body.od) continue;
      if (!(await jednom(`ras-${body.raspored}-${rid}-${p.datum}`))) continue;
      const { data: pr } = await admin.from("profili").select("uloga").eq("id", uid).maybeSingle();
      const gdje = (p.lokacija || "").trim(), sto = (p.opis || "").trim();
      const n = await posalji(uid, { title: `Novi posao ${danTekst(p.datum)}${p.vrijeme ? " u " + p.vrijeme : ""}`, body: [gdje, sto].filter(Boolean).join(" – ").slice(0, 180) || "Dodan si na posao.", url: URL_APP + (pr?.uloga === "satnica" ? "#satnica" : ""), tag: "ras-" + body.raspored });
      rez.push({ radnik: rid, poslano: n });
    }
    return out({ rez });
  }

  // obavijest vlasniku o prijavi/odjavi radnika (poziva je baza nakon upisa)
  if (body.satnica) {
    const { data: d } = await admin.from("dokumenti").select("data,autor,updated_at").eq("kol", "satnica").eq("id", String(body.satnica)).maybeSingle();
    if (!d) return out({ preskoceno: "nema zapisa" });
    if (Date.now() - new Date(d.updated_at).getTime() > 120000) return out({ preskoceno: "star zapis" });
    const vl = await vlasnici();
    if (!d.autor || vl.includes(d.autor)) return out({ preskoceno: "upisao vlasnik" });
    if (!(await jednom(`sat-${body.satnica}`))) return out({ preskoceno: "već poslano" });
    const e = d.data;
    const ime = await imeRadnika(e.radnik);
    const t = zg(+e.ts);
    const danas = zg(Date.now()).dan === t.dan;
    const naslov = `${ime} ${e.tip === "in" ? "se prijavio" : "se odjavio"} u ${t.sat}`;
    const tekst = e.naknadno ? `Upisano naknadno${danas ? "" : " za " + t.dan.split("-").reverse().slice(0, 2).join(".") + "."} (stisnuto u ${zg(new Date(d.updated_at).getTime()).sat})` : (e.tip === "in" ? "Prijava na posao" : "Odjava s posla");
    let n = 0; for (const v of vl) n += await posalji(v, { title: naslov, body: tekst, url: URL_APP + "#satnica", tag: "sat-" + e.radnik });
    return out({ poslano: n });
  }

  // podsjetnik za odjavu (cron u 20:00 po zagrebačkom vremenu)
  const sada = zg(Date.now());
  if (!body.force && sada.h !== 20) return out({ preskoceno: "nije 20h", sat: sada.sat });
  const { data: docs } = await admin.from("dokumenti").select("kol,id,data").in("kol", ["satnica", "radnici"]);
  const radnici = (docs || []).filter((d: any) => d.kol === "radnici");
  const sat = (docs || []).filter((d: any) => d.kol === "satnica" && zg(+d.data.ts).dan === sada.dan).map((d: any) => d.data).sort((a: any, b: any) => a.ts - b.ts);
  const zadnji = new Map<string, any>(); for (const e of sat) zadnji.set(e.radnik, e);
  const odjave = [...zadnji.entries()].filter(([, e]) => e.tip === "out");
  const rez: any[] = [];
  for (const r of radnici) {
    const e = zadnji.get(r.id); const uid = r.data.uid;
    if (!e || e.tip !== "in" || !uid) continue;
    if (!(await jednom(`odjava-${sada.dan}-${r.id}`))) continue;
    const kol = odjave.filter(([rid]) => rid !== r.id).map(([rid, o]) => { const ime = (radnici.find((x: any) => x.id === rid)?.data.ime || rid).split(" ")[0]; return `${ime} ${zg(o.ts).sat}`; });
    const n = await posalji(uid, { title: "Nisi se danas odjavio", body: kol.length ? `Do kad si radio? (${kol.join(", ")}) Stisni za upis.` : "Do kad si radio? Stisni za upis.", url: URL_APP + "#satnica", tag: "odjava" });
    rez.push({ radnik: r.id, poslano: n });
  }
  return out({ dan: sada.dan, rez });
});
