import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RestauranteService } from '../services/restaurante.service';
import { errorMensaje, normalizarTelefono, validarPassword } from '../services/validation';
import { AlertaComponent } from '../components/alerta.component';
import { ActivatedRoute, RouterLink } from '@angular/router';

const estados:Record<string,{label:string;titulo:string;mensaje:string;boton:string;ruta:string}>={
  '404':{label:'ERROR 404 · NAVEGACIÓN',titulo:'Esta página no está aquí',mensaje:'Parece que la dirección que buscas ya no existe. Puedes volver y seguir explorando MesaCero.',boton:'Volver al inicio',ruta:'/inicio'},
  '500':{label:'ERROR 500 · SERVICIO',titulo:'Algo no salió como esperábamos',mensaje:'Estamos teniendo un inconveniente. Inténtalo nuevamente en unos momentos.',boton:'Volver al inicio',ruta:'/inicio'},
  'sin-conexion':{label:'CONEXIÓN INTERRUMPIDA',titulo:'Perdimos la conexión',mensaje:'Revisa tu conexión a internet y vuelve a intentarlo.',boton:'Volver al inicio',ruta:'/inicio'},
  'mesa-no-disponible':{label:'RESERVACIONES',titulo:'Esta mesa ya no está disponible',mensaje:'Alguien más eligió esta mesa. Puedes consultar otra opción.',boton:'Elegir otra mesa',ruta:'/mapa'},
  'producto-agotado':{label:'CARTA',titulo:'Este platillo se ha agotado',mensaje:'Explora otros sabores de nuestra carta.',boton:'Volver a la carta',ruta:'/carta'},
  'pedido-no-confirmado':{label:'PEDIDOS',titulo:'No pudimos confirmar tu pedido',mensaje:'Conserva tu selección e inténtalo nuevamente.',boton:'Ver mi pedido',ruta:'/carrito'},
  'cobro-no-confirmado':{label:'PAGOS',titulo:'No pudimos confirmar el cobro',mensaje:'Consulta al personal antes de intentar nuevamente.',boton:'Volver al salón',ruta:'/personal/mesas'},
  'sesion-expirada':{label:'ERROR 401 · SESIÓN',titulo:'Tu sesión ha terminado',mensaje:'Por seguridad, inicia sesión nuevamente.',boton:'Iniciar sesión',ruta:'/acceso'},
  'acceso-denegado':{label:'ERROR 403 · ACCESO',titulo:'No tienes acceso a esta sección',mensaje:'Comprueba tu cuenta o vuelve a la página principal.',boton:'Volver al inicio',ruta:'/inicio'},
  'sin-reservas':{label:'RESERVACIONES',titulo:'Aún no tienes reservaciones',mensaje:'Explora nuestras mesas y reserva tu lugar.',boton:'Reservar ahora',ruta:'/reserva'},
  'credenciales':{label:'IDENTIFICACIÓN',titulo:'Revisa tus datos de acceso',mensaje:'No pudimos verificar las credenciales. Puedes intentarlo otra vez.',boton:'Volver a iniciar sesión',ruta:'/acceso'},
  'campos':{label:'FORMULARIO',titulo:'Faltan datos obligatorios',mensaje:'Comprueba los campos señalados y vuelve a intentarlo.',boton:'Volver al formulario',ruta:'/registro'}
};

@Component({selector:'app-sistema',standalone:true,imports:[RouterLink,FormsModule,AlertaComponent],template:`
  @if(page==='error'){
    <div class="glass error-card"><span class="eyebrow">{{estado.label}}</span><h1>{{estado.titulo}}</h1><p>{{estado.mensaje}}</p><a class="btn primary" [routerLink]="estado.ruta">{{estado.boton}}</a></div>
  }@else{
    <div class="page-heading"><span class="eyebrow">RECUPERAR ACCESO</span><h1>Recuperar contraseña</h1><p>Verifica el teléfono registrado en tu cuenta para establecer una contraseña nueva.</p></div><form class="glass form-panel" (ngSubmit)="guardar()"><label for="tel-reset">TELÉFONO REGISTRADO</label><input id="tel-reset" name="telefono" type="tel" autocomplete="tel" maxlength="25" [disabled]="ocupado()" [ngModel]="telefono" (ngModelChange)="cambiarTelefono($event)"><button type="button" class="btn secondary" [disabled]="ocupado()||terminado()" (click)="enviar()">{{solicitud?'Solicitar otro código':'Enviar SMS'}}</button>@if(solicitud&&!verificado){<label for="otp-reset">CÓDIGO SMS</label><input id="otp-reset" name="codigo" [(ngModel)]="codigo" maxlength="6" inputmode="numeric" autocomplete="one-time-code"><button type="button" class="btn secondary" [disabled]="ocupado()" (click)="comprobar()">Verificar código</button>}@if(verificado&&!terminado()){<p role="status">Teléfono verificado.</p><label for="clave-reset">NUEVA CONTRASEÑA</label><input id="clave-reset" name="password" type="password" autocomplete="new-password" maxlength="128" [(ngModel)]="password"><label for="confirmar-reset">CONFIRMA LA CONTRASEÑA</label><input id="confirmar-reset" name="confirmacion" type="password" autocomplete="new-password" maxlength="128" [(ngModel)]="confirmacion"><p class="form-note">Al menos 8 caracteres, con letras y números.</p><button class="btn primary" [disabled]="ocupado()" type="submit">Actualizar contraseña</button>}@if(ocupado()){<p role="status">Procesando…</p>}<a class="btn secondary" routerLink="/acceso">Volver al inicio de sesión</a></form>@if(aviso()){<app-alerta [mensaje]="aviso()" [tipo]="tipo()" (cerrado)="aviso.set('')"/>}
  }
`})
export class SistemaComponent{
  private ruta=inject(ActivatedRoute);private datos=inject(RestauranteService);
  telefono='';codigo='';solicitud='';password='';confirmacion='';verificado=false;telefonoVerificacion='';
  readonly ocupado=signal(false);readonly terminado=signal(false);readonly aviso=signal('');readonly tipo=signal<'error'|'exito'|'info'>('error');
  cambiarTelefono(v:string){this.telefono=v;this.codigo='';this.solicitud='';this.verificado=false;this.telefonoVerificacion='';this.terminado.set(false);}
  private async ejecutar(fn:()=>Promise<void>,mensaje:string){if(this.ocupado())return;this.ocupado.set(true);try{await fn();this.tipo.set('exito');this.aviso.set(mensaje);}catch(e){this.tipo.set('error');this.aviso.set(errorMensaje(e));}finally{this.ocupado.set(false);}}
  enviar(){return this.ejecutar(async()=>{const t=normalizarTelefono(this.telefono);this.verificado=false;this.solicitud='';this.codigo='';this.solicitud=await this.datos.enviarCodigo(t,'recuperacion');this.telefonoVerificacion=t;},'Código enviado por SMS.');}
  comprobar(){return this.ejecutar(async()=>{if(normalizarTelefono(this.telefono)!==this.telefonoVerificacion)throw new Error('El teléfono cambió. Solicita otro código.');await this.datos.verificarCodigo(this.solicitud,this.codigo);this.verificado=true;this.codigo='';},'Teléfono verificado. Introduce tu nueva contraseña.');}
  guardar(){return this.ejecutar(async()=>{if(this.terminado()||!this.verificado||normalizarTelefono(this.telefono)!==this.telefonoVerificacion)throw new Error('Verifica el teléfono primero.');validarPassword(this.password);if(this.password!==this.confirmacion)throw new Error('Las contraseñas no coinciden.');await this.datos.recuperar(this.telefono,this.solicitud,this.password);this.password='';this.confirmacion='';this.solicitud='';this.verificado=false;this.terminado.set(true);},'Contraseña actualizada. Inicia sesión con la nueva contraseña.');}
  readonly page=this.ruta.snapshot.data['page'] as string;
  readonly estado=estados[this.ruta.snapshot.paramMap.get('tipo')??'404']??estados['404'];
}
