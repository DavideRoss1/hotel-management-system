import express from "express";
import pool from "../db.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id_dipendente, nome, cognome, ruolo FROM dipendente ORDER BY cognome, nome"
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ errore: "Errore durante la lettura dei dipendenti" });
  }
});

export default router;
