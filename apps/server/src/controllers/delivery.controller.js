const Delivery = require('../models/Delivery');

const createDelivery = async (req, res) => {
  try {
    const { packageSize, urgency, pickupAddress, dropAddress, pickupLat, pickupLng, dropLat, dropLng } = req.body;

    const delivery = await Delivery.create({
       senderId: req.user.id,
       packageSize,
       urgency,
       pickupLocation: { type: 'Point', coordinates: [parseFloat(pickupLng), parseFloat(pickupLat)], address: pickupAddress },
       dropLocation: { type: 'Point', coordinates: [parseFloat(dropLng), parseFloat(dropLat)], address: dropAddress },
       price: 15.00 // Example
    });

    res.status(201).json({ message: "Delivery Created", delivery });
  } catch(e) {
    res.status(500).json({ error: 'Failed to create delivery', details: e.message });
  }
}

const getDeliveries = async (req, res) => {
  try {
    const query = req.user.role === 'BUSINESS' ? { senderId: req.user.id } : 
                  req.user.role === 'AGENT' ? { agentId: req.user.id } : {};
    const deliveries = await Delivery.find(query).sort({ createdAt: -1 });
    // Normalize format to match UI expected id
    const formatted = deliveries.map(d => ({...d.toObject(), id: d._id}));
    res.json({ deliveries: formatted });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
};

const acceptDelivery = async (req, res) => {
  try {
    const { id } = req.params;
    const agentId = req.user.id;

    // Find the delivery
    const delivery = await Delivery.findById(id);
    if (!delivery) {
      return res.status(404).json({ error: 'Delivery not found' });
    }

    // Check if it's still pending
    if (delivery.status !== 'PENDING') {
      return res.status(400).json({ error: 'Delivery is no longer available' });
    }

    // Assign to this agent
    delivery.agentId = agentId;
    delivery.status = 'ASSIGNED';
    await delivery.save();

    res.json({ message: 'Delivery accepted successfully', delivery: { ...delivery.toObject(), id: delivery._id } });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
};

const completeDelivery = async (req, res) => {
  try {
    const { id } = req.params;
    const agentId = req.user.id;

    // Find the delivery
    const delivery = await Delivery.findById(id);
    if (!delivery) {
      return res.status(404).json({ error: 'Delivery not found' });
    }

    // Check if the agent is assigned to this delivery
    if (delivery.agentId.toString() !== agentId) {
      return res.status(403).json({ error: 'You are not assigned to this delivery' });
    }

    // Check if it's in transit
    if (delivery.status !== 'ASSIGNED' && delivery.status !== 'IN_TRANSIT') {
      return res.status(400).json({ error: 'Delivery cannot be completed' });
    }

    // Mark as completed
    delivery.status = 'DELIVERED';
    await delivery.save();

    res.json({ message: 'Delivery completed successfully', delivery: { ...delivery.toObject(), id: delivery._id } });
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
};

module.exports = { createDelivery, getDeliveries, acceptDelivery, completeDelivery };
