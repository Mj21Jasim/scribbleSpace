const express = require("express");
const router = express.Router();

const mongoose = require("mongoose");

const Nebula = require("../models/Nebula");
const Star = require("../models/Star");
const protect = require("../middleware/authMiddleware");

// Require authentication for every Nebula route
router.use(protect);

// GET ALL NEBULAE BELONGING TO LOGGED-IN USER
router.get("/", async (req, res) => {
    try {
        const nebulae = await Nebula.find({
            owner: req.user.userId
        }).sort({ createdAt: -1 });

        res.status(200).json(nebulae);

    } catch (error) {
        res.status(500).json({
            message: "Failed to fetch Nebulae",
            error: error.message
        });
    }
});

// CREATE NEBULA OR SUBFOLDER
router.post("/", async (req, res) => {
    try {
        const { name, description, color, parentNebula } = req.body;

        if (typeof name !== "string" || !name.trim()) {
            return res.status(400).json({
                message: "Nebula name is required"
            });
        }

        let parentId = null;

        if (parentNebula) {
            if (!mongoose.Types.ObjectId.isValid(parentNebula)) {
                return res.status(400).json({
                    message: "Invalid parent folder ID"
                });
            }

            const parent = await Nebula.findOne({
                _id: parentNebula,
                owner: req.user.userId
            });

            if (!parent) {
                return res.status(404).json({
                    message: "Parent folder not found"
                });
            }

            parentId = parent._id;
        }

        const nebula = await Nebula.create({
            name: name.trim(),
            description,
            color,
            parentNebula: parentId,
            owner: req.user.userId
        });

        res.status(201).json({
            message: "Nebula created successfully!",
            nebula
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to create Nebula",
            error: error.message
        });
    }
});

// UPDATE NEBULA
router.put("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid Nebula ID"
            });
        }

        const existingNebula = await Nebula.findOne({
            _id: id,
            owner: req.user.userId
        });

        if (!existingNebula) {
            return res.status(404).json({
                message: "Nebula not found"
            });
        }

        const updateData = {};

        if (req.body.name !== undefined) {
            if (
                typeof req.body.name !== "string" ||
                !req.body.name.trim()
            ) {
                return res.status(400).json({
                    message: "Nebula name cannot be empty"
                });
            }

            updateData.name = req.body.name.trim();
        }

        if (req.body.description !== undefined) {
            updateData.description = req.body.description;
        }

        if (req.body.color !== undefined) {
            updateData.color = req.body.color;
        }

        // Update parent folder
        if (req.body.parentNebula !== undefined) {
            const parentId = req.body.parentNebula;

            if (parentId === null || parentId === "") {
                updateData.parentNebula = null;
            } else {
                if (!mongoose.Types.ObjectId.isValid(parentId)) {
                    return res.status(400).json({
                        message: "Invalid parent folder ID"
                    });
                }

                if (parentId.toString() === id.toString()) {
                    return res.status(400).json({
                        message: "A folder cannot be its own parent"
                    });
                }

                const parent = await Nebula.findOne({
                    _id: parentId,
                    owner: req.user.userId
                });

                if (!parent) {
                    return res.status(404).json({
                        message: "Parent folder not found"
                    });
                }

                // Prevent moving a folder inside its own descendants
                let currentParent = parent;
                let isDescendant = false;

                while (currentParent) {
                    if (currentParent._id.toString() === id.toString()) {
                        isDescendant = true;
                        break;
                    }

                    if (!currentParent.parentNebula) {
                        break;
                    }

                    currentParent = await Nebula.findOne({
                        _id: currentParent.parentNebula,
                        owner: req.user.userId
                    });
                }

                if (isDescendant) {
                    return res.status(400).json({
                        message: "A folder cannot be moved inside its own subfolder"
                    });
                }

                updateData.parentNebula = parent._id;
            }
        }

        const nebula = await Nebula.findOneAndUpdate(
            {
                _id: id,
                owner: req.user.userId
            },
            updateData,
            {
                new: true,
                runValidators: true
            }
        );

        res.status(200).json({
            message: "Nebula updated successfully!",
            nebula
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to update Nebula",
            error: error.message
        });
    }
});

// DELETE NEBULA
router.delete("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: "Invalid Nebula ID"
            });
        }

        const nebula = await Nebula.findOne({
            _id: id,
            owner: req.user.userId
        });

        if (!nebula) {
            return res.status(404).json({
                message: "Nebula not found"
            });
        }

        // Prevent deleting a folder containing subfolders
        const childFolders = await Nebula.find({
            parentNebula: id,
            owner: req.user.userId
        });

        if (childFolders.length > 0) {
            return res.status(400).json({
                message: "Please delete or move the subfolders before deleting this folder"
            });
        }

        // Remove this folder assignment from the user's Stars
        await Star.updateMany(
            {
                nebula: id,
                owner: req.user.userId
            },
            {
                $set: { nebula: null }
            }
        );

        await Nebula.findOneAndDelete({
            _id: id,
            owner: req.user.userId
        });

        res.status(200).json({
            message: "Nebula deleted successfully!"
        });

    } catch (error) {
        res.status(500).json({
            message: "Failed to delete Nebula",
            error: error.message
        });
    }
});

module.exports = router;
