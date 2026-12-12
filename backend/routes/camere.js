import express from "express";
import pool from "../db.js";

const router = express.Router(); //logica che gestisce express dedicato alle camere

router.get("/", async (req, res) => { //get per tutte le camere
  try {
    const [rows] = await pool.query("SELECT * FROM camera");

    res.json(rows);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      errore: "Errore durante la lettura delle camere"
    });
  }
});

router.get("/disponibili", async (req, res) => {
  try {
    const { arrivo, partenza, ospiti } = req.query;

    if (!arrivo || !partenza || !ospiti) {
      return res.status(400).json({
        errore: "Specificare arrivo, partenza e ospiti"
      });
    }

    const [rows] = await pool.query(
      `SELECT c.id_camera,
              c.numero_camera,
              c.tipologia,
              c.prezzo_per_notte,
              c.n_massimo_ospiti
       FROM camera AS c
       WHERE c.stato = 'disponibile'
         AND c.n_massimo_ospiti >= ?
         AND c.id_camera NOT IN (
           SELECT p.id_camera
           FROM prenotazione AS p
           WHERE p.stato_prenotazione IN ('confermata', 'in corso')
             AND p.data_arrivo_prevista < ?
             AND p.data_partenza_prevista > ?
         )
       ORDER BY c.prezzo_per_notte, c.numero_camera`,
      [ospiti, partenza, arrivo]
    );

    res.json(rows);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      errore: "Errore durante la ricerca delle camere disponibili"
    });
  }
});


router.put("/:id/stato", async (req, res) => {
  const { stato } = req.body;
  if (!["disponibile", "fuori servizio", "manutenzione"].includes(stato)) {
    return res.status(400).json({ errore: "Stato della camera non valido" });
  }
  try {
    const [result] = await pool.query(
      "UPDATE camera SET stato = ? WHERE id_camera = ?", [stato, req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ errore: "Camera non trovata" });
    }
    res.json({ messaggio: "Stato della camera aggiornato" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ errore: "Impossibile aggiornare lo stato della camera" });
  }
});

router.get("/:id", async (req, res) => { //get di una singola camera (id)
  try {
    const id = req.params.id;

    const [rows] = await pool.query(
      "SELECT * FROM camera WHERE id_camera = ?",
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        errore: "Camera non trovata"
      });
    }

    res.json(rows[0]);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      errore: "Errore durante la lettura della camera"
    });
  }
});
export default router; //rende tutto questo router utilizzabile da app.js