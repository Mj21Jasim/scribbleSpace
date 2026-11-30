const mongoose = require("mongoose");

const constellationSchema = new mongoose.Schema(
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

        stars: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Star"
            }
        ],

        color: {
            type: String,
            default: "#a78bfa"
        },

        // Owner of this Constellation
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

const Constellation = mongoose.model(
    "Constellation",
    constellationSchema
);

module.exports = Constellation;
