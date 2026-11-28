const MP_TOKEN = process.env.MP_ACCESS_TOKEN || 'APP_USR-5948561016629947-042709-8234f9d46d2db8b086f7211c567be26c-567015851';

/* Precios fijados en el servidor: el navegador NO decide cuánto se paga. */
const PRECIOS = { '8 Chances': 3500, '16 Chances': 6000, '45 Chances': 15000 };

const limpiar = (v, max = 120) => String(v == null ? '' : v).trim().slice(0, max);
const json = (statusCode, obj) => ({ statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) });

exports.handler = async (event) => {
  /* Acepta POST (JSON) y también GET con parámetros, por compatibilidad */
  let p = event.queryStringParameters || {};
  if (event.httpMethod === 'POST') {
    try { p = JSON.parse(event.body || '{}'); } catch (e) { return json(400, { error: 'Datos inválidos' }); }
  }

  const id     = limpiar(p.id, 20);
  const opcion = limpiar(p.opcion, 30);
  const email  = limpiar(p.email, 120);
  const monto  = PRECIOS[opcion];

  if (!/^MOTO-[A-Z0-9]{4,10}$/.test(id) || !monto || !email) {
    return json(400, { error: 'Datos inválidos' });
  }

  try {
    const resp = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + MP_TOKEN,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        items: [{
          title: opcion + ' — Gran Sorteo Honda Wave 110 y Guerrero Plus 125 0km',
          quantity: 1,
          unit_price: monto,
          currency_id: 'ARS'
        }],
        payer: { email },
        external_reference: id,
        /* Datos del participante: se guardan en el pedido y los usa el aviso de pago aprobado */
        metadata: {
          nombre:    limpiar(p.nombre),
          apellido:  limpiar(p.apellido),
          email,
          telefono:  limpiar(p.telefono, 40),
          localidad: limpiar(p.localidad),
          instagram: limpiar(p.instagram),
          opcion,
          monto:     '$' + monto.toLocaleString('es-AR'),
          fecha:     limpiar(p.fecha, 40)
        },
        back_urls: {
          success: 'https://www.carensorteos.com/?pagado=1&id=' + id,
          failure: 'https://www.carensorteos.com',
          pending: 'https://www.carensorteos.com'
        },
        auto_return: 'approved',
        notification_url: 'https://www.carensorteos.com/.netlify/functions/ipn-mp'
      })
    });

    const pref = await resp.json();

    if (!pref.init_point) {
      return json(500, { error: 'MP error' });
    }

    return json(200, { url: pref.init_point });
  } catch (err) {
    return json(500, { error: err.message });
  }
};
