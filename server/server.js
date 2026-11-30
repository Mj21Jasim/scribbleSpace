const express = require("express");
const cors = require("cors");
require("dotenv").config();



const connectDB = require("./config/db");

const app = express();

// MIDDLEWARE
app.use(cors());
app.use(express.json());

// STAR ROUTES
const starRoutes = require("./routes/starRoutes");
const nebulaRoutes = require("./routes/nebulaRoutes");const constellationRoutes = require("./routes/constellationRoutes");

const authRoutes = require("./routes/authRoutes");
const spaceboardRoutes = require("./routes/spaceboardRoutes");

app.use("/api/stars", starRoutes);
app.use("/api/nebulae", nebulaRoutes);
app.use("/api/constellations", constellationRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/spaceboards", spaceboardRoutes);


// TEST ROUTE
app.get("/", (req, res) => {
    res.json({
        message: "Welcome to scribbleSpace API! 🚀",
        status: "Server is running"
    });
});

// CONNECT DATABASE AND START SERVER
const startServer = async () => {
    await connectDB();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
        console.log(`🚀 scribbleSpace server running on port ${PORT}`);
    });
};

startServer();
