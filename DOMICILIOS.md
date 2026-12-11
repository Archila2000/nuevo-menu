# Domicilios · Café del Cedro

| Archivo | Para quién | Qué hace |
|---|---|---|
| `domicilios.html` | Clientes | Carta con fotos, carrito, datos de entrega y seguimiento del pedido |
| `cafe.html` | Café y domiciliarios | Tablero de pedidos con sonido, vista del domiciliario, productos y ajustes (con contraseña) |
| `domicilios.js` / `domicilios.css` | — | Código y estilos compartidos; aquí está la carta base (`CARTA_BASE`) |
| `firebase-config.js` | — | Conexión con la base de datos (vacía al principio) |
| `firestore.rules` | — | Reglas de seguridad para pegar en Firebase |

## Cómo funciona según la configuración

- **Sin Firebase, en tu computador** (abriendo el archivo o con `npx serve .`): modo de prueba. Abre `domicilios.html` en una pestaña y `cafe.html` en otra: los pedidos pasan de una a otra, pero solo en ese navegador.
- **Sin Firebase, publicado en internet**: la tienda funciona y cada pedido se envía **por WhatsApp** al número del café (3166482127). El panel del café pide configurar Firebase.
- **Con Firebase**: los pedidos llegan al instante al panel del café, el cliente ve el estado de su pedido y el domiciliario ve sus entregas.

## Conectar Firebase (una sola vez, ~15 minutos, plan gratuito)

1. Entra a <https://console.firebase.google.com> y crea un proyecto (por ejemplo `cafe-del-cedro`). Puedes desactivar Google Analytics.
2. **Firestore Database** → *Crear base de datos* → modo **producción** → ubicación `southamerica-east1` (São Paulo) o `us-east1`.
3. **Authentication** → *Comenzar* → activa **Correo electrónico/contraseña**. Luego en *Usuarios* → *Agregar usuario* crea la cuenta del café (y otra para los domiciliarios si quieres).
4. **Firestore Database → Reglas**: pega el contenido de `firestore.rules`, **cambia los correos** de `esDelCafe()` por los que creaste en el paso 3 y pulsa *Publicar*.
5. **Configuración del proyecto** (ícono ⚙️) → *Tus apps* → ícono web `</>` → registra la app (sin Hosting). Copia el objeto `firebaseConfig` y pégalo en `firebase-config.js` en lugar de `null`.
6. **Authentication → Configuración → Dominios autorizados**: agrega el dominio donde publicas la carta (el de Vercel, por ejemplo `nuevo-menu.vercel.app`, y tu dominio propio si tienes uno).
7. Abre `cafe.html`, entra con la cuenta del café y:
   - en **Productos**, pulsa **Subir carta** (copia la carta base a la base de datos);
   - en **Ajustes**, revisa zonas y costos de domicilio, pedido mínimo, horario y la **calle y carrera más alta del pueblo**, y pulsa **Guardar**.

### Verificación de direcciones

- **Casco urbano**: la dirección debe escribirse con nomenclatura (`Calle 24 # 10-15`, `Cra 9 #23-40`…). Se rechaza si no tiene ese formato o si la calle/carrera pasa de los límites de Ajustes (es decir, no existe en Charalá). La tienda la guarda ya ordenada.
- **Alrededores y veredas** (zonas cuyo nombre dice «alrededores», «vereda» o «rural»): la dirección es opcional y basta un punto de referencia.

## Uso diario

- En el café, deja `cafe.html` abierto en un celular o computador y pulsa **🔔 Activar sonido y avisos** cada vez que abras la página. Suena con cada pedido nuevo y repite cada 30 segundos mientras haya pedidos sin atender.
- Si un pedido trae precios que no coinciden con la carta, el tablero lo marca en rojo para revisarlo antes de aceptarlo.
- Los domiciliarios abren `cafe.html` → **Domiciliario**, escriben su nombre y toman los pedidos listos.

## Límites conocidos

- Los avisos solo suenan con el panel abierto (no hay notificaciones cuando el celular está bloqueado y la página cerrada).
- Las fotos de productos nuevos deben estar en la carpeta del repositorio o en una dirección de internet.
- La dirección para Google Maps asume Charalá, Santander (`cafe.html`, función `renderReparto`).
