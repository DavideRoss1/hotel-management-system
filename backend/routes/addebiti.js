import express from "express";
import pool from "../db.js";

const router = express.Router();
const MODALITA_PAGAMENTO = ["contanti", "carta", "bonifico"];


// Visualizza gli addebiti di una prenotazione
router.get("/prenotazione/:id", async (req, res) => {
  try {
    const idPrenotazione = req.params.id;

    const [rows] = await pool.query(
      `SELECT *
       FROM addebito
       WHERE id_prenotazione = ?
       ORDER BY id_addebito`,
      [idPrenotazione]
    );

    res.json(rows);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      errore: "Errore durante la lettura degli addebiti"
    });
  }
});


// Aggiunge un nuovo addebito a una prenotazione
router.post("/", async (req, res) => {
  try {
    const {
      id_prenotazione,
      descrizione,
      importo
    } = req.body;

    if (
      !id_prenotazione ||
      typeof descrizione !== "string" ||
      !descrizione.trim() ||
      importo === undefined ||
      importo === null ||
      importo === ""
    ) {
      return res.status(400).json({
        errore: "Tutti i campi sono obbligatori"
      });
    }

    const importoNumerico = Number(importo);
    if (typeof importo === "boolean" || !Number.isFinite(importoNumerico) || importoNumerico <= 0) {
      return res.status(400).json({
        errore: "L'importo deve essere un numero valido maggiore di zero"
      });
    }

    const [result] = await pool.query(
      `INSERT INTO addebito
       (id_prenotazione, descrizione, importo, pagato)
       SELECT id_prenotazione, ?, ?, false
       FROM prenotazione
       WHERE id_prenotazione = ?
         AND stato_prenotazione NOT IN ('conclusa', 'rifiutata')`,
      [descrizione.trim(), importoNumerico, id_prenotazione]
    );

    if (result.affectedRows === 0) {
      return res.status(409).json({
        errore: "Impossibile aggiungere addebiti: prenotazione inesistente, conclusa o rifiutata"
      });
    }

    res.status(201).json({
      id_addebito: result.insertId,
      messaggio: "Addebito creato correttamente"
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      errore: "Errore durante la creazione dell'addebito"
    });
  }
});


// Segna un addebito come pagato
router.put("/:id/pagamento", async (req, res) => {
  try {
    const id = req.params.id;
    const { modalita_pagamento } = req.body;

    if (!modalita_pagamento || !MODALITA_PAGAMENTO.includes(modalita_pagamento)) {
      return res.status(400).json({
        errore: "Modalità di pagamento non valida: ammessi contanti, carta o bonifico"
      });
    }

    const [result] = await pool.query(
      `UPDATE addebito
       SET pagato = true,
           modalita_pagamento = ?,
           data_pagamento = CURDATE()
       WHERE id_addebito = ?
         AND pagato = false`,
      [modalita_pagamento, id]
    );

    if (result.affectedRows === 0) {
      return res.status(400).json({
        errore: "Addebito inesistente o già pagato"
      });
    }

    res.json({
      messaggio: "Pagamento registrato correttamente"
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      errore: "Errore durante il pagamento dell'addebito"
    });
  }
});


export default router;