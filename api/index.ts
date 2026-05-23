import type { VercelRequest, VercelResponse } from '@vercel/node';
import mysql from 'mysql2/promise';
import express from 'express';

const app = express();
app.use(express.json());

let pool: mysql.Pool | null = null;

function getDbPool(): mysql.Pool {
  if (!pool) {
    const connectionUri = process.env.DATABASE_URL;
    if (!connectionUri) {
      throw new Error('DATABASE_URL environment variable is missing.');
    }
    pool = mysql.createPool({
      uri: connectionUri,
      ssl: { rejectUnauthorized: false },
      waitForConnections: true,
      connectionLimit: 10,
    });
  }
  return pool;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const db = getDbPool();
    const url = req.url || '';

    if (url.includes('/api/labours')) {
      const [rows] = await db.query('SELECT * FROM labours ORDER BY labour_number ASC');
      return res.json(rows);
    }

    if (url.includes('/api/job-codes')) {
      const [rows] = await db.query('SELECT * FROM job_codes ORDER BY code ASC');
      return res.json(rows);
    }

    if (url.includes('/api/analytics')) {
      const [labours] = await db.query('SELECT COUNT(*) as count FROM labours WHERE status = "ACTIVE"') as any;
      return res.json({ activeLabours: labours[0].count });
    }

    return res.status(404).json({ error: 'Not found' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}