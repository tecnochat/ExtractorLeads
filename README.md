# 🚀 AppLinkedin - Comandos

Para ejecutar el proyecto necesitas **dos terminales** abiertas:

## 1. Servidor (Backend)
Este procesa los datos, el scraping y la base de datos.

*   **Ruta:** `e:\TRIUNFOX\AppLinkedin`
*   **Comando:** `npm run app`
*   **URL API:** `http://localhost:3000`

## 2. Dashboard (Frontend)
Esta es la interfaz visual donde ves la tabla y los gráficos.

*   **Ruta:** `e:\TRIUNFOX\AppLinkedin\dashboard`
*   **Comando:** `npm run dev`
*   **URL Visual:** `http://localhost:5173`

---

## 🛠️ Utilidades Extra

### Limpieza (Borrar datos)
Si quieres borrar todos los leads y el historial para empezar de cero:
`node scripts/clean_data.js`

### Auditor manual (CLI)
Si quieres auditar perfiles específicos por consola sin usar la web:
`node src/scorer.js 1,2,3` (donde 1,2,3 son IDs)
