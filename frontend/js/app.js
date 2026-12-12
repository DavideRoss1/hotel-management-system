import { apriStatoCamera, salvaStatoCamera } from "./actions.js";
import { chiudiStatoCamera } from "./view.js";
import { aggiornaDisponibilita, salvaPrenotazione } from "./actions.js";
import { visualizzaClienti, apriFormCliente, salvaCliente, rimuoviCliente } from "./actions.js";
import { aggiungiAddebito, pagaAddebito, ricaricaAddebiti } from "./actions.js";
import { visualizzaPrenotazioni, apriDettaglioPrenotazione, effettuaCheckin, effettuaCheckout } from "./actions.js";
import { visualizzaCamere, periodoPrecedente, periodoSuccessivo, vaiAOggi } from "./actions.js";
import { apriNuovaPrenotazione, chiudiNuovaPrenotazione } from "./actions.js";

const btnCamere = document.querySelector("#btn-camere");
btnCamere.addEventListener("click", visualizzaCamere);
document.querySelector("#btn-prenotazioni").addEventListener("click", visualizzaPrenotazioni);
document.querySelector("#btn-clienti").addEventListener("click", () => visualizzaClienti());

// Il contenitore rimane presente anche quando la View ricrea i pulsanti.
document.querySelector("#contenuto").addEventListener("click", (event) => {
  const pulsante = event.target.closest("button");
  if (!pulsante) return;
  if (pulsante.dataset.modificaStatoCamera) apriStatoCamera(pulsante.dataset.modificaStatoCamera);
  if (pulsante.id === "annulla-stato-camera") chiudiStatoCamera();
  if (pulsante.id === "nuovo-cliente") apriFormCliente();
  if (pulsante.id === "annulla-cliente") visualizzaClienti();
  if (pulsante.dataset.modificaCliente) apriFormCliente(pulsante.dataset.modificaCliente);
  if (pulsante.dataset.eliminaCliente) rimuoviCliente(pulsante.dataset.eliminaCliente);
  if (pulsante.id === "ricarica-addebiti") ricaricaAddebiti(pulsante.dataset.id);
  if (pulsante.id === "torna-prenotazioni") visualizzaPrenotazioni();
  if (pulsante.dataset.prenotazione) apriDettaglioPrenotazione(pulsante.dataset.prenotazione);
  if (pulsante.dataset.operazione === "checkin") effettuaCheckin(pulsante.dataset.id);
  if (pulsante.dataset.operazione === "checkout") effettuaCheckout(pulsante.dataset.id);
  if (pulsante.id === "nuova-prenotazione") apriNuovaPrenotazione();
  if (pulsante.id === "annulla-prenotazione") chiudiNuovaPrenotazione();
  if (pulsante.dataset.camera) apriNuovaPrenotazione(pulsante.dataset.camera, pulsante.dataset.arrivo);
  if (pulsante.dataset.periodo === "precedente") periodoPrecedente();
  if (pulsante.dataset.periodo === "oggi") vaiAOggi();
  if (pulsante.dataset.periodo === "successivo") periodoSuccessivo();
});

document.querySelector("#contenuto").addEventListener("submit", (event) => {
  const form = event.target;
  if (form.id !== "form-stato-camera" && form.id !== "form-prenotazione" && form.id !== "form-addebito" && form.id !== "form-cliente" && !form.matches(".form-pagamento")) return;
  event.preventDefault();
  if (form.id === "form-stato-camera") salvaStatoCamera(form);
  if (form.id === "form-cliente") salvaCliente(form);
  if (form.id === "form-prenotazione") salvaPrenotazione(form);
  if (form.id === "form-addebito") aggiungiAddebito(form);
  if (form.matches(".form-pagamento")) pagaAddebito(form);
});

function aggiornaDisponibilitaDaCampo(event) {
  if (event.target.form?.id === "form-prenotazione" &&
      ["arrivo", "partenza", "numero_ospiti"].includes(event.target.name)) {
    aggiornaDisponibilita(event.target.form);
  }
}

for (const evento of ["input", "change"]) {
  document.querySelector("#contenuto").addEventListener(evento, aggiornaDisponibilitaDaCampo);
}

visualizzaCamere();
