// file che gestisce il collegamento tra NODE.JS e MySQL

import path from "node:path";
import mysql from "mysql2/promise";
import { loadEnvFile } from "node:process";

loadEnvFile(path.resolve(import.meta.dirname, "../.env"));

//creo pool di connessioni  MySQL 
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME
});

export default pool;