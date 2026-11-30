const mongoose = require("mongoose");

const spaceboardSchema = new mongoose.Schema(
    {
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        clientId: {
            type: String
        },

        name: {
            type: String,
            required: true,
            trim: true,
            default: "My Spaceboard"
        },

        items: {
            type: [mongoose.Schema.Types.Mixed],
            default: []
        },

        layers: {
            type: [mongoose.Schema.Types.Mixed],
            default: [
                {
                    id: "layer-default",
                    name: "Layer 1",
                    visible: true,
                    locked: false
                }
            ]
        },

        activeLayerId: {
            type: String,
            default: "layer-default"
        }
    },
    {
        timestamps: true
    }
);

spaceboardSchema.index(
    { owner: 1, clientId: 1 },
    {
        unique: true,
        partialFilterExpression: {
            clientId: { $type: "string" }
        }
    }
);

module.exports = mongoose.model("Spaceboard", spaceboardSchema);
