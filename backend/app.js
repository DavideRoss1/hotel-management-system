import path from "node:path";
import express from "express"; //express il framework che gira sopra
//node.js, semplifica la creazione del server HTTP e delle API

import camereRouter from "./routes/camere.js";
import clientiRouter from "./routes/clienti.js";
import prenotazioniRouter from "./routes/prenotazioni.js";
import addebitiRouter from "./routes/addebiti.js";
import dipendentiRouter from "./routes/dipendenti.js";


const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());// se in futuro arriva del JSON dentro una richiesta interpretalo e rendilo disponibile a js

app.use(express.static(path.resolve(import.meta.dirname, "../frontend"))); //rende accessibili al browser i file statici del frontend 


//endpoint test check 
app.get("/api/test", (req, res) => {
  res.json({
    messaggio: "Backend Hotel funzionante"
  });
});

app.use("/api/camere", camereRouter); 
app.use("/api/clienti", clientiRouter);
app.use("/api/prenotazioni", prenotazioniRouter);
app.use("/api/addebiti", addebitiRouter);
app.use("/api/dipendenti", dipendentiRouter);

app.use("/api", (req, res) => {
  res.status(404).json({
    errore: "Endpoint API non trovato"
  });
});

app.use((err, req, res, next) => {
  console.error(err);

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({
      errore: "JSON non valido nella richiesta"
    });
  }

  res.status(500).json({
    errore: "Errore interno del server"
  });
});

app.listen(PORT, () => {
  console.log(`Server avviato sulla porta ${PORT}`);
});