export function normalizarTelefono(value: string): string {
  const s = value.trim().replace(/[\s()-]/g, '');
  const digits = s.startsWith('+52') ? s.slice(3) : s;
  if (!/^[2-9]\d{9}$/.test(digits) || /^(\d)\1{9}$/.test(digits)) {
    throw new Error('Introduce un teléfono mexicano de 10 dígitos, opcionalmente con +52.');
  }
  // Se conserva el formato nacional para ser compatible con el login existente.
  return digits;
}
export function validarRegistro(d: {nombre:string; correo?:string; telefono:string; password:string}) {
  const nombre = d.nombre.trim().replace(/\s+/g,' ');
  const correo = (d.correo || '').trim().toLowerCase();
  if (nombre.length < 2 || nombre.length > 120 || !/^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]*$/u.test(nombre))
    throw new Error('Escribe un nombre válido de 2 a 120 caracteres.');
  if (correo && (correo.length > 180 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(correo)))
    throw new Error('Introduce un correo electrónico válido.');
  validarPassword(d.password);
  return {nombre,correo,telefono:normalizarTelefono(d.telefono),password:d.password};
}
export function validarPassword(password:string){
  if(password.length<8||password.length>128||new TextEncoder().encode(password).length>190||!/\p{L}/u.test(password)||!/\d/.test(password))throw new Error('Usa una contraseña de 8 a 128 caracteres, con letras y números (máximo 190 bytes).');
}
export function errorMensaje(err: unknown): string {
  if (err && typeof err === 'object' && 'status' in err) {
    const e = err as {status:number;error?:{error?:string}};
    if(e.status===0) return 'No hay comunicación con el servidor. Comprueba tu conexión e inténtalo de nuevo.';
    if(e.status===401) return 'Credenciales incorrectas, sesión expirada o acceso no autorizado.';
    if(e.status===403) return 'No tienes permiso para realizar esta operación.';
    if(e.status===429) return 'Demasiados intentos. Espera antes de solicitar otro código.';
    if(e.status===503 && typeof e.error?.error==='string' && /verificación/i.test(e.error.error)) return e.error.error;
    if(e.status>=500) return 'El servidor no pudo completar la operación. Intenta más tarde; si era un registro, verifica su estado antes de reenviarlo.';
    if(typeof e.error?.error==='string') return e.error.error;
    return 'No se pudo completar la operación (HTTP '+e.status+').';
  }
  return err instanceof Error ? err.message : 'No se pudo completar la operación.';
}
export function periodoReserva(fecha:string,hora:string,now=Date.now()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) throw new Error('Selecciona fecha y hora válidas.');
  const inicio = new Date(fecha+'T'+hora+':00-06:00');
  if(!Number.isFinite(inicio.getTime()) || inicio.getTime()<=now || new Date(inicio.getTime()-6*3600000).toISOString().slice(0,16)!==fecha+'T'+hora) throw new Error('Selecciona una fecha y hora futuras válidas (hora de Oaxaca).');
  return {inicio:inicio.toISOString(),fin:new Date(inicio.getTime()+2*3600000).toISOString()};
}
export const ROL_PERSONAL = ['administrador','mesero','cajero'];
export function destinoRol(rol:string) {return rol==='administrador'?'/admin/resumen':rol==='mesero'?'/personal/mesas':rol==='cajero'?'/personal/cobrar':'/perfil';}
