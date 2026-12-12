import express from "express"; //express è la libreria che gira sopra
//node.js, semplifica la creazione del server HTTP

import camereRouter from "./routes/camere.js";
import clientiRouter from "./routes/clienti.js";
import prenotazioniRouter from "./routes/prenotazioni.js";
import addebitiRouter from "./routes/addebiti.js";
import dipendentiRouter from "./routes/dipendenti.js";


const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static("frontend"));

app.get("/api/test", (req, res) => {
  res.json({
    messaggio: "Backend Hotel funzionante"
  });
});

app.use("/api/camere", camereRouter); // se in futuro arriva del JSON dentro una richiesta interpretalo e rendilo disponibile a js
app.use("/api/clienti", clientiRouter);
app.use("/api/prenotazioni", prenotazioniRouter);
app.use("/api/addebiti", addebitiRouter);
app.use("/api/dipendenti", dipendentiRouter);


app.listen(PORT, () => {
  console.log(`Server avviato sulla porta ${PORT}`);
});