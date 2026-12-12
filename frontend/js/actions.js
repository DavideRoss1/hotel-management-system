import { modificaStatoCamera } from "./model.js";
import { mostraStatoCamera } from "./view.js";
import { getDipendenti, getDisponibilita, creaPrenotazione } from "./model.js";
import { cameraSceltaForm } from "./view.js";
import { getCliente, creaCliente, modificaCliente, eliminaCliente } from "./model.js";
import { mostraClienti, mostraFormCliente, messaggioClienti, confermaEliminazioneCliente } from "./view.js";
import { getAddebiti, creaAddebito, registraPagamento } from "./model.js";
import { mostraAddebiti, messaggioAddebiti, svuotaListaAddebiti, bloccaAddebiti, svuotaFormAddebito } from "./view.js";
import { getListaPrenotazioni, getPrenotazione, checkinPrenotazione, checkoutPrenotazione } from "./model.js";
import { mostraPrenotazioni, mostraDettaglio, messaggioDettaglio, bloccaOperazioni } from "./view.js";
import { leggiForm, messaggioForm, aggiornaCamereForm, bloccaForm, mostraSuccesso } from "./view.js";
import { getCamere, getPrenotazioni, getGiorni, oggi, spostaData, GIORNI_PLANNING } from "./model.js";
import { camerePlanning, prenotazioniPlanning, getClienti, cellaLibera } from "./model.js";
import { mostraPlanning, mostraMessaggio, mostraAttesaForm, mostraFormPrenotazione, nascondiFormPrenotazione } from "./view.js";

let inizioPeriodo = oggi();
let caricamento = false;
let richiestaDisponibilita = 0;

export async function visualizzaCamere() {
  // Durante il caricamento non avviamo una seconda richiesta di navigazione.
  if (caricamento) return;
  caricamento = true;
  mostraMessaggio("Caricamento del planning…");

  try {
    const finePeriodo = spostaData(inizioPeriodo, GIORNI_PLANNING);
    const [camere, prenotazioni] = await Promise.all([
      getCamere(),
      getPrenotazioni(inizioPeriodo, finePeriodo)
    ]);
    mostraPlanning(camere, prenotazioni, getGiorni(inizioPeriodo), oggi());
  } catch (error) {
    mostraMessaggio(`${error.message}. Premi Camere per riprovare.`, true);
  } finally {
    caricamento = false;
  }
}

export function periodoPrecedente() {
  if (caricamento) return;
  inizioPeriodo = spostaData(inizioPeriodo, -GIORNI_PLANNING);
  return visualizzaCamere();
}

export function periodoSuccessivo() {
  if (caricamento) return;
  inizioPeriodo = spostaData(inizioPeriodo, GIORNI_PLANNING);
  return visualizzaCamere();
}

export function vaiAOggi() {
  if (caricamento) return;
  inizioPeriodo = oggi();
  return visualizzaCamere();
}

export async function apriNuovaPrenotazione(idCamera = "", arrivo = "") {
  if (caricamento) return;
  if (idCamera) {
    const camera = camerePlanning.find(camera => String(camera.id_camera) === String(idCamera));
    if (!camera || !cellaLibera(camera, arrivo, prenotazioniPlanning)) return;
  }
  caricamento = true;
  const camere = camerePlanning.filter(camera => String(camera.id_camera) === String(idCamera));
  mostraAttesaForm();
  try {
    const [clienti, dipendenti] = await Promise.all([getClienti(), getDipendenti()]);
    mostraFormPrenotazione(camere, clienti, idCamera, arrivo, dipendenti);
  } catch (error) {
    mostraFormPrenotazione(camere, [], idCamera, arrivo, [], error.message);
  } finally {
    caricamento = false;
  }
}

export function chiudiNuovaPrenotazione() {
  richiestaDisponibilita++;
  nascondiFormPrenotazione();
}

export async function aggiornaDisponibilita(form) {
  if (caricamento) return;
  const richiesta = ++richiestaDisponibilita;
  const dati = leggiForm(form);
  const selezionata = cameraSceltaForm(form);
  const ospiti = Number(dati.numero_ospiti);
  if (!dati.arrivo || !dati.partenza || dati.partenza <= dati.arrivo || !Number.isInteger(ospiti) || ospiti <= 0) {
    aggiornaCamereForm(form, [], selezionata, "Inserisci arrivo, partenza e ospiti");
    messaggioForm(form, "Inserisci date valide in formato gg/mm/aaaa, con partenza successiva all'arrivo, e un numero intero di ospiti maggiore di zero.");
    return;
  }
  aggiornaCamereForm(form, [], selezionata, "Verifica disponibilità…");
  messaggioForm(form, "Verifica disponibilità…");
  try {
    const camere = await getDisponibilita(dati.arrivo, dati.partenza, ospiti);
    // Una risposta precedente non deve sostituire quella delle ultime date inserite.
    if (richiesta !== richiestaDisponibilita || !form.isConnected) return;
    aggiornaCamereForm(form, camere, selezionata);
    const sceltaDisponibile = camere.some(camera => String(camera.id_camera) === selezionata);
    messaggioForm(form, camere.length === 0 ? "Nessuna camera disponibile per il soggiorno richiesto." :
      selezionata && !sceltaDisponibile ? "La camera scelta non è disponibile. Seleziona un'altra camera." : "Camere disponibili aggiornate.");
  } catch (error) {
    if (richiesta !== richiestaDisponibilita || !form.isConnected) return;
    aggiornaCamereForm(form, [], selezionata, "Disponibilità non caricata");
    messaggioForm(form, error.message);
  }
}

export async function salvaPrenotazione(form) {
  if (caricamento) return;
  const dati = leggiForm(form);
  const ospiti = Number(dati.numero_ospiti);
  if (!dati.arrivo || !dati.partenza) {
    messaggioForm(form, "Inserisci arrivo e partenza come date valide in formato gg/mm/aaaa.");
    return;
  }
  if (dati.partenza <= dati.arrivo) {
    messaggioForm(form, "La partenza deve essere successiva all'arrivo.");
    return;
  }
  if (!dati.id_camera || !dati.id_cliente || !dati.id_dipendente ||
      !Number.isInteger(ospiti) || ospiti <= 0 || !dati.arrivo || !dati.partenza || dati.partenza <= dati.arrivo) {
    messaggioForm(form, "Seleziona camera, cliente e dipendente; inserisci ospiti interi maggiori di zero e partenza successiva all'arrivo.");
    return;
  }
  caricamento = true;
  richiestaDisponibilita++;
  bloccaForm(form, true);
  messaggioForm(form, "Verifica disponibilità e creazione…");
  let creata = false;
  try {
    const camere = await getDisponibilita(dati.arrivo, dati.partenza, ospiti);
    if (!camere.some(camera => String(camera.id_camera) === dati.id_camera)) {
      aggiornaCamereForm(form, camere);
      messaggioForm(form, "La camera scelta non è più disponibile. Seleziona un'altra camera.");
      return;
    }
    await creaPrenotazione({
      id_camera: Number(dati.id_camera),
      id_cliente: Number(dati.id_cliente),
      id_dipendente: Number(dati.id_dipendente),
      numero_ospiti: ospiti,
      data_arrivo_prevista: dati.arrivo,
      data_partenza_prevista: dati.partenza
    });
    creata = true;
    nascondiFormPrenotazione();
  } catch (error) {
    messaggioForm(form, error.message);
  } finally {
    bloccaForm(form, false);
    caricamento = false;
  }
  if (creata) {
    await visualizzaCamere();
    mostraSuccesso();
  }
}

export async function visualizzaPrenotazioni() {
  if (caricamento) return;
  caricamento = true;
  mostraMessaggio("Caricamento delle prenotazioni…");
  try {
    mostraPrenotazioni(await getListaPrenotazioni());
  } catch (error) {
    mostraMessaggio(`${error.message}. Premi Prenotazioni per riprovare.`, true);
  } finally {
    caricamento = false;
  }
}

async function caricaDettaglio(id, conferma = "") {
  mostraDettaglio();
  messaggioDettaglio(conferma || "Caricamento della prenotazione…");
  try {
    mostraDettaglio(await getPrenotazione(id));
    messaggioDettaglio(conferma);
    await caricaAddebiti(id);
  } catch (error) {
    messaggioDettaglio(`${conferma ? `${conferma}. ` : ""}${error.message}. Torna alle prenotazioni per riprovare.`, true);
  }
}

export async function apriDettaglioPrenotazione(id) {
  if (caricamento) return;
  caricamento = true;
  try {
    await caricaDettaglio(id);
  } finally {
    caricamento = false;
  }
}

export async function effettuaCheckin(id) {
  await effettuaOperazione(id, checkinPrenotazione);
}

export async function effettuaCheckout(id) {
  await effettuaOperazione(id, checkoutPrenotazione);
}

async function effettuaOperazione(id, operazione) {
  if (caricamento) return;
  caricamento = true;
  bloccaOperazioni(true);
  messaggioDettaglio("Operazione in corso…");
  try {
    const risultato = await operazione(id);
    await caricaDettaglio(id, risultato.messaggio);
    // Lista e planning vengono riletti dal server quando si torna a quelle viste.
  } catch (error) {
    messaggioDettaglio(error.message, true);
  } finally {
    bloccaOperazioni(false);
    caricamento = false;
  }
}

async function caricaAddebiti(idPrenotazione, conferma = "") {
  // Togliamo i vecchi pulsanti: dopo un pagamento non devono restare utilizzabili.
  svuotaListaAddebiti();
  messaggioAddebiti(conferma || "Caricamento degli addebiti…");
  try {
    mostraAddebiti(await getAddebiti(idPrenotazione), idPrenotazione);
    messaggioAddebiti(conferma);
  } catch (error) {
    messaggioAddebiti(`${conferma ? `${conferma}. ` : ""}${error.message}. Premi Ricarica addebiti per riprovare.`, true);
  }
}

export async function ricaricaAddebiti(idPrenotazione) {
  if (caricamento) return;
  caricamento = true;
  bloccaAddebiti(true);
  try {
    await caricaAddebiti(idPrenotazione);
  } finally {
    bloccaAddebiti(false);
    caricamento = false;
  }
}

export async function aggiungiAddebito(form) {
  if (caricamento) return;
  const dati = leggiForm(form);
  const descrizione = dati.descrizione.trim();
  const importo = Number(dati.importo);
  if (!descrizione || !Number.isFinite(importo) || importo <= 0) {
    messaggioAddebiti("Inserisci una descrizione e un importo numerico maggiore di zero.", true);
    return;
  }
  caricamento = true;
  bloccaAddebiti(true);
  messaggioAddebiti("Aggiunta dell'addebito…");
  try {
    const risultato = await creaAddebito({
      id_prenotazione: Number(form.dataset.prenotazione), descrizione, importo
    });
    svuotaFormAddebito(form);
    await caricaAddebiti(form.dataset.prenotazione, risultato.messaggio);
  } catch (error) {
    messaggioAddebiti(error.message, true);
  } finally {
    bloccaAddebiti(false);
    caricamento = false;
  }
}

export async function pagaAddebito(form) {
  if (caricamento) return;
  const dati = leggiForm(form);
  if (!["contanti", "carta", "bonifico"].includes(dati.modalita_pagamento)) {
    messaggioAddebiti("Seleziona contanti, carta o bonifico.", true);
    return;
  }
  caricamento = true;
  bloccaAddebiti(true);
  messaggioAddebiti("Registrazione del pagamento…");
  try {
    const risultato = await registraPagamento(form.dataset.addebito, dati.modalita_pagamento);
    await caricaAddebiti(form.dataset.prenotazione, risultato.messaggio);
  } catch (error) {
    messaggioAddebiti(error.message, true);
  } finally {
    bloccaAddebiti(false);
    caricamento = false;
  }
}

async function caricaClienti(conferma = "") {
  mostraMessaggio(conferma || "Caricamento dei clienti…");
  try {
    mostraClienti(await getClienti());
    if (conferma) messaggioClienti(conferma);
  } catch (error) {
    mostraMessaggio(`${conferma ? `${conferma}. ` : ""}${error.message}. Premi Clienti per riprovare.`, true);
  }
}

export async function visualizzaClienti() {
  if (caricamento) return;
  caricamento = true;
  try {
    await caricaClienti();
  } finally {
    caricamento = false;
  }
}

export async function apriFormCliente(id = "") {
  if (caricamento) return;
  caricamento = true;
  try {
    // La modifica legge i dati attuali, senza mantenere una copia della lista.
    const cliente = id ? await getCliente(id) : null;
    mostraFormCliente(cliente);
  } catch (error) {
    messaggioClienti(error.message, true);
  } finally {
    caricamento = false;
  }
}

export async function salvaCliente(form) {
  if (caricamento) return;
  const dati = leggiForm(form);
  const cliente = {
    nome: dati.nome.trim(),
    cognome: dati.cognome.trim(),
    codice_fiscale: dati.codice_fiscale.trim(),
    data_di_nascita: dati.data_di_nascita
  };
  if (!cliente.nome || !cliente.cognome || !cliente.codice_fiscale || !cliente.data_di_nascita || !form.checkValidity()) {
    messaggioClienti("Compila tutti i campi e inserisci una data di nascita valida.", true);
    return;
  }
  const id = form.dataset.cliente;
  caricamento = true;
  bloccaForm(form, true);
  messaggioClienti("Salvataggio del cliente…");
  try {
    if (id) await modificaCliente(id, cliente);
    else await creaCliente(cliente);
    await caricaClienti(id ? "Cliente modificato correttamente" : "Cliente creato correttamente");
  } catch (error) {
    messaggioClienti(error.message, true);
  } finally {
    bloccaForm(form, false);
    caricamento = false;
  }
}

export async function rimuoviCliente(id) {
  if (caricamento || !confermaEliminazioneCliente()) return;
  caricamento = true;
  messaggioClienti("Eliminazione del cliente…");
  try {
    await eliminaCliente(id);
    await caricaClienti("Cliente eliminato correttamente");
  } catch (error) {
    messaggioClienti(error.message, true);
  } finally {
    caricamento = false;
  }
}

export function apriStatoCamera(id) {
  if (caricamento) return;
  const camera = camerePlanning.find(camera => String(camera.id_camera) === String(id));
  if (camera) mostraStatoCamera(camera);
}

export async function salvaStatoCamera(form) {
  if (caricamento) return;
  caricamento = true;
  const stato = form.elements.stato.value;
  const messaggio = form.querySelector("p");
  form.querySelector("fieldset").disabled = true;
  messaggio.setAttribute("role", "status");
  messaggio.textContent = "Salvataggio…";
  try {
    await modificaStatoCamera(form.dataset.id, stato);
  } catch (error) {
    messaggio.setAttribute("role", "alert");
    messaggio.textContent = error.message;
    return;
  } finally {
    caricamento = false;
    form.querySelector("fieldset").disabled = false;
  }
  await visualizzaCamere();
}
