const mongoose = require("mongoose");
require("dotenv").config();

const User = require("../models/User");
const Spaceboard = require("../models/Spaceboard");

const inspectSpaceboards = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        console.log("\n🌌 MongoDB connected!\n");
        console.log("========== SPACEBOARD INSPECTION ==========\n");

        const users = await User.find().select("_id name email");

        for (const user of users) {
            const boards = await Spaceboard.find({
                owner: user._id
            }).select("name clientId items createdAt");

            console.log(`👤 User: ${user.email}`);
            console.log(`User ID: ${user._id}`);
            console.log(`Total Spaceboards: ${boards.length}`);

            for (const board of boards) {
                console.log({
                    name: board.name,
                    clientId: board.clientId,
                    itemCount: board.items.length,
                    createdAt: board.createdAt
                });
            }

            console.log("-------------------------------------------\n");
        }

        console.log("✅ Inspection completed. No data was modified.");

    } catch (error) {
        console.error("Inspection failed:", error);
    } finally {
        await mongoose.disconnect();
    }
};

inspectSpaceboards();