<script setup>
import { ref, computed, onMounted } from 'vue';

const API_URL = import.meta.env.VITE_API_URL;
const tareas = ref([]);
const nuevoTitulo = ref('');
const nuevaDescripcion = ref('');
const nuevaPrioridad = ref('Media');
const filtroEstado = ref('todas');
const busqueda = ref('');
const cargando = ref(false);
const health = ref({ status: 'Verificando...', dbLatencyMs: null });

const cargarHealth = async () => {
  try {
    const res = await fetch(`${API_URL}/health`);
    health.value = await res.json();
  } catch {
    health.value = { status: 'Offline', dbLatencyMs: null };
  }
};

const cargarTareas = async () => {
  cargando.value = true;
  try {
    const res = await fetch(`${API_URL}/api/tareas`);
    tareas.value = await res.json();
  } finally {
    cargando.value = false;
  }
};

const agregarTarea = async () => {
  if (!nuevoTitulo.value.trim()) return;
  await fetch(`${API_URL}/api/tareas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      titulo: nuevoTitulo.value,
      descripcion: nuevaDescripcion.value,
      prioridad: nuevaPrioridad.value
    })
  });
  nuevoTitulo.value = '';
  nuevaDescripcion.value = '';
  nuevaPrioridad.value = 'Media';
  await cargarTareas();
};

const cambiarEstado = async (tarea, nuevoEstado) => {
  await fetch(`${API_URL}/api/tareas/${tarea.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado: nuevoEstado })
  });
  await cargarTareas();
};

const eliminarTarea = async (id) => {
  await fetch(`${API_URL}/api/tareas/${id}`, { method: 'DELETE' });
  await cargarTareas();
};

const tareasFiltradas = computed(() => {
  return tareas.value.filter((t) => {
    const coincideEstado = filtroEstado.value === 'todas' || t.estado === filtroEstado.value;
    const coincideTexto =
      t.titulo.toLowerCase().includes(busqueda.value.toLowerCase()) ||
      (t.descripcion && t.descripcion.toLowerCase().includes(busqueda.value.toLowerCase()));
    return coincideEstado && coincideTexto;
  });
});

const estadisticas = computed(() => {
  const total = tareas.value.length;
  const completadas = tareas.value.filter((t) => t.estado === 'completada').length;
  const enProgreso = tareas.value.filter((t) => t.estado === 'en_progreso').length;
  const pendientes = tareas.value.filter((t) => t.estado === 'pendiente').length;
  const porcentaje = total === 0 ? 0 : Math.round((completadas / total) * 100);
  return { total, completadas, enProgreso, pendientes, porcentaje };
});

onMounted(() => {
  cargarHealth();
  cargarTareas();
});
</script>

<template>
  <div class="layout">
    <header class="topbar">
      <div class="brand">
        <div class="logo-dot"></div>
        <div>
          <h1>TaskFlow Cloud <span class="badge-version">v2.0 Prod</span></h1>
          <p class="subtitle">Arquitectura Distribuida: Vue 3 + Node/Express + PostgreSQL (Neon)</p>
        </div>
      </div>

      <div class="status-pill" :class="health.status === 'OK' ? 'online' : 'offline'">
        <span class="pulse"></span>
        <span>API: {{ health.status }}</span>
        <span v-if="health.dbLatencyMs !== null" class="latency">({{ health.dbLatencyMs }} ms DB)</span>
      </div>
    </header>

    <section class="kpi-grid">
      <div class="kpi-card">
        <span class="kpi-label">Total Tareas</span>
        <strong class="kpi-value">{{ estadisticas.total }}</strong>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Pendientes</span>
        <strong class="kpi-value text-amber">{{ estadisticas.pendientes }}</strong>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">En Progreso</span>
        <strong class="kpi-value text-blue">{{ estadisticas.enProgreso }}</strong>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Completadas ({{ estadisticas.porcentaje }}%)</span>
        <strong class="kpi-value text-green">{{ estadisticas.completadas }}</strong>
      </div>
    </section>

    <div class="main-grid">
      <aside class="panel form-panel">
        <h2>Nueva Tarea</h2>
        <form @submit.prevent="agregarTarea" class="task-form">
          <label>
            Título *
            <input v-model="nuevoTitulo" type="text" placeholder="Ej. Configurar SSL y CORS" required />
          </label>
          <label>
            Descripción técnica
            <textarea v-model="nuevaDescripcion" rows="3" placeholder="Detalles de implementación..."></textarea>
          </label>
          <label>
            Prioridad
            <select v-model="nuevaPrioridad">
              <option value="Alta">Alta</option>
              <option value="Media">Media</option>
              <option value="Baja">Baja</option>
            </select>
          </label>
          <button type="submit" class="btn-primary">+ Registrar en Base de Datos</button>
        </form>
      </aside>

      <section class="panel list-panel">
        <div class="toolbar">
          <div class="tabs">
            <button :class="{ active: filtroEstado === 'todas' }" @click="filtroEstado = 'todas'">Todas</button>
            <button :class="{ active: filtroEstado === 'pendiente' }" @click="filtroEstado = 'pendiente'">Pendientes</button>
            <button :class="{ active: filtroEstado === 'en_progreso' }" @click="filtroEstado = 'en_progreso'">En Progreso</button>
            <button :class="{ active: filtroEstado === 'completada' }" @click="filtroEstado = 'completada'">Completadas</button>
          </div>
          <input v-model="busqueda" type="search" placeholder="Buscar tarea..." class="search-input" />
        </div>

        <div v-if="cargando" class="empty-state">Sincronizando con PostgreSQL en la nube...</div>
        <div v-else-if="tareasFiltradas.length === 0" class="empty-state">
          No hay tareas que coincidan con el filtro actual.
        </div>

        <div v-else class="task-list">
          <article v-for="t in tareasFiltradas" :key="t.id" class="task-card" :class="t.estado">
            <div class="task-header">
              <span class="priority-tag" :class="(t.prioridad || 'Media').toLowerCase()">{{ t.prioridad || 'Media' }}</span>
              <span class="task-id">#{{ t.id }}</span>
            </div>
            <h3 :class="{ done: t.estado === 'completada' }">{{ t.titulo }}</h3>
            <p v-if="t.descripcion" class="task-desc">{{ t.descripcion }}</p>

            <div class="task-footer">
              <select :value="t.estado || 'pendiente'" @change="cambiarEstado(t, $event.target.value)" class="status-select">
                <option value="pendiente">Pendiente</option>
                <option value="en_progreso">En Progreso</option>
                <option value="completada">Completada</option>
              </select>
              <button @click="eliminarTarea(t.id)" class="btn-delete" title="Eliminar registro">Eliminar</button>
            </div>
          </article>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.layout { max-width: 1120px; margin: 0 auto; padding: 24px 20px 60px; }
.topbar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px; padding-bottom: 24px; border-bottom: 1px solid #1e293b; margin-bottom: 24px; }
.brand { display: flex; align-items: center; gap: 14px; }
.logo-dot { width: 14px; height: 14px; border-radius: 50%; background: #38bdf8; box-shadow: 0 0 12px #38bdf8; }
.brand h1 { font-size: 1.45rem; font-weight: 700; display: flex; align-items: center; gap: 10px; }
.badge-version { font-size: 0.72rem; background: #1e293b; color: #38bdf8; padding: 3px 8px; border-radius: 999px; border: 1px solid #334155; }
.subtitle { font-size: 0.85rem; color: #94a3b8; }

.status-pill { display: flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; font-size: 0.82rem; font-weight: 600; background: #1e293b; border: 1px solid #334155; }
.status-pill.online .pulse { width: 8px; height: 8px; border-radius: 50%; background: #22c55e; }
.status-pill.offline .pulse { width: 8px; height: 8px; border-radius: 50%; background: #ef4444; }
.latency { color: #94a3b8; font-weight: 400; }

.kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 24px; }
.kpi-card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 18px 20px; }
.kpi-label { font-size: 0.8rem; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.04em; }
.kpi-value { display: block; font-size: 1.9rem; margin-top: 4px; }
.text-amber { color: #fbbf24; }
.text-blue { color: #38bdf8; }
.text-green { color: #4ade80; }

.main-grid { display: grid; grid-template-columns: 340px 1fr; gap: 24px; align-items: start; }
@media (max-width: 860px) { .main-grid { grid-template-columns: 1fr; } }

.panel { background: #1e293b; border: 1px solid #334155; border-radius: 14px; padding: 22px; }
.panel h2 { font-size: 1.1rem; margin-bottom: 16px; }
.task-form { display: flex; flex-direction: column; gap: 14px; }
.task-form label { display: flex; flex-direction: column; gap: 6px; font-size: 0.85rem; color: #cbd5e1; }
input, textarea, select { background: #0f172a; border: 1px solid #334155; color: #f8fafc; padding: 10px 12px; border-radius: 8px; font-size: 0.9rem; font-family: inherit; }
input:focus, textarea:focus, select:focus { outline: none; border-color: #38bdf8; }
.btn-primary { background: #2563eb; color: #fff; border: none; padding: 11px; border-radius: 8px; font-weight: 600; cursor: pointer; transition: background 0.2s; }
.btn-primary:hover { background: #1d4ed8; }

.toolbar { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; margin-bottom: 18px; }
.tabs { display: flex; flex-wrap: wrap; gap: 6px; }
.tabs button { background: #0f172a; border: 1px solid #334155; color: #94a3b8; padding: 7px 12px; border-radius: 8px; font-size: 0.82rem; cursor: pointer; }
.tabs button.active { background: #38bdf8; color: #0f172a; font-weight: 600; border-color: #38bdf8; }
.search-input { min-width: 210px; }

.task-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
.task-card { background: #0f172a; border: 1px solid #334155; border-radius: 10px; padding: 16px; display: flex; flex-direction: column; gap: 10px; }
.task-header { display: flex; justify-content: space-between; align-items: center; }
.priority-tag { font-size: 0.72rem; font-weight: 700; padding: 2px 8px; border-radius: 6px; text-transform: uppercase; }
.priority-tag.alta { background: rgba(239, 68, 68, 0.18); color: #f87171; }
.priority-tag.media { background: rgba(251, 191, 36, 0.18); color: #fbbf24; }
.priority-tag.baja { background: rgba(56, 189, 248, 0.18); color: #38bdf8; }
.task-id { font-size: 0.75rem; color: #64748b; }
.task-card h3 { font-size: 1rem; font-weight: 600; }
.task-card h3.done { text-decoration: line-through; color: #64748b; }
.task-desc { font-size: 0.84rem; color: #94a3b8; flex: 1; }
.task-footer { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding-top: 10px; border-top: 1px solid #1e293b; }
.status-select { padding: 5px 8px; font-size: 0.8rem; }
.btn-delete { background: transparent; border: 1px solid #475569; color: #f87171; padding: 5px 10px; border-radius: 6px; font-size: 0.78rem; cursor: pointer; }
.btn-delete:hover { background: rgba(239, 68, 68, 0.15); border-color: #f87171; }
.empty-state { text-align: center; padding: 40px 20px; color: #94a3b8; font-size: 0.9rem; }
</style>