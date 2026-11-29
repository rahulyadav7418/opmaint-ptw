import "dotenv/config";
import mongoose from "mongoose";
import {
  Plant,
  Area,
  Equipment,
  User,
} from "./models/index.js";

async function seedAssets() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Connected to MongoDB Atlas");

    // Fetch existing plants
    const chennai = await Plant.findOne({ code: "CHN-01" });
    const sriperumbudur = await Plant.findOne({ code: "SRP-02" });

    if (!chennai || !sriperumbudur) {
      throw new Error("Required plants not found.");
    }

    // Area data
    const areaData = [
      { name: "Utilities", code: "UTL", plantId: chennai._id },
      { name: "Production Line A", code: "PLA", plantId: chennai._id },
      { name: "Boiler House", code: "BLR", plantId: chennai._id },
      { name: "Electrical Substation", code: "SUB", plantId: sriperumbudur._id },
      { name: "Paint Shop", code: "PNT", plantId: sriperumbudur._id },
      { name: "Warehouse", code: "WH", plantId: sriperumbudur._id },
    ];

    // Insert areas without deleting existing records
    for (const area of areaData) {
      await Area.updateOne(
        { code: area.code, plantId: area.plantId },
        { $setOnInsert: area },
        { upsert: true }
      );
    }

    console.log("Areas setup completed.");

    // Fetch areas
    const areas = await Area.find({
      code: { $in: areaData.map((a) => a.code) },
    });

    const areaMap = new Map(
      areas.map((area) => [area.code, area._id])
    );

    // Equipment data
    const equipmentData = [
      { name: "Air Compressor 01", tag: "AC-001", areaCode: "UTL" },
      { name: "Conveyor Belt A", tag: "CV-A-01", areaCode: "PLA" },
      { name: "Boiler Unit 02", tag: "BLR-002", areaCode: "BLR" },
      { name: "Main LT Panel", tag: "EL-LT-01", areaCode: "SUB" },
      { name: "Paint Mixing Tank", tag: "PMT-04", areaCode: "PNT" },
      { name: "Forklift Charging Bay", tag: "FCB-01", areaCode: "WH" },
    ];

    for (const item of equipmentData) {
      const areaId = areaMap.get(item.areaCode);

      if (!areaId) {
        throw new Error(`Area not found: ${item.areaCode}`);
      }

      await Equipment.updateOne(
        { tag: item.tag },
        {
          $setOnInsert: {
            name: item.name,
            tag: item.tag,
            areaId,
          },
        },
        { upsert: true }
      );
    }

    console.log("Equipment setup completed.");

    // Assign all demo areas to the Area Owner
    const owner = await User.findOne({
      email: "owner@opmaint.demo",
    });

    if (owner) {
      await User.updateOne(
        { _id: owner._id },
        { $set: { assignedAreaIds: areas.map((a) => a._id) } }
      );
      console.log("Area Owner assignments updated.");
    }

    console.log("Demo assets setup completed successfully.");
  } catch (error) {
    console.error("Setup failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedAssets();