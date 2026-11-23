import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { RestauranteService } from '../services/restaurante.service';
import { PersonalService } from '../services/personal.service';
import { mensajeError } from '../services/errores';
import { EstadoPedido, PedidoServidor, dinero } from '../models/restaurant.models';

const SIGUIENTE: Partial<Record<EstadoPedido, { estado: EstadoPedido; boton: string }>> = {
  pendiente: { estado: 'en_preparacion', boton: 'Empezar a preparar' },
  en_preparacion: { estado: 'listo', boton: 'Marcar listo' },
  listo: { estado: 'entregado', boton: 'Marcar entregado' }
};

@Component({selector:'app-personal',standalone:true,imports:[CurrencyPipe,DatePipe,FormsModule,RouterLink],template:`
  @if(page==='acceso'){
    <div class="page-heading"><span class="eyebrow">ÁREA DEL PERSONAL</span><h1>Acceso al salón</h1><p>Herramientas para atender cada mesa.</p></div>
    <form class="glass form-panel" (ngSubmit)="entrar()">
      <label for="usuario">CORREO O TELÉFONO</label><input id="usuario" name="usuario" [(ngModel)]="usuario" required placeholder="personal@mesacero.mx">
      <label for="pass">CONTRASEÑA</label><input id="pass" name="pass" [(ngModel)]="pass" type="password" required maxlength="128" placeholder="••••••••">
      <button class="btn primary" [disabled]="ocupado()">{{ocupado()?'Procesando...':'Iniciar sesión'}}</button>
      @if(mensaje()){<p class="feedback" role="status">{{mensaje()}}</p>}
      <p class="form-note">La contraseña se cifra antes de enviarse al servidor.</p>
    </form>
  }@else if(page==='mesas'){
    <div class="page-heading"><span class="eyebrow">GESTIÓN DE SALÓN</span><h1>Mesas</h1><p>Estado actual de cada mesa.</p></div>
    <div class="staff-card-list">@for(m of datos.mesas();track m.id){
      <button class="staff-table glass" (click)="seleccionarMesa(m.id)"><span class="table-number" [class.occupied]="m.estado==='ocupada'">{{m.numero.toString().padStart(2,'0')}}</span><span class="staff-table-info"><strong>Mesa M{{m.numero.toString().padStart(2,'0')}}</strong><small [class.gold-text]="m.estado!=='disponible'">{{m.estado==='ocupada'?'Orden activa':m.estado==='reservada'?'Reservada':'Disponible'}} · {{m.capacidad}} personas</small></span><b>→</b></button>}</div>
    @if(puedeTomarPedidos()){<a routerLink="/personal/pedido" class="btn primary bottom-action">Nueva comanda</a>}
  }@else if(page==='pedido'){
    <div class="page-heading"><span class="eyebrow">NUEVA COMANDA</span><h1>Orden · Mesa {{numeroMesa()}}</h1><p>La comanda se guarda en el servidor y aparece en cocina.</p></div>
    <div class="glass form-panel guest-card"><span class="eyebrow">MESERO</span><h3>{{datos.usuarioActual()?.nombre}}</h3>
      <label for="mesa-orden">MESA</label><select id="mesa-orden" [ngModel]="mesaId()" (ngModelChange)="mesaId.set(+$event)">@for(m of datos.mesas();track m.id){<option [value]="m.id">Mesa {{m.numero}} · {{m.capacidad}} personas</option>}</select>
      <label for="notas">NOTAS PARA COCINA</label><input id="notas" maxlength="500" [(ngModel)]="notas" name="notas" placeholder="Sin cebolla, alergias...">
    </div>
    <div class="staff-card-list order-cards">@for(p of disponibles();track p.id){<div class="glass staff-order-line"><div><h3>{{p.nombre}}</h3><strong>{{p.precio|currency:'MXN':'symbol':'1.0-0'}}</strong></div><div class="inline-qty"><button (click)="cantidad(p.id,-1)" [attr.aria-label]="'Quitar '+p.nombre">−</button><span>{{cantidades()[p.id]||0}}</span><button (click)="cantidad(p.id,1)" [attr.aria-label]="'Agregar '+p.nombre">+</button></div></div>}</div>
    <button class="btn primary bottom-action" [disabled]="totalCantidad()===0||ocupado()" (click)="enviar()">{{ocupado()?'Enviando...':'Enviar comanda a cocina · '+(total()|currency:'MXN')}}</button>@if(mensaje()){<p class="feedback" role="status">{{mensaje()}}</p>}
  }@else if(page==='cocina'){
    <div class="page-heading"><span class="eyebrow">PREPARACIÓN</span><h1>Comandas en cocina</h1><p>Se actualizan solas cada 15 segundos.</p></div>
    @if(mensaje()){<p class="feedback" role="status">{{mensaje()}}</p>}
    <div class="staff-card-list">@for(o of activas();track o.pedido_id){
      <div class="glass simple-record"><h3>Mesa {{o.mesa_numero.toString().padStart(2,'0')}} · pedido #{{o.pedido_id}}</h3>
        <span>{{o.creado_en|date:'shortTime'}} · {{n(o.total)|currency:'MXN'}}</span>
        <ul>@for(d of o.detalles;track d.id){<li>{{d.cantidad}} × {{d.producto_nombre}}</li>}</ul>
        <span class="state-chip">{{o.estado}}</span>
        @if(siguiente(o);as s){<button class="btn secondary compact" (click)="avanzar(o)">{{s.boton}}</button>}
      </div>}@empty{<div class="glass empty-state"><h2>Sin comandas pendientes</h2><p>Las órdenes registradas aparecerán aquí.</p><a routerLink="/personal/pedido" class="btn secondary">Crear comanda</a></div>}</div>
  }@else if(page==='cobrar'){
    <div class="page-heading"><span class="eyebrow">CAJA</span><h1>Registrar cobro</h1><p>Los importes los calcula la base de datos.</p></div>
    @if(esCajero()){
      <div class="glass form-panel">
        @if(personal.turno();as t){<p class="form-note">Turno abierto desde {{t.abierto_en|date:'short'}} · apertura {{n(t.apertura_efectivo)|currency:'MXN'}}</p>}
        @else{<p class="form-note">No tienes un turno de caja abierto. Para cobrar en efectivo ábrelo primero.</p>
          <label for="apertura">EFECTIVO INICIAL EN CAJA</label><input id="apertura" type="number" min="0" step="0.01" [(ngModel)]="apertura" name="apertura">
          <button class="btn secondary" [disabled]="ocupado()" (click)="abrirTurno()">Abrir turno</button>}
      </div>
    }@else{<p class="form-note glass form-panel">Como administrador solo puedes cobrar con tarjeta o transferencia: el efectivo requiere el turno de un cajero.</p>}
    <div class="glass form-panel">
      <label for="cuenta">PEDIDO POR COBRAR</label>
      <select id="cuenta" [ngModel]="pedidoSel()" (ngModelChange)="elegirPedido(+$event)"><option [value]="0">Selecciona un pedido</option>@for(c of personal.cuentas();track c.pedido_id){<option [value]="c.pedido_id">Mesa {{c.mesa_numero}} · pedido #{{c.pedido_id}} · saldo {{n(c.saldo)|currency:'MXN'}}</option>}</select>
      @if(cuenta();as c){<div class="total-row"><span>Total {{n(c.total)|currency:'MXN'}} · pagado {{n(c.pagado)|currency:'MXN'}}</span><strong>Saldo {{n(c.saldo)|currency:'MXN'}}</strong></div>}
      <label for="monto">MONTO A COBRAR</label><input id="monto" type="number" min="0.01" step="0.01" [(ngModel)]="monto" name="monto">
      <label for="forma">FORMA DE PAGO</label><select id="forma" [(ngModel)]="forma" name="forma"><option value="efectivo" [disabled]="!esCajero()">Efectivo</option><option value="tarjeta">Tarjeta</option><option value="transferencia">Transferencia</option></select>
      <button class="btn primary" [disabled]="!pedidoSel()||!monto||ocupado()" (click)="cobrar()">{{ocupado()?'Registrando...':'Registrar cobro'}}</button>
      @if(mensaje()){<p class="feedback" role="status">{{mensaje()}}</p>}
    </div>
  }@else if(page==='cierre'){
    <div class="page-heading"><span class="eyebrow">FINAL DEL TURNO</span><h1>Cierre de caja</h1><p>El corte sale de la vista vw_cortes_caja.</p></div>
    @if(!esCajero()){<div class="glass form-panel"><p>Solo un cajero tiene turno de caja que cerrar.</p><a class="btn primary" routerLink="/personal/mesas">Volver a las mesas</a></div>}
    @else{@if(personal.turno();as t){
      <div class="glass form-panel"><h2>Turno #{{t.id}} abierto</h2><p>Desde {{t.abierto_en|date:'short'}} · apertura {{n(t.apertura_efectivo)|currency:'MXN'}}</p>
        @if(personal.corte();as c){<div class="total-row"><span>Ingresos en efectivo {{n(c.ingresos_efectivo)|currency:'MXN'}}</span><strong>Esperado {{n(c.efectivo_esperado)|currency:'MXN'}}</strong></div>}
        <label for="declarado">EFECTIVO CONTADO EN CAJA</label><input id="declarado" type="number" min="0" step="0.01" [(ngModel)]="declarado" name="declarado">
        <button class="btn primary" [disabled]="declarado===null||ocupado()" (click)="cerrarTurno(t.id)">Cerrar turno</button>
        @if(mensaje()){<p class="feedback" role="status">{{mensaje()}}</p>}</div>
    }@else{
      <div class="glass form-panel">
        @if(personal.corte();as c){<h2>Turno #{{c.turno_id}} cerrado</h2><p>Esperado {{n(c.efectivo_esperado)|currency:'MXN'}} · declarado {{n(c.cierre_declarado)|currency:'MXN'}}</p><p><strong>Diferencia {{n(c.diferencia)|currency:'MXN'}}</strong></p>}
        @else{<p>No tienes un turno abierto.</p>}
        <a class="btn primary" routerLink="/personal/cobrar">Ir a cobrar</a>
      </div>}}
  }
`})
export class PersonalComponent implements OnInit, OnDestroy {
  private readonly ruta=inject(ActivatedRoute);
  readonly page=this.ruta.snapshot.data['page'] as string;
  readonly datos=inject(RestauranteService);
  readonly personal=inject(PersonalService);
  private readonly router=inject(Router);
  readonly n=dinero;
  readonly mesaId=signal(this.datos.mesas()[0]?.id??1);
  readonly cantidades=signal<Record<number,number>>({});
  readonly mensaje=signal('');
  readonly ocupado=signal(false);
  readonly pedidoSel=signal(0);
  usuario='';pass='';forma='tarjeta';notas='';
  monto:number|null=null;apertura:number|null=0;declarado:number|null=null;
  private timer:ReturnType<typeof setInterval>|undefined;

  readonly rol=computed(()=>this.datos.usuarioActual()?.rol??'');
  readonly esCajero=computed(()=>this.rol()==='cajero');
  readonly puedeTomarPedidos=computed(()=>['mesero','administrador'].includes(this.rol()));
  readonly disponibles=computed(()=>this.datos.productos().filter(p=>p.disponible));
  readonly totalCantidad=computed(()=>Object.values(this.cantidades()).reduce((a,b)=>a+b,0));
  /** Solo orientativo: el importe real de la comanda lo calcula la base de datos. */
  readonly total=computed(()=>this.datos.productos().reduce((a,p)=>a+p.precio*(this.cantidades()[p.id]||0),0));
  readonly numeroMesa=computed(()=>(this.datos.mesas().find(m=>m.id===this.mesaId())?.numero??this.mesaId()).toString().padStart(2,'0'));
  readonly activas=computed(()=>this.personal.comandas().filter(o=>!['completado','cancelado'].includes(o.estado)));
  readonly cuenta=computed(()=>this.personal.cuentas().find(c=>c.pedido_id===this.pedidoSel())??null);

  ngOnInit():void{
    if(this.page==='acceso'){
      const motivo=this.ruta.snapshot.queryParamMap.get('motivo');
      if(motivo==='expirada')this.mensaje.set('Tu sesión terminó. Inicia sesión de nuevo.');
      if(motivo==='denegada')this.mensaje.set('Tu cuenta no tiene permiso para esa operación.');
    }
    if(this.page==='mesas'||this.page==='pedido'||this.page==='cobrar')this.datos.cargarTodo();
    if(this.page==='cocina'){this.refrescarCocina();this.timer=setInterval(()=>this.refrescarCocina(),15000);}
    if(this.page==='cobrar'&&this.puedeCobrar())this.cargarCaja();
    if(this.page==='cierre'&&this.esCajero())this.cargarCierre();
  }
  ngOnDestroy():void{if(this.timer)clearInterval(this.timer);}

  private puedeCobrar():boolean{return ['cajero','administrador'].includes(this.rol());}
  private async intentar(accion:()=>Promise<void>):Promise<void>{
    this.ocupado.set(true);this.mensaje.set('');
    try{await accion();}catch(err){this.mensaje.set(mensajeError(err));}finally{this.ocupado.set(false);}
  }

  async entrar():Promise<void>{
    await this.intentar(async()=>{
      const u=await this.datos.login(this.usuario,this.pass);
      if(u.rol==='cliente'){this.datos.cerrarSesion();this.mensaje.set('Esta cuenta es de cliente; se requiere personal o administrador.');return;}
      const volver=this.ruta.snapshot.queryParamMap.get('volver');
      this.router.navigateByUrl(volver&&volver.startsWith('/')?volver:u.rol==='cajero'?'/personal/cobrar':'/personal/mesas');
    });
  }

  seleccionarMesa(id:number):void{
    this.mesaId.set(id);
    this.router.navigateByUrl(this.rol()==='cajero'?'/personal/cobrar':'/personal/pedido');
  }
  cantidad(id:number,d:number):void{this.cantidades.update(x=>({...x,[id]:Math.max(0,Math.min(99,(x[id]||0)+d))}));}

  async enviar():Promise<void>{
    const items=Object.entries(this.cantidades()).filter(([,n])=>n>0).map(([id,n])=>({productoId:+id,cantidad:n}));
    if(!items.length)return;
    await this.intentar(async()=>{
      await this.personal.crearComanda(this.mesaId(),items,this.notas.trim()||undefined);
      this.cantidades.set({});this.notas='';this.datos.cargarTodo();
      this.router.navigateByUrl('/personal/cocina');
    });
  }

  private async refrescarCocina():Promise<void>{
    try{await this.personal.cargarComandas();}catch(err){this.mensaje.set(mensajeError(err));}
  }
  siguiente(o:PedidoServidor){return SIGUIENTE[o.estado];}
  async avanzar(o:PedidoServidor):Promise<void>{
    const s=SIGUIENTE[o.estado];if(!s)return;
    await this.intentar(async()=>{await this.personal.cambiarEstado(o.pedido_id,s.estado);await this.personal.cargarComandas();});
  }

  private async cargarCaja():Promise<void>{
    await this.intentar(async()=>{await this.personal.cargarCuentasPorCobrar();if(this.esCajero())await this.personal.cargarTurno();});
  }
  elegirPedido(id:number):void{
    this.pedidoSel.set(id);
    const c=this.personal.cuentas().find(x=>x.pedido_id===id);
    this.monto=c?dinero(c.saldo):null;
  }
  async abrirTurno():Promise<void>{
    await this.intentar(async()=>{await this.personal.abrirTurno(this.apertura??0);this.mensaje.set('Turno abierto.');});
  }
  async cobrar():Promise<void>{
    const id=this.pedidoSel();if(!id||!this.monto)return;
    await this.intentar(async()=>{
      const pago=await this.personal.cobrar(id,this.monto!,this.forma as 'efectivo'|'tarjeta'|'transferencia');
      const saldo=dinero(pago.cuenta?.saldo);
      this.mensaje.set(saldo>0?`Cobro registrado. Saldo pendiente: $${saldo.toFixed(2)}.`:'Cobro registrado. La cuenta quedó saldada.');
      this.pedidoSel.set(0);this.monto=null;
      await this.personal.cargarCuentasPorCobrar();
    });
  }

  private async cargarCierre():Promise<void>{
    await this.intentar(async()=>{
      await this.personal.cargarTurno();
      const t=this.personal.turno();
      if(t)await this.personal.cargarCorte(t.id);else this.personal.corte.set(null);
    });
  }
  async cerrarTurno(id:number):Promise<void>{
    if(this.declarado===null)return;
    await this.intentar(async()=>{await this.personal.cerrarTurno(id,this.declarado!);});
  }
}
