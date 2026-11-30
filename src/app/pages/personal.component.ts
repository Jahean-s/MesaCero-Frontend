import { AlertaComponent } from '../components/alerta.component';
import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { RestauranteService } from '../services/restaurante.service';
import { destinoRol, errorMensaje } from '../services/validation';
@Component({selector:'app-personal',standalone:true,imports:[AlertaComponent,CurrencyPipe,FormsModule,RouterLink],template:`
@if(page==='acceso'){
 <div class="page-heading"><span class="eyebrow">ÁREA DEL PERSONAL</span><h1>Acceso al salón</h1><p>Accede con la cuenta autorizada por el administrador.</p></div>
 <form class="glass form-panel" (ngSubmit)="entrar()"><label for="usuario">CORREO O TELÉFONO</label><input id="usuario" name="usuario" [(ngModel)]="usuario" required autocomplete="username"><label for="pass">CONTRASEÑA</label><input id="pass" name="pass" [(ngModel)]="pass" type="password" required maxlength="128" autocomplete="current-password"><button class="btn primary" [disabled]="ocupado()">{{ocupado()?'Verificando...':'Iniciar sesión'}}</button><p class="form-note">Cifrado RSA-OAEP y conexión segura.</p><a routerLink="/recuperar" class="recover-link">¿Olvidaste tu contraseña?</a></form>
}@else{
 <button class="btn secondary compact" [disabled]="ocupado()" (click)="recargar()">Actualizar información</button>
 @if(ocupado()){<p role="status">Procesando...</p>}
 @if(page==='mesas'){
 <div class="page-heading"><span class="eyebrow">GESTIÓN DE SALÓN</span><h1>Mesas</h1><p>Selecciona una mesa habilitada.</p></div>
 <div class="staff-card-list">@for(m of datos.mesas();track m.id){<button class="staff-table glass" [disabled]="m.fueraServicio||ocupado()" (click)="seleccionarMesa(m.id)"><span class="table-number" [class.occupied]="m.estado==='ocupada'">{{m.numero}}</span><span class="staff-table-info"><strong>Mesa M{{m.numero}}</strong><small>{{m.fueraServicio?'Fuera de servicio':m.estado}} · {{m.capacidad}} personas</small></span><b>→</b></button>}@empty{<p>No hay mesas cargadas.</p>}</div>
 }@else if(page==='pedido'){
 <div class="page-heading"><span class="eyebrow">NUEVA COMANDA</span><h1>Registrar orden</h1><p>Selecciona productos disponibles y envía la comanda al servidor.</p></div>
 <div class="glass form-panel"><label for="mesa-orden">Mesa</label><select id="mesa-orden" [ngModel]="mesaId()" (ngModelChange)="mesaId.set(+$event)"><option [ngValue]="0">Selecciona una mesa</option>@for(m of datos.mesas();track m.id){@if(!m.fueraServicio){<option [ngValue]="m.id">Mesa {{m.numero}} · {{m.capacidad}} personas</option>}}</select></div>
 <div class="staff-card-list order-cards">@for(p of datos.productos();track p.id){@if(p.disponible){<div class="glass staff-order-line"><div><h3>{{p.nombre}}</h3><strong>{{p.precio|currency:'MXN'}}</strong></div><div class="inline-qty"><button [disabled]="ocupado()||!cantidades()[p.id]" (click)="cantidad(p.id,-1)">−</button><span>{{cantidades()[p.id]||0}}</span><button [disabled]="ocupado()||cantidades()[p.id]>=99" (click)="cantidad(p.id,1)">+</button></div></div>}}</div>
 <button class="btn primary bottom-action" [disabled]="ocupado()||!mesaId()||!totalCantidad()||!datos.apiDisponible()" (click)="enviar()">Enviar comanda · {{total()|currency:'MXN'}}</button>
 }@else if(page==='cocina'){
 <div class="page-heading"><span class="eyebrow">PREPARACIÓN</span><h1>Comandas del restaurante</h1><p>Consulta órdenes reales y registra su avance.</p></div>
 <div class="staff-card-list">@for(o of activas();track o.pedido_id){<div class="glass simple-record"><h3>Pedido #{{o.pedido_id}} · Mesa {{o.mesa_numero}}</h3>@for(d of detalles(o.pedido_id);track $index){<p>{{d.cantidad}} × {{d.producto_nombre}}</p>}<p>Total: {{o.total|currency:'MXN'}} · Saldo: {{o.saldo|currency:'MXN'}}</p><span class="state-chip">{{o.estado}}</span>@if(siguiente(o.estado);as next){<button class="btn secondary compact" [disabled]="ocupado()||(next==='completado'&&o.saldo>0)" (click)="avanzar(o.pedido_id,next)">Marcar {{next}}</button>}</div>}@empty{@if(!ocupado()&&!error()){<p>No hay comandas activas.</p>}}</div>
 }@else if(page==='cobrar'){
 <div class="page-heading"><span class="eyebrow">CAJA</span><h1>Registrar cobro</h1><p>Registra pagos recibidos en el restaurante. No realiza cargos bancarios.</p></div>
 <div class="glass form-panel"><p>{{turno()?'Turno abierto #'+turno()!.id:'Sin turno abierto'}}</p><a routerLink="/personal/cierre" class="btn secondary">Gestionar turno</a><label for="pedido-cobro">Pedido con saldo pendiente</label><select id="pedido-cobro" [(ngModel)]="pedidoId"><option [ngValue]="0">Selecciona un pedido</option>@for(c of pendientes();track c.pedido_id){<option [ngValue]="c.pedido_id">#{{c.pedido_id}} · Mesa {{c.mesa_numero}} · {{c.saldo|currency:'MXN'}}</option>}</select><label for="forma">Método recibido</label><select id="forma" [(ngModel)]="forma"><option value="efectivo">Efectivo</option><option value="tarjeta">Tarjeta</option><option value="transferencia">Transferencia</option></select><button class="btn primary" [disabled]="ocupado()||!pedidoId||(forma==='efectivo'&&!turno())" (click)="cobrar()">Registrar pago recibido</button></div>
 }@else if(page==='cierre'){
 <div class="page-heading"><span class="eyebrow">CAJA</span><h1>Turno de caja</h1><p>Apertura, efectivo esperado y cierre declarado.</p></div>
 <div class="glass form-panel">@if(turno();as t){<h2>Turno #{{t.id}}</h2><p>Fondo inicial: {{t.apertura_efectivo|currency:'MXN'}}</p><p>Efectivo esperado: {{corte()?.efectivo_esperado|currency:'MXN'}}</p><label for="monto">Efectivo contado</label><input id="monto" type="number" min="0" step="0.01" [(ngModel)]="monto"><button class="btn primary" [disabled]="ocupado()||monto===null" (click)="cerrar()">Cerrar turno</button>}@else{<label for="apertura">Fondo inicial</label><input id="apertura" type="number" min="0" step="0.01" [(ngModel)]="monto"><button class="btn primary" [disabled]="ocupado()||monto===null" (click)="abrir()">Abrir turno</button>}</div>
 <section class="glass admin-table"><h2>Mis cortes registrados</h2>@for(c of misCortes();track c.turno_id){<div class="simple-record"><strong>#{{c.turno_id}} · {{c.estado}}</strong><p>Esperado: {{c.efectivo_esperado|currency:'MXN'}} · Diferencia: {{c.diferencia===null?'Pendiente':(c.diferencia|currency:'MXN')}}</p></div>}@empty{<p>Sin cortes registrados.</p>}</section>
 }
}
@if(confirmacionPendiente();as c){<app-alerta [mensaje]="c.texto" tipo="confirmar" (cerrado)="confirmacionPendiente.set(null)" (confirmado)="confirmarAccion()"/>}
@else if(error()){<app-alerta [mensaje]="error()" tipo="error" (cerrado)="error.set('')"/>}
@else if(mensaje()){<app-alerta [mensaje]="mensaje()" tipo="exito" (cerrado)="mensaje.set('')"/>}
`})
export class PersonalComponent{
 readonly page=inject(ActivatedRoute).snapshot.data['page'] as string;
 readonly datos=inject(RestauranteService);private router=inject(Router);
 readonly mesaId=signal(this.datos.mesaElegida()??0);readonly cantidades=signal<Record<number,number>>({});
 readonly confirmacionPendiente=signal<{texto:string;accion:()=>void}|null>(null);
 confirmarAccion(){const c=this.confirmacionPendiente();this.confirmacionPendiente.set(null);c?.accion();}
 readonly ocupado=signal(false);readonly error=signal('');readonly mensaje=signal('');
 readonly totalCantidad=computed(()=>Object.values(this.cantidades()).reduce((a,b)=>a+b,0));
 readonly total=computed(()=>this.datos.productos().reduce((a,p)=>a+p.precio*(this.cantidades()[p.id]||0),0));
 readonly activas=computed(()=>this.datos.cuentas().filter(o=>!['completado','cancelado'].includes(o.estado)));
 readonly pendientes=computed(()=>this.datos.cuentas().filter(o=>o.saldo>0&&o.estado!=='cancelado'));
 readonly turno=computed(()=>this.datos.turnos().find(t=>t.cajero_id===this.datos.usuarioActual()?.id&&t.estado==='abierto'));
 readonly misCortes=computed(()=>this.datos.cortes().filter(c=>c.cajero_id===this.datos.usuarioActual()?.id));
 readonly corte=computed(()=>this.misCortes().find(c=>c.turno_id===this.turno()?.id));
 usuario='';pass='';forma='efectivo';pedidoId=0;monto:number|null=null;
 constructor(){if(this.page!=='acceso')void this.recargar();}
 private async ejecutar(fn:()=>Promise<unknown>,msg=''){if(this.ocupado())return;this.ocupado.set(true);this.error.set('');this.mensaje.set('');try{await fn();this.mensaje.set(msg);}catch(e){this.error.set(errorMensaje(e));}finally{this.ocupado.set(false);}}
 async entrar(){await this.ejecutar(async()=>{const u=await this.datos.login(this.usuario,this.pass,true);this.pass='';this.datos.notificacion.set('Sesión del personal iniciada correctamente.');await this.router.navigateByUrl(destinoRol(u.rol));});}
 async recargar(){await this.ejecutar(async()=>{if(['cobrar','cierre'].includes(this.page))await this.datos.cargarCaja();else if(this.page==='cocina')await this.datos.cargarComandas();else{await this.datos.cargarTodo();if(!this.datos.apiDisponible())throw new Error(this.datos.error());}});}
 seleccionarMesa(id:number){this.datos.mesaElegida.set(id);void this.router.navigateByUrl('/personal/pedido');}
 cantidad(id:number,d:number){this.cantidades.update(x=>({...x,[id]:Math.max(0,Math.min(99,(x[id]||0)+d))}));}
 async enviar(){await this.ejecutar(async()=>{const items=Object.entries(this.cantidades()).filter(([,n])=>n>0).map(([id,n])=>({productoId:+id,cantidad:n}));const c=await this.datos.crearComanda(this.mesaId(),items);this.datos.notificacion.set('Comanda registrada. Folio '+c.id+'.');this.cantidades.set({});await this.router.navigateByUrl('/personal/cocina');});}
 detalles(id:number){return this.datos.detalles().filter(d=>d.pedido_id===id);}
 siguiente(e:string){return ({pendiente:'en_preparacion',en_preparacion:'listo',listo:'entregado',entregado:'completado'} as Record<string,string>)[e];}
 avanzar(id:number,e:string){void this.ejecutar(()=>this.datos.estadoPedido(id,e),'Estado registrado.');}
 cobrar(){if(this.ocupado())return;const id=this.pedidoId,forma=this.forma;this.confirmacionPendiente.set({texto:'¿Confirmas que el pago del pedido #'+id+' fue recibido?',accion:()=>{void this.ejecutar(async()=>{await this.datos.cobrarPedido(id,forma);this.pedidoId=0;},'Pago registrado.');}});}
 abrir(){if(this.monto===null)return;void this.ejecutar(async()=>{await this.datos.abrirCaja(this.monto!);this.monto=null;},'Turno abierto.');}
 cerrar(){const t=this.turno(),monto=this.monto;if(this.ocupado()||!t||monto===null)return;this.confirmacionPendiente.set({texto:'¿Cerrar el turno con el efectivo contado? Esta acción finaliza el turno.',accion:()=>{void this.ejecutar(async()=>{await this.datos.cerrarCaja(t.id,monto);this.monto=null;},'Turno cerrado.');}});}
}
