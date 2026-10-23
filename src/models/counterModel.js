const mongoose = require("mongoose");

const counterSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  value: { type: Number, default: 1001 }
});

module.exports = mongoose.model("Counter", counterSchema);
