import { Component, inject } from '@angular/core';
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

@Component({selector:'app-sistema',standalone:true,imports:[RouterLink],template:`
  @if(page==='error'){
    <div class="glass error-card"><span class="eyebrow">{{estado.label}}</span><h1>{{estado.titulo}}</h1><p>{{estado.mensaje}}</p><a class="btn primary" [routerLink]="estado.ruta">{{estado.boton}}</a></div>
  }@else{
    <div class="page-heading"><span class="eyebrow">RECUPERAR ACCESO</span><h1>Recuperar contraseña</h1><p>La recuperación automática todavía no está habilitada en el servidor.</p></div><div class="glass form-panel"><p>Solicita asistencia al administrador del restaurante. No se enviarán códigos ni se cambiará tu contraseña desde esta pantalla.</p><a class="btn primary" routerLink="/acceso">Volver al inicio de sesión</a></div>
  }
`})
export class SistemaComponent{
  private ruta=inject(ActivatedRoute);
  readonly page=this.ruta.snapshot.data['page'] as string;
  readonly estado=estados[this.ruta.snapshot.paramMap.get('tipo')??'404']??estados['404'];
}
