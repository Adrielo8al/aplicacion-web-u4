require('dotenv').config();
const express = require('express');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 3000;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

app.use(compression());
app.use(morgan('combined'));
app.use(express.json());
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  credentials: true
}));

app.get('/health', async (req, res) => {
  try {
    const start = Date.now();
    await pool.query('SELECT 1');
    const dbLatency = Date.now() - start;
    res.status(200).json({
      status: 'OK',
      db: 'Connected',
      dbLatencyMs: dbLatency,
      environment: process.env.NODE_ENV || 'development',
      uptime: Math.floor(process.uptime())
    });
  } catch (error) {
    res.status(503).json({ status: 'ERROR', db: 'Disconnected', error: error.message });
  }
});

app.get('/api/tareas', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM tareas ORDER BY id DESC');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/tareas', async (req, res) => {
  try {
    const { titulo, descripcion = '', prioridad = 'Media' } = req.body;
    if (!titulo || !titulo.trim()) {
      return res.status(400).json({ error: 'El título es obligatorio' });
    }
    const result = await pool.query(
      'INSERT INTO tareas (titulo, descripcion, prioridad, estado) VALUES ($1, $2, $3, $4) RETURNING *',
      [titulo.trim(), descripcion.trim(), prioridad, 'pendiente']
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/tareas/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { estado, prioridad } = req.body;
    const result = await pool.query(
      'UPDATE tareas SET estado = COALESCE($1, estado), prioridad = COALESCE($2, prioridad) WHERE id = $3 RETURNING *',
      [estado, prioridad, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Tarea no encontrada' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/tareas/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM tareas WHERE id = $1', [id]);
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor activo en puerto ${PORT}`);
});