const mongoose = require("mongoose");

const nebulaSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        description: {
            type: String,
            default: ""
        },

        color: {
            type: String,
            default: "#a78bfa"
        },

        // Parent folder
        parentNebula: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Nebula",
            default: null
        },

        // Owner of this Nebula
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Nebula", nebulaSchema);
