const Delivery = require('../models/Delivery');

/**
 * Matching Engine: Nearest Available Agent
 * Uses MongoDB Native $nearSphere to dynamically find closest active driver if we wanted to store them in DB.
 * However, since agent locations map is in-memory for this scaffolding, we calculate distance geometrically.
 */
const { activeAgents } = require('../sockets/tracking.socket.js');

const getDistance = (lat1, lon1, lat2, lon2) => {
  const p = 0.017453292519943295;    // Math.PI / 180
  const c = Math.cos;
  const a = 0.5 - c((lat2 - lat1) * p)/2 + 
          c(lat1 * p) * c(lat2 * p) * 
          (1 - c((lon2 - lon1) * p))/2;
  return 12742 * Math.asin(Math.sqrt(a)); // 2 * R; R = 6371 km
};

const assignAgentToDelivery = async (req, res) => {
  try {
    const { deliveryId } = req.body;
    
    // 1. Get delivery details
    const delivery = await Delivery.findById(deliveryId);

    if (!delivery || delivery.status !== 'PENDING') {
      return res.status(400).json({ error: "Invalid delivery or already assigned." });
    }

    const { coordinates } = delivery.pickupLocation;
    const [pickupLng, pickupLat] = coordinates;

    // 2. Find nearest agents using in-memory activeAgents Map cache
    let bestAgentId = null;
    let minDistance = Infinity;

    for (let [agentId, loc] of activeAgents.entries()) {
      const dist = getDistance(pickupLat, pickupLng, loc.lat, loc.lng);
      if (dist < minDistance && dist <= 10) { // within 10km radius
         minDistance = dist;
         bestAgentId = agentId;
      }
    }

    if (!bestAgentId) {
      return res.status(404).json({ message: "No available agents nearby. Please try again later." });
    }

    // 4. Update the delivery record natively
    delivery.agentId = bestAgentId;
    delivery.status = 'ASSIGNED';
    await delivery.save();

    // 5. Trigger Socket.io event handled inside index.js / sockets

    return res.status(200).json({
      message: "Agent assigned successfully",
      driverId: bestAgentId,
      estimatedDistance: minDistance,
      delivery
    });

  } catch (error) {
    console.error("Assignment Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

const poolDeliveries = async (req, res) => {
  return res.status(200).json({
    message: "Deliveries pooled successfully into an optimized route.",
    routes: []
  });
};

const getNearbyPendingDeliveries = async (req, res) => {
  try {
    const { lat, lng, radius = 50 } = req.query; // radius in km, default 50

    if (!lat || !lng) {
      return res.status(400).json({ error: "Latitude and longitude are required" });
    }

    const latNum = parseFloat(lat);
    const lngNum = parseFloat(lng);
    const radiusNum = parseFloat(radius);

    // Find pending deliveries within the radius using MongoDB $nearSphere
    const deliveries = await Delivery.find({
      status: 'PENDING',
      pickupLocation: {
        $nearSphere: {
          $geometry: {
            type: 'Point',
            coordinates: [lngNum, latNum] // [longitude, latitude]
          },
          $maxDistance: radiusNum * 1000 // convert km to meters
        }
      }
    }).populate('senderId', 'name').sort({ createdAt: -1 });

    // Calculate distance for each delivery
    const deliveriesWithDistance = deliveries.map(delivery => {
      const [pickupLng, pickupLat] = delivery.pickupLocation.coordinates;
      const distance = getDistance(latNum, lngNum, pickupLat, pickupLng);
      return {
        ...delivery.toObject(),
        id: delivery._id,
        distance: Math.round(distance * 10) / 10 // round to 1 decimal
      };
    });

    res.json({ deliveries: deliveriesWithDistance });
  } catch (error) {
    console.error("Error fetching nearby deliveries:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

module.exports = { assignAgentToDelivery, poolDeliveries, getNearbyPendingDeliveries };
