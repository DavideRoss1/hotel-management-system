import express from "express";
import pool from "../db.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM cliente");

    res.json(rows);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      errore: "Errore durante la lettura dei clienti"
    });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = req.params.id;

    const [rows] = await pool.query(
      "SELECT * FROM cliente WHERE id_cliente = ?",
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        errore: "Cliente non trovato"
      });
    }

    res.json(rows[0]);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      errore: "Errore durante la lettura del cliente"
    });
  }
});

router.post("/", async (req, res) => {
  try {
    const {
      nome,
      cognome,
      codice_fiscale,
      data_di_nascita
    } = req.body;

    if (!nome || !cognome || !codice_fiscale || !data_di_nascita) {
      return res.status(400).json({
        errore: "Tutti i campi sono obbligatori"
      });
    }

    const [result] = await pool.query(
      `INSERT INTO cliente
       (nome, cognome, codice_fiscale, data_di_nascita)
       VALUES (?, ?, ?, ?)`,
      [nome, cognome, codice_fiscale, data_di_nascita]
    );

    res.status(201).json({
      id_cliente: result.insertId,
      nome,
      cognome,
      codice_fiscale,
      data_di_nascita
    });

  } catch (error) {
    console.error(error);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        errore: "Esiste già un cliente con questo codice fiscale"
      });
    }

    res.status(500).json({
      errore: "Errore durante la creazione del cliente"
    });
  }
});

//modifica una risorsa gia esistente 
router.put("/:id", async (req, res) => {
  try {
    const id = req.params.id;

    const {
      nome,
      cognome,
      codice_fiscale,
      data_di_nascita
    } = req.body;

    if (!nome || !cognome || !codice_fiscale || !data_di_nascita) {
      return res.status(400).json({
        errore: "Tutti i campi sono obbligatori"
      });
    }

    const [result] = await pool.query(
      `UPDATE cliente
       SET nome = ?,
           cognome = ?,
           codice_fiscale = ?,
           data_di_nascita = ?
       WHERE id_cliente = ?`,
      [nome, cognome, codice_fiscale, data_di_nascita, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        errore: "Cliente non trovato"
      });
    }

    res.json({
      messaggio: "Cliente modificato correttamente"
    });

  } catch (error) {
    console.error(error);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        errore: "Esiste già un cliente con questo codice fiscale"
      });
    }

    res.status(500).json({
      errore: "Errore durante la modifica del cliente"
    });
  }
});


router.delete("/:id", async (req, res) => {
  try {
    const id = req.params.id;

    const [result] = await pool.query(
      "DELETE FROM cliente WHERE id_cliente = ?",
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        errore: "Cliente non trovato"
      });
    }

    res.json({
      messaggio: "Cliente eliminato correttamente"
    });

  } catch (error) {
    console.error(error);

    if (error.code === "ER_ROW_IS_REFERENCED_2" || error.code === "ER_ROW_IS_REFERENCED") {
      return res.status(409).json({
        errore: "Impossibile eliminare il cliente perché è associato a prenotazioni."
      });
    }

    res.status(500).json({
      errore: "Errore durante l'eliminazione del cliente"
    });
  }
});


export default router;
