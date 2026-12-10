import { serializeBackup, parseBackup } from './store.js';
import { alertDialog, toast } from './ui.js';
import { haptic } from './haptics.js';

/** Exporta los datos mediante compartir o descarga. */
export async function exportBackup(app) {
  const text = serializeBackup(app.state);
  const name = `gym-copia-${app.today()}.json`;
  const file = new File([text], name, { type: 'application/json' });
  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    toast('Copia descargada');
  }
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Copia de Gym' });
      toast('Copia exportada');
    } catch (err) {
      if (err.name !== 'AbortError') download();
    }
  } else {
    download();
  }
}

/** Abre un archivo y confirma antes de sustituir los datos. */
export function importBackup(app) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.hidden = true;
  document.body.append(input);
  input.addEventListener('change', async () => {
    const file = input.files[0];
    input.remove();
    if (!file) return;
    let next;
    try {
      const text = await file.text();
      next = parseBackup(text);
    } catch (err) {
      await alertDialog({ title: 'No se pudo importar', message: err.message, actions: [{ text: 'Aceptar', style: 'default' }] });
      return;
    }
    const i = await alertDialog({ title: '¿Sustituir tus datos?', message: `La copia tiene ${next.exercises.length} ejercicios y ${next.logs.length} registros. Tus datos actuales se reemplazarán.`, actions: [{ text: 'Cancelar', style: 'cancel' }, { text: 'Importar', style: 'destructive' }] });
    if (i !== 1) return;
    app.state = next;
    app.commit();
    haptic('success');
    toast('Datos importados');
    app.nav.popToRoot();
  });
  input.addEventListener('cancel', () => input.remove());
  input.click();
}
