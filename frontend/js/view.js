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
    <section id="pannello-stato-camera" hidden aria-labelledby="titolo-stato-camera"></section>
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
    const etichetta = document.createElement("button");
    etichetta.type = "button";
    etichetta.dataset.modificaStatoCamera = camera.id_camera;
    etichetta.setAttribute("aria-label", `Modifica stato camera ${camera.numero_camera}: ${camera.stato}`);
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

      const barra = document.createElement("button");
      barra.type = "button";
      barra.dataset.prenotazione = prenotazione.id_prenotazione;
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
      <label>Camera <select name="id_camera" required disabled><option value="">Inserisci arrivo, partenza e ospiti</option></select></label>
      <label>Arrivo (gg/mm/aaaa) <input type="text" placeholder="gg/mm/aaaa" maxlength="10" name="arrivo" required></label>
      <label>Partenza (gg/mm/aaaa) <input type="text" placeholder="gg/mm/aaaa" maxlength="10" name="partenza" required></label>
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
  pannello.querySelector('[name="arrivo"]').value = arrivo ? arrivo.split("-").reverse().join("/") : "";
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
  pannello.querySelector(idCamera ? '[name="partenza"]' : '[name="arrivo"]').focus();
}

export function nascondiFormPrenotazione() {
  const pannello = document.querySelector("#pannello-prenotazione");
  if (!pannello) return;
  pannello.hidden = true;
}

export function leggiForm(form) {
  const dati = Object.fromEntries(new FormData(form));
  for (const campo of ["arrivo", "partenza", "data_di_nascita"]) {
    if (campo in dati) dati[campo] = dataFormISO(dati[campo]);
  }
  return dati;
}

// I campi mostrano gg/mm/aaaa; le API ricevono date ISO valide.
function dataFormISO(valore) {
  const parti = valore.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!parti) return "";
  const iso = `${parti[3]}-${parti[2]}-${parti[1]}`;
  const data = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === iso ? iso : "";
}

export function messaggioForm(form, testo) {
  form.parentElement.querySelector("#messaggio-clienti").textContent = testo;
}

export function cameraSceltaForm(form) {
  const select = form.elements.id_camera;
  return select.value || select.dataset.selezionata || "";
}

export function aggiornaCamereForm(form, camere, selezionata = "", attesa = "") {
  const select = form.elements.id_camera;
  select.replaceChildren();
  const indicazione = document.createElement("option");
  indicazione.value = "";
  indicazione.textContent = attesa || (camere.length ? "Seleziona una camera" : "Nessuna camera disponibile");
  select.append(indicazione);
  select.disabled = Boolean(attesa) || camere.length === 0;
  // Conserviamo la scelta mentre attendiamo date complete o la risposta dell'API.
  select.dataset.selezionata = attesa ? selezionata : "";
  for (const camera of camere) {
    const opzione = document.createElement("option");
    opzione.value = camera.id_camera;
    const prezzo = Number(camera.prezzo_per_notte).toLocaleString("it-IT", { style: "currency", currency: "EUR" });
    opzione.textContent = `${camera.numero_camera} - ${camera.tipologia} - ${prezzo}/notte`;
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

// Le risposte non filtrate contengono date ISO; le date SQL sono già giorni locali.
function formattaData(valore, conOra = false) {
  if (!valore) return "—";
  const data = new Date(valore.length === 10 ? `${valore}T00:00:00` : valore);
  return conOra ? data.toLocaleString("it-IT") : data.toLocaleDateString("it-IT");
}

export function mostraPrenotazioni(prenotazioni) {
  const contenuto = document.querySelector("#contenuto");
  contenuto.innerHTML = `<h2>Prenotazioni</h2>
    <div class="tabella-scroll">
      <table class="tabella-prenotazioni">
        <thead><tr><th scope="col">ID</th><th scope="col">Cliente</th><th scope="col">Camera</th>
          <th scope="col">Arrivo</th><th scope="col">Partenza</th><th scope="col">Numero ospiti</th>
          <th scope="col">Stato</th><th scope="col">Azioni</th></tr></thead>
        <tbody></tbody>
      </table>
    </div>`;
  const corpo = contenuto.querySelector("tbody");
  for (const prenotazione of prenotazioni) {
    const riga = document.createElement("tr");
    const valori = [prenotazione.id_prenotazione,
      `${prenotazione.nome_cliente} ${prenotazione.cognome_cliente}`, prenotazione.numero_camera,
      formattaData(prenotazione.data_arrivo_prevista), formattaData(prenotazione.data_partenza_prevista),
      prenotazione.numero_ospiti, prenotazione.stato_prenotazione];
    for (const valore of valori) {
      const cella = document.createElement("td");
      cella.textContent = valore;
      riga.append(cella);
    }
    const azioni = document.createElement("td");
    const pulsante = document.createElement("button");
    pulsante.type = "button";
    pulsante.textContent = "Dettagli";
    pulsante.dataset.prenotazione = prenotazione.id_prenotazione;
    azioni.append(pulsante);
    riga.append(azioni);
    corpo.append(riga);
  }
  if (prenotazioni.length === 0) {
    const messaggio = document.createElement("p");
    messaggio.textContent = "Nessuna prenotazione presente.";
    contenuto.append(messaggio);
  }
}

export function mostraDettaglio(prenotazione = null) {
  const contenuto = document.querySelector("#contenuto");
  contenuto.innerHTML = `<h2>Dettaglio prenotazione</h2>
    <button type="button" id="torna-prenotazioni">Torna alle prenotazioni</button>
    <p id="messaggio-dettaglio" role="status"></p>
    <dl class="dettaglio-prenotazione"></dl>
    <div id="operazioni-prenotazione"></div>`;
  if (!prenotazione) return;
  contenuto.querySelector("h2").textContent = `Prenotazione #${prenotazione.id_prenotazione}`;
  const campi = [
    ["Cliente", `${prenotazione.nome_cliente} ${prenotazione.cognome_cliente}`],
    ["Camera", prenotazione.numero_camera],
    ["Tipologia", prenotazione.tipologia],
    ["Numero ospiti", prenotazione.numero_ospiti],
    ["Arrivo previsto", formattaData(prenotazione.data_arrivo_prevista)],
    ["Partenza prevista", formattaData(prenotazione.data_partenza_prevista)],
    ["Stato prenotazione", prenotazione.stato_prenotazione],
    ["Data/ora check-in", formattaData(prenotazione.data_ora_checkin, true)],
    ["Data/ora check-out", formattaData(prenotazione.data_ora_checkout, true)],
    ["Dipendente", [prenotazione.nome_dipendente, prenotazione.cognome_dipendente].filter(Boolean).join(" ") || "Non associato"]
  ];
  for (const [nome, valore] of campi) {
    const etichetta = document.createElement("dt");
    etichetta.textContent = nome;
    const dato = document.createElement("dd");
    dato.textContent = valore;
    contenuto.querySelector("dl").append(etichetta, dato);
  }
  const stato = prenotazione.stato_prenotazione;
  if (stato === "confermata" || stato === "in corso") {
    const pulsante = document.createElement("button");
    pulsante.type = "button";
    pulsante.className = "pulsante-primario";
    pulsante.dataset.operazione = stato === "confermata" ? "checkin" : "checkout";
    pulsante.dataset.id = prenotazione.id_prenotazione;
    pulsante.textContent = stato === "confermata" ? "Effettua check-in" : "Effettua check-out";
    contenuto.querySelector("#operazioni-prenotazione").append(pulsante);
  }
  mostraSezioneAddebiti(prenotazione.id_prenotazione, stato);
}

export function messaggioDettaglio(testo, errore = false) {
  const messaggio = document.querySelector("#messaggio-dettaglio");
  messaggio.textContent = testo;
  messaggio.setAttribute("role", errore ? "alert" : "status");
}

export function bloccaOperazioni(bloccato) {
  document.querySelectorAll("[data-operazione]").forEach(pulsante => {
    pulsante.disabled = bloccato;
  });
}

function mostraSezioneAddebiti(idPrenotazione, stato) {
  const aggiuntaConsentita = !["conclusa", "rifiutata"].includes(stato);
  const sezione = document.createElement("section");
  sezione.id = "sezione-addebiti";
  sezione.innerHTML = `<h3>Addebiti</h3>
    <p id="messaggio-addebiti" role="status"></p>
    <button type="button" id="ricarica-addebiti">Ricarica addebiti</button>
    <div id="lista-addebiti"></div>
    ${aggiuntaConsentita ? `<h4>Nuovo addebito</h4>
    <form id="form-addebito" novalidate>
      <fieldset>
        <label>Descrizione <input name="descrizione" type="text" required></label>
        <label>Importo <input name="importo" type="number" step="any" required></label>
        <button type="submit">Aggiungi addebito</button>
      </fieldset>
    </form>` : ""}`;
  if (aggiuntaConsentita) sezione.querySelector("#form-addebito").dataset.prenotazione = idPrenotazione;
  sezione.querySelector("#ricarica-addebiti").dataset.id = idPrenotazione;
  document.querySelector("#contenuto").append(sezione);
}

export function mostraAddebiti(addebiti, idPrenotazione) {
  const lista = document.querySelector("#lista-addebiti");
  lista.replaceChildren();
  const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
  let totale = 0;
  for (const addebito of addebiti) {
    const riga = document.createElement("div");
    riga.className = "addebito";
    const testo = document.createElement("p");
    const pagato = Number(addebito.pagato) === 1;
    totale += Number(addebito.importo);
    testo.textContent = `${addebito.descrizione} — ${euro.format(Number(addebito.importo))} — ${pagato ? "Pagato" : "Non pagato"}`;
    riga.append(testo);
    if (addebito.modalita_pagamento) {
      const modalita = document.createElement("p");
      modalita.textContent = `Modalità di pagamento: ${addebito.modalita_pagamento}`;
      riga.append(modalita);
    }
    if (addebito.data_pagamento) {
      const data = document.createElement("p");
      data.textContent = `Data di pagamento: ${formattaData(addebito.data_pagamento)}`;
      riga.append(data);
    }
    if (!pagato) {
      const form = document.createElement("form");
      form.className = "form-pagamento";
      form.dataset.addebito = addebito.id_addebito;
      form.dataset.prenotazione = idPrenotazione;
      form.innerHTML = `<fieldset>
        <label>Modalità di pagamento
          <select name="modalita_pagamento" required>
            <option value="">Seleziona modalità</option>
            <option value="contanti">contanti</option>
            <option value="carta">carta</option>
            <option value="bonifico">bonifico</option>
          </select>
        </label>
        <button type="submit">Registra pagamento</button>
      </fieldset>`;
      riga.append(form);
    }
    lista.append(riga);
  }
  if (addebiti.length === 0) {
    const vuota = document.createElement("p");
    vuota.textContent = "Nessun addebito presente.";
    lista.append(vuota);
  }
  const riepilogo = document.createElement("p");
  riepilogo.textContent = `Totale addebiti: ${euro.format(totale)}`;
  lista.append(riepilogo);
}

export function messaggioAddebiti(testo, errore = false) {
  const messaggio = document.querySelector("#messaggio-addebiti");
  messaggio.textContent = testo;
  messaggio.setAttribute("role", errore ? "alert" : "status");
}

export function svuotaListaAddebiti() {
  document.querySelector("#lista-addebiti").replaceChildren();
}

export function bloccaAddebiti(bloccato) {
  document.querySelectorAll("#sezione-addebiti fieldset, #ricarica-addebiti").forEach(elemento => {
    elemento.disabled = bloccato;
  });
}

export function svuotaFormAddebito(form) {
  form.reset();
}

export function mostraClienti(clienti) {
  const contenuto = document.querySelector("#contenuto");
  contenuto.innerHTML = `<h2>Clienti</h2>
    <p id="messaggio-clienti" role="status"></p>
    <button type="button" id="nuovo-cliente">+ Nuovo cliente</button>
    <div class="tabella-scroll">
      <table class="tabella-prenotazioni">
        <thead><tr><th scope="col">ID</th><th scope="col">Nome</th><th scope="col">Cognome</th>
          <th scope="col">Codice fiscale</th><th scope="col">Data di nascita</th><th scope="col">Azioni</th></tr></thead>
        <tbody></tbody>
      </table>
    </div>`;
  for (const cliente of clienti) {
    const riga = document.createElement("tr");
    for (const valore of [cliente.id_cliente, cliente.nome, cliente.cognome, cliente.codice_fiscale, formattaData(cliente.data_di_nascita)]) {
      const cella = document.createElement("td");
      cella.textContent = valore;
      riga.append(cella);
    }
    const azioni = document.createElement("td");
    const modifica = document.createElement("button");
    modifica.type = "button";
    modifica.textContent = "Modifica";
    modifica.dataset.modificaCliente = cliente.id_cliente;
    const elimina = document.createElement("button");
    elimina.type = "button";
    elimina.textContent = "Elimina";
    elimina.dataset.eliminaCliente = cliente.id_cliente;
    azioni.append(modifica, elimina);
    riga.append(azioni);
    contenuto.querySelector("tbody").append(riga);
  }
  if (clienti.length === 0) messaggioClienti("Nessun cliente presente.");
}

export function mostraFormCliente(cliente = null) {
  const contenuto = document.querySelector("#contenuto");
  contenuto.innerHTML = `<h2></h2>
    <p id="messaggio-clienti" role="status"></p>
    <form id="form-cliente" novalidate>
      <fieldset>
        <label>Nome <input name="nome" type="text" required></label>
        <label>Cognome <input name="cognome" type="text" required></label>
        <label>Codice fiscale <input name="codice_fiscale" type="text" required></label>
        <label>Data di nascita (gg/mm/aaaa) <input name="data_di_nascita" type="text" placeholder="gg/mm/aaaa" maxlength="10" required></label>
        <button type="submit">Salva cliente</button>
        <button type="button" id="annulla-cliente">Annulla</button>
      </fieldset>
    </form>`;
  contenuto.querySelector("h2").textContent = cliente ? "Modifica cliente" : "Nuovo cliente";
  const form = contenuto.querySelector("#form-cliente");
  form.dataset.cliente = cliente ? cliente.id_cliente : "";
  if (cliente) {
    for (const campo of ["nome", "cognome", "codice_fiscale"]) form.elements[campo].value = cliente[campo] || "";
    if (cliente.data_di_nascita) {
      // mysql2 restituisce una data ISO: usiamo il giorno locale, come nella tabella.
      const valore = cliente.data_di_nascita;
      const data = new Date(valore.length === 10 ? `${valore}T00:00:00` : valore);
      const mese = String(data.getMonth() + 1).padStart(2, "0");
      const giorno = String(data.getDate()).padStart(2, "0");
      form.elements.data_di_nascita.value = `${giorno}/${mese}/${data.getFullYear()}`;
    }
  }
  form.elements.nome.focus();
}

export function messaggioClienti(testo, errore = false) {
  const messaggio = document.querySelector("#messaggio-clienti");
  messaggio.textContent = testo;
  messaggio.setAttribute("role", errore ? "alert" : "status");
}

export function confermaEliminazioneCliente() {
  return window.confirm("Eliminare questo cliente?");
}

export function mostraStatoCamera(camera) {
  const pannello = document.querySelector("#pannello-stato-camera");
  pannello.hidden = false;
  pannello.innerHTML = `<h3 id="titolo-stato-camera"></h3>
    <form id="form-stato-camera">
      <fieldset>
        <label>Stato
          <select name="stato" required>
            <option value="disponibile">Disponibile</option>
            <option value="fuori servizio">Fuori servizio</option>
            <option value="manutenzione">In manutenzione</option>
          </select>
        </label>
        <button type="submit">Salva stato</button>
        <button type="button" id="annulla-stato-camera">Annulla</button>
      </fieldset>
      <p role="status"></p>
    </form>`;
  pannello.querySelector("h3").textContent = `Stato camera ${camera.numero_camera}`;
  const form = pannello.querySelector("form");
  form.dataset.id = camera.id_camera;
  form.elements.stato.value = camera.stato;
  form.elements.stato.focus();
  pannello.scrollIntoView({ block: "nearest" });
}

export function chiudiStatoCamera() {
  document.querySelector("#pannello-stato-camera").hidden = true;
}
