
require('dotenv').config();
const express = require('express');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const app = express();

app.set('view engine', 'ejs');
app.use(express.static('public'));

app.get('/verify/:setupIntentId', async (req, res) => {
  const { setupIntentId } = req.params;
  const { client_secret, customer, email } = req.query;
  if (!client_secret || !customer || !email) return res.status(400).send('Missing parameters.');
  const successUrl = `${req.protocol}://${req.get('host')}/success?setup_intent=${setupIntentId}&client_secret=${client_secret}&email=${encodeURIComponent(email)}`;
  res.render('verify', { setupIntentId, clientSecret: client_secret, customerId: customer, email, stripePublicKey: process.env.STRIPE_PUBLISHABLE_KEY, successUrl });
});

app.get('/success', async (req, res) => {
  const { setup_intent, client_secret, email } = req.query;
  if (!setup_intent || !client_secret) return res.status(400).send('Invalid verification response.');
  try {
    const setupIntent = await stripe.setupIntents.retrieve(setup_intent, { client_secret });
    if (setupIntent.status !== 'succeeded') return res.render('verify-success', { error: 'Verification was not successful. Please try again.' });
    const paymentIntent = await stripe.paymentIntents.create({
      amount: 2500, currency: 'usd', customer: setupIntent.customer,
      payment_method: setupIntent.payment_method, off_session: true, confirm: true,
      description: 'One‑time $25 payment',
    });
    console.log(`✅ Charged $25 for ${email} - PaymentIntent: ${paymentIntent.id}`);
    res.render('verify-success', { error: null });
  } catch (err) {
    console.error(err);
    res.render('verify-success', { error: 'There was an issue processing your payment. Please contact support.' });
  }
});

app.get('/verify-success', (req, res) => res.render('verify-success', { error: null }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
