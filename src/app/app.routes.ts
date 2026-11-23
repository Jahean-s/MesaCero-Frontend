import { Routes } from '@angular/router';
import { ClienteComponent } from './pages/cliente.component';
import { PersonalComponent } from './pages/personal.component';
import { AdminComponent } from './pages/admin.component';
import { SistemaComponent } from './pages/sistema.component';
import { rolesGuard } from './services/auth.guard';

const cliente=(page:string)=>({component:ClienteComponent,data:{page}});
/** Pantallas del personal: la guardia confirma sesión y rol (el servidor vuelve a validar en cada llamada). */
const personal=(page:string,roles:string[])=>({component:PersonalComponent,data:{page,roles},canActivate:[rolesGuard]});
const admin=(page:string)=>({component:AdminComponent,data:{page,roles:['administrador']},canActivate:[rolesGuard]});
const TODO_PERSONAL=['mesero','cajero','administrador'];
export const routes:Routes=[
  {path:'',redirectTo:'bienvenida',pathMatch:'full'},
  {path:'bienvenida',...cliente('bienvenida')},{path:'inicio',...cliente('inicio')},{path:'carta',...cliente('carta')},
  {path:'bebidas',...cliente('bebidas')},{path:'detalle/:id',...cliente('detalle')},{path:'carrito',...cliente('carrito')},{path:'finalizar',...cliente('finalizar')},
  {path:'reserva',...cliente('reserva')},{path:'mapa',...cliente('mapa')},{path:'mesa/:id',...cliente('mesa')},
  {path:'confirmacion',...cliente('confirmacion')},{path:'acceso',...cliente('acceso')},{path:'registro',...cliente('registro')},
  {path:'perfil',...cliente('perfil')},{path:'reservas',...cliente('reservas')},{path:'pedidos',...cliente('pedidos')},
  {path:'personal/acceso',component:PersonalComponent,data:{page:'acceso'}},
  {path:'personal/mesas',...personal('mesas',TODO_PERSONAL)},
  {path:'personal/pedido',...personal('pedido',['mesero','administrador'])},
  {path:'personal/cocina',...personal('cocina',['mesero','administrador'])},
  {path:'personal/cobrar',...personal('cobrar',['cajero','administrador'])},
  {path:'personal/cierre',...personal('cierre',['cajero','administrador'])},
  {path:'admin/resumen',...admin('resumen')},{path:'admin/mesas',...admin('mesas')},{path:'admin/productos',...admin('productos')},
  {path:'admin/reservas',...admin('reservas')},{path:'admin/ventas',...admin('ventas')},{path:'admin/personal',...admin('personal')},
  {path:'recuperar',component:SistemaComponent,data:{page:'recuperar'}},
  {path:'restablecer-contrasena',component:SistemaComponent,data:{page:'restablecer'}},
  {path:'identidad',redirectTo:'recuperar',pathMatch:'full'},{path:'nueva-clave',redirectTo:'recuperar',pathMatch:'full'},
  {path:'error/:tipo',component:SistemaComponent,data:{page:'error'}},
  {path:'**',redirectTo:'bienvenida'}
];
