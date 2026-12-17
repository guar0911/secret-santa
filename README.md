# 🎅 Secret Santa en familia

Cada participante recibe por WhatsApp un link personal. La primera vez que lo abre, gira una ruleta navideña que revela a quién le regala; las siguientes veces ve el resultado directamente. El sorteo se calcula una sola vez y vive en un Google Sheet que solo maneja el organizador.

- `web/` — página estática (GitHub Pages).
- `apps-script/` — Apps Script ligado al Sheet: menú del organizador y Web App (API).
- `shared/sorteo.js` — algoritmo del sorteo (se copia a `apps-script/Sorteo.js` al subir).
- `tests/` — `npm test`.

## Probar la página

```bash
python3 -m http.server -d web 8080
# http://localhost:8080/?t=demo
```

`?t=demo` usa datos de ejemplo y no toca el Sheet.

## Puesta en marcha (organizador)

1. Instalar clasp e iniciar sesión con tu cuenta de Google:
   ```bash
   npm i -g @google/clasp
   clasp login
   ```
   Si es la primera vez, activa la API de Apps Script en <https://script.google.com/home/usersettings>.
2. Crear el Sheet con su script y subir el código (desde la raíz del repo):
   ```bash
   clasp create --type sheets --title "Secret Santa Familia" --rootDir apps-script
   git checkout -- apps-script/appsscript.json   # clasp lo reemplaza por uno genérico
   rm -f apps-script/Code.js                     # archivo de relleno que crea clasp
   npm run gas:push
   ```
   `.clasp.json` (con el id del script) queda en la raíz y está en `.gitignore`.
3. Abrir el Sheet (el link lo imprime `clasp create`), recargar y usar **🎅 Secret Santa → Configurar hoja**. La primera vez Google pide autorizar el script.
4. Publicar la Web App: en el editor de Apps Script (**Extensiones → Apps Script**) → **Implementar → Nueva implementación → Aplicación web**, ejecutar como *yo*, acceso *cualquier persona*. Copia la URL que termina en `/exec`.
5. Pegar esa URL en `web/js/config.mjs` (`API_URL`) y publicar (push a `main`).
6. Llenar **Participantes**:
   - `nombre` (obligatorio, sin repetir).
   - `telefono` con código de país (los números dominicanos de 10 dígitos reciben el `1` automáticamente).
   - `preasignado_a` (opcional): a quién le tiene que tocar.
   - `no_puede_tocarle` (opcional): nombres separados por coma, por ejemplo la pareja.
7. Revisar **Config**: `evento`, `fecha`, `presupuesto` y `mensaje` (admite `{nombre}` y `{link}`).
8. **🎅 Secret Santa → Generar sorteo** y enviar cada link desde la columna `whatsapp`.

Las columnas grises las llena el sistema: `token`, `le_toca`, `link` y `whatsapp` el script; `primera_vista` y `vistas` la página.

### Menú

| Opción | Qué hace |
|---|---|
| Configurar hoja | Crea pestañas y columnas que falten |
| Generar sorteo | Calcula todo el sorteo una sola vez |
| Rehacer sorteo | Sorteo nuevo con los mismos links; solo si nadie ha abierto el suyo |
| Ver mapa de regalos | Diagrama de quién le regala a quién (se abre solo al generar o rehacer) |
| Reiniciar vistas | Para pruebas: todos vuelven a ver la ruleta |

Si cambias el código del Apps Script, súbelo y actualiza la implementación (la URL `/exec` no cambia):

```bash
npm run gas:push
clasp create-version "descripción"
clasp update-deployment <deploymentId> -V <número de versión>   # ids: clasp list-deployments
```
