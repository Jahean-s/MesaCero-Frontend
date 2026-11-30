import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { Comanda, EstadoMesa, Mesa, Producto, Reserva, ItemComanda, UsuarioSesion } from '../models/restaurant.models';
import { CryptoService } from './crypto.service';
import { API_BASE_URL as API } from '../config/api.config';
import { errorMensaje, periodoReserva, ROL_PERSONAL, validarRegistro, normalizarTelefono, validarPassword } from './validation';

interface AuthResponse {token:string;usuario:UsuarioSesion;}
export interface Cuenta {pedido_id:number;mesa_id:number;mesa_numero:number;estado:string;total:number;saldo:number;pagado:number;creado_en:string;}
export interface Detalle {pedido_id:number;producto_id:number;producto_nombre:string;cantidad:number;}
export interface Turno {id:number;cajero_id:number;estado:string;apertura_efectivo:number;cierre_declarado:number|null;}
export interface Corte {turno_id:number;cajero_id:number;estado:string;efectivo_esperado:number;diferencia:number|null;}
export interface ProductoAdmin {id:number;nombre:string;categoria_id:number;precio:number;disponible:boolean;activo:boolean;}
export interface ReservaAdmin {id:number;numero_mesa:number;nombre_contacto:string;personas:number;inicio:string;estado:string;}
export interface Resumen {mesas_totales:number;mesas_libres:number;mesas_ocupadas:number;mesas_reservadas:number;productos_publicados:number;reservas_activas:number;pedidos_registrados:number;ventas_confirmadas:number;}
export interface Venta {fecha:string;numero_pagos:number;pedidos_cobrados:number;ingresos_confirmados:number;}
export interface VentaHora {fecha:string;hora:number;ingresos_confirmados:number;}
@Injectable({providedIn:'root'})
export class RestauranteService {
  private http=inject(HttpClient);
  private crypto=inject(CryptoService);
  readonly apiDisponible=signal(false);
  readonly cargando=signal(true);
  readonly error=signal('');
  readonly notificacion=signal('');
  readonly disponibilidad=signal<Mesa[]>([]);
  readonly pedidosCliente=signal<Cuenta[]>([]);
  readonly token=signal<string|null>(this.leerStorage('mesacero_token'));
  readonly usuarioActual=signal<UsuarioSesion|null>(null);
  readonly mesas=signal<Mesa[]>([]);
  readonly productos=signal<Producto[]>([]);
  readonly carrito=signal<ItemComanda[]>([]);
  readonly comandas=signal<Comanda[]>([]);
  readonly reservas=signal<Reserva[]>([]);
  readonly cuentas=signal<Cuenta[]>([]);
  readonly detalles=signal<Detalle[]>([]);
  readonly turnos=signal<Turno[]>([]);
  readonly cortes=signal<Corte[]>([]);
  readonly reservaPendiente=signal({fecha:'',hora:'20:30',personas:2,zona:'Salón interior / Terraza',nombreContacto:'',telefonoContacto:''});
  readonly mesaElegida=signal<number|null>(null);
  readonly totalCarrito=computed(()=>this.carrito().reduce((t,i)=>t+(this.productos().find(p=>p.id===i.productoId)?.precio||0)*i.cantidad,0));
  readonly cantidadCarrito=computed(()=>this.carrito().reduce((t,i)=>t+i.cantidad,0));
  private sessionCheck:Promise<UsuarioSesion|null>|null=null;
  private catalogVersion=0;
  constructor(){void this.cargarTodo();void this.verificarSesion();}
  private leerStorage(key:string){try{return sessionStorage.getItem(key);}catch{return null;}}
  private headers(){const t=this.token();return t?new HttpHeaders({Authorization:'Bearer '+t}):new HttpHeaders();}
  private get<T>(path:string,auth=false){return firstValueFrom(this.http.get<T>(API+path,{headers:auth?this.headers():undefined}).pipe(timeout(30000)));}
  private post<T>(path:string,body:unknown,auth=false){return firstValueFrom(this.http.post<T>(API+path,body,{headers:auth?this.headers():undefined}).pipe(timeout(30000)));}
  private put<T>(path:string,body:unknown){return firstValueFrom(this.http.put<T>(API+path,body,{headers:this.headers()}).pipe(timeout(30000)));}
  async cargarTodo(){
    const version=++this.catalogVersion;this.cargando.set(true);this.error.set('');
    try{const [p,m]=await Promise.all([this.get<Producto[]>('/catalogo'),this.get<Mesa[]>('/estado-mesas')]);if(!Array.isArray(p)||!Array.isArray(m))throw new Error('Respuesta de catálogo o mesas inválida.');if(version!==this.catalogVersion)return;this.productos.set(p);this.mesas.set(m);this.apiDisponible.set(true);}
    catch(e){if(version===this.catalogVersion){this.apiDisponible.set(false);this.error.set(errorMensaje(e));}}finally{if(version===this.catalogVersion)this.cargando.set(false);}
  }
  private guardarSesion(res:AuthResponse){if(this.usuarioActual()?.id!==res.usuario.id){this.carrito.set([]);this.mesaElegida.set(null);this.reservaPendiente.set({fecha:'',hora:'20:30',personas:2,zona:'Salón interior / Terraza',nombreContacto:'',telefonoContacto:''});}this.token.set(res.token);this.usuarioActual.set(res.usuario);sessionStorage.setItem('mesacero_token',res.token);sessionStorage.setItem('mesacero_usuario',JSON.stringify(res.usuario));this.reservas.set([]);this.pedidosCliente.set([]);this.disponibilidad.set([]);this.comandas.set([]);this.cuentas.set([]);this.detalles.set([]);this.turnos.set([]);this.cortes.set([]);}
  verificarSesion():Promise<UsuarioSesion|null>{
    if(this.sessionCheck)return this.sessionCheck;
    const token=this.token();if(!token)return Promise.resolve(null);
    this.sessionCheck=(async()=>{try{
      const u=await this.get<UsuarioSesion>('/auth/me',true);
      if(this.token()!==token)return null;
      let previo:UsuarioSesion|null=null;try{previo=JSON.parse(this.leerStorage('mesacero_usuario')||'null');}catch{}
      const verificado={...(previo?.id===u.id?previo:{}),...u};
      this.usuarioActual.set(verificado);return verificado;
    }catch(e){if(this.token()===token){this.usuarioActual.set(null);if((e as {status?:number})?.status===401)this.cerrarSesion();}return null;}finally{this.sessionCheck=null;}})();
    return this.sessionCheck;
  }
  async login(identificador:string,password:string,personal=false){
    identificador=identificador.trim();if(!identificador||!password)throw new Error('Indica correo o teléfono y contraseña.');
    if(password.length>128||new TextEncoder().encode(password).length>190)throw new Error('Contraseña demasiado larga.');
    const encryptedPassword=await this.crypto.encryptPassword(password);
    let res:AuthResponse;
    let normalizado=identificador;
    if(!identificador.includes('@'))normalizado=normalizarTelefono(identificador);else if(identificador.length>180||!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(identificador))throw new Error('Introduce un correo electrónico válido.');
    try{res=await this.post<AuthResponse>('/auth/login',{identificador:normalizado,encryptedPassword});}
    catch(e){if(normalizado!==identificador&&(e as {status?:number})?.status===401)res=await this.post<AuthResponse>('/auth/login',{identificador,encryptedPassword});else throw e;}
    if(!res.token||!res.usuario)throw new Error('Respuesta de autenticación inválida.');
    if(personal&&!ROL_PERSONAL.includes(res.usuario.rol))throw new Error('Esta cuenta no pertenece al personal.');
    this.guardarSesion(res);return res.usuario;
  }
  async enviarCodigo(destino:string,proposito:'registro'|'recuperacion'='registro'){const r=await this.post<{solicitud:string}>('/verificacion/enviar',{canal:'sms',destino:normalizarTelefono(destino),proposito});if(!r.solicitud)throw new Error('No se recibió una solicitud válida.');return r.solicitud;}
  async verificarCodigo(solicitud:string,codigo:string){if(!solicitud||!/^\d{6}$/.test(codigo))throw new Error('Introduce el código de seis dígitos recibido por SMS.');const r=await this.post<{verificado:boolean}>('/verificacion/comprobar',{solicitud,codigo});if(r.verificado!==true)throw new Error('No se pudo verificar el código.');}
  async recuperar(telefono:string,solicitud:string,password:string){validarPassword(password);const encryptedPassword=await this.crypto.encryptPassword(password);await this.post('/verificacion/recuperar',{telefono:normalizarTelefono(telefono),solicitud,encryptedPassword});this.cerrarSesion();}
  async registrar(datos:{nombre:string;correo?:string;telefono:string;password:string;smsSolicitud:string}){
    const d=validarRegistro(datos);const encryptedPassword=await this.crypto.encryptPassword(d.password);
    const res=await this.post<AuthResponse>('/auth/register',{nombre:d.nombre,correo:d.correo,telefono:d.telefono,encryptedPassword,smsSolicitud:datos.smsSolicitud});
    if(!res.token||res.usuario?.rol!=='cliente')throw new Error('Respuesta de registro inválida.');
    this.guardarSesion(res);return res.usuario;
  }
  cerrarSesion(){this.token.set(null);this.usuarioActual.set(null);this.carrito.set([]);this.reservas.set([]);this.pedidosCliente.set([]);this.disponibilidad.set([]);this.comandas.set([]);this.cuentas.set([]);this.detalles.set([]);this.turnos.set([]);this.cortes.set([]);this.mesaElegida.set(null);this.reservaPendiente.set({fecha:'',hora:'20:30',personas:2,zona:'Salón interior / Terraza',nombreContacto:'',telefonoContacto:''});sessionStorage.removeItem('mesacero_token');sessionStorage.removeItem('mesacero_usuario');}
  cantidad(id:number){return this.carrito().find(i=>i.productoId===id)?.cantidad||0;}
  cambiarCantidad(id:number,delta:number){if(!this.productos().find(p=>p.id===id)?.disponible&&delta>0)return;this.carrito.update(items=>{const n=Math.min(99,Math.max(0,this.cantidad(id)+delta));return [...items.filter(i=>i.productoId!==id),...(n?[{productoId:id,cantidad:n}]:[])];});}
  private exigirRol(...roles:string[]){if(!this.token()||!roles.includes(this.usuarioActual()?.rol||''))throw new Error('No tienes permiso para realizar esta operación.');}
  async reporte<T>(vista:string){this.exigirRol(...(['vw_cuenta_pedidos','vw_pedidos_detalle'].includes(vista)?ROL_PERSONAL:vista==='vw_cortes_caja'?['administrador','cajero']:['administrador']));return this.get<T[]>('/admin/reportes?vista='+encodeURIComponent(vista),true);}
  async listaAdmin<T>(recurso:string){this.exigirRol(...(recurso==='turnos-caja'?['administrador','cajero']:['administrador']));const out:T[]=[];for(let offset=0;offset<10000;offset+=100){const r=await this.get<{datos:T[]}>('/admin/'+recurso+'?limit=100&offset='+offset,true);out.push(...r.datos);if(r.datos.length<100)return out;}throw new Error('La consulta requiere paginación adicional.');}
  async cargarComandas(){this.exigirRol(...ROL_PERSONAL);const token=this.token();const [cuentas,detalles]=await Promise.all([this.reporte<Cuenta>('vw_cuenta_pedidos'),this.reporte<Detalle>('vw_pedidos_detalle')]);if(this.token()!==token)return;this.cuentas.set(cuentas);this.detalles.set(detalles);this.comandas.set(cuentas.map(c=>({id:c.pedido_id,mesaId:c.mesa_id,total:c.total,saldo:c.saldo,fecha:c.creado_en,estado:c.estado,items:detalles.filter(d=>d.pedido_id===c.pedido_id).map(d=>({productoId:d.producto_id,cantidad:d.cantidad}))}))); }
  async crearComanda(mesaId:number,items:ItemComanda[]):Promise<Comanda>{this.exigirRol('administrador','mesero');if(!this.apiDisponible()||!this.mesas().some(m=>m.id===mesaId&&!m.fueraServicio)||!items.length||items.length>50||items.some(i=>!Number.isInteger(i.cantidad)||i.cantidad<1||i.cantidad>99||!this.productos().some(p=>p.id===i.productoId&&p.disponible)))throw new Error('Revisa mesa, productos y cantidades.');const c=await this.post<Cuenta>('/admin/comandas',{mesaId,items},true);if(!Number.isInteger(c.pedido_id)||c.pedido_id<=0)throw new Error('El servidor no devolvió un folio válido. Verifica antes de reenviar.');const o={id:c.pedido_id,mesaId,total:c.total,fecha:c.creado_en,estado:c.estado,items,saldo:c.saldo};this.comandas.update(v=>[o,...v.filter(x=>x.id!==o.id)]);void this.cargarTodo();return o;}
  async confirmarPedido(){this.exigirRol('cliente');const mesaId=this.mesaElegida(),items=this.carrito();if(!mesaId||!items.length)throw new Error('Selecciona mesa y productos.');const p=await this.post<Cuenta>('/cliente/pedidos',{mesaId,items},true);if(!p.pedido_id)throw new Error('No se recibió un folio válido. Consulta antes de repetir.');this.carrito.set([]);return p;}
  async cambiarEstadoMesa(id:number,estado:EstadoMesa){this.exigirRol('administrador');throw new Error('La ocupación se calcula con pedidos y reservas. Usa la opción de habilitar o retirar del servicio.');}
  async habilitarMesa(id:number,activa:boolean){this.exigirRol('administrador');await this.put('/admin/mesas/'+id,{estado_manual:activa?'activa':'fuera_servicio'});await this.cargarTodo();}
  async actualizarProducto(id:number,precio:number,disponible:boolean){this.exigirRol('administrador');if(!Number.isFinite(precio)||precio<0||precio>9999999999.99||Math.abs(precio*100-Math.round(precio*100))>0.00001)throw new Error('Introduce un precio válido con hasta dos decimales.');await this.put('/admin/productos/'+id,{precio,disponible});await this.cargarTodo();}
  async estadoReserva(id:number,estado:string){this.exigirRol('administrador');if(!['confirmada','cancelada','cumplida','no_asistio'].includes(estado))throw new Error('Estado no permitido.');await this.put('/admin/reservas/'+id,{estado});}
  async estadoPedido(id:number,estado:string){this.exigirRol('administrador','mesero');const c=this.cuentas().find(x=>x.pedido_id===id);const sig:Record<string,string>={pendiente:'en_preparacion',en_preparacion:'listo',listo:'entregado',entregado:'completado'};if(!c||sig[c.estado]!==estado||(estado==='completado'&&c.saldo>0))throw new Error('Transición inválida o saldo pendiente.');await this.put('/admin/pedidos/'+id,{estado});await this.cargarComandas().catch(e=>{this.cuentas.set([]);this.error.set('Estado registrado; no fue posible actualizar la consulta. '+errorMensaje(e));});void this.cargarTodo();}
  async cargarCaja(){this.exigirRol('administrador','cajero');const token=this.token();const [turnos,cortes]=await Promise.all([this.listaAdmin<Turno>('turnos-caja'),this.reporte<Corte>('vw_cortes_caja'),this.cargarComandas()]);if(this.token()!==token)return;this.turnos.set(turnos.filter(t=>t.cajero_id===this.usuarioActual()?.id));this.cortes.set(cortes.filter(c=>c.cajero_id===this.usuarioActual()?.id));}
  async abrirCaja(monto:number){this.exigirRol('administrador','cajero');this.validarMonto(monto);if(this.turnos().some(t=>t.cajero_id===this.usuarioActual()?.id&&t.estado==='abierto'))throw new Error('Ya tienes un turno abierto.');await this.post('/admin/turnos-caja',{cajero_id:this.usuarioActual()!.id,apertura_efectivo:monto},true);await this.cargarCaja().catch(e=>{this.turnos.set([]);this.cuentas.set([]);this.error.set('Operación registrada; no fue posible actualizar la consulta. '+errorMensaje(e));});}
  async cerrarCaja(turnoId:number,monto:number){this.exigirRol('administrador','cajero');this.validarMonto(monto);if(!this.turnos().some(t=>t.id===turnoId&&t.cajero_id===this.usuarioActual()?.id&&t.estado==='abierto'))throw new Error('No hay turno propio abierto.');await this.put('/admin/turnos-caja/'+turnoId,{estado:'cerrado',cerrado_en:new Date().toISOString(),cierre_declarado:monto});await this.cargarCaja().catch(e=>{this.turnos.set([]);this.cuentas.set([]);this.error.set('Operación registrada; no fue posible actualizar la consulta. '+errorMensaje(e));});}
  private validarMonto(monto:number){if(!Number.isFinite(monto)||monto<0||monto>9999999999.99||Math.abs(monto*100-Math.round(monto*100))>0.00001)throw new Error('Importe inválido.');}
  async cobrarPedido(id:number,metodo:string){this.exigirRol('administrador','cajero');const c=this.cuentas().find(x=>x.pedido_id===id);if(!c||c.saldo<=0||c.estado==='cancelado'||!['efectivo','tarjeta','transferencia'].includes(metodo))throw new Error('Pedido o método inválido.');const turno=this.turnos().find(t=>t.cajero_id===this.usuarioActual()?.id&&t.estado==='abierto');if(metodo==='efectivo'&&!turno)throw new Error('Abre tu turno de caja antes de recibir efectivo.');await this.post('/admin/pagos',{pedidoId:id,monto:c.saldo,metodo,turnoCajaId:turno?.id??null},true);await this.cargarCaja().catch(e=>{this.turnos.set([]);this.cuentas.set([]);this.error.set('Operación registrada; no fue posible actualizar la consulta. '+errorMensaje(e));});}
  async consultarDisponibilidad(){const d=this.reservaPendiente(),p=periodoReserva(d.fecha,d.hora);if(!Number.isInteger(d.personas)||d.personas<1||d.personas>12)throw new Error('Selecciona entre 1 y 12 personas.');this.disponibilidad.set([]);const m=await this.get<(Mesa&{fuera_servicio?:boolean})[]>('/disponibilidad?'+new URLSearchParams({inicio:p.inicio,fin:p.fin,personas:String(d.personas)}).toString());if(!Array.isArray(m))throw new Error('Respuesta de disponibilidad inválida.');this.disponibilidad.set(m.map(x=>({...x,fueraServicio:x.fuera_servicio??x.fueraServicio}))); }
  async cargarHistorial(){this.exigirRol('cliente');const token=this.token();const [reservas,pedidos]=await Promise.all([this.get<(ReservaAdmin&{mesa_id:number;zona:string})[]>('/cliente/reservas',true),this.get<Cuenta[]>('/cliente/pedidos',true)]);if(this.token()!==token)return;this.reservas.set(reservas.map(r=>{const local=new Date(new Date(r.inicio).getTime()-6*3600000).toISOString();return{id:r.id,mesaId:r.mesa_id,fecha:local.slice(0,10),hora:local.slice(11,16),personas:r.personas,zona:r.zona,estado:r.estado};}));this.pedidosCliente.set(pedidos);}
  mesasElegibles(){const d=this.reservaPendiente();const zona=d.zona.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();return this.disponibilidad().filter(m=>!m.fueraServicio&&m.capacidad>=d.personas&&(zona.includes('/')||m.zona?.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()===zona));}
  async guardarReserva(){const d=this.reservaPendiente(),mesa=this.mesaElegida();if(!this.apiDisponible()||!mesa||!this.mesasElegibles().some(m=>m.id===mesa))throw new Error('Selecciona una mesa habilitada y con capacidad suficiente.');const periodo=periodoReserva(d.fecha,d.hora);const nombre=d.nombreContacto.trim();if(nombre.length<2||nombre.length>120||!/^\p{L}[\p{L}\p{M}\s.'’-]*$/u.test(nombre))throw new Error('Indica un nombre de contacto válido.');const telefono=normalizarTelefono(d.telefonoContacto);const r=await this.post<{id:number;estado:string}>('/reservas',{mesaId:mesa,personas:d.personas,nombreContacto:nombre,telefonoContacto:telefono,...periodo},!!this.token());if(!Number.isInteger(r.id)||r.id<=0)throw new Error('No se recibió un folio válido. Consulta al restaurante antes de reenviar.');const recibo={id:r.id,estado:r.estado,mesaId:mesa,fecha:d.fecha,hora:d.hora,personas:d.personas,zona:d.zona};this.reservas.update(v=>[recibo,...v]);this.mesaElegida.set(null);void this.cargarTodo();return recibo;}
}
