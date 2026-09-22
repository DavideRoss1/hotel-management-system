import { aggiornaDisponibilita, salvaPrenotazione } from "./actions.js";
import { visualizzaCamere, periodoPrecedente, periodoSuccessivo, vaiAOggi } from "./actions.js";
import { apriNuovaPrenotazione, chiudiNuovaPrenotazione } from "./actions.js";

const btnCamere = document.querySelector("#btn-camere");
btnCamere.addEventListener("click", visualizzaCamere);

// Il contenitore rimane presente anche quando la View ricrea i pulsanti.
document.querySelector("#contenuto").addEventListener("click", (event) => {
  const pulsante = event.target.closest("button");
  if (!pulsante) return;
  if (pulsante.id === "nuova-prenotazione") apriNuovaPrenotazione();
  if (pulsante.id === "annulla-prenotazione") chiudiNuovaPrenotazione();
  if (pulsante.dataset.camera) apriNuovaPrenotazione(pulsante.dataset.camera, pulsante.dataset.arrivo);
  if (pulsante.dataset.periodo === "precedente") periodoPrecedente();
  if (pulsante.dataset.periodo === "oggi") vaiAOggi();
  if (pulsante.dataset.periodo === "successivo") periodoSuccessivo();
});

document.querySelector("#contenuto").addEventListener("submit", (event) => {
  if (event.target.id !== "form-prenotazione") return;
  event.preventDefault();
  salvaPrenotazione(event.target);
});

document.querySelector("#contenuto").addEventListener("change", (event) => {
  if (event.target.form?.id === "form-prenotazione" &&
      ["arrivo", "partenza", "numero_ospiti"].includes(event.target.name)) {
    aggiornaDisponibilita(event.target.form);
  }
});

visualizzaCamere();
