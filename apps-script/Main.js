/** Punto de entrada de la Web App: ?action=get|visto&t=<token> */
function doGet(e) {
  let respuesta;
  try {
    respuesta = manejarSolicitud((e && e.parameter) || {}, crearAdaptadorHoja());
  } catch (err) {
    console.error(err);
    respuesta = { ok: false, codigo: 'ERROR_SERVIDOR' };
  }
  return ContentService.createTextOutput(JSON.stringify(respuesta)).setMimeType(ContentService.MimeType.JSON);
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🎅 Secret Santa')
    .addItem('Configurar hoja', 'configurarHoja')
    .addSeparator()
    .addItem('Generar sorteo', 'generarSorteo')
    .addItem('Rehacer sorteo', 'rehacerSorteo')
    .addItem('Ver mapa de regalos', 'verMapa')
    .addSeparator()
    .addItem('Reiniciar vistas (pruebas)', 'reiniciarVistas')
    .addToUi();
}
