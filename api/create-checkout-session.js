export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { items } = req.body || {};
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Cart is empty' });
    }

    const productItems = items.filter((item) => item.id !== 'SHIPPING');
    const subtotal = productItems.reduce(
      (sum, item) => sum + parseFloat(item.price) * (item.q || 1),
      0
    );

    // 满 $50.00 USD 免邮，未满收 $6.90 USD
    const shippingAmount = subtotal >= 50 ? 0 : 690;
    const shippingLabel =
      subtotal >= 50
        ? 'Free Tracked International Shipping ($50+ USD)'
        : 'Tracked International Shipping (Under $50 USD)';

    const params = new URLSearchParams();
    params.append('mode', 'payment');
    params.append('success_url', 'https://shop.pavilionventure.com/?checkout=success');
    params.append('cancel_url', 'https://shop.pavilionventure.com/?checkout=cancel');
    params.append('phone_number_collection[enabled]', 'true');

    const allowedCountries = [
      'US', 'CA', 'GB', 'AU', 'NZ', 'IE',
      'AE', 'SA', 'KW', 'QA', 'BH', 'OM'
    ];
    allowedCountries.forEach((c, idx) => {
      params.append(`shipping_address_collection[allowed_countries][${idx}]`, c);
    });

    params.append('shipping_options[0][shipping_rate_data][type]', 'fixed_amount');
    params.append('shipping_options[0][shipping_rate_data][fixed_amount][amount]', String(shippingAmount));
    params.append('shipping_options[0][shipping_rate_data][fixed_amount][currency]', 'usd');
    params.append('shipping_options[0][shipping_rate_data][display_name]', shippingLabel);
    params.append('shipping_options[0][shipping_rate_data][delivery_estimate][minimum][unit]', 'business_day');
    params.append('shipping_options[0][shipping_rate_data][delivery_estimate][minimum][value]', '6');
    params.append('shipping_options[0][shipping_rate_data][delivery_estimate][maximum][unit]', 'business_day');
    params.append('shipping_options[0][shipping_rate_data][delivery_estimate][maximum][value]', '12');

    productItems.forEach((item, i) => {
      const fullImageUrl = item.image
        ? (item.image.startsWith('http') ? item.image : `https://shop.pavilionventure.com${item.image}`)
        : '';

      params.append(`line_items[${i}][price_data][currency]`, 'usd');
      params.append(`line_items[${i}][price_data][product_data][name]`, item.name);
      if (fullImageUrl) {
        params.append(`line_items[${i}][price_data][product_data][images][0]`, fullImageUrl);
      }
      params.append(`line_items[${i}][price_data][unit_amount]`, String(Math.round(parseFloat(item.price) * 100)));
      params.append(`line_items[${i}][quantity]`, String(item.q || 1));
    });

    const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.STRIPE_SECRET_KEY_GLOBAL}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    const session = await stripeRes.json();
    if (!stripeRes.ok) {
      return res.status(400).json({ error: session.error?.message || 'Stripe checkout failed' });
    }

    return res.status(200).json({ url: session.url });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
