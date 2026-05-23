import express from 'express';
import path from 'path';
import mysql from 'mysql2/promise';
import { createServer as createViteServer } from 'vite';

const app = express();
const PORT = 3000;

app.use(express.json());

let pool: mysql.Pool | null = null;

// Ensure database tables exists
async function ensureDatabaseSchema() {
  const db = getDbPool();
  console.log("Ensuring database tables are initialized...");
  
  // 1. labours
  await db.query(`
    CREATE TABLE IF NOT EXISTS labours (
      id INT AUTO_INCREMENT PRIMARY KEY,
      labour_number VARCHAR(50) UNIQUE NOT NULL,
      full_name VARCHAR(255) NOT NULL,
      nic_number VARCHAR(50) NOT NULL,
      status VARCHAR(20) DEFAULT 'ACTIVE',
      date_of_birth DATE NULL,
      updated_at DATETIME NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // 2. job_codes
  await db.query(`
    CREATE TABLE IF NOT EXISTS job_codes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      code VARCHAR(50) UNIQUE NOT NULL,
      description VARCHAR(255) NOT NULL,
      repeat_days INT DEFAULT 1
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // 3. work_entries
  await db.query(`
    CREATE TABLE IF NOT EXISTS work_entries (
      id INT AUTO_INCREMENT PRIMARY KEY,
      labour_id INT NOT NULL,
      date DATE NOT NULL,
      kg_amount DECIMAL(10,2) NOT NULL,
      work_type VARCHAR(50) NOT NULL,
      field_name VARCHAR(100) NULL,
      job_code_id INT NOT NULL,
      collection_time VARCHAR(50) NULL,
      field_weight DECIMAL(10,2) NULL,
      created_at DATETIME NOT NULL,
      FOREIGN KEY (labour_id) REFERENCES labours(id) ON DELETE CASCADE,
      FOREIGN KEY (job_code_id) REFERENCES job_codes(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // 4. kg_deductions
  await db.query(`
    CREATE TABLE IF NOT EXISTS kg_deductions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      work_entry_id INT NOT NULL,
      deduction_type VARCHAR(50) NOT NULL,
      kg_amount DECIMAL(10,2) NOT NULL,
      notes VARCHAR(255) NULL,
      created_at DATETIME NOT NULL,
      FOREIGN KEY (work_entry_id) REFERENCES work_entries(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // 5. sundry_work
  await db.query(`
    CREATE TABLE IF NOT EXISTS sundry_work (
      id INT AUTO_INCREMENT PRIMARY KEY,
      labour_id INT NOT NULL,
      date DATE NOT NULL,
      daily_wages DECIMAL(10,2) NOT NULL,
      total_salary DECIMAL(10,2) NOT NULL,
      deduction DECIMAL(10,2) DEFAULT 0.00,
      deduct_reason VARCHAR(255) NULL,
      job_code_id INT NOT NULL,
      field_name VARCHAR(100) NULL,
      apply_etf_epf INT DEFAULT 0,
      etf_amount DECIMAL(10,2) DEFAULT 0.00,
      epf_amount DECIMAL(10,2) DEFAULT 0.00,
      gratuity_amount DECIMAL(10,2) DEFAULT 0.00,
      day INT NOT NULL,
      created_at DATETIME NOT NULL,
      FOREIGN KEY (labour_id) REFERENCES labours(id) ON DELETE CASCADE,
      FOREIGN KEY (job_code_id) REFERENCES job_codes(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // 6. salaries
  await db.query(`
    CREATE TABLE IF NOT EXISTS salaries (
      id INT AUTO_INCREMENT PRIMARY KEY,
      labour_id INT NOT NULL,
      month INT NOT NULL,
      year INT NOT NULL,
      checkroll_kg DECIMAL(10,2) DEFAULT 0.00,
      cash_work_kg DECIMAL(10,2) DEFAULT 0.00,
      other_amount DECIMAL(10,2) DEFAULT 0.00,
      gross_salary DECIMAL(10,2) DEFAULT 0.00,
      etf_amount DECIMAL(10,2) DEFAULT 0.00,
      epf_amount DECIMAL(10,2) DEFAULT 0.00,
      net_salary DECIMAL(10,2) DEFAULT 0.00,
      apply_etf_epf INT DEFAULT 1,
      created_at DATETIME NOT NULL,
      FOREIGN KEY (labour_id) REFERENCES labours(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // Seed sample data if table is empty
  await seedDatabaseIfEmpty();
}

let isDbInitialized = false;

app.use(async (req, res, next) => {
  if (req.path.startsWith('/api')) {
    const connectionUri = process.env.DATABASE_URL;
    if (!connectionUri) {
      return res.status(500).json({ 
        error: "DATABASE_URL environment variable is missing in Vercel. Please add DATABASE_URL (Aiven MySQL Connection String) in your Vercel Project Settings." 
      });
    }
    
    if (!isDbInitialized) {
      try {
        await ensureDatabaseSchema();
        isDbInitialized = true;
      } catch (err: any) {
        console.error("Database schema initialization failed:", err);
        return res.status(500).json({ 
          error: "Failed to initialize database tables: " + err.message 
        });
      }
    }
  }
  next();
});

// Lazy initialization of Database Pool
function getDbPool(): mysql.Pool {
  if (!pool) {
    const connectionUri = process.env.DATABASE_URL;
    if (!connectionUri) {
      throw new Error("DATABASE_URL environment variable is missing. Please set the DATABASE_URL environment variable to connect to your database.");
    }
    pool = mysql.createPool({
      uri: connectionUri,
      ssl: {
        rejectUnauthorized: false
      },
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0
    });
    console.log("Database Connection Pool Initialized");
  }
  return pool;
}

// Database Seeder to ensure system works out-of-the-box
async function seedDatabaseIfEmpty() {
  const db = getDbPool();
  try {
    const [laboursCount] = await db.query("SELECT COUNT(*) as count FROM labours");
    if ((laboursCount as any)[0].count === 0) {
      console.log("Seeding sample estate labours...");
      const sampleLabours = [
        ["LAB001", "M. Selvam", "198425896325", "ACTIVE"],
        ["LAB002", "R. Priyadharshini", "199185296314", "ACTIVE"],
        ["LAB003", "K. Ramanathan", "197845612398", "ACTIVE"],
        ["LAB004", "P. Jayasiri", "198945612344", "ACTIVE"],
        ["LAB005", "S. Yogarani", "199378945612", "ACTIVE"]
      ];
      for (const lab of sampleLabours) {
        await db.query(
          "INSERT INTO labours (labour_number, full_name, nic_number, status, date_of_birth, updated_at) VALUES (?, ?, ?, ?, NOW(), NOW())",
          lab
        );
      }
    }

    const [jobCodesCount] = await db.query("SELECT COUNT(*) as count FROM job_codes");
    if ((jobCodesCount as any)[0].count === 0) {
      console.log("Seeding standard estate job codes...");
      const sampleJobCodes = [
        ["PL001", "Tea Plucking - Normal", 1],
        ["PL002", "Tea Plucking - Cash Work", 1],
        ["SN001", "Weeding & Cleaning", 7],
        ["SN002", "Fertilizer Application", 14],
        ["SN003", "Estate Pruning", 30],
        ["SN004", "Drainage & Soil Management", 30]
      ];
      for (const jc of sampleJobCodes) {
        await db.query(
          "INSERT INTO job_codes (code, description, repeat_days) VALUES (?, ?, ?)",
          jc
        );
      }
    }
    console.log("Database check/seeding complete.");
  } catch (err: any) {
    console.error("Failed to seed database:", err.message);
  }
}

// -------------------------------------------------------------
// API Endpoints
// -------------------------------------------------------------

// Labours
app.get("/api/labours", async (req, res) => {
  try {
    const db = getDbPool();
    const [rows] = await db.query("SELECT * FROM labours ORDER BY labour_number ASC");
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/labours", async (req, res) => {
  try {
    const db = getDbPool();
    const { labour_number, full_name, nic_number, status } = req.body;
    await db.query(
      "INSERT INTO labours (labour_number, full_name, nic_number, status, date_of_birth, updated_at) VALUES (?, ?, ?, ?, NOW(), NOW())",
      [labour_number, full_name, nic_number, status || "ACTIVE"]
    );
    res.json({ success: true, message: "Labour added successfully" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Job Codes
app.get("/api/job-codes", async (req, res) => {
  try {
    const db = getDbPool();
    const [rows] = await db.query("SELECT * FROM job_codes ORDER BY code ASC");
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/job-codes", async (req, res) => {
  try {
    const db = getDbPool();
    const { code, description, repeat_days } = req.body;
    await db.query(
      "INSERT INTO job_codes (code, description, repeat_days) VALUES (?, ?, ?)",
      [code, description, repeat_days || 1]
    );
    res.json({ success: true, message: "Job code created successfully" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Work Entries / Plucking Sessions
app.get("/api/work-entries", async (req, res) => {
  try {
    const db = getDbPool();
    const [rows] = await db.query(`
      SELECT we.*, l.full_name AS labour_name, l.labour_number, jc.code AS job_code, jc.description AS job_description,
             (SELECT SUM(kd.kg_amount) FROM kg_deductions kd WHERE kd.work_entry_id = we.id) AS total_deductions
      FROM work_entries we
      LEFT JOIN labours l ON we.labour_id = l.id
      LEFT JOIN job_codes jc ON we.job_code_id = jc.id
      ORDER BY we.date DESC, we.id DESC
      LIMIT 100
    `);

    // Fetch details for deductions as well
    for (const entry of rows as any[]) {
      const [deductions] = await db.query(
        "SELECT * FROM kg_deductions WHERE work_entry_id = ?",
        [entry.id]
      );
      entry.deductions = deductions;
    }

    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/work-entries", async (req, res) => {
  const connection = await getDbPool().getConnection();
  try {
    await connection.beginTransaction();

    const {
      labour_id,
      date,
      kg_amount,
      work_type, // 'CASH_WORK', 'CHECKROLL', 'UNREGISTERED'
      field_name,
      job_code_id,
      collection_time,
      field_weight, // Bulk weights comparison if any
      deductions // Array of { deduction_type: string, kg_amount: number, notes: string }
    } = req.body;

    const formattedDate = date ? date.split('T')[0] : new Date().toISOString().split('T')[0];

    const [result] = await connection.query(`
      INSERT INTO work_entries (labour_id, date, kg_amount, work_type, field_name, job_code_id, collection_time, field_weight, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `, [labour_id, formattedDate, kg_amount, work_type, field_name, job_code_id, collection_time || new Date().toLocaleTimeString(), field_weight || null]);

    const workEntryId = (result as any).insertId;

    if (deductions && Array.isArray(deductions)) {
      for (const ded of deductions) {
        if (ded.kg_amount > 0) {
          await connection.query(`
            INSERT INTO kg_deductions (work_entry_id, deduction_type, kg_amount, notes, created_at)
            VALUES (?, ?, ?, ?, NOW())
          `, [workEntryId, ded.deduction_type, ded.kg_amount, ded.notes || '']);
        }
      }
    }

    await connection.commit();
    res.json({ success: true, work_entry_id: workEntryId });
  } catch (err: any) {
    await connection.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    connection.release();
  }
});

// Update or set bulk field weights for Comparison reports
app.post("/api/bulk-field-weight", async (req, res) => {
  try {
    const db = getDbPool();
    const { date, field_name, field_weight } = req.body;
    const formattedDate = date ? date.split('T')[0] : new Date().toISOString().split('T')[0];

    // Align existing checkroll entries of this date + field and update their field_weight column to compare
    await db.query(`
      UPDATE work_entries 
      SET field_weight = ? 
      WHERE date = ? AND field_name = ?
    `, [field_weight, formattedDate, field_name]);

    res.json({ success: true, message: `Field weight of ${field_weight} kg saved for ${field_name} on ${formattedDate}.` });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Sundry Work tracking
app.get("/api/sundry-works", async (req, res) => {
  try {
    const db = getDbPool();
    const [rows] = await db.query(`
      SELECT sw.*, l.full_name AS labour_name, l.labour_number, jc.code AS job_code, jc.description AS job_description
      FROM sundry_work sw
      LEFT JOIN labours l ON sw.labour_id = l.id
      LEFT JOIN job_codes jc ON sw.job_code_id = jc.id
      ORDER BY sw.date DESC, sw.id DESC
      LIMIT 100
    `);
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/sundry-works", async (req, res) => {
  try {
    const db = getDbPool();
    const {
      labour_id,
      date,
      daily_wages,
      deduction,
      deduct_reason,
      job_code_id,
      field_name,
      apply_etf_epf,
      etf_amount,
      epf_amount,
      gratuity_amount,
      day
    } = req.body;

    const formattedDate = date ? date.split('T')[0] : new Date().toISOString().split('T')[0];
    const total_salary = Number(daily_wages) - (Number(deduction) || 0);

    const [result] = await db.query(`
      INSERT INTO sundry_work (labour_id, date, daily_wages, total_salary, deduction, deduct_reason, job_code_id, field_name, apply_etf_epf, etf_amount, epf_amount, gratuity_amount, day, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
    `, [
      labour_id,
      formattedDate,
      daily_wages,
      total_salary,
      deduction || 0,
      deduct_reason || null,
      job_code_id,
      field_name,
      apply_etf_epf ? 1 : 0,
      etf_amount || 0,
      epf_amount || 0,
      gratuity_amount || 0,
      day || new Date(formattedDate).getDate()
    ]);

    res.json({ success: true, id: (result as any).insertId });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Salary Processing Engine
app.get("/api/salaries", async (req, res) => {
  try {
    const db = getDbPool();
    const { month, year } = req.query;
    let query = `
      SELECT s.*, l.full_name, l.labour_number
      FROM salaries s
      LEFT JOIN labours l ON s.labour_id = l.id
    `;
    const params = [];
    if (month && year) {
      query += " WHERE s.month = ? AND s.year = ?";
      params.push(month, year);
    }
    query += " ORDER BY s.year DESC, s.month DESC, l.labour_number ASC";
    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/salaries/process", async (req, res) => {
  const connection = await getDbPool().getConnection();
  try {
    await connection.beginTransaction();

    const { month, year, cashWorkRate = 80, checkrollRate = 60 } = req.body;
    const mNum = Number(month);
    const yNum = Number(year);

    if (!mNum || !yNum) {
      throw new Error("Month and Year are required.");
    }

    // 1. Get active labours
    const [labours] = await connection.query("SELECT id, status FROM labours");

    // Clear existing salaries for this period to allow re-processing
    await connection.query("DELETE FROM salaries WHERE month = ? AND year = ?", [mNum, yNum]);

    const results = [];

    for (const lab of labours as any[]) {
      // 2. Sum up Cash Work & Checkroll weights for this month
      const [pluckingData] = await connection.query(`
        SELECT 
          SUM(CASE WHEN work_type = 'CASH_WORK' THEN kg_amount ELSE 0 END) as cash_kg,
          SUM(CASE WHEN work_type = 'CHECKROLL' THEN kg_amount ELSE 0 END) as checkroll_kg,
          SUM(CASE WHEN work_type = 'UNREGISTERED' THEN kg_amount ELSE 0 END) as unregistered_kg
        FROM work_entries
        WHERE labour_id = ? AND MONTH(date) = ? AND YEAR(date) = ?
      `, [lab.id, mNum, yNum]);

      const cashKg = Number((pluckingData as any)[0].cash_kg || 0);
      const checkrollKg = Number((pluckingData as any)[0].checkroll_kg || 0);
      const unregisteredKg = Number((pluckingData as any)[0].unregistered_kg || 0);

      // 3. Sum up Sundry incomes is this month
      const [sundryData] = await connection.query(`
        SELECT SUM(total_salary) as sundry_pay, SUM(etf_amount) as etf, SUM(epf_amount) as epf
        FROM sundry_work
        WHERE labour_id = ? AND MONTH(date) = ? AND YEAR(date) = ?
      `, [lab.id, mNum, yNum]);

      const sundryPay = Number((sundryData as any)[0].sundry_pay || 0);
      const sundryEtf = Number((sundryData as any)[0].etf || 0);
      const sundryEpf = Number((sundryData as any)[0].epf || 0);

      // Only process salary if there are active work records for the labour in this period
      if (cashKg > 0 || checkrollKg > 0 || unregisteredKg > 0 || sundryPay > 0) {
        
        // PLucking earnings calculations
        const cashEarnings = cashKg * cashWorkRate;
        const checkrollEarnings = checkrollKg * checkrollRate;
        const unregisteredEarnings = unregisteredKg * cashWorkRate; // unreg gets flat pluck rate
        
        const pluckGross = cashEarnings + checkrollEarnings + unregisteredEarnings;
        const totalGross = pluckGross + sundryPay;

        // Apply EPF / ETF (Estate Standards: 8% EPF, 3% ETF)
        // EPF/ETF typically applies to checkroll work and regular sundry work
        const epfRate = 0.08;
        const etfRate = 0.03;

        const epfAmount = (checkrollEarnings + sundryPay) * epfRate + sundryEpf;
        const etfAmount = (checkrollEarnings + sundryPay) * etfRate + sundryEtf;

        const netSalary = totalGross - epfAmount; // ETF is paid by employer and EPF is deducted from employee

        await connection.query(`
          INSERT INTO salaries (
            labour_id, month, year, checkroll_kg, cash_work_kg, other_amount,
            gross_salary, etf_amount, epf_amount, net_salary, apply_etf_epf, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW())
        `, [
          lab.id,
          mNum,
          yNum,
          checkrollKg,
          cashKg + unregisteredKg,
          sundryPay, // Map sundry earning to other_amount
          totalGross,
          etfAmount,
          epfAmount,
          netSalary
        ]);

        results.push({
          labour_id: lab.id,
          gross: totalGross,
          net: netSalary
        });
      }
    }

    await connection.commit();
    res.json({ success: true, count: results.length });
  } catch (err: any) {
    await connection.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    connection.release();
  }
});

// Analytics Dashboard Endpoint
app.get("/api/analytics", async (req, res) => {
  try {
    const db = getDbPool();
    
    // Total labours status
    const [laboursCount] = await db.query(`
      SELECT 
        SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN status = 'INACTIVE' THEN 1 ELSE 0 END) as inactive
      FROM labours
    `);

    // Today's total harvested leaf
    const [todayHarvest] = await db.query(`
      SELECT COALESCE(SUM(kg_amount), 0) as today_total
      FROM work_entries
      WHERE DATE(date) = CURDATE()
    `);

    // Total plucked leaf by work types (all time or current month)
    const [typeDistribution] = await db.query(`
      SELECT work_type, COALESCE(SUM(kg_amount), 0) as total_kg
      FROM work_entries
      GROUP BY work_type
    `);

    // Daily pluck rates trend (Last 10 collection days)
    const [dailyTrend] = await db.query(`
      SELECT date, COALESCE(SUM(kg_amount), 0) as total_kg
      FROM work_entries
      GROUP BY date
      ORDER BY date DESC
      LIMIT 12
    `);

    // Sundry work allocations by job code
    const [sundryJobs] = await db.query(`
      SELECT jc.code, jc.description, COUNT(*) as count, COALESCE(SUM(sw.total_salary), 0) as total_wages
      FROM sundry_work sw
      JOIN job_codes jc ON sw.job_code_id = jc.id
      GROUP BY jc.id
    `);

    // Weight variance list grouped by date & field (Checkroll pluck total vs Field total)
    const [varianceReport] = await db.query(`
      SELECT 
        date, 
        field_name,
        SUM(CASE WHEN work_type = 'CHECKROLL' THEN kg_amount ELSE 0 END) as checkroll_weight,
        MAX(field_weight) as field_weight,
        (SUM(CASE WHEN work_type = 'CHECKROLL' THEN kg_amount ELSE 0 END) - MAX(field_weight)) as variance
      FROM work_entries
      WHERE field_name IS NOT NULL AND field_name != ''
      GROUP BY date, field_name
      HAVING field_weight IS NOT NULL AND field_weight > 0
      ORDER BY date DESC, field_name ASC
      LIMIT 30
    `);

    res.json({
      labours: (laboursCount as any)[0] || { active: 0, inactive: 0 },
      todayTotalKg: Number((todayHarvest as any)[0].today_total || 0),
      typeDistribution,
      dailyTrend: (dailyTrend as any[]).reverse(),
      sundryJobs,
      varianceReport
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Setup dev server or static file router
async function startServer() {
  // Check and seed DB on start
  await seedDatabaseIfEmpty();

  if (process.env.NODE_ENV !== "production") {
    console.log("Starting server in DEVELOPMENT mode...");
    // Create Vite server in middleware mode
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    // Use vite's connect instance as middleware
    app.use(vite.middlewares);
  } else {
    console.log("Starting server in PRODUCTION mode...");
    const distPath = path.join(process.cwd(), 'dist');
    // Serve static client files
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  if (!process.env.VERCEL) {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Plugin & Sundry Web System running at http://localhost:${PORT}`);
    });
  }
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
