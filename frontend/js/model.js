export const GIORNI_PLANNING = 14;
export let camerePlanning = [];
export let prenotazioniPlanning = [];

export async function getCamere() {
  const response = await fetch("/api/camere");
  const camere = await response.json();
  if (!response.ok) throw new Error(camere.errore || "Impossibile caricare le camere");
  camerePlanning = camere.sort((a, b) => Number(a.numero_camera) - Number(b.numero_camera));
  return camerePlanning;
}

export async function getPrenotazioni(dal, al) {
  const parametri = new URLSearchParams({ dal, al });
  const response = await fetch(`/api/prenotazioni?${parametri}`);
  const dati = await response.json();
  if (!response.ok) throw new Error(dati.errore || "Impossibile caricare le prenotazioni");
  // Come nell'API disponibilità, soltanto queste prenotazioni occupano la camera.
  prenotazioniPlanning = dati.filter(prenotazione =>
    prenotazione.stato_prenotazione === "confermata" || prenotazione.stato_prenotazione === "in corso"
  );
  return prenotazioniPlanning;
}

export async function getClienti() {
  const response = await fetch("/api/clienti");
  const dati = await response.json();
  if (!response.ok) throw new Error(dati.errore || "Impossibile caricare i clienti");
  return dati;
}

export async function getListaPrenotazioni() {
  const response = await fetch("/api/prenotazioni");
  const dati = await response.json();
  if (!response.ok) throw new Error(dati.errore || "Impossibile caricare le prenotazioni");
  return dati.sort((a, b) => new Date(a.data_arrivo_prevista) - new Date(b.data_arrivo_prevista));
}

export async function getPrenotazione(id) {
  const response = await fetch(`/api/prenotazioni/${encodeURIComponent(id)}`);
  const dati = await response.json();
  if (!response.ok) throw new Error(dati.errore || "Impossibile caricare la prenotazione");
  return dati;
}

export async function checkinPrenotazione(id) {
  return registraOperazione(id, "checkin");
}

export async function checkoutPrenotazione(id) {
  return registraOperazione(id, "checkout");
}

async function registraOperazione(id, operazione) {
  const response = await fetch(`/api/prenotazioni/${encodeURIComponent(id)}/${operazione}`, {
    method: "POST"
  });
  const dati = await response.json();
  if (!response.ok) throw new Error(dati.errore || "Impossibile completare l'operazione");
  return dati;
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

export async function getAddebiti(idPrenotazione) {
  const response = await fetch(`/api/addebiti/prenotazione/${encodeURIComponent(idPrenotazione)}`);
  const dati = await response.json();
  if (!response.ok) throw new Error(dati.errore || "Impossibile caricare gli addebiti");
  return dati;
}

export async function creaAddebito(addebito) {
  const response = await fetch("/api/addebiti", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(addebito)
  });
  const dati = await response.json();
  if (!response.ok) throw new Error(dati.errore || "Impossibile aggiungere l'addebito");
  return dati;
}

export async function registraPagamento(idAddebito, modalita) {
  const response = await fetch(`/api/addebiti/${encodeURIComponent(idAddebito)}/pagamento`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ modalita_pagamento: modalita })
  });
  const dati = await response.json();
  if (!response.ok) throw new Error(dati.errore || "Impossibile registrare il pagamento");
  return dati;
}

export async function getCliente(id) {
  const response = await fetch(`/api/clienti/${encodeURIComponent(id)}`);
  const dati = await response.json();
  if (!response.ok) throw new Error(dati.errore || "Impossibile caricare il cliente");
  return dati;
}

export async function creaCliente(cliente) {
  const response = await fetch("/api/clienti", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cliente)
  });
  const dati = await response.json();
  if (!response.ok) throw new Error(dati.errore || "Impossibile creare il cliente");
  return dati;
}

export async function modificaCliente(id, cliente) {
  const response = await fetch(`/api/clienti/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cliente)
  });
  const dati = await response.json();
  if (!response.ok) throw new Error(dati.errore || "Impossibile modificare il cliente");
  return dati;
}

export async function eliminaCliente(id) {
  const response = await fetch(`/api/clienti/${encodeURIComponent(id)}`, { method: "DELETE" });
  const dati = await response.json();
  if (!response.ok) throw new Error(dati.errore || "Impossibile eliminare il cliente");
  return dati;
}

export async function modificaStatoCamera(id, stato) {
  const response = await fetch(`/api/camere/${encodeURIComponent(id)}/stato`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stato })
  });
  const dati = await response.json();
  if (!response.ok) throw new Error(dati.errore || "Impossibile aggiornare lo stato della camera");
  return dati;
}
