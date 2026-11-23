import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { RestauranteService } from '../services/restaurante.service';
import { PersonalService } from '../services/personal.service';
import { UsuariosService } from '../services/usuarios.service';
import { mensajeError } from '../services/errores';
import { Rol, dinero } from '../models/restaurant.models';

@Component({selector:'app-admin',standalone:true,imports:[CurrencyPipe,DatePipe,FormsModule,RouterLink],template:`
  <div class="admin-page"><div class="admin-eyebrow">MESA CERO / DIRECCIÓN <span>OAXACA · 2026</span></div>
  <div class="admin-heading"><h1>{{titulo}}</h1><p>{{subtitulo}}</p></div>
  <div class="admin-stats">@for(k of indicadores;track k.label){<div class="glass stat-card"><span>{{k.label}}</span><strong>{{k.value}}</strong><small>{{k.note}}</small></div>}</div>
  @if(page==='resumen'){
    <div class="admin-charts"><section class="glass chart-panel"><h2>Ventas por horario</h2><p>Comparativa de actividad por franja horaria</p><div class="bars" role="img" aria-label="Gráfica demostrativa de ventas por hora">@for(v of barras;track $index){<div><i [style.height.%]="v" [class.gold-bar]="$index===7"></i><span>{{10+$index}}</span></div>}</div></section><section class="glass insights"><h2>Lecturas para decidir</h2><p>● La franja 17–18 h concentra más ventas.</p><p>● Las mesas de 2 personas tienen alta demanda.</p><p>● Sugerencia: reforzar personal de cocina.</p><a routerLink="/admin/ventas" class="btn secondary">Explorar ventas</a></section></div>
    <section class="glass admin-table"><h2>Últimas órdenes</h2><div class="admin-row admin-row-head"><span>ORDEN</span><span>MESA</span><span>TOTAL</span><span>ESTADO</span></div>@for(o of comandas().slice(0,5);track o.pedido_id){<div class="admin-row"><strong>#ORD-{{o.pedido_id}}</strong><span>M{{o.mesa_numero.toString().padStart(2,'0')}}</span><span>{{n(o.total)|currency:'MXN'}}</span><em>{{o.estado}}</em></div>}@empty{<p class="muted">Todavía no hay órdenes registradas. Las estadísticas de arriba son de ejemplo.</p>}</section>
  }@else if(page==='mesas'){
    <section class="glass admin-table"><h2>Gestión de mesas</h2><div class="admin-row admin-row-head"><span>MESA</span><span>CAPACIDAD</span><span>ESTADO</span><span>ACCIÓN</span></div>@for(m of datos.mesas();track m.id){<div class="admin-row"><strong>M{{m.numero.toString().padStart(2,'0')}}</strong><span>{{m.capacidad}} personas</span><span>{{m.estado}}</span><select [value]="m.estado" (change)="cambiarMesa(m.id,$event)"><option value="disponible">Disponible</option><option value="ocupada">Ocupada</option><option value="reservada">Reservada</option></select></div>}</section>
  }@else if(page==='productos'){
    <section class="glass admin-table"><div class="admin-row admin-row-head"><span>PRODUCTO</span><span>CATEGORÍA</span><span>PRECIO</span><span>ESTADO</span></div>@for(p of datos.productos();track p.id){<div class="admin-row"><strong>{{p.nombre}}</strong><span>{{p.categoria}}</span><span>{{p.precio|currency:'MXN'}}</span><em>{{p.disponible?'Disponible':'Agotado'}}</em></div>}</section><section class="glass admin-callout"><h2>Catálogo listo para mantener al día</h2><a routerLink="/admin/ventas" class="btn secondary">Ver ventas por platillo</a></section>
  }@else if(page==='reservas'){
    <section class="glass admin-table"><div class="admin-row admin-row-head"><span>RESERVA</span><span>MESA</span><span>FECHA</span><span>PERSONAS</span></div>@for(r of personal.reservas();track r.id){<div class="admin-row"><strong>#{{r.id}} · {{r.nombre_contacto}}</strong><span>mesa {{r.mesa_id}}</span><span>{{r.inicio|date:'short'}} · {{r.estado}}</span><em>{{r.personas}}</em></div>}@empty{<p class="muted">Todavía no hay reservas.</p>}</section>
  }@else if(page==='personal'){
    <section class="glass form-panel"><h2>Nueva cuenta de personal</h2>
      <form (ngSubmit)="crear()">
        <label for="u-nombre">NOMBRE</label><input id="u-nombre" name="nombre" [(ngModel)]="nuevo.nombre" required minlength="2" maxlength="120">
        <label for="u-correo">CORREO</label><input id="u-correo" name="correo" type="email" [(ngModel)]="nuevo.correo" required maxlength="180">
        <label for="u-tel">TELÉFONO (OPCIONAL)</label><input id="u-tel" name="telefono" [(ngModel)]="nuevo.telefono" maxlength="25">
        <label for="u-rol">ROL</label><select id="u-rol" name="rol" [(ngModel)]="nuevo.rol"><option value="mesero">Mesero</option><option value="cajero">Cajero</option><option value="administrador">Administrador</option></select>
        <label for="u-pass">CONTRASEÑA INICIAL (10 A 128 CARACTERES)</label><input id="u-pass" name="password" type="password" [(ngModel)]="nuevo.password" required minlength="10" maxlength="128" autocomplete="new-password">
        <button class="btn primary" type="submit" [disabled]="ocupado()">{{ocupado()?'Guardando...':'Crear cuenta'}}</button>
        @if(aviso()){<p class="feedback" role="status">{{aviso()}}</p>}
      </form>
    </section>
    <section class="glass admin-table"><h2>Cuentas</h2><div class="admin-row admin-row-head"><span>NOMBRE</span><span>CORREO</span><span>ROL</span><span>ACCIÓN</span></div>
      @for(u of usuarios.usuarios();track u.id){<div class="admin-row"><strong>{{u.nombre}}</strong><span>{{u.correo}}</span><span>{{u.rol}}{{u.activo?'':' · desactivada'}}</span>
        @if(u.id===yo()?.id){<em>Tu cuenta</em>}@else{<button class="btn secondary compact" [disabled]="ocupado()" (click)="alternar(u.id,!u.activo)">{{u.activo?'Desactivar':'Activar'}}</button>}</div>}
    </section>
  }@else if(page==='ventas'){
    <div class="admin-charts"><section class="glass chart-panel"><h2>Ventas de demostración</h2><p>Datos ilustrativos para el diseño de reportes</p><div class="bars">@for(v of barras;track $index){<div><i [style.height.%]="v" [class.gold-bar]="$index===7"></i><span>{{10+$index}}</span></div>}</div></section><section class="glass insights"><h2>Totales registrados</h2><strong class="grand-number">{{ventasReales()|currency:'MXN'}}</strong><p>Pedidos: {{comandas().length}}</p><p>Suma del total de los pedidos no cancelados.</p></section></div>
  }
  </div>
`})
export class AdminComponent implements OnInit {
  readonly page=inject(ActivatedRoute).snapshot.data['page'] as string;
  readonly datos=inject(RestauranteService);
  readonly personal=inject(PersonalService);
  readonly usuarios=inject(UsuariosService);
  readonly n=dinero;
  readonly comandas=signal(this.personal.comandas());
  readonly yo=this.datos.usuarioActual;
  readonly aviso=signal('');readonly ocupado=signal(false);
  nuevo:{nombre:string;correo:string;telefono:string;rol:Rol;password:string}={nombre:'',correo:'',telefono:'',rol:'mesero',password:''};
  readonly barras=[23,34,47,29,62,82,71,100,65];
  readonly ventasReales=computed(()=>this.personal.comandas().filter(o=>o.estado!=='cancelado').reduce((a,o)=>a+dinero(o.total),0));
  ngOnInit():void{
    const falla=(e:unknown)=>this.aviso.set(mensajeError(e));
    if(this.page==='resumen'||this.page==='ventas')this.personal.cargarComandas().catch(falla);
    if(this.page==='reservas')this.personal.cargarReservas().catch(falla);
    if(this.page==='personal')this.usuarios.cargar().catch(falla);
    if(this.page==='mesas')this.datos.cargarTodo();
  }
  async crear():Promise<void>{
    this.aviso.set('');this.ocupado.set(true);
    try{
      const u=await this.usuarios.crear({...this.nuevo,telefono:this.nuevo.telefono.trim()});
      this.aviso.set(`Cuenta creada para ${u.nombre} (${u.rol}).`);
      this.nuevo={nombre:'',correo:'',telefono:'',rol:'mesero',password:''};
    }catch(err){this.aviso.set(mensajeError(err));}finally{this.ocupado.set(false);}
  }
  async alternar(id:number,activo:boolean):Promise<void>{
    this.aviso.set('');this.ocupado.set(true);
    try{await this.usuarios.cambiarActivo(id,activo);}catch(err){this.aviso.set(mensajeError(err));}finally{this.ocupado.set(false);}
  }
  get titulo():string{return ({resumen:'Dashboard',mesas:'Mesas',productos:'Productos',reservas:'Reservaciones',ventas:'Ventas',personal:'Personal'} as Record<string,string>)[this.page];}
  get subtitulo():string{return ({resumen:'Indicadores operativos en tiempo real',mesas:'Supervisa la ocupación y disponibilidad',productos:'Gestiona categorías, precios y disponibilidad',reservas:'Consulta las reservas del restaurante',ventas:'Indicadores de actividad del restaurante',personal:'Crea cuentas de mesero, cajero y administrador'} as Record<string,string>)[this.page];}
  get indicadores():{label:string;value:string;note:string}[]{
    if(this.page==='resumen')return [{label:'VENTAS DEL DÍA',value:'$18,540',note:'+12.8% vs ayer · muestra'},{label:'PEDIDOS',value:'82',note:'+7.2% vs ayer · muestra'},{label:'OCUPACIÓN',value:'76%',note:'+5.0% vs ayer · muestra'},{label:'TICKET PROM.',value:'$226',note:'+4.3% vs ayer · muestra'}];
    if(this.page==='productos')return [{label:'PRODUCTOS ACTIVOS',value:''+this.datos.productos().length,note:'Catálogo publicado'},{label:'CATEGORÍAS',value:'4',note:'Organización completa'},{label:'MÁS VENDIDO',value:'Tlayuda',note:'Producto destacado'},{label:'AGOTADOS',value:'0',note:'Revisar inventario'}];
    if(this.page==='mesas')return [{label:'MESAS TOTALES',value:''+this.datos.mesas().length,note:'Salón'},{label:'DISPONIBLES',value:''+this.datos.mesas().filter(x=>x.estado==='disponible').length,note:'Listas para atender'},{label:'OCUPADAS',value:''+this.datos.mesas().filter(x=>x.estado==='ocupada').length,note:'Con servicio'},{label:'RESERVADAS',value:''+this.datos.mesas().filter(x=>x.estado==='reservada').length,note:'Próximas llegadas'}];
    if(this.page==='personal')return [{label:'CUENTAS',value:''+this.usuarios.usuarios().length,note:'Registradas'},{label:'ACTIVAS',value:''+this.usuarios.usuarios().filter(u=>u.activo).length,note:'Pueden iniciar sesión'},{label:'MESEROS',value:''+this.usuarios.usuarios().filter(u=>u.rol==='mesero').length,note:'Comandas'},{label:'CAJEROS',value:''+this.usuarios.usuarios().filter(u=>u.rol==='cajero').length,note:'Cobros y caja'}];
    return [{label:'ÓRDENES',value:''+this.personal.comandas().length,note:'Registradas'},{label:'RESERVAS',value:''+this.personal.reservas().length,note:'Registradas'},{label:'VENTAS REGISTRADAS',value:'$'+this.ventasReales().toFixed(2),note:'Pedidos no cancelados'},{label:'MESAS',value:''+this.datos.mesas().length,note:'Total disponible'}];
  }
  cambiarMesa(id:number,event:Event):void{this.datos.cambiarEstadoMesa(id,(event.target as HTMLSelectElement).value as 'disponible'|'ocupada'|'reservada');}
}
