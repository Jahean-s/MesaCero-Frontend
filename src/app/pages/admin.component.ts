import { AlertaComponent } from '../components/alerta.component';
import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { RestauranteService, ProductoAdmin, ReservaAdmin, Resumen, Venta, VentaHora } from '../services/restaurante.service';
import { errorMensaje } from '../services/validation';
@Component({selector:'app-admin',standalone:true,imports:[AlertaComponent,CurrencyPipe,DatePipe,FormsModule],template:`
<div class="admin-page"><div class="admin-eyebrow">MESA CERO / DIRECCIÓN <span>OAXACA</span></div>
<div class="admin-heading"><h1>{{titulo}}</h1><p>Información obtenida del servidor.</p></div>
<button class="btn secondary compact" [disabled]="ocupado()" (click)="recargar()">Actualizar datos</button>
@if(ocupado()){<p role="status">Consultando servidor...</p>}
@if(confirmacionPendiente();as c){<app-alerta [mensaje]="c.texto" tipo="confirmar" (cerrado)="confirmacionPendiente.set(null)" (confirmado)="confirmarAccion()"/>}
@else if(error()){<app-alerta [mensaje]="error()" tipo="error" (cerrado)="error.set('')"/>}
@else if(mensaje()){<app-alerta [mensaje]="mensaje()" tipo="exito" (cerrado)="mensaje.set('')"/>}
@if(page==='resumen'){
 @if(resumen();as r){<div class="admin-stats"><div class="glass stat-card"><span>VENTAS CONFIRMADAS · ACUMULADAS</span><strong>{{r.ventas_confirmadas|currency:'MXN'}}</strong></div><div class="glass stat-card"><span>PEDIDOS REGISTRADOS</span><strong>{{r.pedidos_registrados}}</strong></div><div class="glass stat-card"><span>MESAS LIBRES</span><strong>{{r.mesas_libres}} / {{r.mesas_totales}}</strong></div><div class="glass stat-card"><span>RESERVAS ACTIVAS</span><strong>{{r.reservas_activas}}</strong></div></div>}
 <section class="glass admin-table"><h2>Pedidos</h2>@for(o of datos.cuentas();track o.pedido_id){<div class="admin-row"><strong>#{{o.pedido_id}}</strong><span>Mesa {{o.mesa_numero}}</span><span>{{o.total|currency:'MXN'}}</span><em>{{o.estado}}</em></div>}@empty{@if(!ocupado()&&!error()){<p>No hay pedidos registrados.</p>}}</section>
}@else if(page==='mesas'){
 <section class="glass admin-table"><h2>Estado del salón</h2>@for(m of datos.mesas();track m.id){<div class="admin-row"><strong>M{{m.numero}}</strong><span>{{m.capacidad}} personas · {{m.zona}}</span><span>{{m.fueraServicio?'Fuera de servicio':m.estado}}</span><button class="btn secondary compact" [disabled]="ocupado()||(!m.fueraServicio&&m.estado!=='disponible')" (click)="guardarMesa(m.id,!!m.fueraServicio)">{{m.fueraServicio?'Habilitar':'Retirar del servicio'}}</button></div>}@empty{<p>No hay mesas cargadas.</p>}</section>
 <p class="form-note">La ocupación se calcula mediante pedidos y reservas; no se cambia manualmente.</p>
}@else if(page==='productos'){
 <section class="glass admin-table"><h2>Catálogo administrativo</h2>@for(p of productos();track p.id){<div class="admin-row"><strong>{{p.nombre}}</strong><input type="number" min="0" step="0.01" [attr.aria-label]="'Precio de '+p.nombre" [(ngModel)]="p.precio"><label><input type="checkbox" [(ngModel)]="p.disponible"> Disponible</label><button class="btn secondary compact" [disabled]="ocupado()" (click)="guardarProducto(p)">Guardar</button></div>}@empty{@if(!ocupado()&&!error()){<p>No hay productos.</p>}}</section>
}@else if(page==='reservas'){
 <section class="glass admin-table"><h2>Agenda de reservas</h2>@for(r of reservas();track r.id){<div class="glass simple-record"><h3>#{{r.id}} · {{r.nombre_contacto}}</h3><p>Mesa {{r.numero_mesa}} · {{r.personas}} personas · {{r.inicio|date:'dd/MM/yyyy HH:mm':'-0600'}} (Oaxaca)</p><p>Estado: {{r.estado}}</p>@if(r.estado==='pendiente'){<button class="btn secondary compact" [disabled]="ocupado()" (click)="guardarReserva(r.id,'confirmada')">Confirmar</button>}@if(r.estado==='pendiente'||r.estado==='confirmada'){<button class="btn secondary compact" [disabled]="ocupado()" (click)="guardarReserva(r.id,'cancelada')">Cancelar</button>}@if(r.estado==='confirmada'){<button class="btn secondary compact" [disabled]="ocupado()" (click)="guardarReserva(r.id,'cumplida')">Marcar cumplida</button>}</div>}@empty{@if(!ocupado()&&!error()){<p>No hay reservas.</p>}}</section>
}@else if(page==='ventas'){
 <section class="glass admin-table"><h2>Ingresos confirmados por día</h2>@for(v of ventas();track v.fecha){<div class="admin-row"><strong>{{v.fecha}}</strong><span>{{v.numero_pagos}} pagos</span><span>{{v.pedidos_cobrados}} pedidos</span><strong>{{v.ingresos_confirmados|currency:'MXN'}}</strong></div>}@empty{@if(!ocupado()&&!error()){<p>No hay ventas confirmadas.</p>}}</section>
 <section class="glass admin-table"><h2>Ventas por horario · zona Oaxaca</h2>@for(v of horas();track v.fecha+'-'+v.hora){<div class="admin-row"><span>{{v.fecha}}</span><span>{{v.hora}}:00</span><strong>{{v.ingresos_confirmados|currency:'MXN'}}</strong></div>}@empty{@if(!ocupado()&&!error()){<p>No hay datos de ventas por hora.</p>}}</section>
}
<p class="form-note">Las vistas del servidor devuelven hasta 200 filas. Actualiza para consultar cambios recientes.</p>
</div>`})
export class AdminComponent{
 readonly page=inject(ActivatedRoute).snapshot.data['page'] as string;readonly datos=inject(RestauranteService);
 readonly confirmacionPendiente=signal<{texto:string;accion:()=>void}|null>(null);
 confirmarAccion(){const c=this.confirmacionPendiente();this.confirmacionPendiente.set(null);c?.accion();}
 readonly ocupado=signal(false);readonly error=signal('');readonly mensaje=signal('');
 readonly resumen=signal<Resumen|null>(null);readonly productos=signal<ProductoAdmin[]>([]);readonly reservas=signal<ReservaAdmin[]>([]);readonly ventas=signal<Venta[]>([]);readonly horas=signal<VentaHora[]>([]);
 get titulo(){return ({resumen:'Dashboard',mesas:'Mesas',productos:'Productos',reservas:'Reservaciones',ventas:'Ventas'} as Record<string,string>)[this.page];}
 constructor(){void this.recargar();}
 private async cargar(){if(this.page==='resumen'){this.resumen.set((await this.datos.reporte<Resumen>('vw_dashboard_resumen'))[0]??null);await this.datos.cargarComandas();}else if(this.page==='mesas'){await this.datos.cargarTodo();if(!this.datos.apiDisponible())throw new Error(this.datos.error());}else if(this.page==='productos'){this.productos.set(await this.datos.listaAdmin<ProductoAdmin>('productos'));}else if(this.page==='reservas'){this.reservas.set(await this.datos.reporte<ReservaAdmin>('vw_reservas_detalle'));}else{this.ventas.set((await this.datos.reporte<Venta>('vw_ventas_diarias')).sort((a,b)=>b.fecha.localeCompare(a.fecha)));this.horas.set((await this.datos.reporte<VentaHora>('vw_ventas_por_hora')).sort((a,b)=>b.fecha.localeCompare(a.fecha)||a.hora-b.hora));}}
 async recargar(){if(this.ocupado())return;this.ocupado.set(true);this.error.set('');this.mensaje.set('');try{await this.cargar();}catch(e){this.error.set(errorMensaje(e));}finally{this.ocupado.set(false);}}
 async accion(mensaje:string,fn:()=>Promise<unknown>){if(this.ocupado())return;this.ocupado.set(true);this.error.set('');this.mensaje.set('');try{await fn();try{await this.cargar();this.mensaje.set(mensaje);}catch(e){this.error.set(mensaje+' No se pudo actualizar la consulta: '+errorMensaje(e));}}catch(e){this.error.set(errorMensaje(e));}finally{this.ocupado.set(false);}}
 guardarMesa(id:number,activa:boolean){void this.accion('Mesa actualizada',()=>this.datos.habilitarMesa(id,activa));}
 guardarProducto(p:ProductoAdmin){void this.accion('Producto actualizado',()=>this.datos.actualizarProducto(p.id,p.precio,p.disponible));}
 guardarReserva(id:number,estado:string){if(this.ocupado())return;const accion=()=>{void this.accion('Reserva actualizada',()=>this.datos.estadoReserva(id,estado));};if(estado==='cancelada')this.confirmacionPendiente.set({texto:'¿Cancelar la reserva #'+id+'?',accion});else accion();}
}
