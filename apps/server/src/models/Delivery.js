const mongoose = require('mongoose');

const deliverySchema = new mongoose.Schema({
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  agentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  
  packageSize: { type: String }, // SMALL, MEDIUM, LARGE
  urgency: { type: String }, // STANDARD, EXPRESS, RUSH
  weight: { type: Number },
  
  // Geospatial Indexing for MongoDB Points
  pickupLocation: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true }, // [longitude, latitude]
    address: { type: String }
  },
  
  dropLocation: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true }, // [longitude, latitude]
    address: { type: String }
  },
  
  status: { type: String, enum: ['PENDING', 'ASSIGNED', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'], default: 'PENDING' },
  price: { type: Number },
  distance: { type: Number }
}, { timestamps: true });

// Create 2dsphere index for location-based searching natively in MongoDB
deliverySchema.index({ "pickupLocation": "2dsphere" });

module.exports = mongoose.model('Delivery', deliverySchema);
