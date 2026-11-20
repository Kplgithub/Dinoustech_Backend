const mongoose = require("mongoose");

const LeaveBalanceSchema = new mongoose.Schema({
    employeeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee",
        required: true
    },
    year: {
        type: Number,
        required: true
    },
    sick: {
        total: { type: Number, default: 12 },
        used: { type: Number, default: 0 },
        remaining: { type: Number, default: 12 }
    },
    casual: {
        total: { type: Number, default: 12 },
        used: { type: Number, default: 0 },
        remaining: { type: Number, default: 12 }
    },
    earned: {
        total: { type: Number, default: 12 },
        used: { type: Number, default: 0 },
        remaining: { type: Number, default: 12 }
    }
}, { timestamps: true });

// One balance row per employee per year (was unique on employeeId alone,
// which made the next year's row impossible to create).
LeaveBalanceSchema.index({ employeeId: 1, year: 1 }, { unique: true });

const LeaveBalance = mongoose.model("LeaveBalance", LeaveBalanceSchema);

// Drop the old unique index on employeeId alone, once, when the DB connects.
async function fixOldIndex() {
    try {
        const indexes = await LeaveBalance.collection.indexes();
        const old = indexes.find(
            (i) => i.unique && Object.keys(i.key).length === 1 && i.key.employeeId === 1
        );
        if (old) {
            await LeaveBalance.collection.dropIndex(old.name);
            console.log("LeaveBalance: dropped old unique index", old.name);
        }
        await LeaveBalance.createIndexes();
    } catch (err) {
        if (err.codeName !== "NamespaceNotFound") {
            console.error("LeaveBalance index fix failed:", err.message);
        }
    }
}
if (mongoose.connection.readyState === 1) fixOldIndex();
else mongoose.connection.once("open", fixOldIndex);

module.exports = LeaveBalance;