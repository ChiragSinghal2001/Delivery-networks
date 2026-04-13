const mongoose = require('mongoose');

const transactionLogSchema = new mongoose.Schema({
  deliveryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Delivery', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  amount: { type: Number, required: true },
  type: { type: String, required: true }, // e.g. "CHARGE", "PAYOUT"
  status: { type: String, required: true } // e.g. "COMPLETED", "PENDING"
}, { timestamps: true });

module.exports = mongoose.model('TransactionLog', transactionLogSchema);
