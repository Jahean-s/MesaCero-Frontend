import { HttpErrorResponse } from '@angular/common/http';

/** Mensaje legible para mostrar al usuario a partir de un error de HttpClient (o de un Error normal). */
export function mensajeError(err: unknown, porDefecto = 'No se pudo completar la operación.'): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'No se pudo conectar con el servidor. Revisa que el backend esté encendido.';
    const msg = (err.error && typeof err.error === 'object') ? (err.error as { error?: string }).error : null;
    if (msg) return msg;
    if (err.status === 429) return 'Demasiados intentos. Espera unos minutos.';
    return porDefecto;
  }
  if (err instanceof Error && err.message) return err.message;
  return porDefecto;
}
