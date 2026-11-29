<script setup>
import { ref, onMounted } from 'vue';

const API_URL = import.meta.env.VITE_API_URL;
const tareas = ref([]);
const nuevoTitulo = ref('');

const cargarTareas = async () => {
  const res = await fetch(`${API_URL}/api/tareas`);
  tareas.value = await res.json();
};

const agregarTarea = async () => {
  if (!nuevoTitulo.value.trim()) return;
  await fetch(`${API_URL}/api/tareas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ titulo: nuevoTitulo.value })
  });
  nuevoTitulo.value = '';
  cargarTareas();
};

onMounted(cargarTareas);
</script>

<template>
  <main style="max-width: 500px; margin: 40px auto; font-family: sans-serif;">
    <h1>Gestor de Tareas en Producción</h1>
    <form @submit.prevent="agregarTarea" style="display: flex; gap: 8px; margin-bottom: 20px;">
      <input v-model="nuevoTitulo" placeholder="Nueva tarea..." style="flex: 1; padding: 8px;" />
      <button type="submit" style="padding: 8px 16px;">Agregar</button>
    </form>
    <ul>
      <li v-for="t in tareas" :key="t.id">{{ t.titulo }}</li>
    </ul>
  </main>
</template>