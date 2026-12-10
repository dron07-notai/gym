// haptics.js — toque háptico ligero.
// iPhone (Safari 18+): truco del <input type="checkbox" switch>, que vibra al cambiar.
//   Solo funciona dentro de un gesto real del usuario (pointerup/click). iOS 26.5+
//   puede bloquearlo; la app debe funcionar igual sin háptica.
// Android/otros: navigator.vibrate.

let label = null;

function ensureSwitch() {
  if (label || typeof document === 'undefined') return;
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.id = 'haptic-switch';
  input.tabIndex = -1;
  input.setAttribute('aria-hidden', 'true');
  label = document.createElement('label');
  label.htmlFor = 'haptic-switch';
  label.setAttribute('aria-hidden', 'true');
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;';
  box.append(input, label);
  document.body.append(box);
}

/**
 * kind: 'light' (pasos +/−, cambio de punto en la gráfica)
 *       'medium' (guardar, cambiar de ejercicio)
 *       'success' (rutina terminada)
 */
export function haptic(kind = 'light') {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && navigator.userActivation?.hasBeenActive !== false) {
      navigator.vibrate(kind === 'success' ? [12, 60, 12] : kind === 'medium' ? 14 : 8);
      return;
    }
    ensureSwitch();
    label?.click();
  } catch {
    /* sin háptica: no pasa nada */
  }
}
