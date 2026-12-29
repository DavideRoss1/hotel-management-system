import express from "express";
import pool from "../db.js";

const router = express.Router();

// Il confronto ISO verifica anche date impossibili, come il 30 febbraio.
function dataValida(valore) {
  if (typeof valore !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valore)) return false;
  const data = new Date(`${valore}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === valore;
}

router.get("/", async (req, res) => {
  try {
    const { dal, al } = req.query;
    const filtraPeriodo = dal !== undefined || al !== undefined;

    if (filtraPeriodo) {
      if (!dataValida(dal) || !dataValida(al) || dal >= al) {
        return res.status(400).json({
          errore: "Specificare dal e al come date valide YYYY-MM-DD, con dal precedente ad al"
        });
      }
    }

    const sql = `
      SELECT
        p.id_prenotazione,
        p.stato_prenotazione,
        p.numero_ospiti,
        p.data_prenotazione,
        p.data_arrivo_prevista,
        p.data_partenza_prevista,
        p.data_ora_checkin,
        p.data_ora_checkout,

        c.id_camera,
        c.numero_camera,
        c.tipologia,

        cl.id_cliente,
        cl.nome AS nome_cliente,
        cl.cognome AS cognome_cliente,

        d.id_dipendente,
        d.nome AS nome_dipendente,
        d.cognome AS cognome_dipendente

      FROM prenotazione AS p

      JOIN camera AS c
        ON p.id_camera = c.id_camera

      JOIN cliente AS cl
        ON p.id_cliente = cl.id_cliente

      LEFT JOIN dipendente AS d
        ON p.id_dipendente = d.id_dipendente

      ${filtraPeriodo ? "WHERE p.data_arrivo_prevista < ? AND p.data_partenza_prevista > ?" : ""}
      ORDER BY p.data_arrivo_prevista
    `;

    // Solo il planning riceve le date SQL come stringhe, senza conversione di fuso.
    const [rows] = filtraPeriodo
      ? await pool.query({ sql, dateStrings: true }, [al, dal])
      : await pool.query(sql);

    res.json(rows);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      errore: "Errore durante la lettura delle prenotazioni"
    });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = req.params.id;

    const [rows] = await pool.query(
      `SELECT
        p.*,
        c.numero_camera,
        c.tipologia,
        cl.nome AS nome_cliente,
        cl.cognome AS cognome_cliente,
        d.nome AS nome_dipendente,
        d.cognome AS cognome_dipendente
      FROM prenotazione AS p
      JOIN camera AS c
        ON p.id_camera = c.id_camera
      JOIN cliente AS cl
        ON p.id_cliente = cl.id_cliente
      LEFT JOIN dipendente AS d
        ON p.id_dipendente = d.id_dipendente
      WHERE p.id_prenotazione = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        errore: "Prenotazione non trovata"
      });
    }

    res.json(rows[0]);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      errore: "Errore durante la lettura della prenotazione"
    });
  }
});

router.post("/", async (req, res) => {
  let connection;
  try {
    const {
      id_camera,
      id_cliente,
      id_dipendente,
      numero_ospiti,
      data_arrivo_prevista,
      data_partenza_prevista
    } = req.body;

    if (
      !id_camera ||
      !id_cliente ||
      !id_dipendente ||
      numero_ospiti === undefined ||
      numero_ospiti === null ||
      numero_ospiti === "" ||
      !data_arrivo_prevista ||
      !data_partenza_prevista
    ) {
      return res.status(400).json({
        errore: "Tutti i campi sono obbligatori"
      });
    }

    if (
      !dataValida(data_arrivo_prevista) ||
      !dataValida(data_partenza_prevista) ||
      data_arrivo_prevista >= data_partenza_prevista
    ) {
      return res.status(400).json({
        errore: "Specificare arrivo e partenza come date valide YYYY-MM-DD, con arrivo precedente alla partenza"
      });
    }

    const ospiti = Number(numero_ospiti);
    if (
      typeof numero_ospiti === "boolean" ||
      String(numero_ospiti).trim() === "" ||
      !Number.isInteger(ospiti) ||
      ospiti < 1
    ) {
      return res.status(400).json({
        errore: "Il numero di ospiti deve essere un intero maggiore o uguale a 1"
      });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Blocchiamo la riga della camera e le eventuali sovrapposizioni in transazione per evitare race condition.
    const [camere] = await connection.query(
      `SELECT id_camera
       FROM camera
       WHERE id_camera = ?
         AND stato = 'disponibile'
         AND n_massimo_ospiti >= ?
       FOR UPDATE`,
      [id_camera, ospiti]
    );

    if (camere.length === 0) {
      await connection.rollback();
      return res.status(400).json({
        errore: "Camera non disponibile per il periodo richiesto"
      });
    }

    const [sovrapposizioni] = await connection.query(
      `SELECT id_prenotazione
       FROM prenotazione
       WHERE id_camera = ?
         AND stato_prenotazione IN ('confermata', 'in corso')
         AND data_arrivo_prevista < ?
         AND data_partenza_prevista > ?
       FOR UPDATE`,
      [id_camera, data_partenza_prevista, data_arrivo_prevista]
    );

    if (sovrapposizioni.length > 0) {
      await connection.rollback();
      return res.status(400).json({
        errore: "Camera non disponibile per il periodo richiesto"
      });
    }

    const [result] = await connection.query(
      `INSERT INTO prenotazione
       (
         id_camera,
         id_cliente,
         id_dipendente,
         stato_prenotazione,
         numero_ospiti,
         data_prenotazione,
         data_arrivo_prevista,
         data_partenza_prevista
       )
       VALUES (?, ?, ?, 'confermata', ?, CURDATE(), ?, ?)`, //CURDATE mette automaticamente oggi come data di prenotazione 
      [
        id_camera,
        id_cliente,
        id_dipendente,
        ospiti,
        data_arrivo_prevista,
        data_partenza_prevista
      ]
    );

    await connection.commit();

    res.status(201).json({
      id_prenotazione: result.insertId,
      messaggio: "Prenotazione creata correttamente"
    });

  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error(rollbackError);
      }
    }
    console.error(error);

    res.status(500).json({
      errore: "Errore durante la creazione della prenotazione"
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});


router.post("/:id/checkin", async (req, res) => {
  try {
    const id = req.params.id;

    const [result] = await pool.query(
      `UPDATE prenotazione
       SET stato_prenotazione = 'in corso',
           data_ora_checkin = NOW()
       WHERE id_prenotazione = ?
         AND stato_prenotazione = 'confermata'
         AND CURDATE() >= data_arrivo_prevista
         AND CURDATE() < data_partenza_prevista`,
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(400).json({
        errore: "Check-in non consentito: controllare stato e date della prenotazione"
      });
    }

    res.json({
      messaggio: "Check-in effettuato correttamente"
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      errore: "Errore durante il check-in"
    });
  }
});



router.post("/:id/checkout", async (req, res) => {
  try {
    const id = req.params.id;

    const [result] = await pool.query(
      `UPDATE prenotazione
       SET stato_prenotazione = 'conclusa',
           data_ora_checkout = NOW()
       WHERE id_prenotazione = ?
         AND stato_prenotazione = 'in corso'`,
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(400).json({
        errore: "Check-out non consentito: la prenotazione non è in corso"
      });
    }

    res.json({
      messaggio: "Check-out effettuato correttamente"
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      errore: "Errore durante il check-out"
    });
  }
});

export default router;
