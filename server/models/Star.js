const mongoose = require("mongoose");

const starSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true
        },

        content: {
            type: String,
            default: ""
        },

        nebula: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Nebula",
            default: null
        },

        tags: {
            type: [String],
            default: []
        },

        isPinned: {
            type: Boolean,
            default: false
        },

        // User who owns this Star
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

const Star = mongoose.model("Star", starSchema);

module.exports = Star;