const MP_TOKEN = process.env.MP_ACCESS_TOKEN || 'APP_USR-5948561016629947-042709-8234f9d46d2db8b086f7211c567be26c-567015851';

/* Apps Script que guarda la fila en la planilla (el mismo que usa la página) */
const GAS_URL = 'https://script.google.com/macros/s/AKfycbyWOkFn97DFMsxmZxpzRWhh2xqIe46kKmMY0dh7JlpGXylxtHQT1pWm7WFW8_K3Y4-pcA/exec';

const PRECIOS = { '8 Chances': 3500, '16 Chances': 6000, '45 Chances': 15000 };

/* Aviso de MercadoPago: se ejecuta cuando cambia el estado de un pago.
   Solo si el pago está APROBADO (verificado contra MercadoPago) se escribe la fila. */
module.exports = async (req, res) => {
  try {
    const body = req.body || {};
    const q = req.query || {};
    const paymentId = (body.data && body.data.id) || q['data.id'] || (q.topic === 'payment' ? q.id : null);

    if (!paymentId) return res.status(200).send('OK');

    const resp = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { 'Authorization': `Bearer ${MP_TOKEN}` }
    });
    const pago = await resp.json();

    if (pago.status !== 'approved' || !pago.external_reference) {
      return res.status(200).send('OK');
    }

    const m = pago.metadata || {};
    const esperado = PRECIOS[m.opcion];

    /* Pagos sin datos de participante (no vienen de este flujo): se ignoran */
    if (!m.nombre || !esperado) {
      console.log('IPN: pago sin datos de participante', pago.id);
      return res.status(200).send('OK');
    }

    /* El monto realmente cobrado tiene que coincidir con el precio de la opción */
    if (Math.round(Number(pago.transaction_amount)) !== esperado) {
      console.error('IPN: monto no coincide', pago.id, pago.transaction_amount, esperado);
      return res.status(200).send('OK');
    }

    const r = await fetch(GAS_URL + '?' + new URLSearchParams({
      id:        pago.external_reference,
      fecha:     m.fecha || new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' }),
      nombre:    m.nombre,
      apellido:  m.apellido || '',
      email:     m.email || '',
      telefono:  m.telefono || '',
      localidad: m.localidad || '',
      instagram: m.instagram || '',
      opcion:    m.opcion,
      monto:     m.monto || '',
      estado:    '✅ Pagado'
    }).toString());

    /* Si la planilla no responde bien, devolvemos error para que MercadoPago reintente */
    if (!r.ok) {
      console.error('IPN: la planilla respondió', r.status);
      return res.status(500).send('Reintentar');
    }
  } catch (err) {
    console.error('IPN:', err);
    return res.status(500).send('Reintentar');
  }
  res.status(200).send('OK');
};
