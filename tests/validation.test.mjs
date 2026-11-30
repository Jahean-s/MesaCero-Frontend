import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizarTelefono, validarRegistro, periodoReserva, destinoRol, errorMensaje, validarPassword } from '../src/app/services/validation.ts';
test('Teléfono: formato nacional, +52, guiones; rechaza letras y números incompletos',()=>{
 assert.equal(normalizarTelefono('+52 951-123-4567'),'9511234567');
 assert.equal(normalizarTelefono('9511234567'),'9511234567');
 for (const t of ['123','0000000000','9999999999','+1 9511234567','95123abc67','95112345678']) assert.throws(()=>normalizarTelefono(t));
});
const d={nombre:' Ana María ',correo:' ANA@EXAMPLE.TEST ',telefono:'+52 951 123 4567',password:'Demo2026Test'};
test('Registro normaliza datos y rechaza nombre, correo y clave inválidos',()=>{
 assert.deepEqual(validarRegistro(d),{nombre:'Ana María',correo:'ana@example.test',telefono:'9511234567',password:d.password});
 for(const bad of [{nombre:'123'},{correo:'correo'},{password:'short'},{password:'abcdefgh'},{password:'12345678'},{password:'a1'+'😃'.repeat(50)}])assert.throws(()=>validarRegistro({...d,...bad}));
});
test('Reserva cruza medianoche y rechaza fechas pasadas o inexistentes',()=>{
 assert.deepEqual(periodoReserva('2027-01-01','23:30',0),{inicio:'2027-01-02T05:30:00.000Z',fin:'2027-01-02T07:30:00.000Z'});
 assert.throws(()=>periodoReserva('2027-02-30','20:00',0));
 assert.throws(()=>periodoReserva('2020-01-01','20:00',Date.now()));
 assert.throws(()=>periodoReserva('2027-01-01','25:00',0));
});
test('Roles tienen rutas diferentes; errores no se transforman en éxito',()=>{
 assert.equal(destinoRol('cliente'),'/perfil');assert.equal(destinoRol('mesero'),'/personal/mesas');assert.equal(destinoRol('cajero'),'/personal/cobrar');assert.equal(destinoRol('administrador'),'/admin/resumen');
 assert.match(errorMensaje({status:403}),/permiso/);
 assert.equal(errorMensaje({status:409,error:{error:'Mesa ocupada'}}),'Mesa ocupada');
});

test('Registro por SMS: el correo es opcional, pero si se captura debe ser válido',()=>{
 assert.equal(validarRegistro({...d,correo:''}).correo,'');
 assert.throws(()=>validarRegistro({...d,correo:'no-es-correo'}));
 assert.throws(()=>validarRegistro({...d,correo:'a'.repeat(181)+'@example.com'}));
});
test('Recuperación: misma política de contraseña que el registro y mensajes de límite',()=>{
 assert.doesNotThrow(()=>validarPassword('NuevaClave2026'));
 for(const p of ['abcdef12'.slice(0,7),'abcdefgh','12345678','a1'+'😃'.repeat(50)])assert.throws(()=>validarPassword(p));
 assert.match(errorMensaje({status:429}),/intentos/);
});
