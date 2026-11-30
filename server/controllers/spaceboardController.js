const Spaceboard = require("../models/Spaceboard");

// GET all Spaceboards belonging to the logged-in user
const getSpaceboards = async (req, res) => {
    try {
        const spaceboards = await Spaceboard.find({
            owner: req.user.userId
        }).sort({ createdAt: -1 });

        res.status(200).json(spaceboards);
    } catch (error) {
        console.error("Get Spaceboards error:", error);

        res.status(500).json({
            message: "Failed to fetch Spaceboards"
        });
    }
};

// CREATE a new Spaceboard (migration-safe)
const createSpaceboard = async (req, res) => {
    try {
        const {
            clientId,
            name,
            items,
            layers,
            activeLayerId
        } = req.body;

        const boardData = {
            owner: req.user.userId,
            name: name || "My Spaceboard",
            items: Array.isArray(items) ? items : [],
            layers: Array.isArray(layers)
                ? layers
                : [
                    {
                        id: "layer-default",
                        name: "Layer 1",
                        visible: true,
                        locked: false
                    }
                ],
            activeLayerId: activeLayerId || "layer-default"
        };

        let spaceboard;

        if (typeof clientId === "string" && clientId.trim()) {
            spaceboard = await Spaceboard.findOneAndUpdate(
                {
                    owner: req.user.userId,
                    clientId: clientId.trim()
                },
                {
                    $setOnInsert: {
                        ...boardData,
                        clientId: clientId.trim()
                    }
                },
                {
                    new: true,
                    upsert: true,
                    setDefaultsOnInsert: true,
                    runValidators: true
                }
            );
        } else {
            spaceboard = await Spaceboard.create(boardData);
        }

        res.status(201).json(spaceboard);
    } catch (error) {
        console.error("Create Spaceboard error:", error);

        res.status(500).json({
            message: "Failed to create Spaceboard"
        });
    }
};

// UPDATE a Spaceboard owned by the logged-in user
const updateSpaceboard = async (req, res) => {
    try {
        const {
            name,
            items,
            layers,
            activeLayerId
        } = req.body;

        const updates = {};

        if (typeof name === "string") {
            updates.name = name;
        }

        if (Array.isArray(items)) {
            updates.items = items;
        }

        if (Array.isArray(layers)) {
            updates.layers = layers;
        }

        if (typeof activeLayerId === "string") {
            updates.activeLayerId = activeLayerId;
        }

        const spaceboard = await Spaceboard.findOneAndUpdate(
            {
                _id: req.params.id,
                owner: req.user.userId
            },
            updates,
            {
                new: true,
                runValidators: true
            }
        );

        if (!spaceboard) {
            return res.status(404).json({
                message: "Spaceboard not found"
            });
        }

        res.status(200).json(spaceboard);
    } catch (error) {
        console.error("Update Spaceboard error:", error);

        res.status(500).json({
            message: "Failed to update Spaceboard"
        });
    }
};

// DELETE a Spaceboard owned by the logged-in user
const deleteSpaceboard = async (req, res) => {
    try {
        const spaceboard = await Spaceboard.findOneAndDelete({
            _id: req.params.id,
            owner: req.user.userId
        });

        if (!spaceboard) {
            return res.status(404).json({
                message: "Spaceboard not found"
            });
        }

        res.status(200).json({
            message: "Spaceboard deleted successfully"
        });
    } catch (error) {
        console.error("Delete Spaceboard error:", error);

        res.status(500).json({
            message: "Failed to delete Spaceboard"
        });
    }
};

module.exports = {
    getSpaceboards,
    createSpaceboard,
    updateSpaceboard,
    deleteSpaceboard
};