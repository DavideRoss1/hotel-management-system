import { getDipendenti, getDisponibilita, creaPrenotazione } from "./model.js";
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
  const ospiti = Number(dati.numero_ospiti);
  if (!dati.arrivo || !dati.partenza || dati.partenza <= dati.arrivo || !Number.isInteger(ospiti) || ospiti <= 0) {
    messaggioForm(form, "Inserisci arrivo, partenza successiva e un numero intero di ospiti maggiore di zero.");
    return;
  }
  messaggioForm(form, "Verifica disponibilità…");
  try {
    const camere = await getDisponibilita(dati.arrivo, dati.partenza, ospiti);
    // Una risposta precedente non deve sostituire quella delle ultime date inserite.
    if (richiesta !== richiestaDisponibilita || !form.isConnected) return;
    aggiornaCamereForm(form, camere, dati.id_camera);
    const sceltaDisponibile = camere.some(camera => String(camera.id_camera) === dati.id_camera);
    messaggioForm(form, camere.length === 0 ? "Nessuna camera disponibile per il soggiorno richiesto." :
      dati.id_camera && !sceltaDisponibile ? "La camera scelta non è disponibile. Seleziona un'altra camera." : "Camere disponibili aggiornate.");
  } catch (error) {
    if (richiesta !== richiestaDisponibilita || !form.isConnected) return;
    aggiornaCamereForm(form, []);
    messaggioForm(form, error.message);
  }
}

export async function salvaPrenotazione(form) {
  if (caricamento) return;
  const dati = leggiForm(form);
  const ospiti = Number(dati.numero_ospiti);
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
