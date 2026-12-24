# Al pase

Salón, cocina y caja de un restaurante en una sola app para celular. Los aparatos se sincronizan entre sí por la red del local y siguen tomando pedidos aunque se corte la conexión.

<p>
  <img src="capturas/salon.webp" width="24%" alt="Salón con las mesas pintadas según lo que necesitan">
  <img src="capturas/mesa.webp" width="24%" alt="Carta de una mesa con los platos bloqueados por alergia">
  <img src="capturas/cocina.webp" width="24%" alt="Comandas de cocina con el momento de empezar cada plato">
  <img src="capturas/caja.webp" width="24%" alt="Cuenta dividida por persona">
</p>

## Qué resuelve

- **Que toda la mesa coma a la vez.** La cocina no ve una lista de platos: ve cuándo empezar cada uno para que salgan juntos, según lo que demora y los puestos libres de cada estación.
- **Alergias por persona.** Si la persona 2 es alérgica a los mariscos, esos platos quedan bloqueados para ella y también lo que se pide para compartir.
- **Mesas que avisan.** El color dice qué falta: recoger, marchar el siguiente tiempo o tomar el pedido.
- **Dividir la cuenta.** Todo junto, en partes iguales o cada quien lo suyo, sin perder ni un céntimo en el redondeo.
- **Una carta que se entiende.** Los 18 platos están hechos en 3D con código y se pueden girar; 13 llevan además una foto real. Quien viene a comer marca lo que no puede comer y la carta se lo advierte. Con `?carta` en la dirección se ve solo la carta, lista para el código QR de la mesa.
- **Corregir sin borrar.** Cambiar de mesa, devolver al fuego un plato marcado listo por error y cobrar solo la diferencia si alguien pide algo más después de pagar.
- **Trabajar sin conexión.** Cada celular anota en su propia bitácora y se pone al día cuando vuelve la red.

## Probarlo

```bash
npm install
npm run dev
```

Abre con un servicio de muestra. Para ver la sincronización, abre la misma dirección en dos pestañas: una en Salón y otra en Cocina. El botón **Adelantar 3 min** mueve el reloj.

### En un local, con varios celulares

```bash
npm run build
npm run sala
```

El servidor muestra una dirección con una clave. Los celulares conectados a la misma red wifi la abren y comparten las mismas mesas. Lo anotado queda en `sala.jsonl`. Se necesita Node 22.18 o más nuevo.

## Cómo está hecho

Nada se sobrescribe: cada acción es un hecho que se agrega a una bitácora (`abrir`, `pedir`, `marchar`, `listo`, `pagar`). El estado de las mesas se reconstruye leyendo los hechos en orden.

- Cada aparato numera sus hechos y lleva un reloj lógico, así todos llegan al mismo orden aunque los mensajes lleguen repetidos o desordenados.
- Al conectarse, dos aparatos comparan hasta qué número tiene cada uno y se mandan solo lo que falta.
- El mismo protocolo funciona entre pestañas (BroadcastChannel) y entre celulares (WebSocket).

```bash
npm test
```

Las pruebas mezclan hechos al azar entre varios aparatos y comprueban que todos terminan iguales, que la cocina nunca usa más puestos de los que tiene, que el servidor recupera lo anotado después de una caída y que en los platos 3D nada atraviesa la loza ni pasa del borde.

### Seguridad del servidor

Todo lo que llega se valida campo por campo antes de guardarse. La clave se bloquea un minuto tras ocho intentos fallidos, solo se aceptan conexiones desde la misma página, hay tope de aparatos y de mensajes, y las páginas salen con una política que no deja cargar nada de fuera.

### Platos 3D

`src/platos3d/recetas3d.ts` arma cada plato con piezas de `cocina3d.ts`. Después de cambiar uno, abre `/herramientas/miniaturas.html?guardar` con `npm run dev` para rehacer las imágenes de `public/platos`. En equipos lentos la carta baja la resolución o se queda con la imagen fija.

## Lo que no hace

- No emite comprobantes ni se conecta con un POS: registra el medio de pago, no cobra.
- La clave de la sala protege contra curiosos en la misma red, pero el tráfico va sin cifrar. Para usarlo fuera del local hace falta HTTPS.
- Sin HTTPS el celular no guarda la app para abrirla sin red. Si ya está abierta, sigue funcionando.

## Fotos

Son de Wikimedia Commons, con licencia libre. Autoría, licencia y enlace están en `src/datos/fotos.ts` y se muestran junto a cada foto.

## Licencia

MIT
