import { AlertaComponent } from '../components/alerta.component';
import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { RestauranteService } from '../services/restaurante.service';
import { destinoRol, errorMensaje, periodoReserva, normalizarTelefono, validarRegistro } from '../services/validation';
import { Producto } from '../models/restaurant.models';
import { CascadaComponent } from '../components/cascada/cascada.component';

@Component({selector:'app-cliente',standalone:true,imports:[AlertaComponent,CurrencyPipe,FormsModule,RouterLink,CascadaComponent],template:`
  @if(page==='bienvenida') {
    <div class="welcome-grid"><div class="welcome-copy"><h1>Sabor que inspira.<br>Momentos que permanecen.</h1><p>Conoce una nueva forma de disfrutar la cocina oaxaqueña.</p></div>
      <div class="heritage-art" role="img" aria-label="Emblema decorativo de cocina tradicional"><div class="plate"><div class="plate-center"><span></span><i></i><b></b></div></div><span>TRADICIÓN · ELEGANCIA · INNOVACIÓN</span></div>
      <div class="welcome-cta"><h2>La mejor mesa empieza aquí.</h2><a class="btn primary" routerLink="/inicio">Explorar como invitado</a><a class="btn secondary" routerLink="/acceso">Iniciar sesión</a><a class="btn tiny" routerLink="/personal/acceso">Acceso para el personal →</a></div>
    </div>
  } @else if(page==='inicio') {
    <div class="discovery"><div class="search-wrap"><span>⌕</span><input aria-label="Buscar platillos y bebidas" placeholder="Buscar platillos y bebidas..." [ngModel]="busqueda()" (ngModelChange)="busqueda.set($event)"><a routerLink="/carta" aria-label="Abrir carta">☷</a></div>
      <div class="pills">@for(c of categoriasInicio();track c){<button [class.active]="categoria()===c" (click)="categoria.set(c)">{{c}}</button>}</div>
      <a class="explore-banner" routerLink="/carta"><span>▣ &nbsp; Explorar menú completo</span><b>→</b></a>
      <h2 class="section-title">Selección del chef</h2>
      <app-cascada [productos]="productosFiltrados()"></app-cascada>
    </div>
  } @else if(page==='carta'||page==='bebidas') {
    <div class="page-heading"><span class="eyebrow">{{page==='bebidas'?'BARRA DE LA CASA':'MENÚ DE TEMPORADA'}}</span><h1>{{page==='bebidas'?'Bebidas y maridaje':'Nuestra carta'}}</h1><p>{{page==='bebidas'?'Una selección para acompañar cada momento.':'Sabores artesanales elaborados con ingredientes locales.'}}</p></div>
    @if(page==='carta') {<div class="pills menu-pills"><button [class.active]="categoria()==='Todos'" (click)="categoria.set('Todos')">Todos</button>@for(c of categoriasInicio();track c){@if(c!=='Todos'&&c!=='Bebidas'){<button [class.active]="categoria()===c" (click)="categoria.set(c)">{{c}}</button>}}<a class="pill-link" routerLink="/bebidas">Bebidas</a></div>}
    @if(page==='bebidas'){<a class="btn secondary compact" routerLink="/carta">← Ver platillos de la carta</a>}
    <div class="menu-list">@for(p of cartaFiltrada();track p.id){<a class="menu-item glass" [routerLink]="['/detalle',p.id]"><img [src]="p.foto" [alt]="p.nombre"><div><h3>{{p.nombre}}</h3><p>{{p.descripcion}}</p><strong>{{p.precio|currency:'MXN':'symbol':'1.0-0'}} MXN</strong></div></a>}@empty{@if(!datos.cargando()){<p>No hay productos disponibles en esta categoría.</p>}}</div>
    <a class="btn secondary cart-action" routerLink="/carrito">Ir a mi pedido @if(datos.cantidadCarrito()>0){({{datos.cantidadCarrito()}})}</a>
  } @else if(page==='detalle') {
    @if(producto();as p){<div class="page-heading"><span class="eyebrow">SELECCIÓN DEL CHEF</span><h1>{{p.nombre}}</h1></div><div class="detail-layout"><img class="detail-photo" [src]="p.foto" [alt]="p.nombre"><div class="detail-copy"><h2>{{p.nombre}}</h2><p>{{p.descripcion}}</p><strong class="gold-price">{{p.precio|currency:'MXN':'symbol':'1.0-0'}} MXN</strong><div class="quantity"><button (click)="datos.cambiarCantidad(p.id,-1)" [disabled]="datos.cantidad(p.id)===0">−</button><span>{{datos.cantidad(p.id)}}</span><button (click)="datos.cambiarCantidad(p.id,1)" [disabled]="!datos.apiDisponible()||datos.cantidad(p.id)>=99">+</button></div><button class="btn primary" (click)="datos.cambiarCantidad(p.id,1); alertar('Producto agregado a tu pedido','exito')" [disabled]="!datos.apiDisponible()||datos.cantidad(p.id)>=99">Agregar al pedido</button><a class="btn secondary" routerLink="/carrito">Ver mi carrito</a></div></div>}@else{<div class="glass empty-state"><h2>{{datos.cargando()?'Cargando producto…':'Producto no encontrado o agotado'}}</h2><a routerLink="/carta" class="btn secondary">Volver a la carta</a></div>}
  } @else if(page==='carrito') {
    <div class="page-heading"><span class="eyebrow">CASI LISTO</span><h1>Tu pedido</h1><p>Revisa los productos que has elegido.</p></div>
    <div class="checkout-layout"><div class="menu-list">@for(item of datos.carrito();track item.productoId){@if(encontrar(item.productoId);as p){<div class="menu-item glass"><img [src]="p.foto" [alt]="p.nombre"><div><h3>{{p.nombre}}</h3><p>{{item.cantidad}} {{item.cantidad===1?'unidad':'unidades'}}</p><strong>{{p.precio*item.cantidad|currency:'MXN':'symbol':'1.0-0'}} MXN</strong><div class="inline-qty"><button (click)="datos.cambiarCantidad(p.id,-1)">−</button><span>{{item.cantidad}}</span><button (click)="datos.cambiarCantidad(p.id,1)" [disabled]="!datos.apiDisponible()||datos.cantidad(p.id)>=99">+</button></div></div></div>}}@empty{<div class="glass empty-state"><h2>Tu carrito está vacío</h2><p>Explora nuestra carta y elige lo que más te guste.</p><a class="btn secondary" routerLink="/carta">Explorar carta</a></div>}</div>
      <aside class="glass total-panel"><div><span>Subtotal</span><strong>{{datos.totalCarrito()|currency:'MXN':'symbol':'1.0-0'}}</strong></div><div class="grand-total"><b>Total</b><strong>{{datos.totalCarrito()|currency:'MXN':'symbol':'1.0-0'}}</strong></div></aside></div>
    <button class="btn primary bottom-action" [disabled]="!datos.cantidadCarrito()" (click)="continuarPedido()">Continuar con el pedido</button>
  } @else if(page==='finalizar') {
    <div class="page-heading"><span class="eyebrow">CONFIRMACIÓN</span><h1>Confirma tu pedido</h1><p>Revisa tu selección antes de enviar tu pedido.</p></div><div class="glass form-panel"><label for="mesa-orden">MESA DE DESTINO</label><select id="mesa-orden" [ngModel]="datos.mesaElegida()||''" (ngModelChange)="datos.mesaElegida.set($event?+$event:null)"><option value="">Selecciona una mesa</option>@for(m of datos.mesas();track m.id){<option [value]="m.id">Mesa M{{m.numero}} · {{m.capacidad}} personas</option>}</select><p class="form-note">Subtotal: {{datos.totalCarrito()|currency:'MXN'}}. Inicia sesión para enviar tu pedido al restaurante.</p><button class="btn primary" [disabled]="enviando()||!datos.mesaElegida()" (click)="finalizarPedido()">Enviar pedido</button><a class="btn secondary" routerLink="/carrito">Volver a mi carrito</a></div>
  } @else if(page==='reserva') {
    <div class="page-heading"><span class="eyebrow">RESERVACIONES</span><h1>Reserva tu mesa</h1><p>Escoge la fecha, la hora y el número de invitados.</p></div>
    <form class="glass form-panel" (ngSubmit)="consultarMesa()"><label for="fecha">FECHA DE VISITA</label><input id="fecha" type="date" required [min]="hoy" [ngModel]="datos.reservaPendiente().fecha" (ngModelChange)="actualizarReserva('fecha',$event)" name="fecha">
      <label for="hora">HORA DE LLEGADA</label><input id="hora" type="time" required [ngModel]="datos.reservaPendiente().hora" (ngModelChange)="actualizarReserva('hora',$event)" name="hora">
      <label>NÚMERO DE PERSONAS</label><div class="guest-counter"><button type="button" (click)="personas(-1)" aria-label="Reducir invitados">−</button><span>{{datos.reservaPendiente().personas}} invitados</span><button type="button" (click)="personas(1)" aria-label="Aumentar invitados">+</button></div>
      <label for="zona">ZONA PREFERIDA</label><select id="zona" name="zona" [ngModel]="datos.reservaPendiente().zona" (ngModelChange)="actualizarReserva('zona',$event)"><option>Salón interior / Terraza</option><option>Salón interior</option><option>Terraza</option></select><label for="contacto">NOMBRE DE CONTACTO</label><input id="contacto" name="contacto" required maxlength="120" [ngModel]="datos.reservaPendiente().nombreContacto" (ngModelChange)="actualizarReserva('nombreContacto',$event)" placeholder="Nombre completo"><label for="contactotel">TELÉFONO DE CONTACTO</label><input id="contactotel" name="contactotel" type="tel" required autocomplete="tel" [ngModel]="datos.reservaPendiente().telefonoContacto" (ngModelChange)="actualizarReserva('telefonoContacto',$event)" placeholder="10 dígitos" maxlength="25"><p class="form-note">Hora de Oaxaca. La disponibilidad definitiva se valida al guardar.</p><button type="submit" class="btn primary" [disabled]="enviando()">{{enviando()?'Consultando…':'Consultar disponibilidad'}}</button>
    </form>
  } @else if(page==='mapa') {
    <div class="page-heading"><span class="eyebrow">DISPONIBILIDAD</span><h1>Elige tu mesa</h1><p>Mesas disponibles para la fecha, hora y capacidad solicitadas. La disponibilidad se comprueba nuevamente al reservar.</p></div>
    <div class="glass map-panel"><span class="entrance">ENTRADA</span><div class="map-grid">@for(m of datos.mesasElegibles();track m.id){<button class="map-table" [class.busy]="m.estado!=='disponible'" [class.selected]="datos.mesaElegida()===m.id" (click)="datos.mesaElegida.set(m.id)"><b>M{{m.numero}}</b><small>{{m.capacidad}} personas</small></button>}@empty{<p>No hay mesas compatibles; cambia el número de personas o la zona.</p>}</div><div class="legend"><span>● Libre en el horario solicitado</span><span>● No disponible</span><span>● Seleccionada</span></div></div>
    <div class="glass selected-summary"><strong>{{datos.reservaPendiente().fecha||'Fecha pendiente'}} · {{datos.reservaPendiente().hora}} · {{datos.reservaPendiente().personas}} PERSONAS</strong><p>{{datos.mesaElegida()?'Mesa M'+numeroMesa(datos.mesaElegida())+' seleccionada.':'Toca una mesa disponible para continuar.'}}</p></div>
    <button class="btn primary bottom-action" [disabled]="!datos.mesaElegida()||!datos.reservaPendiente().fecha" (click)="router.navigate(['/mesa',datos.mesaElegida()])">Continuar con mesa elegida</button><a class="btn secondary bottom-action" routerLink="/reserva">Cambiar fecha</a>
  } @else if(page==='mesa') {
    <div class="page-heading"><span class="eyebrow">TU ELECCIÓN</span><h1>Mesa M{{numeroMesa(datos.mesaElegida())}}</h1><p>Revisa tu selección antes de reservar.</p></div><div class="glass form-panel"><div class="selected-summary"><strong>{{datos.reservaPendiente().fecha}} · {{datos.reservaPendiente().hora}}</strong><p>{{datos.reservaPendiente().personas}} invitados · {{datos.reservaPendiente().zona}}</p></div><button class="btn primary" (click)="confirmarReserva()" [disabled]="enviando()||!datos.mesaElegida()">{{enviando()?'Guardando...':'Solicitar reservación'}}</button><a routerLink="/mapa" class="btn secondary">Elegir otra mesa</a></div>
  } @else if(page==='confirmacion') {
    <div class="page-heading"><span class="eyebrow">SOLICITUD DE RESERVACIÓN</span><h1>Solicitud recibida</h1><p>La solicitud fue registrada; el restaurante debe confirmar su estado.</p></div><div class="glass form-panel celebration"><span class="success-orb">✓</span><h2>Gracias por elegir Mesa Cero</h2><p>Conserva tu folio: {{datos.reservas().at(0)?.id || "No disponible"}}.</p><a class="btn primary" routerLink="/reservas">Ver mis reservas</a><a class="btn secondary" routerLink="/inicio">Volver al inicio</a></div>
  } @else if(page==='acceso'||page==='registro') {
    <div class="page-heading"><span class="eyebrow">IDENTIFICACIÓN</span><h1>{{page==='acceso'?'Accede a tu cuenta':'Crea tu cuenta'}}</h1><p>Tu contraseña se cifra con RSA antes de enviarse y el servidor almacena su hash.</p></div>
    <form class="glass form-panel" (ngSubmit)="enviarAcceso()">@if(page==='registro'){<label for="nombre">NOMBRE COMPLETO</label><input id="nombre" name="nombre" required minlength="2" maxlength="120" autocomplete="name" [(ngModel)]="nombre" placeholder="Tu nombre"><label for="correo">CORREO ELECTRÓNICO (OPCIONAL)</label><input id="correo" name="correo" type="email" maxlength="180" autocomplete="email" [(ngModel)]="correo" placeholder="correo@ejemplo.com">}<label for="telefono">{{page==='acceso'?'CORREO O TELÉFONO':'TELÉFONO'}}</label><input id="telefono" name="telefono" [maxlength]="page==='registro'?25:254" [attr.autocomplete]="page==='acceso'?'username':'tel'" [type]="page==='acceso'?'text':'tel'" required [disabled]="enviando()" [ngModel]="telefono" (ngModelChange)="cambiarTelefono($event)" [placeholder]="page==='acceso'?'correo@ejemplo.com o +52 951 000 0000':'+52 951 000 0000'"><label for="password">CONTRASEÑA</label><input id="password" name="password" type="password" [minlength]="page==='registro'?8:1" maxlength="128" [attr.autocomplete]="page==='registro'?'new-password':'current-password'" required [(ngModel)]="password" placeholder="••••••••••••">@if(page==='registro'){<p class="form-note">8 caracteres como mínimo, con letras y números. Teléfono mexicano de 10 dígitos; verifica tu teléfono por SMS antes de crear la cuenta. El correo es opcional y no se verifica; puedes acceder y recuperar tu cuenta con tu teléfono.</p><label for="confirmar">CONFIRMA TU CONTRASEÑA</label><input id="confirmar" name="confirmar" type="password" required [(ngModel)]="confirmacion" maxlength="128" autocomplete="new-password">}@if(page==='registro'){<section class="glass simple-record"><h3>Verifica tu teléfono por SMS</h3><p>Recibirás un código de seis dígitos. No lo compartas.</p><button type="button" class="btn secondary" [disabled]="enviando()" (click)="enviarCodigo()">{{solicitud?'Solicitar otro código':'Enviar código SMS'}}</button>@if(solicitud&&!verificado){<label for="codigo-sms">CÓDIGO SMS</label><input id="codigo-sms" name="codigoSms" [(ngModel)]="codigo" inputmode="numeric" maxlength="6" autocomplete="one-time-code"><button type="button" class="btn secondary" [disabled]="enviando()" (click)="verificarCodigo()">Verificar código</button>}<p role="status">{{verificado?'Teléfono verificado':'Pendiente de verificar'}}</p></section>}@if(page==='acceso'){<a routerLink="/recuperar" class="recover-link">¿Olvidaste tu contraseña?</a>}<button class="btn primary" type="submit" [disabled]="enviando()">{{enviando()?'Procesando...':(page==='acceso'?'Entrar a mi cuenta':'Crear cuenta')}}</button><a class="btn secondary" [routerLink]="page==='acceso'?'/registro':'/acceso'">{{page==='acceso'?'Crear cuenta':'Ya tengo cuenta'}}</a></form><p class="section-subtitle extra-space">También puedes continuar sin iniciar sesión.</p><a class="btn secondary bottom-action" routerLink="/inicio">Volver como invitado</a>
  } @else if(page==='perfil') {
    <div class="page-heading"><span class="eyebrow">TU EXPERIENCIA</span><h1>Mi perfil</h1><p>Todo lo que necesitas en un solo lugar.</p></div><div class="glass profile-panel"><div class="avatar">{{datos.usuarioActual()?.nombre?.slice(0,2)?.toUpperCase() || 'MC'}}</div><h2>{{datos.usuarioActual()?.nombre || 'Invitado Mesa Cero'}}</h2><p>{{datos.usuarioActual() ? (datos.usuarioActual()!.correo || datos.usuarioActual()!.telefono) + ' · ' + datos.usuarioActual()!.rol : 'Sin sesión iniciada'}}</p><a class="profile-link" routerLink="/reservas">Mis reservaciones <span>→</span></a><a class="profile-link" routerLink="/pedidos">Mis pedidos <span>→</span></a>@if(datos.usuarioActual()){<a class="profile-link" routerLink="/recuperar">Cambiar contraseña por SMS <span>→</span></a><button class="btn secondary" (click)="datos.cerrarSesion()">Cerrar sesión</button>}@else{<a class="profile-link" routerLink="/acceso">Acceder a mi cuenta <span>→</span></a>}</div>
  } @else if(page==='reservas') {
    <div class="page-heading"><span class="eyebrow">TU HISTORIAL</span><h1>Mis reservas</h1><p>Historial de tu cuenta. Como invitado solo puedes ver solicitudes de esta sesión.</p></div><div class="menu-list">@for(r of datos.reservas();track r.id){<div class="glass simple-record"><h3>Mesa M{{numeroMesa(r.mesaId)}}</h3><span>{{r.fecha}} · {{r.hora}}</span><p>{{r.personas}} personas · {{r.zona}} · {{r.estado}} · Folio {{r.id}}</p></div>}@empty{<div class="glass empty-state"><h2>Sin solicitudes registradas</h2><p>Reserva una mesa y vuelve aquí para consultarla.</p><a class="btn primary" routerLink="/reserva">Reservar ahora</a></div>}</div>
  } @else if(page==='pedidos') {
    <div class="page-heading"><span class="eyebrow">TU HISTORIAL</span><h1>Mis pedidos</h1><p>Consulta tus pedidos registrados.</p></div><div class="menu-list">@for(p of datos.pedidosCliente();track p.pedido_id){<div class="glass simple-record"><h3>Pedido #{{p.pedido_id}} · Mesa {{p.mesa_numero}}</h3><p>{{p.estado}} · Total {{p.total|currency:'MXN'}} · Saldo {{p.saldo|currency:'MXN'}}</p></div>}@empty{<div class="glass empty-state"><h2>{{datos.usuarioActual()?'Sin pedidos registrados':'Inicia sesión para consultar tu historial'}}</h2><a class="btn primary" [routerLink]="datos.usuarioActual()?'/carta':'/acceso'">{{datos.usuarioActual()?'Explorar la carta':'Iniciar sesión'}}</a></div>}</div>
  }
  @if(aviso()){<app-alerta [mensaje]="aviso()" [tipo]="tipoAviso()" (cerrado)="aviso.set('')"/>}
`})
export class ClienteComponent {
  private route=inject(ActivatedRoute);readonly router=inject(Router);readonly datos=inject(RestauranteService);
  readonly page=this.route.snapshot.data['page'] as string;
  readonly hoy=new Date(Date.now()-6*3600000).toISOString().slice(0,10);
  readonly categoria=signal('Todos');readonly busqueda=signal('');readonly aviso=signal('');readonly tipoAviso=signal<'error'|'exito'|'info'>('error');
  readonly categoriasInicio=computed(()=>['Todos',...new Set(this.datos.productos().map(p=>p.categoria))]);
  readonly producto=computed(()=>this.datos.productos().find(p=>p.id===Number(this.route.snapshot.paramMap.get('id'))));
  readonly productosFiltrados=computed(()=>this.datos.productos().filter(p=>p.disponible&&(this.categoria()==='Todos'||p.categoria===this.categoria())&&p.nombre.toLowerCase().includes(this.busqueda().toLowerCase())));
  readonly cartaFiltrada=computed(()=>this.datos.productos().filter(p=>p.disponible&&(this.page==='bebidas'?p.categoria==='Bebidas':this.categoria()==='Todos'?p.categoria!=='Bebidas':p.categoria===this.categoria())));
  readonly cascadaPausada = signal(false);
  readonly cascadaInvertida = signal(false);
  readonly enviando = signal(false);
  nombre='';correo='';telefono='';password='';confirmacion='';
  solicitud='';codigo='';verificado=false;telefonoVerificacion='';
  alertar(mensaje:string,tipo:'error'|'exito'|'info'='error'){this.tipoAviso.set(tipo);this.aviso.set(mensaje);}
  cambiarTelefono(valor:string){this.telefono=valor;this.solicitud='';this.codigo='';this.verificado=false;this.telefonoVerificacion='';}
  async enviarCodigo(){if(this.enviando())return;this.enviando.set(true);try{const t=normalizarTelefono(this.telefono);this.verificado=false;this.solicitud='';this.codigo='';this.solicitud=await this.datos.enviarCodigo(t);this.telefonoVerificacion=t;this.alertar('Código enviado. Revisa los mensajes de tu teléfono.','exito');}catch(e){this.alertar(errorMensaje(e));}finally{this.enviando.set(false);}}
  async verificarCodigo(){if(this.enviando())return;this.enviando.set(true);try{if(normalizarTelefono(this.telefono)!==this.telefonoVerificacion)throw new Error('El teléfono cambió. Solicita otro código.');await this.datos.verificarCodigo(this.solicitud,this.codigo);this.verificado=true;this.codigo='';this.alertar('Teléfono verificado correctamente. Ya puedes crear tu cuenta.','exito');}catch(e){this.alertar(errorMensaje(e));}finally{this.enviando.set(false);}}
  numeroMesa(id:number|null){return this.datos.mesas().find(m=>m.id===id)?.numero??id;}
  constructor(){if(['reservas','pedidos'].includes(this.page)){void this.datos.verificarSesion().then(async u=>{if(u?.rol==='cliente')await this.datos.cargarHistorial();}).catch(e=>this.alertar(errorMensaje(e)));}if(this.page==='confirmacion'&&!this.datos.reservas().length){void this.router.navigateByUrl('/reserva');}
    if(['mapa','mesa'].includes(this.page)&&!this.datos.reservaPendiente().fecha){void this.router.navigateByUrl('/reserva');}
    if(this.page==='mesa'&&!this.datos.mesaElegida()){void this.router.navigateByUrl('/mapa');}
    if(this.page==='reserva'){const u=this.datos.usuarioActual();if(u)this.datos.reservaPendiente.update(d=>({...d,nombreContacto:d.nombreContacto||u.nombre,telefonoContacto:d.telefonoContacto||u.telefono||''}));}}
  encontrar(id:number):Producto|undefined{return this.datos.productos().find(p=>p.id===id);}
  actualizarReserva(key:'fecha'|'hora'|'zona'|'nombreContacto'|'telefonoContacto',value:string):void{this.datos.reservaPendiente.update(x=>({...x,[key]:value}));}
  personas(delta:number):void{this.datos.reservaPendiente.update(x=>({...x,personas:Math.min(12,Math.max(1,x.personas+delta))}));}
  async consultarMesa(){if(this.enviando())return;this.enviando.set(true);try{const d=this.datos.reservaPendiente();periodoReserva(d.fecha,d.hora);normalizarTelefono(d.telefonoContacto);if(d.nombreContacto.trim().length<2)throw new Error('Introduce un nombre de contacto.');if(!this.datos.apiDisponible())throw new Error('No hay conexión con el servidor.');this.datos.mesaElegida.set(null);await this.datos.consultarDisponibilidad();await this.router.navigateByUrl('/mapa');}catch(e){this.alertar(errorMensaje(e));}finally{this.enviando.set(false);}}
  async confirmarReserva(){if(this.enviando())return;this.enviando.set(true);this.aviso.set('');try{const r=await this.datos.guardarReserva();this.datos.notificacion.set('Solicitud de reserva registrada. Folio '+r.id+'.');await this.router.navigateByUrl('/confirmacion');}catch(e){this.alertar(errorMensaje(e));}finally{this.enviando.set(false);}}
  continuarPedido():void{if(this.datos.cantidadCarrito())this.router.navigateByUrl('/finalizar');}
  async finalizarPedido(){if(this.enviando())return;this.enviando.set(true);try{const p=await this.datos.confirmarPedido();this.alertar('Pedido registrado. Folio '+p.pedido_id,'exito');}catch(e){this.alertar(errorMensaje(e));}finally{this.enviando.set(false);}}
  async enviarAcceso():Promise<void>{
    if(this.enviando())return;
    this.aviso.set('');
    this.enviando.set(true);
    try {
      if (this.page === 'registro') {
        if(this.password!==this.confirmacion)throw new Error('Las contraseñas no coinciden.');
        validarRegistro(this);
        if(!this.verificado||normalizarTelefono(this.telefono)!==this.telefonoVerificacion)throw new Error('Verifica tu teléfono por SMS primero.'); await this.datos.registrar({ nombre: this.nombre, correo: this.correo, telefono: this.telefono, password: this.password,smsSolicitud:this.solicitud });
      } else {
        await this.datos.login(this.telefono, this.password);
      }
      this.datos.notificacion.set(this.page==='registro'?'Cuenta creada correctamente.':'Sesión iniciada correctamente.');
      this.password='';this.confirmacion='';
      this.router.navigateByUrl(destinoRol(this.datos.usuarioActual()?.rol||'cliente'));
    } catch (err: any) {
      const msg = errorMensaje(err);
      this.alertar(msg);
    } finally {
      this.enviando.set(false);
    }
  }
}
