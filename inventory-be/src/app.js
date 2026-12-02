import { saveOrder } from './models/Order.js';
import express from 'express';
import { createProductController } from './controllers/productController.js';
import { createProductRoutes } from './routes/productRoutes.js';
export function createApp({ productService, Order }) {
  const app = express();
  app.disable('x-powered-by');
  app.post('/orders', express.json({ limit: '8kb' }), async (req, res, next) => {
    try {
      const { order, created } = await saveOrder(Order, req.get('Idempotency-Key'), req.body);
      res.status(created ? 201 : 200).json(order);
    } catch (error) { next(error); }
  });
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/products', createProductRoutes(createProductController({ productService })));
  app.use((_req, res) => res.status(404).json({ error: 'Route not found.' }));
  app.use((error, _req, res, _next) => res.status(error.status || 500).json({ error: error.status ? error.message : 'Inventory database request failed.' }));
  return app;
}
