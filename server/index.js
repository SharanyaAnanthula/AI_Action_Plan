const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const surveyRoutes = require("./routes/surveyRoute");
const planRoutes = require("./routes/planRoute");
const employeeRoutes = require("./routes/EmployeeRoute");
const redisClient = require("./config/redis");

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

const initializeDatabases = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log("Connected to MongoDB");

    await redisClient.connect();

    return true;
  } catch (error) {
    console.error("Error connecting to services:", error);
    throw error;
  }
};

initializeDatabases()
  .then(() => {
    app.listen(process.env.PORT || 3000, () => {
      console.log(`Server is running on port ${process.env.PORT || 3000}`);
    });
  })
  .catch((error) => {
    console.error("Failed to initialize services:", error);
    process.exit(1);
  });

process.on("SIGTERM", async () => {
  try {
    await mongoose.disconnect();
    await redisClient.quit();
    process.exit(0);
  } catch (error) {
    console.error("Error during shutdown:", error);
    process.exit(1);
  }
});


app.get("/", (req, res) => {
  console.log("Received a request at /");
  res.send("Server is running");
});

app.get("/health", (req, res) => {
  console.log("Health check request received");
  res.status(200).json({ status: "OK" });
});


app.use("/api", surveyRoutes);
app.use("/api", planRoutes);
app.use("/api", employeeRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("Error:", err.message);
  console.error("Stack:", err.stack);
  res.status(500).json({
    success: false,
    message: "Internal server error",
    error: err.message,
  });
});

module.exports = app;
