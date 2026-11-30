const express = require("express");
const router = express.Router();

const mongoose = require("mongoose");

const Constellation = require("../models/Constellation");
const Star = require("../models/Star");
const protect = require("../middleware/authMiddleware");

// Require authentication for every Constellation route
router.use(protect);

// GET ALL CONSTELLATIONS BELONGING TO LOGGED-IN USER
router.get("/", async (req, res) => {
    try {
        const constellations = await Constellation.find({
            owner: req.user.userId
        })
            .populate({
                path: "stars",
                match: { owner: req.user.userId }
            })
            .sort({ createdAt: -1 });

        res.status(200).json(constellations);

    } catch (error) {
        res.status(500).json({
            message: "Failed to fetch Constellations",
            error: error.message
        });
    }
});

// CREATE CONSTELLATION
router.post("/", async (req, res) => {
    try {
        const { name, description, stars, color } = req.body;

        if (typeof name !== "string" || !name.trim()) {
            return res.status(400).json({
                message: "Constellation name is required"
            });
        }

        const starIds = stars || [];

        if (!Array.isArray(starIds)) {
            return res.status(400).json({
                message: "Stars must be an array"
            });
        }

        if (!starIds.every(id => mongoose.Types.ObjectId.isValid(id))) {
            return res.status(400).json({
                message: "Invalid Star ID"
            });
        }

        const ownedStars = await Star.countDocuments({
            _id: { $in: starIds },
            owner: req.user.userId
        });

        if (ownedStars !== new Set(starIds.map(String)).size) {
            return res.status(400).json({
                message: "One or more Stars are invalid or do not belong to you"
            });
        }

        const constellation = await Constellation.create({
            name: name.trim(),
            description,
            stars: starIds,
            color,
            owner: req.user.userId
        });

        res.status(201).json({
            message: "Constellation created successfully",
            constellation
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to create Constellation",
            error: error.message
        });
    }
});

// UPDATE CONSTELLATION
router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid Constellation ID"
            });
        }

        const {
            owner,
            _id,
            __v,
            ...updateData
        } = req.body;

        if (updateData.stars !== undefined) {
            if (!Array.isArray(updateData.stars)) {
                return res.status(400).json({
                    message: "Stars must be an array"
                });
            }

            if (!updateData.stars.every(id =>
                mongoose.Types.ObjectId.isValid(id)
            )) {
                return res.status(400).json({
                    message: "Invalid Star ID"
                });
            }

            const ownedStars = await Star.countDocuments({
                _id: { $in: updateData.stars },
                owner: req.user.userId
            });

            if (
                ownedStars !==
                new Set(updateData.stars.map(String)).size
            ) {
                return res.status(400).json({
                    message: "One or more Stars are invalid or do not belong to you"
                });
            }
        }

        const constellation = await Constellation.findOneAndUpdate(
            {
                _id: req.params.id,
                owner: req.user.userId
            },
            updateData,
            {
                new: true,
                runValidators: true
            }
        ).populate({
            path: "stars",
            match: { owner: req.user.userId }
        });

        if (!constellation) {
            return res.status(404).json({
                message: "Constellation not found"
            });
        }

        res.status(200).json({
            message: "Constellation updated successfully",
            constellation
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to update Constellation",
            error: error.message
        });
    }
});

// DELETE CONSTELLATION
router.delete("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid Constellation ID"
            });
        }

        const constellation = await Constellation.findOneAndDelete({
            _id: req.params.id,
            owner: req.user.userId
        });

        if (!constellation) {
            return res.status(404).json({
                message: "Constellation not found"
            });
        }

        res.status(200).json({
            message: "Constellation deleted successfully"
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to delete Constellation",
            error: error.message
        });
    }
});

module.exports = router;