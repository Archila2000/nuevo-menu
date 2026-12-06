/* Configuración de Firebase para los domicilios.
 *
 * Mientras esto sea null:
 *   - en tu computador (archivo abierto directo o localhost) todo funciona en "modo de prueba",
 *     con los datos guardados solo en ese navegador;
 *   - publicado en internet, la tienda envía cada pedido al WhatsApp del café.
 *
 * Para recibir los pedidos en tiempo real, pega aquí la configuración de tu proyecto de Firebase
 * (Consola de Firebase → Configuración del proyecto → Tus apps → Web). Los pasos están en DOMICILIOS.md.
 * Estos datos no son secretos: la seguridad la ponen las reglas de firestore.rules.
 */
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyBuOjaO_HuHqPAoJtlMKMqxnUmizQs7N8s",
  authDomain: "cafe-del-cedro.firebaseapp.com",
  projectId: "cafe-del-cedro",
  storageBucket: "cafe-del-cedro.firebasestorage.app",
  messagingSenderId: "990271538221",
  appId: "1:990271538221:web:42c4d91aa3804084aea4a4"
};

/* Ejemplo:
window.FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "cafe-del-cedro.firebaseapp.com",
  projectId: "cafe-del-cedro",
  storageBucket: "cafe-del-cedro.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abc123"
};
*/
