const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const { setupTrackingSockets } = require('./sockets/tracking.socket');
const { assignAgentToDelivery, poolDeliveries, getNearbyPendingDeliveries } = require('./controllers/dispatch.controller');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*', // Allow client connections
    methods: ['GET', 'POST']
  }
});

const authRoutes = require('./routes/auth.routes');
const deliveryRoutes = require('./routes/delivery.routes');

app.use(cors());
app.use(express.json());

// Main Routes
app.use('/api/auth', authRoutes);
app.use('/api/deliveries', deliveryRoutes);

// Dispatch logic
app.post('/api/dispatch/assign', assignAgentToDelivery);
app.post('/api/dispatch/pool', poolDeliveries);
app.get('/api/dispatch/nearby-pending', getNearbyPendingDeliveries);

// Health Check
app.get('/api/health', (req, res) => res.send('Server is healthy!'));

// Initialize Socket.io Logic
setupTrackingSockets(io);

const PORT = 8085;

// Connect to MongoDB natively, replacing Prisma
const mongoose = require('mongoose');

mongoose.connect(process.env.DATABASE_URL)
  .then(() => {
    console.log('✅ Connected to Native MongoDB successfully.');
    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('❌ MongoDB Connection Error:', err);
  });
