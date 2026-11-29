
import "dotenv/config";
import mongoose from "mongoose";
import { Plant } from "./models/index.js";

const plants = [
  {
    name: "Chennai Manufacturing Plant",
    code: "CHN-01",
    location: "Chennai, Tamil Nadu",
  },
  {
    name: "Sriperumbudur Assembly Plant",
    code: "SRP-02",
    location: "Sriperumbudur, Tamil Nadu",
  },
];

async function setupPlants() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Connected to MongoDB Atlas");

    for (const plant of plants) {
      const result = await Plant.updateOne(
        { code: plant.code },
        { $setOnInsert: plant },
        { upsert: true }
      );

      console.log(
        result.upsertedCount
          ? `Created: ${plant.name}`
          : `Already exists: ${plant.name}`
      );
    }

    console.log("Plant setup completed.");
  } catch (error) {
    console.error("Error:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

setupPlants();