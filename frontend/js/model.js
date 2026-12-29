export const GIORNI_PLANNING = 14;
export let camerePlanning = [];
export let prenotazioniPlanning = [];

async function leggiRisposta(response, messaggioErrore, statoAtteso = null) {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new Error(`${messaggioErrore} (risposta non valida dal server, HTTP ${response.status})`);
  }

  let dati;
  try {
    dati = await response.json();
  } catch {
    throw new Error(`${messaggioErrore} (JSON non valido dal server, HTTP ${response.status})`);
  }

  const ok = statoAtteso === null ? response.ok : response.status === statoAtteso;
  if (!ok) {
    throw new Error(dati?.errore || `${messaggioErrore} (HTTP ${response.status})`);
  }

  return dati;
}

export async function getCamere() {
  const response = await fetch("/api/camere");
  const camere = await leggiRisposta(response, "Impossibile caricare le camere");
  camerePlanning = camere.sort((a, b) => Number(a.numero_camera) - Number(b.numero_camera));
  return camerePlanning;
}

export async function getPrenotazioni(dal, al) {
  const parametri = new URLSearchParams({ dal, al });
  const response = await fetch(`/api/prenotazioni?${parametri}`);
  const dati = await leggiRisposta(response, "Impossibile caricare le prenotazioni");
  // Come nell'API disponibilità, soltanto queste prenotazioni occupano la camera.
  prenotazioniPlanning = dati.filter(prenotazione =>
    prenotazione.stato_prenotazione === "confermata" || prenotazione.stato_prenotazione === "in corso"
  );
  return prenotazioniPlanning;
}

export async function getClienti() {
  const response = await fetch("/api/clienti");
  return leggiRisposta(response, "Impossibile caricare i clienti");
}

export async function getListaPrenotazioni() {
  const response = await fetch("/api/prenotazioni");
  const dati = await leggiRisposta(response, "Impossibile caricare le prenotazioni");
  return dati.sort((a, b) => new Date(a.data_arrivo_prevista) - new Date(b.data_arrivo_prevista));
}

export async function getPrenotazione(id) {
  const response = await fetch(`/api/prenotazioni/${encodeURIComponent(id)}`);
  return leggiRisposta(response, "Impossibile caricare la prenotazione");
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
  return leggiRisposta(response, "Impossibile completare l'operazione");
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
  return leggiRisposta(response, "Impossibile caricare i dipendenti");
}

export async function getDisponibilita(arrivo, partenza, ospiti) {
  const parametri = new URLSearchParams({ arrivo, partenza, ospiti });
  const response = await fetch(`/api/camere/disponibili?${parametri}`);
  return leggiRisposta(response, "Impossibile verificare la disponibilità");
}

export async function creaPrenotazione(prenotazione) {
  const response = await fetch("/api/prenotazioni", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(prenotazione)
  });
  return leggiRisposta(response, "Impossibile creare la prenotazione", 201);
}

export async function getAddebiti(idPrenotazione) {
  const response = await fetch(`/api/addebiti/prenotazione/${encodeURIComponent(idPrenotazione)}`);
  return leggiRisposta(response, "Impossibile caricare gli addebiti");
}

export async function creaAddebito(addebito) {
  const response = await fetch("/api/addebiti", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(addebito)
  });
  return leggiRisposta(response, "Impossibile aggiungere l'addebito");
}

export async function registraPagamento(idAddebito, modalita) {
  const response = await fetch(`/api/addebiti/${encodeURIComponent(idAddebito)}/pagamento`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ modalita_pagamento: modalita })
  });
  return leggiRisposta(response, "Impossibile registrare il pagamento");
}

export async function getCliente(id) {
  const response = await fetch(`/api/clienti/${encodeURIComponent(id)}`);
  return leggiRisposta(response, "Impossibile caricare il cliente");
}

export async function creaCliente(cliente) {
  const response = await fetch("/api/clienti", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cliente)
  });
  return leggiRisposta(response, "Impossibile creare il cliente");
}

export async function modificaCliente(id, cliente) {
  const response = await fetch(`/api/clienti/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cliente)
  });
  return leggiRisposta(response, "Impossibile modificare il cliente");
}

export async function eliminaCliente(id) {
  const response = await fetch(`/api/clienti/${encodeURIComponent(id)}`, { method: "DELETE" });
  return leggiRisposta(response, "Impossibile eliminare il cliente");
}

export async function modificaStatoCamera(id, stato) {
  const response = await fetch(`/api/camere/${encodeURIComponent(id)}/stato`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stato })
  });
  return leggiRisposta(response, "Impossibile aggiornare lo stato della camera");
}
