import { cellaLibera } from "./model.js";

export function mostraMessaggio(testo, errore = false) {
  const messaggio = document.createElement("p");
  messaggio.textContent = testo;
  messaggio.setAttribute("role", errore ? "alert" : "status");
  document.querySelector("#contenuto").replaceChildren(messaggio);
}

export function mostraPlanning(camere, prenotazioni, giorni, oggi) {
  const contenuto = document.querySelector("#contenuto");
  // Il markup statico non contiene valori provenienti dal database.
  contenuto.innerHTML = `
    <h2>Camere</h2>
    <div class="planning-comandi">
      <button type="button" data-periodo="precedente" aria-label="14 giorni precedenti">←</button>
      <button type="button" data-periodo="oggi">Oggi</button>
      <button type="button" data-periodo="successivo" aria-label="14 giorni successivi">→</button>
      <strong id="planning-periodo"></strong>
      <button type="button" id="nuova-prenotazione" class="pulsante-primario">+ Nuova prenotazione</button>
    </div>
    <section id="pannello-prenotazione" hidden aria-labelledby="titolo-prenotazione"></section>
    <div class="planning-scroll" tabindex="0" role="region" aria-label="Planning camere, scorrere per vedere tutti i giorni">
      <div class="planning-griglia"></div>
    </div>
  `;

  const formatoData = new Intl.DateTimeFormat("it-IT", {
    day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC"
  });
  const formatoGiorno = new Intl.DateTimeFormat("it-IT", {
    weekday: "short", day: "2-digit", month: "2-digit", timeZone: "UTC"
  });
  document.querySelector("#planning-periodo").textContent =
    `${formatoData.format(new Date(giorni[0]))} – ${formatoData.format(new Date(giorni[13]))}`;

  const griglia = contenuto.querySelector(".planning-griglia");
  const angolo = document.createElement("div");
  angolo.className = "planning-camera planning-intestazione";
  angolo.textContent = "Camera";
  griglia.append(angolo);

  for (const giorno of giorni) {
    const intestazione = document.createElement("div");
    intestazione.className = "planning-intestazione";
    if (giorno === oggi) intestazione.classList.add("planning-oggi");
    intestazione.textContent = formatoGiorno.format(new Date(giorno));
    griglia.append(intestazione);
  }

  for (const [indice, camera] of camere.entries()) {
    const riga = indice + 2;
    const etichetta = document.createElement("div");
    etichetta.className = "planning-camera";
    etichetta.style.gridRow = riga;
    etichetta.style.gridColumn = 1;
    etichetta.textContent = `${camera.numero_camera}\n${camera.tipologia}\n${camera.stato}`;
    griglia.append(etichetta);

    for (const [colonna, giorno] of giorni.entries()) {
      const libera = cellaLibera(camera, giorno, prenotazioni);
      const cella = document.createElement(libera ? "button" : "div");
      cella.className = "planning-cella";
      if (libera) {
        cella.type = "button";
        cella.classList.add("planning-cella-libera");
        cella.dataset.camera = camera.id_camera;
        cella.dataset.arrivo = giorno;
        cella.setAttribute("aria-label", `Nuova prenotazione camera ${camera.numero_camera}, arrivo ${formatoData.format(new Date(giorno))}`);
      } else if (camera.stato !== "disponibile") {
        cella.classList.add("planning-cella-bloccata");
      }
      if (giorno === oggi) cella.classList.add("planning-oggi");
      cella.style.gridRow = riga;
      cella.style.gridColumn = colonna + 2;
      griglia.append(cella);
    }

    for (const prenotazione of prenotazioni) {
      if (String(prenotazione.id_camera) !== String(camera.id_camera)) continue;

      // Arrivo incluso, partenza esclusa: consideriamo soltanto i giorni visibili.
      const giorniOccupati = giorni.filter(giorno =>
        giorno >= prenotazione.data_arrivo_prevista &&
        giorno < prenotazione.data_partenza_prevista
      );
      if (giorniOccupati.length === 0) continue;

      const barra = document.createElement("div");
      barra.className = "planning-prenotazione";
      barra.style.gridRow = riga;
      barra.style.gridColumn = `${giorni.indexOf(giorniOccupati[0]) + 2} / span ${giorniOccupati.length}`;
      barra.textContent = `${prenotazione.nome_cliente} ${prenotazione.cognome_cliente}\n${prenotazione.stato_prenotazione}`;
      griglia.append(barra);
    }
  }

  if (camere.length === 0) {
    const messaggio = document.createElement("p");
    messaggio.textContent = "Nessuna camera presente.";
    contenuto.append(messaggio);
  }
}

export function mostraAttesaForm() {
  const pannello = document.querySelector("#pannello-prenotazione");
  pannello.hidden = false;
  pannello.innerHTML = `<h3 id="titolo-prenotazione">Nuova prenotazione</h3>
    <p role="status">Caricamento clienti e dipendenti…</p>
    <button type="button" id="annulla-prenotazione">Annulla</button>`;
}

export function mostraFormPrenotazione(camere, clienti, idCamera, arrivo, dipendenti = [], messaggio = "") {
  const pannello = document.querySelector("#pannello-prenotazione");
  // Se annullato durante il caricamento, non riapriamo il pannello alla risposta.
  if (!pannello || pannello.hidden) return;
  pannello.innerHTML = `
    <h3 id="titolo-prenotazione">Nuova prenotazione</h3>
    <p>Inserisci date e numero ospiti per verificare le camere disponibili.</p>
    <p id="messaggio-clienti" role="status"></p>
    <form id="form-prenotazione" novalidate>
      <fieldset style="border: 0; padding: 0; display: grid; gap: 12px; min-width: 0;">
      <label>Camera <select name="id_camera" required><option value="">Seleziona una camera</option></select></label>
      <label>Arrivo <input type="date" name="arrivo" required></label>
      <label>Partenza <input type="date" name="partenza" required></label>
      <label>Numero ospiti <input type="number" name="numero_ospiti" min="1" step="1" required></label>
      <label>Cliente <select name="id_cliente" required><option value="">Seleziona un cliente</option></select></label>
      <label>Dipendente <select name="id_dipendente"><option value="">Seleziona un dipendente</option></select></label>
      <button type="submit" class="pulsante-primario">Crea prenotazione</button>
      <button type="button" id="annulla-prenotazione">Annulla</button>
      </fieldset>
    </form>
  `;
  pannello.querySelector("#messaggio-clienti").textContent = messaggio || (clienti.length === 0 ? "Nessun cliente disponibile." : "");
  const selezioneCamera = pannello.querySelector('[name="id_camera"]');
  for (const camera of camere) {
    const opzione = document.createElement("option");
    opzione.value = camera.id_camera;
    opzione.textContent = `${camera.numero_camera} — ${camera.tipologia}`;
    selezioneCamera.append(opzione);
  }
  selezioneCamera.value = String(idCamera);
  pannello.querySelector('[name="arrivo"]').value = arrivo;
  const selezioneCliente = pannello.querySelector('[name="id_cliente"]');
  for (const cliente of clienti) {
    const opzione = document.createElement("option");
    opzione.value = cliente.id_cliente;
    opzione.textContent = `${cliente.nome} ${cliente.cognome}`;
    selezioneCliente.append(opzione);
  }
  selezioneCliente.disabled = clienti.length === 0;
  const selezioneDipendente = pannello.querySelector('[name="id_dipendente"]');
  for (const dipendente of dipendenti) {
    const opzione = document.createElement("option");
    opzione.value = dipendente.id_dipendente;
    opzione.textContent = `${dipendente.nome} ${dipendente.cognome} - ${dipendente.ruolo}`;
    selezioneDipendente.append(opzione);
  }
  if (!messaggio && dipendenti.length === 0) pannello.querySelector("#messaggio-clienti").textContent = "Nessun dipendente disponibile.";
  selezioneCamera.focus();
}

export function nascondiFormPrenotazione() {
  const pannello = document.querySelector("#pannello-prenotazione");
  if (!pannello) return;
  pannello.hidden = true;
}

export function leggiForm(form) {
  return Object.fromEntries(new FormData(form));
}

export function messaggioForm(form, testo) {
  form.parentElement.querySelector("#messaggio-clienti").textContent = testo;
}

export function aggiornaCamereForm(form, camere, selezionata = "") {
  const select = form.elements.id_camera;
  select.innerHTML = '<option value="">Seleziona una camera</option>';
  for (const camera of camere) {
    const opzione = document.createElement("option");
    opzione.value = camera.id_camera;
    opzione.textContent = `${camera.numero_camera} — ${camera.tipologia}`;
    select.append(opzione);
  }
  select.value = camere.some(camera => String(camera.id_camera) === String(selezionata)) ? selezionata : "";
}

export function bloccaForm(form, bloccato) {
  form.querySelector("fieldset").disabled = bloccato;
}

export function mostraSuccesso() {
  const messaggio = document.createElement("p");
  messaggio.setAttribute("role", "status");
  messaggio.textContent = "Prenotazione creata correttamente";
  document.querySelector("#contenuto").prepend(messaggio);
}
