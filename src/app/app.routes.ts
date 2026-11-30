import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { ClienteComponent } from './pages/cliente.component';
import { PersonalComponent } from './pages/personal.component';
import { AdminComponent } from './pages/admin.component';
import { SistemaComponent } from './pages/sistema.component';
import { RestauranteService } from './services/restaurante.service';

const guard=(...roles:string[]):CanActivateFn=>async()=>{
  const service=inject(RestauranteService),router=inject(Router);
  const user=await service.verificarSesion();
  if(!user)return router.parseUrl('/personal/acceso');
  return roles.includes(user.rol)?true:router.parseUrl('/error/acceso-denegado');
};
const cliente=(page:string)=>({component:ClienteComponent,data:{page}});
const personal=(page:string,...roles:string[])=>({component:PersonalComponent,data:{page},...(roles.length?{canActivate:[guard(...roles)]}:{})});
const admin=(page:string)=>({component:AdminComponent,data:{page},canActivate:[guard('administrador')]});
export const routes:Routes=[
  {path:'',redirectTo:'bienvenida',pathMatch:'full'},
  {path:'bienvenida',...cliente('bienvenida')},{path:'inicio',...cliente('inicio')},{path:'carta',...cliente('carta')},
  {path:'bebidas',...cliente('bebidas')},{path:'detalle/:id',...cliente('detalle')},{path:'carrito',...cliente('carrito')},{path:'finalizar',...cliente('finalizar')},
  {path:'reserva',...cliente('reserva')},{path:'mapa',...cliente('mapa')},{path:'mesa/:id',...cliente('mesa')},
  {path:'confirmacion',...cliente('confirmacion')},{path:'acceso',...cliente('acceso')},{path:'registro',...cliente('registro')},
  {path:'perfil',...cliente('perfil')},{path:'reservas',...cliente('reservas')},{path:'pedidos',...cliente('pedidos')},
  {path:'personal/acceso',...personal('acceso')},{path:'personal/mesas',...personal('mesas','mesero','administrador')},{path:'personal/pedido',...personal('pedido','mesero','administrador')},
  {path:'personal/cocina',...personal('cocina','mesero','administrador')},{path:'personal/cobrar',...personal('cobrar','cajero','administrador')},{path:'personal/cierre',...personal('cierre','cajero','administrador')},
  {path:'admin/resumen',...admin('resumen')},{path:'admin/mesas',...admin('mesas')},{path:'admin/productos',...admin('productos')},
  {path:'admin/reservas',...admin('reservas')},{path:'admin/ventas',...admin('ventas')},
  {path:'recuperar',component:SistemaComponent,data:{page:'recuperar'}},{path:'identidad',redirectTo:'recuperar'},{path:'nueva-clave',redirectTo:'recuperar'},{path:'error/:tipo',component:SistemaComponent,data:{page:'error'}},
  {path:'**',redirectTo:'error/404'}
];
