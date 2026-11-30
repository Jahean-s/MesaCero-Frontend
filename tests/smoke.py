"""Browser acceptance tests against an isolated fake API (never writes to the shared database).
Prerequisites: Python playwright, cryptography, Chromium. Run npm run build, then
python tests/smoke.py from the repository root.
"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json, base64, os, datetime
from playwright.sync_api import sync_playwright
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa, padding
ROOT=Path(__file__).resolve().parents[1]
os.chdir(ROOT/'dist/mesa-cero-frontend/browser')
class Handler(SimpleHTTPRequestHandler):
 def do_GET(self):
  if not Path(self.translate_path(self.path)).exists(): self.path='/index.html'
  super().do_GET()
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
public=base64.b64encode(key.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)).decode()
role='cliente'
fail_reserva=True
posts=[]
errors=[]
cuentas=[]; detalles=[]; turnos=[]; productos=[{"id":7,"nombre":"Tlayuda de prueba","precio":185,"disponible":True,"activo":True,"categoria_id":1}]
def user(r):return {'id':1,'nombre':'Usuario Prueba','correo':'prueba@example.test','telefono':'9511234567','rol':r}
def handle(route):
 global role
 req=route.request;path=req.url.split('/mesacero-api/api')[1];status=200
 headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'content-type,authorization','Access-Control-Allow-Methods':'GET,POST,PUT,OPTIONS'}
 if req.method=='OPTIONS':route.fulfill(status=204,headers=headers);return
 if req.method=='POST':posts.append((path,req.post_data_json))
 if path=='/catalogo':data=[{'id':7,'nombre':'Tlayuda de prueba','precio':185,'categoria':'Oaxaqueños','descripcion':'Demo de prueba automatizada','foto':'assets/tlayuda.png','disponible':True}]
 elif path=='/estado-mesas':data=[{'id':6,'numero':2,'capacidad':4,'zona':'Salon interior','fueraServicio':False,'estado':'disponible'}]
 elif path=='/auth/public-key':data={'algorithm':'RSA-OAEP','hash':'SHA-256','publicKey':public}
 elif path in ['/auth/login','/auth/register']:
  body=req.post_data_json;assert 'password' not in body
  decoded=key.decrypt(base64.b64decode(body['encryptedPassword']),padding.OAEP(mgf=padding.MGF1(hashes.SHA256()),algorithm=hashes.SHA256(),label=None)).decode()
  assert decoded=='Demo2026Test'
  if body.get('identificador')=='error@example.test':status=503;data={'error':'Falló'}
  else:
   if path=='/auth/register':assert body['telefono']=='9511234567';status=201
   data={'token':'token-'+role,'usuario':user(role)}
 elif path=='/auth/me':
  token=req.headers.get('authorization','')
  if not token.startswith('Bearer token-'):status=401;data={'error':'No autorizado'}
  else:data=user(token.removeprefix('Bearer token-'))
 elif path=='/reservas':
  if fail_reserva:status=409;data={'error':'Mesa ocupada para ese horario'}
  else:status=201;data={'id':123,'estado':'pendiente'}
 elif path=='/admin/reportes?vista=vw_dashboard_resumen':data=[{'mesas_totales':6,'mesas_libres':5,'mesas_ocupadas':1,'mesas_reservadas':0,'productos_publicados':7,'reservas_activas':1,'pedidos_registrados':2,'ventas_confirmadas':1234}]
 elif path=='/admin/comandas':
  body=req.post_data_json;assert body['mesaId']==6 and body['items']==[{'productoId':7,'cantidad':1}]
  data={'pedido_id':87,'mesa_id':6,'mesa_numero':2,'estado':'pendiente','total':185,'saldo':185,'pagado':0,'creado_en':'2026-11-30T20:00:00Z'}
  cuentas.append(data);detalles.append({'pedido_id':87,'producto_id':7,'producto_nombre':'Tlayuda de prueba','cantidad':1});status=201
 elif path.startswith('/admin/pedidos/'):
  cuentas[0]['estado']=req.post_data_json['estado'];data={'id':87}
 elif path=='/admin/reportes?vista=vw_cuenta_pedidos':data=cuentas
 elif path=='/admin/reportes?vista=vw_pedidos_detalle':data=detalles
 elif path.startswith('/admin/turnos-caja'):
  if req.method=='POST':
   assert req.post_data_json['apertura_efectivo']==300
   data={'id':42,'cajero_id':1,'estado':'abierto','apertura_efectivo':300,'cierre_declarado':None};turnos.append(data);status=201
  elif req.method=='PUT':
   assert req.post_data_json['cierre_declarado']==485
   turnos[0].update({'estado':'cerrado','cierre_declarado':485});data=turnos[0]
  else:data={'datos':turnos}
 elif path=='/admin/pagos':
  assert req.post_data_json=={'pedidoId':87,'monto':185,'metodo':'efectivo','turnoCajaId':42}
  cuentas[0].update({'saldo':0,'pagado':185});data={'id':99};status=201
 elif path.startswith('/admin/productos?'):data={'datos':productos}
 elif path=='/admin/productos/7':
  assert req.post_data_json['precio']==190;productos[0].update(req.post_data_json);data=productos[0]
 elif path=='/admin/reportes?vista=vw_cortes_caja':data=[{'turno_id':t['id'],'cajero_id':1,'estado':t['estado'],'efectivo_esperado':300+sum(c['pagado'] for c in cuentas),'diferencia':None if t['estado']=='abierto' else 0} for t in turnos]
 else:status=404;data={'error':'Ruta de prueba no configurada'}
 route.fulfill(status=status,headers=headers,content_type='application/json',body=json.dumps(data))
def check_text(p,t):p.get_by_text(t,exact=False).first.wait_for(timeout=8000)
def login(p,email):
 p.goto(base+'/personal/acceso');p.locator('#usuario').fill(email);p.locator('#pass').fill('Demo2026Test');p.get_by_role('button',name='Iniciar sesión').click()
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 p=browser.new_page(viewport={'width':390,'height':844})
 p.route('https://mesa-cero-api.onrender.com/**',handle)
 p.on('pageerror',lambda err:errors.append(str(err)))
 p.goto(base+'/admin/resumen');p.wait_for_url('**/personal/acceso')
 print('PASS visitante no entra al admin')
 login(p,'error@example.test');check_text(p,'El servidor no pudo');assert p.url.endswith('/personal/acceso')
 print('PASS fallo de login no concede acceso')
 p.goto(base+'/registro')
 p.locator('#nombre').fill('Usuario Prueba');p.locator('#correo').fill('prueba@example.test');p.locator('#telefono').fill('123');p.locator('#password').fill('Demo2026Test');p.locator('#confirmar').fill('Demo2026Test')
 p.get_by_role('button',name='Crear cuenta').click();check_text(p,'teléfono mexicano de 10 dígitos');assert not any(x[0]=='/auth/register' for x in posts)
 p.locator('#telefono').fill('+52 951 123 4567');p.locator('#confirmar').fill('Diferente12');p.get_by_role('button',name='Crear cuenta').click();check_text(p,'Las contraseñas no coinciden')
 p.locator('#confirmar').fill('Demo2026Test');p.get_by_role('button',name='Crear cuenta').click();p.wait_for_url('**/perfil');check_text(p,'Usuario Prueba')
 print('PASS validaciones y registro con RSA descifrado por fixture')
 p.goto(base+'/admin/resumen');p.wait_for_url('**/error/acceso-denegado')
 print('PASS cliente no entra al admin')
 p.goto(base+'/reserva');p.get_by_text('API CONECTADA',exact=True).wait_for(state='attached')
 p.locator('#fecha').fill((datetime.date.today()+datetime.timedelta(days=1)).isoformat());p.locator('#hora').fill('23:30');p.locator('#contacto').fill('Usuario Prueba');p.locator('#contactotel').fill('9511234567')
 p.get_by_role('button',name='Consultar disponibilidad').click();p.wait_for_url('**/mapa');p.locator('.map-table').first.click();p.get_by_role('button',name='Continuar con mesa elegida').click();p.wait_for_url('**/mesa/6');p.get_by_role('button',name='Solicitar reservación').click();check_text(p,'Mesa ocupada para ese horario');assert '/mesa/6' in p.url
 fail_reserva=False
 p.get_by_role('button',name='Solicitar reservación').click();p.wait_for_url('**/confirmacion');check_text(p,'123')
 payload=[x[1] for x in posts if x[0]=='/reservas'][-1];assert (datetime.datetime.fromisoformat(payload['fin'])-datetime.datetime.fromisoformat(payload['inicio'])).total_seconds()==7200
 print('PASS reserva rechazada no muestra confirmación; folio real de fixture y fecha cruzando medianoche')
 p.goto(base+'/perfil');p.get_by_role('button',name='Cerrar sesión').click()
 for role,destination,blocked in [('mesero','/personal/mesas','/personal/cobrar'),('cajero','/personal/cobrar','/personal/pedido'),('administrador','/admin/resumen',None)]:
  login(p,'personal@example.test');p.wait_for_url('**'+destination)
  if blocked:p.goto(base+blocked);p.wait_for_url('**/error/acceso-denegado')
  else:check_text(p,'1,234.00')
  if role=='mesero':
   p.goto(base+'/personal/mesas');p.locator('.staff-table').first.click();p.wait_for_url('**/personal/pedido')
   p.locator('.inline-qty button').last.click();p.get_by_role('button',name='Enviar comanda',exact=False).click();p.wait_for_url('**/personal/cocina');check_text(p,'Pedido #87')
   p.get_by_role('button',name='Marcar en_preparacion').click();check_text(p,'Estado registrado.')
   print('PASS creación y transición de comanda')
  elif role=='cajero':
   p.goto(base+'/personal/cierre');p.locator('#apertura').fill('300');p.get_by_role('button',name='Abrir turno').click();check_text(p,'Turno abierto.')
   p.goto(base+'/personal/cobrar');p.locator('#pedido-cobro').select_option(index=1)
   p.once('dialog',lambda d:d.accept());p.get_by_role('button',name='Registrar pago recibido').click();check_text(p,'Pago registrado.')
   p.goto(base+'/personal/cierre');p.locator('#monto').fill('485');p.once('dialog',lambda d:d.accept());p.get_by_role('button',name='Cerrar turno').click();check_text(p,'Turno cerrado.')
   print('PASS caja: apertura, pago con saldo, cierre')
  else:
   p.goto(base+'/admin/productos');p.locator('input[type=number]').first.fill('190');p.get_by_role('button',name='Guardar').click();check_text(p,'Producto actualizado')
   print('PASS actualización de catálogo administrativo')
  p.goto(base+'/perfil');p.get_by_role('button',name='Cerrar sesión').click()
  print('PASS rol '+role)
 assert not errors,errors
 print('PASS sin excepciones de navegador')
 browser.close()
server.shutdown()
