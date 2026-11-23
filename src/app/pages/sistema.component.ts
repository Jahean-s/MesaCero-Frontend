import { Component, inject, signal } from '@angular/core';
import { RestauranteService } from '../services/restaurante.service';
import { mensajeError } from '../services/errores';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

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

@Component({selector:'app-sistema',standalone:true,imports:[FormsModule,RouterLink],template:`
  @if(page==='error'){
    <div class="glass error-card"><span class="eyebrow">{{estado.label}}</span><h1>{{estado.titulo}}</h1><p>{{estado.mensaje}}</p><a class="btn primary" [routerLink]="estado.ruta">{{estado.boton}}</a></div>
  }@else if(page==='recuperar'){
    <div class="page-heading"><span class="eyebrow">RECUPERAR ACCESO</span><h1>¿Olvidaste tu contraseña?</h1><p>Escribe el correo de tu cuenta y te enviaremos un enlace para crear una nueva.</p></div>
    <form class="glass form-panel recovery-card" (ngSubmit)="solicitar()">
      <label for="correo">CORREO ELECTRÓNICO</label><input id="correo" type="email" name="correo" [(ngModel)]="correo" placeholder="correo@ejemplo.com" required maxlength="180">
      <p class="form-note">Por seguridad, la respuesta es la misma exista o no una cuenta con ese correo. El enlace vence en 30 minutos y solo funciona una vez.</p>
      <button type="submit" class="btn primary" [disabled]="enviando()||enviado()">{{enviando()?'Enviando...':'Enviar enlace'}}</button>
      @if(aviso()){<p class="feedback" role="status">{{aviso()}}</p>}
    </form><a class="btn secondary bottom-action" routerLink="/acceso">Volver</a>
  }@else{
    <div class="page-heading"><span class="eyebrow">RECUPERAR ACCESO</span><h1>Crea una nueva contraseña</h1><p>Entre 10 y 128 caracteres.</p></div>
    @if(!token){
      <div class="glass form-panel"><p>Este enlace no trae el código de recuperación. Pide uno nuevo.</p><a class="btn primary" routerLink="/recuperar">Pedir un enlace nuevo</a></div>
    }@else{
      <form class="glass form-panel recovery-card" (ngSubmit)="restablecer()">
        <label for="nueva">NUEVA CONTRASEÑA</label><input id="nueva" type="password" name="nueva" [(ngModel)]="nueva" minlength="10" maxlength="128" required autocomplete="new-password">
        <label for="repite">REPITE LA CONTRASEÑA</label><input id="repite" type="password" name="repite" [(ngModel)]="repite" minlength="10" maxlength="128" required autocomplete="new-password">
        <button type="submit" class="btn primary" [disabled]="enviando()||enviado()">{{enviando()?'Guardando...':'Cambiar contraseña'}}</button>
        @if(aviso()){<p class="feedback" role="status">{{aviso()}}</p>}
        @if(enviado()){<a class="btn secondary" routerLink="/acceso">Iniciar sesión</a>}
      </form>
    }
  }
`})
export class SistemaComponent{
  private ruta=inject(ActivatedRoute);private datos=inject(RestauranteService);
  readonly page=this.ruta.snapshot.data['page'] as string;
  readonly estado=estados[this.ruta.snapshot.paramMap.get('tipo')??'404']??estados['404'];
  readonly token=this.ruta.snapshot.queryParamMap.get('token')??'';
  readonly aviso=signal('');readonly enviando=signal(false);readonly enviado=signal(false);
  correo='';nueva='';repite='';

  async solicitar():Promise<void>{
    if(!this.correo.trim())return;
    this.aviso.set('');this.enviando.set(true);
    try{this.aviso.set(await this.datos.solicitarRecuperacion(this.correo.trim()));this.enviado.set(true);}
    catch(err){this.aviso.set(mensajeError(err));}
    finally{this.enviando.set(false);}
  }

  async restablecer():Promise<void>{
    this.aviso.set('');
    if(this.nueva.length<10||this.nueva.length>128){this.aviso.set('La contraseña debe tener entre 10 y 128 caracteres.');return;}
    if(this.nueva!==this.repite){this.aviso.set('Las contraseñas no coinciden.');return;}
    this.enviando.set(true);
    try{this.aviso.set(await this.datos.restablecerContrasena(this.token,this.nueva));this.enviado.set(true);this.nueva=this.repite='';}
    catch(err){this.aviso.set(mensajeError(err,'No se pudo cambiar la contraseña.'));}
    finally{this.enviando.set(false);}
  }
}
