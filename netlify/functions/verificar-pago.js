const MP_TOKEN = process.env.MP_ACCESS_TOKEN || 'APP_USR-5948561016629947-042709-8234f9d46d2db8b086f7211c567be26c-567015851';

const json = (statusCode, obj) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  body: JSON.stringify(obj)
});

/* Dice si un participante tiene un pago APROBADO en MercadoPago.
   La página lo usa al volver del pago para mostrar el cartel de "pago confirmado". */
exports.handler = async (event) => {
  const id = String((event.queryStringParameters || {}).id || '');
  if (!/^MOTO-[A-Z0-9]{4,10}$/.test(id)) return json(400, { pagado: false });

  try {
    const r = await fetch(
      'https://api.mercadopago.com/v1/payments/search?external_reference=' + encodeURIComponent(id),
      { headers: { 'Authorization': 'Bearer ' + MP_TOKEN } }
    );
    const j = await r.json();
    const pagado = Array.isArray(j.results) && j.results.some(p => p.status === 'approved');
    return json(200, { pagado });
  } catch (err) {
    return json(500, { pagado: false });
  }
};
