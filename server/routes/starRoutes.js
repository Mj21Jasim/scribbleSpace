const express = require("express");
const router = express.Router();

const mongoose = require("mongoose");

const Star = require("../models/Star");
const Nebula = require("../models/Nebula");
const protect = require("../middleware/authMiddleware");

router.use(protect);

// Validate that a Nebula belongs to the logged-in user
const validateNebula = async (nebulaId, userId) => {
    if (!nebulaId) return true;

    if (!mongoose.Types.ObjectId.isValid(nebulaId)) {
        return false;
    }

    const nebula = await Nebula.findOne({
        _id: nebulaId,
        owner: userId
    });

    return Boolean(nebula);
};

// GET ALL STARS
router.get("/", async (req, res) => {
    try {
        const stars = await Star.find({
            owner: req.user.userId
        }).sort({ createdAt: 1, _id: 1 });

        res.status(200).json(stars);
    } catch (error) {
        res.status(500).json({
            message: "Failed to retrieve stars",
            error: error.message
        });
    }
});

// CREATE STAR
router.post("/", async (req, res) => {
    try {
        const { title, content, tags, nebula, isPinned } = req.body;

        if (typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                message: "Star title is required"
            });
        }

        if (tags !== undefined && !Array.isArray(tags)) {
            return res.status(400).json({
                message: "Tags must be an array"
            });
        }

        const validNebula = await validateNebula(
            nebula,
            req.user.userId
        );

        if (!validNebula) {
            return res.status(400).json({
                message: "Invalid Nebula or Nebula does not belong to you"
            });
        }

        const newStar = await Star.create({
            title: title.trim(),
            content: content || "",
            tags: tags || [],
            nebula: nebula || null,
            isPinned: Boolean(isPinned),
            owner: req.user.userId
        });

        res.status(201).json({
            message: "Star created successfully!",
            star: newStar
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to create star",
            error: error.message
        });
    }
});

// UPDATE STAR
router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid Star ID"
            });
        }

        const { title, content, tags, nebula, isPinned } = req.body;

        const updateData = {};

        if (title !== undefined) {
            if (typeof title !== "string" || !title.trim()) {
                return res.status(400).json({
                    message: "Star title cannot be empty"
                });
            }

            updateData.title = title.trim();
        }

        if (content !== undefined) {
            updateData.content = content;
        }

        if (tags !== undefined) {
            if (!Array.isArray(tags)) {
                return res.status(400).json({
                    message: "Tags must be an array"
                });
            }

            updateData.tags = tags;
        }

        if (nebula !== undefined) {
            const validNebula = await validateNebula(
                nebula,
                req.user.userId
            );

            if (!validNebula) {
                return res.status(400).json({
                    message: "Invalid Nebula or Nebula does not belong to you"
                });
            }

            updateData.nebula = nebula || null;
        }

        if (isPinned !== undefined) {
            updateData.isPinned = Boolean(isPinned);
        }

        const updatedStar = await Star.findOneAndUpdate(
            {
                _id: req.params.id,
                owner: req.user.userId
            },
            updateData,
            {
                new: true,
                runValidators: true
            }
        );

        if (!updatedStar) {
            return res.status(404).json({
                message: "Star not found"
            });
        }

        res.status(200).json({
            message: "Star updated successfully!",
            star: updatedStar
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to update star",
            error: error.message
        });
    }
});

// DELETE STAR
router.delete("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid Star ID"
            });
        }

        const deletedStar = await Star.findOneAndDelete({
            _id: req.params.id,
            owner: req.user.userId
        });

        if (!deletedStar) {
            return res.status(404).json({
                message: "Star not found"
            });
        }

        res.status(200).json({
            message: "Star deleted successfully!"
        });
    } catch (error) {
        res.status(500).json({
            message: "Failed to delete star",
            error: error.message
        });
    }
});

module.exports = router;
