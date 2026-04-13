const activeAgents = new Map(); // Global in-memory driver location cache

const setupTrackingSockets = (io) => {
  io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    // Clients/Drivers authenticating and joining their specific rooms
    socket.on('join', ({ userId, role }) => {
      socket.join(`${role}`);
      if (userId) socket.join(`${role}_${userId}`);
    });

    /**
     * Driver updates their GPS location
     * Real-time Tracking Engine (In-Memory Map instead of Redis)
     */
    socket.on('update_location', async (data) => {
      const { agentId, lat, lng, activeDeliveryId, senderId } = data;
      
      // 1. Update In-Memory cache for Dispatch Matching Engine
      if (agentId) {
        activeAgents.set(agentId, { lat, lng, timestamp: Date.now() });
      }

      // 2. If actively delivering, push coordinates to the Sender in real-time
      if (activeDeliveryId && senderId) {
        io.to(`BUSINESS_${senderId}`).emit('driver_location', {
          deliveryId: activeDeliveryId,
          agentId,
          lat,
          lng,
          timestamp: new Date()
        });
      }

      // 3. Emit updated active agents to ADMIN for real-time map
      const agents = Array.from(activeAgents.entries()).map(([id, loc]) => ({ id, ...loc }));
      io.to('ADMIN').emit('active_agents_update', agents);
    });

    socket.on('request_nearby_agents', () => {
      const agents = Array.from(activeAgents.entries()).map(([id, loc]) => ({ id, ...loc }));
      socket.emit('nearby_agents', agents);
    });

    socket.on('disconnect', () => {
       // Optional: Clean up activeAgents or track last seen
    });
  });
};

module.exports = { setupTrackingSockets, activeAgents };
