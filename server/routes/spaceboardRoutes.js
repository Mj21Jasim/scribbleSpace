const express = require("express");
const router = express.Router();

const {
    getSpaceboards,
    createSpaceboard,
    updateSpaceboard,
    deleteSpaceboard
} = require("../controllers/spaceboardController");

const protect = require("../middleware/authMiddleware");

// All routes require authentication
router.use(protect);

router.get("/", getSpaceboards);
router.post("/", createSpaceboard);
router.put("/:id", updateSpaceboard);
router.delete("/:id", deleteSpaceboard);

module.exports = router;
