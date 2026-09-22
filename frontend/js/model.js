export const GIORNI_PLANNING = 14;
export let camerePlanning = [];
export let prenotazioniPlanning = [];

export async function getCamere() {
  const response = await fetch("/api/camere");
  if (!response.ok) throw new Error("Impossibile caricare le camere");
  const camere = await response.json();
  camerePlanning = camere.sort((a, b) => Number(a.numero_camera) - Number(b.numero_camera));
  return camerePlanning;
}

export async function getPrenotazioni(dal, al) {
  const parametri = new URLSearchParams({ dal, al });
  const response = await fetch(`/api/prenotazioni?${parametri}`);
  if (!response.ok) throw new Error("Impossibile caricare le prenotazioni");
  prenotazioniPlanning = await response.json();
  return prenotazioniPlanning;
}

export async function getClienti() {
  const response = await fetch("/api/clienti");
  if (!response.ok) throw new Error("Impossibile caricare i clienti");
  return response.json();
}

export function cellaLibera(camera, giorno, prenotazioni) {
  return camera.stato === "disponibile" && !prenotazioni.some(prenotazione =>
    String(prenotazione.id_camera) === String(camera.id_camera) &&
    giorno >= prenotazione.data_arrivo_prevista &&
    giorno < prenotazione.data_partenza_prevista
  );
}

// Le date del planning sono giorni di calendario, non istanti con un fuso orario.
export function oggi() {
  const data = new Date();
  const mese = String(data.getMonth() + 1).padStart(2, "0");
  const giorno = String(data.getDate()).padStart(2, "0");
  return `${data.getFullYear()}-${mese}-${giorno}`;
}

export function spostaData(data, giorni) {
  const risultato = new Date(`${data}T00:00:00Z`);
  risultato.setUTCDate(risultato.getUTCDate() + giorni);
  return risultato.toISOString().slice(0, 10);
}

export function getGiorni(dal) {
  return Array.from({ length: GIORNI_PLANNING }, (_, indice) => spostaData(dal, indice));
}

export async function getDipendenti() {
  const response = await fetch("/api/dipendenti");
  const dati = await response.json();
  if (!response.ok) throw new Error(dati.errore || "Impossibile caricare i dipendenti");
  return dati;
}

export async function getDisponibilita(arrivo, partenza, ospiti) {
  const parametri = new URLSearchParams({ arrivo, partenza, ospiti });
  const response = await fetch(`/api/camere/disponibili?${parametri}`);
  const dati = await response.json();
  if (!response.ok) throw new Error(dati.errore || "Impossibile verificare la disponibilità");
  return dati;
}

export async function creaPrenotazione(prenotazione) {
  const response = await fetch("/api/prenotazioni", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(prenotazione)
  });
  const dati = await response.json();
  if (response.status !== 201) throw new Error(dati.errore || "Impossibile creare la prenotazione");
  return dati;
}
