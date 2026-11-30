import { HttpErrorResponse } from '@angular/common/http';

export interface EstadoHttpVisual {
  codigo: number;
  tipo: 'exito' | 'advertencia' | 'error';
  etiqueta: string;
  titulo: string;
  mensaje: string;
  rutaAccion?: string;
  textoAccion?: string;
}

export function crearExitoHttp(
  codigo: 200 | 201 | 204,
  mensaje: string,
  titulo = codigo === 201 ? 'Registro creado correctamente' : 'Operación exitosa'
): EstadoHttpVisual {
  return {
    codigo,
    tipo: 'exito',
    etiqueta: `HTTP ${codigo} · ÉXITO`,
    titulo,
    mensaje
  };
}

function extraerMensajeBackend(err: HttpErrorResponse): string | null {
  const payload = err.error;
  if (!payload) return null;
  if (typeof payload === 'string') {
    const limpio = payload.trim();
    if (!limpio || limpio.startsWith('<') || limpio.startsWith('{')) {
      try {
        const parsed = JSON.parse(limpio) as { error?: string; mensaje?: string };
        return parsed.error || parsed.mensaje || null;
      } catch {
        return null;
      }
    }
    return limpio.length <= 220 ? limpio : null;
  }
  if (typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (typeof obj['error'] === 'string' && obj['error'].trim()) return obj['error'].trim();
    if (typeof obj['mensaje'] === 'string' && obj['mensaje'].trim()) return obj['mensaje'].trim();
    if (typeof obj['message'] === 'string' && obj['message'].trim()) return obj['message'].trim();
  }
  return null;
}

export function mapearErrorHttp(err: unknown, respaldo?: string): EstadoHttpVisual {
  if (!(err instanceof HttpErrorResponse)) {
    const texto = err instanceof Error && err.message ? err.message : (respaldo || 'Ocurrió un problema inesperado al procesar la operación.');
    return {
      codigo: 400,
      tipo: 'advertencia',
      etiqueta: 'VALIDACIÓN LOCAL',
      titulo: 'Verifica los datos ingresados',
      mensaje: texto
    };
  }

  const msgBackend = extraerMensajeBackend(err);
  const status = err.status;

  if (status === 0) {
    return {
      codigo: 0,
      tipo: 'error',
      etiqueta: 'RED / CORS · SIN RESPUESTA',
      titulo: 'No fue posible conectar con el servidor en Render',
      mensaje: respaldo || 'Revisa tu conexión a internet o verifica que el origen actual esté incluido en CORS_ORIGINS en Render.'
    };
  }

  if (status === 400 || status === 413 || status === 415 || status === 422) {
    return {
      codigo: status,
      tipo: 'advertencia',
      etiqueta: `HTTP ${status} · SOLICITUD INCORRECTA`,
      titulo: 'Datos inválidos o incompletos',
      mensaje: msgBackend || respaldo || 'El servidor rechazó la petición porque faltan campos obligatorios o el formato no es válido.'
    };
  }

  if (status === 401) {
    return {
      codigo: 401,
      tipo: 'error',
      etiqueta: 'HTTP 401 · NO AUTORIZADO',
      titulo: 'Autenticación requerida o inválida',
      mensaje: msgBackend || respaldo || 'Tus credenciales son incorrectas o necesitas iniciar sesión con una cuenta autorizada.',
      rutaAccion: '/personal/acceso',
      textoAccion: 'Autenticarse como personal'
    };
  }

  if (status === 403) {
    return {
      codigo: 403,
      tipo: 'error',
      etiqueta: 'HTTP 403 · ACCESO DENEGADO',
      titulo: 'No cuentas con permisos para esta sección',
      mensaje: msgBackend || respaldo || 'Tu cuenta actual no tiene autorización para realizar esta operación.',
      rutaAccion: '/acceso',
      textoAccion: 'Cambiar de cuenta'
    };
  }

  if (status === 404) {
    return {
      codigo: 404,
      tipo: 'advertencia',
      etiqueta: 'HTTP 404 · NO ENCONTRADO',
      titulo: 'No encontramos el recurso solicitado',
      mensaje: msgBackend || respaldo || 'El elemento consultado ya no existe o la dirección solicitada no está disponible.',
      rutaAccion: '/error/404',
      textoAccion: 'Ir a vista 404'
    };
  }

  if (status === 409) {
    return {
      codigo: 409,
      tipo: 'advertencia',
      etiqueta: 'HTTP 409 · CONFLICTO',
      titulo: 'Conflicto con información registrada',
      mensaje: msgBackend || respaldo || 'Ya existe un registro con esos datos o la mesa seleccionada ya tiene una reservación en ese horario.'
    };
  }

  return {
    codigo: status || 500,
    tipo: 'error',
    etiqueta: `HTTP ${status || 500} · ERROR DEL SERVIDOR`,
    titulo: 'Inconveniente en el servidor',
    mensaje: msgBackend || respaldo || 'El backend en Render presentó un error interno o se está reactivando. Intenta nuevamente en unos segundos.'
  };
}
